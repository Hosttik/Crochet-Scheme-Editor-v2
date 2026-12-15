import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PALETTE, newProject, makeStitch, template } from '../src/model.js';
import { glyph, renderSvgMarkup, screenPoint } from '../src/canvas.js';

function fullChart() {
  const project = newProject({title: 'Салфетка «Мечта» & <Лён> 🧶', mode: 'rows', rows: 1});
  project.rows[0].stitches = PALETTE.map(({id}, i) =>
    makeStitch(id, (i % 5) * 55.5 - 90, Math.floor(i / 5) * 65.25, {
      color: i % 2 ? '#26776f' : '#b75440', rotation: (i + 1) * 22.5, flip: i % 2 === 0,
    }));
  return project;
}

function dimensions(svg) {
  const [, w, h] = svg.match(/<svg [^>]*width="(\d+)" height="(\d+)"/);
  assert.ok(+w > 0 && +h > 0);
  assert.ok(svg.includes(`viewBox="0 0 ${w} ${h}"`));
  return [+w, +h];
}

test('every stitch has a distinct currentColor symbol, unknown keys cannot inject markup', () => {
  const symbols = PALETTE.map(({id}) => glyph(id));
  assert.ok(symbols.length >= 15);
  assert.equal(new Set(symbols).size, PALETTE.length);
  for (const mark of symbols) {
    assert.match(mark, /stroke="currentColor"/);
    assert.doesNotMatch(mark, /href=|onload|style=|<script|<image|url\(/i);
  }
  for (const key of ['__proto__', 'constructor', 'toString', '<script/>', null, undefined]) {
    assert.equal(glyph(key), '');
  }
});

test('standalone artwork preserves position, flip, rotation and color and fits every mark', () => {
  const p = fullChart();
  // Push a rotated post far outside the default on-screen view.
  p.rows[0].stitches[5].x = -1253.125;
  p.rows[0].stitches[5].y = 766.75;
  const before = JSON.stringify(p);
  const svg = renderSvgMarkup(p, {legend: false, title: false, background: 'transparent'});
  const [width, height] = dimensions(svg);
  assert.equal(JSON.stringify(p), before);
  assert.doesNotMatch(svg, /<text|<title|<rect|<image|<use|data-stitch-id|href=|url\(/i);
  const [, tx, ty] = svg.match(/<g transform="translate\(([^ ]+) ([^)]+)\)">/);
  for (const s of p.rows[0].stitches) {
    const expected = `translate(${s.x} ${s.y}) rotate(${s.rotation})${s.flip ? ' scale(-1 1)' : ''}`;
    assert.ok(svg.includes(`transform="${expected}" color="${s.color}">${glyph(s.type)}`), s.type);
    // Each original 30×30 mark fits in a 22-unit disk at arbitrary angles.
    const x = s.x + +tx, y = s.y + +ty;
    assert.ok(Math.min(x, y, width - x, height - y) >= 22, s.type);
  }
});

test('Russian key fits long labels and four-digit totals; text is escaped and graphemes stay whole', () => {
  const p = fullChart();
  const crowded = p.rows[0].stitches;
  while (crowded.length < 1500) crowded.push(makeStitch('scblo', 100, 100));
  const svg = renderSvgMarkup(p, {lang: 'ru'});
  const [width, height] = dimensions(svg);
  assert.ok(svg.includes('<title>Салфетка «Мечта» &amp; &lt;Лён&gt; 🧶</title>'));
  assert.ok(svg.includes('Условные обозначения'));
  const backLoops = crowded.filter(s => s.type === 'scblo').length;
  assert.ok(svg.includes('× ' + backLoops));
  // Inspect the actual exported key, not the live UI. The reserved label
  // width accommodates Cyrillic at 13px plus a separate count column.
  const entries = [...svg.matchAll(/<g transform="translate\((\d+) (\d+)\)" font-size="13">.*?<text x="(\d+)" y="5">([^<]+)<\/text><text x="(\d+)" y="5" text-anchor="end">× (\d+)<\/text><\/g>/g)];
  assert.equal(entries.length, PALETTE.length);
  for (const [i, [, x, y, offset, text, countX]] of entries.entries()) {
    const entry = PALETTE[i];
    assert.equal(text, entry.labelRu + ' (' + entry.abbrRu + ')');
    assert.ok(+offset + text.length * 8 + 42 <= +countX, text);
    assert.ok(+x + +countX <= width - 18 && +y + 14 < height, text);
    if (i) assert.ok(+y - Number(entries[i - 1][2]) >= 25);
  }
  const family = '👩🏽‍💻';
  p.title = family.repeat(16);
  const lines = [...renderSvgMarkup(p, {legend: false}).matchAll(/<text [^>]*>([^<]*)<\/text>/g)].map(m => m[1]);
  assert.ok(lines.length > 1);
  assert.equal(lines.join(''), p.title);
  if (typeof Intl.Segmenter === 'function') for (const line of lines) assert.equal(line.replaceAll(family, ''), '');
});

test('only used symbols appear in the key; no control strings, private notes or external resources', () => {
  const p = template('granny');
  p.title = 'Unsafe\u0000\u202e</title><script>1</script> "quoted" & 🧶';
  p.rows[0].note = 'Private note, not for printing';
  p.rows[0].id = 'bad"><image href="https://invalid.example/';
  const [first, second] = p.rows[0].stitches;
  first.color = 'url(https://invalid.example/color)';
  second.rotation = '0)"><script>alert(1)</script>';
  p.rows[0].stitches.push({type: 'constructor', x: NaN, y: Infinity});
  const svg = renderSvgMarkup(p, {background: '" onload="bad()'});
  assert.match(svg, /&lt;\/title&gt;&lt;script&gt;1&lt;\/script&gt;/);
  assert.match(svg, /&quot;quoted&quot; &amp; 🧶/);
  assert.match(svg, /Stitch key/);
  assert.match(svg, /Double crochet \(dc\)/);
  assert.doesNotMatch(svg, /\u0000|\u202e|<script|<image|url\(|invalid\.example|onload=|NaN|Infinity|Private note|Single crochet/);
  const blank = renderSvgMarkup(newProject({starting: 0}), {title: false});
  dimensions(blank);
  assert.doesNotMatch(blank, /<text|<title|Infinity|NaN/);
});

test('screenPoint maps letterboxed SVG coordinates and respects the native inverse CTM', () => {
  const fallback = {
    getBoundingClientRect: () => ({left: 31, top: 47, width: 1100, height: 650}),
    viewBox: {baseVal: {x: -420, y: -335, width: 900, height: 650}},
  };
  assert.deepEqual(screenPoint(fallback, 581, 372), {x: 30, y: -10});
  const native = {
    getScreenCTM: () => ({inverse: () => ({a: .5, d: .5, e: -5, f: -12})}),
    createSVGPoint: () => ({matrixTransform(m) { return {x: this.x * m.a + m.e, y: this.y * m.d + m.f}; }}),
  };
  assert.deepEqual(screenPoint(native, 220, 4), {x: 105, y: -10});
});
