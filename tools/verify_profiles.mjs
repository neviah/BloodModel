// Side-view fixtures generated entirely from local procedural shapes.
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {strict as assert} from 'node:assert';
import {model} from './model.mjs';
import {renderCandidate} from './benchmark.mjs';
import {parseModel} from '../live/core.mjs';
const exe=process.platform==='win32'?'bin/bloodmodel.exe':'bin/bloodmodel';
const label=process.argv[2];
if(!/^[a-z][a-z0-9_-]{0,52}$/i.test(label??''))throw Error('Pass a new test directory name');
const folder='generated/'+label;
mkdirSync('generated',{recursive:true});mkdirSync(folder);
for(const legs of [0,2,3,4]){
  const stem=folder+'/body'+legs;
  const {oval,save}=model({width:1000,height:1000,origin:500,metres:1.5});
  oval('Body',0x266582,0,450,0,321,124,83);
  oval('Head',0x328dae,-308,414,0,112,98,90);
  oval('Tail',0x60ceb2,321,450,0,100,44,25);
  for(let i=0;i<legs;i++)oval('Foot',0x193351,-210+420*i/(legs-1),628,0,37,145,32);
  save(stem+'.json');
  execFileSync(exe,['references/canvas.png',stem+'.json',stem+'-truth']);
  write(stem+'.png',renderCandidate(read(stem+'-truth.glb'),'front').image);
  const out=stem+'-test';
  execFileSync(exe,[stem+'.png','creature',out,'fit','-','-','-','on','-','-','--rig','auto']);
  const plan=JSON.parse(read(out+'.anatomy.json'));
  const {bones,clips}=parseModel(read(out+'.glb'));
  assert.equal(plan.mirrored_pairs,legs);
  assert.equal(plan.family,legs===0?'axial':legs===2?'quadruped':'many-legged');
  assert.equal(bones.filter(b=>/^(Fore\.)?Foot\.|^Paw\./.test(b.name)).length,2*legs);
  assert(clips.some(c=>c.name===(legs?'Trot':'Swim')));
  console.log('PASS',plan.family,legs,'pairs',bones.length,'bones');
}
