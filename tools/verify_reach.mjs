// T-pose and A-pose outlines, without mesh input.
import {strict as assert} from 'node:assert';
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {execFileSync as run} from 'node:child_process';
import {png} from './benchmark.mjs';
const label=process.argv[2];
if(!/^[a-z][a-z0-9_-]{0,45}$/i.test(label??''))throw Error('Provide a fresh test label');
const dir='generated/'+label,exe=process.platform==='win32'?'bin/bloodmodel.exe':'bin/bloodmodel';
mkdirSync('generated',{recursive:true});mkdirSync(dir);
for(const slope of [0,.59]){
  const rgba=Buffer.alloc(800*800*4);
  function rect(x,y,w,h){
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)rgba.writeUInt32BE(0x329fcaff,4*(800*j+i));
  }
  rect(346,24,108,132);rect(380,148,40,68);rect(332,180,136,254);
  for(const x of [346,416])rect(x,421,38,350);
  for(let i=0;i<266;i++)for(const x of [350-i,450+i])rect(x,181+Math.round(i*slope),1,32);
  const out=dir+(slope?'/angled':'/level');
  write(out+'.png',png(800,800,rgba));
  run(exe,[out+'.png','figure',out+'-rig','fit','-','-','-','off','-','-','--complete','--rig','auto']);
  const parts=JSON.parse(read(out+'-rig.design.json')).parts;
  for(const suffix of ['', ' 2']){
    const arm=parts.find(p=>p.name==='Sleeve'+suffix),hand=parts.find(p=>p.name==='Hand'+suffix);
    assert.equal(arm.kind,'rings');assert.equal(hand.kind,'rings');
    assert.deepEqual(arm.rows.at(-1),hand.rows[0]);
    const tip=hand.rows.at(-1);
    assert(Math.abs((tip[1]+tip[37])/2-(197+265*slope))<7);
    assert(Math.abs(Math.abs(tip[0]-400)-315)<10);
  }
  console.log('PASS both outstretched arms, slope',slope);
}
