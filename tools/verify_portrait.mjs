// Check the portable, unbatched, untextured portrait GLB against the authored guides.
import {readFileSync as read} from 'node:fs';
import assert from 'node:assert/strict';
const [file='generated/rowan-relief.glb',recipe='designs/rowan.json']=process.argv.slice(2);
const bytes=read(file),length=bytes.readUInt32LE(12);
assert.equal(bytes.toString('ascii',0,4),'glTF');
const gltf=JSON.parse(bytes.subarray(20,20+length));
const binary=28+length;
function array(id,type){
  const a=gltf.accessors[id],v=gltf.bufferViews[a.bufferView];
  const start=binary+(v.byteOffset??0)+(a.byteOffset??0);
  return new type(bytes.buffer,bytes.byteOffset+start,v.byteLength/type.BYTES_PER_ELEMENT);
}
const design=JSON.parse(read(recipe));
let fibers=0,guides=0,heads=0;
for(const part of design.parts){
  if(!['portrait','groom'].includes(part.kind))continue;
  const mesh=gltf.meshes.find(m=>m.name===part.name);
  assert(mesh,'Missing '+part.name);
  const p=mesh.primitives[0],pos=array(p.attributes.POSITION,Float32Array);
  assert(pos.every(Number.isFinite));
  const indices=array(p.indices,Uint32Array);
  if(part.kind==='portrait'){
    heads++;
    const detail=part.rows[3],density=detail?2:1;
    const rings=112*density+1,sides=160*density;
    assert.equal(pos.length/3,rings*sides+2);
    assert.equal(indices.length,rings*sides*6);
    if(detail&&process.argv.includes('--pbr')){
      const mat=gltf.materials[p.material];
      assert(mat.normalTexture&&mat.occlusionTexture&&mat.pbrMetallicRoughness.metallicRoughnessTexture);
      assert.equal(mat.occlusionTexture.index,mat.pbrMetallicRoughness.metallicRoughnessTexture.index);
      assert.notEqual(mat.normalTexture.index,mat.occlusionTexture.index);
      const tangents=array(p.attributes.TANGENT,Float32Array);
      assert.equal(tangents.length,pos.length/3*4);
      assert(tangents.every(Number.isFinite));
    }
    const style=part.rows[2];
    if(style){
      const shift=.0375*style[1]*part.rows[0][3]*design.metres/design.height;
      assert(Math.abs(pos.at(-3)-pos.at(-6)-shift)<1e-6,'Incorrect chin offset');
      if(style[4]>0||detail){
        const colors=array(p.attributes.COLOR_0,Float32Array);
        assert.equal(colors.length,pos.length);
        assert(colors.every(c=>c>=0&&c<=1));
        assert(colors[(67*density*sides+26*density)*3+1]<=colors[1],'Invalid cheek tint');
        if(detail&&part.rows[1][1]===.5&&detail[0]>.75){
          for(const k of [74,86]){
            const i=3*(154*sides+k);
            assert(colors[i+1]<colors[1]*.85,'Missing nostril occlusion');
            assert(pos[i+2]<pos[i+2-3*sides],'Missing nostril depression');
          }
        }
      }
    }
    continue;
  }
  const count=part.rows[0][0],sections=4*(part.rows.length-2)+1,n=sections*5+2;
  assert.equal(pos.length,count*n*3);
  const colors=array(p.attributes.COLOR_0,Float32Array);
  assert.equal(colors.length,pos.length);
  assert(colors.every(c=>c>=0&&c<=1));
  assert.equal(indices.length,count*sections*30);
  for(let i=0;i<count;i++){
    if(part.rows[0][7]>0){
      const root=(i*n+n-2)*3;
      for(let k=0;k<3;k++)assert(colors[root+3+k]>=colors[root+k],'Unexpected dark tip');
    }
    const edges=new Set();
    for(let j=i*sections*30;j<(i+1)*sections*30;j++){
      const a=indices[j]-i*n,b=indices[j%3===2?j-2:j+1]-i*n;
      assert(a>=0&&a<n&&b>=0&&b<n&&a!==b);
      assert(!edges.has(a*n+b),'Duplicated edge');
      edges.add(a*n+b);
    }
    for(const edge of edges)assert(edges.has((edge%n)*n+Math.floor(edge/n)),'Open strand');
  }
  fibers+=count;guides++;
}
assert(heads&&guides&&fibers,'Expected a portrait with strands');
console.log('PASS closed, independently indexed hairs',{heads,guides,fibers});
