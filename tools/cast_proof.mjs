// Fixed-camera proof sheets from exported static BloodModel meshes.
// Usage: node tools/cast_proof.mjs generated/npc01.glb [out.png]
import {readFileSync,writeFileSync} from 'node:fs'
import {deflateSync,inflateSync,crc32} from 'node:zlib'
import {parseModel} from '../live/core.mjs'

const {min,max,abs,round,floor,ceil,sin,cos,sqrt}=Math
const clamp=x=>min(1,max(0,x))
function chunk(tag,data){
  const buf=Buffer.alloc(12+data.length)
  buf.writeUInt32BE(data.length)
  buf.write(tag,4)
  data.copy(buf,8)
  buf.writeUInt32BE(crc32(buf.subarray(4,-4)),buf.length-4)
  return buf
}
function png(w,h,rows){
  const header=Buffer.alloc(13)
  header.writeUInt32BE(w);header.writeUInt32BE(h,4)
  header[8]=8;header[9]=2
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',header),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))])
}

// Blood's embedded PNG atlases use non-interlaced 8-bit RGB or RGBA.
function pixels(buf){
  if(!buf)return
  const w=buf.readUInt32BE(16),h=buf.readUInt32BE(20),channels=({2:3,6:4})[buf[25]]
  if(buf.toString('ascii',1,4)!=='PNG'||buf[24]!==8||buf[28]!==0||!channels)
    throw Error('Expected BloodModel RGB/RGBA PNG atlas')
  const idat=[]
  for(let i=8;i<buf.length;){
    const size=buf.readUInt32BE(i)
    if(buf.toString('ascii',i+4,i+8)==='IDAT')idat.push(buf.subarray(i+8,i+8+size))
    i+=12+size
  }
  const bytes=inflateSync(Buffer.concat(idat)),rgb=Buffer.alloc(w*h*channels)
  for(let y=0,k=0,i=0;y<h;y++){
    const type=bytes[k++]
    for(let j=0;j<w*channels;j++,i++){
      const a=j<channels?0:rgb[i-channels],b=y===0?0:rgb[i-w*channels]
      const c=y===0||j<channels?0:rgb[i-w*channels-channels]
      const pa=abs(b-c),pb=abs(a-c),pc=abs(a+b-2*c)
      const paeth=pa<=pb&&pa<=pc?a:pb<=pc?b:c
      rgb[i]=bytes[k++]+(type===4?paeth:type===3?(a+b)>>1:type===2?b:type===1?a:0)
    }
  }
  return {w,h,channels,rgb}
}

const S=2,W=400*S,H=560*S,N=W*H,angles=[0,37,90,180]
const srgb=v=>255*(v<.0031308?v*12.92:1.055*v**(1/2.4)-.055)
function bounds(meshes,angle){
  const a=angle*Math.PI/180,c=cos(a),s=sin(a)
  let l=Infinity,r=-Infinity,t=-Infinity,b=Infinity
  for(const {pos} of meshes)for(let j=0;j<pos.length;j+=3){
    const x=pos[j]*c-pos[j+2]*s,y=pos[j+1]
    l=min(l,x);r=max(r,x);t=max(t,y);b=min(b,y)
  }
  return {c,s,x:(l+r)/2,y:(t+b)/2,width:r-l,height:t-b}
}

function raster(meshes,atlas,view,scale){
  const z=new Float32Array(N).fill(-Infinity),nx=new Float32Array(N),ny=new Float32Array(N),nz=new Float32Array(N)
  const rgb=new Uint8ClampedArray(N*3)
  const {c,s}=view
  for(const {pos,indices,normal,pbr,color,uv} of meshes){
    const v=new Float32Array(pos.length*2)
    const base=pbr.baseColorFactor||[1,1,1]
    const albedo=base.map(srgb)
    const ncol=color?color.length/(pos.length/3):0
    const unit=color instanceof Uint8Array?1/255:1
    for(let i=0,j=0;i<pos.length;i+=3,j+=6){
      v[j]=W/2+scale*(pos[i]*c-pos[i+2]*s-view.x)
      v[j+1]=H/2-scale*(pos[i+1]-view.y)
      v[j+2]=scale*(pos[i]*s+pos[i+2]*c)
      v[j+3]=normal[i]*c-normal[i+2]*s
      v[j+4]=normal[i+1]
      v[j+5]=normal[i]*s+normal[i+2]*c
    }
    for(let k=0;k<indices.length;k+=3){
      const A=indices[k]*6,B=indices[k+1]*6,C=indices[k+2]*6
      const ax=v[A],ay=v[A+1],bx=v[B],by=v[B+1],cx=v[C],cy=v[C+1]
      const ux=bx-ax,uy=by-ay,vx=cx-ax,vy=cy-ay,det=ux*vy-uy*vx
      if(abs(det)<1e-7)continue
      const x0=max(0,ceil(min(ax,bx,cx)-.5)),x1=min(W-1,floor(max(ax,bx,cx)-.5))
      const y0=max(0,ceil(min(ay,by,cy)-.5)),y1=min(H-1,floor(max(ay,by,cy)-.5))
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const u=((x+.5-ax)*vy-(y+.5-ay)*vx)/det
        const q=(ux*(y+.5-ay)-uy*(x+.5-ax))/det,w=1-u-q
        if(min(u,q,w)<-1e-6)continue
        const j=y*W+x,d=w*v[A+2]+u*v[B+2]+q*v[C+2]
        if(d<=z[j])continue
        z[j]=d
        const X=w*v[A+3]+u*v[B+3]+q*v[C+3]
        const Y=w*v[A+4]+u*v[B+4]+q*v[C+4]
        const Z=w*v[A+5]+u*v[B+5]+q*v[C+5]
        const len=(Z<0?-1:1)/(sqrt(X*X+Y*Y+Z*Z)||1)
        nx[j]=X*len;ny[j]=Y*len;nz[j]=Z*len
        let texel
        if(uv&&atlas){
          const tx=clamp(w*uv[A/3]+u*uv[B/3]+q*uv[C/3])
          const ty=clamp(w*uv[A/3+1]+u*uv[B/3+1]+q*uv[C/3+1])
          texel=atlas.channels*(min(atlas.w-1,floor(tx*atlas.w))+atlas.w*min(atlas.h-1,floor(ty*atlas.h)))
        }
        for(let ch=0;ch<3;ch++){
          const tint=color?srgb(base[ch]*unit*(w*color[A/6*ncol+ch]+u*color[B/6*ncol+ch]+q*color[C/6*ncol+ch])):albedo[ch]
          rgb[3*j+ch]=texel==null?tint:tint*atlas.rgb[texel+ch]/255
        }
      }
    }
  }
  return {z,nx,ny,nz,rgb}
}

