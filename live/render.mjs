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
uniform bool dense;
out vec4 T;
out vec3 detail;
uniform vec2 contour;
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
  if(contour.x>0.){
    vec2 screen=vec2(dot(right,N),dot(up,N));
    gl_Position.xy+=contour*screen/max(length(screen),.001);
    gl_Position.z+=.001;
  }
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
uniform bool toon,outline;
uniform vec3 light,view;
uniform sampler2D eyeA,eyeB,atlas;
uniform bool reflective;
out vec4 pixel;
void main(){
  if(reflective && mat.x < -1.5) discard;
  if(outline){
    if(mat.w>2.5 || mat.x>.5) discard;
    pixel=vec4(.076,.092,.16,1.);return;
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
  float soft=smoothstep(-.12,.18,key);
  vec3 gain=mix(vec3(.74,.75,.82),vec3(.975,.972,.98),soft)+.10*key;
  if(toon){
    float shadow=key;
    if(mat.w==1.){
      // Move the cheek terminator and the lip of the brow shadow with the key.
      shadow-=.19*smoothstep(.24,.68,n.y)*max(0.,light.y);
      shadow+=.12*(1.-abs(n.y));
    }
    gain=texture(ramp,vec2(.5+.5*shadow,(min(mat.w,2.)+.5)/3.)).rgb;
  }
  float edge=pow(1.-facing,3.);
  float shine=pow(max(0.,dot(n,normalize(light+view))),mix(95.,8.,rough));
  float gloss=(1.-rough)*(1.-rough)*(.66+.33*mat.z);
  vec3 c=base*gain+vec3(.93,.97,1.)*(.04*edge+gloss*shine);
  if(toon && mat.w==2.){
    vec3 h=normalize(view+light);
    float band=texture(ramp,vec2(clamp(.53+.68*(n.y+.13*dot(n,h)-.22*h.y),0.,1.),.84)).a;
    c+=mix(base,vec3(.85,1.,1.),.72)*(.46*band*smoothstep(0.,.67,dot(n,h)));
  }
  c+=.11*edge*smoothstep(.05,.82,n.y);
  c=mix(c,vec3(.07,.10,.18),.48*(1.-smoothstep(.0,.14,facing)));
  pixel=vec4(c,1.);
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
  const uniforms=Object.fromEntries(['right','up','view','center','scale','light','reflective','toon','outline','contour','dense'].map(k=>[k,uniform(k)]));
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
  const stride=30,vertices=new Float32Array(sum(m=>m.pos.length/3)*stride);
  const indices=new Uint32Array(sum(m=>m.indices.length));
  let count=0,offset=0,upper=0;
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(const m of meshes){
    const id=eyes.indexOf(m);
    const aux=/^(Eye pupil|Eye glint|Amber iris|Honey light)( [0-9]+)?$/.test(m.name);
    const type=id>=0?id+1:aux&&eyes.length===2?-2:m.uv?-1:0;
    const base=m.pbr.baseColorFactor??[1,1,1,1];
    const kind=/^(Head$|Cheek|Skin|Nose)/.test(m.name)?1:/hair|fringe|lock|side tail|side layer/i.test(m.name)?2:
      /^(Eye |Lash|Smile|Lip |Brow|Amber|Honey|Mouth|Tongue inner)/.test(m.name)?3:0;
    const start=count;
    for(let j=0;j<m.pos.length/3;j++,count++){
      const k=count*stride;
      upper=Math.max(upper,m.pos[j*3+1]);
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
      vertices[k+19]=type;vertices[k+20]=m.pbr.roughnessFactor;vertices[k+21]=m.pbr.metallicFactor;vertices[k+22]=kind;
      if(m.detail){
        vertices.set(m.tangent.subarray(4*j,4*j+4),k+23);
        vertices.set(m.detail.subarray(2*j,2*j+2),k+27);
      }
      vertices[k+29]=m.layer;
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
    if(face&&frames.length){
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
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform1i(uniforms.toon,+model.options.toon);
    if(model.options.toon){
      const px=1.28*dpr*Math.min(1.5,Math.sqrt(zoom));
      gl.uniform1i(uniforms.outline,1);
      gl.uniform2f(uniforms.contour,2*px/width,2*px/height);
      gl.cullFace(gl.FRONT);
      gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0);
      gl.cullFace(gl.BACK);
    }
    gl.uniform1i(uniforms.outline,0);
    gl.uniform2f(uniforms.contour,0,0);
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0);
    camera.projection={right,up,center,width,height,px:height*zoom/span};
    return .5+upper*.51*v*zoom/span;
  }
  return {camera,draw,triangles:indices.length/3,eyeCount:frames.length};
}
