import test from 'node:test';
import assert from 'node:assert/strict';
import { LIMITS, newProject, template } from '../src/model.js';
import {
  createLibrary, LIBRARY_KEY, MAX_PROJECTS, MAX_IMPORT_BYTES,
  parseProject, serializeProject, safeFilename, pngDimensions,
} from '../src/io.js';

function memory() {
  const data = new Map([
    ['crochet-scheme-editor-active-project', 'v1-id'],
    ['crochet-scheme-editor-locale', 'ru'],
  ]);
  return {
    data,
    writes: 0,
    getItem(key) {
      assert.equal(key, 'hosttik.crochet-v2.library.v1');
      return data.get(key) ?? null;
    },
    setItem(key, value) {
      assert.equal(key, 'hosttik.crochet-v2.library.v1');
      this.writes++;
      data.set(key, value);
    },
  };
}

function sample() {
  return {
    activeId: 'second',
    projects: [
      { id: 'one', updatedAt: '2026-03-04T11:02:03.456Z', project: newProject({ starting: 6, rows: 2 }) },
      { id: 'second', updatedAt: Date.now(), project: newProject({ mode: 'rounds', starting: 8, rows: 3 }) },
    ],
  };
}

test('library round-trip preserves active project and ignores unrelated v1 records', () => {
  const store = memory();
  const before = [...store.data];
  const lib = createLibrary(store);
  assert.deepEqual(lib.load(), { activeId: null, projects: [] });
  assert.equal(store.writes, 0);
  const data = sample();
  lib.save(data);
  lib.save(data);
  assert.equal(store.writes, 1);
  const reloaded = createLibrary(store).load();
  assert.deepEqual(reloaded, data);
  data.projects[1].project.title = 'New unsaved title';
  assert.notEqual(reloaded.projects[1].project.title, data.projects[1].project.title);
  for (const [key, value] of before) assert.equal(store.data.get(key), value);
});

test('corrupt data is neither interpreted as an empty library nor overwritten by autosave', () => {
  for (const raw of ['', 'null', '[]', '{', '{"projects":[]}', '{"activeId":"a","projects":[]}']) {
    const store = memory();
    store.data.set(LIBRARY_KEY, raw);
    const lib = createLibrary(store);
    assert.throws(() => lib.load(), { code: 'corrupt' });
    assert.throws(() => lib.save(sample()), { code: 'corrupt' });
    assert.equal(store.data.get(LIBRARY_KEY), raw);
    assert.equal(store.writes, 0);
  }
});

test('reject invalid library entries including inactive projects, on read and on write', () => {
  for (const change of [
    db => { db.projects[1].id = db.projects[0].id; db.activeId = 'one'; },
    db => { db.activeId = 'missing'; },
    db => { db.projects[0].updatedAt = 'not a date'; },
    db => { db.projects[0].updatedAt = null; },
    db => { db.projects[0].id = '<svg onload=bad>'; },
    db => { db.projects[0].id = '__proto__'; },
    db => { db.projects[0].project.rows = null; },
    db => { db.projects[0].project.version = 2; },
    db => { db.projects.push(null); },
    db => { while (db.projects.length <= MAX_PROJECTS) db.projects.push({ ...db.projects[0], id: 'p' + db.projects.length }); },
  ]) {
    const data = sample();
    change(data);
    const store = memory();
    const lib = createLibrary(store);
    assert.throws(() => lib.save(data), { code: 'invalid' });
    assert.equal(store.writes, 0);
    store.data.set(LIBRARY_KEY, JSON.stringify(data));
    assert.throws(() => lib.load(), { code: 'corrupt' });
  }
});

test('blocked storage and quota failures remain explicit; retry keeps the last good record', () => {
  const data = sample();
  const blocked = createLibrary({ getItem() { throw new Error('Access denied'); } });
  assert.throws(() => blocked.load(), { code: 'access' });
  assert.throws(() => blocked.save(data), { code: 'access' });
  const store = memory();
  const lib = createLibrary(store);
  lib.save(data);
  const previous = store.data.get(LIBRARY_KEY);
  const write = store.setItem;
  store.setItem = () => { throw new DOMException('Storage full', 'QuotaExceededError'); };
  data.activeId = 'one';
  assert.throws(() => lib.save(data), { code: 'quota' });
  assert.equal(store.data.get(LIBRARY_KEY), previous);
  store.setItem = write;
  lib.save(data);
  assert.deepEqual(createLibrary(store).load(), data);
});

