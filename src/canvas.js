import { PALETTE } from './model.js?v=0.7.0';

const NS = 'http://www.w3.org/2000/svg';
const INK = '#263e4d';
const STEP = 30;
const MAX_RINGS = 96;
const layers = new WeakMap();
let sequence = 0;

// Hand-drawn chart marks in a 30 × 30 cell; the head of a post is at the top.
// Reference: https://www.craftyarncouncil.com/standards/crochet-chart-symbols
// Only these static fragments ever go through innerHTML, never a project string.
const path = d => `<path d="${d}"/>`;
const marks = Object.freeze({
  ch: '<ellipse rx="9" ry="3.5"/>',
  slst: '<circle r="3.6" fill="currentColor" stroke="none"/>',
  sc: path('M-6.5-7.5 6.5 7.5 M-6.5 7.5 6.5-7.5'),
  hdc: path('M-5.5-8 H5.5 M0-8 V8'),
  dc: path('M-5.5-11 H5.5 M0-11 V11 M-4-3 4 1'),
  tr: path('M-5.5-12 H5.5 M0-12 V12 M-4-5 4-1 M-4 0 4 4'),
  dtr: path('M-5.5-12.5 H5.5 M0-12.5 V12.5 M-4-7 4-3 M-4-2 4 2 M-4 3 4 7'),
  fpdc: path('M-5.5-11 H5.5 M0-11 V8 C0 14-9 12-6 7 M-4-3 4 1'),
  bpdc: path('M-5.5-11 H5.5 M0-11 V8 C0 14 9 12 6 7 M-4-3 4 1'),
  scblo: path('M-6.5-10 6.5 4 M-6.5 4 6.5-10 M-7 11 Q0 4 7 11'),
  puff3: path('M-5-9 H5 M0-9 V9 M-2-9 C-10-4-10 4-2 9 M2-9 C10-4 10 4 2 9'),
  dc3tog: path('M-5-11 H5 M-11 11 0-11 11 11 M0-11 V11 M-9 1-4 3 M-2.5 1 2.5 3 M4 1 9 3'),
  inc: path('M-9-8.5 0 8.5 9-8.5 M-8 .5 -2-2.5 M2-2.5 8 .5'),
  dec: path('M-9 8.5 0-8.5 9 8.5 M-8-.5 -2 2.5 M2 2.5 8-.5'),
  mr: path('M12 5 Q6 13-2 10 A10.3 10.3 0 1 1 9-3 C11 4 4 9-2 6 C-8 3-6-4-2-5'),
  spacer: '',
});
const supported = type => typeof type === 'string' && Object.hasOwn(marks, type);

export function glyph(type) {
  return supported(type) && marks[type]
    ? `<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${marks[type]}</g>`
    : '';
}

const finite = (n, fallback = 0) => Number.isFinite(n) ? n : fallback;
const color = (value, fallback = INK) => typeof value === 'string'
  && /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(value) ? value : fallback;
const transform = (x, y, angle, flip) => `translate(${x} ${y})${angle ? ' rotate(' + angle + ')' : ''}${flip ? ' scale(-1 1)' : ''}`;

function attrs(el, values) {
  for (const [k, v] of Object.entries(values)) {
    if (el.getAttribute(k) !== String(v)) el.setAttribute(k, v);
  }
  return el;
}

function add(parent, tag, values = {}) {
  const node = parent.ownerDocument.createElementNS(NS, tag);
  parent.appendChild(node);
  return attrs(node, values);
}

