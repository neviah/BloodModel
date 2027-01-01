// Neutral orthographic GLBs plus the two comparable panels of the
// original AnimePilot still. Only the latter needs background estimation.
import {png,renderCandidate} from './benchmark.mjs';
import {execFileSync} from 'node:child_process';
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
const [label,reference,ours,theirs,still]=process.argv.slice(2);
if(!theirs||!/^[a-z][a-z0-9_-]+$/i.test(label??''))throw Error('Use LABEL REFERENCE_DIR BLOODMODEL.glb BLOODLATHE.glb [PILOT.jpg]');
const dir='generated/'+label, exe=process.platform==='win32'?'bin/bloodmodel.exe':'bin/bloodmodel';
mkdirSync(dir);
const hash=file=>createHash('sha256').update(read(file)).digest('hex');
const data={inputs:JSON.parse(read(reference+'/inputs.json')),files:{BloodModel:hash(ours),BloodLathe:hash(theirs)},views:{}};
function pilot(file){
  data.files.AnimePilot=hash(file);
  execFileSync(exe,[file,'auto',dir+'/sheet.rgba','pixels']);
  const b=read(dir+'/sheet.rgba');
  if(b.readUInt32LE(0)!==1924||b.readUInt32LE(4)!==1080)throw Error('Expected the 1924 by 1080 published still');
  return (panel,threshold)=>{
    const w=481,h=1080,mask=new Uint8Array(w*h),queue=new Int32Array(w*h);
    for(let i=0;i<mask.length;i++){
      const j=8+4*(Math.floor(i/w)*1924+panel*w+i%w);
      mask[i]=+(Math.max(Math.abs(b[j]-198),Math.abs(b[j+1]-201),Math.abs(b[j+2]-208))>threshold);
    }
    let largest=[];
    for(let i=0;i<mask.length;i++){
      if(!mask[i])continue;
      let end=1;queue[0]=i;mask[i]=0;
      for(let j=0;j<end;j++){
        const k=queue[j];
        for(const next of [k-1,k+1,k-w,k+w])if(mask[next]&&Math.abs(k%w-next%w)<2){
          queue[end++]=next;mask[next]=0;
        }
      }
      if(end>largest.length)largest=queue.slice(0,end);
    }
    const pixels=Buffer.alloc(w*h*4);
    for(const i of largest)pixels.writeUInt32BE(0x425672ff,4*i);
    return png(w,h,pixels);
  };
}
// Fill interior holes for every image, including the target. This also
// suppresses false holes where coat pixels match a JPEG background.
function outside(src,dest){
  execFileSync(exe,[src,'auto',dir+'/frame.rgba','pixels']);
  const b=read(dir+'/frame.rgba'),w=b.readUInt32LE(),h=b.readUInt32LE(4);
  const seen=new Uint8Array(w*h),q=new Uint32Array(w*h);
  let end=0;
  function visit(k){if(!seen[k]&&b[11+4*k]<128){q[end++]=k;seen[k]=1}}
  for(let i=0;i<w;i++){visit(i);visit(w*(h-1)+i)}
  for(let j=0;j<h;j++){visit(j*w);visit(j*w+w-1)}
  for(let i=0;i<end;i++){
    const k=q[i];
    if(k>=w)visit(k-w);if(k+w<w*h)visit(k+w);
    if(k%w)visit(k-1);if((k+1)%w)visit(k+1);
  }
  const rgba=Buffer.alloc(4*w*h);
  for(let k=0;k<w*h;k++)if(!seen[k])rgba.writeUInt32BE(0x425672ff,4*k);
  write(dest,png(w,h,rgba));
}
const shot=still&&pilot(still);
for(const [panel,view] of ['front','side','back'].entries()){
  const row=data.views[view]={};
  const ref=dir+'/target-'+view+'.png';
  outside(reference+'/'+view+'.png',ref);
  const score=(name,buffer)=>{
    const stem=dir+'/'+name+'-'+view;
    write(stem+'.png',buffer);
    execFileSync(exe,[reference+'/'+view+'.png',stem+'.png',stem,'benchmark']);
    const {iou,boundary_f1}=JSON.parse(read(stem+'.score.json'));
    outside(stem+'.png',stem+'-outer.png');
    execFileSync(exe,[ref,stem+'-outer.png',stem+'-outer','benchmark']);
    const outer=JSON.parse(read(stem+'-outer.score.json'));
    row[name]={iou,boundary_f1,outerIoU:outer.iou};
  };
  for(const [name,model] of [['BloodModel',ours],['BloodLathe',theirs]]){
    const render=renderCandidate(read(model),view);
    score(name,render.image);
    if(!panel)data[name]={triangles:render.stats.triangles,vertices:render.stats.vertices};
  }
  if(panel&&shot)for(const cutoff of [10,15,20])score('AnimePilot'+cutoff,shot(panel,cutoff));
  console.log(view,row);
}
write(dir+'/report.json',JSON.stringify(data,null,2));
const pct=x=>(x*100).toFixed(2)+'%';
const items=['BloodModel','BloodLathe',...(still?['AnimePilot15']:[])];
const pictures=Object.entries(data.views).map(([v,row])=>'<h2>'+v+'</h2><section>'+items.map(name=>row[name]?'<div><strong>'+name.replace('15','')+'</strong> · '+pct(row[name].outerIoU)+'<img src="'+name+'-'+v+'-outer.score.png"></div>':'<div>No straight front panel</div>').join('')+'</section>').join('');
write(dir+'/index.html','<!doctype html><meta charset="utf-8"><title>BloodModel · Same reference</title><style>body{font:17px system-ui;color:#192b40;background:#f5f7fb;margin:4% auto;max-width:1000px}section{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}h2{text-transform:capitalize}img{display:block;width:100%;margin:12px auto;max-height:440px;object-fit:contain;background:#eef2fa}p{line-height:1.5;max-width:780px}</style><h1>Shared reference · silhouette overlap</h1><p>All images use filled outer masks. Dark areas agree. Teal marks missing coverage and orange marks excess. BloodModel and BloodLathe use neutral GLBs.'+(still?' AnimePilot uses its published still with an estimated background mask. The camera, pose and image processing differ.':'')+' These scores measure agreement with supplied views only.</p>'+pictures);
