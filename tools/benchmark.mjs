// Convert neutral poses to the same orthographic input for Blood's image scorer.
// This diagnostic renderer never loads URLs, shaders, plugins or external buffers.
import {readFileSync, writeFileSync, realpathSync, mkdirSync, lstatSync, unlinkSync} from 'node:fs';
import {basename, extname, join, resolve} from 'node:path';
import {cpus} from 'node:os';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {deflateSync, crc32} from 'node:zlib';

const width = 768, warmup = 2, samples = 7;
const fail = message => { throw Error(message) };
const check = (condition, message) => { if (!condition) fail(message) };
const hash = data => createHash('sha256').update(data).digest('hex');
const rounded = value => +value.toFixed(6);

export function png(w, h, rgba) {
  const be = n => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b };
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    return Buffer.concat([be(data.length), body, be(crc32(body))]);
  };
  const rows = Buffer.alloc(h * (4*w + 1));
  for (let y = 0; y < h; y++)
    rows.set(rgba.subarray(y*w*4, (y+1)*w*4), y*(4*w+1)+1);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR', Buffer.concat([be(w), be(h), Buffer.from([8,6,0,0,0])])),
    chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

function glb(data) {
  check(data.toString('ascii',0,4)==='glTF' && data.readUInt32LE(4)===2 &&
    data.readUInt32LE(8)===data.length && data.toString('ascii',16,20)==='JSON', 'Expected GLB 2.0');
  const offset = 20 + data.readUInt32LE(12);
  const g = JSON.parse(data.toString('utf8',20,offset));
  check(data.toString('ascii',offset+4,offset+8)==='BIN\0' &&
    offset+8+data.readUInt32LE(offset)===data.length && g.buffers?.length===1 &&
    !g.buffers[0].uri && g.buffers[0].byteLength<=data.readUInt32LE(offset),
    'One embedded binary buffer required');
  const bin = data.subarray(offset+8);
  const cache = new Map();
  let decoded = 0;
  function read(id, expected) {
    const a = g.accessors?.[id];
    check(a && !a.sparse && (!expected || a.type===expected), 'Unsupported or missing accessor '+id);
    if (cache.has(id)) return cache.get(id);
    const v = g.bufferViews?.[a.bufferView], n = {SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type];
    const format = {5120:[1,'readInt8',127],5121:[1,'readUInt8',255],5122:[2,'readInt16LE',32767],
      5123:[2,'readUInt16LE',65535],5125:[4,'readUInt32LE'],5126:[4,'readFloatLE']}[a.componentType];
    check(n && format && v?.buffer===0 && !v.extensions?.EXT_meshopt_compression, 'Unsupported buffer format');
    const [size,method,range] = format, stride = v.byteStride ?? n*size;
    const off = a.byteOffset ?? 0, base = v.byteOffset ?? 0;
    check([stride,off,base,a.count,v.byteLength].every(x=>Number.isSafeInteger(x)&&x>=0) &&
      stride>=n*size && a.count>0 && off+(a.count-1)*stride+n*size<=v.byteLength &&
      base+v.byteLength<=g.buffers[0].byteLength && (decoded+=a.count*n)<=32e6, 'Accessor outside benchmark limits');
    const values = new Float64Array(a.count*n);
    for (let i=0;i<a.count;i++) for (let k=0;k<n;k++) {
      const x = bin[method](base+off+i*stride+k*size);
      values[i*n+k] = a.normalized ? Math.max(-1,x/range) : x;
    }
    check(values.every(Number.isFinite), 'Invalid accessor values');
    cache.set(id,values);
    return values;
  }
  return {g, read};
}

