// Repeat the candidate arm against locally cached cardinal inputs and spin meshes.
import {execFileSync as run} from 'node:child_process';
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
const [source,label]=process.argv.slice(2);
if (![source,label].every(s=>/^[a-z][a-z0-9_-]{0,35}$/i.test(s??''))) throw Error('node tools/recheck_panel.mjs SOURCE_LABEL NEW_LABEL');
const json=path=>JSON.parse(read(path));
const saved=json('generated/'+source+'/report.json');
const exe=process.platform==='win32'?'bin/bloodmodel.exe':'bin/bloodmodel';
const digest=path=>createHash('sha256').update(read(path)).digest('hex');
const folder='generated/'+label;
mkdirSync(folder);
const results={source,baseline:saved.baseline,spin:saved.spin,current:digest(exe),subjects:[]};
for(const [i,row] of saved.subjects.entries()){
  const name=label+'-'+i,dir='generated/'+source+'-'+i,stem=folder+'/'+i;
  if(digest(row.input)!==row.hash||digest(exe)!==results.current) throw Error('Source or binary changed');
  const inputs=json(dir+'/inputs.json');
  for(const [j,view] of ['front','side','back'].entries()){
    if(digest('generated/'+source+'/'+i+'-'+view+'.png')!==inputs[j].sha256)throw Error('Input changed');
  }
  run(exe,[dir+'/front.png','figure',stem,'fit','-',dir+'/side.png',dir+'/back.png','off','-','-','--complete']);
  run(process.execPath,['tools/withheld.mjs',name,row.input,stem+'.glb',dir+'/body.glb']);
  const {mean}=json('generated/'+name+'/report.json');
  if(Math.abs(mean.BloodLathe-row.spin)>1e-6) throw Error('Spin result changed');
  const result={...row,current:mean.BloodModel,currentGLB:digest(stem+'.glb'),spinGLB:digest(dir+'/body.glb')};
  console.log(i,result.baseline,result.current,result.spin);
  results.subjects.push(result);
}
results.mean=Object.fromEntries(['baseline','current','spin'].map(k=>[k,results.subjects.reduce((s,v)=>s+v[k],0)/results.subjects.length]));
write(folder+'/report.json',JSON.stringify(results,null,2));
console.log(results.mean);
