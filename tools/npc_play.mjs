// Use the production playback path with baked channels and no live simulation.
// Left to right: Idle, Walk, Run, Combat and Dialogue, one frame per clip.
import {readFileSync,writeFileSync} from 'node:fs'
import {createLive} from '../live/core.mjs'
import {renderProof} from './cast_proof.mjs'
import assert from 'node:assert/strict'

const [file,target]=process.argv.slice(2)
if(!file||!/\.glb$/i.test(file))throw Error('Usage: node tools/npc_play.mjs NPC-motion.glb [out.png]')
const out=target||file.slice(0,-4)+'.play.png'
if(!/\.png$/i.test(out))throw Error('Expected a PNG output')
const runtime=createLive(readFileSync(file),readFileSync(new URL('../bin/bloodlive.wasm',import.meta.url)))
runtime.options.live=false
function deform(mesh){
  const {joints,weights}=mesh,pos=new Float32Array(mesh.pos.length),normal=new Float32Array(pos.length)
  for(let i=0,k=0;i<pos.length;i+=3,k+=4){
    for(let a=k;a<k+4;a++){
      const weight=weights[a]
      if(!weight)continue
      const m=runtime.skin[joints[a]]
      for(let d=0;d<3;d++){
        pos[i+d]+=weight*(m[d]*mesh.pos[i]+m[d+4]*mesh.pos[i+1]+m[d+8]*mesh.pos[i+2]+m[d+12])
        normal[i+d]+=weight*(m[d]*mesh.normal[i]+m[d+4]*mesh.normal[i+1]+m[d+8]*mesh.normal[i+2])
      }
    }
  }
  assert(pos.every(Number.isFinite)&&normal.every(Number.isFinite),'Invalid skinned geometry')
  return {...mesh,pos,normal}
}
const frames=[]
const audit={}
function motionProbe(name){
  const at=n=>runtime.bones.find(b=>b.name===n)
  const feet=['Foot.L','Foot.R'].map(at)
  const hand=at('Hand.R')
  const result={maxStepMetres:0,maxPlantErrorMetres:0,maxFistAdvanceMetres:0}
  const sampleCount=Math.round(runtime.clip.seconds*120)
  for(let i=0;i<sampleCount;i++){
    runtime.advance(1/120)
    for(const b of runtime.bones)assert(b.world.every(Number.isFinite),'Non-finite pose in '+name)
    let contact=Infinity
    for(const foot of feet){
      const rise=foot.world[13]+foot.inverse[13]
      result.maxStepMetres=Math.max(result.maxStepMetres,rise)
      contact=Math.min(contact,Math.abs(rise))
    }
    if(name!=='Run')result.maxPlantErrorMetres=Math.max(result.maxPlantErrorMetres,contact)
    result.maxFistAdvanceMetres=Math.max(result.maxFistAdvanceMetres,hand.world[14]+hand.inverse[14])
  }
  if(name==='Walk'||name==='Run')assert(result.maxStepMetres>0,'No stepping motion')
  if(name==='Combat')assert(result.maxFistAdvanceMetres>0,'No forward jab')
  if(name==='Run')delete result.maxPlantErrorMetres // Both feet may be airborne.
  audit[name]=result
}
for(const [name,phase,angle] of [['Idle',.2,0],['Walk',.02,49],['Run',.48,62],['Combat',.42,-53],['Dialogue',.48,15]]){
  const index=runtime.clips.findIndex(c=>c.name===name)
  assert(index>=0,'Missing '+name)
  runtime.choose(index)
  runtime.reset()
  motionProbe(name)
  runtime.reset()
  const steps=Math.round(phase*runtime.clip.seconds*120)
  for(let i=0;i<steps;i++)runtime.advance(1/120)
  assert(Math.abs(runtime.phase-phase)<.01)
  frames.push({meshes:runtime.meshes.map(deform),angle})
}
writeFileSync(out,renderProof(frames,runtime.atlas,true))
console.log(JSON.stringify(audit))
console.log(out)
