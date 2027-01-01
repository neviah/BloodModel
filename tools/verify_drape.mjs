// A pinned cloth point must still block the interior of an approaching
// mobile triangle. None of the triangle's edges pass near the pin.
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {createLive} from '../live/core.mjs';
import {denseCloth} from '../live/fabric.mjs';

function pinSweep(bytes){
  const e=new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
  e.__wasm_call_ctors?.();
  assert.equal(e.bm_fabric_tree(),1);
  const len=48+3+13824,ptr=e.blood_alloc(4*len,16);
  const a=new Float32Array(e.memory.buffer,ptr,len);
  const point=(i,x,y,z,mobile)=>{
    a.set([mobile,x,y,z,x,y,z,x,y+.025*mobile,z,.001,0],12*i);
  };
  point(0,0,0,0,0);
  point(1,-.08,.01,-.04,1);
  point(2,.08,.01,-.04,1);
  point(3,0,.01,.08,1);
  a.set([1,2,3],48);
  assert.equal(e.bm_fabric(ptr,len,4,0,1,0,1,0,0,2),1);
  assert.deepEqual([...a.slice(4,7)],[0,0,0]);
  return 1000*(a[17]+a[29]+a[41])/3;
}

const bytes=read('live/bloodlive.wasm');
const clearance=pinSweep(bytes);
assert(clearance>1.54 && clearance<1.56,'Pinned point crossed face, signed clearance in mm '+clearance);
console.log('PASS pinned contact, signed clearance in mm',clearance);

// Count free vertices inside a body capsule by over 0.1 mm, including the
// cloth thickness. This metric excludes leg-to-leg and cloth self-contact.
function penetration({mesh,caps}){
  const {data:a,n}=mesh;
  let count=0,peak=0;
  for(let i=0;i<12*n;i+=12){
    if(!a[i])continue;
    let worst=0;
    for(let b=12*n;b<12*(n+2*caps);b+=24){
      const x=a[i+4]-a[b+4],y=a[i+5]-a[b+5],z=a[i+6]-a[b+6];
      const dx=a[b+16]-a[b+4],dy=a[b+17]-a[b+5],dz=a[b+18]-a[b+6];
      const t=Math.max(0,Math.min(1,(x*dx+y*dy+z*dz)/(dx*dx+dy*dy+dz*dz+1e-12)));
      const gap=a[i+10]+a[b+10];
      worst=Math.max(worst,gap-Math.hypot(x-t*dx,y-t*dy,z-t*dz));
    }
    peak=Math.max(peak,worst*1000);
    if(worst>.0001)count++;
  }
  return {count,peak};
}

// The optional comparison takes a v0.7.0 WASM. Use the same full set of
// links, face indices, pose, integrated time and wind. Alternate timing order.
if(process.argv[2]){
  const prior=read(process.argv[2]),ridge=read('examples/ridge.glb');
  console.log('Baseline pinned contact, signed clearance in mm',pinSweep(prior));
  const cases=[prior,bytes].map(b=>{
    const model=createLive(ridge,b);
    const mesh=denseCloth(model,b);
    return {mesh,times:[],caps:model.capsules.length+model.meta.balls.length,contacts:0,peak:0};
  });
  const [a,b]=cases.map(c=>c.mesh);
  assert.deepEqual(a.links,b.links);
  assert.deepEqual(a.faces,b.faces);
  assert.equal(a.n,b.n);
  console.log('Vertices',a.n,'faces',a.faces.length/3,'structural links',a.links.filter((v,k)=>k%4===3&&v>=.5).length);
  for(let i=0;i<35;i++)for(let j=0;j<2;j++){
    const trial=cases[(i+j)%2],{mesh,times}=trial;
    const t=performance.now();
    mesh.step(i/60,9);
    const dt=performance.now()-t;
    if(i>=5){
      times.push(dt);
      const {count,peak}=penetration(trial);
      trial.contacts+=count;
      trial.peak=Math.max(trial.peak,peak);
    }
    assert(mesh.data.subarray(0,mesh.n*12).every(Number.isFinite));
  }
  const med=cases.map(({times})=>{
    times.sort((a,b)=>a-b);
    return (times[14]+times[15])/2;
  });
  console.log('Median ms per step, baseline and current',med,'speed ratio',med[0]/med[1]);
  console.log('Penetrating vertex samples and peak mm, baseline and current',
    cases.map(({contacts,peak})=>[contacts,peak]));
}
