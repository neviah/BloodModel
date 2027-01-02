import {npc} from '../tools/npc.mjs'
const {O,B,T,M,L,S,A,shoe,stone,lens,pair,dome,wrap,finish,band,group:G,marking,mantle}=npc('trial06',1.7,{origin:220})
const side=s=>s>0?'L':'R',arm=s=>G('Arm'+side(s)),leg=s=>G('Leg'+side(s)),foot=s=>G('Foot'+side(s)),hand=s=>G('Hand'+side(s))
const v='704195',g='ffc04a',k='211a1c',d='322c43',b='864b2d',l='d8e7df'
G('Head')
T('hood',v,[32,3],[48,29],[85,69],[140,97,87],[191,114,97],[215,87,84],[239,32,54])
L('peak',v,[22,77,-20,27],[88,106,-45,15],[119,128,-50,1])
O('lining',v,0,180,56,87,57,40)
const F=(x,y)=>108-.0042*x*x-(y<190?.0056:.023)*(y-190)**2
for(let j of [0,1])marking('visor',j?k:g,(x,y)=>F(x,y)+j*4,[[108,2],[130,47],[161,79],[189,94],[205,77],[221,42],[238,3]].map(([y,w])=>[y+j*(y<189?8:-4),0,w*(j?.92:1),0]),11)
pair(s=>{G('Eye'+side(s));marking('light','ffec00',(x,y)=>F(x,y)+10,[[163,s*51,1,0],[175,s*40,11,0],[189,s*32,15,0],[198,s*30,8,0],[200,s*30,2,0]],5)})
G('Head')
const mark=(x,y)=>[x,y,10+(y-30)*1.07-.007*x*x,3]
L('flask',g,mark(-9,49),mark(-7,62),mark(-29,94),mark(0,94),mark(29,94),mark(7,62),mark(9,49),mark(-9,49))
L('liquid',g,mark(-13,81),mark(13,81))
G('Body')
T('robe',d,[220,47],[260,59],[323,50],[444,88,70],[455,78,64])
for(const [c,add,start] of [[g,0,.28],[v,3,.36]]){
 mantle('coat',c,5,start,[234,63+add,63+add],[318,55+add,54+add],[446,110+add,82+add,15],[456-add*4,111+add,83+add,15])
 mantle('cape',c,6,start-.12,[230,55,58],[251,74+add,67+add],[289-add*3,101,83+add,-12])
}
O('collar',v,0,236,14,74,27,77);O('mount',v,0,245,73,26,21,26)
O('locket',g,0,251,96,22,22,9);O('gem',v,0,251,104,13,13,6);O('glint',l,-4,246,109,3,3)
G('Body rigid');band('belt',b,0,323,2,61,60,22)
B('bag',b,48,352,50,19,26,19,-10)
B('flap','bb834c',47,338,65,18,10,7,-10)
O('button',g,48,346,72,4,4)
pair(s=>{
 let x=s<0?-32:19,r=s<0?28:13,y=s<0?369:365
 G('Body rigid');L('loop',b,[x*.8,320,31,8],[x,321,85,8]);L('cork',b,[x,y-53,82,9],[x,y-21,82,9])
 band('rim',l,x,y-42,82,14,14,11)
 T('glass',l,[y-40,10,10,x,82],[y-22,11,11,x,82],[y-17,10,10,x,82])
 if(s<0)O('potion','8aca09',x,y,82,r,27,r)
 else T('potion','a746df',[y-23,11,11,x,82],[y+12,12,12,x,82],[y+19,8,8,x,82])
 O('spark',l,x-5,y-4,s<0?109:94,3,5)
 arm(s)
 L('sleeve',v,[s*60,275,0,23],[s*108,362,0,31])
 L('trim',g,[s*104,352,0,32],[s*110,362,0,32])
 L('rune',g,[s*79,346,26,3],[s*85,329,30,3],[s*95,335,31,3],[s*103,321,28,3],[s*117,328,23,3])
 hand(s);O('mitt',d,119*s,369,0,15,25,17);O('thumb',d,102*s,369,11,10,15,10)
 leg(s);L('calf',d,[s*38,418,0,23],[s*43,481,0,22])
 foot(s);shoe(s,48,497,34,d,k)
 G('Body')
 L('zig',g,[s*47,432,76,4],[s*59,414,66,4],[s*76,423,56,4],[s*86,406,38,4],[s*99,414,22,4])
})
finish()





