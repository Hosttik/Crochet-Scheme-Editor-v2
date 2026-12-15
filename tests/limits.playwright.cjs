// Run: CHROMIUM=/path/to/chromium node tests/limits.playwright.cjs
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {resolve,extname}=require('node:path');
const {createServer}=require('node:http');
const {chromium}=require('playwright');
const root=resolve(process.argv[2] || resolve(__dirname,'..'));
const prefix='/Crochet-Scheme-Editor-v2/';
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(!path.startsWith(prefix))return res.writeHead(404).end();
  const actual=resolve(root,path.slice(prefix.length)||'index.html');
  if(!actual.startsWith(root+'/'))return res.writeHead(403).end();
  const bytes=await fs.readFile(actual);
  res.setHeader('content-type',({'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8'})[extname(actual)]||'application/octet-stream');
  res.end(bytes);
 }catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+prefix+'?test';
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  const context=await browser.newContext({viewport:{width:1366,height:800},acceptDownloads:true});
  const p=await context.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const l=id=>p.locator('#'+id), click=id=>l(id).click(), read=()=>p.evaluate(()=>window.crochetTestState());
  await p.goto(url);await p.waitForFunction(()=>window.crochetTestState);
  await click('quick-start');
  await l('start-count').fill('15');
  await l('start-rows').fill('100');
  assert(await l('start-confirm').isDisabled(),'Foundation consumes one slot');
  await l('start-foundation').uncheck();
  await click('start-confirm');
  let full=await read();
  assert.equal(full.count,1500);assert.equal(full.project.rows.length,100);
  await click('add-row');assert.equal((await read()).project.rows.length,100);
  await click('quick-build');assert(await l('build-confirm').isDisabled(),'Cannot overshoot capacity using Build');await p.keyboard.press('Escape');
  await l('line-row').selectOption(full.project.rows[49].id);
  await l('line-input').fill('[dc, sc] x 7, dc');await l('line-input').press('Enter');
  const edited=(await read()).project;
  assert.equal(edited.rows[49].stitches.filter(s=>s.type==='dc').length,8);
  assert.deepEqual(edited.rows.slice(50),full.project.rows.slice(50));
  await click('undo');assert.deepEqual((await read()).project,full.project);
  await click('redo');assert.deepEqual((await read()).project,edited);
  await click('export-toggle');const dl=p.waitForEvent('download');await click('export-json');const data=await fs.readFile(await (await dl).path());
  await p.reload();await p.waitForFunction(()=>window.crochetTestState);assert.deepEqual((await read()).project,edited);
  const target=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'ru-RU'});
  await target.goto(url);await target.waitForFunction(()=>window.crochetTestState);
  await target.locator('#project-toggle').tap();const chooser=target.waitForEvent('filechooser');await target.locator('#import-json').tap();await (await chooser).setFiles({name:'large-chart.json',mimeType:'application/json',buffer:data});
  await target.waitForFunction(()=>window.crochetTestState().count===1500);
  assert.equal(await target.locator('html').getAttribute('lang'),'ru');
  const imported=await target.evaluate(()=>window.crochetTestState().project);
  assert.equal(JSON.stringify(imported),JSON.stringify(edited));
  assert.deepEqual(errors,[]);
  console.log('PASS 100 rows / 1500 symbols, capacity blocked, correction in row 50, undo/redo and JSON into fresh RU mobile browser.');
 }finally{await browser.close();server.close();}
})().catch(err=>{console.error(err);server.close();process.exitCode=1;});
