// Deterministic substep tests. These drive the same exported Blood solver as
// the offline viewer. Each crossing starts and ends clear of the obstacle.
import assert from 'node:assert/strict';
import {readFileSync as read,existsSync} from 'node:fs';
const compare=process.argv[2]==='--baseline';
if(compare&&!process.argv[3])throw Error('Use --baseline followed by the path to the previous WASM.');
const moduleBytes=read((compare?process.argv[3]:process.argv[2])??(existsSync('bin/bloodlive.wasm')?'bin/bloodlive.wasm':'live/bloodlive.wasm'));
const wasm=new WebAssembly.Instance(new WebAssembly.Module(moduleBytes)).exports;
wasm.__wasm_call_ctors?.();
const modern=wasm.bm_ccd?.()===1;
if(!compare)assert(modern,'Rebuild bloodlive.wasm for swept contact tests.');
let crossings=0,stopped=0;
function crossing(condition,name){
  ++crossings;
  if(condition)++stopped;
  if(compare){console.log(condition?'BLOCKED':'MISSED',name);return}
  check(condition,name);
}
let checks=0;
function check(condition,name){
  if(compare)return;
  assert(condition,name);
  console.log('PASS',name);
  checks++;
}
function rig(nodes,{edges=[],balls=[],faces=[],capsules=[],legacy=false}={}){
  const ext=12*nodes.length+4*(edges.length+balls.length);
  const tail=[faces.length,capsules.length,...faces.flat(),...capsules.flat()];
  const size=ext+tail.length+(legacy||!modern?0:3*balls.length);
  const ptr=wasm.blood_alloc(size*4,16)>>>0;
  const a=new Float32Array(wasm.memory.buffer,ptr,size);
  a.fill(0);
  nodes.forEach(([kind,x,y,z],i)=>{
    a.set([kind,x,y,z],12*i);
    a[12*i+10]=.01;
  });
  a.set([...edges.flat(),...balls.flat(),...tail],12*nodes.length);
  function solve(reset=0,len=size){
    return wasm.bm_step(ptr,len,nodes.length,edges.length,balls.length,1,0,0,0,1,reset);
  }
  function step(reset=0){
    assert.equal(solve(reset),1);
    assert(a.every(Number.isFinite));
  }
  function move(i,axis,distance){
    if(nodes[i][0]===0) a[12*i+1+axis]+=distance;
    else a[12*i+7+axis]-=distance*(1+(nodes[i][0]===1?12:9.5)/120);
  }
  step(1);
  return {a,ext,solve,step,move,size,x:i=>a[i*12+4],z:i=>a[i*12+6]};
}

{
  const r=rig([[1,0,0,0]],{balls:[[-.2,0,0,.04]]});
  r.a[12]=.2;
  r.step();
  crossing(r.x(0)>=.24999,'A translating sphere carries a strand through a 40 cm sweep');
  check(r.a.at(-3)===r.a[12],'Sphere history tracks this rig');
  r.step(1);
  r.step();
  check(Math.abs(r.x(0))<1e-6,'Reset clears velocity and collider history');
  check(r.solve(0,r.size-1)===0,'Reject incomplete history');
}
{
  const r=rig([[2,-.21,0,0]],{balls:[[0,0,0,.04]],legacy:true});
  r.move(0,0,.42);
  r.step();
  crossing(r.x(0)<=-.04999,'Legacy sidecar blocks fast cloth crossing a sphere');
}
{
  const r=rig([[0,-.21,-.7,0],[0,-.21,.7,0],[2,0,0,0],[1,0,0,.08]],{capsules:[[0,1,.04]]});
  r.move(0,0,.42);
  r.move(1,0,.42);
  r.step();
  crossing(r.x(2)>=.25999,'Moving capsule interior stops cloth');
  check(Math.abs(r.x(3))<1e-6,'A near miss leaves the adjacent strand free');
}
{
  const r=rig([[1,-.18,0,0],[2,.18,0,0]]);
  r.move(0,0,.36);
  r.move(1,0,-.36);
  r.step();
  crossing(r.x(1)-r.x(0)>=.01999 && Math.abs(r.x(0)+r.x(1))<1e-5,'Hair and cloth preserve order and share the correction');
}
for(const kind of [0,2]){
  const r=rig([[kind,0,0,0],[kind,1,0,0],[kind,0,1,0],[1,.25,.25,.16]],{faces:[[0,1,2]]});
  r.move(3,2,-.32);
  r.step();
  const surface=.5*r.z(0)+.25*r.z(1)+.25*r.z(2);
  crossing(r.z(3)-surface>.0159 && (kind===0?surface===0:surface<0),
    kind===0?'Pinned panel stops a fast hair tip':'Free fabric yields under hair contact');
}
{
  const r=rig([[0,0,0,-.15],[0,1,0,-.15],[0,0,1,-.15],[2,.25,.25,0]],{faces:[[0,1,2]]});
  for(let i=0;i<3;i++)r.move(i,2,.3);
  r.step();
  crossing(r.z(3)>.1659,'A sweeping fabric panel pushes the next layer');
}
{
  const r=rig([[1,-.4,0,.16],[1,.4,0,.16],[2,0,-.4,0],[2,0,.4,0]],{edges:[[0,1,.8,.98],[2,3,.8,.98]]});
  for(let i=0;i<2;i++)r.move(i,2,-.32);
  r.step();
  crossing(.5*(r.z(0)+r.z(1)-r.z(2)-r.z(3))>.0199,'Crossing long strands collide away from the endpoints');
  const before=r.a.slice();
  r.a[48]=.5;
  check(r.solve()===0 && r.a.slice(0,48).every((x,i)=>x===before[i]),'Invalid links fail before advancing');
}
console.log(stopped+'/'+crossings,'synthetic crossings blocked');
if(!compare)console.log(checks,'swept contact checks passed');
