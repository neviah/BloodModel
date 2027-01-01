// The host supplies topology and skinned pin targets. Blood advances every
// welded cloth vertex. A separate instance avoids moving the eye buffers.
export function denseCloth(model,wasmBytes){
  const {meshes,skin,meta,bones}=model;
  const nodes=[],mappings=[],faces=[],links=[],seen=new Map();
  const h=meta.height;
  let offset=0;
  const distance=(i,j)=>Math.hypot(...nodes[i].rest.map((v,k)=>v-nodes[j].rest[k]));
  function edge(i,j,k){
    if(i===j)return;
    const key=Math.min(i,j)*65536+Math.max(i,j);
    const prev=seen.get(key);
    if(prev===undefined){
      seen.set(key,k);
      const d=distance(i,j);if(d>1e-9)links.push(i,j,d,.86);
    }else if(prev!==k){
      const d=distance(k,prev);if(d>1e-9)links.push(k,prev,d,.14);
    }
  }
  for(const mesh of meshes){
    const first=offset;
    offset+=mesh.pos.length/3;
    if(!mesh.joints.some((j,k)=>mesh.weights[k]>.001&&bones[j].kind===2))continue;
    const ids=[],weld=new Map();
    let lowest=1,anchor=0;
    for(let i=0;i<mesh.pos.length/3;i++){
      const rest=Array.from(mesh.pos.subarray(3*i,3*i+3)),key=rest.join(',');
      let id=weld.get(key);
      if(id===undefined){
        let mobile=0;
        for(let k=i*4;k<i*4+4;k++)if(bones[mesh.joints[k]].kind===2)mobile+=mesh.weights[k];
        id=nodes.length;
        if(!i||mobile<lowest){lowest=mobile;anchor=id}
        nodes.push({rest,mobile:mobile<.045?0:Math.min(1,mobile),mesh,i});
        weld.set(key,id);
      }
      ids.push(id);
    }
    if(lowest>.044) nodes[anchor].mobile=0;
    mappings.push({first,ids});
    const t=mesh.indices;
    for(let k=0;k<t.length;k+=3){
      const i=ids[t[k]],j=ids[t[k+1]],l=ids[t[k+2]];
      if(i===j||i===l||j===l)continue;
      faces.push(i,j,l);
      edge(i,j,l);edge(j,l,i);edge(l,i,j);
    }
  }
  if(!nodes.length||nodes.length>65536||links.length>524288*4||faces.length>180000*3)return null;
  const e=new WebAssembly.Instance(new WebAssembly.Module(wasmBytes)).exports;
  if(!e.bm_fabric)return null;
  e.__wasm_call_ctors?.();
  const n=nodes.length,caps=model.capsules.length+meta.balls.length;
  const scratch=e.bm_fabric_tree?13824+14*(links.length/4)+7*caps:
    e.bm_terrain?Math.max(13824,4096+links.length/4):13824;
  const start=12*(n+caps*2),len=start+links.length+faces.length+scratch;
  const ptr=e.blood_alloc(len*4,16)>>>0;
  if(!ptr)throw Error('Cannot allocate cloth mesh');
  const data=new Float32Array(e.memory.buffer,ptr,len);
  data.set(links,start);data.set(faces,start+links.length);
  for(let k=0;k<n;k++){data[12*k]=nodes[k].mobile;data[12*k+10]=.00045*h}
  const normals=new Float32Array(n*3);
  function targets(){
    for(let k=0;k<n;k++){
      const {rest,mesh,i}=nodes[k];
      const a=12*k+1;
      data[a]=data[a+1]=data[a+2]=0;
      for(let j=i*4;j<i*4+4;j++){
        const w=mesh.weights[j];if(!w)continue;
        const m=skin[mesh.joints[j]];
        for(let l=0;l<3;l++)data[a+l]+=w*(m[l]*rest[0]+m[l+4]*rest[1]+m[l+8]*rest[2]+m[l+12]);
      }
    }
    let row=12*n;
    function pin(p,r){
      data.set(p,row+1);data[row+10]=r;row+=12;
    }
    for(const [a,b,r] of model.capsules){
      pin(bones[a].world.subarray(12,15),r);pin(bones[b].world.subarray(12,15),r);
    }
    for(const [b,x,y,z,r] of meta.balls){
      const m=bones[b].world;
      const p=[0,1,2].map(i=>m[i]*x+m[i+4]*y+m[i+8]*z+m[i+12]);
      pin(p,r);pin(p,r);
    }
  }
  let frame=0;
  function step(time,wind,reset=false,exhaustive=false){
    targets();
    if(reset)frame=0;
    const mode=reset?1:exhaustive||!e.bm_terrain?0:2+frame++;
    if(!e.bm_fabric(ptr,len,n,links.length/4,faces.length/3,caps,h,time,wind,mode))throw Error('Invalid cloth topology');
  }
  // World-space normals are recomputed after constraints and seam welding.
  function upload(out){
    normals.fill(0);
    for(let k=0;k<faces.length;k+=3){
      const i=12*faces[k]+4,j=12*faces[k+1]+4,l=12*faces[k+2]+4;
      const x=data[j]-data[i],y=data[j+1]-data[i+1],z=data[j+2]-data[i+2];
      const a=data[l]-data[i],b=data[l+1]-data[i+1],c=data[l+2]-data[i+2];
      for(let q=k;q<k+3;q++){
        const f=faces[q]*3;normals[f]+=y*c-z*b;normals[f+1]+=z*a-x*c;normals[f+2]+=x*b-y*a;
      }
    }
    for(const {first,ids} of mappings)for(let i=0;i<ids.length;i++){
      const j=ids[i],at=(first+i)*6;
      out.set(data.subarray(j*12+4,j*12+7),at);
      out.set(normals.subarray(j*3,j*3+3),at+3);
    }
  }
  step(0,0,true);
  return {n,step,upload,data,faces,links,mappings,vertices:offset,pinned:nodes.filter(v=>!v.mobile).length};
}
