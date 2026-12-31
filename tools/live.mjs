// Package a trusted local BloodModel rigged GLB as a self-contained viewer.
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {extname} from 'node:path';
const [path,flag,voice]=process.argv.slice(2);
if(!path||extname(path).toLowerCase()!=='.glb') throw Error('Usage: node tools/live.mjs FILE.glb');
const local=file=>new URL('../'+file,import.meta.url);
const read=file=>readFileSync(local(file),'utf8');
const wasm=local('bin/bloodlive.wasm');
const bytes=readFileSync(path);
const g=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
if(g.skins?.[0]?.extras?.bloodModel?.version!==1)
  throw Error('Use a rigged GLB built by this version of BloodModel.');
let audio='';
if(flag){
  if(flag!=='--voice'||!voice||!g.animations?.some(c=>c.name==='Dialogue'))
    throw Error('Use --voice FILE.wav on an export with a Dialogue clip');
  const wav=readFileSync(voice);
  if(wav.length>8000000||wav.toString('ascii',0,4)!=='RIFF'||wav.toString('ascii',8,12)!=='WAVE')
    throw Error('Expected a short local PCM WAV');
  audio=wav.toString('base64');
}
const html=read('live/viewer.html')
  .replace('BLOODMODEL_SPEECH',()=>audio)
  .replace('/* CORE */',()=>read('live/core.mjs'))
  .replace('/* RENDER */',()=>read('live/render.mjs'))
  .replace('BLOODMODEL_WASM',()=>readFileSync(existsSync(wasm)?wasm:local('live/bloodlive.wasm')).toString('base64'))
  .replace('BLOODMODEL_GLB',()=>bytes.toString('base64'));
const target=path.slice(0,-4)+'.live.html';
writeFileSync(target,html);
console.log(target);
