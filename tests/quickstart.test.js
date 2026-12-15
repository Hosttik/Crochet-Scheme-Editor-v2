import test from 'node:test';
import assert from 'node:assert/strict';
import {LIMITS, PALETTE, summarizeRow, template, validateProject} from '../src/model.js';
import {createQuickProject, parseRowLines, previewCounts} from '../src/quickstart.js';

function stripIds(project) {
  return {...project, rows: project.rows.map(({id, stitches, ...row}) => ({
    ...row, stitches: stitches.map(({id, ...stitch}) => stitch)
  }))};
}

const types = row => row.stitches.map(s => s.type);

function measured(opts, chart = createQuickProject(opts)) {
  const sums = chart.rows.map(r => summarizeRow(r));
  const result = {
    rows: chart.rows.length,
    symbols: sums.reduce((total, s) => total + s.count, 0),
    worked: sums.reduce((total, s) => total + s.outputs, 0)
  };
  assert.deepEqual(previewCounts(opts), result);
  return result;
}

test('flat starter makes 15 chains and 14 sc in each working row, aligned and in turn order', () => {
  const opts = {kind: 'rows', count: 14, rowCount: 3, type: 'sc', title: ' Sample '};
  const chart = createQuickProject(opts);
  assert.deepEqual(validateProject(chart), chart);
  assert.equal(chart.title, 'Sample');
  assert.equal(chart.mode, 'rows');
  assert.deepEqual(chart.rows.map(r => r.name), ['Foundation chain', 'Row 1', 'Row 2', 'Row 3']);
  assert.deepEqual(chart.rows.map(r => r.direction), ['rtl', 'ltr', 'rtl', 'ltr']);
  const [foundation, first] = chart.rows;
  assert.deepEqual(types(foundation), Array(15).fill('ch'));
  for (const row of chart.rows.slice(1)) assert.deepEqual(types(row), Array(14).fill('sc'));
  assert.ok(foundation.stitches.at(-1).x < first.stitches[0].x);
  assert.deepEqual(foundation.stitches.slice(0, -1).map(s => s.x).reverse(), first.stitches.map(s => s.x));
  assert.deepEqual(chart.rows.map(r => r.stitches[0].y), [0, -30, -60, -90]);
  assert.deepEqual(measured(opts, chart), {rows: 4, symbols: 57, worked: 42});
});

test('foundation is optional; plans do not claim all chart types are physical patterns', () => {
  const options = {kind: 'rows', lang: 'ru', count: 4, rowCount: 2, type: 'dc', foundation: false};
  const chart = createQuickProject(options);
  assert.equal(chart.title, 'Новая схема рядами');
  assert.deepEqual(chart.rows.map(r => r.name), ['Ряд 1', 'Ряд 2']);
  assert.ok(chart.rows.every(r => r.note.includes('заготовка')));
  assert.deepEqual(chart.rows.map(r => types(r)), [Array(4).fill('dc'), Array(4).fill('dc')]);
  assert.deepEqual(measured(options, chart), {rows: 2, symbols: 8, worked: 8});
});

test('sc rounds use real grouped increases and consecutive base/output counts', () => {
  const opts = {kind: 'rounds', count: 6, rowCount: 5, type: 'sc', lang: 'ru'};
  const chart = createQuickProject(opts);
  assert.equal(chart.mode, 'rounds');
  assert.ok(chart.rows.every(r => r.direction === 'ccw'));
  assert.ok(chart.rows.every((r, i) => r.name === 'Круг ' + (i + 1)));
  assert.match(chart.rows[0].note, /не обязательно будет плоским/);
  const ring = chart.rows[0].stitches[0];
  assert.deepEqual([ring.type, ring.x, ring.y], ['mr', 0, 0]);
  assert.deepEqual(types(chart.rows[0]).slice(1), Array(6).fill('sc'));
  assert.deepEqual(types(chart.rows[1]), Array(6).fill('inc'));
  assert.deepEqual(types(chart.rows[2]), Array.from({length: 6}, () => ['sc', 'inc']).flat());
  assert.deepEqual(chart.rows.map(r => {
    const {inputs, outputs} = summarizeRow(r);
    return [inputs, outputs];
  }), [[6, 6], [6, 12], [12, 18], [18, 24], [24, 30]]);
  const position = s => Math.hypot(s.x, s.y);
  for (let i = 1; i < chart.rows.length; i++) {
    const next = chart.rows[i].stitches.map(position);
    const previous = chart.rows[i - 1].stitches.map(position);
    assert.ok(Math.min(...next) - Math.max(...previous) >= 29.998);
  }
  assert.deepEqual(measured(opts, chart), {rows: 5, symbols: 67, worked: 90});
});

test('other round stitches remain editable graphic starters, never mislabeled as sc increases', () => {
  const opts = {kind: 'rounds', count: 6, rowCount: 3, type: 'dc', foundation: false};
  const chart = createQuickProject(opts);
  assert.deepEqual(chart.rows.map(r => r.stitches.length), [7, 12, 18]);
  assert.ok(chart.rows.every(r => r.note.includes('Chart starter only')));
  assert.ok(chart.rows.flatMap(types).every(type => type === 'dc' || type === 'mr'));
  assert.deepEqual(measured(opts, chart), {rows: 3, symbols: 37, worked: 36});
});

