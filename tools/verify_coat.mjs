import {strict as assert} from 'node:assert';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {png} from './benchmark.mjs';

const label=process.argv[2];
if(!/^[a-z][a-z0-9_-]{0,50}$/i.test(label??''))throw Error('Choose a fresh label');
const folder='generated/'+label;
mkdirSync('generated',{recursive:true});
mkdirSync(folder);
const exe=process.platform==='win32'?'bin/bloodmodel.exe':'bin/bloodmodel';
for(const coat of [false,true]){
  const rgba=Buffer.alloc(400*800*4);
  function rect(x,y,w,h,c){
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)rgba.writeUInt32BE(c,(400*j+i)*4);
  }
  rect(146,20,108,122,0xc28d66ff);
  rect(178,124,44,64,0xc28d66ff);
  rect(92,164,216,243,0x225583ff);
  if(coat){
    rect(80,355,240,247,0x9283aaff);
    rect(80,585,39,103,0xd4d4efff);
    rect(281,585,39,103,0xd4d4efff);
    // A few surviving pixels of the pointed hem must not widen the boot.
    rect(115,688,4,8,0xd4d4efff);
    rect(281,688,4,8,0xd4d4efff);
  }
  for(const x of [143,216])rect(x,392,41,388,0x192030ff);
  const stem=folder+(coat?'/coat':'/control');
  writeFileSync(stem+'-input.png',png(400,800,rgba));
  execFileSync(exe,[stem+'-input.png','figure',stem,'--complete','--rig','auto']);
  const {parts}=JSON.parse(readFileSync(stem+'.design.json'));
  assert.equal(parts.filter(p=>p.name.startsWith('Coat ')).length,coat?3:0);
  for(const p of parts.filter(p=>p.name.startsWith('Leg'))){
    assert(p.rows[0][1]<440);
    if(coat)assert(Math.max(...p.rows.map(r=>r[3]))<34);
  }
  assert.equal(parts.filter(p=>p.name.startsWith('Leg')).length,2);
  console.log('PASS',stem,parts.length,'pieces');
}
