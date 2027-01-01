// Verify exported terrain curves, LOD hysteresis and the separate dense solver.
import {strict as assert} from 'node:assert';
import {readFileSync as read,existsSync} from 'node:fs';
import {createLive} from '../live/core.mjs';
import {denseCloth} from '../live/fabric.mjs';
import {selectLevel} from '../live/levels.mjs';
import {stance} from './holdout.mjs';

const file=process.argv[2]||'generated/lumi-next.glb';
const data=read(file);
const wasm=read(existsSync('bin/bloodlive.wasm')?'bin/bloodlive.wasm':'live/bloodlive.wasm');
const m=createLive(data,wasm),mesh=denseCloth(m,wasm);
let level=0;
assert.deepEqual([1,.64,.68,.29,.32,.49,.8].map(z=>level=selectLevel(level,z)),[0,1,1,2,2,1,0]);
const contact=stance(data,m.meta.ground);
assert(contact.ankleMAE_mm<1&&contact.maxDrift_mm<1,JSON.stringify(contact));
console.log('PASS level transitions and terrain',contact);
assert(mesh&&mesh.pinned>0&&mesh.n>mesh.pinned,'Expected at least one cloth panel');
const {n,pinned,links,faces,mappings}=mesh;
let participating=0;
for(const part of m.meshes)if(part.joints.some((id,k)=>part.weights[k]>.001&&m.bones[id].kind===2))
  participating+=part.pos.length/3;
assert.equal(mappings.reduce((s,p)=>s+p.ids.length,0),participating);
const output=new Float32Array(mesh.vertices*6);
let peak=0,free=0;
const gust=new Float32Array(n*3);
function simulate(wind){
  m.reset();m.options.play=false;
  mesh.step(0,0,true);
  for(let t=1;t<=35;t++){
    m.advance(1/60);
    mesh.step(t/60,wind);
    for(let j=0;j<n;j++){
      const k=j*12,a=mesh.data;
      const d=Math.hypot(a[k+4]-a[k+1],a[k+5]-a[k+2],a[k+6]-a[k+3]);
      if(a[k]===0)assert.equal(d,0,'Anchor moved');
      else peak=Math.max(peak,d);
    }
  }
  mesh.upload(output);assert(output.every(Number.isFinite));
  for(let j=0;j<n;j++)for(let k=0;k<3;k++){
    const p=mesh.data[12*j+4+k];
    if(wind===0)gust[j*3+k]=p;
    else free=Math.max(free,Math.abs(p-gust[j*3+k]));
  }
}
simulate(0);simulate(11);
assert(free>m.meta.height*.0001&&peak<m.meta.height*.35);
const original=mesh.data.slice();
mesh.step(0,0,true);
for(let i=0;i<n;i++)for(let q=1;q<=3;q++)
  assert.equal(mesh.data[i*12+q],mesh.data[i*12+q+3]);
const a=12*(n+2*(m.capsules.length+m.meta.balls.length));
mesh.data[a]=n;
assert.throws(()=>mesh.step(0,0),/Invalid cloth topology/);
mesh.data.set(original);
console.log('PASS mesh cloth',{participating,n,pinned,links:links.length/4,faces:faces.length/3,windResponse_mm:1000*free});

// Synthetic fast crossing against a pinned triangle and a sweeping capsule.
const e=new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports;
e.__wasm_call_ctors?.();
function crossing(cap){
  const count=cap?1:4,rows=cap?3:4;
  const len=12*rows+(cap?0:3)+13824;
  const ptr=e.blood_alloc(4*len,16)>>>0;
  const x=new Float32Array(e.memory.buffer,ptr,len);
  x.fill(0);x[0]=1;
  x[2]=x[5]=.01;x[8]=.04;x[10]=.001;
  if(cap){
    for(const i of [12,24]){
      x[i+1]=x[i+4]=x[i+7]=i===12?-.2:.2;
      x[i+2]=.012;x[i+5]=x[i+8]=-.01;x[i+10]=.003;
    }
  }else{
    for(const [i,u,v] of [[12,-.2,-.2],[24,.2,-.2],[36,0,.2]]){
      x[i+1]=x[i+4]=x[i+7]=u;x[i+3]=x[i+6]=x[i+9]=v;
    }
    x.set([1,2,3],48);
  }
  assert.equal(e.bm_fabric(ptr,len,count,0,cap?0:1,+cap,1,0,0,0),1);
  assert(x[5]>(cap?.012:0),'Cloth crossed a collider '+x[5]);
}
crossing(false);crossing(true);
console.log('PASS dense swept triangle and capsule crossings');
