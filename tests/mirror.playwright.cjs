// Run: CHROMIUM=/path/to/chromium node tests/mirror.playwright.cjs
// Optionally pass LOOPWORK_AXE=/path/to/axe.min.js for accessibility checks.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {resolve,extname}=require('node:path');
const {createServer}=require('node:http');
const {chromium}=require('playwright');
const root=resolve(process.argv[2]||resolve(__dirname,'..'));
const axeSource=process.argv[3]||process.env.LOOPWORK_AXE;
const axePath=axeSource&&resolve(axeSource);
const prefix='/Crochet-Scheme-Editor-v2/';
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(!path.startsWith(prefix))return res.writeHead(404).end();
  const actual=resolve(root,path.slice(prefix.length)||'index.html');
  if(!actual.startsWith(root+'/'))return res.writeHead(403).end();
  res.setHeader('content-type',({'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8'})[extname(actual)]||'application/octet-stream');
  res.end(await fs.readFile(actual));
 }catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+prefix+'?test';
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
 for(const [w,h,locale,dark] of [[1440,900,'en-US',false],[320,640,'ru-RU',false],[390,844,'ru-RU',true]]){
  const p=await browser.newPage({viewport:{width:w,height:h},locale,colorScheme:dark?'dark':'light',isMobile:w<600,hasTouch:w<600});
  const l=id=>p.locator('#'+id), click=id=>l(id).click(), read=()=>p.evaluate(()=>window.crochetTestState());
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);await p.waitForFunction(()=>window.crochetTestState);
  await click('quick-start');
  await l('start-count').fill('3');
  await l('start-rows').fill('1');
  await l('start-foundation').uncheck();
  await click('start-confirm');
  await l('line-input').fill('sc, dc, tr');await l('line-input').press('Enter');
  await click('select-row');await click('rotate-right');
  const get=()=>p.evaluate(()=>Array.from(document.querySelectorAll('#canvas [data-selected]')).map(e=>{
   const matrix=e.cloneNode(true).transform.baseVal.consolidate().matrix;
   return [e.dataset.stitchId,...['a','b','c','d','e','f'].map(k=>matrix[k])];
  }));
  await p.waitForFunction(()=>document.querySelectorAll('#canvas [data-selected]').length===3);
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const old=await get();
  if(axePath){
   await p.addScriptTag({path:axePath});
   const v=await p.evaluate(async()=>(await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
   assert.deepEqual(v,[],JSON.stringify({w,locale,dark,v}));
  }
  await click('mirror-group');
  await p.waitForFunction(()=>window.crochetTestState().project.rows[0].stitches[0].flip);
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const changed=await get();
  const left=Math.min(...old.map(x=>x[5])), right=Math.max(...old.map(x=>x[5]));
  const near=(a,b)=>assert(Math.abs(a-b)<1e-5,`${a} vs ${b}`);
  for(const [id,a,b,c,d,e,f] of old){
    const mv=changed.find(x=>x[0]===id);
    assert(mv);
    [-a,b,-c,d,left+right-e,f].forEach((value,i)=>near(value,mv[i+1]));
  }
  await click('undo');
  assert.equal((await read()).project.rows[0].stitches[0].flip,false);
  assert.deepEqual(errors,[]);
  console.log('PASS',w,locale,dark?'dark':'light','visual reflection matrix and Undo.'+(axePath?' Axe passed on selected controls.':''));
  await p.close();
 }
 }finally{await browser.close();server.close();}
})().catch(err=>{console.error(err);server.close();process.exitCode=1;});
