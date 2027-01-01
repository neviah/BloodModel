// Host adapter. The Blood modules own the entire simulation state.
export function createSwarm(bytes,count,legs=count*2) {
  if(!Number.isInteger(legs)||legs<1||legs>count*2)throw Error('Invalid leg count')
  const w=new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports
  w.__wasm_call_ctors?.()
  const p=w.blood_alloc(4608*4,16)>>>0
  const a=new Float32Array(w.memory.buffer,p,4608)
  const {sin,cos,hypot}=Math
  const at=i=>[a[i],a[i+1],a[i+2]]
  const mix=(x,y,h)=>x.map((v,i)=>v+(y[i]-v)*h)
  const bind=new Map(), lengths=new Map()
  function transforms(rest=false) {
    const map=rest?bind:new Map()
    function rigid(key,t,y,h=1) {
      map.set(key,{t,q:[0,sin(y/2),0,cos(y/2)],s:[h,h,h]})
    }
    // Align local Z with the bone in the segment's turning frame.
    function link(key,t,end,y,h=1) {
      const [x,v,z]=end.map((u,i)=>u-t[i]), l=hypot(x,v,z)
      if(rest)lengths.set(key,l)
      const b=x*cos(y)-z*sin(y),d=l+x*sin(y)+z*cos(y)
      const m=hypot(v,b,d),c=cos(y/2),s=sin(y/2)
      const q=m>1e-8?[-v*c/m,(b*c+d*s)/m,v*s/m,(d*c-b*s)/m]:[c,0,-s,0]
      map.set(key,{t,q,s:[h,h,h*Math.max(.001,l/lengths.get(key))]})
    }
    for(let i=0;i<count;i++) {
      const k=128+16*i,z=-.64*i,y=rest?0:a[k+3]
      rigid('S'+i,rest?[0,.68,z]:at(k),y)
      for(let j=2*i;j<=2*i+1;j++) {
        const r=640+48*j,x=j%2?1:-1,h=rest?1:Math.max(.0001,a[r])
        const hip=rest?[.40*x,.66,z]:at(r+1),knee=rest?[.93*x,.88,z+.09]:at(r+4)
        const foot=rest?[1.32*x,0,z+.31]:at(r+7),pivot=mix(hip,knee,h)
        link('U'+j,hip,knee,y,h)
        link('D'+j,pivot,foot.map((u,i)=>pivot[i]+u-knee[i]),y,h)
      }
    }
    for(let j=0;j<3;j++) {
      const k=32+24*j,h=rest?1:Math.max(.0001,a[k])
      const base=rest?[0,.68,0]:at(128),tip=rest?[[0,-1,1][j],.83,.95]:at(k+1)
      link('N'+j,base,tip,rest?0:a[131],h)
      rigid('H'+j,mix(base,tip,h),rest?0:a[k+4],h)
    }
    return map
  }
  transforms(true)
  function step(init=false) {
    if(!init)a[1]+=1/120
    const t=a[1],c=cos(a[131]),s=sin(a[131])
    for(let j=0;j<3;j++){
      const x=[0,-1.95,1.95][j]+.42*sin(t*1.8+j),z=2.35+.52*cos(t*1.25+j)
      a.set([x*c+z*s,.65+.55*sin(2.56*t+j),z*c-x*s],16+4*j)
    }
    if(!w.bm_swarm(p,a.length,count,1/120,+init)||!w.bm_gait(p,a.length,count,1/120,+init))
      throw Error('Invalid Blood swarm state')
  }
  function reset(heads=1,terrain=1){
    a.fill(0)
    a.set([terrain,0,1.65,7,5,0,heads,0])
    // Space the active sockets along the whole spine, alternating sides.
    a.fill(1,3776,3776+count*2)
    for(let j=0;j<legs;j++)a[3776+2*Math.floor((j+.5)*count/legs)+j%2]=0
    step(true)
  }
  reset()
  return {a,count,legs,bind,step,reset,pose:()=>transforms(),ground:(x,z)=>w.bm_ground(x,z,a[0]),
    command:(action,index=0)=>{a[8]=action;a[9]=index}}
}