function mount(svg) {
  const prefix = 'crochet-' + ++sequence + '-';
  svg.replaceChildren();
  attrs(svg, { preserveAspectRatio: 'xMidYMid meet' });
  const defs = add(svg, 'defs');
  for (const type of Object.keys(marks)) {
    add(defs, 'g', {id: prefix + type}).innerHTML = glyph(type);
  }
  // Scope hover/selection to this canvas. The stroke never swells into adjacent cells.
  add(defs, 'style').textContent = `
    .${prefix}marks [data-stitch-id] rect { fill: transparent; pointer-events: all; }
    .${prefix}marks [data-stitch-id]:hover rect { fill: #17695314; stroke: #17695373; }
    .${prefix}marks [data-stitch-id][data-selected] rect { fill: #296ba51c; stroke: #296ba5; stroke-width: 1.6; }
  `;
  const pattern = add(defs, 'pattern', {
    id: prefix + 'dots', patternUnits: 'userSpaceOnUse',
  });
  const dots = add(pattern, 'g', { fill: '#e5e0d7' });
  for (let x = 5; x < STEP; x += 10) for (let y = 5; y < STEP; y += 10) {
    if (x !== 15 || y !== 15) add(dots, 'circle', {cx: x, cy: y, r: 0.62});
  }
  const majorDot = add(pattern, 'circle', {fill: '#d8d4cb'});
  // A central cross tiles without clipping half-strokes on the tile edges.
  // Its intersections coincide with the old dots and the Cartesian snap lattice.
  const square = add(defs, 'pattern', {
    id: prefix + 'square', patternUnits: 'userSpaceOnUse', fill: 'none',
  });
  const fine = add(square, 'path', {stroke: '#edf0f5', d: 'M0 5H30 M0 25H30 M5 0V30 M25 0V30'});
  const major = add(square, 'path', {stroke: '#dce3ed'});
  const inert = {'pointer-events': 'none', 'aria-hidden': 'true'};
  const ref = add(svg, 'image', {...inert, display: 'none', preserveAspectRatio: 'xMidYMid meet'});
  const grid = add(svg, 'rect', {...inert, fill: `url(#${prefix}dots)`});
  const radial = add(svg, 'path', {...inert, 'data-grid': 'radial', fill: 'none', stroke: '#dce3ed',
    'vector-effect': 'non-scaling-stroke'});
  const guides = add(svg, 'path', {...inert, fill: 'none', stroke: '#adc5ba',
    'stroke-dasharray': '4 6', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke'});
  const active = add(svg, 'path', {...inert, fill: '#d9f1e7', 'fill-opacity': .6});
  const stitches = add(svg, 'g', {class: prefix + 'marks'});
  const box = add(svg, 'rect', {...inert, fill: '#296ba5', 'fill-opacity': .08, stroke: '#296ba5',
    'stroke-width': 1.4, 'stroke-dasharray': '5 3', 'vector-effect': 'non-scaling-stroke'});
  const pointer = add(svg, 'use', {...inert, opacity: .58});
  const cache = {prefix, ref, grid, pattern, dots, majorDot, square, major, fine, radial,
    guides, active, stitches, box, pointer, items: new Map(), frame: 0};
  layers.set(svg, cache);
  return cache;
}

// Radial helpers are only drawing aids, not inferred stitches. Limit the number
// of rings to the visible scale, even for projects containing hundreds of rows.
function guidesPath(rounds, extent, step = STEP, first = step) {
  if (!rounds) return `M${-extent} 0 H${extent} M0 ${-extent} V${extent}`;
  let d = '';
  for (let i = 0; i < 6; i++) {
    const x = Math.cos(i * Math.PI / 6) * extent;
    const y = Math.sin(i * Math.PI / 6) * extent;
    d += `M${-x} ${-y} L${x} ${y}`;
  }
  for (let i = 0; i < MAX_RINGS; i++) {
    const r = first + i * step;
    if (r > extent) break;
    d += `M${r} 0 A${r} ${r} 0 1 1 ${-r} 0 A${r} ${r} 0 1 1 ${r} 0`;
  }
  return d;
}

// Grid modes are independent of project layout, snap and the dashed guides.
// xMidYMid meet exposes extra world space on tall phones and wide displays.
function drawGrid(svg, cache, state, {x, y, w, h, cx, cy}) {
  const mode = state.gridMode ?? (state.grid ? 'dots' : 'off');
  const cartesian = mode === 'dots' || mode === 'square';
  const width = svg.clientWidth || 900, height = svg.clientHeight || 650;
  attrs(cache.grid, {display: cartesian ? 'inline' : 'none'});
  attrs(cache.radial, {display: mode === 'radial' ? 'inline' : 'none'});
  if (!cartesian && mode !== 'radial') return;
  const scale = Math.min(width / w, height / h);
  const a = width / (2 * scale), b = height / (2 * scale);
  // Hide intermediate lines at low zoom, always keeping the same world origin.
  const minimum = Math.max(9 / scale, 2 * Math.hypot(a, b) / MAX_RINGS);
  const step = STEP * 2 ** Math.max(0, Math.ceil(Math.log2(minimum / STEP)));
  if (mode === 'radial') {
    // Skip every circle closer than the nearest visible point. Cost depends
    // on the viewport, never the number of rows or distance panned.
    const dx = Math.abs(x - cx), dy = Math.abs(y - cy);
    const near = Math.hypot(Math.max(0, dx - a), Math.max(0, dy - b));
    const first = Math.max(1, Math.ceil(near / step)) * step;
    const far = Math.hypot(dx + a, dy + b);
    attrs(cache.radial, {transform: transform(cx, cy), d: guidesPath(true, far, step, first)});
    return;
  }
  attrs(cache.grid, {'data-grid': mode, fill: `url(#${cache.prefix}${mode})`,
    x: x - a - step, y: y - b - step, width: 2 * (a + step), height: 2 * (b + step)});
  const m = step / 2;
  const tile = {x: -m, y: -m, width: step, height: step};
  if (mode === 'dots') {
    attrs(cache.pattern, tile);
    attrs(cache.majorDot, {cx: m, cy: m, r: Math.max(1.15, .9 / scale)});
    attrs(cache.dots, {display: step === STEP && state.zoom >= 1.8 ? 'inline' : 'none'});
  } else {
    attrs(cache.square, {...tile, 'stroke-width': 1 / scale});
    attrs(cache.major, {d: `M0 ${m}H${step} M${m} 0V${step}`});
    attrs(cache.fine, {display: step === STEP && scale >= 1.8 ? 'inline' : 'none'});
  }
}

function reference(cache, ref) {
  // Preview only a local raster. References are never embedded in the exported chart.
  const href = ref?.href;
  const local = typeof href === 'string' && (/^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(href)
    || (href.startsWith('blob:') && href.startsWith('blob:' + cache.ref.ownerDocument.location?.origin + '/')));
  if (!local) {
    cache.ref.removeAttribute('href');
    attrs(cache.ref, {display: 'none'});
    return;
  }
  const width = Math.max(1, finite(ref.width, 600));
  const height = Math.max(1, finite(ref.height, 400));
  attrs(cache.ref, {display: 'inline', opacity: Math.max(0, Math.min(1, finite(ref.opacity, .3))),
    width, height, x: -width / 2, y: -height / 2});
  if (cache.ref.getAttribute('href') !== href) cache.ref.setAttribute('href', href);
}

// Slightly smaller hit areas for slender posts keep tightly spaced fans editable.
// Transparent areas are real targets, so thin strokes needn't be hit exactly.
function createItem(cache, id) {
  const g = add(cache.stitches, 'g', {'data-stitch-id': id});
  const hit = add(g, 'rect', {rx: 4, 'vector-effect': 'non-scaling-stroke'});
  const use = add(g, 'use', {'pointer-events': 'none'});
  const item = {g, hit, use};
  cache.items.set(id, item);
  return item;
}

function updateItem(item, cache, stitch, x, y, rowId, selected, dimmed) {
  const {type, rotation, flip} = stitch;
  if (item.type !== type) {
    const [w, h] = type === 'ch' ? [23, 16] : type === 'slst' ? [16, 16]
      : ['dc', 'tr', 'hdc', 'dtr', 'fpdc', 'bpdc'].includes(type) ? [16, 27] : [25, 25];
    attrs(item.hit, {width: w, height: h, x: -w / 2, y: -h / 2});
    attrs(item.use, {href: '#' + cache.prefix + type});
    item.type = type;
  }
  if (item.x !== x || item.y !== y || item.rotation !== rotation || item.flip !== flip) {
    item.g.setAttribute('transform', transform(x, y, finite(rotation), flip));
    Object.assign(item, {x, y, rotation, flip});
  }
  if (item.color !== stitch.color) {
    item.g.setAttribute('color', color(stitch.color));
    item.color = stitch.color;
  }
  if (item.rowId !== rowId) {
    item.g.setAttribute('data-row-id', rowId);
    item.rowId = rowId;
  }
  if (item.selected !== selected) {
    item.g.toggleAttribute('data-selected', selected);
    item.selected = selected;
  }
  if (item.dimmed !== dimmed) {
    if (dimmed) item.g.setAttribute('opacity', '.23');
    else item.g.removeAttribute('opacity');
    item.dimmed = dimmed;
  }
  item.frame = cache.frame;
}

export function renderCanvas(svg, project, state = {}) {
  const cache = layers.get(svg) ?? mount(svg);
  cache.frame++;
  const zoom = Math.max(.01, finite(state.zoom, 1));
  const x = finite(state.pan?.x), y = finite(state.pan?.y);
  const w = 900 / zoom, h = 650 / zoom;
  const cx = finite(state.center?.x), cy = finite(state.center?.y);
  const rounds = project.mode === 'rounds';
  drawGrid(svg, cache, state, {x, y, w, h, cx, cy});
  attrs(svg, {viewBox: `${x - w / 2} ${y - h / 2} ${w} ${h}`});
  const extent = Math.max(6, Math.min(32, project.rows.length + 2)) * STEP;
  attrs(cache.guides, {display: state.guides ? 'inline' : 'none', opacity: rounds ? .55 : .8,
    transform: transform(rounds ? cx : 0, rounds ? cy : 0)});
  if (cache.rounds !== rounds || cache.extent !== extent) {
    attrs(cache.guides, {d: guidesPath(rounds, rounds ? extent : 6000)});
    Object.assign(cache, {rounds, extent});
  }
  reference(cache, state.reference);

  const selected = new Set(state.selectedIds);
  const moving = new Set(state.preview?.ids);
  let halo = '';
  let next = cache.stitches.firstChild;
  for (const row of project.rows) {
    const active = row.id === state.activeRowId;
    for (const s of row.stitches) {
      if (!supported(s.type) || !marks[s.type]) continue;
      const item = cache.items.get(s.id) ?? createItem(cache, s.id);
      if (next !== item.g && (next || item.g.nextSibling)) cache.stitches.insertBefore(item.g, next);
      next = item.g.nextSibling;
      const moved = moving.has(s.id);
      const px = finite(s.x) + (moved ? finite(state.preview?.dx) : 0);
      const py = finite(s.y) + (moved ? finite(state.preview?.dy) : 0);
      updateItem(item, cache, s, px, py, row.id, selected.has(s.id), Boolean(state.readMode && !active));
      if (active && (state.highlightRow !== false || state.readMode)) {
        // A single filled path avoids darker intersections in crowded rows.
        halo += `M${px - 14} ${py}a14 14 0 1 1 28 0a14 14 0 1 1-28 0z`;
      }
    }
  }
  for (const [id, item] of cache.items) if (item.frame !== cache.frame) {
    item.g.remove();
    cache.items.delete(id);
  }
  attrs(cache.active, {d: halo});
  const b = state.box;
  attrs(cache.box, b ? {display: 'inline', x: finite(b.x), y: finite(b.y),
    width: Math.max(0, finite(b.width)), height: Math.max(0, finite(b.height))} : {display: 'none'});
  const p = state.pointer;
  const type = p?.type ?? state.type ?? state.tool;
  if (p && supported(type) && !state.readMode) {
    const px = finite(p.x), py = finite(p.y);
    const angle = rounds && type !== 'mr' ? Math.atan2(px - cx, cy - py) * 180 / Math.PI : 0;
    attrs(cache.pointer, {display: 'inline', color: color(p.color ?? state.color),
      href: '#' + cache.prefix + type, transform: transform(px, py, finite(p.rotation, angle), p.flip)});
  } else attrs(cache.pointer, {display: 'none'});
}

// Convert from viewport coordinates, including CSS transforms, page scroll,
// pan, zoom and any letterboxing caused by the SVG's aspect ratio.
export function screenPoint(svg, clientX, clientY) {
  const matrix = svg.getScreenCTM?.();
  if (matrix) {
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const local = pt.matrixTransform(matrix.inverse());
    return {x: local.x, y: local.y};
  }
  const rect = svg.getBoundingClientRect(), view = svg.viewBox.baseVal;
  const scale = Math.min(rect.width / view.width, rect.height / view.height);
  return {x: view.x + view.width / 2 + (clientX - rect.left - rect.width / 2) / scale,
    y: view.y + view.height / 2 + (clientY - rect.top - rect.height / 2) / scale};
}

const clean = value => String(value ?? '')
  .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ud800-\udfff\ufffe\uffff]/gu, ' ')
  .replace(/\s+/gu, ' ').trim();
