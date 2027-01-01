// Standalone WebGL2 host for the armoured crawler. Blood writes the joint
// poses and contact surface. The authored GLB stores vertices in bind space.
function makeRenderer(canvas,bytes,sim) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,preserveDrawingBuffer:true})
  if(!gl) throw Error('The creature playground needs WebGL 2.')
  const vertex=`#version 300 es
    precision highp float;
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec3 paint;
    layout(location=3) in vec2 surface;
    uniform highp sampler2D palette;
    uniform vec3 center,right,up,eye;
    uniform vec2 scale;
    uniform vec3 sun;
    uniform float extent;
    uniform bool shadowPass,floorPass;
    out vec3 world,N,shadow;
    flat out vec3 color;
    flat out float metal;
    vec3 rotateQ(vec4 q,vec3 v) {return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
    void main(){
      world=position;N=normal;color=paint;metal=surface.x;
      if(!floorPass){
        int id=int(surface.y);
        vec3 t=texelFetch(palette,ivec2(0,id),0).xyz;
        vec4 q=texelFetch(palette,ivec2(1,id),0);
        vec3 s=texelFetch(palette,ivec2(2,id),0).xyz;
        world=t+rotateQ(q,s*position);
        N=rotateQ(q,normal/max(s,vec3(.00001)));
      }
      vec3 d=world-center;
      // Sheared orthographic light coordinates. Depth is world height,
      // so changing the light footprint does not change the depth bias.
      shadow=vec3((d.xz-world.y*sun.xz/sun.y)/extent,-world.y/16.)+.5;
      if(shadowPass) gl_Position=vec4(shadow*2.-1.,1.);
      else gl_Position=vec4(vec2(dot(right,d),dot(up,d))*scale,-dot(eye,d)/180.,1.);
    }`
  const fragment=`#version 300 es
    precision highp float;
    in vec3 world,N,shadow;
    flat in vec3 color;
    flat in float metal;
    uniform vec3 center,eye,sun;
    uniform bool floorPass;
    uniform float extent;
    uniform highp sampler2DShadow depthMap;
    out vec4 pixel;
    float sunlight(vec3 n){
      vec2 edge=abs(shadow.xy-.5);
      if(max(edge.x,edge.y)>.498)return 1.;
      float texel=1./float(textureSize(depthMap,0).x);
      float bias=.003+texel*extent*(1.-max(dot(n,sun),0.))*1.65;
      float radius=floorPass?1.65:0.85;
      float lit=0.;
      for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
        vec2 uv=shadow.xy+vec2(i,j)*texel*radius;
        lit+=texture(depthMap,vec3(uv,shadow.z-bias/16.));
      }
      return lit/9.;
    }
    float grid(vec2 p) {
      vec2 w=max(fwidth(p),vec2(.0001));
      vec2 dist=abs(fract(p+.5)-.5)/w;
      return (1.-smoothstep(.1,.9,min(dist.x,dist.y)))*(1.-smoothstep(.1,.8,max(w.x,w.y)));
    }
    void main(){
      vec3 n=normalize(N);
      if(dot(n,eye)<0.) n=-n;
      float lit=sunlight(n);
      float lambert=max(0.,dot(n,sun));
      float depth=length(world.xz-center.xz);
      vec3 c;
      if(floorPass){
        float pattern=.65*grid(world.xz)+.8*grid(world.xz*.2);
        float stone=.5+.25*sin(1.94*world.z+world.x)*cos(2.24*world.x)+.25*sin(4.17*world.x-.9*world.z);
        c=mix(vec3(.012,.031,.044),vec3(.026,.061,.074),stone*.56+.24*world.y);
        c+=vec3(.016,.033,.039)*pattern;
        c*=.27+lit*(.18+.67*lambert);
        c+=vec3(.006,.015,.019)*smoothstep(.08,.43,world.y);
        c*=1.-.48*smoothstep(3.,15.,depth);
      }else{
        float sky=.5+.5*n.y;
        float facing=max(dot(n,eye),0.);
        vec3 ambient=mix(vec3(.11,.16,.22),vec3(.51,.68,.82),sky);
        vec3 key=vec3(1.20,1.10,.92)*lit*lambert;
        vec3 h=normalize(eye+sun);
        float gloss=pow(max(0.,dot(n,h)),54.);
        vec3 f0=mix(vec3(.043),color,metal);
        c=color*(ambient+key)*(1.-.23*metal)+f0*gloss*lit*3.;
        vec3 back=normalize(vec3(.65,.35,-.75));
        float rim=pow(1.-facing,3.)*max(.0,dot(n,back)+.24);
        c+=vec3(.18,.48,.62)*rim+vec3(.18,.32,.42)*pow(max(0.,dot(reflect(-eye,n),back)),22.);
        if(metal<.01 && color.r>.9) c+=color*1.55;
        c*=.68+.32*smoothstep(.02,.72,world.y);
      }
      c=mix(c,vec3(.007,.017,.027),smoothstep(7.,31.,depth)*(floorPass?1.:.48));
      // Soft highlight shoulder and display transfer.
      c=c/(1.+.38*c);
      pixel=vec4(pow(max(vec3(0.),c),vec3(1./2.2)),1.);
    }`
  function program(frag){
    const p=gl.createProgram()
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,frag]]){
      const sh=gl.createShader(type)
      gl.shaderSource(sh,src); gl.compileShader(sh)
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh))
      gl.attachShader(p,sh); gl.deleteShader(sh)
    }
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
    const u={}
    for(const name of ['palette','depthMap','scale','eye','center','up','right','shadowPass','floorPass','sun','extent'])
      u[name]=gl.getUniformLocation(p,name)
    return {p,u}
  }
  const depth=program('#version 300 es\nprecision highp float; void main(){}')
  const scene=program(fragment)
  const sun=[-.52,.79,.325]
  const shadowSize=1536
  function texture(internal,w,h,filter) {
    const tex=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,tex)
    gl.texStorage2D(gl.TEXTURE_2D,1,internal,w,h)
    for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,key,filter)
    for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE)
    return tex
  }
  const shadowMap=texture(gl.DEPTH_COMPONENT24,shadowSize,shadowSize,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL)
  const fbo=gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadowMap,0)
  gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE)
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('Cannot create shadow map.')
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  const keys=Array.from(sim.bind.keys()), ids=new Map(keys.map((key,i)=>[key,i]))
  const palette=texture(gl.RGBA32F,3,keys.length,gl.NEAREST)
  const transforms=new Float32Array(keys.length*12)
  // Precompute inverse bind for the rigid components just once. This folds
  // hundreds of named primitives into a single indexed mesh per pass.
  function local(data,i,{t,q,s},point){
    const x=data[i]-(point?t[0]:0),y=data[i+1]-(point?t[1]:0),z=data[i+2]-(point?t[2]:0)
    const [a,b,c,w]=q, u=2*(b*z-c*y), v=2*(c*x-a*z), r=2*(a*y-b*x)
    return [(x-w*u+b*r-c*v),(y-w*v+c*u-a*r),(z-w*r+a*v-b*u)].map((val,j)=>point?val/s[j]:val*s[j])
  }
  function mesh(vertices,indices,widths){
    const vao=gl.createVertexArray(),vbo=gl.createBuffer(),ibo=gl.createBuffer()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,vbo)
    gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
    let offset=0
    const stride=4*widths.reduce((a,b)=>a+b)
    widths.forEach((width,i)=>{
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,width,gl.FLOAT,false,stride,offset)
      offset+=4*width
    })
    return {
      draw(){gl.bindVertexArray(vao);gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0)},
      dispose(){gl.deleteVertexArray(vao);gl.deleteBuffer(vbo);gl.deleteBuffer(ibo)}
    }
  }
  function armor(){
    const len=new DataView(bytes.buffer,bytes.byteOffset).getUint32(12,true)
    const gltf=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+len)))
    function read(id){
      const a=gltf.accessors[id],v=gltf.bufferViews[a.bufferView]
      const Type=a.componentType===5126?Float32Array:a.componentType===5123?Uint16Array:Uint32Array
      return new Type(bytes.buffer,bytes.byteOffset+28+len+(v.byteOffset||0)+(a.byteOffset||0),a.count*(a.type==='VEC3'?3:1))
    }
    const verts=[],indices=[]
    for(const part of gltf.meshes){
      const key=part.name.split(' ')[0],rest=sim.bind.get(key)
      if(!rest) throw Error('Missing creature joint '+key)
      for(const p of part.primitives){
        const pos=read(p.attributes.POSITION),norm=read(p.attributes.NORMAL),base=verts.length/11
        const mat=gltf.materials[p.material].pbrMetallicRoughness
        const [r,g,b]=mat.baseColorFactor
        for(let i=0;i<pos.length;i+=3)
          verts.push(...local(pos,i,rest,true),...local(norm,i,rest,false),r,g,b,mat.metallicFactor,ids.get(key))
        for(const index of read(p.indices)) indices.push(index+base)
      }
    }
    return mesh(Float32Array.from(verts),Uint32Array.from(indices),[3,3,3,2])
  }
  const body=armor()
  let ground,terrain
  function makeGround(){
    // Fine sampling around the playable area, fading to a distant skirt.
    const res=terrain?8:1,half=17*res,n=2*half+3
    const v=new Float32Array(n*n*6),idx=new Uint32Array((n-1)*(n-1)*6)
    function axis(i){return i===0?-100:i===n-1?100:(i-half-1)/res}
    for(let j=0;j<n;j++) for(let i=0;i<n;i++){
      const k=i+n*j,x=axis(i),z=axis(j)
      v.set([x,terrain && Math.max(Math.abs(x),Math.abs(z))<18?sim.ground(x,z):0,z,0,1,0],6*k)
      if(i<n-1 && j<n-1) idx.set([k,k+n,k+1,k+n,k+n+1,k+1],6*(i+(n-1)*j))
    }
    for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){
      const k=6*(i+j*n)
      v[k+3]=(v[k-5]-v[k+7])*res*.5
      v[k+5]=(v[k+1-6*n]-v[k+1+6*n])*res*.5
    }
    return mesh(v,idx,[3,3])
  }
  gl.enable(gl.DEPTH_TEST)
  gl.clearColor(.10,.155,.194,1)
  return function draw(center,yaw,pitch,span){
    const width=canvas.width,height=canvas.height
    const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch)
    const right=[cy,0,-sy],up=[-sy*sp,cp,-cy*sp],eye=[sy*cp,sp,cy*cp]
    const poses=sim.pose()
    let extent=4
    keys.forEach((key,id)=>{
      const {t,q,s}=poses.get(key),k=12*id
      transforms.set(t,k);transforms.set(q,k+4);transforms.set(s,k+8)
      extent=Math.max(extent,Math.abs(t[0]-center[0]),Math.abs(t[2]-center[2]))
    })
    extent=2*Math.ceil(extent+3.5)
    if(terrain!==sim.a[0]){
      terrain=sim.a[0]
      ground?.dispose();ground=makeGround()
    }
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,palette)
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,3,keys.length,gl.RGBA,gl.FLOAT,transforms)
    function setup({p,u},isDepth){
      gl.useProgram(p)
      gl.uniform1i(u.palette,0);gl.uniform1i(u.shadowPass,isDepth)
      gl.uniform1i(u.floorPass,false)
      gl.uniform3fv(u.sun,sun);gl.uniform3fv(u.center,center);gl.uniform1f(u.extent,extent)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
    gl.viewport(0,0,shadowSize,shadowSize)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    setup(depth,true);body.draw()
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.viewport(0,0,width,height)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    setup(scene,false)
    const u=scene.u
    gl.uniform3fv(u.right,right);gl.uniform3fv(u.up,up);gl.uniform3fv(u.eye,eye)
    gl.uniform2f(u.scale,2*height/(width*span),2/span)
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,shadowMap);gl.uniform1i(u.depthMap,1)
    body.draw()
    gl.uniform1i(u.floorPass,true);ground.draw()
    return ([x,y,z])=>{
      x-=center[0];y-=center[1];z-=center[2]
      return [width/2+(cy*x-sy*z)*height/span,height/2-(cp*y-sp*(sy*x+cy*z))*height/span]
    }
  }
}
