// A frontal drawing with movable dark features, plus two negative controls.
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {png} from './benchmark.mjs';
const label=process.argv[2];
if(!/^[a-z][a-z0-9_-]{0,50}$/i.test(label??''))throw Error('Choose a fresh label');
const dir='generated/'+label;
mkdirSync('generated',{recursive:true});mkdirSync(dir);
const exe=process.platform==='win32'?'bin/bloodmodel.exe':'bin/bloodmodel';
function build(image,out,enabled){
  execFileSync(exe,[image,'figure',out,'fit','-','-','-','on','-','-','--complete']);
  const head=JSON.parse(readFileSync(out+'.design.json')).parts.find(p=>p.name==='Head');
  assert.equal(head.kind,enabled?'rings':'section',out);
  if(enabled){
    assert(head.rows.length>50);
    assert(head.rows.every(r=>r.length===360&&r.every(Number.isFinite)));
  }
  console.log('PASS',out,head.kind,head.rows.length);
  return head;
}
const peaks=[];
for(const [name,eyes,mouth] of [['low',130,170],['high',110,150],['blank',0,0],['no-mouth',110,0]]){
  const data=Buffer.alloc(400*800*4);
  function rect(x,y,w,h,c){
    for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)data.writeUInt32BE(c,4*(400*j+i));
  }
  rect(166,160,68,105,0xad7557ff);
  rect(96,235,208,222,0x295471ff);
  for(const x of [135,217])rect(x,450,48,326,0x212c55ff);
  for(let y=20;y<=211;y++){
    const r=Math.round(86*Math.sqrt(1-((y-116)/96)**2));
    rect(200-r,y,2*r,1,0xdca277ff);
  }
  if(eyes)for(const x of [163,223])rect(x,eyes-5,14,10,0x1d2836ff);
  if(mouth)rect(182,mouth-2,36,5,0x6c142aff);
  const out=dir+'/'+name;
  writeFileSync(out+'.png',png(400,800,data));
  const head=build(out+'.png',out+'-model',!!mouth);
  if(!mouth)continue;
  // The nose's excess over the smoothed elliptical skull can be measured
  // using the depth of the rear ring and the X-axis vertex's Z coordinate.
  let peak=0,position;
  for(const row of head.rows){
    const t=(row[1]-head.rows[0][1])/(head.rows.at(-1)[1]-head.rows[0][1]);
    const expected=row[2]+(row[2]-row[272])*(.90+.12*t)/(1.10-.23*t);
    const excess=row[92]-expected;
    if(excess>peak){peak=excess;position=row[1]}
  }
  assert(peak>5&&position>eyes&&position<mouth,'Expected a raised nose between eyes and lips');
  peaks.push(position);
}
assert(peaks[0]-peaks[1]>12,'Nose should track the image markings');
build('references/lumi.png',dir+'/lumi',true);
