// Score diagonal views that neither reconstruction was given.
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {renderCandidate} from './benchmark.mjs';
const [label,truth,bm,bl]=process.argv.slice(2);
if(!bl||!/^[a-z][a-z0-9_-]*$/i.test(label??''))throw Error('Usage: node tools/withheld.mjs LABEL TRUTH.glb BLOODMODEL.glb BLOODLATHE.glb');
const dir='generated/'+label,exe=process.platform==='win32'?'bin/bloodmodel.exe':'bin/bloodmodel';
mkdirSync(dir);
const report={},mean={BloodModel:0,BloodLathe:0};
for(const deg of [45,135,225,315]){
  const stem=dir+'/'+deg;
  const target=stem+'-target.png';
  const frame=src=>renderCandidate(read(src),deg*Math.PI/180,false).image;
  write(target,frame(truth));
  report[deg]={};
  for(const [name,src] of [['BloodModel',bm],['BloodLathe',bl]]){
    const out=stem+'-'+name;
    write(out+'.png',frame(src));
    execFileSync(exe,[target,out+'.png',out,'benchmark']);
    const {iou,boundary_f1}=JSON.parse(read(out+'.score.json'));
    report[deg][name]={iou,boundary_f1};mean[name]+=iou/4;
  }
}
console.log(mean);
write(dir+'/report.json',JSON.stringify({report,mean},null,2));
