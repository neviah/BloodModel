// Repeat the candidate arm against locally cached cardinal inputs and spin meshes.
import {execFileSync as run} from 'node:child_process';
import {readFileSync as read,writeFileSync as write,mkdirSync,copyFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
const [source,label,spin]=process.argv.slice(2);
if (![source,label].every(s=>/^[a-z][a-z0-9_-]{0,35}$/i.test(s??''))) throw Error('node tools/recheck_panel.mjs SOURCE_LABEL NEW_LABEL');
const json=path=>JSON.parse(read(path));
const saved=json('generated/'+source+'/report.json');
const cache=saved.cache??saved.source??source;
if(!/^[a-z][a-z0-9_-]{0,35}$/i.test(cache))throw Error('Invalid cache name');
const exe=process.platform==='win32'?'bin/bloodmodel.exe':'bin/bloodmodel';
const digest=path=>createHash('sha256').update(read(path)).digest('hex');
const folder='generated/'+label;
mkdirSync(folder);
const results={source,cache,baseline:saved.source?saved.current:saved.baseline,spin:saved.spin,current:digest(exe),subjects:[]};
if(saved.source)results.previousRun=source;
if(spin)results.spin=digest(spin);
for(const [i,row] of saved.subjects.entries()){
  const name=label+'-'+i,dir='generated/'+cache+'-'+i,stem=folder+'/'+i;
  if(digest(row.input)!==row.hash||digest(exe)!==results.current) throw Error('Source or binary changed');
  const inputs=json(dir+'/inputs.json');
  for(const [j,view] of ['front','side','back'].entries()){
    if(digest('generated/'+cache+'/'+i+'-'+view+'.png')!==inputs[j].sha256)throw Error('Input changed');
  }
  run(exe,[dir+'/front.png','figure',stem,'fit','-',dir+'/side.png',dir+'/back.png','off','-','-','--complete']);
  let mesh=dir+'/body.glb';
  // A previous recheck may have tested a different spin revision.
  // Keep its exact output rather than silently reverting to the first run.
  if(!spin && row.spinGLB && digest(mesh)!==row.spinGLB){
    const parent=saved.spinCache??source;
    if(!/^[a-z][a-z0-9_-]{0,35}$/i.test(parent))throw Error('Invalid spin cache');
    mesh='generated/'+parent+'/spin-'+i+'/body.glb';
    if(!existsSync(mesh)||digest(mesh)!==row.spinGLB)throw Error('Missing matching spin mesh');
    results.spinCache=parent;
  }
  if(spin){
    const temp=folder+'/spin-'+i;
    mkdirSync(temp);
    copyFileSync(dir+'/body.png',temp+'/body.png');
    run(spin,[temp,'--ordered','--no-eyes'],{timeout:300000,windowsHide:true});
    mesh=temp+'/body.glb';
  }
  run(process.execPath,['tools/withheld.mjs',name,row.input,stem+'.glb',mesh]);
  const {mean}=json('generated/'+name+'/report.json');
  if(!spin&&Math.abs(mean.BloodLathe-row.spin)>1e-6) throw Error('Spin result changed');
  const result={...row,current:mean.BloodModel,spin:mean.BloodLathe,currentGLB:digest(stem+'.glb'),spinGLB:digest(mesh)};
  if(saved.source){
    if(digest('generated/'+source+'/'+i+'.glb')!==row.currentGLB||(!spin&&result.spinGLB!==row.spinGLB))throw Error('Cached mesh changed');
    result.baseline=row.current;result.baselineGLB=row.currentGLB;
  }
  console.log(i,result.baseline,result.current,result.spin);
  results.subjects.push(result);
}
results.mean=Object.fromEntries(['baseline','current','spin'].map(k=>[k,results.subjects.reduce((s,v)=>s+v[k],0)/results.subjects.length]));
write(folder+'/report.json',JSON.stringify(results,null,2));
console.log(results.mean);
