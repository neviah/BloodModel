// Screen fraction in an orthographic camera. A dead band avoids popping
// between levels when the user stops scrolling near a boundary.
export function selectLevel(previous,fraction){
  if(fraction<(previous===2?.36:.31))return 2;
  return fraction<(previous===0?.67:.74)?1:0;
}
export function elevation(samples,t){
  const n=samples.length;
  if(!n)return 0;
  const x=(t-Math.floor(t))*n,i=Math.floor(x),u=x-i;
  const a=samples[(i+n-1)%n],b=samples[i],c=samples[(i+1)%n],d=samples[(i+2)%n];
  return b+.5*u*((c-a)+u*((2*a-5*b+4*c-d)+u*(3*(b-c)+d-a)));
}
// The same triangulated strip supplies the visible ground and probe mesh.
function trailHeight(model,x,t){
  const bump=model.options.bank||0;
  return elevation(model.meta.ground,t)+bump*(Math.sin(t*Math.PI*2)*.47+x/model.meta.height);
}
export function sensedTrail(model){
  const triangles=new Float32Array(240*18),w=.4*model.meta.height;
  return (clip,phase)=>{
    const travel=model.meta.travel?.[model.clips.indexOf(clip)];
    if(!travel||!model.meta.ground?.length||!model.options.bank)return null;
    let j=0;
    function vertex(x,t){
      triangles[j++]=x;triangles[j++]=trailHeight(model,x,t);triangles[j++]=(t-phase)*travel;
    }
    for(let i=-96;i<144;i++){
      const t=i/48,m=t+1/48;
      vertex(-w,t);vertex(-w,m);vertex(w,t);
      vertex(w,t);vertex(-w,m);vertex(w,m);
    }
    return {triangles,baseHeight:(x,z)=>elevation(model.meta.ground,phase+z/travel)};
  };
}
export function drawTrail(canvas,model,camera){
  const travel=model.meta.travel?.[model.clips.indexOf(model.clip)];
  canvas.hidden=!travel||!model.meta.ground?.length||camera.face;
  if(canvas.hidden)return;
  const {width,height,right,up,center,px}=camera.projection;
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
  const g=canvas.getContext('2d'),w=model.meta.height*.4;
  g.clearRect(0,0,width,height);
  function point(x,t){
    const z=(t-model.phase)*travel-center[2],y=trailHeight(model,x,t)-center[1];
    g.lineTo(width/2+px*((x-center[0])*right[0]+z*right[2]),
      height/2-px*((x-center[0])*up[0]+y*up[1]+z*up[2]));
  }
  for(let i=-96;i<144;i++){
    const t=i/48,m=t+1/48;
    g.globalAlpha=Math.max(0,1-Math.abs(t-model.phase)/1.75);
    g.beginPath();point(-w,t);point(w,t);point(w,m);point(-w,m);
    g.fillStyle='#889eb845';g.fill();
    g.beginPath();point(-w,t);point(-w,m);point(w,m);point(w,t);
    if(i%8===0)point(-w,t);
    g.strokeStyle='#50718d72';g.stroke();
  }
}
