// Run: CHROMIUM=/path/to/chromium node tests/grid.playwright.cjs
// Optional: LOOPWORK_AXE=/path/to/axe.min.js
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {resolve,extname}=require('node:path');
const {createServer}=require('node:http');
const {chromium}=require('playwright');
const root=resolve(process.argv[2]||resolve(__dirname,'..'));
const prefix='/Crochet-Scheme-Editor-v2/';
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(!path.startsWith(prefix))return res.writeHead(404).end();
  const actual=resolve(root,path.slice(prefix.length)||'index.html');
  if(!actual.startsWith(root+'/'))return res.writeHead(403).end();
  res.setHeader('content-type',({'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8'})[extname(actual)]||'application/octet-stream');
  res.end(await fs.readFile(actual));
 }catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+prefix+'?test';
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
 for(const [w,h,locale,dark] of [[1440,900,'en-US',false],[320,640,'ru-RU',false],[390,844,'ru-RU',true]]){
  const p=await browser.newPage({viewport:{width:w,height:h},locale,colorScheme:dark?'dark':'light',isMobile:w<600,hasTouch:w<600,acceptDownloads:true});
  const l=id=>p.locator('#'+id), click=id=>l(id).click(), read=()=>p.evaluate(()=>window.crochetTestState());
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);await p.waitForFunction(()=>window.crochetTestState);
  const a=await read();
  const view=await l('canvas').getAttribute('viewBox');
  const getDownload=async id=>{
   await click('export-toggle');const dl=p.waitForEvent('download');await click(id);
   return fs.readFile(await (await dl).path());
  };
  const getPrint=()=>p.evaluate(()=>{
   window.dispatchEvent(new Event('beforeprint'));
   return document.getElementById('print-output').innerHTML;
  });
  const aJson=await getDownload('export-json'), aSvg=await getDownload('export-svg'), aPng=await getDownload('export-png'), aPrint=await getPrint();
  const open=async()=>{if(!await l('grid-panel').evaluate(e=>e.matches(':popover-open')))await click('grid-toggle');};
  const choose=async mode=>{await open();await p.locator('#grid-panel [data-grid-mode="'+mode+'"]').click();};
  const close=async()=>{if(await l('grid-panel').evaluate(e=>e.matches(':popover-open')))await p.keyboard.press('Escape');};
  await open();
  if(process.env.LOOPWORK_AXE){
   await p.addScriptTag({path:resolve(process.env.LOOPWORK_AXE)});
   const v=await p.evaluate(async()=>(await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
   assert.deepEqual(v,[],JSON.stringify({w,locale,dark,v}));
  }
  for(const mode of ['square','radial','dots','radial']){
   await choose(mode);await close();
   assert.equal(await l('grid-toggle').getAttribute('data-grid-mode'),mode);
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   assert.equal(await l('canvas').getAttribute('viewBox'),view,'Grid selector shifted the entered view');
   assert.deepEqual((await read()).project,a.project);
   assert(await l('undo').isDisabled());
  }
  // Download real files in a different grid mode: view settings must not
  // leak into the editable file or any printable artwork.
  assert.deepEqual(await getDownload('export-json'),aJson);
  assert.deepEqual(await getDownload('export-svg'),aSvg);
  assert.deepEqual(await getDownload('export-png'),aPng);
  assert.equal(await getPrint(),aPrint);
  await open();
  assert(await l('grid').isChecked());
  await l('grid').press('Space');
  assert(!await l('grid').isChecked());await close();
  assert.deepEqual((await read()).project,a.project);
  await p.reload();await p.waitForFunction(()=>window.crochetTestState);
  await open();assert(!await l('grid').isChecked());
  await l('grid').press('Space');assert(await l('grid').isChecked());
  assert.equal(await l('grid-toggle').getAttribute('data-grid-mode'),'radial');
  await close();
  await l('line-input').focus();
  await l('line-input').press('Control+a');await p.keyboard.type('2 sc');
  const draft=await l('line-input').inputValue();
  assert.equal(draft,'2 sc');
  await open();await p.keyboard.press('Control+z');await close();
  assert.equal(await l('line-input').inputValue(),draft,'Grid menu stole text undo from a pending draft');
  await l('line-input').press('Escape');
  assert.deepEqual((await read()).project,a.project);
  await p.locator('[data-tool="draw"]').click();
  await open();
  const spot=await p.evaluate(()=>{
   const r=document.getElementById('canvas').getBoundingClientRect();
   for(const [fx,fy] of [[.13,.87],[.87,.87],[.1,.71],[.9,.71],[.5,.9]]){
    const x=r.left+fx*r.width,y=r.top+fy*r.height;
    const node=document.elementFromPoint(x,y);
    if(node?.closest('#canvas')&&!node.closest('[data-stitch-id]'))return {x,y};
   }
   return null;
  });
  assert(spot,'No uncovered canvas point for dismissing the grid menu');
  if(w<600)await p.touchscreen.tap(spot.x,spot.y);else await p.mouse.click(spot.x,spot.y);
  assert(!(await l('grid-panel').evaluate(e=>e.matches(':popover-open'))),'Outside tap should dismiss the menu');
  assert.deepEqual((await read()).project,a.project,'Dismissing Grid painted a stitch');
  assert.deepEqual(errors,[]);
  console.log('PASS',w,locale,dark?'dark':'light','grid switch, untouched chart/history, unchanged JSON/SVG/PNG/print, invisible state persists after reload.');
  await p.close();
 }
 }finally{await browser.close();server.close();}
})().catch(err=>{console.error(err);server.close();process.exitCode=1;});