// Row-major 3x4 affine matrices, including nonuniform node scales.
const identity = [1,0,0,0, 0,1,0,0, 0,0,1,0];
function affine(matrix, offset=0) {
  const m = [0,4,8,12,1,5,9,13,2,6,10,14].map(i=>matrix[i+offset]);
  check(m.every(Number.isFinite), 'Invalid matrix');
  return m;
}
function mul(a,b) {
  const m = [];
  for(let i=0;i<12;i+=4) for(let j=0;j<4;j++)
    m.push(a[i]*b[j]+a[i+1]*b[j+4]+a[i+2]*b[j+8]+(j===3?a[i+3]:0));
  return m;
}
function local({matrix,translation:[a,b,c]=[0,0,0],rotation:[x,y,z,w]=[0,0,0,1],scale:[u,v,t]=[1,1,1]}) {
  if (matrix) return affine(matrix);
  check(Math.abs(Math.hypot(x,y,z,w)-1)<1e-3, 'Invalid node orientation');
  return [
    u*(1-2*(y*y+z*z)), v*2*(x*y-z*w), t*2*(x*z+y*w), a,
    u*2*(x*y+z*w), v*(1-2*(x*x+z*z)), t*2*(y*z-x*w), b,
    u*2*(x*z-y*w), v*2*(y*z+x*w), t*(1-2*(x*x+y*y)), c
  ];
}

function animationStats({g,read}) {
  return (g.animations??[]).map((a,i)=>{
    const seam = {translationMetres:0, rotationDegrees:0, scale:0, weights:0};
    let start=Infinity, end=-Infinity, animated=0, samples=0;
    for (const {target:{path},sampler} of a.channels) {
      check(['rotation','translation','scale','weights'].includes(path), 'Unsupported animation path');
      const s = a.samplers[sampler], t = read(s.input,'SCALAR'), out = read(s.output);
      check(t.every((x,k)=>k===0 || x>t[k-1]), 'Invalid animation times');
      const cubic = s.interpolation==='CUBICSPLINE', stride = out.length/t.length;
      const n = cubic ? stride/3 : stride, off = cubic ? n : 0;
      check(Number.isInteger(n) && n>=1 && n<=1024 &&
        (path==='weights'||n===(path==='rotation'?4:3)), 'Unsupported animation value');
      start=Math.min(start,t[0]); end=Math.max(end,t.at(-1)); samples+=t.length;
      let gap=0, changed=false;
      for(let k=0;k<t.length;k++) {
        const j = k*stride+off;
        if(path==='rotation') {
          let dot=0, aa=0, bb=0;
          for(let r=0;r<n;r++) {
            const x=out[off+r], y=out[j+r];
            dot+=x*y; aa+=x*x; bb+=y*y;
          }
          check(aa>0 && bb>0,'Invalid animation quaternion');
          gap=360/Math.PI*Math.acos(Math.min(1, Math.abs(dot)/Math.sqrt(aa*bb)));
        } else {
          let d=0;
          for(let r=0;r<n;r++) d+=(out[off+r]-out[j+r])**2;
          gap=Math.sqrt(d);
        }
        if(gap>1e-5) changed=true;
      }
      if(changed) animated++;
      const metric = {translation:'translationMetres',rotation:'rotationDegrees',scale:'scale',weights:'weights'}[path];
      seam[metric]=Math.max(seam[metric],rounded(gap));
    }
    return {name:a.name??String(i),durationSeconds:rounded(end-start),channels:a.channels.length,
      changingChannels:animated,keySamples:samples,maxEndpointDifference:seam};
  });
}

