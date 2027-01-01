// Optional zero-dependency recipe authoring helpers. Coordinates are in
// source pixels. Set origin to a centreline for easy bilateral designs.
import {writeFileSync} from 'node:fs';

export function model({width,height,metres=1.8,origin=0}) {
  const parts = [], counts = new Map();
  const px = x => Math.round(x * 1000) / 1000;
  function add(label, kind, color, rows) {
    const id = (counts.get(label) || 0) + 1;
    counts.set(label, id);
    const name = id === 1 ? label : label + ' ' + id;
    const paint = typeof color === "number" ? [color >> 16, color >> 8 & 255, color & 255] : color;
    const data = rows.map(row => {
      if (!row.every(Number.isFinite)) throw new Error('Missing coordinate on ' + name);
      return row.map(px);
    });
    parts.push({name,kind,paint,rows:data});
  }
  const tau = Math.PI * 2, {sin,cos,sqrt,abs,max,min} = Math;
  const sequence = (n, fn) => Array.from({length:n}, (_,i) => fn(i));
  const steps = (n, fn) => sequence(n+1,i=>fn(i/n));
  const smooth = (rows, divisions=3) => {
    if (rows.length === 2 || divisions === 1) return rows;
    const result=[];
    for(let i=0;i<rows.length-1;i++) {
      const a=rows[max(i-1,0)],b=rows[i],c=rows[i+1],d=rows[min(i+2,rows.length-1)];
      for(let j=0;j<divisions;j++) {
        const t=j/divisions;
        result.push(b.map((v,k)=>v+(c[k]-v)*t*t*(3-2*t)+
          0.5*t*(1-t)*((1-t)*(c[k]-a[k])-t*(d[k]-v))));
      }
    }
    return [...result,rows.at(-1)];
  };
  function oval(name,paint,x,y,z,rx,ry,rz) {
    add(name,'oval',paint,[[origin+x,y,z,rx,ry,rz]]);
  }
  function sweep(name,paint,points) {
    add(name,'sweep',paint,points.map(([x,...v])=>[origin+x,...v]));
  }
  function spindle(name,paint,a,b) {
    add(name,'spindle',paint,[a,b].map(([x,...v])=>[origin+x,...v]));
  }
  function machined(name,paint,rows) {
    add(name,'machined',paint,rows.map(([x,...v])=>[origin+x,...v]));
  }
  function tailored(name,paint,rows) {
    add(name,'tailored',paint,rows.map(([x,...v])=>[origin+x,...v]));
  }
  function loft(name,paint,rows,sub=1) {
    add(name,'loft',paint,smooth(rows,sub).map(([x,...v])=>[origin+x,...v]));
  }
  const xyz = points => points.flatMap(([x,y,z])=>[origin+x,y,z]);
  function panel(name,paint,thickness,rows) {
    add(name,'panel',paint,rows.map(points=>[thickness,...xyz(points)]));
  }
  function patch(name,paint,thickness,rows) {
    add(name,'patch',paint,rows.map(points=>[thickness,...xyz(points)]));
  }
  function shell(name,paint,rows) {
    add(name,'shell',paint,rows.map(xyz));
  }
  function rings(name,paint,rows) {
    add(name,'rings',paint,rows.map(xyz));
  }
  // A horizontal cross section can twist, flatten and curve along its width.
  function form(name,paint,rows,sub=3,n=24,warp=p=>p) {
    const S=smooth(rows,sub);
    rings(name,paint,S.map(([x,y,z,w,d,roll=0,bow=0],i)=>sequence(n,j=>{
      const t=tau*j/n,u=cos(t),v=sin(t),a=roll*Math.PI/180;
      return warp([x+u*w*cos(a)-v*d*sin(a),y,z+v*d*cos(a)+u*w*sin(a)-bow*u*u],u,v,i/(S.length-1));
    })));
  }
  // Closed beveled rectangles for straps, plates and small buckles.
  function block(name,color,x,y,z,w,h,d,angle=0,turn=0) {
    const a=angle*Math.PI/180,b=turn*Math.PI/180;
    const cx=cos(a),sx=sin(a),cy=cos(b),sy=sin(b);
    const ring = (t,f)=> [[.85,1],[-.85,1],[-1,.67],[-1,-.67],[-.85,-1],[.85,-1],[1,-.67],[1,.67]].map(([u,v])=>{
      const dx=u*w*f*cx-t*h*sx;
      return [x+dx*cy-v*d*f*sy, y+u*w*f*sx+t*h*cx,z+dx*sy+v*d*f*cy];
    });
    rings(name,color,[ring(-1,.87),ring(-.86,1),ring(.86,1),ring(1,.87)]);
  }
  // Interpolated strip following each pair of boundary curves.
  function ribbon(name,c,d,sections,n=3) {
    panel(name,c,d,smooth(sections,n).map(r=>[r.slice(0,3),r.slice(3,6)]));
  }
  const side=[-1,1];

  // Full extents with closely spaced support loops to keep flat walls flat.
  function box(name,color,x,y,z,width,height,depth,angle=0,yaw=0) {
    const a=angle*Math.PI/180, b=yaw*Math.PI/180;
    const w=width/2,h=height/2,d=depth/2,e=min(1,w*.15,h*.15,d*.15);
    const rect=(dy,f)=> {
      const p=w-f,q=d-f;
      return [[p-e,q],[-p+e,q],[-p,q-e],[-p,-q+e],[-p+e,-q],[p-e,-q],[p,-q+e],[p,q-e]].map(([u,v])=>{
        const dx=u*cos(a)-dy*sin(a);
        return [x+dx*cos(b)-v*sin(b),y+u*sin(a)+dy*cos(a),z+dx*sin(b)+v*cos(b)];
      });
    };
    rings(name,color,[rect(-h,e),rect(-h+e,0),rect(h-e,0),rect(h,e)]);
  }

  // Layer a curved eye at the measured face surface. Local yaw is positive
  // towards image left. All dimensions passed here are radii.
  function eye(name,x,y,z,w,h,iris,ink=0x202235,yaw=0) {
    const a=yaw*Math.PI/180;
    const point=(u,v,t)=>[x+u*w*cos(a)-t*h*sin(a),y+v*h,z+u*w*sin(a)+t*h*cos(a)];
    const layer=(label,color,u,v,t,rx,ry,d)=>{
      const [cx,cy,cz]=point(u,v,t);
      const rows=steps(12,k=>{
        const f=(k-.5)*3.04, r=cos(f);
        return [cx,cy+ry*h*sin(f),cz,w*rx*r,h*d*r,yaw];
      });
      form(name+' '+label,color,rows,1,24);
    };
    layer('white',0xfff9ef,0,0,0,1,1,.39);
    layer('iris rim',ink,0,-.02,.22,.56,.96,.22);
    layer('iris',iris,0,0,.31,.49,.85,.16);
    layer('pupil',ink,0,-.13,.4,.27,.64,.11);
    layer('glint',0xffffff,-.19,-.38,.48,.12,.17,.06);
    sweep(name+' upper lid',ink,steps(8,t=>[...point(2*t-1,-.05-.87*sin(Math.PI*t)**.83,.12),h*(.05+.09*sin(Math.PI*t))]));
  }

  function lock(name,color,gloss,rows) {
    const path=smooth(rows,4);
    form(name,color,path,1,16);
    if(gloss!=null) {
      const stripe=path.slice(1,-1).map(([x,y,z,w,d,roll=0])=>{
        const a=roll*Math.PI/180;
        return [x-.14*w*cos(a)-.96*d*sin(a),y,z+.96*d*cos(a)-.14*w*sin(a),max(.15,min(w,d)*.075)];
      });
      if(stripe.length>=2) sweep(name+' glint',gloss,stripe);
    }
  }

  // Revolve a measured profile, including the inner wall and a solid base.
  // Profiles use [y,radius] in increasing order, with small positive radii.
  function lathe(name,color,x,z,profile,wall=0) {
    if(profile.length<2||profile.some(([y,r],i)=>r<=wall||(i&&y<=profile[i-1][0]))) throw Error('Invalid lathe profile');
    const outer=profile.map(([y,r])=>[x,y,z,r,r]);
    const inner=wall>0?outer.filter(row=>row[1]<outer.at(-1)[1]-wall).map(([x,y,z,r])=>[x,y,z,r-wall,r-wall]).reverse():[];
    form(name,color,[...inner,...outer],1,64);
  }
  function save(file) {
    const rows=parts.reduce((n,p)=>n+p.rows.length,0);
    if(!parts.length || parts.length>512 || rows>4096 || parts.some(p=>p.rows.length>128))
      throw Error('Use 1–512 parts, up to 128 rows each and 4096 total');
    writeFileSync(file,JSON.stringify({width,height,metres,parts})+'\n');
    console.log(parts.length,'parts',rows,'rows');
  }
  return {parts,add,oval,sweep,loft,panel,rings,patch,shell,form,block,ribbon,box,eye,lock,lathe,save,spindle,machined,tailored,
    smooth,sequence,steps,side,tau,sin,cos,abs,sqrt,min,max};
}
