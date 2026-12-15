export const clean = n => Math.round(n*100)/100;
export const normalizedAngle = n => ((Number(n)||0)%360+360)%360;
export function ringCentre(project){
  const marks=project.rows.flatMap(r=>r.stitches.filter(s=>s.type==='mr'));
  return marks.length===1 ? {x:marks[0].x,y:marks[0].y} : {x:0,y:0};
}

// Check centre spacing, not just equality: snapping or rounding can leave two
// visually identical symbols a fraction of a unit apart. Same gap as the brush.
function positions(stitches, gap=15) {
  const cells=new Map();
  const cell=n=>Math.floor(n/gap);
  function add(s) {
    const key=cell(s.x)+':'+cell(s.y);
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(s);
  }
  function occupied(x,y) {
    const cx=cell(x),cy=cell(y);
    for(let i=cx-1;i<=cx+1;i++)for(let j=cy-1;j<=cy+1;j++){
      if(cells.get(i+':'+j)?.some(s=>Math.hypot(s.x-x,s.y-y)<gap))return true;
    }
    return false;
  }
  stitches.forEach(add);
  return {add,occupied};
}

/** Reflect the selected centres about their own vertical midline, never the
 * page origin or individual rows. Keep IDs and working order untouched. */
export function mirrorHorizontal(stitches, project) {
  if (!stitches.length) return [];
  const xs=stitches.map(s=>s.x);
  const left=Math.min(...xs), right=Math.max(...xs);
  // Avoid floating point drift when mirroring twice. Keep finer imported
  // coordinates instead of rounding them to the editor's placement grid.
  const tidy=n=>Math.round(n*1e9)/1e9;
  const roundX=xs.every(x=>tidy(x)===x);
  const result=stitches.map(s=>{
    const x=s.x===left ? right : s.x===right ? left : left+right-s.x;
    // SVG uses translate · rotate · local flip. Reflecting in page space
    // reverses the turn too. Post hooks encode stitch type, not handedness.
    const angle=normalizedAngle(-s.rotation);
    return {...s, x:roundX ? tidy(x) : x,
      rotation:tidy(s.rotation)===s.rotation ? tidy(angle)%360 : angle,
      flip:s.type==='fpdc'||s.type==='bpdc' ? false : !s.flip};
  });
  if (project && left!==right) {
    const selected=new Set(stitches.map(s=>s.id));
    const others=project.rows.flatMap(r=>r.stitches.filter(s=>!selected.has(s.id)));
    // Unlike a paste, a mirror may preserve deliberately tight spacing or
    // stacked marks. Reject only a newly covered centre, up to float error.
    const fixed=positions(others,1e-8), original=positions(stitches,1e-8);
    if(result.some(s=>fixed.occupied(s.x,s.y)&&!original.occupied(s.x,s.y)))
      throw new Error('Mirroring would cover another symbol. Move it or include it in the selection.');
  }
  return result;
}

/** Translate the entire clipboard as a unit. Never shift the clipboard itself,
 * consume IDs on failed attempts, or place a paste over a different row. */
export function safePaste(source,project,newId,offset=20) {
  const index=positions(project.rows.flatMap(r=>r.stitches));
  // Keep the familiar diagonal for successive pastes; try other nearby
  // directions if that path is full. Do not silently jump across the chart.
  for(const [dx,dy] of [[1,1],[-1,1],[1,-1],[-1,-1],[0,1],[1,0],[0,-1],[-1,0]]){
    for(let step=1;step<=12;step++){
      const x=dx*offset*step,y=dy*offset*step;
      if(source.some(s=>index.occupied(clean(s.x+x),clean(s.y+y))))continue;
      return source.map(s=>({...s,id:newId(),x:clean(s.x+x),y:clean(s.y+y)}));
    }
  }
  throw new Error('No free space to paste nearby. Move the symbols or select a smaller group.');
}

