// Identical front-only commands. Hold out four angles until both exports exist.
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {renderCandidate} from './benchmark.mjs';
import {stance} from './holdout.mjs';
const [label,control,...sources]=process.argv.slice(2);
if(!/^[a-z][a-z0-9_-]+$/i.test(label??'')||!control||!sources.length)
  throw Error('Use node tools/portrait_trial.mjs LABEL PREVIOUS_EXE TARGET.glb ...');
const dir='generated/'+label,exe=process.platform==='win32'?'bin/bloodmodel.exe':'bin/bloodmodel';
const hash=b=>createHash('sha256').update(b).digest('hex');
const terrain='designs/trail.json',track=JSON.parse(read(terrain));
const flags=['fit','-','-','-','off','-','-','--sculpt','--facial','--complete','--terrain',terrain,'--rig','auto'];
const run=(file,...args)=>execFileSync(file,args,{windowsHide:true,timeout:120000});
const views={front:'front',oblique:Math.PI/4,side:'side',rearOblique:Math.PI*.75,back:'back'};
const records=[],report={baseline:hash(read(control)),candidate:hash(read(exe)),flags,views,track,records};
mkdirSync(dir);
let html='<!doctype html><meta charset="utf-8"><title>BloodModel | Front-only reconstruction</title><style>body{background:#121b2d;color:#edf1fc;font:16px system-ui;margin:3% auto;max-width:1120px}article{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}img{width:100%;background:#dae0ed;border-radius:8px}b{color:#82e2cb}h2{margin-top:3rem}</style><h1>One front image per character</h1><p>All other angles were withheld. Each tile shows silhouette overlap and mean absolute RGB error. Lower error is better.</p>';
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
for(const [i,path] of sources.entries()){
  const stem=dir+'/case'+(i+1),target=read(path);
  const row={path,source:hash(target)};
  records.push(row);
  const image=stem+'-front.png';
  write(image,renderCandidate(target,'front',false).image);
  row.input=hash(read(image));
  html+='<h2>Character '+(i+1)+'</h2>';
  try {
    for(const [key,file] of [['before',control],['after',exe]]){
      const out=stem+'-'+key;
      run(file,image,'figure',out,...flags);
      if(hash(read(image))!==row.input)throw Error('Input changed');
      row[key]={hash:hash(read(out+'.glb')),views:{}};
    }
    const a=read(stem+'-before.glb'),b=read(stem+'-after.glb');
    row.before.motion=stance(a,track);
    row.after.motion=stance(b,track,row.before.motion.belt);
    html+='<article><b>Target</b><b>Before</b><b>After</b>';
    const tile=(name,caption)=>'<div><img src="'+name.slice(dir.length+1)+'">'+caption+'</div>';
    for(const [view,angle] of Object.entries(views)){
      const ref=stem+'-'+view+'.png';
      if(view!=='front')write(ref,renderCandidate(target,angle,false).image);
      html+=tile(ref,view);
      for(const [key,data] of [['before',a],['after',b]]){
        const file=stem+'-'+key+'-'+view;
        const {image,stats}=renderCandidate(data,angle,false);
        write(file+'.png',image);
        run(exe,ref,file+'.png',file,'benchmark');
        const score=JSON.parse(read(file+'.score.json'));
        row[key].views[view]=score;
        row[key].triangles=stats.triangles;
        html+=tile(file+'.png',(100*score.iou).toFixed(2)+'% · RGB '+score.rgb_mae.toFixed(2));
      }
    }
    html+='</article><p>Stance ankle error in mm '+row.before.motion.ankleMAE_mm+' → '+row.after.motion.ankleMAE_mm+'</p>';
  }catch(e){row.error=e.message;console.error(row.error);process.exitCode=1;html+='<p>Failed. Check report.json.</p>'}
  write(dir+'/report.json',JSON.stringify(report,null,2));
  write(dir+'/index.html',html);
}
if(!process.exitCode){
  for(const key of ['before','after']){
    const values=records.map(r=>r[key]);
    const unseen=values.flatMap(v=>Object.entries(v.views).filter(([k])=>k!=='front').map(([,x])=>x));
    report[key]={front:mean(values.map(v=>v.views.front.iou)),frontRGB:mean(values.map(v=>v.views.front.rgb_mae)),
      withheldIoU:mean(unseen.map(v=>v.iou)),withheldRGB:mean(unseen.map(v=>v.rgb_mae)),
      ankleMM:mean(values.map(v=>v.motion.ankleMAE_mm)),triangles:mean(values.map(v=>v.triangles))};
    console.log(key,report[key]);
  }
  write(dir+'/report.json',JSON.stringify(report,null,2));
}