// Contact inking, horizon shading and a diffuse key light, all in view space.
function paint({z,nx,ny,nz,rgb},foot,rows,column,stride){
  const edges=[-1,1,-W,W,-2,2,-2*W,2*W,-W-1,-W+1,W-1,W+1]
  const samples=[]
  for(let i=0;i<20;i++){
    const r=4+i*1.85,x=round(cos(i*2.4)*r),y=round(sin(i*2.4)*r)
    samples.push([x,y,x+y*W])
  }
  let footL=W,footR=0
  for(let y=floor(foot)-9;y<=foot;y++)for(let x=0;x<W;x++){
    if(z[x+y*W]>-Infinity){footL=min(footL,x);footR=max(footR,x)}
  }
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const j=x+y*W,d=z[j]
    if(d===-Infinity){
      const dx=(x-(footL+footR)/2)/max(20,(footR-footL)*.58),dy=(y-foot)/19
      const shade=7*y/H+35*Math.exp(-dx*dx-dy*dy)
      rgb[j*3]=250-shade;rgb[j*3+1]=249-shade;rgb[j*3+2]=248-.8*shade
      continue
    }
    const X=nx[j],Y=ny[j],Z=nz[j]
    let ink=0,ao=0
    for(const e of edges){
      const p=j+e
      if(z[p]===-Infinity){ink=.91;break}
      const jump=(d-z[p])*max(.25,Z)
      const dot=X*nx[p]+Y*ny[p]+Z*nz[p]
      if(jump>6)ink=max(ink,.74)
      else if(dot<.48&&d>=z[p])ink=max(ink,.52)
    }
    for(const [dx,dy,e] of samples){
      const dz=z[j+e]-d
      if(dz>0&&dz<100){
        const distance=sqrt(dx*dx+dy*dy+dz*dz)
        ao+=max(0,(X*dx-Y*dy+Z*dz)/distance-.08)*(1-distance/110)
      }
    }
    const light=-.37*X+.68*Y+.63*Z
    const key=.78+.13*clamp(light*2+.25)+.12*clamp(light)-min(.28,ao*.046)
    const rim=7*(1-Z)*(1-Z)*max(0,Y+.44*X)
    const highlight=9*clamp((-X*.24+Y*.37+Z*.9-.94)*17)
    for(let k=0;k<3;k++){
      const v=rgb[j*3+k]
      const warm=k===0?1:k===1?.81:.84
      rgb[j*3+k]=(v*key+rim+highlight+(k===2?4:0))*(1-ink)+ink*(12+v*.31)*warm
    }
  }
  for(let y=0;y<H;y+=S)for(let x=0;x<W;x+=S){
    const p=1+stride*(y/S)+3*(column*W+x)/S
    for(let ch=0;ch<3;ch++){
      let sum=0
      for(let yy=y;yy<y+S;yy++)for(let xx=x;xx<x+S;xx++)sum+=rgb[3*(yy*W+xx)+ch]
      rows[p+ch]=round(sum/(S*S))
    }
  }
}

export function renderProof(frames,atlas,compact=false){
  const views=frames.map(({meshes,angle})=>bounds(meshes,angle)),texture=pixels(atlas)
  const scale=min(...views.map(v=>min((H-54*S)/v.height,(W-34*S)/v.width)))
  const width=frames.length*W/S,height=H/S,stride=1+3*width
  const rows=Buffer.alloc(stride*height)
  views.forEach((v,i)=>paint(raster(frames[i].meshes,texture,v,scale),H/2+scale*v.height/2,rows,i,stride))
  if(!compact)return png(width,height,rows)
  const small=Buffer.alloc((1+3*width/2)*height/2)
  for(let y=0;y<height;y+=2)for(let x=0;x<width;x+=2)for(let k=0;k<3;k++){
    const p=y*stride+1+3*x+k
    small[(y/2)*(1+3*width/2)+1+3*x/2+k]=round((rows[p]+rows[p+3]+rows[p+stride]+rows[p+stride+3])/4)
  }
  return png(width/2,height/2,small)
}

if(import.meta.main){
  const [file,target]=process.argv.slice(2)
  if(!file||!/\.glb$/i.test(file))throw Error('Usage: node tools/cast_proof.mjs model.glb [out.png]')
  const out=target||file.slice(0,-4)+'.proof.png'
  if(!/\.png$/i.test(out))throw Error('Expected a PNG output')
  const {meshes,meta,atlas}=parseModel(readFileSync(file))
  if(!meta.static)throw Error('Expected a static BloodModel GLB')
  writeFileSync(out,renderProof(angles.map(angle=>({meshes,angle})),atlas))
  console.log(out)
}
