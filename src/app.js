import {PALETTE, newProject, validateProject, template, summarizeRow, layoutRow, uid, clone, makeStitch, parseSequence} from './model.js?v=0.1.1';
import {glyph, renderCanvas, screenPoint, renderSvgMarkup} from './canvas.js?v=0.1.1';
import {createLibrary, parseProject, downloadJson, downloadSvg, downloadPng} from './io.js?v=0.1.1';
import {ringCentre,repeated,appendPositions,arcSpan,spreadRing} from './editor-ops.js?v=0.1.1';
import {getLocale,initLocale,t} from './i18n.js?v=0.1.1';
initLocale();

const $ = id => document.getElementById(id);
const on = (id,event,handler) => $(id)?.addEventListener(event,handler);
const button = (id,handler) => on(id,'click',handler);
const svg=$('canvas');
const params = new URLSearchParams(location.search);
const E2E = params.has('test');
const LIMIT=1500;
const DEFAULT_COLOR='#263e4d';
const message = (text,error=false) => {
  if (!$('status')) return;
  $('status').textContent=t(text);
  $('status').dataset.state=error?'error':'ok';
};
const assert = (flag,msg) => {if(!flag) throw new Error(msg);};
const limited = str => String(str||'').trim().slice(0,120);
const checkbox=(id,fallback)=>{const a=$(id);return a&&'checked' in a?a.checked:fallback;};
const rootId=(r)=>r?.id??null;
const paletteById=new Map(PALETTE.map(p=>[p.id,p]));
const defaultType=paletteById.has('sc')?'sc':PALETTE[0].id;
const rotation=r=>((Number(r)||0)%360+360)%360;
const tidy=n=>Math.round(n*100)/100;

let library, db, storageIssue='';
try {
  library=createLibrary();
  db=library.load();
} catch (e) {
  db={activeId:null,projects:[]};
  storageIssue=e.message||'Local storage could not be opened.';
}
if(!db || !Array.isArray(db.projects)) db={activeId:null,projects:[]};
const initial=(kind='granny')=>validateProject(template(kind,getLocale()));
let pitem=db.projects.find(x=>x.id===db.activeId)??db.projects[0];
const initialLibraryEmpty=!pitem;
if(!pitem) {
  pitem={id:uid(),updatedAt:new Date().toISOString(),project:initial()};
  db.projects.push(pitem);
}
db.activeId=pitem.id;
const READ_KEY='hosttik.crochet-v2.read-progress.v1';
function readingMark(entry) {
  try {
    const saved=JSON.parse(localStorage.getItem(READ_KEY)||'{}');
    if(saved && typeof saved==='object' && Object.hasOwn(saved,entry.id)
      && entry.project.rows.some(r=>r.id===saved[entry.id]))return saved[entry.id];
  } catch { /* optional bookmark, separate from chart autosave */ }
  return null;
}
function rememberReadingMark(){
  try {
    const saved=JSON.parse(localStorage.getItem(READ_KEY)||'{}');
    const markers=Object.create(null);
    for(const entry of db.projects){
      if(entry.id===pitem.id)markers[entry.id]=activeRowId;
      else if(saved && typeof saved==='object' && Object.hasOwn(saved,entry.id)
        && entry.project.rows.some(r=>r.id===saved[entry.id]))markers[entry.id]=saved[entry.id];
    }
    localStorage.setItem(READ_KEY,JSON.stringify(markers));
  } catch { /* optional bookmark, chart exports remain available */ }
}
let project=pitem.project, activeRowId=readingMark(pitem)||rootId(project.rows[0]), selected=new Set();
let tool='select', type=defaultType, color=DEFAULT_COLOR;
let grid=checkbox('grid',true), guides=checkbox('guides',true), snap=true;
let zoom=1, autoFit=true, pan={x:0,y:0}, history=[], future=[], clip=null, gesture=null, pendingFrame=0;
let readMode=false, staleSave=false, textDraft=null, textTimer=0;
const canvasState=()=>({activeRowId,selectedIds:[...selected],grid,guides,zoom,pan,tool,readMode,center:ringCentre(project),highlightRow:checkbox('row-highlight',true),
  preview:gesture?.kind==='drag'&&gesture.moved?{ids:[...selected],dx:gesture.dx,dy:gesture.dy}:null,
  box:gesture?.kind==='box'&&gesture.moved?{x:Math.min(gesture.p.x,gesture.q.x),y:Math.min(gesture.p.y,gesture.q.y),width:Math.abs(gesture.p.x-gesture.q.x),height:Math.abs(gesture.p.y-gesture.q.y)}:null});
