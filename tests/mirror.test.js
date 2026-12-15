import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mirrorHorizontal} from '../src/editor-ops.js';
import {makeStitch, newProject, PALETTE, summarizeRow} from '../src/model.js';
import {parseProject, serializeProject} from '../src/io.js';
import {renderSvgMarkup} from '../src/canvas.js';

test('one shared axis across rows; preserves IDs, notes, colours, working order and unselected marks',()=>{
  const project=newProject({rows:2});
  const [first,second]=project.rows;
  first.note='Повторить дважды';
  const outside=makeStitch('mr',-301,14);
  const a=makeStitch('tr',100,8,{rotation:15,color:'#bf5100'});
  const b=makeStitch('dc',45.125,-7,{rotation:307.5,flip:true});
  const c=makeStitch('inc',-20.4,-30);
  first.stitches=[outside,a,b];
  second.stitches=[c];
  const before=structuredClone(project);
  const reflected=mirrorHorizontal([a,b,c],project);
  assert.deepEqual(project,before);
  assert.deepEqual(reflected,[
    {...a,x:-20.4,rotation:345,flip:true},
    {...b,x:34.475,rotation:52.5,flip:false},
    {...c,x:100,flip:true}
  ]);
  const replacements=new Map(reflected.map(s=>[s.id,s]));
  for(const row of project.rows)row.stitches=row.stitches.map(s=>replacements.get(s.id)??s);
  assert.equal(first.stitches[0],outside);
  assert.deepEqual(project.rows.map(r=>summarizeRow(r,'ru')),before.rows.map(r=>summarizeRow(r,'ru')));
  const reopened=parseProject(serializeProject(project));
  assert.deepEqual(reopened,project);
  assert.equal(reopened.rows[0].note,first.note);
  const svg=renderSvgMarkup(reopened);
  assert.match(svg,/translate\(-20\.4 8\) rotate\(345\) scale\(-1 1\)" color="#bf5100"/);
  assert.match(svg,/translate\(34\.475 -7\) rotate\(52\.5\)" color=/);
});

test('empty, single and vertical selections never shift; the physical mirror reverses rotation',()=>{
  assert.deepEqual(mirrorHorizontal([]),[]);
  const a=makeStitch('tr',-11.012345678901,-3,{rotation:-405,flip:true});
  const b=makeStitch('dc',a.x,60,{rotation:742.5});
  assert.deepEqual(mirrorHorizontal([a]),[{...a,rotation:45,flip:false}]);
  assert.deepEqual(mirrorHorizontal([a,b]),[{...a,rotation:45,flip:false},{...b,rotation:337.5,flip:true}]);
});

test('both post hooks keep their crochet meaning when positions and turns reverse',()=>{
  const fp=makeStitch('fpdc',16,-1,{rotation:35});
  const bp=makeStitch('bpdc',38,1,{rotation:330});
  const mirrored=mirrorHorizontal([fp,bp]);
  assert.deepEqual(mirrored,[{...fp,x:38,rotation:325},{...bp,x:16,rotation:30}]);
  assert.deepEqual(mirrorHorizontal(mirrored),[fp,bp]);
});

test('transformed glyph points really mirror in page space, including pre-flipped marks',()=>{
  // Same local-to-page order as SVG translate · rotate · scale.
  const point=({x,y,rotation,flip},u,v)=>{
    const r=rotation*Math.PI/180;
    if(flip)u=-u;
    return [x+u*Math.cos(r)-v*Math.sin(r),y+u*Math.sin(r)+v*Math.cos(r)];
  };
  const source=[-80,-20,0,45,91].map((x,i)=>makeStitch('dc',x,-17*i,
    {rotation:[12,95.25,180,270,312.333][i],flip:i%2===1}));
  const mirror=mirrorHorizontal(source);
  for(const [i,s] of source.entries())for(const [u,v] of [[3,7],[-2,5]]){
    const [x,y]=point(s,u,v), [mx,my]=point(mirror[i],u,v);
    assert.ok(Math.abs(mx-(11-x))<1e-10 && Math.abs(my-y)<1e-10);
  }
});

test('reflecting twice restores every symbol of a displaced, fractional round',()=>{
  const project=newProject({mode:'rounds',starting:PALETTE.length});
  const row=project.rows[0];
  row.stitches=row.stitches.map((s,i)=>makeStitch(PALETTE[i].id,
    Math.round((s.x+15.278)*1000)/1000,s.y,{rotation:(i*21.317)%360,flip:i%2===1}));
  for(const s of row.stitches)s.rotation=Math.round(s.rotation*1000)/1000;
  const original=structuredClone(row.stitches);
  row.stitches=mirrorHorizontal(row.stitches,project);
  assert.deepEqual(mirrorHorizontal(row.stitches,project),original);
});

test('only a newly hidden centre blocks the operation, never a nearby or already stacked mark',()=>{
  const project=newProject({rows:2});
  const selected=[makeStitch('dc',0,0),makeStitch('sc',30,20),makeStitch('tr',90,0)];
  const other=makeStitch('ch',60,20);
  project.rows[0].stitches=selected;
  project.rows[1].stitches=[other];
  const before=structuredClone(project);
  assert.throws(()=>mirrorHorizontal(selected,project),/cover another symbol/);
  assert.deepEqual(project,before);
  other.x=60.001;
  assert.equal(mirrorHorizontal(selected,project)[1].x,60);
  other.x=90;other.y=0;
  assert.equal(mirrorHorizontal(selected,project)[0].x,90);
});
