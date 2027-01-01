// Decode embedded PNG and JPEG maps with Blood. No external URIs or executable content.
import {readFileSync as read,writeFileSync as write,mkdirSync,unlinkSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
export function baseMaps(bytes,dir,exe){
  const length=bytes.readUInt32LE(12),base=28+length;
  const g=JSON.parse(bytes.toString('utf8',20,20+length));
  const maps=new Map();
  let total=0;
  for(const mat of g.materials??[]){
    const t=mat.pbrMetallicRoughness?.baseColorTexture;
    if(!t||maps.has(t.index))continue;
    const img=g.images?.[g.textures?.[t.index]?.source],v=g.bufferViews?.[img?.bufferView];
    if(!v||v.buffer!==0||!['image/png','image/jpeg'].includes(img.mimeType)||t.extensions)throw Error('Expected embedded PNG/JPEG with untransformed UVs');
    const start=base+(v.byteOffset??0);
    if(!Number.isSafeInteger(start)||start<base||!Number.isSafeInteger(v.byteLength)||v.byteLength<=0||start+v.byteLength>bytes.length)throw Error('Invalid image span');
    if(!maps.size)mkdirSync(dir);
    const file=dir+'/source',out=dir+'/decoded';
    write(file,bytes.subarray(start,start+v.byteLength));
    execFileSync(exe,[file,'auto',out,'pixels'],{windowsHide:true,timeout:30000});
    const buf=read(out),w=buf.readUInt32LE(),h=buf.readUInt32LE(4),data=buf.subarray(8);
    unlinkSync(file);unlinkSync(out);
    if(!w||!h||data.length!==4*w*h||(total+=data.length)>512e6)throw Error('Texture budget exceeded');
    maps.set(t.index,{w,h,data});
  }
  return maps;
}
