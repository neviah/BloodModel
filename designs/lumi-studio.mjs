// Rebuild the single Lumi drawing with interchangeable character helpers.
// Run the study first. Replace all landmarks, costume parts and colors when
// authoring another subject. Depth, stitching and rear features are inferred.
import {readFileSync} from 'node:fs';
import {model} from '../tools/model.mjs';
import {character} from '../tools/character.mjs';
const study=JSON.parse(readFileSync(new URL('../generated/lumi.study.json',import.meta.url)));
const {width,height,bounds}=study;
const kit=model({width,height,metres:1.36*height/(bounds[3]-bounds[1]),origin:300});
const {form,oval,sweep,block,box,loft,lock,side,sin,cos,steps,tau,save}=kit;
const {head,hair,glove}=character(kit);
const ink=0x19213c, teal=0x22b1b5, aqua=0x8aefdf, shade=0x117187;
const ivory=0xfff2d8, orange=0xf06130, yellow=0xffb332, blue=0x324970;
const brass=[254,177,43,39,62];
const surface=head({center:[0,240,16],radii:[148,131,126],eyes:[59,273,35,39],
  mouth:[325,17,8],skin:[302,298],iris:ink,ink,cheek:0xff9585,ear:false});
hair({center:[0,202,-3],radii:[153,134,141],bangs:[230,196,222,201,250,198,206,194,230],
  nape:345,color:teal,light:0x5bd3c9,shade});
function star(x,y,z,r,c) {
  for(let i=0;i<5;i++) {
    const a=i*tau/5;
    sweep('Star point',c,[[x,y,z,.48*r],[x+r*sin(a),y-r*cos(a),z,1]]);
  }
}
function badge(x,y,z,r){
  oval('Medallion',ink,x,y,z,r,r,r*.35);
  block('Diamond',brass,x,y,z+r*.32,r*.47,r*.47,r*.095,45);
}
for(const s of side){
  const at=(name,c,rows)=>form(name,c,rows.map(([x,...v])=>[s*x,...v]),3);
  at('Ear shell',ink,[[168,24,-34,1,1],[130,49,-31,35,13],[111,80,-26,54,20],[109,191,-23,42,34]]);
  at('Ear insert',yellow,[[145,52,-19,1,1],[129,80,-8,15,11],[118,119,-2,24,17]]);
  const ex=59*s;
  oval('Amber iris',orange,ex,288,surface(ex,273)+10,17,12,7);
  oval('Honey light',yellow,ex,292,surface(ex,273)+15,13,7,3);
  sweep('Lash wing',ink,[[ex,237,130,4],[ex+27*s,239,117,6],[ex+45*s,230,102,.6]]);
  lock('Side fringe',teal,aqua,[[s*101,134,36,24,25],[s*131,201,62,38,38],
    [s*128,289,69,26,32],[s*104,351,79,1,1]]);
  lock('Side tail',shade,teal,[[s*116,212,-22,26,26],[s*140,287,-34,33,39],
    [s*141,355,-36,34,33],[s*120,445,-21,1,2]]);
  lock('Side layer',teal,null,[[s*132,232,0,14,12],[s*132,307,8,36,34],[s*114,408,9,1,1]]);
  oval('Headset',ink,s*150,244,12,38,67,59);
  oval('Earpiece',brass,s*173,242,35,14,47,36);
  oval('Driver',ink,s*183,241,41,8,27,23);
  oval('Indicator',aqua,s*190,241,44,4,13,11);
  for(let i=0;i<7;i++) oval('Vent',blue,s*(181.5-0.41*(i-3)**2),214+9*i,-18,3,2.5,5);
}
star(84,188,128,23,brass);
oval('Star mount',brass,84,187,118,11,10,14);
loft('Collar',ink,[[0,331,0,47,45],[0,436,0,51,48]]);
form('Jacket',ivory,[[0,407,0,67,51],[0,437,0,102,61],[0,500,2,81,66],
  [0,548,1,98,75],[0,555,0,96,72]],4,36);
form('Tunic',ink,[[0,541,0,84,63],[0,585,0,104,77],[0,600,0,104,77]],2);
loft('Skirt trim',blue,[[0,570,0,105,78],[0,591,0,108,79]]);
for(const s of side){
  const point=(x,y,z,r)=>[s*x,y,z,r];
  sweep('Sleeve',ivory,[point(75,452,1,40),point(104,469,0,36),point(128,506,8,30),point(139,517,10,30)]);
  sweep('Cuff',orange,[point(126,501,6,37),point(141,529,10,38)]);
  sweep('Welt',ink,[point(131.4,511.1,7.44,38.7),point(133.5,515,8,38.85)]);
  glove('Mitten',ink,s*141,543,11,29,s);
  badge(s*121,475,37,13);
  sweep('Leg',ink,[point(46,573,0,37),point(51,615,2,34),point(57,696,1,29)]);
  form('Boot',blue,[[s*54,646,1,32,37],[s*59,691,6,37,41],[s*63,740,16,46,63]],3);
  loft('Boot band',brass,[[s*55,652,2,35,39],[s*56,667,3,36,41]]);
  sweep('Tongue',ink,[point(56,654,38,7),point(60,701,48,8)]);
  for(let i=0;i<3;i++) {
    block('Lace',0x627797,s*59,673+i*11,48+i*2,15,2,3,s*5);
    for(const d of side) oval('Eyelet',brass,s*59+d*14,673+i*11,44+i*2,3,3,4);
  }
  oval('Toe cap',ivory,s*63,727,43,44,25,42);
  form('Rubber sole',ink,[[s*63,731,18,47,68],[s*63,753,18,47,68],[s*63,757,18,44,65]],1);
  for(let i=0;i<6;i++) box('Tread',ink,s*63,756,-23+i*16,57,4,7);
  sweep('Jacket seam',0xdeb886,[point(63,438,44,1.4),point(59,499,50,1.5),point(71,549,51,1.6)]);
}
form('Zip tape',ink,[[0,418,54,12,12],[0,509,65,15,9],[0,557,71,17,7]],2);
for(let i=0;i<14;i++) block('Tooth',blue,0,441+i*8,67+i*.91,6,1,3);
block('Patch',ink,53,473,50,20,10,5,-10,-27);
oval('Patch light',teal,53,472,56,8,4,4);
oval('Scarf fold',orange,0,402,0,97,35,74);
oval('Scarf roll',yellow,0,382,1,92,33,78);
badge(0,423,73,24);
sweep('Scarf tail',orange,[[36,397,-44,24],[121,416,-66,24],[161,446,-62,20],[224,492,-53,1]]);
sweep('Scarf split',orange,[[103,411,-65,20],[151,455,-62,23],[177,510,-55,2]]);
sweep('Scarf lining',yellow,[[79,394,-41,6],[146,427,-43,9],[213,485,-51,1]]);
star(0,485,-65,21,brass);
save(new URL('lumi-studio.json',import.meta.url));
