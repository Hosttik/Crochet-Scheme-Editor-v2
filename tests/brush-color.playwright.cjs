// CHROMIUM=/path/to/chromium node tests/brush-color.playwright.cjs [project directory]
// Loads only the local static files unless LOOPWORK_URL points at a published build.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const url = process.env.LOOPWORK_URL || 'http://127.0.0.1:29996/Crochet-Scheme-Editor-v2/';

async function checkShortcutsAndInsert(page,chart,press,marks){
  const canvas=page.locator('#canvas'), input=page.locator('#row-insert');
  // Playwright's built-in keyboard layout is US. Supply the browser events
  // for physical keys on a Russian layout, plus IME and Latin controls.
  const key=(key,code,extra={})=>canvas.dispatchEvent('keydown',{key,code,...extra});
  await canvas.focus();
  await key('и','KeyB',{isComposing:true});
  assert.equal(await canvas.getAttribute('data-tool'),'select');
  await key('и','KeyB');
  assert.equal(await canvas.getAttribute('data-tool'),'draw');
  await key('v','KeyH');
  assert.equal(await canvas.getAttribute('data-tool'),'select');
  await key('р','KeyH');
  assert.equal(await canvas.getAttribute('data-tool'),'pan');
  await input.focus();
  await input.dispatchEvent('keydown',{key:'м',code:'KeyV'});
  assert.equal(await canvas.getAttribute('data-tool'),'pan');
  const before=await chart(), n=before.rows[0].stitches.length;
  await input.fill('1500 sc');await input.press('Enter');
  assert.equal(await input.inputValue(),'1500 sc');
  assert.deepEqual(await chart(),before);
  assert(await page.locator('#undo').isDisabled());
  await input.fill('50 sc');await press('#insert-sequence');
  assert.equal(await input.inputValue(),'');
  await marks.nth(n+49).waitFor();
  const box=await canvas.boundingBox(), last=await marks.last().boundingBox();
  assert(last.x>=box.x&&last.x+last.width<=box.x+box.width,'last new mark must fit in the auto-fitted chart');
  await canvas.focus();await key('я','KeyZ',{ctrlKey:true});
  assert.deepEqual(await chart(),before);
  await press('#zoom-in');
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>r(true))));
  const manual=await canvas.getAttribute('viewBox');
  await input.fill('2 dc');await input.press('Enter');
  await marks.nth(n+1).waitFor();
  assert.equal(await canvas.getAttribute('viewBox'),manual,'manual zoom must survive append');
  console.log('PASS Cyrillic shortcuts, IME/Latin controls, failed insert, auto-fit and manual zoom');
}

