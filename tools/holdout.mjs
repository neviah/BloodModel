// Reproducible front-only reconstruction. Only the scorer reads the hidden renders.
import {readFileSync as read,writeFileSync as write,mkdirSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {model} from './model.mjs';
import {renderCandidate} from './benchmark.mjs';
import {createLive} from '../live/core.mjs';
import {elevation} from '../live/levels.mjs';

const native=process.platform==='win32'?'bin/bloodmodel.exe':'bin/bloodmodel';
const wasm=()=>read(existsSync('bin/bloodlive.wasm')?'bin/bloodlive.wasm':'live/bloodlive.wasm');
const digest=file=>createHash('sha256').update(read(file)).digest('hex');
const run=(exe,...args)=>execFileSync(exe,args,{windowsHide:true,timeout:120000});
const rounded=x=>+x.toFixed(6);

// Compare the same stride speed, ground, stance windows and sample times.
// Ankle displacement is a proxy. It cannot establish sole contact.
export function stance(data,track,belt){
  const m=createLive(data,wasm());
  const clip=m.clips.findIndex(c=>c.name==='Walk'||c.name==='Trot');
  if(clip<0)throw Error('No Walk or Trot');
  m.options.live=false;m.options.speed=.5;m.choose(clip);m.reset();
  belt??=m.meta.travel?.[clip];
  if(!(belt>0))throw Error('Need terrain travel metadata or explicit comparison stride');
  const feet=m.bones.filter(b=>/^(Fore\.)?Foot\.[LR]$/.test(b.name));
  if(feet.length<2)throw Error('Missing feet');
  const anchors=new Map(),height=[],drift=[];
  const steps=Math.round(240*m.clip.seconds);
  for(let i=0;i<steps;i++){
    const phase=i/steps;
    for(const foot of feet){
      const left=foot.name.endsWith('.L')!==foot.name.startsWith('Fore.');
      if((phase<.5)!==left)continue;
      const z=foot.world[14]+phase*belt,x=foot.world[12];
      if(!anchors.has(foot))anchors.set(foot,[x,z]);
      const [x0,z0]=anchors.get(foot);
      height.push(1000*Math.abs(foot.world[13]+foot.inverse[13]-elevation(track,z/belt)));
      drift.push(1000*Math.hypot(z-z0,x-x0));
    }
    m.advance(1/120);
  }
  const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
  return {samples:height.length,belt,ankleMAE_mm:rounded(mean(height)),maxDrift_mm:rounded(Math.max(...drift))};
}

function subject(stem,random,i){
  const {oval,loft,save,parts}=model({width:1000,height:1000,origin:500,metres:1.7});
  const accent=[0xa93b50,0x287069,0x5861aa,0xcc8027][i%4],skin=0xdb9c75,boot=0x283445;
  const head=68+random()*46,top=67+2*head,waist=475+random()*85;
  const w=90+55*random(),d=w*(.45+.32*random()),leg=w*(.30+random()*.09);
  oval('Head',skin,0,50+head,0,head*.91,head,head*.94);
  oval('Crown',boot,0,25+head,-head*.22,head*.96,head*.78,head*.96);
  oval('Neck',skin,0,top-12,0,34,50,35);
  loft('Jacket',accent,[[0,top-10,0,w*.52,d*.58],[0,top+25,0,w,d],[0,waist-75,1,.81*w,.85*d],[0,waist,0,.96*w,d]],3);
  oval('Belt',boot,0,waist-29,0,.94*w,18,d*1.03);
  if(i%2)oval('Pack',0x81492f,0,(waist+top)/2,-d,66,87,33+random()*26);
  for(const s of [-1,1]){
    oval('Eye',boot,s*head*.34,55+head,head*.85,8,13,7);
    const x=s*w*1.09;
    loft('Sleeve',accent,[[x*.84,top+10,0,15,18],[x,top+36,0,31,34],[x*1.25,waist-46,3,25,26]],3);
    oval('Mitten',skin,x*1.25,waist-22,4,26,42,31);
    const hip=s*w*.46;
    loft('Leg',0x364c72,[[hip,waist-16,0,leg*1.19,leg*1.35],[hip*1.12,710,4,leg,leg*1.1],[hip*1.27,906,0,leg*.74,leg*.85]],3);
    oval('Boot',boot,hip*1.27,909,leg*.43,leg,43,leg*(1.32+.56*random()));
  }
  // Uneven control spacing can make cubic lofts turn back at the shoulder.
  // Keep every authored knot and interpolate Y linearly on affected parts.
  for(const {kind,rows} of parts){
    if(kind!=='loft'||!rows.some((r,j)=>j>0&&r[1]<=rows[j-1][1]))continue;
    for(let j=0;j+3<rows.length;j+=3){
      const y=rows[j][1],dy=(rows[j+3][1]-y)/3;
      rows[j+1][1]=y+dy;rows[j+2][1]=y+2*dy;
    }
  }
  save(stem+'.json');
  run(native,'references/canvas.png',stem+'.json',stem);
}
const views=['front','side','back'];
function frame(stem,view){
  const file=stem+'-'+view+'.png';
  write(file,renderCandidate(read(stem+'.glb'),view).image);
  return file;
}
function main(){
  const [title,seed,control=native]=process.argv.slice(2);
  if(!/^[a-z][a-z0-9_-]{0,48}$/i.test(title??'')||!/^\d{1,9}$/.test(seed??''))
    throw Error('Usage: node tools/holdout.mjs NEW_LABEL SEED [PREVIOUS_EXE]');
  const dir='generated/'+title,terrain='designs/trail.json',track=JSON.parse(read(terrain));
  let state=+seed;
  const random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
  const report={seed,sampleHz:240,baseline:digest(control),current:digest(native),track,results:[]};
  mkdirSync('generated',{recursive:true});mkdirSync(dir);
  let html='<!doctype html><meta charset="utf-8"><title>BloodModel · Holdout</title><style>body{max-width:1100px;margin:auto;padding:3%;font:16px system-ui;background:#172232;color:white}section{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}img{width:100%;background:#e9eef6;border-radius:8px}h2{margin-top:2em}b{color:#86d8cb}</style><h1>BloodModel · Front-only test</h1><p>Seed '+seed+' · Each row shows the target, baseline and candidate. Only the front is supplied to either build. Drift and height measure stance ankles on the same virtual trail.</p>';
  for(let i=0;i<4;i++){
    const stem=dir+'/subject-'+i,target=stem+'-truth',row={subject:i};
    report.results.push(row);
    try{
      subject(target,random,i);
      const image=frame(target,'front');
      const before=stem+'-before',after=stem+'-after';
      for(const [exe,out,args] of [[control,before,[]],[native,after,['--complete','--terrain',terrain]]])
        run(exe,image,'figure',out,'fit','-','-','-','off','-','-',...args,'--rig','auto');
      row.input=digest(image);
      row.after=stance(read(after+'.glb'),track);
      row.before=stance(read(before+'.glb'),track,row.after.belt);
      html+='<h2>Character '+(i+1)+'</h2><section><b>Target</b><b>Baseline</b><b>Candidate</b>';
      for(const view of views){
        const original=view==='front'?image:frame(target,view);
        html+='<div><img src="'+original.slice(dir.length+1)+'">'+view+'</div>';
        for(const [key,out] of [['before',before],['after',after]]){
          const test=frame(out,view),score=out+'-'+view;
          run(native,original,test,score,'benchmark');
          const v=row[key][view]=JSON.parse(read(score+'.score.json'));
          html+='<div><img src="'+test.slice(dir.length+1)+'">IoU '+v.iou.toFixed(3)+' · F1 '+v.boundary_f1.toFixed(3)+'</div>';
        }
      }
      html+='</section><p>Mean ankle error '+row.before.ankleMAE_mm+' → '+row.after.ankleMAE_mm+' mm · Maximum drift '+row.before.maxDrift_mm+' → '+row.after.maxDrift_mm+' mm</p>';
    }catch(e){row.error=e.message;process.exitCode=1;console.error(row.error);html+='<p>Failed. See report.json.</p>'}
    write(dir+'/report.json',JSON.stringify(report,null,2));
    write(dir+'/index.html',html);
    console.log('Finished subject',i);
  }
  const ok=report.results.filter(r=>!r.error);
  for(const key of ['before','after']){
    const mean=f=>rounded(ok.reduce((a,r)=>a+f(r[key]),0)/ok.length);
    if(ok.length)report[key]={completed:ok.length,ankleMAE_mm:mean(r=>r.ankleMAE_mm),maxDrift_mm:mean(r=>r.maxDrift_mm),
      ...Object.fromEntries(views.map(v=>[v,mean(r=>r[v].iou)]))};
    console.log(key,report[key]);
  }
  write(dir+'/report.json',JSON.stringify(report,null,2));
}
if(import.meta.main)main();
