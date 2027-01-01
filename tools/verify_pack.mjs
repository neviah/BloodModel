// Isolated drawing fixtures for hidden accessories. No Blender required.
import {strict as assert} from 'node:assert';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {png} from './benchmark.mjs';
import {parseModel} from '../live/core.mjs';
const label=process.argv[2];
if(!/^[a-z][a-z0-9_-]{0,50}$/i.test(label??''))throw Error('Choose a fresh label');
const folder='generated/'+label;
mkdirSync('generated',{recursive:true});mkdirSync(folder);
const exe=process.platform==='win32'?'bin/bloodmodel.exe':'bin/bloodmodel';
function draw(name,side,load){
  const rgba=Buffer.alloc(400*800*4);
  function rect(x,y,w,h,c){
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)rgba.writeUInt32BE(c,(400*j+i)*4);
  }
  rect(146,20,108,122,0xc28d66ff);
  rect(178,124,44,64,0xc28d66ff);
  if(side){
    rect(146,164,108,243,0x225583ff);
    rect(167,392,66,388,0x192030ff);
    if(load)rect(232,205,101,172,0x864232ff);
  } else {
    rect(92,164,216,243,0x225583ff);
    for(const x of [143,216])rect(x,392,41,388,0x192030ff);
    if(load)rect(97,205,144,172,0x864232ff);
  }
  const file=folder+'/'+name+'.png';
  writeFileSync(file,png(400,800,rgba));
  return file;
}
const front=draw('front',false,false),side=draw('side',true,true),back=draw('rear',false,true),plain=draw('plain',true,false);
for(const [name,s,b,center] of [['offset',side,back,231],['estimated',side,'-',200],['control',plain,front,null],['mismatch',side,front,null],['hidden','-','-',null]]){
  const stem=folder+'/'+name;
  execFileSync(exe,[front,'figure',stem,'measure','-',s,b,'off','-','-','--complete','--rig','auto']);
  const {parts}=JSON.parse(readFileSync(stem+'.design.json'));
  const pack=parts.find(p=>p.name==='Backpack');
  assert.equal(Boolean(pack),center!==null);
  if(pack){
    assert.equal(pack.kind,'rings');
    assert.deepEqual(pack.paint,[134,66,50]);
    const row=pack.rows[0],xs=row.filter((_,j)=>j%3===0),zs=row.filter((_,j)=>j%3===2);
    assert(Math.abs((Math.max(...xs)+Math.min(...xs))/2-center)<1);
    assert(Math.abs(Math.min(...zs)+133)<1);
    assert(Math.abs(row[1]-205)<1 && Math.abs(pack.rows.at(-1)[1]-377)<1);
    assert(parseModel(readFileSync(stem+'.glb')).bones.length>0);
    const {bindings}=JSON.parse(readFileSync(stem+'.rig.json'));
    assert(bindings.some(b=>b.parts.includes('=Backpack')&&b.joints.includes('Chest')));
  }
  console.log('PASS',name);
}
