export const clean = n => Math.round(n*100)/100;
export const normalizedAngle = n => ((Number(n)||0)%360+360)%360;
export function ringCentre(project){
  const marks=project.rows.flatMap(r=>r.stitches.filter(s=>s.type==='mr'));
  return marks.length===1 ? {x:marks[0].x,y:marks[0].y} : {x:0,y:0};
}
export function repeated(source,project,direction,total,newId){
  if (!Number.isInteger(total)||total<2||total>36) throw new RangeError('Choose 2–36 total repeats.');
  if (!source.length) return [];
  const center=ringCentre(project);
  const sx=source.map(s=>s.x);
  const span=Math.max(...sx)-Math.min(...sx)+30;
  const out=[];
  for(let i=1;i<total;i++){
    const t=(direction==='ccw'?-1:1)*2*Math.PI*i/total, cos=Math.cos(t),sin=Math.sin(t);
    for(const s of source){
      const x=s.x-center.x,y=s.y-center.y;
      if(project.mode==='rounds'&&(s.type==='mr'||Math.hypot(x,y)<4))continue;
      out.push({...s,id:newId(),x:project.mode==='rounds'?clean(center.x+x*cos-y*sin):clean(s.x+(direction==='rtl'?-span:span)*i),
        y:project.mode==='rounds'?clean(center.y+x*sin+y*cos):s.y,rotation:project.mode==='rounds'?normalizedAngle(s.rotation+t*180/Math.PI):s.rotation});
    }
  }
  return out;
}
/** Append without moving already authored symbols. Coordinates leave 30 nominal units between adjacent positions. */
export function appendPositions(existing,added,project,direction,rowIndex) {
  if (!existing.length||!added.length) return added;
  const tail=existing.at(-1), center=ringCentre(project);
  if(project.mode==='rows'){
    const sign=direction==='rtl'?-1:1;
    const edge=(sign<0?Math.min:Math.max)(...existing.map(s=>s.x));
    return added.map((s,i)=>({...s,x:clean(edge+30*sign*(i+1)),y:tail.y}));
  }
  const last=existing.findLast(s=>s.type!=='mr')??tail;
  const tx=last.x-center.x,ty=last.y-center.y;
  let radius=Math.max(28,Math.hypot(tx,ty),30*(rowIndex+1));
  let theta=Math.atan2(tx,-ty);
  const sign=direction==='cw'?1:-1;
  const occupied=existing.map(s=>[s.x,s.y]);
  return added.map(s=>{
    let x,y,t=0;
    do{
      theta+=sign*(26/radius);
      if(++t%30===0)radius+=15;
      x=clean(center.x+radius*Math.sin(theta));y=clean(center.y-radius*Math.cos(theta));
    }while(occupied.some(([a,b])=>Math.hypot(x-a,y-b)<17)&&t<400);
    occupied.push([x,y]);
    return {...s,x,y,rotation:normalizedAngle(theta*180/Math.PI)};
  });
}

/** The width of the narrowest angular arc containing the off-center marks. */
export function arcSpan(stitches,center) {
  const tau=Math.PI*2;
  const angles=stitches.filter(s=>s.type!=='mr'&&Math.hypot(s.x-center.x,s.y-center.y)>=4)
    .map(s=>(Math.atan2(s.x-center.x,center.y-s.y)+tau)%tau).sort((a,b)=>a-b);
  if(angles.length<2)return 0;
  let gap=angles[0]+tau-angles.at(-1);
  for(let i=1;i<angles.length;i++)gap=Math.max(gap,angles[i]-angles[i-1]);
  return tau-gap;
}
/** Re-layout a whole repeated sequence without changing stitch identity or the centre. */
export function spreadRing(stitches,center,direction,initialRadius){
  const ring=stitches.filter(s=>s.type!=='mr');
  if(!ring.length)return stitches;
  const radius=Math.max(initialRadius||28,ring.length>1?24/(2*Math.sin(Math.PI/ring.length)):28);
  const a=Math.atan2(ring[0].x-center.x,center.y-ring[0].y);
  const sign=direction==='ccw'?-1:1;
  let i=0;
  return stitches.map(s=>{
    if(s.type==='mr')return s;
    const t=a+sign*(Math.PI*2*i++/ring.length);
    return {...s,x:clean(center.x+radius*Math.sin(t)),y:clean(center.y-radius*Math.cos(t)),rotation:normalizedAngle(t*180/Math.PI)};
  });
}
