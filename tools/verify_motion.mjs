// Independent checks for BloodModel's packed, translation-bind GLB format.
// This reads the exported bytes, without using the rig recipe or generator.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const [file,mode]=process.argv.slice(2);
if(!file) throw Error('Usage: node tools/verify_motion.mjs FILE.glb [--lumi | --preview]');
const b=readFileSync(file), n=b.readUInt32LE(12);
assert.equal(b.toString('ascii',0,4),'glTF');
assert.equal(b.readUInt32LE(4),2);
assert.equal(b.readUInt32LE(8),b.length);
const g=JSON.parse(b.subarray(20,20+n));
assert.equal(g.buffers[0].byteLength,b.length-n-28);
const arrays=g.accessors.map(a=>{
  const view=g.bufferViews[a.bufferView];
  const Type={5121:Uint8Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
  const size={VEC2:2,VEC3:3,VEC4:4,MAT4:16,SCALAR:1}[a.type];
  assert.equal(view.byteLength,a.count*size*Type.BYTES_PER_ELEMENT);
  const data=new Type(b.buffer,b.byteOffset+n+28+view.byteOffset,a.count*size);
  assert(data.every(Number.isFinite));
  return data;
});
const skin=g.skins[0], nodes=skin.joints.map(i=>g.nodes[i]), ids=skin.joints;
const parent=nodes.map(()=>-1), inverse=arrays[skin.inverseBindMatrices];
assert.equal(inverse.length,nodes.length*16);
assert.equal(skin.skeleton,ids[0]);
for(const [i,node] of nodes.entries()){
  for(const child of node.children??[]){
    const id=ids.indexOf(child);
    assert(id>i && parent[id]===-1);
    parent[id]=i;
  }
  if(i) assert(parent[i]>=0);
}

let vertices=0, blended=0;
const meshes=g.nodes.filter(x=>x.mesh!=null).map(node=>{
  assert.equal(node.skin,0);
  const prim=g.meshes[node.mesh].primitives[0];
  const get=k=>arrays[prim.attributes[k]];
  const pos=get('POSITION'), normal=get('NORMAL'), joints=get('JOINTS_0'), weights=get('WEIGHTS_0');
  const color=get('COLOR_0'), indices=arrays[prim.indices], count=pos.length/3;
  const material=g.materials[prim.material].pbrMetallicRoughness;
  assert.equal(normal.length,pos.length);
  assert.equal(weights.length,count*4);
  assert.equal(joints.length,count*4);
  assert(indices.every(i=>i<count));
  if(color) assert(color.length===pos.length && color.every(x=>x>=0 && x<=1));
  vertices+=count;
  for(let k=0;k<count;k++){
    const used=new Set();
    let sum=0;
    for(let h=4*k;h<4*k+4;h++){
      assert(weights[h]>=0 && joints[h]<nodes.length);
      if(weights[h]){
        assert(!used.has(joints[h]));
        used.add(joints[h]);
      }
      sum+=weights[h];
    }
    if(used.size>1) blended++;
    assert(Math.abs(1-sum)<1e-5,node.name);
  }
  return {name:node.name,pos,normal,joints,weights,color,indices,material};
});

// 3 by 4 affine transforms in row-major order.
function mul(a,b){
  const c=[];
  for(let i=0;i<12;i+=4) for(let j=0;j<4;j++)
    c.push(a[i]*b[j]+a[i+1]*b[j+4]+a[i+2]*b[j+8]+(j===3?a[i+3]:0));
  return c;
}
function local({translation:[a,b,c],rotation:[x,y,z,w]=[0,0,0,1],scale:[u,v,t]=[1,1,1]}){
  assert(Math.abs(Math.hypot(x,y,z,w)-1)<1e-5);
  assert(u>0 && v>0 && t>0);
  return [
    u*(1-2*(y*y+z*z)), v*2*(x*y-z*w), t*2*(x*z+y*w), a,
    u*2*(x*y+z*w), v*(1-2*(x*x+z*z)), t*2*(y*z-x*w), b,
    u*2*(x*z-y*w), v*2*(y*z+x*w), t*(1-2*(x*x+y*y)), c
  ];
}
const inv=nodes.map((_,i)=>[0,4,8,12,1,5,9,13,2,6,10,14].map(k=>inverse[16*i+k]));
function evaluate(channels,frame){
  const state=nodes.map(o=>({...o})), world=[];
  for(const {joint,path,data,width} of channels)
    state[joint][path]=data.subarray(frame*width,(frame+1)*width);
  for(const [i,s] of state.entries()){
    const m=local(s);
    world.push(i?mul(world[parent[i]],m):m);
  }
  return {state,world,matrices:world.map((m,i)=>mul(m,inv[i]))};
}
for(const m of evaluate([],0).matrices)
  m.forEach((x,i)=>assert(Math.abs(x-(i%5===0?1:0))<1e-5,'Bad inverse bind'));

let frames=0, error=0;
const clips=new Map();
const lumi=mode==='--lumi'||mode==='--preview';
for(const anim of g.animations??[]){
  assert(!clips.has(anim.name));
  const times=arrays[anim.samplers[0].input];
  assert(times[0]===0 && times.every((x,i)=>!i||x>times[i-1]));
  const paths=new Set();
  const channels=anim.channels.map(({target:{node,path},sampler})=>{
    const s=anim.samplers[sampler], data=arrays[s.output];
    const width=path==='rotation'?4:3, joint=ids.indexOf(node);
    assert(joint>=0 && !paths.has(node+path));
    paths.add(node+path);
    assert.equal(arrays[s.input],times);
    assert.equal(data.length,times.length*width);
    if(width===4) assert(Math.abs(data.slice(0,4).reduce((d,x,j)=>d+x*data.at(j-4),0))>0.99999);
    else assert.deepEqual(data.slice(0,width),data.slice(-width));
    return {joint,path,data,width};
  });
  const cycle=times.length-1;
  const sample=i=>evaluate(channels,i);
  clips.set(anim.name,{cycle,sample,times});
  const gait=lumi && ['Stroll','Walk','Brisk walk','Jog','Run','Sprint'].includes(anim.name);
  const at=name=>nodes.findIndex(o=>o.name===name);
  const travel=[0,0,0,0];
  const running=['Jog','Run','Sprint'].includes(anim.name);
  let flights=0;
  const start=sample(0);
  for(let k=0;k<=cycle;k++){
    const {state,world}=sample(k);
    frames++;
    if(!lumi) continue;
    let offFloor=0;
    if(gait) for(const [i,side] of ['.L','.R'].entries()){
      const j=at('Foot'+side), height=world[j][7]+inverse[16*j+13];
      const phase=(k/cycle+i*.5)%1;
      if(Math.abs(phase-.25)<=(running?.18:.25)+1e-6){
        error=Math.max(error,Math.abs(height));
        assert(Math.abs(world[j][3]+inverse[16*j+12])<.0001,'Lateral stance drift');
      } else travel[i]=Math.max(travel[i],height);
      if(height>.001) offFloor++;
      assert(height>=-.0002);
    }
    if(offFloor===2) flights++;
    for(const [i,id] of ['Hair.6.end','Scarf.A3'].entries()){
      const j=at(id);
      const delta=state[j].translation.map((x,k)=>x-start.state[j].translation[k]);
      travel[i+2]=Math.max(travel[i+2],Math.hypot(...delta));
    }
  }
  if(gait){
    assert(travel[0]>.01 && travel[1]>.01);
    assert.equal(flights>0,running,anim.name);
    // Transform all actual sole vertices through the exported skin.
    for(const sole of meshes.filter(m=>m.name.startsWith('Rubber sole'))){
      const bone=sole.joints[0], stance=[];
      for(let k=0;k<cycle;k++){
        const m=sample(k).matrices[bone];
        let min=Infinity;
        for(let j=0;j<sole.pos.length;j+=3)
          min=Math.min(min,m[4]*sole.pos[j]+m[5]*sole.pos[j+1]+m[6]*sole.pos[j+2]+m[7]);
        assert(min>=-.0002,'Sole below ground');
        if(Math.abs(m[7])<1e-5) stance.push([k,m[11]]);
      }
      const speed=[];
      for(let i=1;i<stance.length;i++)
        if(stance[i][0]===stance[i-1][0]+1) speed.push(stance[i][1]-stance[i-1][1]);
      assert(speed.length && Math.max(...speed)-Math.min(...speed)<.0001,'Uneven stance speed');
    }
  }
  if(lumi){
    assert(travel[2]>.0001 && travel[3]>.0001,'No dynamic motion in '+anim.name);
    if(anim.name==='Idle') assert(sample(Math.round(.68*cycle)).state[at('Eye.L')].scale[1]<.08);
  }
}
if(lumi){
  assert.equal(clips.size,9);
  assert(blended>0 && meshes.some(m=>m.color));
  assert(error<.0002,'Ankle height error '+error);
  console.log('Maximum stance ankle height error, mm:',(error*1000).toFixed(4));
}
console.log('PASS',{joints:nodes.length,meshes:meshes.length,vertices,blended,clips:clips.size,frames});
if(mode==='--preview'){
  const {preview}=await import('./motion_preview.mjs');
  preview(meshes,clips);
}
