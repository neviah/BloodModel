import {model} from './model.mjs'
import {execFileSync as run} from 'node:child_process'
import {existsSync} from 'node:fs'
export function npc(id,metres=1.65,{width=440,height=560,origin=width/2,top=24}={}){
 const name=typeof id==='string'?id:'npc'+String(id).padStart(2,'0'),f='generated/'+name,p='references/'+name+'.png',file='designs/'+name+'.json'
 if(!/^[a-z0-9_-]+$/i.test(name))throw Error('Invalid model name')
 const m=model({width,height,metres,origin:220})
 let prefix=''
 const group=role=>{prefix=role?role+' ':''}
 const push=m.parts.push.bind(m.parts)
 m.parts.push=part=>push({...part,name:prefix+part.name})
 const color=c=>parseInt(c,16), pair=fn=>[-1,1].forEach(fn)
 const O=(n,c,x,y,z,w,h,d=w)=>m.oval(n,color(c),x,y+24,z,w,h,d)
 const B=(n,c,x,y,z,w,h,d,r=0,t=0)=>m.block(n,color(c),x,y+24,z,w,h,d,r,t)
 const C=(n,c,rows,k='contour')=>m.add(n,k,color(c),rows.map(([y,w,d=w,x=0,z=0])=>[x+220,y+24,z,w,d]))
 const M=(n,c,...r)=>C(n,c,r,'machined')
 const T=(n,c,...r)=>C(n,c,r)
 const L=(n,c,...r)=>m.sweep(n,color(c),r.map(([x,y,z,d])=>[x,y+24,z,d]))
 const A=(n,c,x,y,z,w,h,d,r=0,a=0,b=6.283,N=32)=>L(n,c,...m.sequence(N+1,i=>{let t=a+(b-a)*i/N,u=w*Math.cos(t),v=h*Math.sin(t);return [x+u*Math.cos(r)-v*Math.sin(r),y+u*Math.sin(r)+v*Math.cos(r),z,d]}))
 const S=(n,c,x,y,z,r,k=5)=>{for(let j=0;j<k;j++){let t=j*6.283/k;L(n,c,[x,y,z,.39*r],[x+Math.sin(t)*r,y-Math.cos(t)*r,z,.04*r])}}
 const shoe=(s,x,y,w,c,sole='33222a',d=48)=>{T('boot',c,[y-44,w*.68,d*.58,s*x],[y-29,w*.8,d*.72,s*x,6],[y-19,w*.99,d*.97,s*(x+w*.2),12],[y-6,w,d,s*(x+w*.2),12]);T('sole',sole,[y-9,w,d,s*(x+w*.2),12],[y-4,w*1.03,d*1.02,s*(x+w*.2),12],[y,w*.93,.94*d,s*(x+w*.2),12])}
 const dome=(n,c,tilt,...rows)=>m.form(n,color(c),rows.map(([y,w,d=w,x=0,z=0])=>[x,y+24,z,w,d]),3,56,([x,y,z])=>[x,y-z*tilt,z])
 // Conform a round marking to a tilted surface of revolution.
 function spot(n,c,a,y,tilt,w,depth){
   const rows=m.sequence(11,i=>{
     const v=(i-5)/5,h=y+v*w,b=depth(h)
     return m.sequence(16,j=>{
       const phi=j*Math.PI/8,k=Math.sqrt(Math.max(.001,1-v*v)),u=a+Math.cos(phi)*k*w/b
       const r=b-.8+Math.sin(phi)*k*3,z=r*Math.cos(u)
       return [r*Math.sin(u),h+24-z*tilt,z]
     })
   })
   m.rings(n,color(c),rows)
 }
 function wrap(n,c,thick,...rows){
   m.panel(n,color(c),thick,rows.map(([y,x,w,z,bow,tip=0,exponent=2])=>m.sequence(17,i=>{
     const t=i/8-1
     return [x+t*w,y+24-tip*Math.abs(t)**exponent,z-bow*t*t]
   })))
 }
 function lens(n,c,x,y,z,w,h,d,angle=0,surface=null){
   const a=angle*Math.PI/180,u=Math.cos(a),v=Math.sin(a)
   m.rings(n,color(c),m.sequence(17,i=>{
     const l=(i-8)*.194
     return m.sequence(32,j=>{
       const dx=Math.cos(l)*Math.cos(j*Math.PI/16)*w,dy=Math.sin(l)*h
       const X=x+dx*u-dy*v,Y=y+dx*v+dy*u
       return [X,Y+24,z+(surface?surface(X,Y):0)+d*Math.cos(l)*Math.sin(j*Math.PI/16)]
     })
   }))
 }
 function zig(n,c,count,height,...rows){
   m.form(n,color(c),rows.map(([y,w,d,x,z])=>[x,y+24,z,w,d]),2,4*count,
     ([x,y,z],u,v,t)=>[x,y+height*t**5*(1+Math.cos(count*Math.atan2(v,u)))/2,z])
 }
 function mantle(n,c,thickness,cut,...r){
   m.panel(n,color(c),thickness,r.map(([y,w,d,dy=0])=>m.sequence(41,i=>{
     const a=cut+i*(Math.PI-cut)/20
     return [w*Math.sin(a),y+24+dy*Math.cos(a),d*Math.cos(a)]
   })))
 }
 function band(n,c,x,y,z,rx,rz,height,tilt=0){
   m.rings(n,color(c),[-1,-.82,.82,1].map(v=>m.sequence(40,i=>{
     const a=i*Math.PI/20,k=Math.abs(v)===1?.96:1
     return [x+k*rx*Math.cos(a),y+24+height*v/2+tilt*Math.cos(a),z+k*rz*Math.sin(a)]
   })))
 }
 function stone(n,c,x,y,z,w,h,d,angle=0){
   const r=angle*Math.PI/180
   const corners=[[1,.51],[.56,1],[-.61,1],[-1,.53],[-1,-.45],[-.58,-1],[.65,-1],[1,-.53]]
   const bevel=corners.flatMap(([x,z],i)=>[-1,1].map(j=>{
     const [u,v]=corners[(i+j+8)%8]
     return [.945*x+.055*u,.945*z+.055*v]
   }))
   m.rings(n,color(c),[[-1,.65],[-.8,.86],[-.74,.88],[.04,1],[.84,.97],[.89,.96],[1,.78]].map(([v,k])=>
     bevel.map(([u,b])=>{
       const dx=u*w*k,dy=v*h
       return [x+dx*Math.cos(r)-dy*Math.sin(r),y+24+dx*Math.sin(r)+dy*Math.cos(r),z+b*d*k]
     })))
 }
 function marking(n,c,surface,rows,depth=2){
   m.panel(n,color(c),depth,rows.map(([y,x,w,tip])=>m.sequence(25,i=>{
     const t=i/12-1,X=x+w*t,Y=y-tip*t*t
     return [X,Y+24,surface(X,Y)+.8]
   })))
 }
  function drape(n,c,y,w,d,fall,height,start=.02){
  m.rings(n,color(c),[-1,-.75,.75,1].map(v=>m.sequence(56,i=>{
    let a=i*Math.PI/28,k=(Math.abs(v)==1?.95:1)
    return [w*Math.sin(a)*k,24+y+v*height/2+fall*Math.cos(a),d*Math.cos(a)*k]
  })))
 }
 const finish=()=>{
  const offset=origin-220+(typeof id==='number'?[0,0,-2,20,6,0,-5,-1,7,1,-4][id]||0:0)
  for(const part of m.parts)for(const row of part.rows){
    if(part.kind==='panel'||part.kind==='rings'){
      for(let i=part.kind==='panel'?1:0;i<row.length;i+=3){row[i]+=offset;row[i+1]+=top-24}
    }else {row[0]+=offset;row[1]+=top-24}
  }
  m.save(file)
  const build=(stem,...opt)=>run('./bin/bloodmodel.exe',[p,file,stem,'measure','-',...opt,'--review'],{stdio:'inherit'})
  if(!existsSync(f+'-sculpt.glb'))build(f+'-sculpt','--sculpt')
  build(f)
  if(existsSync('tools/cast_proof.mjs'))run(process.execPath,['tools/cast_proof.mjs',f+'.glb'],{stdio:'inherit'})
 }
 return {O,B,T,M,L,S,A,shoe,pair,finish,dome,spot,wrap,lens,zig,mantle,band,stone,marking,group,drape}
}

