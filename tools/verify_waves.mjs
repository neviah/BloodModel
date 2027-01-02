import fs from 'node:fs'
import assert from 'node:assert/strict'
const json=name=>JSON.parse(fs.readFileSync('generated/'+name+'.json','utf8'))
const ids=process.argv.slice(2)
for(const i of (ids.length?ids:Array.from({length:10},(_,i)=>i+1))){
 const stem='wave'+String(i).padStart(2,'0')
 const {selected,candidates}=json(stem+'.search')
 assert(candidates.length>=2 && candidates.every(r=>Number.isFinite(r.loss)))
 assert.equal(candidates[selected].loss,Math.min(...candidates.map(r=>r.loss)))
 const parts=json(stem+'.design').parts
 for(const prefix of ['Head','Body','ArmL','ArmR','HandL','HandR','LegL','LegR','FootL','FootR']){
   if(prefix.startsWith('Hand') && parts.some(p=>p.name==='Arm'+prefix.at(-1)+' flipper' && p.rows.length>=10))continue
   assert(parts.some(p=>p.name.startsWith(prefix)),stem+' missing '+prefix)
 }
 for(const [level,limit] of [['game',12000],['distance',4000]]){
   const data=fs.readFileSync('generated/'+stem+'-motion.'+level+'.glb')
   const doc=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)))
   const primitives=doc.meshes.flatMap(m=>m.primitives)
   const triangles=primitives.reduce((n,p)=>n+doc.accessors[p.indices].count/3,0)
   assert(triangles>0 && triangles<=limit,stem+' '+level+' '+triangles)
   assert.deepEqual(doc.animations.map(a=>a.name).sort(),['Combat','Dialogue','Idle','Run','Walk'])
   assert(doc.images.length>0 && primitives.every(p=>Object.hasOwn(p.attributes,'WEIGHTS_0') && Object.hasOwn(p.attributes,'TEXCOORD_0')))
   console.log(stem,level,triangles,primitives.length)
 }
}
console.log('Automatic export checks passed')
