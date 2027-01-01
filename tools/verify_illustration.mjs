// Run on one or more flat static or live-rigged BloodModel exports.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createLive} from '../live/core.mjs';

const wasm=readFileSync(existsSync('bin/bloodlive.wasm')?'bin/bloodlive.wasm':'live/bloodlive.wasm');
const paths=process.argv.slice(2);
assert(paths.length,'Pass at least one BloodModel GLB');
for(const path of paths){
  const model=createLive(readFileSync(path),wasm);
  const width=(a,b)=>model.ramps[4*(16*a+b)+3];
  const taper=i=>model.ramps[1024+4*i+3];
  assert.equal(width(2,0),255,'Missing illustrated runtime');
  assert.equal(width(4,2),0,'Crown intersections should be hidden');
  assert(width(4,1)>width(4,4),'The silhouette should be stronger than a lock seam');
  assert(taper(0)<taper(150)&&taper(255)<taper(150),'Expected a tapered stroke');
  for(const m of model.meshes){
    assert.equal(m.joints.length,m.pos.length/3*4);
    assert.equal(m.weights.length,m.joints.length);
    if(model.meta.static)for(let i=0;i<m.weights.length;i+=4){
      assert.equal(m.joints[i],0);
      assert.equal(m.weights[i],1);
    }
  }
  for(let i=0;i<30;i++)model.advance(1/60);
  assert(model.palette.every(Number.isFinite));
  if(model.meta.static)assert.deepEqual(Array.from(model.palette),[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
  console.log('PASS',path,model.meta.static?'static':'rigged',model.meshes.length,'parts');
}