const escape = text => clean(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');

function wrapTitle(text, width) {
  if (!text) return [];
  const lines = [];
  let line = '', length = 0;
  const segmenter = typeof Intl.Segmenter === 'function' && new Intl.Segmenter('und', {granularity: 'grapheme'});
  // Keep the SVG deterministic without a browser measurement pass. Emoji
  // fonts can occupy more than one em; never split a family or modifier.
  const size = c => {
    if (c.length > 1 || /\p{Extended_Pictographic}/u.test(c)) return 28;
    if (/[iIjl.,:; !|']/u.test(c)) return 8;
    return /[a-z0-9а-я]/u.test(c) && !/[mwжшщю]/u.test(c) ? 14 : 22;
  };
  for (const word of text.split(' ')) {
    const clusters = segmenter ? Array.from(segmenter.segment(word), s => s.segment) : Array.from(word);
    const wordLength = clusters.reduce((sum, c) => sum + size(c), 0);
    if (line && length + 8 + wordLength > width) {
      lines.push(line);
      line = '';
      length = 0;
    }
    if (line) { line += ' '; length += 8; }
    for (const c of clusters) {
      if (length + size(c) > width) {
        lines.push(line);
        line = '';
        length = 0;
      }
      line += c;
      length += size(c);
    }
  }
  if (line) lines.push(line);
  return lines;
}

// A fresh document, not a clone of the editor. No selection, image references,
// controls, arbitrary IDs, event attributes, web fonts or other external resources.
export function renderSvgMarkup(project, {legend = true, title = true, background = '#fff', lang = 'en'} = {}) {
  const ru = lang === 'ru';
  const counts = new Map(), artwork = [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const row of project.rows) for (const s of row.stitches) {
    const mark = glyph(s.type);
    if (!mark) continue;
    const x = finite(s.x), y = finite(s.y);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
    y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    counts.set(s.type, (counts.get(s.type) ?? 0) + 1);
    artwork.push(`<g transform="${transform(x, y, finite(s.rotation), s.flip)}" color="${color(s.color)}">${mark}</g>`);
  }
  if (!artwork.length) {x0 = -75; x1 = 75; y0 = -35; y1 = 35;}
  const heading = title ? clean(project.title) : '';
  const key = legend ? PALETTE.filter(p => counts.has(p.id)).map(entry => ({
    id: entry.id,
    text: ru ? `${entry.labelRu} (${entry.abbrRu})` : `${entry.label} (${entry.abbr})`,
  })) : [];
  const pad = 24;
  // Leave room for the longest localized name, plus its glyph and a four-digit count.
  const keyWidth = Math.max(330, ...key.map(entry => 96 + entry.text.length * 8));
  const innerW = Math.ceil(Math.max(x1 - x0 + 34, heading ? 330 : 0, key.length ? keyWidth : 0));
  const columns = Math.min(3, Math.max(1, Math.floor(innerW / keyWidth)));
  const lines = wrapTitle(heading, innerW);
  const header = lines.length ? lines.length * 27 + 22 : 0;
  const chartH = Math.ceil(y1 - y0 + 34);
  const footer = key.length ? 58 + Math.ceil(key.length / columns) * 31 : 0;
  const width = innerW + pad * 2, height = header + chartH + footer + pad * 2;
  const tx = (width - x0 - x1) / 2;
  const ty = pad + header + (chartH - y0 - y1) / 2;
  const out = [`<svg xmlns="${NS}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Arial, Helvetica, sans-serif" fill="${INK}">`];
  if (heading) out.push(`<title>${escape(heading)}</title>`);
  if (background && background !== 'none' && background !== 'transparent') {
    out.push(`<rect width="${width}" height="${height}" fill="${color(background, '#fff')}"/>`);
  }
  lines.forEach((line, i) => out.push(`<text x="${pad}" y="${pad + 20 + i * 27}" font-size="20" font-weight="700">${escape(line)}</text>`));
  out.push(`<g transform="translate(${tx} ${ty})">`, ...artwork, '</g>');
  if (key.length) {
    const top = pad + header + chartH + 20;
    out.push(`<path d="M${pad} ${top}h${innerW}" stroke="#d7dfdc"/>`,
      `<text x="${pad}" y="${top + 23}" font-size="14" font-weight="700">${ru ? 'Условные обозначения' : 'Stitch key'}</text>`);
    key.forEach((entry, i) => {
      const x = pad + Math.floor(i % columns * innerW / columns);
      const y = top + 52 + Math.floor(i / columns) * 31;
      out.push(`<g transform="translate(${x} ${y})" font-size="13">`,
        `<g transform="translate(13 0) scale(.8)" color="${INK}">${glyph(entry.id)}</g>`,
        `<text x="34" y="5">${escape(entry.text)}</text>`,
        `<text x="${Math.floor(innerW / columns) - 8}" y="5" text-anchor="end">× ${counts.get(entry.id)}</text></g>`);
    });
  }
  out.push('</svg>');
  return out.join('');
}
