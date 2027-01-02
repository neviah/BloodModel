import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const json=name=>JSON.parse(readFileSync('generated/'+name+'.json','utf8'))
for(let i=1;i<=10;i++){
 const stem='trial'+String(i).padStart(2,'0')
 const {selected,candidates}=json(stem+'-auto.search')
 assert(candidates.length>=2 && candidates.every(r=>Number.isFinite(r.loss)))
 assert.equal(candidates[selected].loss,Math.min(...candidates.map(r=>r.loss)))
 for(const [level,limit] of [['game',12000],['distance',4000]]){
   const data=readFileSync('generated/'+stem+'-motion.'+level+'.glb')
   const doc=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)))
   const primitives=doc.meshes.flatMap(m=>m.primitives)
   const triangles=primitives.reduce((n,p)=>n+doc.accessors[p.indices].count/3,0)
   assert(triangles>0 && triangles<=limit,stem+' '+level+' '+triangles)
   assert.deepEqual(doc.animations.map(a=>a.name).sort(),['Combat','Dialogue','Idle','Run','Walk'])
   assert(primitives.every(p=>Object.hasOwn(p.attributes,'WEIGHTS_0')))
   console.log(stem,level,triangles,primitives.length)
 }
}
const shins=json('trial05-auto.design').parts.filter(p=>p.name.includes('shin'))
for(const side of ['LegL','LegR']){
 const rows=shins.filter(p=>p.name.startsWith(side)).flatMap(p=>p.rows)
 assert(rows.length>=6 && rows.every(r=>r[3]>20),'Check collapsed shin '+side)
}
const props=json('trial06-motion.rig').bindings.filter(b=>b.parts.some(p=>p.startsWith('=Body rigid potion')))
assert.equal(props.length,2)
assert(props.every(b=>b.mode==='rigid'&& b.joints.join()==='Spine'))
console.log('Trial checks passed')
