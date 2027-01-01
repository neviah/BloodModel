// Format existing front, left-facing side and back references for a
// four-view reconstruction trial. No inferred pixels except the mirrored side.
import {png} from './benchmark.mjs';
import {readFileSync as read, writeFileSync as write,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const [label,...files]=process.argv.slice(2);
if(files.length!==3||!/^[a-z][a-z0-9_-]*$/i.test(label??''))throw Error('Usage: node tools/turntable.mjs NEW_LABEL FRONT SIDE BACK');
const exe=process.platform==='win32'?'bin/bloodmodel.exe':'bin/bloodmodel';
const dir='generated/'+label;
mkdirSync('generated',{recursive:true});mkdirSync(dir);
const half=768,n=2*half,rgba=Buffer.alloc(n*n*4);
const views=['front','side','back'];
const decoded=files.map((file,index)=>{
  const stem=dir+'/'+views[index];
  execFileSync(exe,[file,'auto',stem,'study']);
  function pixels(src){
    execFileSync(exe,[src,'auto',stem+'.rgba','pixels']);
    return read(stem+'.rgba');
  }
  const img=pixels(file),mask=pixels(stem+'.mask.png');
  const w=img.readUInt32LE(),h=img.readUInt32LE(4),mw=mask.readUInt32LE(),mh=mask.readUInt32LE(4);
  const {step}=JSON.parse(read(stem+'.study.json'));
  const transparent=Buffer.from(img.subarray(8));
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const j=4*(y*w+x);
    const k=Math.min(mh-1,Math.floor(y/step))*mw+Math.min(mw-1,Math.floor(x/step));
    transparent[j+3]=k<mh*mw&&mask[8+k*4]>127?255:0;
  }
  write(stem+'.png',png(w,h,transparent));
  return {w,h,transparent,sha256:createHash('sha256').update(read(file)).digest('hex')};
});
for(let i=0;i<4;i++){
  const {w,h,transparent}=decoded[i===3?1:i],s=Math.max(w,h)/half;
  for(let y=0;y<half;y++)for(let x=0;x<half;x++){
    const u=Math.floor(w/2+(x+.5-half/2)*s*(i===3?-1:1)),v=Math.floor(h/2+(y+.5-half/2)*s);
    const j=4*(v*w+u),k=4*((y+(i>>1)*half)*n+(i%2)*half+x);
    if(u>=0&&u<w&&v>=0&&v<h&&transparent[j+3])transparent.copy(rgba,k,j,j+4);
    else rgba.writeUInt32BE(0x1a39cdff,k);
  }
}
write(dir+'/body.png',png(n,n,rgba));
write(dir+'/inputs.json',JSON.stringify(decoded.map(({w,h,sha256})=>({w,h,sha256})),null,2));
