// Exercise the actual compiled Blood module and the same player used by WebGL.
import assert from 'node:assert/strict';
import {existsSync,readFileSync as read} from 'node:fs';
import {createLive} from '../live/core.mjs';
const file=process.argv[2]??'generated/lumi-motion.glb';
const wasm=read(existsSync('bin/bloodlive.wasm')?'bin/bloodlive.wasm':'live/bloodlive.wasm');
const glb=read(file);
const build=()=>createLive(glb,wasm);
const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);
const at=(m,i)=>m.bones[i].world.subarray(12,15);
const diff=(a,b,kind)=>Math.max(0,...a.bones.map((bone,i)=>bone.kind===kind?dist(at(a,i),at(b,i)):0));
const A=build(),B=build();
const tick=(m,n,hz=60)=>{for(let i=0;i<n;i++) m.advance(1/hz)};
for(const m of [A,B]){m.options.play=false; m.options.wind=0}
tick(A,120);tick(B,60,30);
assert.deepEqual(A.palette,B.palette,'Fixed steps differ at 30 and 60 Hz');
A.gust(17);
tick(A,12);tick(B,12);
const hair=diff(A,B,1),cloth=diff(A,B,2);
assert.equal(diff(A,B,0),0,'A gust moved a kinematic anchor');
for(const [kind,d] of [[1,hair],[2,cloth]])
  if(A.meta.kinds.includes(kind)) assert(d>.00001,'Dynamic particles ignored the gust');
assert.equal(A.phase,0);
tick(A,240);tick(B,240);
const settled=Math.max(diff(A,B,1),diff(A,B,2));
assert(settled<.001,'Wind impulse failed to settle');
A.options.live=B.options.live=false;
A.gust(-18);
tick(A,12);tick(B,12);
assert.deepEqual(A.palette,B.palette,'Baked motion changed with wind');
A.options.live=true;
A.options.play=true;
A.reset();
let worst=0,steps=0,stretch=0,penetration=0;
for(const [index,clip] of A.clips.entries()){
  A.choose(index);
  A.options.wind=index%2?-6:6;
  for(let i=0;i<Math.ceil((.3+clip.seconds)*60);i++){
    if(i===20) A.gust();
    steps+=A.advance(1/60);
    assert(A.palette.every(Number.isFinite));
    for(const [u,v,len,k] of A.meta.links){
      const e=Math.abs(dist(at(A,u),at(A,v))-len);
      worst=Math.max(worst,e);
      if(k>.95) stretch=Math.max(stretch,e);
    }
    for(const [id,x,y,z,r] of A.meta.balls){
      const m=A.bones[id].world;
      const c=[0,1,2].map(j=>m[j]*x+m[j+4]*y+m[j+8]*z+m[j+12]);
      for(const [k,b] of A.bones.entries()) if(b.kind)
        penetration=Math.max(penetration,r-dist(c,at(A,k)));
    }
  }
}
assert(worst<A.meta.height*.1,'Large link length error');
assert(penetration<1e-5,'Particles entered a collider');
assert(A.advance(20)<=12,'Long frames are unbounded');
function catchlight(x,l){
  const data=A.eye([x,0,Math.sqrt(1-x*x)],[l,.6,Math.sqrt(.64-l*l)],[210,80,30]);
  let center=0,count=0;
  for(let i=0;i<data.length;i+=4){
    if(data[i+2]>241){center+=(i/4)%A.size;count++}
  }
  assert(count>5);
  return center/count;
}
const shift=catchlight(.45,-.4)-catchlight(-.45,-.4);
assert(shift>A.size*.15,'Highlight does not track camera');
assert(catchlight(0,.4)-catchlight(0,-.4)>A.size*.15,'Highlight does not track light');
console.log('PASS',A.clips.length,'clips,',steps,'live steps at 120 Hz');
console.log('Maximum displacement 200 ms into a gust, mm:',(hair*1000).toFixed(2),'hair,',(cloth*1000).toFixed(2),'cloth');
console.log('Residual after 4 seconds, mm:',(1000*settled).toFixed(4));
console.log('Peak structural length error, mm:',(1000*stretch).toFixed(2),'peak sphere penetration, mm:',(1000*penetration).toFixed(3));
console.log('Highlight travel across',A.size,'pixels:',shift.toFixed(2));