const noRoom='This layout would overlap another row. Use fewer symbols or add a new row instead.';
/** Checking pairwise distances alone misses a ring that completely jumps
 * across its neighbour. Bound the candidate by all occupied inner/outer rows.
 * The unique magic ring is a centre, not an occupied radial band. */
export function guardRoundLayout(project,index,candidates,reason=noRoom) {
  const c=ringCentre(project);
  const radius=s=>Math.hypot(s.x-c.x,s.y-c.y);
  const anchor=s=>s.type==='mr'&&s.x===c.x&&s.y===c.y;
  let lower=-Infinity,upper=Infinity;
  project.rows.forEach((r,i)=>{
    if(i===index)return;
    for(const s of r.stitches){
      if(anchor(s))continue;
      if(i<index)lower=Math.max(lower,radius(s)+17);
      else upper=Math.min(upper,radius(s)-17);
    }
  });
  for(const s of candidates){
    if(anchor(s))continue;
    const distance=radius(s);
    if(distance<lower||distance>upper)throw new Error(reason);
  }
}

/** Only test the affected symbols. Previously authored positions are never
 * reflowed just to make a repeat fit. The caller commits the draft on success. */
export function guardRepeat(project,row,added,existing) {
  const rounds=project.mode==='rounds';
  const index=project.rows.indexOf(row);
  if(rounds)guardRoundLayout(project,index,added,
    'This repeat would cross another round. Choose fewer repeats or use an outer round.');
  const occupied=positions([...existing,...project.rows.flatMap((r,i)=>i===index?[]:r.stitches)]);
  for(const s of added) {
    if(occupied.occupied(s.x,s.y))throw new Error(rounds
      ? 'A repeated symbol would overlap. Select a smaller or wider-spaced sector.'
      : 'This repeat would overlap other symbols. Make space at the end of the row.');
    occupied.add(s);
  }
}

export function repeated(source,project,direction,total,newId){
  if (!Number.isInteger(total)||total<2||total>36) throw new RangeError('Choose 2–36 total repeats.');
  if (!source.length) return [];
  const center=ringCentre(project);
  const sx=source.map(s=>s.x);
  const span=Math.max(...sx)-Math.min(...sx)+30;
  // Copies append in working order. A selection in the middle of a flat row
  // must start beyond the whole row, not directly on the next unselected mark.
  let shift=0;
  if(project.mode==='rows'){
    const first=source[0];
    const row=project.rows.find(r=>r.stitches.some(s=>s===first||(first.id!=null&&s.id===first.id)));
    const edge=direction==='rtl'?Math.min:Math.max;
    if(row)shift=edge(...row.stitches.map(s=>s.x))-edge(...sx);
  }
  const out=[];
  for(let i=1;i<total;i++){
    const t=(direction==='ccw'?-1:1)*2*Math.PI*i/total, cos=Math.cos(t),sin=Math.sin(t);
    for(const s of source){
      const x=s.x-center.x,y=s.y-center.y;
      if(project.mode==='rounds'&&(s.type==='mr'||Math.hypot(x,y)<4))continue;
      out.push({...s,id:newId(),x:project.mode==='rounds'?clean(center.x+x*cos-y*sin):clean(s.x+shift+(direction==='rtl'?-span:span)*i),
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
  const occupied=positions(existing,17);
  const result=added.map(s=>{
    let x,y,t=0;
    do{
      theta+=sign*(26/radius);
      if(++t%30===0)radius+=15;
      x=clean(center.x+radius*Math.sin(theta));y=clean(center.y-radius*Math.cos(theta));
    }while(occupied.occupied(x,y)&&t<400);
    if(t===400&&occupied.occupied(x,y))throw new Error(noRoom);
    occupied.add({x,y});
    return {...s,x,y,rotation:normalizedAngle(theta*180/Math.PI)};
  });
  if(rowIndex<project.rows.length-1)guardRoundLayout(project,rowIndex,result);
  return result;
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
