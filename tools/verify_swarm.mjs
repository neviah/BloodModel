// Exercise the shipped Blood kernels directly, with no viewer or JS pose solver.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createSwarm} from '../live/arena_sim.mjs';

const module = new WebAssembly.Module(readFileSync(new URL('../bin/bloodlive.wasm', import.meta.url)));
const dt = 1/120, size = 4608;
const segment = i => 128 + 16*i, leg = i => 640 + 48*i, head = i => 32 + 24*i;
function simulate(count, heads, terrain, auto) {
  const e = new WebAssembly.Instance(module).exports;
  e.__wasm_call_ctors();
  const ptr = e.blood_alloc(size*4,16);
  const a = new Float32Array(e.memory.buffer,ptr,size);
  const before = new Float32Array(size);
  a.set([terrain,0,1.45,4,6,+auto,heads,1]);
  assert.equal(e.bm_swarm(ptr,size-1,count,dt,1),0);
  assert.equal(e.bm_swarm(ptr,size,33,dt,1),0);
  assert.equal(e.bm_gait(ptr,size,1,dt,1),0);
  const cut = count/2, lost = 2*cut+1, neck = head(heads-1);
  let drift=0, anchors=0, swings=0, gap=0, dock=0, peak=0;
  const struck = new Set();
  for(let frame=0; frame<=1800; frame++) {
    const t = frame*dt;
    before.set(a);
    a[1] = t;
    a.set([.3*Math.sin(t),.7,2.5,0,-1.3,.4,2+.2*Math.cos(t),0,1.5,.7+.2*Math.sin(2*t),2],16);
    if(frame===120) a.set([2,cut],8);
    if(frame===150) a.set([1,lost],8);
    if(frame===180) a.set([3,heads-1],8);
    if(!auto && frame===840) a.set([4,0],8);
    assert.equal(e.bm_swarm(ptr,size,count,dt,+(frame===0)),1);
    assert.equal(e.bm_gait(ptr,size,count,dt,+(frame===0)),1);
    assert.equal(a[8],0);
    assert(a.every(Number.isFinite),'Non-finite solver state');
    if(frame>=120 && frame<(auto?720:840)) assert.equal(a[10],2);
    if(frame>=150 && frame<(auto?500:840)) {
      assert.equal(a[leg(lost)],0);
      assert.equal(a[leg(lost)+10],0);
      assert(a[segment(cut)+13]<1,'Lost leg did not affect support');
    }
    if(frame>=180 && frame<(auto?630:840)) assert.equal(a[neck],0);
    if(frame>120 && !dock && a[10]===1) dock=t;
    for(let i=0;i<count;i++) {
      const k=segment(i);
      assert(Math.max(Math.abs(a[k]),Math.abs(a[k+2]))<=14);
      if(i>0) {
        const spacing = Math.hypot(a[k]-a[k-16],a[k+2]-a[k-14]);
        if(a[k+4]) gap=Math.max(gap,spacing);
        else assert(Math.abs(spacing-.64)<.0001,'Broken spine spacing');
      }
    }
    for(let i=0;i<2*count;i++) {
      const k=leg(i);
      if(a[k]<.99) continue;
      const ground=e.bm_ground(a[k+7],a[k+9],terrain);
      assert(a[k+8]>=ground-.00001,'Toe below terrain');
      if(!a[k+10]) {if(a[k+8]>ground+.05) swings++; continue}
      assert(Math.abs(a[k+8]-ground)<.00001,'Floating support foot');
      if(before[k+10]) {
        anchors++;
        drift=Math.max(drift,Math.hypot(a[k+7]-before[k+7],a[k+8]-before[k+8],a[k+9]-before[k+9]));
      }
    }
    const assigned=new Set();
    for(let i=0;i<heads;i++) {
      const k=head(i), target=a[k+5];
      if(!frame || a[k]<=.96) {assert.equal(target,-1); continue}
      assert([0,1,2].includes(target) && !assigned.has(target),'Duplicate or missing target');
      assigned.add(target);
      if(a[k+6]===1) {
        struck.add(i);
        const p=16+target*4;
        // Brain targets use the root height before the gait adds suspension.
        const h=.68+e.bm_ground(a[128],a[130],terrain);
        const error=Math.hypot(a[k+1]-a[128]-a[p],a[k+2]-h-a[p+1],a[k+3]-a[130]-a[p+2]);
        peak=Math.max(peak,error);
      }
    }
  }
  assert(drift<1e-5 && anchors>100 && swings>100,'Insufficient stable stance or swing');
  assert(gap>2 && dock>0 && a[10]===1,'Section failed to detach or return');
  assert.equal(a[leg(lost)],1);
  assert.equal(a[neck],1);
  assert(struck.size===heads && peak<1e-5 && a[11]>=heads);
  return {state:a.slice(),count,heads,terrain,auto,anchors,drift,swings,gap,dock,hits:a[11],peak};
}

for(const scenario of [[2,1,0,false],[16,3,1,true],[32,3,1,false]]) {
  const {state,...metrics}=simulate(...scenario);
  assert.deepEqual(simulate(...scenario).state,state,'Replay diverged');
  console.log(JSON.stringify(metrics));
}

const wasm=readFileSync(new URL('../bin/bloodlive.wasm',import.meta.url));
for(let legs=1;legs<=64;legs++){
  const count=Math.max(2,Math.ceil(legs/2));
  const s=createSwarm(wasm,count,legs);
  const active=()=>Array.from({length:2*count},(_,j)=>s.a[640+j*48]);
  const initial=active();
  assert.equal(initial.reduce((x,y)=>x+y),legs);
  s.command(1,initial.indexOf(1));
  s.step();
  s.command(4);
  for(let i=0;i<120;i++)s.step();
  assert.deepEqual(active(),initial);
}
console.log('Fixed anatomy and repair passed for 1 through 64 legs.');
