// Host bindings for BloodModel's own packed GLBs. Column-major glTF matrices.
// Bone curves come from the GLB. Blood replaces simulated channels at runtime.
const unit=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n)};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const point=(m,v)=>[0,1,2].map(i=>m[i]*v[0]+m[i+4]*v[1]+m[i+8]*v[2]+m[i+12]);
const direction=(m,v)=>unit([0,1,2].map(i=>m[i]*v[0]+m[i+4]*v[1]+m[i+8]*v[2]));
const matrix=()=>new Float32Array(16);
function product(out,a,b){
  for(let j=0;j<16;j+=4) for(let i=0;i<4;i++)
    out[i+j]=a[i]*b[j]+a[4+i]*b[j+1]+a[8+i]*b[j+2]+a[12+i]*b[j+3];
}
function transform(out,t){
  let x=t[3],y=t[4],z=t[5],w=t[6];
  const d=2/(x*x+y*y+z*z+w*w),u=t[7],v=t[8],s=t[9];
  out[0]=u*(1-d*(y*y+z*z));out[1]=u*d*(x*y+z*w);out[2]=u*d*(x*z-y*w);out[3]=0;
  out[4]=v*d*(x*y-z*w);out[5]=v*(1-d*(x*x+z*z));out[6]=v*d*(y*z+x*w);out[7]=0;
  out[8]=s*d*(x*z+y*w);out[9]=s*d*(y*z-x*w);out[10]=s*(1-d*(x*x+y*y));out[11]=0;
  out[12]=t[0];out[13]=t[1];out[14]=t[2];out[15]=1;
}
// Cloth edges form a sparse graph. Each closed 3-cycle involving a
// cloth control is a candidate collision face. Limb capsules use metres.
export function contacts(meta,bones){
  const neighbors=bones.map(()=>new Set()),triangles=[],capsules=[];
  for(const [i,j] of meta.links){
    neighbors[i].add(j);neighbors[j].add(i);
  }
  for(let i=0;i<bones.length;i++) for(const j of neighbors[i]) if(j>i){
    for(const k of neighbors[j]) if(k>j&&neighbors[i].has(k)&&triangles.length<512){
      const kinds=[i,j,k].map(u=>bones[u].kind);
      if(kinds.includes(2)&&!kinds.includes(1)) triangles.push([i,j,k]);
    }
  }
  for(const side of ['.L','.R']){
    for(const [a,b,r] of [['Thigh','Shin',.027],['Shin','Foot',.023],['UpperArm','Forearm',.028],['Forearm','Hand',.023]]){
      const i=bones.findIndex(x=>x.name===a+side),j=bones.findIndex(x=>x.name===b+side);
      if(i>=0&&j>=0) capsules.push([i,j,r*meta.height]);
    }
  }
  return {triangles,capsules};
}
export function parseModel(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const size=view.getUint32(12,true);
  const g=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+size)));
  const bin=size+28;
  const skin=g.skins?.[0],meta=skin?.extras?.bloodModel;
  if(!meta||meta.version!==1) throw Error('Rebuild this rigged GLB with a live-enabled BloodModel executable.');
  const arrays=g.accessors.map(a=>{
    const v=g.bufferViews[a.bufferView];
    const Type={5121:Uint8Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
    return new Type(bytes.buffer,bytes.byteOffset+bin+v.byteOffset,v.byteLength/Type.BYTES_PER_ELEMENT);
  });
  const images=(g.images??[]).map(im=>{
    const v=g.bufferViews[im.bufferView];
    return bytes.subarray(bin+v.byteOffset,bin+v.byteOffset+v.byteLength);
  });
  const hasAtlas=g.materials.some(m=>m.pbrMetallicRoughness?.baseColorTexture);
  const atlas=hasAtlas?images[0]:undefined;
  const maps=images.slice(+hasAtlas);
  const n=skin.joints.length,ib=arrays[skin.inverseBindMatrices];
  const bones=skin.joints.map((id,i)=>({
    name:g.nodes[id].name,kind:meta.kinds[i],parent:-1,
    rest:Float32Array.of(...g.nodes[id].translation,0,0,0,1,1,1,1),
    pose:new Float32Array(10),previous:new Float32Array(10),
    local:matrix(),world:matrix(),inverse:ib.subarray(16*i,16*i+16)
  }));
  for(let i=0;i<n;i++) for(const id of g.nodes[skin.joints[i]].children??[])
    bones[skin.joints.indexOf(id)].parent=i;
  const clips=(g.animations??[]).map((anim,i)=>{
    const tracks=anim.channels.map(({sampler,target})=>{
      const s=anim.samplers[sampler];
      return {bone:bones[skin.joints.indexOf(target.node)],offset:{translation:0,rotation:3,scale:7}[target.path],
        width:target.path==='rotation'?4:3,values:arrays[s.output],times:arrays[s.input]};
    });
    return {name:anim.name,tracks,seconds:tracks[0].times.at(-1),wind:meta.wind[i]};
  });
  if(!clips.length) clips.push({name:'Rest pose',tracks:[],seconds:1,wind:0});
  const meshes=g.meshes.map(mesh=>{
    const prim=mesh.primitives[0],attr=k=>arrays[prim.attributes[k]];
    const material=g.materials[prim.material], relief=material.normalTexture;
    return {name:mesh.name,pos:attr('POSITION'),normal:attr('NORMAL'),joints:attr('JOINTS_0'),weights:attr('WEIGHTS_0'),
      color:attr('COLOR_0'),uv:material.pbrMetallicRoughness.baseColorTexture?attr('TEXCOORD_0'):undefined,indices:arrays[prim.indices],
      tangent:attr('TANGENT'),detail:relief&&attr('TEXCOORD_'+(relief.texCoord??0)),layer:relief?relief.index-(+hasAtlas):-1,
      pbr:g.materials[prim.material].pbrMetallicRoughness};
  });
  return {meta,bones,clips,meshes,atlas,maps};
}

