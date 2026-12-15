import {PALETTE,makeStitch,summarizeRow,parseSequence} from './model.js?v=0.7.0';
import {editRow,rowPlan,groupTypes,groupFormula,nextRowName} from './row-edit.js?v=0.7.0';
import {getLocale,t} from './i18n.js?v=0.7.0';

const byId = id => document.getElementById(id);
const notations = new Map(PALETTE.map(p=>[p.id,p]));
const label = type => notations.get(type)[getLocale()==='ru'?'abbrRu':'abbr'];

// Comparing only symbol types would miss a move, rotation or recolour. Notes
// and names are independent edits, and must not destroy a pending formula.
const revision = (project,row) => JSON.stringify([project.mode,row.direction,row.stitches]);

// Drafts live only in this strip, never in project history, exports or storage.
// Copies and imported files can reuse every row ID, so scope by library entry.
export function makeLineBar({state,chooseRow,apply,copy,newRow,arrangeOne,fit,glyph,alert,focusCanvas}) {
  const selector = byId('line-row'), input=byId('line-input'), preview=byId('line-preview');
  const copyButton=byId('line-copy'), add=byId('line-add'), pad=byId('line-pad'), save=byId('line-apply');
  const groups=byId('line-groups'), strip=byId('run-strip'), kinds=byId('run-kind'), number=byId('run-count');
  let context=null, pristine='', dirty=false, expanded=false, runs=[], current=0, countError=false;
  const drafts=new Map(), discarded=new Map();
  let previousOptions=null, previousLang=null, notice=false;
  let textStart='', typed=false, retained=false;
  function setFormula(value,fromDraft=false) {
    input.value=textStart=value;
    typed=false;
    // A literal '14 СБН' typed in English may equal the Russian default.
    // Changing language is not an edit or a request to cancel that draft.
    retained=fromDraft;
  }
  const target=()=>{
    const s = state();
    return {...s, index:s.project.rows.findIndex(r=>r.id===s.row.id)};
  };
  function forget({itemId,id}) {
    const saved=drafts.get(itemId);
    if(saved?.delete(id)&&!saved.size)drafts.delete(itemId);
  }
  function removeProject(itemId) {
    drafts.delete(itemId);
    discarded.delete(itemId);
  }
  // Check inactive rows too, e.g. a selection can span several rows. Once
  // invalidated, a draft cannot be revived by undoing the conflicting change.
  function validateDrafts(itemId,project) {
    const saved=drafts.get(itemId), lost=discarded.get(itemId)||new Set();
    if(!saved&&!lost.size)return;
    const rows=new Map(project.rows.map(r=>[r.id,r]));
    for(const id of lost)if(!rows.has(id))lost.delete(id);
    for(const [id,draft] of saved||[]){
      const row=rows.get(id);
      if(row&&draft.revision===revision(project,row))continue;
      forget({itemId,id});
      if(row)lost.add(id);
    }
    if(lost.size)discarded.set(itemId,lost);
    else discarded.delete(itemId);
  }
  function markDrafts() {
    const saved=drafts.get(context.itemId);
    const mark=(option,pending)=>{
      if(pending){
        option.label='•\u2009'+option.text;
        option.setAttribute('aria-label',option.text+' · '+t('Draft'));
      }else{
        option.removeAttribute('label');
        option.removeAttribute('aria-label');
      }
    };
    for(const option of byId('project-list')?.options||[])mark(option,drafts.has(option.value));
    for(const option of selector.options)mark(option,saved?.has(option.value));
    const active=selector.selectedOptions[0];
    selector.title=active?.getAttribute('aria-label')||active?.text||'';
    for(const button of byId('rows')?.children||[]){
      const pending=saved?.has(button.dataset.rowId);
      button.toggleAttribute('data-draft',!!pending);
      if(pending)button.setAttribute('aria-description',t('Draft'));
      else button.removeAttribute('aria-description');
    }
  }
  function remember(refresh) {
    const {itemId,id,revision,readMode}=context;
    const saved=drafts.get(itemId);
    const pending=!!saved?.has(id);
    if(!readMode){
      if(!dirty)forget(context);
      else {
        if(!saved)drafts.set(itemId,new Map());
        // Runs are replaced, not mutated. Preserve the active group and an
        // unfinished number instead of normalising the user's typing away.
        const editor=expanded?{runs,current,invalid:countError?number.value:null}:null;
        drafts.get(itemId).set(id,{revision,value:input.value,editor});
      }
    }
    if(refresh||dirty!==pending)markDrafts();
  }
  function errorText(error){
    const text=error.message;
    if (getLocale()==='ru') {
      if (text.startsWith('Unknown symbol: '))return 'Неизвестное обозначение: '+text.slice(16);
      if (text.startsWith('Missing closing '))return 'Нет закрывающей скобки '+text.at(-1);
      if (text.startsWith('Repeat count ') || text.startsWith('Enter at most '))return 'Проверьте количество: от 1 до 1500.';
    }
    return t(text);
  }
  function show(text,error=false) {
    preview.textContent=text;
    preview.dataset.state=error?'error':'ok';
    input.setAttribute('aria-invalid',String(error));
  }
  function update(refresh=false) {
    const {project,index,row}=target();
    dirty=retained||input.value!==pristine||countError;
    remember(refresh);
    if(dirty||expanded)notice=false;
    const hint = t('Draft · only in this tab, not saved or exported.');
    byId('line-details').hidden=!dirty&&!expanded&&!notice;
    copyButton.hidden=dirty;
    copyButton.disabled=!row.stitches.some(s=>s.type!=='mr')||project.rows.length>=100;
    add.hidden=!dirty;
    save.hidden=!dirty;
    byId('line-cancel').textContent=t(dirty?'Cancel':'Close');
    save.disabled=true;
    add.disabled=true;
    save.textContent=t('Apply');
    if(!dirty) {
      show(t(notice?'Row changed. Its draft was discarded.':'Pick a group, then change its stitch or count.'));
      return;
    }
    if (countError) {
      show(t('Enter a count of 1–1500.')+' '+hint,true);
      return;
    }
    try {
      const plan=rowPlan(project,index,input.value);
      add.disabled=!plan.canAdd;
      save.disabled=plan.same||!plan.sameRing||!plan.room;
      if (!plan.sameRing)throw new Error('Keep the central ring in place.');
      if (!plan.room)throw new Error('Too many symbols for this chart.');
      if(plan.same) {show(t('No stitch changes.')+' '+hint);return;}
      if(plan.resize) {
        save.textContent=t('Apply & arrange');
        // Validate spacing before letting the user apply a new layout.
        // This only computes a candidate; no writes to the document occur.
        editRow(project,index,input.value,state().color,true);
      }
      const totals = t('{before} → {after} symbols',{before:plan.before,after:plan.after});
      const detail=plan.resize?t('Relayout this row only; keep colours by position where possible.'):t('Keep positions and colours.');
      show(row.name+': '+totals+'. '+(plan.before?detail+' ':'')+hint);
    } catch (e) {
      save.disabled=true;
      show(errorText(e)+' '+hint,true);
    }
  }

  function showRuns() {
    const active=runs[current];
    const visible=[];
    // Keep an oversized freehand row from creating thousands of controls.
    const start=Math.max(0,current-32), end=Math.min(runs.length,current+33);
    const page=(i,name)=>{
      const b=document.createElement('button');
      b.textContent=name;b.type='button';
      b.addEventListener('click',()=>selectRun(i));return b;
    };
    if(start)visible.push(page(start-1,'‹ '+start));
    for(let i=start;i<end;i++) {
      const run=runs[i], b=page(i,run.n+' '+label(run.type));
      b.setAttribute('aria-pressed',String(i===current));
      b.dataset.run=String(i);
      const icon=document.createElement('span');
      icon.innerHTML='<svg viewBox="-16 -16 32 32" width="20" height="20" aria-hidden="true">'+glyph(run.type)+'</svg>';
      b.prepend(icon);
      visible.push(b);
    }
    if(end<runs.length)visible.push(page(end,(runs.length-end)+' ›'));
    strip.replaceChildren(...visible);
    const btn=strip.querySelector('[aria-pressed=true]');
    if(btn){
      const b=btn.getBoundingClientRect(), l=strip.getBoundingClientRect();
      if(b.left<l.left)strip.scrollLeft+=b.left-l.left-4;
      if(b.right>l.right)strip.scrollLeft+=b.right-l.right+4;
    }
    const anchored=state().project.mode==='rounds'&&active?.type==='mr';
    if(active)kinds.value=active.type;
    const mr=kinds.querySelector('[value="mr"]');
    if(mr)mr.disabled=state().project.mode==='rounds'&&!anchored;
    number.value=String(active?.n||1);
    number.setAttribute('aria-invalid','false');countError=false;
    for(const node of [kinds,number,byId('run-plus'),byId('run-delete')])node.disabled=!active||anchored;
    byId('run-minus').disabled=!active||anchored||active.n<=1;
    byId('run-plus').disabled=!active||anchored||runs.reduce((sum,g)=>sum+g.n,0)>=1500;
    byId('run-add').disabled=runs.reduce((sum,g)=>sum+g.n,0)>=1500;
  }
  function selectRun(i) {
    current=Math.max(0,Math.min(runs.length-1,i));
    showRuns();update();
  }
  function toggleGroups(open) {
    if(open){
      try{
        runs=groupTypes(input.value.trim()?parseSequence(input.value):[]);
        current=Math.max(0,runs.findIndex(g=>g.type!=='mr'));
      }catch(e){show(errorText(e),true);input.focus();return;}
    }
    expanded=open;groups.hidden=!open;
    pad.setAttribute('aria-expanded',String(open));
    if(open)showRuns();
    countError=false;update();
  }
  function editRun(edit) {
    const proposal=runs.map(g=>({...g}));
    try{
      const changed=edit(proposal);
      setFormula(groupFormula(proposal,getLocale()));
      runs=proposal;
      selectRun(changed??current);
    }catch(e){show(errorText(e),true);}
  }
  function commit(asNew,confirmResize=false) {
    if (!dirty || (asNew?add:save).disabled) return;
    const {project,index,row,color,itemId}=target();
    if(context.itemId!==itemId||context.id!==row.id||context.revision!==revision(project,row)) {
      reset();alert(t('Row changed. Review it before editing again.'),true);return;
    }
    const value=input.value;
    const plan=rowPlan(project,index,value);
    if(confirmResize&&plan.resize){save.focus();return;}
    const message=asNew?t('Added {name} at the end',{name:nextRowName(project,getLocale())}):
      t('Updated {name}',{name:row.name})+(row.note?' · '+t('Check the existing note.'):'');
    // apply() synchronously calls sync(), possibly on a brand new active row.
    // Consume this source only; on validation failure put the draft back.
    forget(context);
    const result=apply(message,p=>{
      if(asNew) {
        newRow(p);
        const index=p.rows.length-1;
        const fresh=p.rows[index];
        fresh.stitches=plan.types.map(id=>makeStitch(id,0,0,{color}));
        p.rows[index]=arrangeOne(p,fresh,index);
        return {rowId:fresh.id,selection:[]};
      }
      p.rows[index]=editRow(p,index,value,color,true);
      return {rowId:row.id,selection:[]};
    });
    if(result){
      reset();if(asNew||plan.resize||!plan.before)fit();
      // A following Ctrl/⌘ Z must undo the chart, not the input's native text.
      focusCanvas();
    }else update();
  }
  function reset() {
    forget(context);
    context=null;dirty=false;countError=false;
    expanded=false;groups.hidden=true;pad.setAttribute('aria-expanded','false');
    sync();
  }
  function sync() {
    const {project,itemId,row,readMode}=target();
    const lang=getLocale();
    validateDrafts(itemId,project);
    if(previousLang!==lang) {
      kinds.replaceChildren(...PALETTE.map(p=>new Option(label(p.id)+' · '+(lang==='ru'?p.labelRu:p.label),p.id)));
      previousLang=lang;
    }
    const names=project.rows.map((r,i)=>[r.id,r.name||t(project.mode==='rounds'?'Round':'Row')+' '+(i+1)]);
    const allOptions=JSON.stringify(names);
    if(allOptions!==previousOptions) {
      selector.replaceChildren(...names.map(([id,text])=>new Option(text,id)));
      previousOptions=allOptions;
    }
    selector.value=row.id;
    const sig=revision(project,row);
    if(!context||context.itemId!==itemId||context.id!==row.id||context.lang!==lang||
        context.revision!==sig||context.readMode!==readMode) {
      context={itemId,id:row.id,revision:sig,lang,readMode};
      pristine=summarizeRow(row,lang).written;
      const draft=readMode?null:drafts.get(itemId)?.get(row.id);
      notice=!readMode&&!!discarded.get(itemId)?.delete(row.id);
      setFormula(draft?.value??pristine,!!draft);input.scrollLeft=0;
      countError=false;expanded=!!draft?.editor;groups.hidden=!expanded;
      pad.setAttribute('aria-expanded',String(expanded));
      if(expanded){
        ({runs,current}=draft.editor);
        showRuns();
        if(draft.editor.invalid!==null){
          number.value=draft.editor.invalid;
          countError=true;number.setAttribute('aria-invalid','true');
        }
      }
    }
    input.title=pristine||t('Edit the active row sequence');
    update(true);
  }

  selector.addEventListener('change',()=>chooseRow(selector.value));
  // Browsers can retain native text undo across a programmatic value change.
  // Never replay a previous row's text in the freshly selected row.
  input.addEventListener('beforeinput',e=>{
    if((e.inputType==='historyUndo'&&input.value===textStart)||
       (e.inputType==='historyRedo'&&!typed))e.preventDefault();
  });
  input.addEventListener('input',()=>{
    typed=true;retained=false;
    if(expanded)toggleGroups(false);else update();
  });
  input.addEventListener('paste',e=>{
    if(/[\r\n]/.test(e.clipboardData?.getData('text')?.trim()||'')){
      e.preventDefault();byId('line-details').hidden=false;
      show(t('Use Build to add more than one line.'),true);
      save.disabled=true;add.disabled=true;
    }
  });
  input.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.isComposing){
      e.preventDefault();
      if(e.metaKey||e.ctrlKey)commit(true);
      else commit(false,true);
    }
  });
  pad.addEventListener('click',()=>toggleGroups(!expanded));
  copyButton.addEventListener('click',copy);
  save.addEventListener('click',()=>commit(false));
  add.addEventListener('click',()=>commit(true));
  byId('line-cancel').addEventListener('click',()=>{reset();focusCanvas();});
  kinds.addEventListener('change',()=>editRun(next=>{next[current].type=kinds.value;}));
  number.addEventListener('input',()=>{
    const n=number.valueAsNumber, valid=Number.isInteger(n)&&n>=1&&n<=1500 &&
      n+runs.reduce((sum,g,i)=>sum+(i===current?0:g.n),0)<=1500;
    if(valid) {
      const raw=number.value;
      editRun(next=>{next[current].n=n;});
      number.value=raw;
    }else{
      countError=true;number.setAttribute('aria-invalid','true');update();
    }
  });
  number.addEventListener('keydown',e=>{if(e.key==='Enter'&&!save.disabled){e.preventDefault();save.focus();}});
  byId('run-minus').addEventListener('click',()=>editRun(next=>{next[current].n--;}));
  byId('run-plus').addEventListener('click',()=>editRun(next=>{next[current].n++;}));
  byId('run-delete').addEventListener('click',()=>editRun(next=>{next.splice(current,1);}));
  byId('run-add').addEventListener('click',()=>editRun(next=>{
    const i=next.length?current+1:0;
    next.splice(i,0,{n:1,type:state().type==='mr'?'sc':state().type});return i;
  }));
  return {sync,reset,removeProject,dirty:()=>drafts.size>0,
    escape(){if(!dirty&&!expanded&&byId('line-details').hidden)return false;reset();focusCanvas();return true;}};
}
