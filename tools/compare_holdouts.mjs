// Combine complete matching test runs in a portable offline report.
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import assert from 'node:assert/strict';
import {createLive} from '../live/core.mjs';
import {elevation} from '../live/levels.mjs';
const [output,...runs]=process.argv.slice(2);
if(!runs.length||![output,...runs].every(v=>/^[a-z][a-z0-9_-]{0,48}$/i.test(v)))
  throw Error('Usage: node tools/compare_holdouts.mjs NEW_LABEL RUN [MORE_RUNS]');
const wasm=read('live/bloodlive.wasm'),rows=[],seeds=new Set();
let setup;
for(const folder of runs){
  const dir='generated/'+folder;
  const {results,seed,...config}=JSON.parse(read(dir+'/report.json'));
  const {baseline,current,track,sampleHz}=config;
  setup??={baseline,current,track,sampleHz};
  assert.deepEqual(setup,{baseline,current,track,sampleHz});
  assert(!seeds.has(seed),'Repeated seed');seeds.add(seed);
  for(const result of results){
    assert(!result.error,result.error);
    rows.push({...result,seed,stem:dir+'/subject-'+result.subject});
  }
}
const pct=n=>(n*100).toFixed(2)+'%';
const value=(key,f)=>rows.reduce((s,r)=>s+f(r[key]),0)/rows.length;
const categories=[['Front IoU',r=>r.front.iou,pct],['Side IoU',r=>r.side.iou,pct],['Side boundary F1',r=>r.side.boundary_f1,pct],
  ['Stance ankle MAE',r=>r.ankleMAE_mm,n=>n.toFixed(3)+' mm']];