// Evaluate the active scene at the default pose (no animation sampled).
function prepare(model, view, maps) {
  const {g,read}=model;
  const yaw=Number.isFinite(view)?view:0,cs=Math.cos(yaw),sn=Math.sin(yaw);
  const world=new Map(), primitives=[], joints=new Set(), warnings=new Set();
  let vertices=0, triangles=0, meshes=0;
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  function visit(id,parent,depth) {
    const node=g.nodes[id];
    check(node && !world.has(id) && depth<=256, 'Invalid scene hierarchy');
    const m=mul(parent,local(node));
    world.set(id,m);
    for(const child of node.children??[]) visit(child,m,depth+1);
  }
  const scene=g.scenes?.[g.scene??0];
  check(scene?.nodes?.length,'GLB needs an active scene');
  for(const id of scene.nodes) visit(id,identity,0);
  for(const [id,matrix] of world) {
    const node=g.nodes[id];
    if(node.mesh==null) continue;
    const mesh=g.meshes[node.mesh];
    check(!node.extensions?.EXT_mesh_gpu_instancing, 'GPU instancing unsupported');
    check(!(node.weights??mesh.weights??[]).some(w=>w!==0), 'Nonzero default morph weights unsupported');
    meshes++;
    let palette;
    if(node.skin!=null) {
      const skin=g.skins[node.skin];
      const inverse=skin.inverseBindMatrices==null?null:read(skin.inverseBindMatrices,'MAT4');
      palette=skin.joints.map((j,k)=>{
        check(world.has(j),'Skin joints must be in the active scene');
        joints.add(j);
        return mul(world.get(j),inverse?affine(inverse,16*k):identity);
      });
    }
    for(const p of mesh.primitives) {
      check((p.mode??4)===4 && !p.extensions?.KHR_draco_mesh_compression,'Only uncompressed triangles supported');
      const attrs=p.attributes, pos=read(attrs.POSITION,'VEC3'), count=pos.length/3;
      const indices=p.indices==null?null:read(p.indices,'SCALAR');
      check(!indices || indices.every(x=>Number.isInteger(x)&&x>=0&&x<count),'Invalid triangle index');
      const corners=indices?.length??count;
      check(corners%3===0 && (vertices+=count)<=3e6 && (triangles+=corners/3)<=5e6,'Scene outside benchmark limits');
      const mat=g.materials?.[p.material], pbr=mat?.pbrMetallicRoughness;
      const factor=pbr?.baseColorFactor??[1,1,1,1];
      const tex=pbr?.baseColorTexture;
      const bitmap=maps?.get(tex?.index);
      const uv=bitmap?read(attrs['TEXCOORD_'+(tex.texCoord??0)],'VEC2'):null;
      if(uv)check(uv.length===2*count,'Invalid texture coordinates');
      if(tex&&!bitmap) warnings.add('Base color textures omitted. RGB score is incomplete.');
      if(mat?.alphaMode && mat.alphaMode!=='OPAQUE')
        warnings.add('Blended or masked triangles rendered opaque. Coverage may be overstated.');
      if(mat?.extensions) warnings.add('Material extensions omitted.');
      const color=attrs.COLOR_0==null?null:read(attrs.COLOR_0);
      const size=color?color.length/count:0;
      check(!color || size===3 || size===4, 'Unsupported vertex colors');
      const influences=[];
      if(palette) {
        for(let set=0;attrs['JOINTS_'+set]!=null;set++) {
          const ids=read(attrs['JOINTS_'+set],'VEC4'), weights=read(attrs['WEIGHTS_'+set],'VEC4');
          check(ids.length===4*count&&weights.length===4*count,'Inconsistent skin attributes');
          influences.push({ids,weights});
        }
        check(influences.length>0,'Missing skin weights');
      }
      const v=new Float64Array(count*6), m=new Float64Array(12);
      for(let k=0;k<count;k++) {
        if(!palette) m.set(matrix);
        else {
          m.fill(0);
          let total=0;
          for(const {ids,weights} of influences) for(let r=4*k;r<4*k+4;r++) {
            const weight=weights[r];
            if(!weight) continue;
            const bone=palette[ids[r]];
            check(weight>0 && bone,'Invalid joint or weight');
            total+=weight;
            for(let q=0;q<12;q++) m[q]+=weight*bone[q];
          }
          check(total>0,'Unweighted skinned vertex');
          for(let q=0;q<12;q++) m[q]/=total;
        }
        const x=pos[3*k],y=pos[3*k+1],z=pos[3*k+2], o=6*k;
        const X=m[0]*x+m[1]*y+m[2]*z+m[3], Y=m[4]*x+m[5]*y+m[6]*z+m[7], Z=m[8]*x+m[9]*y+m[10]*z+m[11];
        v[o]=view==='side'?-Z:view==='back'?-X:cs*X-sn*Z;
        v[o+1]=-Y;
        v[o+2]=view==='side'?X:view==='back'?-Z:sn*X+cs*Z;
        minX=Math.min(minX,v[o]); maxX=Math.max(maxX,v[o]);
        minY=Math.min(minY,v[o+1]); maxY=Math.max(maxY,v[o+1]);
        for(let c=0;c<3;c++) v[o+3+c]=factor[c]*(color?color[k*size+c]:1);
      }
      check(v.every(Number.isFinite),'Invalid projected vertices');
      primitives.push({v,indices,corners,uv,bitmap});
    }
  }
  const span=Math.max(maxX-minX,maxY-minY);
  check(span>0 && Number.isFinite(span), 'Empty projection');
  for(const {v} of primitives) for(let i=0;i<v.length;i+=6) {
    v[i]=width*(0.5+0.94*(v[i]-(minX+maxX)/2)/span);
    v[i+1]=width*(0.5+0.94*(v[i+1]-(minY+maxY)/2)/span);
  }
  return {primitives,stats:{vertices,triangles,meshes,primitives:primitives.length,
    joints:joints.size,clips:animationStats(model),warnings:[...warnings]}};
}

