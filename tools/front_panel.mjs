// Infer each character from only its front view. No reference mesh is read
// by the generator. Both arms of this comparison use the same target masks.
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {renderCandidate} from './benchmark.mjs';
const [source,label,control]=process.argv.slice(2);
if(!control||![source,label].every(s=>/^[a-z][a-z0-9_-]{0,35}$/i.test(s??'')))throw Error('node tools/front_panel.mjs PANEL NEW_LABEL CONTROL_EXE');
const dir='generated/'+label,exe=process.platform==='win32'?'bin/bloodmodel.exe':'bin/bloodmodel';
const json=f=>JSON.parse(read(f));
const digest=f=>createHash('sha256').update(read(f)).digest('hex');
const panel=json('generated/'+source+'/report.json');
const result={baseline:digest(control),current:digest(exe),subjects:[]};
const run=(app,...args)=>execFileSync(app,args,{timeout:180000,windowsHide:true});
mkdirSync(dir);
for(const [i,row] of panel.subjects.entries()){
  const src='generated/'+source+'-'+i+'/front.png';
  const truth=read(row.input);
  if(digest(row.input)!==row.hash)throw Error('Reference changed');
  const record={input:row.input,front:digest(src),angles:{}};
  for(const [name,app] of [['baseline',control],['current',exe]]){
    if(digest(app)!==result[name])throw Error('Executable changed');
    run(app,src,'figure',dir+'/'+i+'-'+name,'fit','-','-','-','off','-','-','--complete');
    record[name]=0;
  }
  for(const deg of [45,90,135,180,225,270,315]){
    const angle=deg*Math.PI/180,base=dir+'/'+i+'-'+deg;
    const target=base+'-target.png';
    write(target,renderCandidate(truth,angle,false).image);
    const scores={};
    for(const name of ['baseline','current']){
      const stem=base+'-'+name;
      write(stem+'.png',renderCandidate(read(dir+'/'+i+'-'+name+'.glb'),angle,false).image);
      run(exe,target,stem+'.png',stem,'benchmark');
      scores[name]=json(stem+'.score.json').iou;
      record[name]+=scores[name]/7;
    }
    record.angles[deg]=scores;
  }
  console.log(row.input,record.baseline,record.current);
  result.subjects.push(record);
}
result.mean=Object.fromEntries(['baseline','current'].map(k=>[k,result.subjects.reduce((s,v)=>s+v[k],0)/result.subjects.length]));
write(dir+'/report.json',JSON.stringify(result,null,2));
console.log(result.mean);
