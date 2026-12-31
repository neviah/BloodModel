// Local speech-only PCM WAV to an editable articulation track.
// Energy drives opening. The high-frequency ratio approximates lip spread.
// For phoneme-exact timing, edit the generated keyframes against the dialogue.
import {readFileSync,writeFileSync} from 'node:fs';
const [file,path]=process.argv.slice(2);
if(!file||!path?.endsWith('.json')) throw Error('Usage: node tools/voice.mjs speech.wav designs/line.json');
const b=readFileSync(file);
if(b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WAVE') throw Error('Expected WAV');
let pcm,rate,channels;
for(let i=12;i+8<=b.length;){
  const id=b.toString('ascii',i,i+4),size=b.readUInt32LE(i+4);
  if(i+8+size>b.length)throw Error('Incomplete WAV chunk');
  if(id==='fmt '){
    if(size<16||b.readUInt16LE(i+8)!==1||b.readUInt16LE(i+22)!==16)throw Error('Expected 16-bit PCM');
    channels=b.readUInt16LE(i+10);rate=b.readUInt32LE(i+12);
  }
  if(id==='data')pcm=b.subarray(i+8,i+8+size);
  i+=8+size+(size%2);
}
if(!pcm||![1,2].includes(channels)||rate<8000||rate>192000)throw Error('Expected mono/stereo PCM');
const samples=Math.floor(pcm.length/2/channels),seconds=samples/rate;
if(seconds<.4||seconds>10)throw Error('Use a speech excerpt of 0.4 to 10 seconds');
const count=Math.min(126,Math.ceil(seconds*24));
const features=[];
for(let frame=0;frame<count;frame++){
  let energy=0,delta=0,prev=0;
  const first=Math.floor(samples*frame/count),end=Math.floor(samples*(frame+1)/count);
  for(let i=first;i<end;i++){
    let x=0;
    for(let c=0;c<channels;c++)x+=pcm.readInt16LE((i*channels+c)*2)/(32768*channels);
    energy+=x*x;delta+=(x-prev)**2;prev=x;
  }
  features.push([Math.sqrt(energy/(end-first)),Math.sqrt(delta/(energy+1e-8))*rate/16000]);
}
const peak=Math.max(.012,...features.map(x=>x[0]));
const rest=[0,.5,.5,.5,0,.5],keys=[[0,...rest]];
for(let i=0;i<count;i++){
  const [rms,s]=features[i];
  const a=Math.max(0,(rms/peak-.065)/.935)**.61,spread=Math.min(1,s*.95);
  keys.push([(i+.5)/count,a*(1-.34*spread),.5+a*(spread-.33),.5+.22*a,.5+.28*a,a*(1-spread),spread]);
}
keys.push([1,...rest]);
writeFileSync(path,JSON.stringify({name:'Dialogue',style:'speech',seconds,intensity:.6,wind:.45,
  tracks:[{joint:'Jaw',frames:keys}]},null,2)+'\n',{flag:'wx'});
console.log(path,seconds,'seconds',keys.length,'keys');