test('a stale tab or unseen existing record cannot silently overwrite a different revision', () => {
  const store = memory();
  const tab = createLibrary(store);
  const stale = createLibrary(store);
  const unseen = createLibrary(store);
  const data = sample();
  tab.save(data);
  const other = stale.load();
  data.projects[0].project.title = 'Title from first tab';
  tab.save(data);
  for (let i = 0; i < 2; i++) {
    assert.throws(() => stale.save(other), { code: 'conflict' });
    assert.throws(() => unseen.save(other), { code: 'conflict' });
  }
  assert.deepEqual(stale.load(), data);
});

test('portable project JSON preserves Unicode and accepts a leading UTF-8 BOM', () => {
  const project = newProject({ starting: 6, rows: 2 });
  project.title = 'Салфетка & Rose 🌹';
  project.rows[0].note = '12 ст. б/н\nповорот';
  const json = serializeProject(project);
  assert.deepEqual(parseProject(json), project);
  assert.deepEqual(parseProject('\uFEFF' + json), project);
  assert.equal(Object.hasOwn(JSON.parse(json), 'activeId'), false);
});

test('all starter projects and a chart at the symbol limit survive editable export', () => {
  const large = newProject({ rows: LIMITS.rows, starting: Math.floor(LIMITS.stitches / LIMITS.rows) });
  for (const row of large.rows) row.note = '毛'.repeat(LIMITS.note);
  for (const project of [template('swatch'), template('granny'), template('blank'), large]) {
    const data = serializeProject(project);
    assert.ok(Buffer.byteLength(data) <= MAX_IMPORT_BYTES);
    assert.deepEqual(parseProject(data), project);
  }
});

test('invalid, oversized, legacy and mismatched project files fail safely', () => {
  for (const bad of [null, '', '{', '[]', 'null', '{}', '{"schema":"crochet-studio-v2","version":2}']) {
    assert.throws(() => parseProject(bad), { code: 'file' });
  }
  assert.throws(() => parseProject('{"schemaVersion":22,"elements":[]}'), { code: 'legacy' });
  assert.throws(() => parseProject(' '.repeat(MAX_IMPORT_BYTES + 1)), { code: 'size' });
  assert.throws(() => parseProject('я'.repeat(MAX_IMPORT_BYTES / 2 + 1)), { code: 'size' });
  for (const change of [
    s => { s.type = 'not-a-stitch'; },
    s => { s.x = 1e99; },
    s => { s.id = '" onload="bad'; },
    s => { s.color = 'url(https://example.invalid/)'; },
    s => { s.color = '#000000" onclick="bad'; },
  ]) {
    const project = newProject({ starting: 6, rows: 2 });
    change(project.rows[0].stitches[0]);
    assert.throws(() => parseProject(JSON.stringify(project)));
    assert.throws(() => serializeProject(project));
  }
  const project = newProject({ starting: 6, rows: 2 });
  project.rows[0].stitches.push({ ...project.rows[0].stitches[0] });
  assert.throws(() => parseProject(JSON.stringify(project)));
});

test('do not pass prototype or markup fields through the JSON boundary', () => {
  const clean = newProject();
  const payload = JSON.stringify(clean).replace('{', '{"__proto__":{"unsafe":true},"innerHTML":"<svg onload=bad>",');
  const normalized = parseProject(payload);
  assert.equal(Object.hasOwn(normalized, '__proto__'), false);
  assert.equal(Object.hasOwn(normalized, 'innerHTML'), false);
  assert.equal(normalized.unsafe, undefined);
  assert.equal({}.unsafe, undefined);
});

test('download basenames keep readable Unicode without paths, extensions via bidi controls or devices', () => {
  assert.equal(safeFilename('  Шаль / № 2?  '), 'Шаль № 2');
  assert.equal(safeFilename('...'), 'crochet');
  assert.equal(safeFilename('CON'), '_CON');
  assert.equal(safeFilename('nul.txt'), '_nul.txt');
  assert.doesNotMatch(safeFilename('../a\\b:\u202etxt'), /[\\/:\u202e]/);
  assert.equal([...safeFilename('🧵'.repeat(100))].length, 60);
});

test('PNG exports double normal chart resolution but limit both canvas edges and total pixels', () => {
  assert.deepEqual(pngDimensions(560, 390), [1120, 780]);
  assert.deepEqual(pngDimensions(10000, 5000), [4096, 2048]);
  for (const pair of [[1, 2000000], [2000000, 1], [8000, 8000]]) {
    const [w, h] = pngDimensions(...pair);
    assert.ok(w >= 1 && h >= 1 && w <= 4096 && h <= 4096 && w * h <= 12 * 1024 * 1024);
  }
  for (const n of [0, -1, Infinity, NaN]) assert.throws(() => pngDimensions(n, 12), { code: 'png' });
});
