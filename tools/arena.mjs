import {readFileSync as read,writeFileSync,mkdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createSwarm} from '../live/arena_sim.mjs'
const [name='onyx',n='16',l=String(2*Number(n))]=process.argv.slice(2)
if(!/^\d+$/.test(l)||+l<1||+l>2*Number(n))throw Error('Choose 1 to 2 legs per segment in total, up to twice the segment count')
if(!/^[a-z][a-z0-9_-]{0,45}$/i.test(name)||!/^\d+$/.test(n)||+n<2||+n>32)throw Error('Expected name and 2 to 32 segments')
mkdirSync('generated',{recursive:true})
const base='generated/'+name
execFileSync('./bin/bloodmodel'+(process.platform==='win32'?'.exe':''),['references/canvas.png','armor',base+'-rest',n,'3'],{stdio:'inherit'})
const glb=read(base+'-rest.glb'), wasm=read('bin/bloodlive.wasm')
{
  const {bake}=await import('./armor_clip.mjs')
  await bake(base+'.glb',glb,createSwarm(wasm,+n,+l))
}
const src=f=>read('live/'+f,'utf8')
const page=src('arena.html').replace('/* KERNEL */',()=>[
  src('arena_sim.mjs'),src('arena_render.js'),
  'const sim=createSwarm(decode("'+wasm.toString('base64')+'"),'+Number(n)+','+Number(l)+')',
  'const model=decode("'+glb.toString('base64')+'")'
].join('\n'))
writeFileSync(base+'.html',page)
console.log(base+'.html')
