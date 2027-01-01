// Package a trusted local BloodModel GLB as a self-contained viewer.
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {extname} from 'node:path';
import {parseModel} from '../live/core.mjs';
const args=process.argv.slice(2);
const levels=args.includes('--levels');
const [path,flag,voice]=args.filter(x=>x!=='--levels');
if(!path||extname(path).toLowerCase()!=='.glb') throw Error('Usage: node tools/live.mjs FILE.glb');
const local=file=>new URL('../'+file,import.meta.url);
const read=file=>readFileSync(local(file),'utf8');
const wasm=local('bin/bloodlive.wasm');
const bytes=readFileSync(path);
const g=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
if(!g.skins?.length)parseModel(bytes);
else if(g.skins[0].extras?.bloodModel?.version!==1)
  throw Error('Use a static or rigged GLB built by this version of BloodModel.');
let audio='';
if(flag){
  if(flag!=='--voice'||!voice||!g.animations?.some(c=>c.name==='Dialogue'))
    throw Error('Use --voice FILE.wav on an export with a Dialogue clip');
  const wav=readFileSync(voice);
  if(wav.length>8000000||wav.toString('ascii',0,4)!=='RIFF'||wav.toString('ascii',8,12)!=='WAVE')
    throw Error('Expected a short local PCM WAV');
  audio=wav.toString('base64');
}
const extra=[];
if(levels){
  function signature(data){
    const {bones,clips}=parseModel(data);
    return JSON.stringify([bones.map(b=>[b.name,b.parent,b.kind,...b.inverse]),clips.map(c=>[c.name,c.seconds])]);
  }
  const base=signature(bytes);
  for(const suffix of ['.game.glb','.distance.glb']){
    const low=readFileSync(path.slice(0,-4)+suffix);
    if(signature(low)!==base)throw Error('Level rig or clip mismatch in '+suffix);
    extra.push(low.toString('base64'));
  }
}
const html=read('live/viewer.html')
  .replace('BLOODMODEL_SPEECH',()=>audio)
  .replace('/* CORE */',()=>read('live/core.mjs'))
  .replace('BLOODMODEL_LEVELS',()=>JSON.stringify(extra))
  .replace('/* LEVELS */',()=>read('live/levels.mjs'))
  .replace('/* FABRIC */',()=>read('live/fabric.mjs'))
  .replace('/* RENDER */',()=>read('live/render.mjs'))
  .replace('BLOODMODEL_WASM',()=>readFileSync(existsSync(wasm)?wasm:local('live/bloodlive.wasm')).toString('base64'))
  .replace('BLOODMODEL_GLB',()=>bytes.toString('base64'));
const target=path.slice(0,-4)+'.live.html';
writeFileSync(target,html);
console.log(target);
