// Run: CHROMIUM=/path/to/chromium node tests/touch.playwright.cjs
// Playwright+Chromium; mock only transport to serve the unmodified local files.
// No network, user browser profile, app mutations via JS, or repo writes.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const url = 'http://127.0.0.1:29997/Crochet-Scheme-Editor-v2/';
const files = new Map(['index.html','style.css',
  ...fs.readdirSync(path.join(root,'src')).filter(x=>x.endsWith('.js')).map(x=>'src/'+x)
].map(name=>[name, fs.readFileSync(path.join(root,name))]));
async function localRoute(route) {
  const request = route.request().url();
  if (!request.startsWith(url)) return route.abort();
  const key = request.slice(url.length).split('?')[0] || 'index.html';
  if (!files.has(key)) return route.abort();
  const mime = key.endsWith('.js')?'application/javascript':key.endsWith('.css')?'text/css':'text/html';
  return route.fulfill({status:200,body:files.get(key),contentType:mime+'; charset=utf-8'});
}
async function run(browser,width,height,mode,outside,end) {
  const page = await browser.newPage({viewport:{width,height},locale:'ru-RU',isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const label = [width+'x'+height,mode,outside?'outside':'inside',end].join(' ');
  const errors = [];
  page.on('pageerror', e=>errors.push(e.message));
  try {
    page.setDefaultTimeout(4500);
    await page.route('**/*',localRoute);
    await page.goto(url+'?test');
    await page.waitForFunction(()=>typeof window.crochetTestState==='function');
    const tap = q=>page.locator(q).tap();
    const project = ()=>page.evaluate(()=>window.crochetTestState().project);
    const settle = ()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
    const box = q=>page.locator(q).boundingBox();
    const middle = b=>({x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)});
    await tap('#quick-start');
    await tap('[data-start-kind="'+(mode==='brush'?'free':'rounds')+'"]');
    await tap('#start-confirm');
    await tap(mode==='brush'?'button[data-tool="draw"]':'button[data-tool="select"]');
    await settle();
    const canvas = await box('#canvas');
    const point = (rx,ry)=>({x:Math.round(canvas.x+canvas.width*rx), y:Math.round(canvas.y+canvas.height*ry)});
    const start = mode==='brush'?point(.38,.45):middle(await box('#canvas [data-stitch-id]:first-child'));
    const second = outside?middle(await box('#zoom-level')):mode==='drag'?middle(await box('#canvas [data-stitch-id]:nth-child(10)')):point(.71,.64);
    const first = await project();
    const thumb = await page.context().newCDPSession(page);
    const dispatch = (type,...points)=>thumb.send('Input.dispatchTouchEvent',{type,touchPoints:points.map((pt,i)=>({...pt,id:i+1}))});
    // Observe real PointerEvent routing: an outside touch must not silently land on canvas.
    await page.evaluate(()=>{
      window.seenTouch=[];
      document.addEventListener('pointerdown',e=>{
        if(e.pointerType==='touch')window.seenTouch.push(Boolean(e.target.closest('#canvas')));
      },true);
    });
    await dispatch('touchStart',start);
    const mid={x:start.x-9,y:start.y-6};
    await dispatch('touchMove',mid);
    await settle();
    await dispatch('touchStart',mid,second);
    await dispatch('touchMove',point(.25,.36),outside?second:point(.81,.71));
    await dispatch('touchMove',point(.15,.26),outside?second:point(.88,.81));
    await dispatch(end);
    await settle();
    assert.deepEqual(await page.evaluate(()=>window.seenTouch),[true,!outside],'both contacts must reach intended targets');
    const after = await project();
    const symbols = p=>p.rows.reduce((sum,r)=>sum+r.stitches.length,0);
    const failures = [];
    if(JSON.stringify(first)!==JSON.stringify(after))failures.push('chart changed ('+symbols(first)+' → '+symbols(after)+' symbols)');
    if(await page.locator('#canvas [data-stitch-id]').count()!==symbols(first))failures.push('render includes draft');
    if(!await page.locator('#undo').isDisabled())failures.push('gesture added to undo history');
    // Use ordinary button clicks for unrelated controls. Chromium may suppress a
    // compatibility click on controls tapped immediately after a synthetic pan.
    if(mode==='drag')await page.locator('button[data-tool="draw"]').click();
    await settle();
    // A brand new one-finger stroke must still work. One Undo must restore the exact document.
    await dispatch('touchStart',point(.2,.17));
    await dispatch('touchMove',point(.5,.17));
    await dispatch('touchMove',point(.79,.17));
    await dispatch('touchEnd');
    await settle();
    const final = await project();
    if(symbols(final)<symbols(after)+2)failures.push('fresh single-touch stroke did not commit');
    if(await page.locator('#undo').isEnabled()){
      await page.locator('#undo').click();await settle();
      if(JSON.stringify(await project())!==JSON.stringify(after))failures.push('Undo did not reverse the fresh stroke');
    }else failures.push('Undo disabled after fresh stroke');
    if(errors.length)failures.push(...errors);
    if(failures.length)throw Error(failures.join('; '));
    console.log('PASS',label,'two touches left chart unchanged; next stroke +'+(symbols(final)-symbols(after))+' and one Undo exact');
    return true;
  }catch(error){console.error('FAIL',label,error.message);return false;}
  finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  try {
    console.log('Chromium', browser.version(),'Loopwork',files.get('index.html').toString().match(/application-version"\s+content="([^"]+)"/)?.[1]||'unknown');
    let failures=0;
    for(const [w,h] of [[320,640],[390,844]]){
      for(const outside of [false,true]){
        for(const mode of ['brush','drag'])if(!await run(browser,w,h,mode,outside,'touchEnd'))failures++;
      }
      if(!await run(browser,w,h,'brush',false,'touchCancel'))failures++;
    }
    console.log((10-failures)+'/10 passed');
    if(failures)process.exitCode=1;
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
