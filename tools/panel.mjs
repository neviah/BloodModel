// Build and score matched reconstructions. The two methods never see diagonal views.
import {execFileSync} from 'node:child_process';
import {readFileSync as read,writeFileSync as write,mkdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {renderCandidate} from './benchmark.mjs';
import {baseMaps} from './panel_maps.mjs';
const [label,spin,baseline,...subjects]=process.argv.slice(2);
if (!/^[a-z][a-z0-9_-]{0,35}$/i.test(label??'')||!subjects.length||!existsSync(spin)||!existsSync(baseline))
  throw Error('node tools/panel.mjs NEW_LABEL SPIN_EXE BASELINE_EXE SUBJECT.glb ...');
const native=process.env.BLOODMODEL_CANDIDATE||(process.platform==='win32'?'bin/bloodmodel.exe':'bin/bloodmodel');
const digest=f=>createHash('sha256').update(read(f)).digest('hex');
const run=(exe,...args)=>execFileSync(exe,args,{windowsHide:true,timeout:180000});
const folder='generated/'+label;
mkdirSync('generated',{recursive:true});mkdirSync(folder);
const summary={spin:digest(spin),baseline:digest(baseline),current:digest(native),subjects:[]};
for (const [i,truth] of subjects.entries()){
  const name=label+'-'+i,dir='generated/'+name;
  const bytes=read(truth),maps=baseMaps(bytes,folder+'/maps-'+i,baseline);
  const src=['front','side','back'].map(view=>{
    const path=folder+'/'+i+'-'+view+'.png';
    write(path,renderCandidate(bytes,view,false,maps).image);return path;
  });
  run(process.execPath,'tools/turntable.mjs',name,...src);
  run(spin,dir,'--ordered','--no-eyes');
  const row={input:truth,hash:digest(truth)};
  for(const [id,exe] of [['baseline',baseline],['current',native]]){
    const stem=dir+'/'+id;
    if(digest(exe)!==summary[id]) throw Error(id+' executable changed during comparison');
    run(exe,dir+'/front.png','figure',stem,'fit','-',dir+'/side.png',dir+'/back.png','off','-','-','--complete');
    row[id+'GLB']=digest(stem+'.glb');
    const check=name+'-'+id;
    run(process.execPath,'tools/withheld.mjs',check,truth,stem+'.glb',dir+'/body.glb');
    const {mean}=JSON.parse(read('generated/'+check+'/report.json'));
    row[id]=mean.BloodModel;row.spin=mean.BloodLathe;
  }
  console.log(row);
  summary.subjects.push(row);
  summary.mean=Object.fromEntries(['baseline','current','spin'].map(key=>[key,summary.subjects.reduce((s,v)=>s+v[key],0)/summary.subjects.length]));
  write(folder+'/report.json',JSON.stringify(summary,null,2));
}
console.log(summary.mean);
