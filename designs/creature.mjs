// Pip, an original gliding hatchling. No image pixels are sampled.
import {model} from '../tools/model.mjs';
const {add,oval,sweep,eye,form,save} = model({width:1000,height:1000,metres:1.6,origin:500});
const scale = [45,162,172,49,0], edge = [28,94,122,55,0], fin = [245,136,66,54,0];
const gold = [255,201,96,42,8], cream=0xffefd1, ink=0x172a47;
const lobes = [[500,530,-45,128,126,245],[500,522,87,137,143,151],
  [500,503,-188,132,131,142],[500,440,173,102,151,98]];
for (const side of [-1,1]) {
  for (const z of [-186,110]) {
    const x=500+side*85;
    lobes.push([x,588,z,63,98,73],[x,701,z,44,107,49],
      [x,785,z+16,51,39,71]);
  }
}
add('Quadruped','organic',scale,lobes);
sweep('Tail',scale,[[0,511,-250,62],[24,540,-387,53],[77,524,-539,38],
  [98,475,-628,34],[91,411,-691,44],[67,388,-738,22],[45,388,-768,3]]);
oval('Head',scale,0,338,223,182,155,159);
oval('Muzzle',cream,0,416,348,113,57,71);
oval('Bib',cream,0,544,218,96,105,50);
oval('Pendant',edge,0,505,262,34,35,13);
oval('Pendant inset',gold,0,505,272,25,26,11);
oval('Nose',ink,0,391,412,26,14,14);
sweep('Smile',0x733b47,[[-47,426,410,1],[-26,433,414,3.3],[0,428,419,3.4],[26,433,414,3.3],[47,426,410,1]]);
for(const s of [-1,1]){
  eye('Eye',s*82,332,363,45,58,0xeb9d34,ink,-s*26);
  oval('Cheek',0xf79f85,s*122,392,327,25,12,13);
  sweep('Brow',edge,[[s*60,259,351,4],[s*86,249,342,9],[s*111,251,322,3]]);
  sweep('Horn',gold,[[s*87,226,179,43],[s*108,167,144,36],[s*110,117,98,20],[s*99,80,68,3]]);
  sweep('Ear',edge,[[s*134,267,169,40],[s*183,239,140,49],[s*237,199,105,6]]);
  sweep('Ear lining',fin,[[s*161,252,202,8],[s*189,233,179,20],[s*217,216,142,3]]);
  for(let j=0;j<3;j++){
    const x=s*85+(j-1)*26;
    for(const [name,z] of [['Forepaw',110],['Hindpaw',-186]]) {
      oval(name,cream,x,795,z+76-5*Math.abs(j-1),11,13,20);
    }
  }
  // Each wing is a single closed membrane with a curved leading edge.
  form('Wing',fin,[
    [s*464,208,-99,2,3],[s*428,237,-88,18,24],[s*386,287,-89,26,60],
    [s*338,346,-99,31,136],[s*291,382,-102,33,201],
    [s*230,424,-73,32,190],[s*167,454,-23,27,146],[s*103,476,9,23,101],[s*79,489,10,11,50]],3,20);
  sweep('Flight trim',edge,[[s*94,476,103,16],[s*168,450,117,17],[s*232,421,111,16],
    [s*287,382,94,15],[s*338,346,34,13],[s*388,287,-30,11],[s*430,235,-66,9],[s*465,207,-97,2]]);
  sweep('Flight trim',gold,[[s*130,461,119,6],[s*219,427,124,8],[s*287,383,106,8],
    [s*340,345,45,7],[s*398,275,-30,4],[s*439,225,-68,1]]);
  sweep('Flight trim',edge,[[s*144,461,-153,4],[s*230,424,-258,7],[s*290,382,-295,8],
    [s*338,346,-233,7],[s*386,287,-145,6],[s*430,236,-106,3]]);
  for (let k=0;k<4;k++) {
    const z=31-k*57;
    oval('Spots',0x8de0ca,s*(128+5*Math.cos(k)),508-k*13,z,10,15-k*1.4,21-k*2);
  }
}
for(const [y,z,h,r] of [[211,198,48,28],[237,136,46,24],[287,89,34,21]]) {
  sweep('Horn crest',fin,[[0,y,z,r],[0,y-h*.68,z-20,r*.74],[0,y-h,z-51,3]]);
}
save(new URL('creature.json',import.meta.url));