const row=()=>project.rows.find(x=>x.id===activeRowId)??project.rows[0];
const count=()=>project.rows.reduce((a,r)=>a+r.stitches.length,0);
const allStitches=()=>project.rows.flatMap(r=>r.stitches);
const current=()=>allStitches().filter(s=>selected.has(s.id));
const snapPoint=({x,y})=>snap?{x:Math.round(x/10)*10,y:Math.round(y/10)*10}:{x:tidy(x),y:tidy(y)};
const clock=()=>new Date().toISOString();
const setButton=(id,active)=>{const e=$(id);if(e)e.disabled=!active;};
const showError=(e)=>message(t(e?.message||String(e)),true);
function save(label='Saved on this device') {
  pitem.project=project; pitem.updatedAt=clock();db.activeId=pitem.id;
  if(storageIssue){staleSave=true;message(t('Not saved: {reason} Download a project file to keep your work.',{reason:t(storageIssue)}),true);return false;}
  try {library.save(db);staleSave=false;message(label);return true;}
  catch(e){staleSave=true;message(t('Not saved: {reason}',{reason:e.message}),true);return false;}
}
const snapshot=()=>({project:clone(project),activeRowId,selected:[...selected]});
function flushText(){
  if(!textDraft)return;
  clearTimeout(textTimer);textTimer=0;
  const before=textDraft;textDraft=null;history.push(before);if(history.length>60)history.shift();future=[];
  setButton('undo',!readMode);setButton('redo',false);save('Saved text changes');
}
function draftText(field,write){
  on(field,'input',e=>{
    if(readMode)return;
    const before=textDraft||snapshot();
    try{write(e.target.value);textDraft=before;}
    catch(error){showError(error);return;}
    clearTimeout(textTimer);textTimer=setTimeout(flushText,220);
  });
  on(field,'blur',()=>{flushText();syncInfo();});
}
function restore(x){project=x.project;activeRowId=x.activeRowId;selected=new Set(x.selected);sync();}
function apply(label,fn) {
  if(readMode)return;
  try {
    flushText();
    const before=snapshot(), draft=clone(project);
    const result=fn(draft);
    if(result===false)return;
    project=validateProject(draft);
    if(result?.rowId)activeRowId=result.rowId;
    if(result?.selection)selected=new Set(result.selection);
    history.push(before);if(history.length>60)history.shift();future=[];
    sync();save(label);
  } catch(e){showError(e);}
}
function undo(){flushText();if(!history.length)return;future.push(snapshot());restore(history.pop());save('Undid last change');}
function redo(){flushText();if(!future.length)return;history.push(snapshot());restore(future.pop());save('Redid last change');}
function requestCanvas() {
  if($('zoom-level'))$('zoom-level').textContent=Math.round(zoom*100)+'%';
  if(!pendingFrame)pendingFrame=requestAnimationFrame(()=>{pendingFrame=0;renderCanvas(svg,project,canvasState());});
}
function listProjects() {
  if(!$('project-list'))return;
  const opts=db.projects.map(i=>new Option(i.project.title||'Untitled chart',i.id,false,i.id===pitem.id));
  $('project-list').replaceChildren(...opts);
}
function helpText() {
  return readMode?'Read mode: focus a row or round. Use Prev / Next to advance.':(tool==='draw'?'Click or tap to place a stitch. Escape returns to Select.':tool==='pan'?'Drag to move around the chart.':'Drag a stitch to move it. Shift+click or drag an empty area to select multiple stitches.');
}
function setTool(nextTool){
  if(readMode&&nextTool!=='pan')return;
  tool=nextTool;
  for(const node of document.querySelectorAll('[data-tool]'))node.setAttribute('aria-pressed',String(node.dataset.tool===nextTool));
  if($('tips'))$('tips').textContent=t(helpText());
  svg.dataset.tool=nextTool;requestCanvas();
}
function chooseColor(newColor) {
  color=newColor;
  if(selected.size&&!readMode)apply('Colour updated',p=>{for(const r of p.rows) for(const s of r.stitches) if(selected.has(s.id))s.color=color;});
  else refreshSelection();
}
function refreshSelection(){
  const picked=current();
  if($('selection-status'))$('selection-status').textContent=picked.length?t('{count} selected',{count:picked.length}):t('No selection');
  for(const id of ['rotate-left','rotate-right','delete-selection','duplicate-selection','clear-selection'])setButton(id,!!picked.length&&!readMode);
  setButton('flip',!readMode&&picked.some(s=>!['fpdc','bpdc'].includes(s.type)));
  if(picked.length===1 && $('color'))$('color').value=picked[0].color;
  else if($('color'))$('color').value=color;
}
function makeButton(text,action){
  const btn=document.createElement('button');btn.type='button';btn.textContent=text;btn.addEventListener('click',action);return btn;
}
function syncInfo() {
  const active=row();
  if(project.rows.some(r=>r.id===activeRowId)===false)activeRowId=active.id;
  const valid=new Set(allStitches().map(s=>s.id));selected=new Set([...selected].filter(id=>valid.has(id)));
  if($('project-title')&&document.activeElement!==$('project-title'))$('project-title').value=project.title;
  if($('project-mode'))$('project-mode').value=project.mode;
  if($('row-name')&&document.activeElement!==$('row-name'))$('row-name').value=active.name;
  if($('row-note')&&document.activeElement!==$('row-note'))$('row-note').value=active.note;
  if($('row-direction')){
    for(const option of $('row-direction').options)option.disabled=project.mode==='rounds'?!['cw','ccw'].includes(option.value):!['rtl','ltr'].includes(option.value);
    $('row-direction').value=active.direction; $('row-direction').disabled=readMode;
  }
  for(const id of ['project-title','row-name','row-note','row-insert'])if($(id))$(id).readOnly=readMode;
  if($('project-mode'))$('project-mode').disabled=readMode;
  if($('stitch-count'))$('stitch-count').textContent=t('{count} symbols',{count:count()});
  const stats=summarizeRow(active,getLocale());
  if($('row-summary')){
    const name=document.createElement('strong');name.textContent=stats.written||t('This row has no symbols yet.');
    const line=document.createElement('small');line.textContent=t('{count} symbols · {inputs} bases / {outputs} worked (estimate)',stats);
    $('row-summary').replaceChildren(name,line);
  }
  if($('rows')){
    const list=$('rows');
    const old=new Map([...list.children].map(b=>[b.dataset.rowId,b]));
    project.rows.forEach((r,i)=>{
      const name=r.name||(t(project.mode==='rounds'?'Round':'Row')+' '+(i+1));
      let b=old.get(r.id);
      if(!b){
        b=makeButton('',()=>chooseRow(r.id));b.dataset.rowId=r.id;b.className='row-item';
        b.append(document.createElement('span'),document.createElement('small'));
      }
      b.firstElementChild.textContent=name;
      b.lastElementChild.textContent=String(r.stitches.length);
      b.lastElementChild.title=t('{count} symbols',{count:r.stitches.length});
      b.setAttribute('aria-current',r.id===activeRowId?'true':'false');old.delete(r.id);
      if(list.children[i]!==b)list.insertBefore(b,list.children[i]??null);
    });
    for(const obsolete of old.values())obsolete.remove();
  }
  if($('legend')){
    const types=new Set(allStitches().map(s=>s.type));
    $('legend').replaceChildren(...PALETTE.filter(p=>types.has(p.id)).map(p=>{
      const li=document.createElement('li');
      const badge=document.createElement('span');
      badge.innerHTML='<svg viewBox="-16 -16 32 32" width="23" height="23" aria-hidden="true">'+glyph(p.id)+'</svg>';
      li.append(badge,document.createTextNode(getLocale()==='ru'?(p.abbrRu||p.abbr)+' · '+(p.labelRu||p.label):p.abbr+' · '+p.label+(p.abbrRu?' / '+p.abbrRu:'')));
      return li;
    }));
  }
  refreshSelection();listProjects();
  setButton('undo',history.length>0&&!readMode);setButton('redo',future.length>0&&!readMode);
  setButton('remove-row',project.rows.length>1&&!readMode);setButton('row-copy',!readMode);
  const rowIndex=project.rows.findIndex(r=>r.id===activeRowId);
  if($('read-current'))$('read-current').textContent=(rowIndex+1)+' / '+project.rows.length;
  setButton('read-prev',rowIndex>0);
  setButton('read-next',rowIndex<project.rows.length-1);
  if($('tips'))$('tips').textContent=t(helpText());
}
function sync(){syncInfo();requestCanvas();}
function chooseRow(id){flushText();activeRowId=id;selected.clear();if(readMode)rememberReadingMark();sync();
  const list=$('rows'), item=[...(list?.children||[])].find(el=>el.dataset.rowId===id);
  if(item && list.clientHeight<list.scrollHeight){
    const y=item.getBoundingClientRect(), l=list.getBoundingClientRect();
    if(y.top<l.top)list.scrollTop-=l.top-y.top;
    else if(y.bottom>l.bottom)list.scrollTop+=y.bottom-l.bottom;
  }
}
function switchProject(it){
  if(!it||it.id===pitem.id)return;
  flushText();
  pitem.project=project; pitem=it; project=it.project; activeRowId=readingMark(it)||rootId(project.rows[0]);
  selected.clear();history=[];future=[];readMode=false;document.body.classList.remove('read-mode');$('read-mode')?.setAttribute('aria-pressed','false');
  setTool('select');fit();sync();$('projects-panel')?.hidePopover?.();save(t('Opened {title}',{title:project.title||t('Untitled chart')}));
}
function addProject(p,label){
  if(db.projects.length>=30){message('This browser library already has 30 charts. Export a backup and remove a chart before adding another.',true);return;}
  const entry={id:uid(),updatedAt:clock(),project:validateProject(p)};
  db.projects.push(entry);switchProject(entry);save(label);
}
function removeProject() {
  if(!window.confirm(t('Delete “{title}” from this browser? Export a backup first if you need it.',{title:project.title})))return;
  const keep=db.projects.filter(i=>i.id!==pitem.id);
  if(!keep.length)keep.push({id:uid(),updatedAt:clock(),project:initial('blank')});
  db.projects=keep;switchProject(keep[0]);save('Removed the chart from this browser');
}
function linearY(p,i) {
  const upto=p.rows.slice(0,i);
  for(let j=upto.length-1;j>=0;j--)
    if(upto[j].stitches.length)return Math.min(...upto[j].stitches.map(a=>a.y))-30*(i-j);
  const ahead=p.rows.slice(i+1);
  for(let j=0;j<ahead.length;j++)
    if(ahead[j].stitches.length)return Math.max(...ahead[j].stitches.map(a=>a.y))+30*(j+1);
  return -i*30;
}
function arrangeOne(p,r,i) {
  const a=layoutRow(r,p.mode,i,p.rows.length,p.rows.slice(0,i));
  if(p.mode==='rows'){
    const y=linearY(p,i);a.stitches=a.stitches.map(s=>({...s,y}));
  }
  return a;
}
function newRow(p,source){
  assert(p.rows.length<100,'A chart can have up to 100 rows or rounds.');
  const i=p.rows.length;
  const n=source?clone(source):{name:'',note:'',stitches:[]};
  const prefix=t(p.mode==='rounds'?'Round':'Row')+' ';
  let label=i+1;while(p.rows.some(v=>v.name===prefix+label))label++;
  n.id=uid();n.name=prefix+label;
  n.direction=p.mode==='rounds'?(p.rows.at(-1)?.direction||'ccw'):p.rows.at(-1)?.direction==='rtl'?'ltr':'rtl';
  if(source){
    const c=ringCentre(p), targetY=linearY(p,i), sy=source.stitches[0]?.y||0;
    const priorRadius=Math.max(0,...p.rows.flatMap(v=>v.stitches.map(a=>Math.hypot(a.x-c.x,a.y-c.y))));
    const originalRadius=Math.max(0,...source.stitches.map(a=>Math.hypot(a.x-c.x,a.y-c.y)));
    n.stitches=n.stitches.filter(s=>s.type!=='mr').map(s=>{
      const x=s.x-c.x,y=s.y-c.y,radius=Math.hypot(x,y),scale=radius>4?(radius+priorRadius-originalRadius+30)/radius:1;
      return {...s,id:uid(),x:p.mode==='rounds'?tidy(c.x+x*scale):s.x,y:p.mode==='rounds'?tidy(c.y+y*scale):tidy(targetY+s.y-sy)};
    });
    assert(count()+n.stitches.length<=LIMIT,t('This would exceed {limit} symbols.',{limit:LIMIT}));
  }
  p.rows.push(n);
  return {rowId:n.id,selection:[]};
}
function chartZoom(factor,center){
  autoFit=false;
  if(center){
    const c=screenPoint(svg,center.clientX,center.clientY);
    const next=Math.max(.01,Math.min(9,zoom*factor));
    const ratio=zoom/next;
    pan={x:c.x-(c.x-pan.x)*ratio,y:c.y-(c.y-pan.y)*ratio};zoom=next;
  } else zoom=Math.max(.01,Math.min(9,zoom*factor));
  requestCanvas();
}
function fit(){
  autoFit=true;
  const s=allStitches();
  if(!s.length){zoom=1;pan={x:0,y:0};requestCanvas();return;}
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for(const a of s){x0=Math.min(x0,a.x);x1=Math.max(x1,a.x);y0=Math.min(y0,a.y);y1=Math.max(y1,a.y);}
  pan={x:(x0+x1)/2,y:(y0+y1)/2};
  const w=svg.clientWidth||900,h=svg.clientHeight||650;
  const unit=Math.min(w/900,h/650);
  const raw=Math.min(w/(x1-x0+66),h/(y1-y0+66))/unit;
  zoom=Math.max(.01,Math.min(3,raw));
  requestCanvas();
}
function insertAt(point) {
  if(readMode)return;
  const p=snapPoint(point);
  if(row().stitches.some(s=>s.x===p.x&&s.y===p.y)){message('There is already a stitch here. Turn off snap or use Select to move it.');return;}
  apply(t('Added {stitch}',{stitch:getLocale()==='ru'?paletteById.get(type)?.labelRu:paletteById.get(type)?.label}),pj=>{
    assert(count()<LIMIT,t('This chart has reached {limit} symbols.',{limit:LIMIT}));
    const r=pj.rows.find(r=>r.id===activeRowId)??pj.rows[0];
    const centre=ringCentre(pj);
    const angle=pj.mode==='rounds'&&type!=='mr'?Math.atan2(p.x-centre.x,centre.y-p.y)*180/Math.PI:0;
    const s=makeStitch(type,p.x,p.y,{color,rotation:rotation(angle)});
    r.stitches.push(s);return{selection:[s.id]};
  });
}
function editSelected(label,changer){
  if(!selected.size||readMode)return;
  apply(label,p=>{for(const r of p.rows)for(const s of r.stitches)if(selected.has(s.id))changer(s,r);});
}
function deleteSelected(){
  if(!selected.size||readMode)return;
  apply('Removed selected symbols',p=>{for(const r of p.rows)r.stitches=r.stitches.filter(s=>!selected.has(s.id));return {selection:[]};});
}
function copySelected(){const a=current();if(!a.length)return;clip=clone(a);message(t('Copied {count} symbols',{count:a.length}));}
function pasteSelected(offset=20){
  if(!clip?.length||readMode)return;
  const c=clip;
  apply(t('Pasted {count} symbols',{count:c.length}),p=>{
    assert(count()+c.length<=LIMIT,t('This would exceed {limit} symbols.',{limit:LIMIT}));
    const target=p.rows.find(r=>r.id===activeRowId)??p.rows[0];
    const added=c.map(s=>({...s,id:uid(),x:tidy(s.x+offset),y:tidy(s.y+offset)}));
    target.stitches.push(...added);
    return {selection:added.map(s=>s.id)};
  });
}
function groupRepeat(){
  if(readMode)return;
  const n=Number($('repeat-count')?.value);
  if(!Number.isInteger(n)||n<2||n>36){message('Enter a total of 2–36 repeats, including the original.',true);return;}
  const source=current().length?current():row().stitches;
  if(!source.length){message('Select some symbols or add stitches to the active row first.',true);return;}
  const sources=source.filter(s=>s.type!=='mr'); // the origin marker is not a sector
  if(!sources.length){message('Select the sector to repeat, not just its central ring.',true);return;}
  if (new Set(source.map(s=>project.rows.find(r=>r.stitches.some(a=>a.id===s.id))?.id)).size>1){
    message('Select a single row or round before repeating its sector.',true);return;
  }
  apply(t('Created {count} total repeats',{count:n}),p=>{
    const ids=new Set(source.map(s=>s.id));
    const r=p.rows.find(r=>r.stitches.some(s=>ids.has(s.id)))??p.rows.find(r=>r.id===activeRowId)??p.rows[0];
    const centre=ringCentre(p);
    const distribute=p.mode==='rounds'&&arcSpan(sources,centre)>=Math.PI*2/n-1e-4;
    if(distribute){
      assert(r.stitches.every(a=>a.type==='mr'||ids.has(a.id)),
        'This selection is wider than one repeat sector. Select a smaller sector or repeat the whole round.');
      const copies=[];
      for(let i=1;i<n;i++)for(const a of sources)copies.push({...a,id:uid()});
      assert(count()+copies.length<=LIMIT,t('This would exceed {limit} symbols.',{limit:LIMIT}));
      const radius=Math.max(28,...sources.map(a=>Math.hypot(a.x-centre.x,a.y-centre.y)),...p.rows.slice(0,p.rows.indexOf(r)).flatMap(v=>v.stitches.filter(a=>a.type!=='mr').map(a=>Math.hypot(a.x-centre.x,a.y-centre.y)+30)));
      r.stitches=spreadRing([...r.stitches,...copies],centre,r.direction,radius);
    }else{
      const added=repeated(sources,p,r.direction,n,uid);
      assert(added.length>0,'Choose an off-centre sector to repeat.');
      assert(count()+added.length<=LIMIT,t('This would exceed {limit} symbols.',{limit:LIMIT}));
      if(p.mode==='rounds'){
        const seen=[...r.stitches];
        for(const a of added){
          assert(!seen.some(b=>Math.hypot(a.x-b.x,a.y-b.y)<8),'A repeated symbol would overlap. Select a smaller or wider-spaced sector.');
          seen.push(a);
        }
      }
      r.stitches.push(...added);
    }
    return {rowId:r.id,selection:[]};
  });
  fit();
}
function insertSequence(){
  if(readMode)return;
  try {
    const arr=parseSequence($('row-insert')?.value||'');
    assert(arr.length>0,'Enter a sequence, for example [dc, ch] x 3.');
    apply(t('Added {count} symbols from sequence',{count:arr.length}),p=>{
      assert(count()+arr.length<=LIMIT,t('This would exceed {limit} symbols.',{limit:LIMIT}));
      const i=p.rows.findIndex(r=>r.id===activeRowId), r=p.rows[Math.max(0,i)];
      const list=arr.map(t=>makeStitch(t,0,0,{color}));
      if(r.stitches.length)r.stitches.push(...appendPositions(r.stitches,list,p,r.direction,Math.max(0,i)));
      else {r.stitches.push(...list);p.rows[Math.max(0,i)]=arrangeOne(p,r,Math.max(0,i));}
      return {selection:list.map(a=>a.id)};
    });
    if($('row-insert'))$('row-insert').value='';
  } catch(e){showError(e);}
}
function showRead(){
  readMode=!readMode;document.body.classList.toggle('read-mode',readMode);
  $('read-mode')?.setAttribute('aria-pressed',String(readMode));
  if(readMode){activeRowId=readingMark(pitem)||activeRowId;selected.clear();rememberReadingMark();setTool('pan');window.scrollTo(0,0);}
  else setTool('select');
  fit();sync();
}
function moveRow(delta) {
  const i=project.rows.findIndex(r=>r.id===activeRowId)+delta;
  if(project.rows[i])chooseRow(project.rows[i].id);
}
function pointerDown(e){
  if(e.button!==0&&e.button!==1)return;
  flushText();
  svg.focus({preventScroll:true});
  const point=screenPoint(svg,e.clientX,e.clientY);
  if(!point||!Number.isFinite(point.x))return;
  const target=e.target.closest?.('[data-stitch-id]')?.getAttribute('data-stitch-id');
  if(tool==='draw'&&e.button===0&&!readMode) {
    if(target&&e.shiftKey){apply('Replaced stitch',p=>{for(const r of p.rows){const s=r.stitches.find(s=>s.id===target);if(s){s.type=type;return{rowId:r.id,selection:[s.id]};}}});}
    else if(target)message('This position is occupied. Shift+click replaces the symbol.');
    else insertAt(point);e.preventDefault();return;
  }
  let kind;
  if(tool==='pan'||e.button===1||readMode)kind='pan';
  else if(target) {
    const own=project.rows.find(r=>r.stitches.some(s=>s.id===target));
    if(own)activeRowId=own.id;
    if(e.shiftKey&&selected.has(target)){selected.delete(target);sync();return;}
    if(e.shiftKey)selected.add(target);
    else if(!selected.has(target))selected=new Set([target]);
    kind='drag';sync();
  } else {
    if(!e.shiftKey)selected.clear();
    kind='box';sync();
  }
  gesture={kind,p:point,q:point,dx:0,dy:0,screenX:e.clientX,screenY:e.clientY,pan:{...pan},pointerId:e.pointerId,moved:false};
  svg.setPointerCapture?.(e.pointerId);e.preventDefault();
}
function pointerMove(e) {
  const g=gesture;if(!g||e.pointerId!==g.pointerId)return;
  if(!g.moved&&Math.hypot(e.clientX-g.screenX,e.clientY-g.screenY)<4)return;
  g.moved=true;
  const p=screenPoint(svg,e.clientX,e.clientY);
  if(g.kind==='pan'){
    autoFit=false;
    // CTM may have changed since the preceding frame. Recover the delta from the original client point.
    const a=screenPoint(svg,g.screenX,g.screenY);
    pan={x:g.pan.x-(p.x-a.x),y:g.pan.y-(p.y-a.y)};
  } else if (g.kind==='drag') {
    const delta=snapPoint({x:p.x-g.p.x,y:p.y-g.p.y});
    g.dx=delta.x;g.dy=delta.y;
  } else g.q=p;
  requestCanvas();
}
function pointerUp(e,cancel=false) {
  if(!gesture||e.pointerId!==gesture.pointerId)return;
  const g=gesture;gesture=null;
  if(!cancel&&g.moved&&g.kind==='drag'&&(g.dx||g.dy))editSelected('Moved selected symbols',s=>{s.x=tidy(s.x+g.dx);s.y=tidy(s.y+g.dy);});
  if(!cancel&&g.moved&&g.kind==='box'){
    for(const s of allStitches())if(s.x>=Math.min(g.p.x,g.q.x)&&s.x<=Math.max(g.p.x,g.q.x)&&s.y>=Math.min(g.p.y,g.q.y)&&s.y<=Math.max(g.p.y,g.q.y))selected.add(s.id);
    sync();
  }
  requestCanvas();
}
function key(e) {
  const el=e.target,k=e.key.toLowerCase(), mod=e.ctrlKey||e.metaKey;
  if(mod&&k==='s'){e.preventDefault();flushText();try{downloadJson(project);}catch(ex){showError(ex);}return;}
  if(el?.closest?.('input, textarea, select, [contenteditable], [role="dialog"]'))return;
  if(mod&&k==='z'){e.preventDefault();if(!readMode)(e.shiftKey?redo:undo)();}
  else if(mod&&k==='y'){e.preventDefault();if(!readMode)redo();}
  else if(mod&&k==='c'){if(selected.size){e.preventDefault();copySelected();}}
  else if(mod&&k==='v'){if(clip){e.preventDefault();pasteSelected();}}
  else if(mod&&k==='a'&&document.activeElement===svg){e.preventDefault();selected=new Set(row().stitches.map(s=>s.id));sync();}
  else if((k==='delete'||k==='backspace')&&selected.size&&!readMode){e.preventDefault();deleteSelected();}
  else if(k==='escape'){selected.clear();setTool('select');sync();}
  else if(!mod&&k==='v')setTool('select');
  else if(!mod&&k==='b')setTool('draw');
  else if(!mod&&k==='h')setTool('pan');
  else if(!mod&&(/^(arrowleft|arrowright|arrowup|arrowdown)$/).test(k)){
    if(readMode){e.preventDefault();moveRow(k==='arrowleft'||k==='arrowup'?-1:1);}
    else if(selected.size){const d=e.shiftKey?10:1;const dx=k==='arrowleft'?-d:k==='arrowright'?d:0,dy=k==='arrowup'?-d:k==='arrowdown'?d:0;e.preventDefault();editSelected('Nudged selected symbols',s=>{s.x+=dx;s.y+=dy;});}
  }
}
function initPalette(){
  if(!$('palette'))return;
  $('palette').replaceChildren(...PALETTE.filter(p=>p.id!=='spacer').map(p=>{
    const b=makeButton('',e=>{
      const chosen=e.currentTarget;
      type=p.id;
      for(const el of $('palette').querySelectorAll('button'))el.setAttribute('aria-pressed',String(el===chosen));
      if(selected.size&&tool==='select')editSelected('Replaced selected symbols',s=>{s.type=p.id;});
      else setTool('draw');
    });
    const name=getLocale()==='ru'?(p.labelRu||p.label):p.label;
    const abbr=getLocale()==='ru'?(p.abbrRu||p.abbr):p.abbr;
    b.className='stitch-button';b.dataset.type=p.id;b.title=name+' ('+abbr+')';
    b.setAttribute('aria-label',name);
    b.setAttribute('aria-pressed',String(p.id===type));const ic=document.createElement('span');
    ic.innerHTML='<svg viewBox="-17 -17 34 34" width="31" height="31" aria-hidden="true">'+glyph(p.id)+'</svg>';
    const lbl=document.createElement('span');lbl.textContent=abbr;b.append(ic.firstElementChild,lbl);
    return b;
  }));
}
function renderPrint(){
  flushText();
  const target=document.getElementById('print-output')??document.body.appendChild(Object.assign(document.createElement('section'),{id:'print-output'}));
  const markup=renderSvgMarkup(project,{legend:true,title:false,lang:getLocale()});
  const xml=new DOMParser().parseFromString(markup,'image/svg+xml');
  if(xml.querySelector('parsererror')){message('Could not render the print chart.',true);return false;}
  const chart=document.importNode(xml.documentElement,true);chart.setAttribute('aria-label',t('Printable chart'));
  const heading=document.createElement('h1');heading.textContent=project.title;
  const notes=document.createElement('div');notes.className='print-notes';
  project.rows.forEach(r=>{const p=document.createElement('p');p.textContent=r.name+': '+summarizeRow(r,getLocale()).written+(r.note?' — '+r.note:'');notes.append(p);});
  target.replaceChildren(heading,chart,notes);return true;
}
function safePrint(){if(renderPrint())window.print();}
window.addEventListener('beforeprint',renderPrint);

