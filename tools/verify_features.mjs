// Checks for the detailed and auto-rigged Lumi example in ADVANCED.md.
import {readFileSync as read} from 'node:fs';
import {createLive} from '../live/core.mjs';
import assert from 'node:assert/strict';
const wasm=read('live/bloodlive.wasm');
const readJson=f=>JSON.parse(read(f,'utf8'));
const report=readJson('generated/lumi-plus.refine.json');
assert(report.accepted>0 && report.after.every((v,i)=>v<=report.before[i]+.001));
for(const file of ['lumi-plus','lumi-auto']){
  const m=createLive(read('generated/'+file+'.glb'),wasm);
  assert(m.ramps?.length===3072 && m.ramps[0]<m.ramps[4*215]);
  assert(m.triangles.length>=16 && m.capsules.length===8);
  const count=prefix=>m.bones.filter(b=>b.name.startsWith(prefix)).length;
  assert.equal(count('Digit'),10);
  assert.equal(count('Knuckle'),10);
  const speech=m.clips.findIndex(c=>c.name==='Dialogue');
  assert(speech>=0);
  m.choose(speech);
  const jaw=m.bones.find(b=>b.name==='Jaw'),brow=m.bones.find(b=>b.name==='Brow.L');
  let opening=0,closure=1,lift=0;
  for(let i=0;i<210;i++){
    m.advance(1/60);
    opening=Math.max(opening,jaw.pose[8]);closure=Math.min(closure,jaw.pose[8]);
    lift=Math.max(lift,brow.pose[1]-brow.rest[1]);
    assert(m.palette.every(Number.isFinite));
  }
  assert(opening>1 && closure<.1 && lift>.001);
  const finger=m.bones.find(b=>b.name.startsWith('Knuckle'));
  m.choose(m.clips.findIndex(c=>c.name==='Run'));
  for(let i=0;i<22;i++)m.advance(1/60);
  assert(Math.abs(finger.pose[3])>.15);
  console.log('PASS',file,m.bones.length,'joints,',m.triangles.length,'cloth contacts, finger, brow and speech tracks');
}
// A loose particle near the interior of a pinned triangle is too far from
// its corners to be repelled by pairwise separation alone.
const e=new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports;
e.__wasm_call_ctors?.();
const p=e.blood_alloc(53*4,16),data=new Float32Array(e.memory.buffer,p,53);
data.set([0,0,0],1);data.set([1,0,0],13);data.set([0,1,0],25);
data.set([2,.3,.3,.002],36);data[46]=.01;
data.set([1,0,0,1,2],48);
for(const reset of [1,0])assert.equal(e.bm_step(p,53,4,0,0,1,0,0,0,1,reset),1);
assert(data[42]>.015);
data[52]=99;
assert.equal(e.bm_step(p,53,4,0,0,1,0,0,0,1,0),0);
console.log('PASS cloth triangle interior and invalid index rejection');
