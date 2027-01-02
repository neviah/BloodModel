import {npc} from '../tools/npc.mjs'
const {O,B,T,M,L,S,A,drape,shoe,stone,lens,pair,dome,wrap,finish,band,group:G,marking,mantle}=npc('trial01',1.7,{origin:220})
const side=s=>s>0?'L':'R',arm=s=>G('Arm'+side(s)),leg=s=>G('Leg'+side(s)),foot=s=>G('Foot'+side(s)),hand=s=>G('Hand'+side(s))
const aqua='5fe1df',g='ffc62d',iv='fff4e6',b='253899',k='121735',r='eb3127'
G('Body')
O('jelly',aqua,0,359,6,113,105,88)
mantle('cape',b,9,.93,[305,108,97],[353,129,107],[407,139,103])
mantle('hem',g,11,.93,[399,140,107],[415,142,107])
pair(s=>{
 lens('cape',b,s*81,375,52,49,71,48,-s*46)
 L('piping',g,[s*13,346,100,7],[s*55,407,92,8],[s*94,430,77,10],[s*125,426,64,10],[s*144,410,53,6])
 for(let j=0;j<3;j++){lens('leaf',g,s*(72+19*j),369+10*j,100-j*3,6,13,6,s*(42-j*26));if(j<2)lens('leaf',g,s*(72+20*j),387+10*j,100-j*3,5,12,5,-s*57)}
 L('laurel',g,[s*67,372,100,2],[s*87,395,99,2],[s*114,401,88,2])
})
drape('ermine',iv,304,138,118,27,39)
O('medal rim','b56b14',0,341,116,25,25,10)
O('medal',g,0,341,121,21,21,11)
B('seal',iv,0,345,132,11,3,3)
for(let j=-1;j<=1;j++)L('seal',iv,[j*7,343,132,4],[j*11,334,132,1])
G('Head')
O('brow',aqua,0,274,0,125,98,111)
G('Head')
O('crown lining','3064b9',0,174,0,58,60,57)
T('crown',g,[150,58],[181,61],[193,55])
for(let j=0;j<6;j++){
 let t=j*Math.PI/3,x=74*Math.sin(t),z=74*Math.cos(t),y=j?123:89
 L('peak',g,[x*.69,171,z*.69,23],[x,y,z,5])
 O('gold ball',g,x,y,z,14,14)
}
const face=(x,y)=>111*Math.sqrt(Math.max(.01,1-(x/125)**2-((y-274)/98)**2))
O('ruby',r,0,144,78,10,15,6)
pair(s=>{
 G('Head');lens('blush','ff8f99',s*73,270,0,19,11,2,0,face);O('emerald','79d9bc',s*53,164,36,7,8,6)
 G('Eye'+side(s))
 lens('eye',k,37*s,242,0,12,24,3,0,face)
 lens('shine','ffffff',s*37,232,2,6,8,2,0,face)
})
G('Mouth')
marking('smile','531631',face,[[267,0,17,2],[281,0,15,3],[292,0,9,4],[295,0,2,1]],3)
O('tongue','ff7485',0,285,111,11,7,3)
G('Head')
lens('gloss','ffffff',-66,218,70,11,27,12,46)
pair(s=>{foot(s);lens('puddle',aqua,s*57,467,12,35,19,45,s*12)})
finish()



