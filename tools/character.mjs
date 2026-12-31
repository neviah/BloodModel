// Optional helpers. Use the subject's measurements and palette. Each
// component can be replaced independently for a different face or costume.
export function character(kit) {
  const {oval,eye,form,sweep,lock,side,steps,sin,cos,sqrt,tau,max}=kit;

  // Coordinates use the same origin as the rest of the model. eyeLine and
  // mouth are absolute Y. Return the face surface so detail sits on the skin.
  function head({center,radii,eyes,mouth,skin,iris,ink,cheek,ear=true}) {
    const [x,y,z]=center,[w,h,d]=radii;
    const [space,eyeLine,rx,ry]=eyes;
    const surface=(u,v)=>z+d*sqrt(max(0,1-((u-x)/w)**2-((v-y)/h)**2));
    oval('Head',skin,x,y,z,w,h,d);
    for(const s of side){
      if(ear) oval('Ear',skin,x+s*w*.965,y+h*.24,z,w*.135,h*.19,d*.135);
      const u=x+s*space;
      const yaw=-s*Math.atan2(space*d,w*w*sqrt(1-(space/w)**2))*360/tau;
      eye('Eye',u,eyeLine,surface(u,eyeLine)-ry*.12,rx,ry,iris,ink,yaw);
      if(cheek!=null){
        const v=eyeLine+ry*1.03, nx=x+s*space*1.22;
        form('Cheek',cheek,steps(8,t=>{
          const dy=(t-.5)*.36*ry, a=sqrt(1-((t-.5)*1.92)**2);
          return [nx,v+dy,surface(nx,v+dy)-.01*ry,rx*.45*a,ry*.094*a,yaw*1.5];
        }),1,16);
      }
    }
    const [my,mw,bend]=mouth;
    sweep('Smile',ink,steps(8,t=>{
      const u=x+(2*t-1)*mw, v=my+bend*sin(t*Math.PI);
      return [u,v,surface(u,v),ry*(.018+.059*sin(t*Math.PI))];
    }));
    return surface;
  }

  // Fitted fringe and layered back locks. Tip heights are a sparse set of
  // landmarks from left to right. Use separate lock() calls for flyaways.
  function hair({center,radii,bangs,nape,color,shade,light,backCount=11}){
    const [x,y,z]=center,[w,h,d]=radii;
    const cap=steps(16,t=>{
      const a=.035+t*(Math.PI*.466-.035);
      return [x,y-h*cos(a),z,w*sin(a),d*sin(a)];
    });
    form('Hair cap',color,cap,1,48);
    oval('Under hair',shade,x,y+h*.19,z-d*.32,.955*w,h*.99,d*.64);
    bangs.forEach((tip,i)=>{
      const a=(i+.5)/bangs.length*2-1,b=a*.96;
      const skew=((i%3)-1)*.053;
      const thick=w/bangs.length;
      const at=(u,t)=>d*sqrt(max(.02,1-u*u-t*t));
      const rows=steps(6,t=>{
        const f=sin(t*Math.PI*.5),u=b*(.66+.34*f)+skew*t*t;
        const v=y-.85*h+(tip-y+.85*h)*t;
        const r=.025+(.48+.83*sin(Math.PI*t))*(1-t**3);
        return [x+w*u,v,z+at(u,(v-y)/h)*.98,thick*r,d*.12*r,-u*45];
      });
      lock('Fringe',color,light,rows);
    });
    for(let i=0;i<backCount;i++){
      const a=tau*(.5+i)/backCount/2;
      const u=cos(a),v=sin(a), r=w*2.05/backCount;
      const end=nape+(i%3-1)*h*.09;
      lock('Back lock',i%2?color:shade,null,[
        [x+u*w*.66,y-h*.61,z-v*d*.61,r*.48,r*.8,-u*55],
        [x+u*w*.89,y,z-v*d*.96,r*1.12,r,-u*55],
        [x+u*w*.90,(end+y)*.5,z-v*d*.96,r*1.11,r,-u*55],
        [x+u*w*.79,end,z-v*d*.78,r*.045,r*.063,-u*55]
      ]);
    }
  }

  function glove(name,color,x,y,z,r,s) {
    oval(name,color,x,y,z,r*.91,r*1.06,r*.86);
    oval(name+' thumb',color,x-s*r*.68,y+.19*r,z+.38*r,r*.42,r*.56,r*.43);
    for(let j=0;j<4;j++){
      const u=(j-1.5)*.374;
      oval(name+' finger',color,x+u*r,y+r*(.78-u*u*.46),z+.17*r,r*.26,r*.43,r*.59);
    }
  }
  return {head,hair,glove};
}
