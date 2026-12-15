import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PALETTE, LIMITS, newProject, validateProject, template, clone, makeStitch, layoutRow,
  summarizeRow, parseSequence
} from '../src/model.js';

const rowOf = sequence => ({stitches: parseSequence(sequence).map(type => ({type}))});
const symbolsOf = row => row.stitches.map(s => s.type);
const positions = row => row.stitches.map(({x, y, rotation}) => [x, y, rotation]);

test('new charts: one editable empty row, fresh IDs and independent data', () => {
  const blank = newProject();
  assert.equal(blank.schema, 'crochet-studio-v2');
  assert.equal(blank.version, 1);
  assert.equal(blank.rows.length, 1);
  assert.deepEqual(summarizeRow(blank.rows[0]), {written: '', inputs: 0, outputs: 0, count: 0});
  assert.notEqual(blank.rows[0].id, template('blank').rows[0].id);
  const a = makeStitch('sc', 0, 0, {color: '#012ABC', rotation: -12, flip: true});
  const b = makeStitch('sc', 0, 0, a);
  assert.notEqual(a.id, b.id);
  assert.deepEqual({...a, id: b.id}, b);
  assert.throws(() => makeStitch('not-a-stitch', 0, 0));
  assert.throws(() => newProject({starting: -2}));
  assert.throws(() => newProject({rows: 1.5}));
  assert.throws(() => newProject({mode: 'unsupported'}));
  assert.throws(() => template('missing'));
});

test('rows alternate direction, share a centred grid, grow upwards and do not mutate', () => {
  const p = newProject({starting: 3, rows: 3, color: '#334455'});
  assert.deepEqual(p.rows.map(r => r.direction), ['rtl', 'ltr', 'rtl']);
  assert.deepEqual(positions(p.rows[0]), [[30, 0, 0], [0, 0, 0], [-30, 0, 0]]);
  assert.deepEqual(positions(p.rows[1]), [[-30, -30, 0], [0, -30, 0], [30, -30, 0]]);
  const row = p.rows[2];
  const before = clone(row);
  const reshaped = layoutRow(row, 'rows', 2, 4);
  assert.deepEqual(reshaped, row);
  assert.equal(reshaped.stitches[0].color, '#334455');
  reshaped.stitches[0].x += 10;
  assert.deepEqual(row, before);
});

test('round starts at noon and turns its heads outward, clockwise or anticlockwise', () => {
  const row = newProject({mode: 'rounds', starting: 4}).rows[0];
  assert.deepEqual(positions(row), [[0, -30, 0], [-30, 0, 270], [0, 30, 180], [30, 0, 90]]);
  assert.deepEqual(positions(layoutRow({...row, direction: 'cw'}, 'rounds')),
    [[0, -30, 0], [30, 0, 90], [0, 30, 180], [-30, 0, 270]]);
  const ring = makeStitch('mr', 50, 20);
  assert.deepEqual(positions(layoutRow({stitches: [ring]}, 'rounds')), [[50, 20, 0]]);
  const mixed = layoutRow({...row, stitches: [ring, ...row.stitches]}, 'rounds');
  assert.deepEqual(positions(mixed), [[50, 20, 0], [50, -10, 0], [20, 20, 270], [50, 50, 180], [80, 20, 90]]);
});

test('changing round sizes cannot stack adjacent symbols or overlay a previous round', () => {
  const x = 25, y = -40;
  const previous = [];
  for (const n of [12, 6, 24, 18, 12, 8, 6, 1, 0]) {
    const row = newProject({mode: 'rounds', starting: n}).rows[0];
    if (!previous.length) row.stitches.unshift(makeStitch('mr', x, y));
    previous.push(layoutRow(row, 'rounds', previous.length, 9, previous));
  }
  const stitches = previous.flatMap(r => r.stitches);
  stitches.forEach((s, i) => {
    for (const t of stitches.slice(i + 1)) {
      assert.ok(Math.hypot(s.x - t.x, s.y - t.y) >= 29.998);
    }
  });
  assert.equal(previous[1].stitches[0].x, x);
});

test('counts distinguish chart symbols, nominal base uses and posts, excluding ch, sl st and MR', () => {
  const rows = ['MR, 6 sc, sl st', '6 inc', '[sc, inc] x 6', '[sc, dec] x 6', '3 ch, 12 dc'];
  assert.deepEqual(rows.map(s => {
    const {inputs, outputs, count} = summarizeRow(rowOf(s));
    return [inputs, outputs, count];
  }), [[6, 6, 8], [6, 12, 6], [12, 18, 12], [18, 12, 12], [12, 12, 15]]);
  assert.equal(summarizeRow(rowOf('3 dc, 2 ch')).written, '3 dc, 2 ch');
  assert.equal(summarizeRow(rowOf('MR, [3 dc, 2 ch] x 4')).written, 'MR, [3 dc, 2 ch] × 4');
});

