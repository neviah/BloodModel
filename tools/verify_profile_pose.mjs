// Independent procedural side silhouette, deliberately without labels in
// the PNG. Verify the complete picture -> rigged GLB path and inspect outputs.
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {strict as assert} from 'node:assert';
import {model} from './model.mjs';
import {renderCandidate} from './benchmark.mjs';
import {parseModel} from '../live/core.mjs';
const exe=process.platform==='win32'?'bin/bloodmodel.exe':'bin/bloodmodel';
const label=process.argv[2];
if(!/^[a-z][a-z0-9_-]{0,52}$/i.test(label??''))throw Error('Pass a fresh output label');
const folder='generated/'+label;
mkdirSync('generated',{recursive:true});mkdirSync(folder);
for(const crest of [false,true]){
  const stem=folder+(crest?'/crest':'/runner');
  const {oval,loft,save}=model({width:1000,height:1000,origin:500,metres:1.6});
  oval('Body',0x28786e,0,454,0,302,121,84);
  oval('Head',0x1e7465,-274,368,0,104,103,86);
  oval('Tail',0x60b1ab,280,466,0,140,46,23);
  loft('Bent leg',0x16304a,[[0,480,0,50,45],[0,557,0,45,37],[-30,637,0,33,30],[14,744,0,32,27],[7,782,0,39,28]]);
  if(crest)loft('Dorsal',0xe8bc54,[[5,146,0,2,2],[5,346,0,110,37],[5,381,0,108,39]]);
  save(stem+'.json');
  execFileSync(exe,['references/canvas.png',stem+'.json',stem+'-truth']);
  write(stem+'.png',renderCandidate(read(stem+'-truth.glb'),'front').image);
  const out=stem+'-draft';
  execFileSync(exe,[stem+'.png','creature',out,'fit','-','-','-','on','-','-','--rig','auto']);
  const plan=JSON.parse(read(out+'.anatomy.json'));
  const {bones,clips}=parseModel(read(out+'.glb'));
  assert.equal(plan.family,'biped');
  assert(plan.support_votes[1]>=6);
  assert.equal(plan.dorsal_peak.length,crest?5:0);
  assert.equal(bones.filter(b=>b.name.startsWith('Foot.')).length,2);
  assert.equal(bones.filter(b=>b.name.startsWith('Wing.')).length,crest?6:0);
  assert.equal(clips.some(c=>c.name==='Flap'),crest);
  const knee=bones.find(b=>b.name==='Shin.L'),foot=bones.find(b=>b.name==='Foot.L');
  assert(Math.abs(knee.inverse[14]-foot.inverse[14])>.003);
  console.log('PASS',plan.family,plan.support_votes,clips.map(c=>c.name));
}
// The tall ear in front of Pip's wing masked its base in the fixed-span test.
const out=folder+'/pip';
execFileSync(exe,['examples/pip-input.png','creature',out,'fit','-','-','-','on','-','-','--rig','auto']);
const plan=JSON.parse(read(out+'.anatomy.json'));
const {bones,clips}=parseModel(read(out+'.glb'));
assert.equal(plan.family,'quadruped');
assert.equal(plan.dorsal_peak.length,5);
assert(Math.abs(plan.dorsal_peak[1]-340)<15);
assert.equal(bones.filter(b=>b.name.startsWith('Wing.')).length,6);
assert(clips.some(c=>c.name==='Flap'));
console.log('PASS Pip',plan.dorsal_peak);
