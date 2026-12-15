import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,dirname,extname} from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const base='/Crochet-Scheme-Editor-v2/';
const srv=createServer(async (req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(!path.startsWith(base)){res.writeHead(404).end();return;}
  const suffix=path.substring(base.length)||'index.html';
  const f=resolve(root,suffix);
  if(!f.startsWith(root+'/')){res.writeHead(403).end();return;}
  const data=await readFile(f);res.setHeader('content-type',({'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8'})[extname(f)]||'application/octet-stream');res.end(data);
 }catch{res.writeHead(404).end();}
});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const host=process.env.LOOPWORK_URL ?? ('http://127.0.0.1:'+srv.address().port+base);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',headless:true,args:['--no-sandbox']});
const errors=[];
const context=await browser.newContext({viewport:{width:1440,height:950},acceptDownloads:true});
const page=await context.newPage();
page.on('pageerror',e=>errors.push(e.message));
page.on('response',r=>{if(r.status()>=400&&r.url().includes(base))errors.push(r.status()+' '+r.url());});
const read=()=>page.evaluate(()=>window.crochetTestState());
const click=id=>page.locator('#'+id).click();
const clickViaDOM=id=>page.locator('#'+id).evaluate(e=>e.click());
async function show(id){
 const l=page.locator('#'+id);
 if(await l.isVisible())return;
 // Menu triggers are semantic buttons/summary; role names are adapted after the shell lands.
 for(const k of ['projects-menu','export-menu','tools-menu']){
  const t=page.locator('#'+k);
  if(await t.count() && await t.isVisible()){try{await t.click();}catch{}if(await l.isVisible())return;}
 }
}
await mkdir('/tmp/loopwork-qa',{recursive:true});
try{
 await page.addInitScript(()=>localStorage.setItem('crochet-scheme-editor-active-project','keep-v1'));
 await page.goto(host+'?test');
 await page.waitForFunction(()=>typeof window.crochetTestState==='function',{timeout:15000});
 const start=await read();assert(start.count>10);assert.equal(start.project.mode,'rounds');
 await page.screenshot({path:'/tmp/loopwork-qa/desktop.png'});
 const title=page.locator('#project-title');
 await title.fill('QA round Кириллица');await title.press('Tab');
 assert.equal((await read()).project.title,'QA round Кириллица');
 await click('add-row');let a=await read();assert.equal(a.project.rows.length,start.project.rows.length+1);
 await page.locator('#row-insert').fill('3 dc, 2 ch');await page.locator('#row-insert').press('Enter');
 a=await read();assert.equal(a.count,start.count+5);
 await page.locator('#repeat-count').fill('4');await click('repeat-row');
 a=await read();assert.equal(a.count,start.count+20);
 const distributed=a.project.rows.find(r=>r.id===a.activeRowId).stitches;
 for(let i=0;i<distributed.length;i++)for(const s of distributed.slice(0,i))assert(Math.hypot(distributed[i].x-s.x,distributed[i].y-s.y)>23.9,'Repeated symbols overlap');
 await click('undo');assert.equal((await read()).count,start.count+5);
 await click('redo');assert.equal((await read()).count,start.count+20);
 await page.reload();await page.waitForFunction(()=>typeof window.crochetTestState==='function');assert.equal((await read()).count,start.count+20);
 assert.equal(await page.evaluate(()=>localStorage.getItem('crochet-scheme-editor-active-project')),'keep-v1');
 const memo=page.locator('#row-note');await memo.fill('Повернуть после ряда');
 const second=page.locator('#rows .row-item').nth(1); await second.click();
 assert.equal((await read()).project.rows[0].note,'Повернуть после ряда');
 assert.equal((await read()).activeRowId,(await read()).project.rows[1].id);
 await click('read-mode');await click('read-next');assert.notEqual((await read()).activeRowId,start.activeRowId);
 const bookmark=(await read()).activeRowId;await page.reload();await page.waitForFunction(()=>typeof window.crochetTestState==='function');
 assert.equal((await read()).activeRowId,bookmark,'Read progress persists separately on reload');
 async function download(id){
   await show(id);
   const p=page.waitForEvent('download',{timeout:5000});
   await clickViaDOM(id);const d=await p;
   return readFile(await d.path());
 }
 const json=await download('export-json');
 const svg=await download('export-svg');
 assert(svg.toString().startsWith('<svg')||svg.toString().startsWith('<?xml'));
 assert(svg.toString().includes('Кириллица'));
 assert(!svg.toString().includes('data-stitch-id'));
 const png=await download('export-png');assert.equal(png.subarray(1,4).toString(),'PNG');assert(png.length>150);
 const input=page.locator('input[type=file]').first();
 await input.setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"schema":"v1"}')});
 await page.waitForFunction(()=>document.querySelector('#status').dataset.state==='error');
 assert.equal((await read()).count,start.count+20);
 const numBefore=(await read()).library.projects.length;
 await input.setInputFiles({name:'project.json',mimeType:'application/json',buffer:json});
 await page.waitForFunction(n=>window.crochetTestState().library.projects.length===n,numBefore+1);
 assert.equal((await read()).count,start.count+20);
 await page.emulateMedia({media:'print'});
 await page.evaluate(()=>window.print=()=>{});
 await clickViaDOM('print');await page.waitForFunction(()=>document.querySelector('#print-output > svg svg, #print-output > svg path'));
 await page.pdf({path:'/tmp/loopwork-qa/print.pdf',printBackground:true});
 await page.emulateMedia({media:'screen'});
 const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 mobile.on('pageerror',e=>errors.push(e.message));
 await mobile.goto(host+'?test');await mobile.waitForFunction(()=>typeof window.crochetTestState==='function');
 assert(await mobile.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),'Mobile horizontal overflow');
 const bounds=await mobile.locator('#canvas').boundingBox();assert(bounds.width>=260&&bounds.height>=200);
 await mobile.screenshot({path:'/tmp/loopwork-qa/mobile.png',fullPage:true});
 if(await mobile.locator('#locale-toggle').count()){
   await mobile.locator('#locale-toggle').click();
   assert.equal(await mobile.locator('html').getAttribute('lang'),'ru');
   const preference=await mobile.evaluate(()=>localStorage.getItem('hosttik.crochet-v2.locale.v1'));
   assert.equal(preference,'ru');
   await mobile.reload();await mobile.waitForFunction(()=>typeof window.crochetTestState==='function');
   assert.equal(await mobile.locator('html').getAttribute('lang'),'ru');
   assert(await mobile.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),'Russian mobile horizontal overflow');
   await mobile.screenshot({path:'/tmp/loopwork-qa/mobile-ru.png',fullPage:true});
   await mobile.locator('#locale-toggle').click();
   assert.equal(await mobile.locator('html').getAttribute('lang'),'en');
 }
 assert.deepEqual(errors,[]);
 console.log('PASS: subpath desktop and mobile, row and radial repeat, 1-step undo/redo, persistence, untouched v1 key, read mode, JSON roundtrip and refusal, SVG/PNG/print');
}finally{await browser.close();srv.close();}
