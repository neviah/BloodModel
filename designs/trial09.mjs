import {npc} from '../tools/npc.mjs'
const {O,B,T,M,L,S,A,shoe,stone,lens,pair,dome,wrap,finish,band,group:G,marking,mantle}=npc('trial09',1.7,{origin:215})
const side=s=>s>0?'L':'R',arm=s=>G('Arm'+side(s)),leg=s=>G('Leg'+side(s)),foot=s=>G('Foot'+side(s)),hand=s=>G('Hand'+side(s))
const g='a2ce23',k='211c19',b='34354a',h='465db1',t='ffea91',p='e8dfc8',w='90aedb'
G('Head')
T('frog',g,[87,42,40],[127,83,67],[153,95,73],[170,96,73],[185,84,65],[194,68,58],[206,35,34])
O('jaw',t,0,181,30,87,29,45)
G('Mouth');L('smile',k, ...Array.from({length:31},(_,i)=>{let x=(i-15)*4.8;return [x,174-6*Math.cos(x*.052),Math.max(30+45*Math.sqrt(Math.max(0,1-(x/87)**2-((174-6*Math.cos(x*.052)-181)/29)**2)),73*Math.sqrt(1-(x/96)**2))+.1,1.6]}))
pair(s=>{
 G('Head');O('naris',k,s*9,151,74,2,3,2)
 O('crown',g,40*s,105,-6,34,35,38)
 G('Eye'+side(s));O('socket',k,59*s,130,39,30,29,19)
 O('eye',t,59*s,130,45,27,26,19)
 O('pupil',k,55*s,130,60,15,15,9)
 lens('lid',g,59*s,117,60,29,10,9,-s*26)
 G('Head');O('cheek',t,81*s,163,36,9,8,6)
})
T('band',h,[75,45,42],[86,80,67],[114,87,72])
for(let s of [-1,1])lens('crest','ffffff',0,96,1.2,5,16,2,45*s,(x,y)=>(67+(y-86)*.18)*Math.sqrt(1-(x/82)**2))
O('pin',h,0,96,72,4,4,1.5)
L('tie',h,[69,110,-20,14],[105,95,-39,16],[138,84,-44,2])
L('tail',h,[69,114,-22,13],[116,142,-29,18],[124,194,-35,2])
G('Body')
O('collar',t,0,206,0,33,20,33)
wrap('throat',t,6,[196,0,26,36,8],[211,0,19,43,6],[232,0,2,47,0])
T('shirt',b,[195,34],[224,62,43],[296,43,36],[334,51,40])
pair(s=>{
 L('lapel',h,[36*s,203,25,10],[18*s,228,43,10],s>0?[-17,284,41,10]:[1,251,41,10])
 arm(s);L('arm',g,[62*s,242,0,16],[100*s,323,0,13])
 L('sleeve',b,[40*s,233,0,30],[54*s,241,0,29],[77*s,263,0,24])
 for(let j=0;j<4;j++)L('wrap',p,[(81+j*4.4)*s,281+j*9,0,18-j],[(86+j*4.4)*s,290+j*9,0,18-j])
 hand(s);O('palm',g,s*104,332,0,18,22)
 for(let i=-1;i<=1;i++){
 let x=s*(108+i*22),y=i<0?350:370-i*5
 L('finger',g,[s*104,326,0,10],[x,y,5,7]);O('pad',g,x,y,5,10,10)
 }
 leg(s)
 T('pants',b,[301,24,27,s*22],[336,34,40,s*32],[401,33,38,s*46],[422,23,26,s*49])
 for(let j=0;j<2;j++)L('wave',w,...Array.from({length:21},(_,i)=>{let a=(i-10)*.098;return [s*(43+35*Math.sin(a)),382+15*j+6*Math.sin(a*5),40*Math.cos(a),3.25]}))
 A('swirl',w,45*s,383,40,11,10,3,0,0,5)
 L('shin',g,[50*s,414,0,12],[57*s,476,0,12])
 band('cuff',b,s*49,425,0,17,19,17)
 foot(s);O('foot',g,62*s,472,8,20,12,21)
 for(let i=-1;i<=1;i++){
 let x=(78+31*i)*s
 L('toe',g,[s*60,468,7,12],[x,483,39-i*12,8]);O('pad',g,x,484,39-i*12,13,11,15)
 }
 G('Body')
})
band('belt',h,0,293,0,48,42,20)
B('knot',h,0,294,48,12,13,10)
pair(s=>B('tail',h,16*s,322,41,11,27,7,-s*14))
finish()