test('free and granny use existing editable templates without inventing geometry or varying granny', () => {
  const free = {kind: 'free', count: 9999, rowCount: 500, type: 'not used', lang: 'ru'};
  const empty = createQuickProject(free);
  assert.equal(empty.title, 'Схема без названия');
  assert.equal(empty.mode, 'rows');
  assert.deepEqual(measured(free, empty), {rows: 1, symbols: 0, worked: 0});

  const granny = {kind: 'granny', title: 'Мой квадрат', count: 99, rowCount: 1, type: 'sc', lang: 'ru'};
  const square = createQuickProject(granny);
  const exact = template('granny', 'ru');
  exact.title = granny.title;
  assert.deepEqual(stripIds(square), stripIds(exact));
  assert.deepEqual(measured(granny, square), {rows: 4, symbols: 177, worked: 120});
  assert.notEqual(createQuickProject(granny).rows[0].id, square.rows[0].id);
});

test('starter limits base + working rows and total stored signs, not nominal outputs', () => {
  assert.deepEqual(measured({kind: 'rows', rowCount: LIMITS.rows - 1, count: 1}), {rows: 100, symbols: 101, worked: 99});
  assert.deepEqual(measured({kind: 'rows', rowCount: LIMITS.rows, count: 1, foundation: false}), {rows: 100, symbols: 100, worked: 100});
  assert.equal(measured({kind: 'rows', rowCount: 1, count: LIMITS.stitches, foundation: false}).symbols, LIMITS.stitches);
  assert.equal(measured({kind: 'rounds', rowCount: 2, count: 749}).worked, 2247);
  for (const opts of [
    {kind: 'rows', rowCount: LIMITS.rows, count: 1, foundation: true},
    {kind: 'rows', rowCount: LIMITS.rows + 1, count: 1, foundation: false},
    {kind: 'rows', rowCount: 1, count: LIMITS.stitches, foundation: true},
    {kind: 'rounds', rowCount: 2, count: 750}, {kind: 'rounds', rowCount: 3, count: 250, type: 'dc'},
    {kind: 'not-real'}, {title: 'x'.repeat(LIMITS.title + 1)}, {title: '\u0000'},
    {count: '6'}, {count: 0}, {count: 1.5}, {count: Infinity}, {rowCount: 0},
    {type: 'mr'}, {type: 'not a stitch'}, {foundation: 'yes'}
  ]) {
    assert.throws(() => previewCounts(opts), undefined, JSON.stringify(opts));
    assert.throws(() => createQuickProject(opts), undefined, JSON.stringify(opts));
  }
});

test('preview counts match real charts across all working stitch types and both layouts', () => {
  for (const {id: type} of PALETTE) {
    if (type === 'mr') continue;
    measured({kind: 'rows', count: 4, rowCount: 3, type});
    measured({kind: 'rounds', count: 7, rowCount: 4, type});
  }
});

test('multiline parser handles whitespace, optional row numbers, CRLF and common EN/RU aliases', () => {
  assert.deepEqual(parseRowLines(''), []);
  assert.deepEqual(parseRowLines('\r\n\t \r  \n'), []);
  assert.deepEqual(parseRowLines('\uFEFF Row 1: 15 ch\r\n  \r\nРяд 2: 14 СБН\rRound 3: [СБН, Пр.] × 2\n R4: ВП, dc, sl st'), [
    Array(15).fill('ch'), Array(14).fill('sc'), ['sc', 'inc', 'sc', 'inc'], ['ch', 'dc', 'slst']
  ]);
});

test('multiline parser identifies failed physical line and never returns a truncated batch', () => {
  assert.throws(() => parseRowLines('2 sc\n\n\t\nbad-token\n2 dc'), error =>
    error.line === 4 && error.message === 'Line 4: Unknown symbol: bad' && Boolean(error.cause));
  assert.throws(() => parseRowLines('2 sc\n\nРяд 3: [сбн, пр', 'ru'), error =>
    error.line === 3 && error.message === 'Строка 3: Нет закрывающей скобки ]');
  assert.throws(() => parseRowLines('2 ch\nRow 2:'), error => error.line === 2);
  assert.throws(() => parseRowLines(Array(LIMITS.rows + 1).fill('sc').join('\n')), error =>
    error.line === 101 && error.message.includes('100 rows'));
  assert.throws(() => parseRowLines('1500 sc\r\n\n1 ch'), error =>
    error.line === 3 && error.message.includes('1500 symbols in total'));
  assert.equal(parseRowLines(Array(LIMITS.rows).fill('15 sc').join('\n')).flat().length, LIMITS.stitches);
  assert.throws(() => parseRowLines(null));
  assert.throws(() => parseRowLines(' '.repeat(64_001)));
});