test('sequence parser accepts compact counts, US/Russian aliases, nested and consecutive repeats', () => {
  assert.deepEqual(parseSequence('3 dc, 2 ch'), ['dc', 'dc', 'dc', 'ch', 'ch']);
  assert.deepEqual(parseSequence('[dc, ch] x 3'), ['dc', 'ch', 'dc', 'ch', 'dc', 'ch']);
  assert.deepEqual(parseSequence('КА; 3вп, 2СБН, [Пр., (ПССН, ССН) × 2, УБ.] х2, СС2Н, сс'),
    parseSequence('MR,3ch,2sc,[inc,2[hdc,dc],sc2tog]x2,tr,sl st'));
  for (const s of PALETTE) {
    for (const spelling of [s.id, s.abbr, s.abbrRu]) assert.deepEqual(parseSequence(spelling), [s.id]);
  }
});

test('invalid input, deep grouping, overflow and repeat bombs fail instead of truncating the row', () => {
  for (const s of ['', ' ', null, 'dc ?', 'unknown', '-1 sc', '2.5 sc', '0 ch', '2', '[sc',
    '[] x3', '(dc]', 'sc,', ',dc', 'tr,,sc', 'ch x', 'dc x -1', 'dc x0', 'x3',
    '['.repeat(9) + 'sc' + ']'.repeat(9), '9'.repeat(1000) + ' sc', ' '.repeat(16_001),
    '[sc, ch]x' + LIMITS.sequence, '[dc x1000] x 1000', 'sc x' + LIMITS.sequence + ', tr']) {
    assert.throws(() => parseSequence(s), undefined, String(s).slice(0, 80));
  }
  assert.equal(parseSequence(LIMITS.sequence + ' ch').length, LIMITS.sequence);
});

test('templates are fresh editable charts; summaries round-trip all stitches in working order', () => {
  const granny = template('granny');
  const swatch = template('swatch');
  assert.deepEqual(granny.rows.map(r => summarizeRow(r).outputs), [12, 24, 36, 48]);
  assert.deepEqual(granny.rows.map(r => r.stitches.filter(s => s.type === 'ch').length), [8, 12, 16, 20]);
  assert.equal(granny.rows.flatMap(symbolsOf).filter(t => t === 'mr').length, 1);
  assert.deepEqual(swatch.rows.map(r => r.stitches.length), [15, 14, 14, 14, 14]);
  assert.equal(swatch.rows[0].stitches.at(-2).x, swatch.rows[1].stitches[0].x);
  for (const chart of [granny, swatch]) {
    const loaded = validateProject(JSON.parse(JSON.stringify(chart)));
    assert.deepEqual(loaded, chart);
    for (const r of loaded.rows) assert.deepEqual(parseSequence(summarizeRow(r).written), symbolsOf(r));
  }
  assert.notEqual(template('granny').rows[1].id, granny.rows[1].id);
});

test('validateProject preserves Unicode and on-chart edits, strips extra fields, and copies deeply', () => {
  const project = newProject({title: 'Мотив 🌸', starting: 1});
  project.rows[0].note = 'Цвет №1\n3 ВП';
  const symbol = project.rows[0].stitches[0];
  Object.assign(symbol, {x: 2.5, y: -7.5, flip: true, rotation: -360.75, extra: '#ff00ff'});
  const loaded = validateProject({...project, lastView: 'not persisted'});
  assert.equal(loaded.title, project.title);
  assert.equal(loaded.rows[0].note, project.rows[0].note);
  assert.ok(!('lastView' in loaded));
  assert.ok(!('extra' in loaded.rows[0].stitches[0]));
  loaded.rows[0].stitches[0].x = 30;
  assert.equal(symbol.x, 2.5);
});

