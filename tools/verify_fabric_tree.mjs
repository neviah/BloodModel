import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLive} from '../live/core.mjs';
import {denseCloth} from '../live/fabric.mjs';

// Exercise every link as a moving crossing, with a pinned edge in a
// different scheduling phase. The old stride selected only one of the pair.
const wasm=readFileSync('live/bloodlive.wasm');
const e=new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports;
e.__wasm_call_ctors?.();
assert.equal(e.bm_fabric_tree(),1);
const links=521,n=2*links,start=n*12,base=start+links*4;
const len=base+13824+14*links,ptr=e.blood_alloc(len*4,16);
const a=new Float32Array(e.memory.buffer,ptr,len);
const point=(i,x,y,z,mobile)=>{
  a[i]=mobile;
  a.set([x,y,z,x,y,z,x,y+.025*mobile,z],i+1);
  a[i+10]=.001;
};
for(let k=0;k<links;k++){
  const x=(k%20)*.04,z=Math.floor(k/20)*.04;
  point(k*24,x-.01,.01,z,1);
  point(k*24+12,x+.01,.01,z,1);
  a.set([2*k,2*k+1,.02,.86],start+k*4);
}
const initial=a.slice(0,base);
let collisions=0;
for(let phase=0;phase<3;phase++){
  a.set(initial);
  for(let k=0;k<links-1;k+=2){
    const x=a[k*24+4]+.01,z=a[k*24+6];
    point(k*24+24,x,0,z-.01,0);
    point(k*24+36,x,0,z+.01,0);
  }
  assert.equal(e.bm_fabric(ptr,len,n,links,0,0,1,0,0,2+phase),1);
  for(let k=0;k<links-1;k+=2){
    const i=k*24;
    assert(a[i+5]>.0019&&a[i+17]>.0019,'Missed pair '+k);
    assert.equal(a[i+29],0);
    assert.equal(a[i+41],0);
    collisions++;
  }
  assert(a[(links-1)*24+5]<0,'Free edge was falsely blocked');
}
assert.equal(e.bm_fabric(ptr,len-1,n,links,0,0,1,0,0,2),0);
console.log('PASS interactive edge crossings',collisions,'of',3*Math.floor(links/2));

// A fast segment passes over a capsule while both segment endpoints clear it.
a.fill(0);
point(0,-.1,.01,0,1);
point(12,.1,.01,0,1);
point(24,0,0,-.1,0);
point(36,0,0,.1,0);
a.set([0,1,.2,.86],48);
assert.equal(e.bm_fabric(ptr,52+13824+14+7,2,1,0,1,1,0,0,2),1);
assert(a[5]>.0019&&a[17]>.0019);
console.log('PASS interactive edge vs capsule');

// Optionally give this script the v0.6.0 WebAssembly file. Rotate run order
// to reduce bias from competing workloads. No timing threshold in tests.
if(process.argv[2]){
  const prior=readFileSync(process.argv[2]),ridge=readFileSync('examples/ridge.glb');
  const exports=WebAssembly.Module.exports(new WebAssembly.Module(prior)).map(e=>e.name);
  assert(exports.includes('bm_terrain')&&!exports.includes('bm_fabric_tree'),'Expected v0.6.0');
  const cases=['rotating','tree','exhaustive'].map(mode=>{
    const bytes=mode==='tree'?wasm:prior;
    const mesh=denseCloth(createLive(ridge,bytes),bytes);
    return {mode,mesh,times:[]};
  });
  for(let i=0;i<17;i++)for(let j=0;j<3;j++){
    const {mode,mesh,times}=cases[(i+j)%3];
    const t=performance.now();
    mesh.step(i/60,9,false,mode==='exhaustive');
    if(i>=2)times.push(performance.now()-t);
  }
  for(const {mode,times} of cases)console.log(mode,'median ms',times.sort((a,b)=>a-b)[7].toFixed(2));
}
