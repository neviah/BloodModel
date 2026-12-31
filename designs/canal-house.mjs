// A measured facade can drive these same arrays. This independent example
// uses a blank 1000-pixel canvas and invents the unseen elevations.
import {model} from '../tools/model.mjs';
const kit=model({width:1000,height:1000,metres:15,origin:500});
const {box,oval,sweep,steps,side,save}=kit;
const brick=0xa34737, tile=0x69383a, eaves=0xe7c69a, cream=0xffe8c2;
const pine=0x135051, iron=[37,44,51,46,65], dark=0x202734;
const glass=[32,71,85,23,8], gold=[228,159,69,33,72], warm=0xffbf57;
box('Foundation',0x665a58,0,936,0,487,44,534);
box('Brickwork',brick,0,603,0,444,642,484);
box('Stone footing',eaves,0,905,0,452,36,495);
box('Shop',pine,0,804,0,450,206,490);
for(const y of [284,486,690]){
  box('Lintel',tile,0,y,0,459,26,499);
  box('Stringcourse',cream,0,y-9,0,472,10,508);
}
for(const s of side) {
  box('Roof tiles',tile,111*s,195,0,288,20,483,s*39.5);
  for(let i=0;i<9;i++) box('Tile overlap',0x814139,s*(14+i*25.4),112+i*21,0,12,20,486,s*39.5);
  box('Gutter',iron,s*228,283,0,17,18,502);
  box('Drainpipe',iron,s*227,591,-211,10,624,10);
}
box('Ridge',0x572e32,0,99,0,22,25,488);
box('Chimney',brick,99,119,-106,53,173,70);
box('Chimney crown',eaves,99,37,-106,66,21,80);
for(const x of [85,113]) box('Flue',0x4b3232,x,19,-106,20,28,28);
for(const s of side){
  // Stepped gables, five bays diminishing in width.
  for(let i=0;i<5;i++){
    const w=444-i*88, y=262-45*i;
    box('Gable',brick,0,y,s*233,w,51,26);
    box('Coping',cream,0,y-22,s*233,w+13,10,39);
  }
  for(const x of [-203,203])for(let y=320;y<690;y+=50)box('Quoin',eaves,x,y,s*242,38,19,12);
}
function windowAt(x,y,z,yaw,w,h,lit) {
  const a=yaw*Math.PI/180;
  function panel(name,paint,u,v,t,dx,dy,dz){
    box(name,paint,x+u*Math.cos(a)-t*Math.sin(a),y+v,z+u*Math.sin(a)+t*Math.cos(a),dx,dy,dz,0,yaw);
  }
  panel('Recess',dark,0,0,2,w+16,h+16,9);
  panel('Sash',cream,0,0,7,w+6,h+6,9);
  panel('Pane',lit?warm:glass,0,0,12,w-6,h-5,4);
  panel('Mullion',pine,0,0,15,4,h,5);
  panel('Transom',cream,0,-h*.17,15,w+4,7,6);
  panel('Rail',pine,0,h*.165,15,w,4,5);
  panel('Sill',eaves,0,h/2+8,10,w+26,11,31);
  panel('Keystone',cream,0,-h/2-12,6,16,17,16);
}
for(const s of side){
  for(const y of [383,587])for(const x of [-135,0,135])
    windowAt(x,y,242*s,s<0?180:0,80,134,(x===0)===(y===383));
  for(const y of [383,587,795])for(const z of [-88,74])
    windowAt(222*s,y,z,-90*s,72,123,z>0&&y!==587);
  windowAt(0,191,246*s,s<0?180:0,70,82,true);
}
for(const x of [-138,138]){
  windowAt(x,804,245,0,97,131,true);
  windowAt(x,804,-245,180,97,131,false);
}
for(const s of side){
  box('Door surround',cream,0,821,246*s,107,178,17);
  box('Door',dark,0,823,254*s,90,171,10);
  for(const y of [790,855]) box('Door panel',pine,0,y,261*s,72,50,8);
  box('Letter slot',gold,0,833,267*s,36,7,6);
  oval('Knob',gold,32,814,268*s,6,6,6);
  box('Stoop',0x736461,0,933,275*s,151,46,72);
  box('Step',eaves,0,943,317*s,165,24,30);
}
box('Fascia',pine,0,704,255,469,41,25);
for(const y of [686,722]) box('Gold stripe',gold,0,y,270,471,5,9);
for(const x of [-205,-71,71,205]) box('Post',0x23635b,x,815,251,19,181,18);
for(let i=0;i<17;i++) {
  const x=(i-8)*27,color=i%2?cream:0xd76238;
  box('Awning',color,x,735,302,27,8,90);
  box('Valance',color,x,749,344,27,31,8);
  oval('Scallop',color,x,764,344,13.5,9,4);
}
box('Hoist',iron,0,117,290,18,17,144);
sweep('Brace',iron,[[0,150,245,5],[0,121,321,5]]);
box('Pulley',gold,0,132,344,12,20,18);
sweep('Hook',iron,[[0,139,344,3],[0,153,344,3],[7,159,344,3],[12,152,344,2]]);
save(new URL('canal-house.json',import.meta.url));