test('validateProject rejects bad structure, references, non-finite fields, unsafe colors and lengths', () => {
  for (const data of [null, {}, false, [], 'invalid']) assert.throws(() => validateProject(data));
  for (const change of [
    p => {p.schema = 'v1';}, p => {p.version++;}, p => {p.mode = 'other';},
    p => {p.title = 'a'.repeat(LIMITS.title + 1);}, p => {p.rows = [];}, p => {p.rows = [null];},
    (p, r) => {r.note = 7;}, (p, r) => {r.note = 'a'.repeat(LIMITS.note + 1);},
    (p, r) => {r.direction = 'cw';}, (p, r) => {r.stitches = [null];}, (p, r) => {r.stitches = {};},
    (p, r, s) => {s.id = r.id;}, (p, r, s) => {s.id = p.rows[1].stitches[0].id;},
    (p, r, s) => {s.id = '__proto__';}, (p, r, s) => {s.type = 'not-a-stitch';},
    (p, r, s) => {s.x = Infinity;}, (p, r, s) => {s.y = NaN;}, (p, r, s) => {s.rotation = '5';},
    (p, r, s) => {s.y = 1e99;}, (p, r, s) => {s.color = 'url(https://example.org)';},
    (p, r, s) => {s.color = '#ffffff"';}, (p, r, s) => {s.flip = 0;}
  ]) {
    const p = newProject({starting: 1, rows: 2});
    change(p, p.rows[0], p.rows[0].stitches[0]);
    assert.throws(() => validateProject(p), undefined, change.toString());
  }
});

test('chart capacity is checked before generation and across all rows on import', () => {
  const full = newProject({rows: 2, starting: LIMITS.stitches / 2});
  assert.equal(validateProject(full).rows.flatMap(symbolsOf).length, LIMITS.stitches);
  full.rows[1].stitches.push(makeStitch('ch', 2, 2));
  assert.throws(() => validateProject(full));
  assert.throws(() => newProject({rows: LIMITS.rows + 1}));
  assert.throws(() => newProject({starting: LIMITS.stitches, rows: 2}));
});

test('post stitches, back loops, puff and dc3tog use the same palette and parser in both languages', () => {
  const sequence = 'dtr, FPdc, BPdc, sc BLO, puff3, dc3tog';
  const row = rowOf(sequence);
  assert.deepEqual(symbolsOf(row), ['dtr', 'fpdc', 'bpdc', 'scblo', 'puff3', 'dc3tog']);
  assert.deepEqual(parseSequence('СС3Н, ЛРССН, ИРССН, СБН за ЗП, ПШ3, 3ССНвм'), symbolsOf(row));
  assert.deepEqual(summarizeRow(row), {written: sequence, inputs: 8, outputs: 6, count: 6});
});

test('Russian starter charts are editable data; switching notation does not translate saved notes', () => {
  for (const kind of ['blank', 'swatch', 'granny']) {
    const localized = validateProject(template(kind, 'ru'));
    const original = template(kind);
    assert.match(localized.title, /[А-Яа-я]/);
    localized.rows.forEach((row, i) => {
      assert.match(row.name, /[А-Яа-я]/);
      assert.deepEqual(symbolsOf(row), symbolsOf(original.rows[i]));
      assert.deepEqual(positions(row), positions(original.rows[i]));
      if (row.stitches.length) {
        assert.match(row.note, /[А-Яа-я]/);
        assert.deepEqual(parseSequence(summarizeRow(row, 'ru').written), symbolsOf(row));
      }
    });
  }
  const row = template('granny', 'ru').rows[0];
  row.note = 'Моя заметка — keep this text';
  assert.equal(summarizeRow(row, 'ru').written, 'КА, [3 ССН, 2 ВП] × 4');
  assert.equal(summarizeRow(row).written, 'MR, [3 dc, 2 ch] × 4');
  assert.equal(row.note, 'Моя заметка — keep this text');
});

test('all supported symbols can be read back from Russian shorthand, including multiword labels', () => {
  const r = rowOf('MR, [dtr, fpdc, bpdc, scblo, puff3, 2 dc3tog, sc, 2 inc, dec, ch, tr, dc, hdc] x 4, sl st');
  const summary = summarizeRow(r, 'ru');
  assert.deepEqual(parseSequence(summary.written), symbolsOf(r));
  assert.match(summary.written, /^КА, \[.*\] × 4, СС$/);
});

test('front and back post hook directions survive replacing a mirrored symbol', () => {
  for (const type of ['fpdc', 'bpdc']) {
    assert.equal(makeStitch(type, 5, 6, {flip: true}).flip, false);
    const p = newProject({starting: 2});
    const [post, ordinary] = p.rows[0].stitches;
    post.flip = ordinary.flip = true;
    post.type = type;
    const [loadedPost, loadedOther] = validateProject(p).rows[0].stitches;
    assert.equal(loadedPost.type, type);
    assert.equal(loadedPost.flip, false);
    assert.equal(loadedOther.flip, true);
    assert.equal(post.flip, true);
  }
});
