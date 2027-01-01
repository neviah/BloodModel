// Benchmark a walking, skinned garment at full resolution. Run with an
// extracted v0.8.0 runtime. Only the cloth update is inside the timer.
import {strict as assert} from 'node:assert';
import {readFileSync as read} from 'node:fs';
import {createLive} from '../live/core.mjs';
import {denseCloth} from '../live/fabric.mjs';

if(!process.argv[2])throw Error('node tools/verify_cloth_speed.mjs BASELINE_WASM [--budget]');
const glb=read('examples/ridge.glb');
const cases=[read(process.argv[2]),read('live/bloodlive.wasm')].map(bytes=>{
  const model=createLive(glb,bytes);
  model.choose(model.clips.findIndex(c=>c.name==='Walk'));
  model.options.play=true;
  model.reset();
  const cloth=denseCloth(model,bytes);
  assert(cloth);
  return {model,cloth,dt:[]};
});
const [a,b]=cases.map(c=>c.cloth);
assert.equal(a.n,b.n);
assert.deepEqual(a.links,b.links);
assert.deepEqual(a.faces,b.faces);
let peak=0;
for(let i=0;i<70;i++){
  for(let j=0;j<2;j++){
    const {model,cloth,dt}=cases[(i+j)%2];
    model.advance(1/60);
    const wind=i<18?0:i<43?9:-5;
    const start=performance.now();
    cloth.step(i/60,wind);
    const elapsed=performance.now()-start;
    if(i>=10)dt.push(elapsed);
  }
  for(let k=0;k<a.n*12;k+=12)for(let axis=4;axis<7;axis++){
    const delta=Math.abs(a.data[k+axis]-b.data[k+axis]);
    assert(Number.isFinite(delta));
    peak=Math.max(delta,peak);
    if(!b.data[k])assert.equal(b.data[k+axis],b.data[k+axis-3]);
  }
}
const results=cases.map(({dt})=>{
  dt.sort((x,y)=>x-y);
  return {medianMs:(dt[29]+dt[30])/2,p95Ms:dt[56],withinBudget:dt.filter(t=>t<=1000/60).length};
});
console.log({vertices:a.n,faces:a.faces.length/3,links:a.links.length/4,
  maxAxisDeltaMm:peak*1000,measuredTicks:60,baseline:results[0],current:results[1],
  speedup:results[0].medianMs/results[1].medianMs});
assert(peak<1e-6,'Unexpected difference in vertex positions');
if(process.argv.includes('--budget'))assert(results[1].p95Ms<=1000/60,'Cloth p95 over 16.67 ms');
