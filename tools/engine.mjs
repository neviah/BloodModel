// Build a small sidecar for importers that discard skin.extras.
import {readFileSync,writeFileSync} from 'node:fs';
import {parseModel,contacts} from '../live/core.mjs';
const file=process.argv[2];
if(!file?.endsWith('.glb')) throw Error('Usage: node tools/engine.mjs FILE.glb');
const {meta,bones}=parseModel(readFileSync(file));
const {triangles,capsules}=contacts(meta,bones);
const rest=i=>[12,13,14].map(j=>-bones[i].inverse[j]);
const nodes=bones.map((b,i)=>{
  let root=i;
  while(bones[root].kind) root=bones[root].parent;
  return {name:b.name,parent:b.parent,anchor:root,kind:b.kind,
    offset:rest(i).map((q,k)=>q-rest(root)[k])};
});
const balls=meta.balls.map(([anchor,x,y,z,radius])=>({anchor,offset:[x,y,z],radius}));
const data=new Float32Array(12*nodes.length+4*(balls.length+meta.links.length));
for(const [i,n] of nodes.entries()){
  data[12*i]=n.kind;
  data[12*i+10]=meta.height*(n.kind===1?.008:.005);
  data[12*i+11]=(-3*rest(i)[0]-rest(i)[1])/meta.height;
}
data.set(meta.links.flat(),12*nodes.length);
// Three floats per body sphere hold its previous centre between solver calls.
const payload=[...data,triangles.length,capsules.length,...triangles.flat(),...capsules.flat(),
  ...new Float32Array(3*balls.length)];
const out=file.slice(0,-4)+'.physics.json';
writeFileSync(out,JSON.stringify({version:1,nodes,balls,links:meta.links.length,payload,height:meta.height})+'\n');
console.log(out,triangles.length,'contact triangles,',capsules.length,'body capsules');
