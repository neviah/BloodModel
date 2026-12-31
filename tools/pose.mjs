// MoveNet Thunder. Network access is confined to the explicit --install step.
import {guides} from './outline.mjs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {mkdirSync,existsSync,readFileSync,writeFileSync,renameSync,unlinkSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,join} from 'node:path';
import {createRequire} from 'node:module';
import {deflateSync,crc32} from 'node:zlib';
const root=fileURLToPath(new URL('../', import.meta.url));
const folder=join(root,'.tools','pose'), work=join(root,'.build');
const files=[
  ['tf.cjs','300dfae273d20b4046f46a06d735688f03675a807561e9bcb5f664eb2f3d2831'],
  ['model.json','957721af760b24a1abc93ce5d42caf0cb7795723ab873d3791f5f42f5cb8c7ca'],
  ['group1-shard1of3.bin','58dd47fd600a4849c342ce14e2ec32102744ca3d5f7fd9e6888d284f7f922cba'],
  ['group1-shard2of3.bin','08da980bc00886854f29b49b9c14528cd41626c0498c67b450de394713f1d0bc'],
  ['group1-shard3of3.bin','c1c6b712e33456aa95aa556b6425528d04fe8730ce9b92de38ec58e947fede34']
];
function matches(path,hash) {
  return existsSync(path)&&createHash('sha256').update(readFileSync(path)).digest('hex')===hash;
}
function run(program,args) {
  const p=spawnSync(program,args,{stdio:'inherit',windowsHide:true});
  if(p.error || p.status!==0) throw p.error||Error('Error running '+program);
}
const args=process.argv.slice(2);
const install=args[0]==='--install';
if(!install && args.length!==2) throw Error('Usage: node tools/pose.mjs --install OR node tools/pose.mjs IMAGE NAME');
mkdirSync(folder,{recursive:true});
mkdirSync(work,{recursive:true});
for(const [name,hash] of files){
  const path=join(folder,name);
  if(matches(path,hash)) continue;
  if(!install) throw Error('Missing or changed pose dependency '+name+'. Run node tools/pose.mjs --install');
  const url=name==='tf.cjs'?'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js':
    'https://tfhub.dev/google/tfjs-model/movenet/singlepose/thunder/4/'+name+'?tfjs-format=file';
  run('curl',['-q','--proto','=https','--proto-redir','=https','-fsSL','--retry','2','--max-time','180','-o',path+'.part',url]);
  if(!matches(path+'.part',hash)) throw Error('Checksum mismatch for '+name);
  renameSync(path+'.part',path);
}
if(install) {
  console.log('Verified offline MoveNet Thunder files in '+folder);
  process.exit(0);
}
const [path,name]=args;
if(!/^[a-zA-Z0-9_-]+$/.test(name)) throw Error('Use letters, numbers, hyphens or underscores for the output name');
const stem=join(root,'generated',name);
mkdirSync(join(root,'generated'),{recursive:true});
if([stem+'.pose.png',stem+'.pose.json'].some(p=>p.toLowerCase()===resolve(path).toLowerCase())) throw Error('Choose a new output name');
const raw=join(work,'pose-'+process.pid+'.rgba');
let buf;
try{
  run(join(root,'bin',process.platform==='win32'?'bloodmodel.exe':'bloodmodel'),[resolve(path),'auto',raw,'pixels']);
  buf=readFileSync(raw);
}finally{if(existsSync(raw)) unlinkSync(raw)}
const width=buf.readUInt32LE(0),height=buf.readUInt32LE(4);
if(buf.length!==width*height*4+8) throw Error('Unexpected pixel data');
const tf=createRequire(import.meta.url)(join(folder,'tf.cjs'));
await tf.setBackend('cpu');
const spec=JSON.parse(readFileSync(join(folder,'model.json')));
const bytes=Buffer.concat(files.slice(2).map(([file])=>readFileSync(join(folder,file))));
const model=await tf.loadGraphModel(tf.io.fromMemory({
  modelTopology:spec.modelTopology,weightSpecs:spec.weightsManifest[0].weights,
  weightData:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),signature:spec.signature
}));
const size=256, scale=size/Math.max(width,height), dx=(size-width*scale)/2,dy=(size-height*scale)/2;
const input=new Int32Array(size*size*3);
const pixels=buf.subarray(8);
for(let i=0;i<pixels.length;i+=4){
  const a=pixels[i+3]/255;
  for(let c=0;c<3;c++)pixels[i+c]=Math.round(pixels[i+c]*a+238*(1-a));
}
for(let v=0;v<size;v++) for(let u=0;u<size;u++){
  const x=Math.floor((u+.5-dx)/scale),y=Math.floor((v+.5-dy)/scale);
  if(x>=0&&x<width&&y>=0&&y<height) for(let c=0;c<3;c++)
    input[(size*v+u)*3+c]=pixels[(y*width+x)*4+c];
}
const prediction=model.predict(tf.tensor4d(input,[1,size,size,3],'int32'));
const output=prediction.dataSync();
if(output.length!==51||!output.every(Number.isFinite))throw Error('Invalid pose result');
const labels=['nose',...['eye','ear','shoulder','elbow','wrist','hip','knee','ankle'].flatMap(j=>['left_'+j,'right_'+j])];
const points=labels.map((key,i)=>{
  const x=Math.round((output[i*3+1]*size-dx)/scale),y=Math.round((output[i*3]*size-dy)/scale);
  const score=+output[i*3+2].toFixed(4);
  return {key,x,y,score,usable:score>=.30&&x>=0&&y>=0&&x<width&&y<height};
});
let estimates=[];
if(points.filter(p=>p.usable).length<9){
  const base=join(work,'outline-'+process.pid);
  const task=spawnSync(join(root,'bin',process.platform==='win32'?'bloodmodel.exe':'bloodmodel'),[resolve(path),'auto',base,'study'],{windowsHide:true});
  if(task.status===0){
    estimates=guides(JSON.parse(readFileSync(base+'.study.json')),pixels);
    for(const ext of ['.study.json','.mask.png'])unlinkSync(base+ext);
  }
}
const display=estimates.length?labels.map(key=>estimates.find(p=>p.key===key)):points;
const r=Math.max(3,Math.round(Math.max(width,height)/150));
function dot(x,y,r,rgb){
  for(let i=-r;i<=r;i++) for(let j=-r;j<=r;j++)
    if(i*i+j*j<=r*r && x+i>=0 && y+j>=0 && x+i<width && y+j<height) pixels.set(rgb,4*((y+j)*width+x+i));
}
for(const [i,j] of [[1,2],[1,3],[2,4],[5,6],[5,7],[7,9],[6,8],[8,10],[5,11],[6,12],[11,12],[11,13],[13,15],[12,14],[14,16]]){
  const a=display[i],b=display[j];
  if(!estimates.length&&(!a.usable||!b.usable))continue;
  const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)));
  for(let t=0;t<=n;t++)dot(Math.round(a.x+(b.x-a.x)*t/n),Math.round(a.y+(b.y-a.y)*t/n),Math.ceil(.35*r),[20,193,165]);
}
for(const p of display){
  dot(p.x,p.y,r+2,[20,29,52]);
  dot(p.x,p.y,r,p.usable?[100,255,214]:[255,134,68]);
}
const u32=x=>{const b=Buffer.alloc(4);b.writeUInt32BE(x);return b};
function chunk(name,data){
  const bytes=Buffer.concat([Buffer.from(name),data]);
  return Buffer.concat([u32(data.length),bytes,u32(crc32(bytes))]);
}
const rgb=Buffer.alloc((3*width+1)*height);
for(let y=0;y<height;y++)for(let x=0;x<width;x++)for(let c=0;c<3;c++)
  rgb[(width*3+1)*y+1+x*3+c]=pixels[(y*width+x)*4+c];
const png=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([u32(width),u32(height),Buffer.from([8,2,0,0,0])])),chunk('IDAT',deflateSync(rgb)),chunk('IEND',Buffer.alloc(0))]);
writeFileSync(stem+'.pose.png',png);
writeFileSync(stem+'.pose.json',JSON.stringify({width,height,detector:'MoveNet Thunder 4',points,estimates},null,2)+'\n');
console.log(stem+'.pose.json',points.filter(p=>p.usable).length+'/17 landmarks above threshold in frame.',estimates.length,'outline estimates. Review the overlay.');
