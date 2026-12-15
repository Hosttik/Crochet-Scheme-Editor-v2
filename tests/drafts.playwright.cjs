// CHROMIUM=/path/to/chromium node tests/drafts.playwright.cjs
// Each page uses an isolated profile. No project data is injected into the app.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const url=process.env.LOOPWORK_URL||'http://127.0.0.1:29995/Crochet-Scheme-Editor-v2/';

async function run(browser,touch) {
  const page=await browser.newPage({locale:touch?'ru-RU':'en-US',hasTouch:touch,isMobile:touch,
    viewport:touch?{width:320,height:640}:{width:1440,height:950},acceptDownloads:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(7500);
  try {
    if(!process.env.LOOPWORK_URL)await page.route('**/*',route=>{
      const request=route.request().url();
      if(!request.startsWith(url))return route.abort();
      const file=request.slice(url.length).split('?')[0]||'index.html';
      if(!/^(index\.html|style\.css|src\/[\w-]+\.js)$/.test(file))return route.abort();
      return route.fulfill({path:path.join(root,file)});
    });
    const el=id=>page.locator('#'+id), press=id=>el(id)[touch?'tap':'click']();
    const line=el('line-input'), preview=el('line-preview');
    const read=()=>page.evaluate(()=>window.crochetTestState());
    const warn=()=>page.evaluate(()=>!window.dispatchEvent(new Event('beforeunload',{cancelable:true})));
    const storage=()=>page.evaluate(()=>localStorage.getItem('hosttik.crochet-v2.library.v1'));
    await page.goto(url+'?test');
    assert.deepEqual(errors,[]);
    await page.waitForFunction(()=>typeof window.crochetTestState==='function');
    await press('quick-start');await press('start-confirm');
    const {project,library}=await read(), {rows}=project;
    const select=i=>el('line-row').selectOption(rows[i].id);
    const pristine=await line.inputValue(), initialStorage=await storage();
    assert.equal(await warn(),false);

    if(touch) {
      // The new group initially has the same type as its neighbour. Re-parsing
      // the formula would merge it and silently transfer focus to group 1.
      await press('line-pad');await press('run-add');
      const draft=await line.inputValue();
      await el('run-count').fill('');
      await select(2);assert.equal(await line.inputValue(),pristine);
      assert(await el('line-groups').isHidden());
      await select(1);
      assert.equal(await line.inputValue(),draft);
      assert.equal(await el('run-count').inputValue(),'');
      assert.equal(await el('run-count').getAttribute('aria-invalid'),'true');
      assert.equal(await page.locator('#run-strip [aria-pressed=true]').getAttribute('data-run'),'1');
      assert(await el('line-apply').isDisabled());assert(await el('line-add').isDisabled());
      assert.match(await preview.innerText(),/Черновик/);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
      await el('run-count').fill('2');
      await el('run-kind').selectOption('dc');
      const edited=await line.inputValue();
      await select(2);await select(1);
      assert.equal(await el('run-count').inputValue(),'2');
      assert.equal(await el('run-kind').inputValue(),'dc');
      await press('locale-toggle');
      assert.equal(await line.inputValue(),edited);
      assert.match(await preview.innerText(),/Draft/);
      assert.deepEqual((await read()).project,project);assert.equal(await storage(),initialStorage);
      await press('line-apply');
      assert.deepEqual((await read()).project.rows[1].stitches.map(s=>s.type),[...Array(14).fill('sc'),'dc','dc']);
      await press('undo');assert.deepEqual((await read()).project,project);
      assert.equal(await warn(),false);
      console.log('PASS 320px touch: restored visual groups and invalid count, RU/EN, Apply and Undo.');
    } else {
      const valid='7 dc, 7 sc', incomplete='[3 dc, ';
      await line.fill('14 СБН');await press('locale-toggle');
      assert(await el('line-add').isVisible());
      await select(2);await select(1);await press('locale-toggle');
      assert.equal(await line.inputValue(),'14 СБН');
      await press('line-cancel');
      await line.fill(valid);
      await page.locator('#rows [data-row-id]').nth(2).click();
      assert.equal(await line.inputValue(),pristine);
      await line.press('Control+z');await line.press('Control+Shift+z');
      assert.equal(await line.inputValue(),pristine,'Native undo crossed the row boundary');
      await line.fill('8 dc, 6 sc');await line.press('Control+z');
      assert.equal(await line.inputValue(),pristine,'Same-row text undo must still work');
      await line.fill(incomplete);
      await select(3);assert.equal(await line.inputValue(),pristine);
      assert.equal(await page.locator('#rows [data-draft]').count(),2);
      assert.equal(await page.locator('#line-row option[label]').count(),2);
      assert(await warn(),'Parked drafts must still guard navigation away from the editor');
      await line.fill('');await select(1);await select(3);
      assert.equal(await line.inputValue(),'');assert(await el('line-apply').isDisabled());
      await press('line-cancel');assert.equal(await line.inputValue(),pristine);
      assert.equal(await storage(),initialStorage);
      assert.deepEqual((await read()).project,project);assert(await el('undo').isDisabled());
      await select(2);assert.equal(await line.inputValue(),incomplete);
      await press('project-toggle');await page.keyboard.press('Escape');
      assert.equal(await line.inputValue(),incomplete,'Closing a popover discarded a draft');
      await line.press('Control+Enter');assert.deepEqual((await read()).project,project);
      const download=page.waitForEvent('download');
      await line.press('Control+s');
      assert.deepEqual(JSON.parse(await fs.readFile(await (await download).path(),'utf8')),project);
      await press('read-mode');await press('read-next');await press('read-mode');
      await select(1);assert.equal(await line.inputValue(),valid);
      await line.press('Enter');
      const result=(await read()).project;
      assert.deepEqual(result.rows[1].stitches.map(s=>s.type),[...Array(7).fill('dc'),...Array(7).fill('sc')]);
      await select(2);await press('undo');assert.deepEqual((await read()).project,project);
      await press('redo');assert.deepEqual((await read()).project,result);
      await select(2);assert.equal(await line.inputValue(),incomplete);
      await line.press('Escape');assert.equal(await warn(),false);
      await line.fill(valid);await select(3);await select(2);
      await line.press('Control+Enter');
      assert.equal((await read()).project.rows.length,rows.length+1);
      await select(2);assert.equal(await line.inputValue(),pristine);
      await press('undo');assert.deepEqual((await read()).project,result);
      assert.equal(await warn(),false);
      console.log('PASS raw, invalid and empty drafts, inactive warning, JSON, read mode, Apply / +New / Undo / Redo / Esc.');

      // Duplicate projects have identical row IDs. Only the exact library
      // entry may recover its own drafts, and deleting it clears its warning.
      await select(2);await line.fill(valid);
      await press('project-toggle');await press('duplicate-project');
      const duplicate=(await read()).library.activeId;
      assert.notEqual(duplicate,library.activeId);
      await select(2);assert.equal(await line.inputValue(),pristine);
      assert(await warn());await line.fill(incomplete);
      const open=async id=>{await press('project-toggle');await el('project-list').selectOption(id);};
      await open(library.activeId);await select(2);assert.equal(await line.inputValue(),valid);
      await press('line-cancel');assert(await warn());
      await open(duplicate);await select(2);assert.equal(await line.inputValue(),incomplete);
      await press('project-toggle');page.once('dialog',d=>d.accept());await press('delete-project');
      assert.equal(await warn(),false);
      await open(library.activeId);
      console.log('PASS copied row IDs isolated across charts; project deletion clears only its drafts.');

      await select(2);await line.fill(valid);
      await el('row-note').fill('Keep both');await el('row-note').press('Tab');
      await press('undo');await press('redo');
      assert.equal(await line.inputValue(),valid);
      const stitch=i=>page.locator('#canvas [data-stitch-id="'+rows[i].stitches[0].id+'"]');
      await select(3);await line.fill(incomplete);
      await stitch(2).click();await stitch(3).click({modifiers:['Shift']});
      await page.keyboard.press('ArrowRight');
      assert.equal(await warn(),false);
      await select(2);assert.match(await preview.innerText(),/discarded/);
      assert.equal(await line.inputValue(),pristine);
      await select(1);await select(2);assert(await el('line-details').isHidden());
      await press('undo');assert.equal(await warn(),false);
      await select(2);await line.fill(valid);await press('redo');assert.equal(await warn(),false);
      await select(2);await line.fill(valid);await press('undo');assert.equal(await warn(),false);
      await stitch(2).click();await line.fill(valid);await el('color').fill('#a34562');
      assert.equal((await read()).project.rows[2].stitches[0].color,'#a34562');
      assert.equal(await line.inputValue(),pristine);assert.equal(await warn(),false);
      await line.fill(valid);await el('row-direction').selectOption('ltr');
      assert.equal(await line.inputValue(),pristine);assert.equal(await warn(),false);
      await line.fill(valid);await press('remove-row');await press('undo');
      await select(2);assert.equal(await line.inputValue(),pristine);
      await line.fill(valid);await el('project-mode').selectOption('rounds');
      assert.equal(await warn(),false);
      console.log('PASS stale multi-row geometry, undo/redo conflicts, colour, direction, row deletion and mode; notes independent.');

      await line.fill(incomplete);await select(1);
      let prompt='';
      page.once('dialog',d=>{prompt=d.type();return d.accept();});
      await page.reload();await page.waitForFunction(()=>typeof window.crochetTestState==='function');
      assert.equal(prompt,'beforeunload');
      await select(2);assert.notEqual(await line.inputValue(),incomplete);assert.equal(await warn(),false);
      console.log('PASS actual beforeunload prompt for inactive draft; no draft restored after reload.');
    }
    assert.deepEqual(errors,[]);
  } finally {await page.close();}
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  try {await run(browser,false);await run(browser,true);}
  finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
