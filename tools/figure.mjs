// Convert reviewed pose points to an editable anatomical blockout.
// Accepts an unmirrored, upright full body. Does not guess occluded limbs.
import {readFileSync,existsSync,writeFileSync} from 'node:fs';
import {model} from './model.mjs';
const [name,option]=process.argv.slice(2);
const withRig=option==='--rig';
if((option&&!withRig)||!name||!/^[a-zA-Z0-9_-]+$/.test(name))throw Error('Usage: node tools/figure.mjs NAME [--rig] after running -Pose');
const pose=JSON.parse(readFileSync(new URL('../generated/'+name+'.pose.json',import.meta.url)));
const target=new URL('../designs/'+name+'-draft.json',import.meta.url);
const rigTarget=new URL('../designs/'+name+'-draft.rig.json',import.meta.url);
if(existsSync(target)||(withRig&&existsSync(rigTarget))) throw Error('Draft already exists. Preserve it or pick another name.');
const {width,height,points,estimates=[]}=pose;
const J=Object.fromEntries((estimates.length?estimates:points).map(p=>[p.key,p]));
const pair=label=>[J['right_'+label],J['left_'+label]];
const avg=(a,b,t=.5)=>a+(b-a)*t;
const middle=label=>{
  const [a,b]=pair(label);
  return {x:avg(a.x,b.x),y:avg(a.y,b.y),r:Math.abs(a.x-b.x)/2};
};
const S=middle('shoulder'),H=middle('hip'),A=middle('ankle'),E=middle('eye');
if(!(S.y>E.y&&H.y>S.y&&A.y>H.y&&S.r>width*.025&&H.r>width*.012))throw Error('Correct the armature landmarks in the pose JSON before drafting.');
const {shell,patch,sweep,oval,steps,cos,sin,tau,save}=model({width,height,metres:1.8});
const pixel=(x,y)=>[Math.min(width-1,Math.max(0,Math.round(x))),Math.min(height-1,Math.max(0,Math.round(y)))];
const L=A.y-E.y;
const skull=Math.min(S.r*1.95,Math.max(E.r*2.55,S.r*.57));
const d=skull*.84, faceY=E.y-skull*.2;
const top=faceY-skull*1.13;
const skin=pixel(E.x,E.y+skull*.2);
const shirt=pixel(avg(S.x,H.x,.3)+S.r*.35,avg(S.y,H.y,.31));
const pants=pixel(H.x+H.r,H.y+L*.06);
const ring=(x,y,z,rx,rz)=>steps(12,t=>[x+rx*cos(t*tau),y,z+rz*sin(t*tau)]).slice(0,-1);
shell('Head',skin,[[.05,.39],[.23,.88],[.48,1],[.71,.9],[.90,.61],[1,.18]].map(([t,f])=>ring(E.x,top+skull*2.26*t,0,skull*f,d*f)));
oval('Hair mass',pixel(E.x,faceY-skull*.69),E.x,faceY-skull*.33,-d*.35,skull*1.04,skull*.91,d*.94);
sweep('Neck',skin,[[E.x,faceY+skull*.6,0,skull*.34],[S.x,S.y+S.r*.3,0,skull*.36]]);
const sections=[[0,.91],[.16,1],[.38,.89],[.72,.77],[.97,.9],[1.1,.86]];
shell('Torso',shirt,sections.map(([t,w])=>ring(avg(S.x,H.x,t),avg(S.y,H.y,t),0,S.r*w,S.r*w*.65)));
patch('Front seam',shirt,L*.004,sections.map(([t,w])=>[-1,0,1].map(j=>[
  avg(S.x,H.x,t)+j*S.r*.05,avg(S.y,H.y,t),S.r*w*(j===0?.677:.643)])));
for(const side of ['left_','right_']){
  const [eye,s,e,w,h,k,a]=['eye','shoulder','elbow','wrist','hip','knee','ankle'].map(key=>J[side+key]);
  const R=Math.max(S.r*.2,L*.033);
  oval(side+'eye',0x222039,eye.x,eye.y,d*.88,skull*.112,skull*.165,skull*.062);
  sweep(side+'arm',shirt,[[s.x,s.y,0,R*1.15],[e.x,e.y,0,R],[w.x,w.y,R,R*.72]]);
  oval(side+'hand',pixel(w.x,w.y),w.x,w.y+R*.37,R,R*.79,R*1.28,R*.84);
  sweep(side+'leg',pants,[[h.x,h.y,0,H.r*.94],[k.x,k.y,R*.34,H.r*.67],[a.x,a.y,0,H.r*.54]]);
  oval(side+'foot',pixel(a.x,a.y),a.x,a.y+R*.36,R*.65,H.r*.83,R*1.11,H.r*1.41);
}
// Optional authoring shortcut. Solvers, skinning and animation run in Blood.
if(withRig){
  const joints=[],bindings=[],clips=[];
  const add=(name,parent,p,z=0)=>joints.push({name,parent,at:[p.x,p.y,z],kind:'bone'});
  const bind=(parts,joints,mode='rigid',width=1)=>bindings.push({parts,joints,mode,width});
  const clip=(name,style,seconds,intensity)=>clips.push({name,style,seconds,intensity,wind:0,tracks:[]});
  add('Hips','',H);
  add('Spine','Hips',{x:avg(H.x,S.x,.25),y:avg(H.y,S.y,.25)});
  add('Chest','Spine',S);
  add('Neck','Chest',{x:S.x,y:avg(S.y,E.y,.25)});
  add('Head','Neck',{x:E.x,y:faceY+skull*.69});
  bind(['Torso','Front seam'],['Hips','Spine','Chest'],'bones',L*.055);
  bind(['Neck'],['Neck']);
  bind(['Head','Hair mass'],['Head']);
  let upright=true;
  for(const side of ['left_','right_']){
    const [eye,s,e,w,h,k,a]=['eye','shoulder','elbow','wrist','hip','knee','ankle'].map(key=>J[side+key]);
    const suffix=side==='left_'?'.L':'.R';
    const R=Math.max(S.r*.2,L*.033);
    const limb=(label,parent,p,z=0)=>add(label+suffix,parent,p,z);
    limb('Eye','Head',eye,d*.88);
    limb('UpperArm','Chest',s);
    limb('Forearm','UpperArm'+suffix,e);
    limb('Hand','Forearm'+suffix,w,R);
    limb('Thigh','Hips',h);
    limb('Shin','Thigh'+suffix,k,R*.34);
    limb('Foot','Shin'+suffix,a);
    bind([side+'eye'],['Eye'+suffix]);
    bind([side+'arm'],['UpperArm'+suffix,'Forearm'+suffix,'Hand'+suffix],'bones',R);
    bind([side+'hand'],['Hand'+suffix]);
    bind([side+'leg'],['Thigh'+suffix,'Shin'+suffix,'Foot'+suffix],'bones',R);
    bind([side+'foot'],['Foot'+suffix]);
    upright&&=h.y<k.y&&k.y<a.y&&Math.abs(a.y-A.y)<.025*L;
  }
  clip('Idle','idle',3.6,.55);
  if(upright){
    clip('Walk','walk',1.2,.75);
    clip('Run','run',.8,.85);
  }
  writeFileSync(rigTarget,JSON.stringify({joints,bindings,links:[],colliders:[],clips},null,2)+'\n',{flag:'wx'});
  console.log('Review the pivots and bindings in designs/'+name+'-draft.rig.json.');
}
save(target);
console.log('Review and customize designs/'+name+'-draft.json before final fitting.');
