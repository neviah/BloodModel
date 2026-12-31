// One side-on photograph plus a rotational symmetry assumption. Measure the
// body from -Study, omit the cast shadow below the foot, then infer a hollow
// interior. The collection record gives 121 mm as the real height.
import {readFileSync} from 'node:fs';
import {model} from '../tools/model.mjs';
const study=JSON.parse(readFileSync(new URL('../generated/vase.study.json',import.meta.url)));
const {width,height,strips}=study;
const kit=model({width,height,metres:.121*height/(451-152)});
const body=strips.filter(([y])=>y>=160 && y<=434);
const mid=body.map(r=>(r[1]+r.at(-2))/2).sort((a,b)=>a-b)[Math.floor(body.length/2)];
const widthAt=i=>(body[i].at(-2)-body[i][1])/2;
const profile=[[152,18.1],[153,18.8],[156,18.6]];
for(let i=0;i<body.length;i+=2){
  const r=(widthAt(Math.max(0,i-1))+widthAt(i)*2+widthAt(Math.min(i+1,body.length-1)))/4;
  profile.push([body[i][0],r+.65]);
}
profile.push([436,37],[439,31],[441,26],[444,25],[448,24],[451,22]);
kit.lathe('Porcelain', [17,23,34,19,0], mid,0,profile,3.4);
kit.save(new URL('vase.json',import.meta.url));
