// Conservative fallback for upright, large-headed characters. The bottom
// tenth must contain a pair of separated legs. These are editable guides,
// never neural confidences. x is in the unmirrored source coordinate system.
export function guides(study,pixels){
  const {width,height,bounds:[l,t,r,b],strips}=study;
  const h=b-t;
  const rows=strips.map(([y,...rest])=>{
    const runs=[];
    for(let i=0;i<rest.length;i+=3)if(rest[i+1]-rest[i]>.02*h)
      runs.push({x:(rest[i]+rest[i+1])/2,w:rest[i+1]-rest[i]});
    const largest=runs.reduce((v,u)=>u.w>v.w?u:v,{x:0,w:0});
    return {y,runs,...largest};
  });
  const at=y=>rows.reduce((a,q)=>Math.abs(q.y-y)<Math.abs(a.y-y)?q:a);
  const feet=at(b-h*.07).runs;
  if(feet.length!==2 || feet[1].x-feet[0].x<h*.07 || h<60)return [];
  const cx=(feet[1].x+feet[0].x)/2;
  let split=b;
  for(const row of rows.slice().reverse()){
    if(row.y>b-h*.045) continue;
    if(row.runs.length!==2||row.runs[0].x>=cx||row.runs[1].x<=cx) break;
    split=row.y;
  }
  if(split>b-.115*h||split<t+.43*h) return [];
  const above=rows.filter(q=>q.y>t+h*.12&&q.y<Math.min(split-h*.09,t+h*.48));
  if(!above.length)return [];
  const head=above.reduce((a,q)=>q.w>a.w?q:a);
  if(head.w<h*.27||Math.abs(head.x-cx)>.12*h)return [];
  const narrow=rows.filter(q=>q.y>head.y+.10*h&&q.y<split-.09*h&&Math.abs(q.x-cx)<.09*h&&q.w>.12*h);
  if(!narrow.length)return [];
  const neck=narrow.reduce((a,q)=>q.w<a.w?q:a);
  const wrists=rows.filter(q=>q.y>neck.y+.055*h&&q.y<split&&q.runs.length===3).at(-2);
  const hip=split-.055*h, shoulder=neck.y+.035*h;
  const result=[];
  const add=(key,x,y)=>result.push({key,x:Math.round(x),y:Math.round(y),source:'outline estimate',usable:false,score:null});
  const axis=(head.x+cx)/2;
  // Search for paired dark pupils inside the face using two-sided contrast.
  let high=-Infinity, ex=head.w*.16,ey=head.y;
  const step=Math.max(1,Math.round(h/220));
  const light=(x,y)=>{
    const k=4*(Math.round(y)*width+Math.round(x));
    return (pixels[k]*2+pixels[k+1]*5+pixels[k+2])/8;
  };
  for(let y=head.y-.075*h;y<Math.min(head.y+.115*h,neck.y-.1*h,height-1);y+=step){
    for(let d=head.w*.095;d<head.w*.235;d+=step){
      let v=0;
      for(const s of [-1,1])for(let a=-2;a<=2;a++)for(let c=-2;c<=2;c++){
        const x=axis+s*(d+c*step), yy=y+a*step;
        v+=.5*(light(x-.082*head.w,yy)+light(x+.082*head.w,yy))-light(x,yy);
      }
      if(v>high){high=v;ex=d;ey=y}
    }
  }
  add('nose',axis,ey+.048*head.w);
  for(const s of [-1,1]){
    const key=s<0?'right_':'left_', leg=q=>q.runs[s<0?0:1]?.x??feet[s<0?0:1].x;
    const hand=wrists?.runs[s<0?0:2], wy=wrists?.y??hip,wx=hand?.x??cx+s*neck.w*.77;
    const sx=cx+s*neck.w*.42,knee=(hip+b)*.5;
    add(key+'eye',axis+s*ex,ey);
    add(key+'ear',axis+s*head.w*.385,ey);
    add(key+'shoulder',sx,shoulder);
    add(key+'elbow',(sx+wx)/2,(shoulder+wy)/2);
    add(key+'wrist',wx,wy);
    add(key+'hip',cx+(leg(at(split))-cx)*.86,hip);
    add(key+'knee',leg(at(knee)),knee);
    add(key+'ankle',leg(at(b-.08*h)),b-.08*h);
  }
  return result;
}