async function run(browser, touch) {
  const page = await browser.newPage({
    locale:'en-US', hasTouch:touch, isMobile:touch, acceptDownloads:true,
    viewport:touch ? {width:390,height:844} : {width:1440,height:950}
  });
  const errors = [];
  page.on('pageerror', e=>errors.push(e.message));
  page.setDefaultTimeout(7500);
  try {
    if (!process.env.LOOPWORK_URL) await page.route('**/*', route=>{
      const request=route.request().url();
      if (!request.startsWith(url)) return route.abort();
      const file=request.slice(url.length).split('?')[0] || 'index.html';
      if (!/^(index\.html|style\.css|src\/[\w-]+\.js)$/.test(file)) return route.abort();
      return route.fulfill({path:path.join(root,file)});
    });
    await page.goto(url+'?test');
    assert.deepEqual(errors,[]);
    await page.waitForFunction(()=>typeof window.crochetTestState==='function');
    const press = q=>page.locator(q)[touch?'tap':'click']();
    const chart = ()=>page.evaluate(()=>window.crochetTestState().project);
    const colors = project=>project.rows.flatMap(r=>r.stitches.map(s=>s.color));
    const swatch = page.locator('#color'), marks = page.locator('#canvas [data-stitch-id]');
    const red='#a34562', blue='#375d9a', green='#176953';
    await press('#quick-start');
    await press('[data-start-kind="free"]');
    await press('#start-confirm');
    await swatch.fill(red);
    assert(await page.locator('#undo').isDisabled());
    await page.locator('#canvas').scrollIntoViewIfNeeded();
    const {x,y,width,height}=await page.locator('#canvas').boundingBox();
    const draw = async (start,end,ry)=> {
      const px=ratio=>Math.round(x+width*ratio), py=Math.round(y+height*ry);
      if (touch) return page.touchscreen.tap(px(start),py);
      await page.mouse.move(px(start),py);await page.mouse.down();
      await page.mouse.move(px(end),py,{steps:10});await page.mouse.up();
    };
    await draw(.28,.65,.38);
    const first=await chart(), n=colors(first).length;
    assert(touch?n===1:n>=3);
    assert(colors(first).every(v=>v===red));
    await swatch.fill(blue);
    assert.deepEqual(await chart(),first,'choosing the next brush colour must not recolour the previous stroke');
    assert.equal(await swatch.inputValue(),blue);
    await draw(.71,.71,.64);
    const both=await chart();
    assert.deepEqual(colors(both),[...colors(first),blue]);
    await press('#undo');assert.deepEqual(await chart(),first);
    assert.equal(await swatch.inputValue(),blue);
    await swatch.fill(green); // no history entry; redo must still be available
    await press('#redo');assert.deepEqual(await chart(),both);
    assert.equal(await swatch.inputValue(),green);
    await press('button[data-tool="select"]');
    assert.equal(await swatch.inputValue(),blue);
    await marks.first()[touch?'tap':'click']();
    assert.equal(await swatch.inputValue(),red);
    assert.equal(await swatch.getAttribute('aria-label'),'Selection color');
    await swatch.fill(green);
    const changed=await chart();
    assert.deepEqual(colors(changed),[green,...colors(both).slice(1)]);
    await press('#undo');assert.deepEqual(await chart(),both);
    assert.equal(await swatch.inputValue(),red);
    await press('#locale-toggle');
    assert.equal(await swatch.getAttribute('aria-label'),'Цвет выделения');
    await page.locator('#canvas').focus();
    await page.keyboard.press('Control+a');
    assert.equal(await swatch.getAttribute('aria-label'),'Разные цвета');
    assert(await swatch.evaluate(el=>el.hasAttribute('data-mixed')));
    await swatch.fill(red);
    assert(colors(await chart()).every(v=>v===red));
    assert(!(await swatch.evaluate(el=>el.hasAttribute('data-mixed'))));
    // The native colour picker leaves focus on the swatch. No extra click
    // back on the canvas should be needed to undo or resume brushing.
    await swatch.focus();
    await page.keyboard.press('Control+z');assert.deepEqual(await chart(),both);
    assert.equal(await page.evaluate(()=>document.activeElement.id),'color');
    await page.keyboard.press('b');
    assert.equal(await swatch.getAttribute('aria-label'),'Цвет кисти');
    assert.equal(await swatch.inputValue(),green,'editing a selection must not change the brush');
    await page.keyboard.press('Control+z');assert.deepEqual(await chart(),first);
    await page.keyboard.press('Control+z');assert.equal(colors(await chart()).length,0);
    await page.keyboard.press('Control+Shift+z');await page.keyboard.press('Control+Shift+z');
    assert.deepEqual(await chart(),both);
    await press('#export-toggle');
    const file=page.waitForEvent('download');await press('#export-json');
    assert.deepEqual(JSON.parse(fs.readFileSync(await (await file).path(),'utf8')),both);
    await page.reload();assert.deepEqual(await chart(),both);
    await marks.first().waitFor();
    assert.deepEqual(await marks.evaluateAll(nodes=>nodes.map(el=>el.getAttribute('color'))),colors(both));
    if(!touch)await checkShortcutsAndInsert(page,chart,press,marks);
    assert.deepEqual(errors,[]);
    console.log('PASS',touch?'touch':'mouse',n+'+1 marks, brush/selection, undo/redo, RU/EN, JSON and reload');
  } finally { await page.close(); }
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  try { for(const touch of [false,true]) await run(browser,touch); }
  finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
