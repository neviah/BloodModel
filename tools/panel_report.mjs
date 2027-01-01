// Offline, read-only review. All image paths are derived from validated labels.
import {readFileSync,writeFileSync} from 'node:fs';
import {basename} from 'node:path';
const labels=process.argv.slice(2),label=labels[0];
const valid=s=>typeof s==='string'&&/^[a-z][a-z0-9_-]{0,35}$/i.test(s);
if(!labels.length||!labels.every(valid))throw Error('node tools/panel_report.mjs LABEL [MORE_LABELS...]');
const read=name=>JSON.parse(readFileSync('generated/'+name+'/report.json','utf8'));
const panels=labels.map(read);
const data={subjects:[],mean:{}};
for(const [j,p] of panels.entries()){
  if(['spin','current','baseline'].some(k=>p[k]!==panels[0][k]))throw Error('Panel executables differ');
  const base=p.source??labels[j];
  if(!valid(base)) throw Error('Invalid source label');
  for(const [i,row] of p.subjects.entries()){
    const prev=base+'-'+i+(p.previousRun?'':'-baseline'),now=labels[j]+'-'+i+(p.source?'':'-current');
    data.subjects.push({...row,prev,now});
  }
}
for(const key of ['spin','current','baseline']){
  data.mean[key]=data.subjects.reduce((acc,row)=>acc+row[key],0)/data.subjects.length;
}
const percent=f=>(100*f).toFixed(2)+'%';
let html=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>BloodModel · Unseen angles</title><style>
body{font:16px/1.45 system-ui;color:#e0e8f8;background:#111923;max-width:1200px;margin:auto;padding:4%}
header{position:sticky;top:0;background:#111923;padding:12px 0}button{font:inherit;padding:6px 16px;background:#283748;border:0;color:white;border-radius:6px;margin:3px;cursor:pointer}
button[aria-pressed=true]{background:#8ce6cb;color:#132524}
section{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}img{width:100%;background:#eff4ff;border-radius:8px;margin-top:8px}b{color:#8ce6cb}h2{margin-bottom:6px}@media(max-width:700px){section{grid-template-columns:1fr 1fr}}</style>
<h1>Unseen angles</h1><p>Mean silhouette overlap across four diagonal views per subject. Higher is better. Training views were front, side and rear. Select a view to inspect the geometry or the outline errors. Teal shows missing pixels and orange shows excess.</p>
<p>Baseline ${percent(data.mean.baseline)} · Development <b>${percent(data.mean.current)}</b> · BloodLathe ${percent(data.mean.spin)}</p>
<header>${[45,135,225,315].map(a=>'<button data-angle="'+a+'">'+a+'°</button>').join('')} <label><input type="checkbox"> Outline errors</label></header>`;
for(const row of data.subjects){
  const {prev,now}=row;
  const name=basename(row.input,'.glb').replace(/[^a-zA-Z0-9 _-]/g,'');
  html+='<h2>'+name+' · '+percent(row.current)+' mean</h2><section>';
  for(const [title,dir,id] of [['Target',now,'target'],['Baseline',prev,'BloodModel'],['Development',now,'BloodModel'],['BloodLathe',now,'BloodLathe']]){
    const scores=read(dir).report;
    const values=[45,135,225,315].map(a=>id==='target'?'':percent(scores[a][id].iou));
    html+='<div>'+title+' <b></b><img alt="'+title+'" data-info="'+values.join(',')+'" data-dir="'+dir+'" data-id="'+id+'"></div>';
  }
  html+='</section>';
}
html+=`<script>
const buttons=[...document.querySelectorAll('button')],toggle=document.querySelector('input');
let active=0;
function draw(){
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===active)));
  for(const img of document.images){
    const {dir,id,info}=img.dataset;
    img.previousElementSibling.textContent=info.split(',')[active];
    img.src='../'+dir+'/'+buttons[active].dataset.angle+'-'+id+(toggle.checked&&id!=='target'?'.score':'')+'.png';
  }
}
buttons.forEach((b,i)=>b.onclick=()=>{active=i;draw()});toggle.onchange=draw;draw();
</script>`;
writeFileSync('generated/'+label+'/index.html',html);