svg.addEventListener('pointerdown',pointerDown);
svg.addEventListener('pointermove',pointerMove);
svg.addEventListener('pointerup',e=>pointerUp(e));
svg.addEventListener('pointercancel',e=>pointerUp(e,true));
svg.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey||document.activeElement===svg){e.preventDefault();chartZoom(Math.exp(-e.deltaY*.002),e);}},{passive:false});
svg.setAttribute('tabindex','0');
document.addEventListener('keydown',key);
if(globalThis.ResizeObserver)new ResizeObserver(()=>{if(autoFit)fit();else requestCanvas();}).observe(svg);
window.addEventListener('pagehide',flushText);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flushText();});
window.addEventListener('beforeunload',e=>{flushText();if(staleSave){e.preventDefault();e.returnValue='';}});
for(const b of document.querySelectorAll('[data-tool]'))b.addEventListener('click',()=>setTool(b.dataset.tool));
draftText('project-title',v=>{project.title=limited(v)||'Untitled chart';});
on('project-list','change',e=>switchProject(db.projects.find(p=>p.id===e.target.value)));
button('new-project',()=>{try{addProject(initial($('template-select')?.value||'blank'),'Created a new chart');}catch(e){showError(e);}});
button('duplicate-project',()=>{const p=clone(project);p.title=limited(p.title+' — copy');addProject(p,'Duplicated the chart');});
button('delete-project',removeProject);
on('project-mode','change',e=>{const m=e.target.value;if(m===project.mode)return;apply('Changed chart layout; use Undo to restore coordinates',p=>{p.mode=m;const next=[];p.rows.forEach((r,i)=>next.push(layoutRow({...r,direction:m==='rounds'?'ccw':i%2?'ltr':'rtl'},m,i,p.rows.length,next)));p.rows=next;});fit();});
button('add-row',()=>{if(!readMode) apply('Added a row or round',p=>newRow(p));});
button('row-copy',()=>{if(!readMode) apply('Duplicated the active row',p=>newRow(p,row()));});
button('remove-row',()=>{if(readMode||project.rows.length<=1)return;apply('Removed row; Undo to restore',p=>{const i=p.rows.findIndex(r=>r.id===activeRowId);p.rows.splice(i,1);return{rowId:p.rows[Math.max(0,i-1)].id,selection:[]};});});
button('row-arrange',()=>{if(readMode)return;apply('Arranged the active row',p=>{const i=p.rows.findIndex(r=>r.id===activeRowId);p.rows[i]=arrangeOne(p,p.rows[i],i);});fit();});
draftText('row-name',v=>{row().name=limited(v)||'Untitled row';});
draftText('row-note',v=>{row().note=String(v).slice(0,1000);});
on('row-direction','change',e=>{if(!readMode)apply('Updated row direction',p=>{p.rows.find(r=>r.id===activeRowId).direction=e.target.value;});});
button('repeat-row',groupRepeat);button('insert-sequence',insertSequence);
on('row-insert','keydown',e=>{if(e.key==='Enter'){e.preventDefault();insertSequence();}});
on('color','change',e=>chooseColor(e.target.value));
button('undo',()=>{if(!readMode)undo();});button('redo',()=>{if(!readMode)redo();});
button('zoom-in',()=>chartZoom(1.25));button('zoom-out',()=>chartZoom(.8));button('fit',fit);
on('grid','change',e=>{grid=e.target.checked;requestCanvas();});on('guides','change',e=>{guides=e.target.checked;requestCanvas();});
on('snap','change',e=>{snap=e.target.checked;});
on('row-highlight','change',requestCanvas);
button('rotate-left',()=>editSelected('Rotated symbols',s=>{s.rotation=rotation(s.rotation-15);}));
button('rotate-right',()=>editSelected('Rotated symbols',s=>{s.rotation=rotation(s.rotation+15);}));
button('flip',()=>editSelected('Mirrored symbols',s=>{if(!['fpdc','bpdc'].includes(s.type))s.flip=!s.flip;}));
button('delete-selection',deleteSelected);button('duplicate-selection',()=>{copySelected();pasteSelected();});
button('clear-selection',()=>{selected.clear();sync();});
button('read-mode',showRead);button('read-prev',()=>moveRow(-1));button('read-next',()=>moveRow(1));
const importControl=$('import-json');
const file=importControl?.type==='file'?importControl:document.createElement('input');
if(file!==importControl){
  file.type='file';file.accept='.json,application/json';file.hidden=true;file.id='project-file';
  document.body.append(file);
  button('import-json',()=>{file.value='';file.click();});
}
file.addEventListener('change',async()=>{if(!file.files[0])return;try{
  assert(file.files[0].size<=2_000_000,'Project files must be smaller than 2 MB.');
  addProject(parseProject(await file.files[0].text()),'Imported as a separate chart');
}catch(e){showError(e);}finally{file.value='';}});
button('export-json',()=>{flushText();try{downloadJson(project);message('Downloaded editable project');}catch(e){showError(e);}});
button('export-svg',()=>{flushText();try{downloadSvg(renderSvgMarkup(project,{lang:getLocale()}),project.title);message('Downloaded clean SVG');}catch(e){showError(e);}});
button('export-png',async()=>{flushText();try{await downloadPng(renderSvgMarkup(project,{lang:getLocale()}),project.title);message('Downloaded PNG');}catch(e){showError(e);}});
button('print',safePrint);
button('keyboard-help',()=>{const d=$('shortcut-dialog');if(d?.showModal)d.showModal();});
document.addEventListener('loopwork:locale',()=>{initPalette();sync();if(!staleSave&&!storageIssue)message('Opened local chart');});
initPalette();setTool('select');fit();sync();
if(storageIssue)message(t('Local save unavailable: {reason} Download JSON to keep your work.',{reason:t(storageIssue)}),true);
else if(initialLibraryEmpty)save();
else message('Opened local chart');
if(E2E)window.crochetTestState=()=>({project:clone(project),activeRowId,count:count(),library:clone(db),storageIssue});