export function createLive(bytes,moduleBytes){
  const {meta,bones,clips,meshes,atlas,maps}=parseModel(bytes);
  const wasm=new WebAssembly.Instance(new WebAssembly.Module(moduleBytes)).exports;
  wasm.__wasm_call_ctors?.();
  const n=bones.length,edges=meta.links.length,balls=meta.balls.length;
  const {triangles,capsules}=contacts(meta,bones);
  const extra=n*12+4*(edges+balls);
  const extended=!!wasm.bm_toon;
  // The solver persists the previous centre of each body sphere. The
  // feature probe keeps this host compatible with older Blood modules.
  const history=wasm.bm_ccd?.()===1?3*balls:0;
  const length=extra+(extended?2+(triangles.length+capsules.length)*3+history:0),size=144,eyeBytes=size*size*4;
  const ptr=wasm.blood_alloc(length*4,16)>>>0, pixels=wasm.blood_alloc(eyeBytes,16)>>>0;
  if(!ptr||!pixels) throw Error('Blood memory allocation failed.');
  const a=new Float32Array(wasm.memory.buffer,ptr,length);
  const rgba=new Uint8Array(wasm.memory.buffer,pixels,eyeBytes);
  if(extended){
    a.set([triangles.length,capsules.length,...triangles.flat(),...capsules.flat()],extra);
    if(!wasm.bm_toon(pixels,3072)) throw Error('Missing material ramps');
  }
  const ramps=extended?rgba.slice(0,3072):null;
  const palette=new Float32Array(n*16);
  const skin=bones.map((_,i)=>palette.subarray(i*16,i*16+16));
  for(const [i,b] of bones.entries()){
    a[12*i]=b.kind;
    a[12*i+10]=meta.height*(b.kind===1?.008:.005);
    a[12*i+11]=b.inverse[12]/meta.height*3+b.inverse[13]/meta.height;
  }
  for(const [i,edge] of meta.links.entries()) a.set(edge,n*12+4*i);
  const options={toon:extended,live:true,eyes:true,play:true,wind:1.6,stiffness:1,speed:1};
  let clip=clips[0],time=0,clock=0,accumulator=0,fade=0,burst=0,wasLive=true;
  function pose(){
    for(const b of bones) b.pose.set(b.rest);
    for(const t of clip.tracks){
      if(options.live&&t.bone.kind) continue;
      const last=t.times.length-1;
      const i=Math.min(last-1,Math.floor(time/clip.seconds*last));
      const f=(time-t.times[i])/(t.times[i+1]-t.times[i]);
      for(let j=0;j<t.width;j++){
        const q=i*t.width+j;
        t.bone.pose[t.offset+j]=t.values[q]+f*(t.values[q+t.width]-t.values[q]);
      }
    }
    const mix=fade*fade*(3-2*fade);
    for(let i=0;i<n;i++){
      const b=bones[i];
      if(fade>0){
        const p=b.pose,q=b.previous;
        const sign=p[3]*q[3]+p[4]*q[4]+p[5]*q[5]+p[6]*q[6]<0?-1:1;
        for(let j=0;j<10;j++) p[j]+=(q[j]*(j>=3&&j<7?sign:1)-p[j])*mix;
      }
      transform(b.local,b.pose);
      if(i) product(b.world,bones[b.parent].world,b.local);
      else b.world.set(b.local);
      for(let j=0;j<3;j++) a[12*i+j+1]=b.world[12+j];
    }
    for(let i=0;i<balls;i++){
      const [id,x,y,z,r]=meta.balls[i],p=point(bones[id].world,[x,y,z]);
      const at=12*n+4*(edges+i);
      a.set(p,at);a[at+3]=r;
    }
  }
  function step(reset){
    pose();
    if(options.live){
      if(!wasm.bm_step(ptr,length,n,edges,balls,meta.height,clock,options.wind+burst,clip.wind,options.stiffness,+reset))
        throw Error('Invalid live physics buffer.');
      for(let i=0;i<n;i++) if(bones[i].kind)
        for(let j=0;j<3;j++) bones[i].world[12+j]=a[i*12+4+j];
    }
    for(let i=0;i<n;i++) product(skin[i],bones[i].world,bones[i].inverse);
    if(reset||Math.round(clock*120)%2===0)options.onMeshStep?.(clock,options.wind+burst,reset);
    wasLive=options.live;
  }
  function advance(elapsed,speechTime){
    if(wasLive!==options.live) step(true);
    // Bound catch-up after suspension. A paused character still feels wind.
    accumulator+=Math.max(0,Math.min(.1,elapsed));
    if(Number.isFinite(speechTime)&&options.play){
      const start=speechTime-accumulator*options.speed;
      time=((start%clip.seconds)+clip.seconds)%clip.seconds;
    }
    let steps=0;
    while(accumulator+1e-10>=1/120){
      accumulator-=1/120;
      if(options.play) time=(time+options.speed/120)%clip.seconds;
      clock+=1/120;
      fade=Math.max(0,fade-1/32);
      burst*=.973;
      step(false);steps++;
    }
    return steps;
  }
  function choose(index){
    if(!clips[index]) return;
    for(const b of bones) b.previous.set(b.pose);
    fade=1;time=0;clip=clips[index];
  }
  function eye(view,light,rgb){
    if(!wasm.bm_eye(pixels,eyeBytes,size,...view,...light,...rgb)) throw Error('Invalid eye buffer.');
    return rgba;
  }
  function reset(){
    accumulator=time=clock=burst=fade=0;
    step(true);
  }
  reset();
  return {meta,bones,meshes,clips,atlas,maps,triangles,capsules,ramps,palette,skin,options,advance,choose,reset,eye,size,
    gust:(strength=16)=>{burst=strength},get clip(){return clip},get phase(){return time/clip.seconds}};
}
