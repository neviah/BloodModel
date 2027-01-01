// Validate the actual family of exports, including shared skeletons and samples.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {parseModel} from '../live/core.mjs';

function checkModel(name) {
  const bytes=readFileSync(name), g=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
  const m=parseModel(bytes);
  const triangles=m.meshes.reduce((sum,p)=>sum+p.indices.length/3,0);
  let mapped=0;
  for(const p of m.meshes) {
    if(!p.detail) continue;
    mapped++;
    assert.equal(p.tangent.length/4,p.pos.length/3);
    assert.equal(p.detail.length/2,p.pos.length/3);
    assert.equal(p.layer%2,0);
    assert(m.maps[p.layer] && m.maps[p.layer+1]);
    for(let j=0;j<p.pos.length/3;j++){
      const t=p.tangent.subarray(4*j,4*j+3);
      assert(Math.abs(Math.hypot(...t)-1)<1e-4);
      assert(Math.abs(t.reduce((s,u,k)=>s+u*p.normal[3*j+k],0))<1e-4);
      assert.equal(Math.abs(p.tangent[4*j+3]),1);
    }
  }
  assert.equal(g.materials.filter(mat=>mat.normalTexture).length,mapped);
  for(const png of m.maps){
    assert.equal(png.readUInt32BE(16),96);
    assert.equal(png.readUInt32BE(20),96);
  }
  console.log(name, triangles,'triangles,',bytes.length,'bytes,',m.bones.length,'joints,',m.clips.length,'clips,',mapped,'mapped parts');
  return {m,triangles,mapped};
}
const [stem='generated/lumi-studio5']=process.argv.slice(2);
const base=checkModel(stem+'.glb');
assert(base.mapped>0);
for(const [suffix,max] of [['game',32000],['distance',6000]]){
  const result=checkModel(stem+'.'+suffix+'.glb');
  assert(result.triangles<=max);
  assert.equal(result.mapped,base.mapped);
  assert.deepEqual(result.m.meshes.map(m=>m.name),base.m.meshes.map(m=>m.name));
  assert.deepEqual(result.m.bones,base.m.bones);
  assert.deepEqual(result.m.clips,base.m.clips);
}
console.log('PASS joint hierarchy, inverse bind matrices, clips and material channels agree across levels.');
