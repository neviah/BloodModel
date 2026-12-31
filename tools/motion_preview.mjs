// Optional CPU proof of the authored Lumi clips, drawn from the GLB skin.
// This is an orthographic diagnostic renderer for untextured meshes.
import {writeFileSync,mkdirSync} from 'node:fs';
import {deflateSync,crc32} from 'node:zlib';

function png(file,w,h,rgb){
  const be=i=>{const b=Buffer.alloc(4);b.writeUInt32BE(i);return b};
  function chunk(type,data){
    const payload=Buffer.concat([Buffer.from(type),data]);
    return Buffer.concat([be(data.length),payload,be(crc32(payload))]);
  }
  const scan=Buffer.alloc(h*(w*3+1));
  for(let i=0;i<h;i++) scan.set(rgb.subarray(i*w*3,(i+1)*w*3),i*(w*3+1)+1);
  writeFileSync(file,Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',Buffer.concat([be(w),be(h),Buffer.from([8,2,0,0,0])])),
    chunk('IDAT',deflateSync(scan)),chunk('IEND',Buffer.alloc(0))]));
}
const srgb=c=>255*(c<.0031308?12.92*c:1.055*c**(1/2.4)-.055);
export function render(meshes,matrices,width,height,yaw,zoom=1){
  const w=width*2,h=height*2,s=Math.sin(yaw),c=Math.cos(yaw);
  const scale=h*.595*zoom, center=zoom>1?1.005:.701;
  const pixels=new Uint8ClampedArray(w*h*3);
  const depth=new Float32Array(w*h).fill(-100);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const f=247-15*y/h-42*Math.exp(-(((x-w*.5)/(w*.19))**2+((y-h*.918)/(h*.016))**2));
    const i=(y*w+x)*3;
    pixels[i]=f-2; pixels[i+1]=f+1; pixels[i+2]=f+9;
  }
  const m=new Float64Array(12);
  for(const {pos,normal,joints,weights,color,indices,material} of meshes){
    const v=new Float32Array(pos.length*2);
    const paint=material.baseColorFactor.map(srgb);
    for(let i=0;i<pos.length;i+=3){
      m.fill(0);
      for(let j=i/3*4;j<i/3*4+4 && weights[j];j++){
        const a=matrices[joints[j]];
        for(let k=0;k<12;k++) m[k]+=a[k]*weights[j];
      }
      const x=pos[i],y=pos[i+1],z=pos[i+2];
      const X=m[0]*x+m[1]*y+m[2]*z+m[3];
      const Y=m[4]*x+m[5]*y+m[6]*z+m[7];
      const Z=m[8]*x+m[9]*y+m[10]*z+m[11];
      const u=normal[i],t=normal[i+1],r=normal[i+2];
      const nx=m[0]*u+m[1]*t+m[2]*r;
      const ny=m[4]*u+m[5]*t+m[6]*r;
      const nz=m[8]*u+m[9]*t+m[10]*r;
      const l=1/(Math.hypot(nx,ny,nz)||1), ax=(c*nx-s*nz)*l, az=(s*nx+c*nz)*l;
      const diffuse=-.41*ax+.58*ny*l+.69*az;
      const light=.82+.2*diffuse+.065*(1-Math.abs(az))**2;
      const spec=Math.max(0,.81-material.roughnessFactor)*.44*Math.max(0,-.26*ax+.34*ny*l+.9*az)**24;
      const q=2*i;
      v[q]=w*.5+scale*(c*X-s*Z);
      v[q+1]=h*.5+scale*(center-Y);
      v[q+2]=s*X+c*Z;
      for(let k=0;k<3;k++)
        v[q+3+k]=(color?srgb(color[i+k]):paint[k])*light*(1-spec)+255*spec;
    }
    for(let i=0;i<indices.length;i+=3){
      const a=6*indices[i],b=6*indices[i+1],d=6*indices[i+2];
      const x=v[a],y=v[a+1],ux=v[b]-x,uy=v[b+1]-y,vx=v[d]-x,vy=v[d+1]-y;
      const det=ux*vy-uy*vx;
      if(det>=-1e-7) continue;
      const x0=Math.max(0,Math.floor(Math.min(x,v[b],v[d]))),x1=Math.min(w,Math.ceil(Math.max(x,v[b],v[d])));
      const y0=Math.max(0,Math.floor(Math.min(y,v[b+1],v[d+1]))),y1=Math.min(h,Math.ceil(Math.max(y,v[b+1],v[d+1])));
      for(let row=y0;row<y1;row++) for(let col=x0;col<x1;col++){
        const dx=col+.5-x,dy=row+.5-y;
        const j=(dx*vy-dy*vx)/det,k=(dy*ux-dx*uy)/det,p=1-j-k;
        if(j<0||k<0||p<0) continue;
        const idx=row*w+col,z=p*v[a+2]+j*v[b+2]+k*v[d+2];
        if(depth[idx]>=z) continue;
        depth[idx]=z;
        for(let ch=3;ch<6;ch++)
          pixels[3*idx+ch-3]=p*v[a+ch]+j*v[b+ch]+k*v[d+ch];
      }
    }
  }
  for(let j=w;j<depth.length-w;j++) if(depth[j]>-50 &&
    depth[j]-Math.min(depth[j-1],depth[j+1],depth[j-w],depth[j+w])>.046)
    for(let k=0;k<3;k++) pixels[j*3+k]=[25,31,52][k];
  const out=Buffer.alloc(width*height*3);
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) for(let k=0;k<3;k++){
    const j=6*(y*w+x)+k;
    out[(y*width+x)*3+k]=(pixels[j]+pixels[j+3]+pixels[j+3*w]+pixels[j+3*w+3]+2)>>2;
  }
  return out;
}

export function preview(meshes,clips){
  mkdirSync('generated',{recursive:true});
  const frame=(name,phase,yaw,w,h,zoom)=>{
    const clip=clips.get(name);
    return render(meshes,clip.sample(Math.round(phase*clip.cycle)).matrices,w,h,yaw,zoom);
  };
  const sheet=(file,w,h,poses)=>{
    const out=Buffer.alloc(w*h*poses.length*3);
    poses.forEach(([name,phase,yaw,zoom],i)=>{
      const data=frame(name,phase,yaw,w,h,zoom);
      for(let y=0;y<h;y++) out.set(data.subarray(y*w*3,(y+1)*w*3),(y*poses.length+i)*w*3);
    });
    png(file,w*poses.length,h,out);
  };
  if(process.env.BLOODMODEL_INSPECT){
    for(const name of ['Wave','Sprint','Walk','Run'])
      sheet('generated/'+name+'.png',258,360,Array.from({length:6},(_,i)=>[name,i/6,name==='Wave'?0:1.43]));
  }
  sheet('generated/lumi-poses.png',375,550,[['Idle',.2,0],['Wave',.39,-.16],['Sprint',0,1.11],['Bow',.4,.62]]);
  sheet('generated/lumi-face.png',330,320,[['Idle',.05,0,2.65],['Idle',.68,-.12,2.65],['Wave',.36,-.24,2.65]]);
}
