import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'

const validator=fs.existsSync('.tools/gltf-validator/package/index.js')
  ? createRequire(import.meta.url)('../.tools/gltf-validator/package') : null
const scores=JSON.parse(fs.readFileSync('generated/trial-scores.json','utf8').replace(/^\uFEFF/,''))
assert.equal(scores.length,10)
const categories=['Likeness','Identity','Construction','Finish'], maxima=[25,25,30,20]
const sum=a=>a.reduce((s,v)=>s+v,0)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const number=i=>String(i+1).padStart(2,'0')
const labels=['Old automatic','NPC automatic','Authored']
const rows=scores.map(([name,old,auto,grades,note],i)=>{
  assert.equal(grades.length,4)
  const points=[old,auto,sum(grades)]
  for(const [k,v] of [...grades,...points].entries())
    assert(Number.isFinite(v)&&v>=0&&v<=(maxima[k]??100),'Invalid score for '+name)
  return {id:'trial'+number(i),name:esc(name),points,grades,note:esc(note)}
})
function results(points){
  return '<div class="results">'+points.map((v,i)=>`<span>${labels[i]} <b>${v}</b></span>`).join('')+'</div>'
}
const means=labels.map((_,i)=>(sum(rows.map(r=>r.points[i]))/10).toFixed(1))
let html=`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>NPC trials | BloodModel</title>
<style>
*{box-sizing:border-box}body{margin:auto;padding:4vw;max-width:1460px;background:#101d26;color:#faf5ea;font:17px/1.5 system-ui}
a{color:#87e8d6;text-underline-offset:4px}a:hover,summary:hover{color:#ffd392}
h1,h2{line-height:1.12;margin:.25em 0}h1{font-size:clamp(38px,5vw,76px);letter-spacing:-.04em}h2{font-size:32px}
small,figcaption{color:#bdd0da}small{letter-spacing:.14em;font-weight:700}p{max-width:78ch}
nav,header,.results,footer{display:flex;flex-wrap:wrap;gap:10px 24px;align-items:center}
nav{margin:1em 0}nav a{white-space:nowrap}header,footer{justify-content:space-between}
.results{font-size:15px;color:#bdd0da}.results b{color:white;font-size:24px;padding-left:6px}.results span:last-child b{color:#ffce83}
section{margin-top:3em;border-top:1px solid #445661;padding-top:20px}figure{margin:0}figcaption{font-size:14px;margin-top:5px}
img{width:100%;display:block;border-radius:6px}.panels{display:grid;grid-template-columns:22fr 80fr;gap:10px;margin-top:1em}
details{background:#1a2d39;border-radius:6px;padding:12px 16px;margin:8px 0}summary{cursor:pointer}details img{margin-top:12px}
footer{font-size:15px;color:#bdd0da}footer a{margin-left:auto}b{font-variant-numeric:tabular-nums}
@media(max-width:700px){.panels{grid-template-columns:100%}.panels figure:first-child{max-width:50%}.results{gap:8px 15px}}
</style>
<body id="top"><small>BLOODMODEL &nbsp; / &nbsp; NPC TRIALS</small>
<h1>Ten characters in three passes</h1>
<p>Compare the original figure generator, the automatic NPC search and the final models built from individual scripts. Each model uses one front reference. Depth and rear details are inferred.</p>
<small>MEAN VISUAL SCORE OUT OF 100</small>${results(means)}
<p>Reviewers scored likeness and proportions out of 25, identifying features out of 25, construction across views out of 30, and finish and color out of 20. Scores reflect visual judgment.</p>
<nav><a href="trial.png">Final lineup</a><a href="trial-compare.png">Compare all three passes</a><a href="../NPC.md">Build guide</a></nav>
<nav>${rows.map(({id,name},i)=>`<a href="#${id}">${number(i)} &nbsp;${name}</a>`).join('')}</nav>`
for(const [i,{id,name,points,grades,note}] of rows.entries()){
  const [old,auto]=points
  for(const suffix of ['','-motion','-motion.game','-motion.distance','-first','-auto']){
    const file=id+suffix+'.glb'
    const bytes=fs.readFileSync('generated/'+file)
    assert(bytes.toString('ascii',0,4)==='glTF'&&bytes.readUInt32LE(8)===bytes.length,file)
    if(validator){
      const {issues}=await validator.validateBytes(bytes)
      console.log(file,issues.numErrors,'errors',issues.numWarnings,'warnings')
      assert(!issues.numErrors,JSON.stringify(issues.messages.slice(0,3)))
    }
  }
  html+=`<section id="${id}"><header><h2>${number(i)} &nbsp;${name}</h2>${results(points)}</header>
  <div class="panels"><figure><a href="../references/${id}.png"><img src="../references/${id}.png" alt="${name} reference"></a><figcaption>Reference</figcaption></figure>
  <figure><a href="${id}.proof.png"><img src="${id}.proof.png" alt="${name} in four views"></a><figcaption>Authored GLB &nbsp; / &nbsp; Front, three-quarter, profile and back</figcaption></figure></div>
  <p>${note}</p><footer>${grades.map((grade,j)=>`<span>${categories[j]} <b>${grade}/${maxima[j]}</b></span>`).join('')}<a href="#top">Top &uarr;</a></footer>
  <nav><a href="${id}.glb">Static GLB</a><a href="${id}-motion.glb">Animated GLB</a><a href="${id}-motion.game.glb">Game</a><a href="${id}-motion.distance.glb">Distance</a><a href="${id}-motion.rig.json">Rig</a><a href="../designs/${id}.mjs">Script</a><a href="../designs/${id}.json">Recipe</a><a href="${id}.clay.png">Clay</a><a href="${id}.cel.png">Reverse</a></nav>
  <details><summary>Automatic drafts &nbsp; / &nbsp; ${old} to ${auto}</summary>
  <nav><a href="${id}-first.glb">Old automatic GLB</a><a href="${id}-first.design.json">Draft recipe</a></nav>
  <img loading="lazy" src="${id}-first.png" alt="Old automatic preview">
  <nav><a href="${id}-auto.glb">NPC automatic GLB</a><a href="${id}-auto.design.json">NPC recipe</a><a href="${id}-auto.search.json">Search results</a></nav>
  <img loading="lazy" src="${id}-auto.proof.png" alt="NPC automatic model"></details>
  <details><summary>Game animation samples &nbsp; / &nbsp; Idle, walk, run, combat and dialogue</summary>
  <img loading="lazy" src="${id}-motion.game.play.png" alt="One frame per clip"></details></section>`
}
for(const [,file] of html.matchAll(/(?:href|src)="([^"#]+)"/g)){
  if(!['trial.png','trial-compare.png','../NPC.md'].includes(file))assert(fs.statSync('generated/'+file).size,file)
}
fs.writeFileSync('generated/trial.html',html+'</body></html>')
