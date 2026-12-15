import test from 'node:test';
import assert from 'node:assert/strict';
import {PALETTE,makeStitch,parseSequence,summarizeRow,validateProject,newProject,template} from '../src/model.js';
import {createQuickProject} from '../src/quickstart.js';
import {rowPlan, editRow, nextRowName, copyFlatPositions, groupTypes, groupFormula} from '../src/row-edit.js';

test('numbering after the optional foundation is contiguous in both languages',()=>{
  for(const lang of ['ru','en']){
    for(const foundation of [false,true]) {
      const p=createQuickProject({lang,foundation});
      assert.equal(nextRowName(p,lang),lang==='ru'?'Ряд 4':'Row 4');
      const name=nextRowName(p,lang);
      p.rows[1].name=name;
      assert.equal(nextRowName(p,lang),lang==='ru'?'Ряд 5':'Row 5');
    }
    const p=createQuickProject({lang,kind:'rounds'});
    assert.equal(nextRowName(p,lang),lang==='ru'?'Круг 4':'Round 4');
  }
});

test('mirrored row copy preserves relative height, offset, identity and working order',()=>{
  const r={direction:'rtl',stitches:[
    makeStitch('sc',132,1),makeStitch('sc',102,-1),makeStitch('dc',72,3,{rotation:45,flip:true})
  ]};
  const source=structuredClone(r), a=copyFlatPositions(r,'ltr',-30), b=copyFlatPositions(r,'rtl',-30);
  assert.deepEqual(a.map(s=>s.x),[72,102,132]);
  assert.deepEqual(b.map(s=>s.x),[132,102,72]);
  assert.deepEqual(a.map(s=>s.y),[-32,-34,-30]);
  assert.deepEqual(a.map(({x,y,...rest})=>rest),r.stitches.map(({x,y,...rest})=>rest));
  assert.deepEqual(r,source);
});

test('equal-size formula change keeps every coordinate, ID, colour and note, including hand layout',()=>{
  const p=template('granny','ru'), i=2, r=p.rows[i];
  r.stitches[0].x+=3.2;
  r.stitches[1].color='#bb5355';
  r.stitches[2].flip=true;
  const before=structuredClone(p);
  const formula=String(r.stitches.length)+' СБН';
  const after=editRow(p,i,formula,'#ff9944');
  assert.deepEqual(p,before);
  assert.deepEqual(after,{...r,stitches:r.stitches.map(s=>({...s,type:'sc'}))});
  assert.equal(rowPlan(p,i,formula).resize,false);
  assert.equal(rowPlan(p,i,summarizeRow(r,'ru').written).same,true);
  assert.strictEqual(editRow(p,i,summarizeRow(r,'ru').written),r);
});

test('resize requires consent, then preserves unchanged suffix, source and adjacent rows',()=>{
  const p=createQuickProject({count:5,foundation:false});
  const old=p.rows[1];
  old.stitches.at(-1).type='dc';old.stitches.at(-1).color='#13a283';
  const before=structuredClone(p);
  assert.throws(()=>editRow(p,1,'4 sc, 2 hdc, dc','#733329'),/Confirm/);
  const r=editRow(p,1,'4 sc, 2 hdc, dc','#733329',true);
  assert.deepEqual(p,before);
  assert.equal(r.stitches.at(-1).color,'#13a283');
  assert.equal(r.stitches.at(-1).id,old.stitches.at(-1).id);
  assert.equal(r.stitches.at(-2).color,'#733329');
  assert.equal(r.stitches[0].y,old.stitches[0].y);
  const q=validateProject({...p,rows:[p.rows[0],r,p.rows[2]]});
  assert.deepEqual(q.rows.map(r=>r.stitches.length),[5,7,5]);
  assert.deepEqual(q.rows[0],before.rows[0]);assert.deepEqual(q.rows[2],before.rows[2]);
});

test('central ring stays put and a grown internal round is not allowed to jump its neighbour',()=>{
  const p=createQuickProject({kind:'rounds',count:6,rowCount:3});
  const before=structuredClone(p);
  assert.throws(()=>editRow(p,0,'7 sc','#ffffff',true),/ring/);
  assert.throws(()=>editRow(p,1,'MR, 5 sc','#ffffff',true),/ring/);
  for(const n of [16,19,24,40,120])assert.throws(()=>editRow(p,1,n+' sc','#ffffff',true),/overlap/);
  assert.deepEqual(p,before);
  const r=editRow(p,1,'12 sc','#f09d23',true);
  assert.equal(r.stitches.length,12);
  for(const s of r.stitches)assert.ok(Math.abs(Math.hypot(s.x,s.y)-60)<0.002);
  assert.deepEqual(editRow(p,0,'MR, 5 sc','#ffffff',true).stitches[0],p.rows[0].stitches[0]);
});

test('group editor round trips every notation including RU count-like abbreviations',()=>{
  const ids=PALETTE.flatMap(({id},i)=>Array(i%3+1).fill(id));
  for (const lang of ['en','ru']){
    const runs=groupTypes(ids), formula=groupFormula(runs,lang);
    assert.deepEqual(parseSequence(formula),ids);
    assert.deepEqual(parseSequence(summarizeRow({stitches:ids.map(type=>({type}))},lang).written),ids);
  }
  assert.throws(()=>groupFormula([{type:'sc',n:1501}],'ru'));
  assert.throws(()=>groupFormula([{type:'dc',n:0}],'en'));
});

test('malformed, multiline and over-budget adjustments are never partially accepted',()=>{
  const p=newProject({rows:2,starting:750});
  for (const broken of ['','[sc, inc','0 dc','3 sc\n4 dc','1501 sc']) {
    assert.throws(()=>rowPlan(p,1,broken));
  }
  assert.equal(rowPlan(p,0,'751 sc').room,false);
  assert.equal(rowPlan(p,0,'1 dc').canAdd,false);
  assert.throws(()=>editRow(p,0,'751 sc','#103452',true));
  const blank=newProject();
  const r=editRow(blank,0,'[dc, ch] x 5','#9d3e42');
  assert.equal(r.stitches.length,10);
  assert.equal(blank.rows[0].stitches.length,0);
});
