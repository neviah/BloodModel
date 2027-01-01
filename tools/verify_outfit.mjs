// Test real arm boundaries independent of the skirt length.
import {strict as assert} from 'node:assert';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {png} from './benchmark.mjs';
const label=process.argv[2];
if(!/^[a-z][a-z0-9_-]{0,50}$/i.test(label??''))throw Error('Choose a fresh label');
const dir='generated/'+label;
mkdirSync('generated',{recursive:true});mkdirSync(dir);
const exe=process.platform==='win32'?'bin/bloodmodel.exe':'bin/bloodmodel';
for(const hem of [510,630]){
  const buf=Buffer.alloc(600*800*4);
  function rect(x,y,w,h,c){
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)buf.writeUInt32BE(c,4*(600*j+i));
  }
  rect(219,20,162,152,0xeeba8aff);
  rect(272,155,56,86,0xeeba8aff);
  rect(162,210,276,47,0x26767fff);
  rect(208,245,184,175,0x26767fff);
  for(let y=390;y<hem;y++){
    const r=92+Math.round(47*(y-390)/(hem-390));
    rect(300-r,y,r*2,1,0x703364ff);
  }
  for(let y=218;y<460;y++){
    const x=158-Math.round((y-218)*.43);
    for(const a of [x,548-x])rect(a,y,52,1,y>412?0xeeba8aff:0x26767fff);
  }
  for(const x of [220,320])rect(x,hem,60,780-hem,0x364568ff);
  const out=dir+'/hem'+hem;
  writeFileSync(out+'-source.png',png(600,800,buf));
  execFileSync(exe,[out+'-source.png','figure',out,'--complete','--rig','auto']);
  const {parts}=JSON.parse(readFileSync(out+'.design.json'));
  for(const suffix of ['', ' 2']){
    const hand=parts.find(p=>p.name==='Hand'+suffix);
    assert(Math.abs(hand.rows.at(-1)[1]-460)<13,'Hand should stop at observed run');
    assert(!parts.some(p=>p.name==='Side tail'+suffix));
    assert.equal(parts.find(p=>p.name==='Boot'+suffix).kind,'rings');
  }
  const torso=parts.find(p=>p.name==='Torso');
  const robe=parts.find(p=>p.name==='Robe');
  if(hem===510){
    assert(!robe,'Short hem should not trigger hidden leg inference');
    assert(Math.abs(torso.rows.at(-1)[1]-hem)<12);
  } else {
    assert.equal(robe.kind,'panel');
    assert(Math.abs(robe.rows.at(-1)[2]-hem)<12);
    assert(robe.rows[0][2]<torso.rows.at(-1)[1]&&torso.rows.at(-1)[1]<500);
    for(const ring of robe.rows){
      assert.equal(ring.length,148);
      assert(ring[0]>0);
      assert(Math.abs(ring[1]-ring.at(-3))<0.01);
      assert(Math.abs(ring[3]-ring.at(-1))<0.01);
    }
    for(const leg of parts.filter(p=>p.name.startsWith('Leg'))){
      assert(leg.rows[0][1]<450&&leg.rows.at(-1)[1]>hem);
      assert(Math.max(...leg.rows.map(r=>r[3]))<40,'Hem must not inflate concealed thighs');
    }
    const {joints}=JSON.parse(readFileSync(out+'.rig.json'));
    assert.equal(joints.filter(p=>p.name.startsWith('Panel')).length,24);
  }
  console.log('PASS independent hand and hem positions',hem);
}