// Z-tested, two-sided, unlit base color, in linear RGB until display conversion.
const srgb=Float64Array.from({length:4097},(_,i)=>{
  const c=i/4096;
  return 255*(c<0.0031308?12.92*c:1.055*c**(1/2.4)-0.055);
});
const linear=Float64Array.from({length:256},(_,n)=>n<=10?n/3294.6:((n/255+.055)/1.055)**2.4);
function raster(primitives) {
  const depth=new Float64Array(width*width).fill(-Infinity);
  const rgba=new Uint8ClampedArray(width*width*4);
  let work=0;
  for(const {v,indices,corners,uv,bitmap} of primitives) {
    for(let i=0;i<corners;i+=3) {
      const a=6*(indices?indices[i]:i), b=6*(indices?indices[i+1]:i+1), c=6*(indices?indices[i+2]:i+2);
      const x=v[a], y=v[a+1], ux=v[b]-x, uy=v[b+1]-y, vx=v[c]-x, vy=v[c+1]-y;
      const determinant=ux*vy-uy*vx;
      if(Math.abs(determinant)<1e-10) continue;
      const x0=Math.floor(Math.min(x,v[b],v[c])), x1=Math.ceil(Math.max(x,v[b],v[c]));
      const y0=Math.floor(Math.min(y,v[b+1],v[c+1])), y1=Math.ceil(Math.max(y,v[b+1],v[c+1]));
      check((work+=(x1-x0)*(y1-y0))<=2e8, 'Excessive triangle overdraw');
      for(let row=y0;row<y1;row++) for(let col=x0;col<x1;col++) {
        const dx=col+0.5-x, dy=row+0.5-y;
        const q=(dx*vy-dy*vx)/determinant, r=(dy*ux-dx*uy)/determinant, p=1-q-r;
        if(p< -1e-9||q< -1e-9||r< -1e-9) continue;
        const j=width*row+col, z=p*v[a+2]+q*v[b+2]+r*v[c+2];
        if(z<=depth[j]) continue;
        let offset=0;
        if(uv){
          const u=p*uv[a/3]+q*uv[b/3]+r*uv[c/3];
          const t=p*uv[a/3+1]+q*uv[b/3+1]+r*uv[c/3+1];
          offset=4*(Math.floor((t-Math.floor(t))*bitmap.h)*bitmap.w+Math.floor((u-Math.floor(u))*bitmap.w));
        }
        depth[j]=z;
        for(let h=0;h<3;h++) {
          const color=(p*v[a+3+h]+q*v[b+3+h]+r*v[c+3+h])*(uv?linear[bitmap.data[offset+h]]:1);
          rgba[4*j+h]=srgb[Math.min(4096,Math.max(0,Math.round(color*4096)))];
        }
        rgba[4*j+3]=255;
      }
    }
  }
  return rgba;
}

