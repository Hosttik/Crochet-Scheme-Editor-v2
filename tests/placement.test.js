import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeStitch, uid} from '../src/model.js';
import {createQuickProject} from '../src/quickstart.js';
import {appendPositions, guardRepeat, guardRoundLayout, repeated,
  ringCentre, safePaste, spreadRing} from '../src/editor-ops.js';

const rounds=()=>createQuickProject({kind:'rounds',count:6,rowCount:3,type:'sc'});
const rows=()=>createQuickProject({kind:'rows',count:5,rowCount:2,foundation:false});
const marks=n=>Array.from({length:n},()=>makeStitch('sc',0,0));
const coords=list=>list.map(s=>[s.x,s.y]);

test('partial repeats append beyond the whole row in working order, even from a cloned selection',()=>{
  const project=rows();
  for(const [index,row] of project.rows.entries()){
    const sign=index===0?-1:1;
    row.stitches[0].y+=5;
    row.stitches[1].type='ch';
    const before=structuredClone(project);
    const selection=structuredClone(row.stitches.slice(0,2));
    const added=repeated(selection,project,row.direction,3,uid);
    guardRepeat(project,row,added,row.stitches);
    assert.deepEqual(added.map(s=>s.x),[90,120,150,180].map(x=>x*sign));
    assert.deepEqual(added.map(s=>s.y-row.stitches[1].y),[5,0,5,0]);
    assert.deepEqual(added.map(s=>s.type),['sc','ch','sc','ch']);
    assert.equal(new Set(added.map(s=>s.id)).size,4);
    assert.deepEqual(project,before);
  }
});

test('flat repeats reject a collision with a different manually positioned row',()=>{
  const project=rows(), [row,other]=project.rows;
  other.stitches[0].x=-91;
  other.stitches[0].y=1;
  const added=repeated([row.stitches[0]],project,row.direction,3,uid);
  assert.throws(()=>guardRepeat(project,row,added,row.stitches),/overlap/);
});

test('whole-round repeat cannot jump an occupied ring; the outer round can still grow',()=>{
  const project=rounds(), [first,,last]=project.rows;
  const before=structuredClone(project);
  function grow(row) {
    const sector=row.stitches.filter(s=>s.type!=='mr');
    const copies=Array.from({length:3},()=>sector.map(s=>({...s,id:uid()}))).flat();
    const proposed=spreadRing([...row.stitches,...copies],ringCentre(project),row.direction,30);
    guardRepeat(project,row,proposed,[]);
    return proposed;
  }
  assert.throws(()=>grow(first),/cross another round/);
  assert.equal(grow(last).length,last.stitches.length*4);
  assert.deepEqual(project,before);
});

test('sector checks cover existing symbols, other copies and moved centres across empty rounds',()=>{
  const project=rounds(), [first]=project.rows;
  for(const row of project.rows)for(const s of row.stitches){s.x+=110;s.y-=40;}
  project.rows[1].stitches=[];
  const source=first.stitches[1];
  const copies=repeated([source],project,first.direction,2,uid);
  assert.throws(()=>guardRepeat(project,first,copies,first.stitches),/overlap/);
  assert.throws(()=>guardRepeat(project,first,[...copies,...copies],[]),/overlap/);
  assert.throws(()=>guardRoundLayout(project,0,[makeStitch('dc',220,-40)]),/overlap/);
  assert.throws(()=>guardRoundLayout(project,2,[makeStitch('dc',125,-40)]),/overlap/);
  guardRoundLayout(project,0,first.stitches);
});

test('append cannot spill into a neighbour, preserves the chart and permits outer growth',()=>{
  const project=rounds(),before=structuredClone(project);
  const append=(index,n)=>appendPositions(project.rows[index].stitches,marks(n),project,'ccw',index);
  assert.throws(()=>append(0,14),/overlap another row/);
  assert.throws(()=>append(1,30),/overlap another row/);
  assert.equal(append(2,30).length,30);
  assert.deepEqual(project,before);
});

test('repeated paste preserves the group and skips near-collisions across all rows',()=>{
  const project=rows(), [row,other]=project.rows;
  const clip=structuredClone(row.stitches.slice(0,2));
  const before=structuredClone(clip);
  const paste=()=>{
    const added=safePaste(clip,project,uid);
    row.stitches.push(...added);
    return added;
  };
  assert.deepEqual(coords(paste()),[[80,20],[50,20]]);
  assert.deepEqual(coords(paste()),[[100,40],[70,40]]);
  other.stitches.push(makeStitch('sc',91,61));
  assert.deepEqual(coords(paste()),[[140,80],[110,80]]);
  assert.deepEqual(clip,before);
  assert.equal(new Set(row.stitches.map(s=>s.id)).size,row.stitches.length);
});

test('a packed chart rejects paste without consuming IDs or changing a stitch',()=>{
  const packed=[];
  for(let x=-240;x<=240;x+=20)for(let y=-240;y<=240;y+=20)packed.push(makeStitch('sc',x,y));
  const project={mode:'rows',rows:[{stitches:packed}]};
  const before=structuredClone(project);
  assert.throws(()=>safePaste([makeStitch('dc',0,0)],project,()=>assert.fail('unexpected ID')),/No free space/);
  assert.deepEqual(project,before);
});
