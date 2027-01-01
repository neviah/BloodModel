import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {createLive} from '../live/core.mjs';
import {sensedTrail} from '../live/levels.mjs';
const bytes=read('live/bloodlive.wasm');
for(const file of ['lumi-next','pip-next']){
  const m=createLive(read('examples/'+file+'.glb'),bytes);
  assert(m.ground);
  m.choose(m.clips.findIndex(c=>['Walk','Trot'].includes(c.name)));
  m.reset();
  m.options.surface=sensedTrail(m);
  let peak=0,hits=0;
  for(let j=0;j<240;j++){
    m.options.bank=.024*m.meta.height*Math.sin(.035*j+.1);
    m.advance(1/120);
    const a=m.ground.buffer;
    for(const [k,{foot}] of m.ground.legs.entries()){
      const i=16*k;
      if(!a[i+15])continue;
      peak=Math.max(peak,Math.abs(foot.world[13]-a[i+10]));
      hits++;
    }
  }
  console.log(file,hits,'hits, max IK residual (mm)',peak*1e3);
  assert.equal(hits,m.ground.legs.length*240);
  assert(peak<.001);
  m.options.play=false;
  const surface=h=>[-2,h,-2,2,h,-2,0,h,2];
  const baseHeight=()=>0;
  m.options.surface=()=>({triangles:[...surface(.01),...surface(.025),...surface(5)],baseHeight});
  m.advance(1/120);
  const v=m.ground.buffer;
  assert(Math.abs(v[10]-v[4]-v[5]-.025)<.00001);
  m.options.surface=()=>({triangles:surface(5),baseHeight});
  m.advance(1/120);
  assert.equal(v[15],0);
  assert(m.palette.every(Number.isFinite));
}

// Perpendicular edges cross between endpoints without a triangle contact.
const w=new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
w.__wasm_call_ctors?.();
function edges(capsule){
  const n=capsule?2:4,links=capsule?1:2;
  const len=48+4*links+13824,ptr=w.blood_alloc(len*4,16);
  const a=new Float32Array(w.memory.buffer,ptr,len);
  a.fill(0);
  for(const [i,x,y,z,inv] of [[0,-.1,.01,0,1],[12,.1,.01,0,1],[24,0,0,-.1,0],[36,0,0,.1,0]]){
    a[i]=inv;a.set([x,y,z,x,y,z,x,y+.025*inv,z],i+1);
    a[i+10]=inv?.001:.003;
  }
  a.set([0,1,.2,.86],48);
  if(!capsule)a.set([2,3,.2,.86],52);
  assert.equal(w.bm_fabric(ptr,len,n,links,0,+capsule,1,0,0,0),1);
  assert(a[5]>0&&a[17]>0);
  console.log('PASS swept edge vs',capsule?'capsule':'pinned edge');
}
edges(false);edges(true);
