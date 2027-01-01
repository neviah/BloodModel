// WebGL2 host. Upload Blood's eye pixels and joint palette every frame.
const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 joints;
layout(location=3) in vec4 weights;
layout(location=4) in vec3 paint;
layout(location=5) in vec2 uv;
layout(location=6) in vec4 surface;
layout(location=7) in vec4 tangent;
layout(location=8) in vec3 tile;
layout(location=9) in vec3 clothPosition;
layout(location=10) in vec3 clothNormal;
layout(location=11) in vec3 stroke;
flat out vec2 region;
out float along;
uniform bool dense;
out vec4 T;
out vec3 detail;
uniform highp sampler2D skin;
uniform vec3 right,up,view,center,scale;
out vec3 N,color;
out vec2 st;
flat out vec4 mat;
mat4 bone(int index){
  return mat4(texelFetch(skin,ivec2(0,index),0),texelFetch(skin,ivec2(1,index),0),
              texelFetch(skin,ivec2(2,index),0),texelFetch(skin,ivec2(3,index),0));
}
void main(){
  mat4 m=weights.x*bone(int(joints.x));
  if(weights.y>0.) m+=weights.y*bone(int(joints.y));
  if(weights.z>0.) m+=weights.z*bone(int(joints.z));
  if(weights.w>0.) m+=weights.w*bone(int(joints.w));
  vec3 p=(m*vec4(position,1.)).xyz-center;
  bool cloth=dense && dot(clothNormal,clothNormal)>1e-22;
  if(cloth)p=clothPosition-center;
  gl_Position=vec4(scale*vec3(dot(right,p),dot(up,p),-dot(view,p)),1.);
  N=cloth?normalize(clothNormal):normalize(transpose(inverse(mat3(m)))*normal);
  T=vec4(mat3(m)*tangent.xyz,tangent.w);
  detail=tile;
  region=stroke.xy;
  along=stroke.z;
  color=paint;st=uv;mat=surface;
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 N,color;
in vec2 st;
flat in vec4 mat;
in vec4 T;
in vec3 detail;
uniform highp sampler2DArray maps;
uniform sampler2D ramp;
uniform bool toon,maskPass;
uniform highp sampler2D visible;
uniform float pen;
flat in vec2 region;
in float along;
uniform vec3 light,view;
uniform sampler2D eyeA,eyeB,atlas;
uniform bool reflective;
out vec4 pixel;
// Visible part IDs avoid ink on triangle edges, hidden volumes and
// normal-map detail. Blend fractional stroke widths in device pixels.
float coverage(ivec2 p,ivec2 size,int group,int id,float width,float distancePx){
  vec3 hit=texelFetch(visible,clamp(p,ivec2(0),size-1),0).rgb;
  ivec3 code=ivec3(hit*255.+.5);
  int other=code.y+256*code.z;
  if(id==other || (code.x==group && other>id))return 0.;
  float weight=texelFetch(ramp,ivec2(group*16+code.x,0),0).a;
  return clamp(weight*width+1.-distancePx,0.,1.);
}
vec3 illustrate(vec3 c){
  int group=int(region.x+.5),id=int(region.y+.5);
  if(pen<=0. || group==7 || group==10)return c;
  float width=pen;
  if(group==4)width*=texture(ramp,vec2(clamp(along,0.,1.),.5)).a;
  ivec2 p=ivec2(gl_FragCoord.xy),size=textureSize(visible,0);
  float a=0.;
  for(int r=1;r<=5;r++){
    float d=float(r);
    if(d>=width+1.||a>=1.)break;
    for(int i=0;i<4;i++){
      ivec2 v=ivec2(i==0?1:i==2?-1:0,i==1?1:i==3?-1:0);
      a=max(a,coverage(p+v*r,size,group,id,width,d));
      if(1.4142*d<width+1.)a=max(a,coverage(p+(v+ivec2(-v.y,v.x))*r,size,group,id,width,1.4142*d));
    }
  }
  vec3 ink=group==1||group==3||group==11?vec3(.41,.24,.24):vec3(.052,.064,.146);
  return mix(c,ink,a);
}
void main(){
  if(reflective && mat.x < -1.5) discard;
  if(maskPass){
    pixel=vec4(region.x,mod(region.y,256.),floor(region.y/256.),255.)/255.;return;
  }
  if(reflective && mat.x>0.5){
    vec3 iris=mat.x<1.5?texture(eyeA,st).rgb:texture(eyeB,st).rgb;
    pixel=vec4(iris,1.);
    return;
  }
  vec3 base=mat.x<-.5 && mat.x> -1.5 ? texture(atlas,st).rgb : color;
  vec3 n=normalize(N);
  float rough=mat.y;
  if(detail.z>-.5){
    vec3 m=texture(maps,detail).xyz*2.-1.;
    vec3 orm=texture(maps,detail+vec3(0.,0.,1.)).xyz;
    vec3 t=normalize(T.xyz-n*dot(n,T.xyz));
    n=normalize(n*m.z+t*m.x+cross(n,t)*T.w*m.y);
    rough*=orm.y;
    base*=orm.r;
  }
  float key=dot(n,light),facing=max(0.,dot(n,view));
  if(!toon){
    // Linear-light GGX, Schlick Fresnel and Smith masking.
    vec3 rgb=pow(max(base,vec3(0.)),vec3(2.2));
    vec3 h=normalize(light+view);
    float nl=max(0.,key),nv=max(.001,facing),nh=max(0.,dot(n,h));
    float r=clamp(rough,.16,1.),a=r*r,a2=a*a,k=(r+1.)*(r+1.)*.125;
    float q=nh*nh*(a2-1.)+1.;
    float D=a2/(3.14159*q*q);
    float G=1./(4.*mix(nv,1.,k)*mix(nl,1.,k));
    vec3 f0=mix(vec3(.04),rgb,mat.z);
    vec3 F=f0+(1.-f0)*pow(clamp(1.-dot(h,view),0.,1.),5.);
    vec3 diffuse=vec3(nl);
    vec3 sky=mix(vec3(.19,.165,.16),vec3(.42,.5,.66),n.y*.5+.5);
    vec3 spec=D*G*F*nl;
    if(mat.w==1.){
      vec3 wrap=vec3(.52,.26,.18);
      diffuse=clamp((key+wrap)/(1.+wrap),0.,1.);
      diffuse+=vec3(.30,.066,.028)*max(0.,-key)*pow(1.-facing,2.);
    }
    if(mat.w==2.){
      vec3 strand=dot(T.xyz,T.xyz)>.01?cross(n,T.xyz):vec3(0.,1.,0.)-n*n.y;
      float tilt=dot(strand,h)/max(.01,length(strand));
      float core=exp(-90.*(tilt+.09)*(tilt+.09));
      float scatter=exp(-26.*(tilt-.21)*(tilt-.21));
      spec=.32*spec+(.105*core+.18*rgb*scatter)*nl;
    }
    vec3 lit=(1.-mat.z)*(1.-F)*rgb*(sky+1.04*diffuse)+3.1*spec+sky*f0*(1.-.6*r);
    vec3 film=(lit*(2.51*lit+.03))/(lit*(2.43*lit+.59)+.14);
    pixel=vec4(pow(clamp(film,0.,1.),vec3(1./2.2)),1.);
    return;
  }
  float shadow=key;
  if(mat.w==1.){
    shadow-=.19*smoothstep(.24,.68,n.y)*max(0.,light.y);
    shadow+=.12*(1.-abs(n.y));
  }
  vec3 gain=texture(ramp,vec2(.5+.5*shadow,(min(mat.w,2.)+.5)/3.)).rgb;
  float edge=pow(1.-facing,3.);
  float shine=pow(max(0.,dot(n,normalize(light+view))),mix(95.,8.,rough));
  float gloss=(1.-rough)*(1.-rough)*(.66+.33*mat.z);
  vec3 c=base*gain;
  if(mat.w==0.) c+=vec3(.93,.97,1.)*(.04*edge+gloss*shine);
  if(mat.w==3.) c=base;
  if(mat.w==2.){
    vec3 h=normalize(view+light);
    float band=texture(ramp,vec2(clamp(.53+.68*(n.y+.13*dot(n,h)-.22*h.y),0.,1.),.84)).a;
    c+=mix(base,vec3(.85,1.,1.),.72)*(.095*band*smoothstep(0.,.67,dot(n,h)));
  }
  pixel=vec4(illustrate(c),1.);
}`;
const gamma=c=>c<=.0031308?12.92*c:1.055*c**(1/2.4)-.055;
function irisFrame(mesh){
  const {pos}=mesh;
  const mid=[0,0,0],lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
  for(let i=0;i<pos.length;i++){
    const k=i%3;lo[k]=Math.min(lo[k],pos[i]);hi[k]=Math.max(hi[k],pos[i]);
    mid[k]=(lo[k]+hi[k])/2;
  }
  let xx=0,zz=0,xz=0;
  for(let i=0;i<pos.length;i+=3){
    const x=pos[i]-mid[0],z=pos[i+2]-mid[2];
    xx+=x*x;zz+=z*z;xz+=x*z;
  }
  const angle=.5*Math.atan2(2*xz,xx-zz);
  const u=[Math.cos(angle),0,Math.sin(angle)],v=[0,1,0],w=[-u[2],0,u[0]];
  let rx=0;
  const ry=(hi[1]-lo[1])/2;
  const horizontal=i=>(pos[i]-mid[0])*u[0]+(pos[i+2]-mid[2])*u[2];
  for(let i=0;i<pos.length;i+=3) rx=Math.max(rx,Math.abs(horizontal(i)));
  const coord=i=>[.5+.5*horizontal(i)/rx,.5+.5*(pos[i+1]-mid[1])/ry];
  return {basis:[u,v,w],mid,coord,joint:mesh.joints[0],radius:ry};
}
// These indices match ink_width in live/src/toon.blood.
function inkGroup(name){
  name=name.replace(/[._-]/g,' ');
  if(/^(face|head|skull|cranium|cheek|skin|nose)\b/i.test(name))return 1;
  if(/^(?:ear|pinna)(?: (?:[LR]|left|right|\d+))?$|^(?:left|right|[LR]) ear$/i.test(name))return 3;
  if(/\b(?:hair pin|hair clip|hair ribbon|hair tie|temple rivet|ear shell)\b/i.test(name))return 8;
  if(/^(neck|throat)(?: [LR0-9]+)?$/i.test(name))return 11;
  if(/glint|glimmer|wisp|parting|hair flute|highlight|ear fold|helix|tragus|concha|ear insert|ear recess/i.test(name))return 7;
  if(/sclera|iris|eyelid|eye |lash|lip\b|brow|lid\b|mouth|pupil|smile|tongue|sapphire|azure|glint|catchlight|spark|amber|lower light|honey light/i.test(name))return 10;
  if(/^(crown|hair cap|scalp)\b/i.test(name))return 2;
  if(/fringe|bang|forelock/i.test(name))return 4;
  if(/temple|side tail|side layer|sidelock|side lock/i.test(name))return 5;
  if(/hair|\blocks?\b|underlock|tress|strand|braid|ponytail|flyaway|ringlet|curl|pigtail/i.test(name))return 6;
  if(/^(arm|forearm|hand|digit|finger|thumb|leg|calf|thigh|foot|midriff)\b/i.test(name))return 9;
  return 8;
}
function inkBounds(mesh){
  const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
  for(let i=0;i<mesh.pos.length;i++){
    const j=i%3;
    lo[j]=Math.min(lo[j],mesh.pos[i]);hi[j]=Math.max(hi[j],mesh.pos[i]);
  }
  return {lo,hi,mid:lo.map((x,i)=>(x+hi[i])*.5),joint:mesh.joints[0]};
}
// One screen-size visibility attachment per GL context, shared by all LODs.
const inkBuffers=new WeakMap();
function inkBuffer(gl,width,height){
  let state=inkBuffers.get(gl);
  if(!state){
    state={fbo:gl.createFramebuffer(),depth:gl.createRenderbuffer(),tex:gl.createTexture()};
    inkBuffers.set(gl,state);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,state.fbo);
  if(width!==state.width||height!==state.height){
    gl.activeTexture(gl.TEXTURE6);
    gl.bindTexture(gl.TEXTURE_2D,state.tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,state.tex,0);
    gl.bindRenderbuffer(gl.RENDERBUFFER,state.depth);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,width,height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,state.depth);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Cannot allocate ink visibility buffer');
    state.width=width;state.height=height;
  }
  return state.tex;
}
export async function renderer(canvas,model){
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,preserveDrawingBuffer:false});
  if(!gl) throw Error('This viewer needs WebGL 2. Enable hardware acceleration or try another browser.');
  const program=gl.createProgram();
  for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const sh=gl.createShader(kind);gl.shaderSource(sh,source);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program,sh);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const vao=gl.createVertexArray(),textures=[];
  gl.bindVertexArray(vao);
  const uniform=name=>gl.getUniformLocation(program,name);
  const uniforms=Object.fromEntries(['right','up','view','center','scale','light','reflective','toon','maskPass','visible','pen','dense'].map(k=>[k,uniform(k)]));
  ['skin','eyeA','eyeB','atlas','ramp'].forEach((name,i)=>{
    gl.uniform1i(uniform(name),i);
    gl.activeTexture(gl.TEXTURE0+i);
    const tex=textures[i]=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    const filter=i?gl.LINEAR:gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    if(i===0) gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,4,model.bones.length);
    else if(i<3) gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,model.size,model.size);
    else if(i===4&&model.ramps) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,3,0,gl.RGBA,gl.UNSIGNED_BYTE,model.ramps);
    else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
  });
  if(model.atlas){
    gl.activeTexture(gl.TEXTURE3);
    const im=await createImageBitmap(new Blob([model.atlas],{type:'image/png'}));
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
    im.close();
  }
  gl.uniform1i(uniform('maps'),5);
  gl.activeTexture(gl.TEXTURE5);
  const target=gl.TEXTURE_2D_ARRAY;
  gl.bindTexture(target,textures[5]=gl.createTexture());
  gl.texStorage3D(target,7,gl.RGBA8,96,96,model.maps.length||1);
  for(const [layer,file] of model.maps.entries()){
    const image=await createImageBitmap(new Blob([file],{type:'image/png'}),{colorSpaceConversion:'none'});
    gl.texSubImage3D(target,0,0,0,layer,96,96,1,gl.RGBA,gl.UNSIGNED_BYTE,image);
    image.close();
  }
  gl.generateMipmap(target);
  const meshes=model.meshes;
  const eyes=meshes.filter(m=>/^Eye iris( [0-9]+)?$/.test(m.name)).slice(0,2);
  const frames=eyes.map((m,i)=>{
    const accent=meshes.filter(v=>/^Amber iris( [0-9]+)?$/.test(v.name))[i];
    const swatch=accent??m;
    // Shaded meshes have a white PBR multiplier. Sample their actual hue.
    let rgb=swatch.pbr.baseColorFactor?.slice(0,3).map(c=>gamma(c)*220)??[80,140,185];
    if(swatch.color){
      let best=-1;
      for(let k=0;k<swatch.color.length;k+=3){
        const v=swatch.color[k]+swatch.color[k+1]+swatch.color[k+2];
        if(v>best){
          best=v;
          rgb=Array.from(swatch.color.subarray(k,k+3),c=>gamma(c)*220);
        }
      }
    }
    return {...irisFrame(m),rgb};
  });
  const sum=f=>meshes.reduce((s,m)=>s+f(m),0);
  const headMesh=meshes.find(m=>/^(face|head|skull and jaw|skull|face shell|face skin|head shell|head base|cranium)$/i.test(m.name.replace(/[._-]/g,' ')));
  const head=headMesh&&inkBounds(headMesh);
  let headTop=head?.hi[1]??0;
  const stride=33,vertices=new Float32Array(sum(m=>m.pos.length/3)*stride);
  const indices=new Uint32Array(sum(m=>m.indices.length));
  let count=0,offset=0,upper=0;
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(const [meshId,m] of meshes.entries()){
    const id=eyes.indexOf(m);
    const aux=/^(Eye pupil|Eye glint|Amber iris|Honey light)( [0-9]+)?$/.test(m.name);
    const type=id>=0?id+1:aux&&eyes.length===2?-2:m.uv?-1:0;
    const base=m.pbr.baseColorFactor??[1,1,1,1];
    const group=inkGroup(m.name);
    const kind=[1,3,11].includes(group)?1:[2,4,5,6].includes(group)?2:[7,10].includes(group)?3:0;
    const lock=group===4?inkBounds(m):null;
    const start=count;
    for(let j=0;j<m.pos.length/3;j++,count++){
      const k=count*stride;
      upper=Math.max(upper,m.pos[j*3+1]);
      if(group>=2&&group<=6)headTop=Math.max(headTop,m.pos[j*3+1]);
      minX=Math.min(minX,m.pos[j*3]);maxX=Math.max(maxX,m.pos[j*3]);
      minZ=Math.min(minZ,m.pos[j*3+2]);maxZ=Math.max(maxZ,m.pos[j*3+2]);
      for(let i=0;i<3;i++){
        vertices[k+i]=m.pos[3*j+i];vertices[k+3+i]=m.normal[3*j+i];
        vertices[k+14+i]=gamma(m.color?m.color[3*j+i]:base[i]);
      }
      for(let i=0;i<4;i++){
        vertices[k+6+i]=m.joints[4*j+i];vertices[k+10+i]=m.weights[4*j+i];
      }
      if(id>=0) vertices.set(frames[id].coord(j*3),k+17);
      else if(m.uv){vertices[k+17]=m.uv[2*j];vertices[k+18]=m.uv[2*j+1]}
      vertices[k+19]=type;vertices[k+20]=m.pbr.roughnessFactor??1;vertices[k+21]=m.pbr.metallicFactor??1;vertices[k+22]=kind;
      if(m.detail){
        vertices.set(m.tangent.subarray(4*j,4*j+4),k+23);
        vertices.set(m.detail.subarray(2*j,2*j+2),k+27);
      }
      vertices[k+29]=m.layer;
      vertices[k+30]=group;vertices[k+31]=meshId%65535+1;
      vertices[k+32]=lock?(lock.hi[1]-m.pos[j*3+1])/Math.max(lock.hi[1]-lock.lo[1],1e-8):1;
    }
    for(const j of m.indices) indices[offset++]=start+j;
  }
  for(const [target,data] of [[gl.ARRAY_BUFFER,vertices],[gl.ELEMENT_ARRAY_BUFFER,indices]]){
    gl.bindBuffer(target,gl.createBuffer());gl.bufferData(target,data,gl.STATIC_DRAW);
  }
  let cursor=0;
  for(const [i,size] of [3,3,4,4,3,2,4,4,3].entries()){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,stride*4,cursor*4);cursor+=size;
  }
  gl.enableVertexAttribArray(11);gl.vertexAttribPointer(11,3,gl.FLOAT,false,stride*4,30*4);
  const fabric=model.fabric;
  let motion,stream;
  if(fabric){
    motion=new Float32Array(fabric.vertices*6);
    stream=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,stream);
    gl.bufferData(gl.ARRAY_BUFFER,motion.byteLength,gl.DYNAMIC_DRAW);
    for(let i=9;i<=10;i++){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,(i-9)*12);
    }
  }
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
  const wide=Math.max(maxX-minX,maxZ-minZ)>upper*.88;
  const cx=wide?(minX+maxX)/2:0,cz=wide?(minZ+maxZ)/2:0;
  let radius=0;
  for(let k=0;k<vertices.length;k+=stride)
    radius=Math.max(radius,Math.hypot(vertices[k]-cx,vertices[k+2]-cz));
  const camera={yaw:wide?-.72:-.16,pitch:wide?.12:.025,zoom:1,face:false,light:-.52};
  function draw(){
    gl.useProgram(program);gl.bindVertexArray(vao);
    textures.forEach((tex,i)=>{
      gl.activeTexture(gl.TEXTURE0+i);
      gl.bindTexture(i===5?gl.TEXTURE_2D_ARRAY:gl.TEXTURE_2D,tex);
    });
    const dense=fabric&&model.options.dense&&model.options.live;
    gl.uniform1i(uniforms.dense,dense?1:0);
    if(dense){
      fabric.upload(motion);
      gl.bindBuffer(gl.ARRAY_BUFFER,stream);
      for(const {first,ids} of fabric.mappings)
        gl.bufferSubData(gl.ARRAY_BUFFER,first*24,motion,first*6,ids.length*6);
    }
    const dpr=Math.min(devicePixelRatio,2);
    const width=Math.max(1,Math.round(canvas.clientWidth*dpr)),height=Math.max(1,Math.round(canvas.clientHeight*dpr));
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
    gl.viewport(0,0,width,height);
    const {yaw,pitch,zoom,face}=camera,c=Math.cos(yaw),s=Math.sin(yaw),v=Math.cos(pitch),p=Math.sin(pitch);
    const right=[c,0,s],up=[s*p,v,-c*p],view=[-s*v,p,c*v];
    const light=unit([Math.sin(camera.light),.73,Math.cos(camera.light)]);
    const center=[cx,upper*.51,cz];
    const aspect=width/height;
    let span=Math.max(upper*1.18,2.22*radius/aspect,2.14*radius*Math.abs(p));
    if(camera.portrait&&head){
      const pivot=point(model.skin[head.joint],head.mid);
      const size=head.hi.map((x,i)=>x-head.lo[i]);
      for(let j=0;j<3;j++)center[j]=pivot[j];
      // Include raised ears and hair without zooming out for a raised hand.
      const rise=Math.min(headTop-head.hi[1],size[1]*.65);
      center[1]+=rise*.5;
      span=Math.max(1.20*(size[1]+rise),1.40*Math.max(size[0],size[2])/aspect,1e-6);
    }else if(face&&frames.length){
      const eyes=frames.map(f=>point(model.skin[f.joint],f.mid));
      for(let j=0;j<3;j++) center[j]=eyes.reduce((a,b)=>a+b[j],0)/eyes.length;
      const across=eyes.length<2?0:Math.hypot(...eyes[0].map((x,i)=>x-eyes[1][i]));
      span=Math.max(frames[0].radius*5.6,(across+frames[0].radius*6)/aspect);
    }
    const scale=[2*zoom/(span*aspect),2*zoom/span,.43/Math.max(upper,radius)];
    for(const [k,value] of Object.entries({right,up,view,light,center,scale})) gl.uniform3fv(uniforms[k],value);
    gl.uniform1i(uniforms.reflective,+model.options.eyes);
    gl.activeTexture(gl.TEXTURE0);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,4,model.bones.length,gl.RGBA,gl.FLOAT,model.palette);
    if(model.options.eyes) for(const [i,f] of frames.entries()){
      const axes=f.basis.map(axis=>direction(model.skin[f.joint],axis));
      const data=model.eye(axes.map(axis=>dot(view,axis)),axes.map(axis=>dot(light,axis)),f.rgb);
      gl.activeTexture(gl.TEXTURE1+i);
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,model.size,model.size,gl.RGBA,gl.UNSIGNED_BYTE,data);
    }
    gl.uniform1i(uniforms.toon,+model.options.toon);
    // The atlas is a complete texture and cannot alias the mask attachment.
    gl.uniform1i(uniforms.visible,3);
    const ink=model.options.toon&&model.options.ink!==false&&model.ramps?.[131]===255;
    const pen=ink?Math.min(5,(model.options.weight??1.35)*dpr*Math.min(1.2,Math.sqrt(zoom))):0;
    gl.uniform1f(uniforms.pen,pen);
    if(pen>0){
      const tex=inkBuffer(gl,width,height);
      gl.disable(gl.DITHER);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform1i(uniforms.maskPass,1);
      gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0);
      gl.enable(gl.DITHER);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.uniform1i(uniforms.visible,6);
    }
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform1i(uniforms.maskPass,0);
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0);
    camera.projection={right,up,center,width,height,px:height*zoom/span};
    return .5+upper*.51*v*zoom/span;
  }
  return {camera,draw,triangles:indices.length/3,eyeCount:frames.length,portrait:!!head};
}