const image=file=>'<img alt="" src="data:image/png;base64,'+read(file).toString('base64')+'">';
let html=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>BloodModel · Front-only tests</title><style>
*{box-sizing:border-box}body{margin:auto;max-width:1140px;background:#f4f6fa;font:15px/1.5 system-ui;color:#1f293b;padding:3% 4%}
header,nav,.between{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
header{font-size:13px;letter-spacing:1.2px;text-transform:uppercase;font-weight:700;border-bottom:1px solid #c7cfdd;padding-bottom:15px}
h1{font-size:clamp(27px,4vw,44px);line-height:1.1;letter-spacing:-1.5px;margin:30px 0 10px}
p{max-width:850px;color:#45536b}b{color:#06716a}section{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:16px 0}
article{border:1px solid #dce2ed;background:white;border-radius:12px;padding:15px;overflow:hidden}
article b{display:block;font-size:clamp(15px,2vw,24px)}small{font-size:13px;color:#546279}
nav{margin:25px 0 5px}button{background:#fff;border:1px solid #ced7e4;padding:9px 13px;margin:2px;color:#36445c;border-radius:8px;font:600 14px system-ui;cursor:pointer}
button.active{color:white;background:#145c62;border-color:#145c62}
figure{margin:0;text-align:center;color:#45536b;font-size:14px}img{display:block;width:100%;background:#e7ebf1;border-radius:9px;margin-bottom:9px}
figure img{aspect-ratio:.73;object-fit:cover}svg{width:100%;display:block;margin:8px 0}main{margin-bottom:16px}
details{background:#e9edf5;padding:14px;border-radius:10px;overflow-wrap:anywhere}summary{cursor:pointer}
@media(max-width:680px){section{grid-template-columns:repeat(2,minmax(0,1fr))}article{padding:10px}}
</style><header>BloodModel <b>Reconstruction tests · ${rows.length} figures</b></header>
<h1>How well does one view predict another?</h1>
<p>Each build saw the front only. Compare both profiles with the withheld side. The walking test measures ankle height and sliding during stance on the same repeating trail.</p>
<section>${categories.map(([label,f,fmt])=>'<article>'+label+'<b>'+fmt(value('after',f))+'</b><small>Baseline '+fmt(value('before',f))+'</small></article>').join('')}</section>
<nav><strong>Choose a subject</strong><div>${rows.map((_,i)=>'<button onclick="show('+i+')">'+(i+1)+'</button>').join('')}</div></nav>`;
for(const [i,r] of rows.entries()){
  html+='<main '+(i?'hidden':'')+'><section>';
  for(const [tag,caption] of [['truth-front','Input'],['truth-side','Hidden side'],['before-side','Baseline'],['after-side','Candidate']]){
    const score=r[tag.split('-')[0]]?.side.iou;
    html+='<figure>'+image(r.stem+'-'+tag+'.png')+caption+(score?' · <b>'+pct(score)+'</b>':'')+'</figure>';
  }
  html+='</section><article><div class="between"><strong>Stance ankle height error · one walk cycle</strong><span style="color:#ac521a">Baseline &nbsp; <b>Candidate</b></span></div>';
  let svg='<svg viewBox="0 0 960 102" role="img" aria-label="Signed ankle error from minus 20 to plus 20 millimetres"><path stroke="#d4deec" d="M63 10H945M63 50H945M63 90H945M504 10V90"/><g font-size="12" fill="#63748b"><text x="0" y="14">+20 mm</text><text x="30" y="55">0</text><text x="0" y="94">−20 mm</text></g>';
  for(const k of ['before','after']){
    const m=createLive(read(r.stem+'-'+k+'.glb'),wasm);
    m.choose(m.clips.findIndex(c=>c.name==='Walk'));m.options.live=false;m.options.speed=.5;m.reset();
    const n=Math.round(240*m.clip.seconds),feet=['Foot.L','Foot.R'].map(name=>m.bones.find(b=>b.name===name));
    let path='';
    for(let j=0;j<n;j++){
      const f=feet[j<n/2?0:1],phase=j/n;
      const dy=1000*(f.world[13]+f.inverse[13]-elevation(setup.track,phase+f.world[14]/r.after.belt));
      path+=(j===0||j===n/2?'M':'L')+(63+phase*882).toFixed(2)+' '+(50-2*dy).toFixed(3);
      m.advance(1/120);
    }
    svg+='<path d="'+path+'" stroke="'+(k==='before'?'#bc5e23':'#08877a')+'" fill="none" stroke-width="2.6"/>';
  }
  html+=svg+'</svg><div class="between"><small>Left stance</small><small>Right stance</small></div><p>Mean absolute error '+r.before.ankleMAE_mm.toFixed(3)+' → '+r.after.ankleMAE_mm.toFixed(3)+' mm. Maximum horizontal drift '+r.before.maxDrift_mm.toFixed(3)+' → '+r.after.maxDrift_mm.toFixed(3)+' mm.</p></article></main>';
}
html+=`<details><summary>Method and limitations</summary>
<p>All ${rows.length} figures are synthetic variants from one procedural generator. Seeds ${[...seeds].join(', ')}. The benchmark uses an orthographic camera, neutral pose and the same foreground alignment for both builds. Orthographic back and front masks coincide after reflection. These scores cannot measure hidden markings or exact depth.</p>
<p>The baseline uses flat-ground walking. The candidate receives the elevation samples. Both are evaluated at ${setup.sampleHz} Hz using the same virtual belt speed per subject. This tests ankle tracking and cannot verify sole penetration or real-world terrain sensing.</p>
<p>Baseline SHA-256 <code>${setup.baseline}</code></p><p>Candidate SHA-256 <code>${setup.current}</code></p></details>
<script>function show(n){document.querySelectorAll('main').forEach((m,i)=>m.hidden=i!==n);document.querySelectorAll('button').forEach((b,i)=>b.classList.toggle('active',i===n))}show(0)</script>`;
write('generated/'+output+'.html',html,{flag:'wx'});
console.log(rows.length+' subjects',categories.map(([label,f,fmt])=>[label,fmt(value('before',f)),fmt(value('after',f))]));
