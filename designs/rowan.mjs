// Original clothed portrait study. Pixel-space attachments follow the Blood head.
import {model} from '../tools/model.mjs';
const {oval,loft,sweep,rings,add,save,sequence,steps,tau}=model({width:1000,height:1000,origin:500,metres:.38});
const {sin,cos,abs,sqrt,max,min,PI}=Math;
const skin=0xc98969,hair=0x44262a,shade=0x3c1d22,lip=0x9f4d50;
const smooth=x=>(x=min(1,max(0,x)),x*x*(3-2*x));
add('Head','portrait',skin,[[500,90,0,410,600,500],[.41,.5,.8,.83,.75,.85],[.85,.24,-.5,.56,.84]]);
function zAt(dx,h){
 const t=(h-90)/600,d=sqrt(4*t*(1-t)),j=smooth((t-.63)/.37),x=abs(dx)/205,u=x-.41,y=t-.5,c=x/d/(1-.14*j),s=sqrt(max(.001,1-c*c));
 const ctr=.49*smooth((t-.68)/.32)-.07*(1-smooth(t*2.5));
 const f=(a,b,w,h)=>max(0,1-(a/w)**2-(b/h)**2)**3;
 const delta=.8*(-.12*f(u,y,.39,.104)+.063*f(u,y+.062+.018*u,.46,.069))+.83*(.083*f(u-.095,y-.103,.49,.135)
 -.052*f(u-.23,y-.22,.29,.17))+.75*(.138*f(x,y-.071,.18,.22)+.236*f(x,y-.152,.19,.095)+.127*f(x-.135,y-.177,.137,.066))-.028*f(x,y-.215,.063,.05)
 +.052*f(x,t-.771,.52,.116)-.028*f(x,t-.848,.32,.064)+.062*.85*f(x,t-.909,.4,.092);
 return 250*(ctr+s*(d*(1+.2*c*c)*(1-j)+d*.74*j)+delta*smooth(s*3));
}
loft('Neck',skin,[[0,455,-15,103,100],[0,567,-20,114,139],[0,710,-28,123,141],[0,793,-39,209,157]],3);
loft('Sweater',0x145860,[[0,697,-29,135,143],[0,737,-31,174,170],[0,805,-45,382,198],[0,900,-40,492,211],[0,976,-38,504,222]],4);
loft('Collar',0x133d4e,[[0,642,-29,140,150],[0,658,-32,151,153],[0,703,-27,149,166],[0,736,-30,185,182],[0,755,-33,185,180]],4);
for(let j=0;j<85;j++){
 const a=tau*j/85;
 sweep('Collar rib',0x1d5260,[[140*cos(a),648,-29+150*sin(a),2],[151*cos(a),662,-32+153*sin(a),3.2],[149*cos(a),703,-27+166*sin(a),3.3],[185*cos(a),736,-30+182*sin(a),2.5]]);
}
for(const side of [-1,1]){
 const L=(x,y,r,z=0)=>[side*x,y,zAt(x,y)+z,r];
 oval('Ear',skin,side*199,438,-2,33,78,32);
 oval('Ear recess',0xa15b4a,side*216,434,18,14,49,11);
 sweep('Ear helix',skin,[[side*204,384,16,10],[side*222,381,19,7],[side*229,420,17,6],[side*212,480,24,6]]);
 oval('Brass stud',[229,163,91,23,77],side*211,488,24,10,10,8);
 oval('Nostril',0x743d32,...L(24,502,3,0).slice(0,3),8,4,4);
 const lid=(q,top)=>390-4*q+(top?-14:11)*(1-q*q);
 const globe=(q,y)=>228-16*q-9*q*q-.012*(y-389)**2;
 // Nested curved pigment shells follow the sclera. The lid edges overlap
 // their upper and lower arcs. Thinner outer margins sink into the socket.
 function lens(name,color,rx,ry,offset,zDepth){
   rings(name,color,steps(32,t=>{
     const u=1.992*t-.996,x=84+rx*u,q=(x-84)/42;
     return sequence(32,k=>{
       const a=tau*k/32,y=389+ry*sqrt(1-u*u)*sin(a);
       return [side*x,y,globe(q,y)+offset-zDepth*(1-side*cos(a)*sqrt(1-u*u))];
     });
   }));
 }
 lens('Eye white',0xd9c3b0,42,19,0,7);
 lens('Eye iris rim',0x241b1b,16.6,16.6,.8,1.5);
 lens('Eye iris',0x2b706f,14.5,14.5,1.5,1.3);
 lens('Eye pupil',0x080709,7.6,7.6,2.2,1);
 oval('Eye glint',0xfff4db,side*84-5,384,globe(-side*5/42,384)+2.4,2.7,2.7,1.1);
 for(const high of [true,false]){
   const d=high?-1:1;
   const edge=steps(32,t=>{
     const q=t*2-1,x=84+q*42,y=lid(q,high);
     return [x*side,y,globe(q,y)+1.8-2*q*q];
   });
   rings(high?'Eye upper lid':'Eye lower lid',high?0xba775e:skin,edge.map(([x,y,z])=>sequence(20,k=>{
     const a=tau*k/20,v=(1+d*sin(a))/2,py=y+d*(high?21:17)*v;
     return [x,py,(1-v)*z+v*(zAt(abs(x),py)-4)+5*side*cos(a)-1];
   })));
   if(high)sweep('Lash wing',shade,edge.filter((_,i)=>i%2===0).map(([x,y,z],i)=>[x,y,z+1,.6+1.4*sin(PI*i/16)]));
 }
 sweep('Brow',0x633a32,[L(37,351,2),L(64,343,5),L(95,336,5),L(119,337,3.5),L(145,351,1.2)]);
 for(let i=0;i<26;i++){
   const t=i/25,x=39+t*92,y=354-14*sin(PI*t*.88)-4*t;
   const brow=(a,b,r)=>[500+side*a,b,zAt(a,b)+4,r];
   add('Brow hairs','groom',shade,[[5,.52,.025,3*i,.64,.7,.05,.2],
      brow(x,y,2),brow(x+4+4*t,y-6+4*t,2),brow(x+8+7*t,y-12+14*t,1)]);
 }
}
for(const [name,paint,dy,w] of [['Lip upper',lip,-5,7],['Lip lower',0xb96160,6,10],['Smile',0x622b31,0,1.85]]){
 sweep(name,paint,steps(24,t=>{
   const x=126*(t-.5),v=abs(x)/63,g=1-v*v;
   const y=556-7*v*v+dy*g+(dy<0?2*cos(x*.18)*g:0);
   return [x,y,zAt(x,y)+(dy===0?9:3)*g,.8+w*g];
 }));
}
function scalp(a,t){
 const theta=(1.88-.89*sin(a)+.1*cos(a)*sin(a))*t;
 return [231*cos(a)*sin(theta),388-335*cos(theta),-32+305*sin(a)*sin(theta)];
}
rings('Hair cap',hair,steps(26,t=>sequence(80,j=>scalp(j*tau/80,.02+.98*t))));
for(let j=0;j<84;j++){
 const a=tau*j/84;
 const guide=steps(7,t=>{
   const [x,y,z]=scalp(a+.52*(1-t)+.024*sin(6*t+j),.035+1.065*t);
   return [500+x*1.02,y-5,z*1.024,11+8*t];
 });
 add('Hair strands','groom',j%4===0?0x673832:0x4e2b28,[[20,.94,.1,4*j,.4,.57,.34,.6],...guide]);
}
// Longer locks sweep to the right from a part above the left brow.
for(let j=0;j<16;j++){
 const t=j/15;
 add('Hair fringe','groom',j%3===0?0x673832:0x4e2b28,[[24,.9,.08,2*j,.36,.7,.19,.65],
   [410+t*51,136-52*t,127-61*t,9],[426+78*t,189-70*t,213-37*t,14],
   [526+67*t,241-53*t,249-44*t,15],[618+46*t,279-48*t,221-50*t,17],
   [680+20*t,338-47*t,155-55*t,12],[711,403-32*t,96-31*t,4]]);
}
for(const side of [-1,1])for(let j=0;j<5;j++){
 const x=side*(210+4*j);
 add('Hair curl','groom',0x532d29,[[24,1.1,.31,j,.55,.58,.4,.6],[500+x*.51,171,95,7],[500+x*.9,283,92,17],[500+x*.93,390,75,18],[500+x,449+j*15,52,12],[500+x*(.82+.02*j),505+j*16,28,2]]);
}
save('designs/rowan.json');
