import {npc} from '../tools/npc.mjs'
const {O,B,T,M,L,S,A,shoe,stone,lens,pair,dome,wrap,finish,band,group:G,marking,mantle}=npc('trial04',1.7,{origin:223})
const side=s=>s>0?'L':'R',arm=s=>G('Arm'+side(s)),leg=s=>G('Leg'+side(s)),foot=s=>G('Foot'+side(s)),hand=s=>G('Hand'+side(s))
const g='ffbf18',k='29272b',m='938b81',w='cac0ae',f='47ffc1'
G('Head')
B('helmet',g,0,150,0,85,62,57)
B('bezel','473729',0,150,54,69,47,7)
B('display',k,0,150,59,66,45,5)
pair(s=>{
 B('receiver',m,91*s,154,0,8,30,33)
 B('speaker',w,100*s,154,0,10,26,24)
 O('hub',m,s*109,154,0,4,15,15)
 G('Eye'+side(s));B('led',f,s*31,141,64,6,14,2)
 G('Head')
})
for(let i=-2;i<=2;i++)B('vent',m,0,150+12*i,-57,45,3,3)
B('mount',m,0,84,0,23,9,20)
B('base',w,0,74,0,12,7,13)
L('rod',m,[0,72,0,5],[0,32,0,5])
O('antenna','ef311b',0,31,0,17,17)
O('gloss','fffbd8',-5,25,15,4,4,2)
G('Mouth');B('pixel',f,0,174,65,13,4,2)
pair(s=>B('pixel',f,16*s,167,65,4,5,2))
G('Body')
B('neck',m,0,215,0,32,20,30)
B('console',g,0,287,0,69,62,47)
for(let i=-1;i<=1;i++){
 O('ring',k,i*34,260,47,14,14,4)
 O('lamp',['fa3419','1683cd','91c82a'][i+1],i*34,260,50,11,11,9)
 O('shine','ffffdf',i*34-4,255,58,3,3,2)
}
for(let z of [-47,47]){
 B('speaker',m,0,310,z,34,20,4)
 for(let j=-1;j<=1;j++)B('slit',k,0,310+j*8,z*1.08,26,2,2)
 for(let a of [-53,53])pair(s=>{O('bolt',k,a,287+46*s,z,6,6,3);O('nut',w,a,287+46*s,z*1.06,4,4,2)})
}
pair(s=>{
 arm(s)
 for(let j=0;j<6;j++){
 const pt=(t,r)=>[s*(57+50*Math.sin(t*1.45)),330-87*Math.cos(t*1.45),0,r]
 L('hose',k,pt((j-.12)/6,16),pt((j+1.1)/6,16))
 L('rib',m,pt((j+.06)/6,17),pt((j+.94)/6,17))
 }
 hand(s); A('claw',g,s*107,342,0,19,19,11,0,2.2,7.22)
 leg(s)
 L('leg',k,[s*31,340,0,14],[s*45,435,0,14])
 for(let j=0;j<4;j++)L('rib',m,[s*(32.3+j*2.2),349+j*15,0,17.4],[s*(34.2+j*2.2),362+j*15,0,17.4])
 foot(s)
 B('ankle',g,45*s,422,0,25,24,28)
 M('boot',g,[437,33,40,s*52,9],[442,38,46,s*53,9],[475,42,49,s*55,9],[482,41,48,s*55,9])
 M('sole',k,[479,42,49,s*55,9],[484,41,48,s*55,9])
})
finish()