export function renderCandidate(data,view,timed=true,maps=null) {
  const {primitives,stats}=prepare(glb(data),view,maps);
  if (!timed) return {image:png(width,width,raster(primitives)),stats};
  for(let i=0;i<warmup;i++) raster(primitives);
  const ms=[];
  let pixels;
  for(let i=0;i<samples;i++) {
    const start=performance.now();
    pixels=raster(primitives);
    ms.push(rounded(performance.now()-start));
  }
  const medianMs=[...ms].sort((a,b)=>a-b)[Math.floor(samples/2)];
  stats.softwareRaster={warmup,ms,medianMs};
  return {image:png(width,width,pixels),stats};
}

function run([label,reference,view,...files]) {
  check(/^[a-zA-Z][a-zA-Z0-9_-]{0,62}$/.test(label??'') && files.length>0 &&
    ['front','side','back'].includes(view),
    'Usage: node tools/benchmark.mjs LABEL REFERENCE.png front|side|back MODEL.glb [MORE.glb | RENDER.png | RENDER.jpg ...]');
  const exe=resolve('bin',process.platform==='win32'?'bloodmodel.exe':'bloodmodel');
  const source=readFileSync(reference);
  const base='generated/'+label;
  mkdirSync('generated',{recursive:true});
  check(realpathSync('generated')===join(realpathSync('.'),'generated'),'Use a local generated folder');
  const stems=files.map((_,i)=>base+'-'+i);
  const outputs=[base+'.json',...stems.flatMap(stem=>['.png','.score.json','.score.png','.rgba'].map(ext=>stem+ext))];
  for(const file of outputs)
    check(!lstatSync(file,{throwIfNoEntry:false}),'Choose a fresh label. Existing input or result at '+file);
  const report={label,view,reference:basename(reference),referenceSha256:hash(source),
    environment:{node:process.version,platform:process.platform,arch:process.arch,cpu:cpus()[0]?.model,
      scorerSha256:hash(readFileSync(exe)),hostSha256:hash(readFileSync(import.meta.filename))},
    renderer:'Default scene, neutral pose, orthographic '+width+'px square. Opaque unlit vertex and base colors only.',
    models:[]};
  for(const [i,file] of files.entries()) {
    const stem=stems[i], frame=stem+'.png', ext=extname(file).toLowerCase();
    const entry={file:basename(file),kind:ext==='.glb'?'glb':'pre-rendered'};
    report.models.push(entry);
    try {
      const data=readFileSync(file);
      entry.bytes=data.length;
      entry.sha256=hash(data);
      let image;
      if(ext==='.glb') {
        const result=renderCandidate(data,view);
        image=result.image;
        Object.assign(entry,result.stats);
      } else if(ext==='.png') {
        image=data;
      } else if(['.jpg','.jpeg','.webp'].includes(ext)) {
        const temp=stem+'.rgba';
        execFileSync(exe,[file,'auto',temp,'pixels'],{windowsHide:true});
        try {
          const bytes=readFileSync(temp);
          image=png(bytes.readUInt32LE(0),bytes.readUInt32LE(4),bytes.subarray(8));
        } finally {
          unlinkSync(temp);
        }
      } else fail('Expected GLB, PNG, JPEG or WebP');
      writeFileSync(frame,image,{flag:'wx'});
      entry.render=frame;
      execFileSync(exe,[reference,frame,stem,'benchmark'],{windowsHide:true});
      entry.score=JSON.parse(readFileSync(stem+'.score.json','utf8'));
      entry.proof=stem+'.score.png';
      console.log(frame,entry.score);
    } catch(error) {
      entry.error=String(error.message);
      console.error(entry.file,entry.error);
      process.exitCode=1;
    }
  }
  writeFileSync(base+'.json',JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  console.log(base+'.json');
}
if(import.meta.main) run(process.argv.slice(2));
