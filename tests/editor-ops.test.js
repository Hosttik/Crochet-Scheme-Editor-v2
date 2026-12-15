import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ringCentre,repeated,appendPositions,arcSpan,spreadRing} from '../src/editor-ops.js';
let n=0; const id=()=>String(++n);
test('rotate three copies around a moved magic ring, leave marker alone',()=>{
 const mr={type:'mr',x:10,y:15,rotation:0}, dc={type:'dc',x:10,y:-15,rotation:0};
 const p={mode:'rounds',rows:[{stitches:[mr,dc]}]};
 assert.deepEqual(ringCentre(p),{x:10,y:15});
 const r=repeated([mr,dc],p,'cw',4,id);
 assert.deepEqual(r.map(s=>[s.x,s.y,s.rotation]),[[40,15,90],[10,45,180],[-20,15,270]]);
 assert.equal(new Set(r.map(s=>s.id)).size,3);
});
test('linear repeats follow the reading direction and do not rewrite originals',()=>{
 const source=[{type:'dc',x:40,y:20,rotation:0},{type:'ch',x:10,y:20,rotation:0}];
 const p={mode:'rows',rows:[{stitches:source}]};
 assert.deepEqual(repeated(source,p,'rtl',2,id).map(s=>s.x),[-20,-50]);
 assert.deepEqual(appendPositions(source,[{type:'dc'}],p,'rtl',0),[{type:'dc',x:-20,y:20}]);
 assert.equal(source[0].x,40);
});
test('round append steers clear of existing positions',()=>{
 const mr={type:'mr',x:10,y:10,rotation:0}, dc={type:'dc',x:10,y:-20,rotation:0};
 const p={mode:'rounds',rows:[{stitches:[mr,dc]}]};
 const extra=appendPositions([mr,dc],Array.from({length:8},()=>({type:'ch'})),p,'ccw',0);
 for(let i=0;i<extra.length;i++)for(const p of [mr,dc,...extra.slice(0,i)])assert(Math.hypot(extra[i].x-p.x,extra[i].y-p.y)>=17);
});

test('expanded complete sequence has distinct positions and follows ccw order',()=>{
 const center={x:10,y:15}, source=[{type:'dc',x:10,y:-15,rotation:0},{type:'ch',x:40,y:15,rotation:0}];
 assert(arcSpan(source,center)>1.5);
 const rings=spreadRing(Array.from({length:10},()=>source).flat(),center,'ccw',30);
 assert.equal(rings.length,20);
 assert(rings[1].x<rings[0].x);
 for(let i=0;i<rings.length;i++)for(const p of rings.slice(0,i))assert(Math.hypot(rings[i].x-p.x,rings[i].y-p.y)>23.95);
});
