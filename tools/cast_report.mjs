import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url),validator=require('../.tools/gltf-validator/package')
const scores=JSON.parse(fs.readFileSync('generated/cast-scores.json'))
let html=`<!doctype html><meta charset=utf-8><title>Kaeron • Character trials</title>
<style>body{max-width:1260px;margin:auto;padding:4%;background:#0f1820;color:#f4f5eb;font:17px/1.5 system-ui}
a{color:#91ddd4;text-decoration:none}img{width:100%;border-radius:8px}header,nav{display:flex;gap:15px;align-items:center;flex-wrap:wrap}
h1{font-size:44px;margin:0}h2{flex:1}strong{font-size:24px;color:#ffcd85}section{margin:4em 0}
details{margin-top:15px}summary{cursor:pointer}small{color:#acbecb}.panel{display:grid;grid-template-columns:22% 78%;gap:4px;align-items:center}
</style><small>BLOODMODEL &nbsp; / &nbsp; CHARACTER TRIALS</small><h1>Ten residents of Kaeron</h1>
<p>Original reference on the left. Four views rendered from the exported GLB on the right. Open each draft to see the unedited automatic output. Final models use manually measured, scripted parts. All are static. Back and depth are inferred.</p>
<p>Each reviewer awarded up to 25 for likeness, 25 for identity, 30 for construction and 20 for finish. These are subjective visual scores.</p>
<nav>${scores.map(([label],i)=>'<a href="#n'+i+'">'+label+'</a>').join(' ')}</nav>`
for(const [i,[name,first,grades,note]] of scores.entries()){
 const n='npc'+String(i+1).padStart(2,'0'),file=n+'.glb'
 const b=fs.readFileSync('generated/'+file)
 const v=await validator.validateBytes(new Uint8Array(b))
 console.log(n,v.issues.numErrors,v.issues.numWarnings)
 assert(!v.issues.numErrors)
 const score=grades.reduce((a,b)=>a+b)
 html+=`<section id=n${i}><header><h2>${i+1}. ${name}</h2><strong>${first} → ${score}/100</strong></header>
 <div class=panel><img src="../references/${n}.png"><img src="${n}.proof.png"></div>
 <p>${note}</p><small>Breakdown &nbsp; ${grades.join(' / ')} &nbsp; · &nbsp; ${v.info.totalTriangleCount.toLocaleString()} triangles</small>
 <nav><a href="${file}">GLB</a><a href="../designs/${n}.mjs">Source</a><a href="../designs/${n}.json">Recipe</a><a href="${n}.clay.png">Clay</a><a href="${n}.cel.png">Reverse view</a></nav>
 <details><summary>Automatic draft · ${first}/100</summary><img loading=lazy src="${n}-first.png"></details></section>`
}
fs.writeFileSync('generated/cast.html',html)
