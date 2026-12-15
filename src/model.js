// One editable chart. Stitch order is working order, independent of coordinates.
// US terminology: https://www.craftyarncouncil.com/standards/crochet-abbreviations
const SCHEMA = 'crochet-studio-v2';
const VERSION = 1;
const INK = '#263e4d';
const STEP = 30;
const MAX_COORD = 1_000_000;

export const LIMITS = Object.freeze({
  rows: 100, stitches: 1500, sequence: 1500, id: 96, title: 120, name: 120, note: 1000
});

// Counts describe symbol arithmetic, not yarn topology. E.g. three dc may
// share one space. Chains (including turning chains), joins and rings are
// listed in writing but never silently converted into worked posts.
export const PALETTE = Object.freeze([
  ['ch', 'Chain', 'ch', 'Воздушная петля', 'ВП', 0, 0],
  ['slst', 'Slip stitch', 'sl st', 'Соединительный столбик', 'СС', 0, 0],
  ['sc', 'Single crochet', 'sc', 'Столбик без накида', 'СБН', 1, 1],
  ['hdc', 'Half double crochet', 'hdc', 'Полустолбик с накидом', 'ПССН', 1, 1],
  ['dc', 'Double crochet', 'dc', 'Столбик с накидом', 'ССН', 1, 1],
  ['tr', 'Treble crochet', 'tr', 'Столбик с двумя накидами', 'СС2Н', 1, 1],
  ['inc', 'Increase (2 sc in one)', 'inc', 'Прибавка из двух СБН', 'ПР', 1, 2],
  ['dec', 'Decrease (sc2tog)', 'dec', 'Два СБН вместе', 'УБ', 2, 1],
  ['mr', 'Magic ring', 'MR', 'Кольцо амигуруми', 'КА', 0, 0],
  ['dtr', 'Double treble crochet', 'dtr', 'Столбик с тремя накидами', 'СС3Н', 1, 1],
  ['fpdc', 'Front post double crochet', 'FPdc', 'Лицевой рельефный столбик с накидом', 'ЛРССН', 1, 1],
  ['bpdc', 'Back post double crochet', 'BPdc', 'Изнаночный рельефный столбик с накидом', 'ИРССН', 1, 1],
  ['scblo', 'Single crochet, back loop only', 'sc BLO', 'Столбик без накида за заднюю полупетлю', 'СБН за ЗП', 1, 1],
  ['puff3', 'Puff (3 draws in one)', 'puff3', 'Пышный столбик из трёх вытянутых петель', 'ПШ3', 1, 1],
  ['dc3tog', 'Double crochet 3 together', 'dc3tog', 'Три столбика с накидом вместе', '3ССНвм', 3, 1]
].map(([id, label, abbr, labelRu, abbrRu, input, output]) =>
  Object.freeze({id, label, abbr, labelRu, abbrRu, input, output})
));

const symbols = new Map(PALETTE.map(s => [s.id, s]));
const directions = (mode) => {
  if (mode === 'rows') return ['rtl', 'ltr'];
  if (mode === 'rounds') return ['ccw', 'cw'];
  throw new Error('Chart mode must be rows or rounds.');
};

let counter = 0;
export function uid() {
  // IDs need uniqueness within the document, not a particular origin or time.
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return 'u' + Date.now().toString(36) + '_' + (++counter).toString(36);
}

export function clone(value) {
  return typeof structuredClone === 'function'
    ? structuredClone(value) : JSON.parse(JSON.stringify(value));
}

function integer(n, min, max, label) {
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new RangeError(label + ' must be a whole number between ' + min + ' and ' + max + '.');
  }
  return n;
}

function text(value, field) {
  if (typeof value !== 'string' || value.length > LIMITS[field] ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)) {
    throw new Error('Invalid ' + field + ' (maximum ' + LIMITS[field] + ' characters).');
  }
  return value;
}

function geometry(value, field) {
  if (!Number.isFinite(value) || Math.abs(value) > MAX_COORD) {
    throw new Error('Invalid ' + field + ' (use a finite number within ±' + MAX_COORD + ').');
  }
  return value;
}

function checkColor(color) {
  if (typeof color !== 'string' || !/^#[a-f\d]{6}$/i.test(color)) {
    throw new Error('Invalid symbol color. Use a six-digit hex color, e.g. #263e4d.');
  }
  return color;
}

function stitch(id, type, x, y, rotation, color, flip) {
  if (!symbols.has(type)) throw new Error('Unknown stitch type.');
  if (typeof flip !== 'boolean') throw new Error('Invalid symbol flip.');
  return {
    id, type, x: geometry(x, 'x'), y: geometry(y, 'y'), rotation: geometry(rotation, 'rotation'),
    color: checkColor(color),
    // The hook direction distinguishes front- from back-post stitches. A
    // mirrored symbol replaced by either post must agree with the legend.
    flip: type === 'fpdc' || type === 'bpdc' ? false : flip
  };
}

export function makeStitch(type, x, y, {rotation = 0, color = INK, flip = false} = {}) {
  return stitch(uid(), type, x, y, rotation, color, flip);
}

/** Project import and edit boundary. Whitelist fields; never keep references to input. */
export function validateProject(raw) {
  if (raw?.schema !== SCHEMA || raw.version !== VERSION) {
    throw new Error('Unsupported chart format or version. Open a Crochet Studio v2 project.');
  }
  const {mode} = raw;
  const allowed = directions(mode);
  const title = text(raw.title, 'title');
  if (!Array.isArray(raw.rows)) throw new Error('Expected a list of rows.');
  integer(raw.rows.length, 1, LIMITS.rows, 'Row count');
  const ids = new Set();
  function uniqueId(id) {
    if (typeof id !== 'string' || id.length > LIMITS.id || !/^[\w-]+$/.test(id) ||
        ['__proto__', 'prototype', 'constructor'].includes(id)) throw new Error('Invalid chart ID.');
    if (ids.has(id)) throw new Error('Duplicate row or stitch ID.');
    ids.add(id);
    return id;
  }
  let total = 0;
  const rows = Array.from(raw.rows, row => {
    if (!Array.isArray(row?.stitches)) throw new Error('Expected a list of stitches.');
    if (!allowed.includes(row.direction)) throw new Error('Invalid direction for this chart mode.');
    total += row.stitches.length;
    if (total > LIMITS.stitches) throw new RangeError('Maximum ' + LIMITS.stitches + ' symbols per chart.');
    return {
      id: uniqueId(row.id), name: text(row.name, 'name'), note: text(row.note, 'note'),
      direction: row.direction,
      stitches: Array.from(row.stitches, s => stitch(uniqueId(s?.id), s.type, s.x, s.y, s.rotation, s.color, s.flip))
    };
  });
  return {schema: SCHEMA, version: VERSION, title, mode, rows};
}

function defaultDirection(mode, index) {
  return directions(mode)[mode === 'rows' ? index % 2 : 0];
}

export function newProject({title = 'Untitled chart', mode = 'rows', starting = 0, rows = 1, color = INK} = {}) {
  text(title, 'title');
  checkColor(color);
  integer(rows, 1, LIMITS.rows, 'Row count');
  integer(starting, 0, Math.floor(LIMITS.stitches / rows), 'Starting symbols per row');
  const placed = [];
  for (let i = 0; i < rows; i++) {
    placed.push(layoutRow({
      id: uid(), name: (mode === 'rounds' ? 'Round ' : 'Row ') + (i + 1), note: '',
      direction: defaultDirection(mode, i),
      stitches: Array.from({length: starting}, () => makeStitch('sc', 0, 0, {color}))
    }, mode, i, rows, placed));
  }
  return {schema: SCHEMA, version: VERSION, title, mode, rows: placed};
}

const tidy = n => Math.round(n * 1000) / 1000 || 0;

/**
 * Redistribute one row without changing its order, IDs, colours or flip.
 * y decreases as we work upwards. Angles are SVG degrees from 12 o'clock.
 * Row count intentionally does not rescale previous rows as new rows are added.
 */
export function layoutRow(row, mode, rowIndex = 0, rowCount = rowIndex + 1, previousRows = []) {
  integer(rowIndex, 0, rowCount - 1, 'Row index');
  const direction = directions(mode).includes(row.direction) ? row.direction : defaultDirection(mode, rowIndex);
  const n = row.stitches.length;
  if (mode === 'rows') {
    const sign = direction === 'rtl' ? -1 : 1;
    return {...row, direction, stitches: row.stitches.map((s, i) => ({
      ...s, x: tidy(sign * (i - (n - 1) / 2) * STEP), y: tidy(-rowIndex * STEP), rotation: 0
    }))};
  }

  // The unique magic ring anchors the whole motif, even after a manual move.
  // Leave one full cell beyond prior rounds and between neighbouring centres.
  const prior = previousRows.flatMap(r => r.stitches);
  const rings = [...prior, ...row.stitches].filter(s => s.type === 'mr');
  const centre = rings.length === 1 ? rings[0] : null;
  const {x: cx, y: cy} = centre || {x: 0, y: 0};
  const slots = n - Number(row.stitches.includes(centre));
  const sign = direction === 'cw' ? 1 : -1;
  const innerRadius = prior.reduce((r, s) => Math.max(r, Math.hypot(s.x - cx, s.y - cy)), 0);
  const minRadius = slots > 1 ? STEP / (2 * Math.sin(Math.PI / slots)) : 0;
  const radius = Math.max((rowIndex + 1) * STEP, innerRadius + STEP, minRadius);
  let index = 0;
  return {...row, direction, stitches: row.stitches.map(s => {
    if (s === centre) return {...s, rotation: 0};
    const turn = sign * index++ / slots;
    const rad = turn * 2 * Math.PI;
    return {...s, x: tidy(cx + radius * Math.sin(rad)), y: tidy(cy - radius * Math.cos(rad)),
      rotation: tidy(turn * 360 + 360) % 360};
  })};
}

// Describe a repeated run of US symbols compactly. Do not invent joins,
// chain heights, stitch-to-stitch attachments or hidden placements.
function describe(runs) {
  if (runs.length > 2 && ['MR', 'КА'].includes(runs[0])) return runs[0] + ', ' + describe(runs.slice(1));
  if (runs.length > 2 && ['sl st', 'СС'].includes(runs.at(-1))) return describe(runs.slice(0, -1)) + ', ' + runs.at(-1);
  const count = runs.length;
  for (let span = 1; span <= count / 2; span++) {
    if (count % span) continue;
    if (runs.every((s, i) => s === runs[i % span])) {
      return '[' + runs.slice(0, span).join(', ') + '] × ' + count / span;
    }
  }
  return runs.join(', ');
}

export function summarizeRow(row, lang = 'en') {
  const abbreviation = lang === 'ru' ? 'abbrRu' : 'abbr';
  let inputs = 0, outputs = 0, run = 0, previous;
  const runs = [];
  for (const {type} of row.stitches) {
    const symbol = symbols.get(type);
    if (!symbol) throw new Error('Unknown stitch type.');
    inputs += symbol.input;
    outputs += symbol.output;
    if (previous !== symbol) {
      run = 1;
      runs.push(symbol[abbreviation]);
      previous = symbol;
    } else {
      runs[runs.length - 1] = ++run + ' ' + symbol[abbreviation];
    }
  }
  return {written: describe(runs), inputs, outputs, count: row.stitches.length};
}

const aliases = new Map([['sc2tog', 'dec'], ['с2н', 'tr'], ['с3н', 'dtr'], ['псс', 'hdc']]);
for (const s of PALETTE) {
  aliases.set(s.id, s.id);
  aliases.set(s.abbrRu.toLowerCase().replaceAll(' ', ''), s.id);
}

/**
 * Small, bounded notation for input, not a natural-language pattern reader.
 * Counts precede symbols; repeat a group with [dc, ch] x 3 or (сбн, пр) × 6.
 */
export function parseSequence(source) {
  if (typeof source !== 'string' || source.length > 16_000) throw new Error('Sequence text is too long.');
  const tokens = source.toLowerCase().replace(/[х×*]/g, 'x')
    .replace(/sl\s+st/g, 'slst').replace(/sc\s+blo/g, 'scblo').replace(/сбн\s+за\s+зп/g, 'сбнзазп')
    .match(/sc2tog|dc3tog|puff3|пш3|3сснвм|сс?[23]н|\d+|[a-wyzа-яё]+|[^\s]/gu) || [];
  let at = 0;
  const numeric = t => /^\d+$/.test(t);
  const repeat = () => integer(Number(tokens[at++]), 1, LIMITS.sequence, 'Repeat count');
  const separator = t => t === ',' || t === ';';
  function group(end, depth) {
    if (depth > 8) throw new Error('Use at most 8 nested groups.');
    const ids = [];
    while (at < tokens.length && tokens[at] !== end) {
      let times = 1;
      if (numeric(tokens[at])) {
        times = repeat();
        if (tokens[at] === 'x') at++;
      }
      const token = tokens[at++];
      let unit;
      if (token === '[' || token === '(') {
        unit = group(token === '[' ? ']' : ')', depth + 1);
      } else {
        const id = aliases.get(token);
        if (!id) throw new Error(token ? 'Unknown symbol: ' + token : 'Expected a stitch after the count.');
        if (tokens[at] === '.' && (token === 'пр' || token === 'уб')) at++;
        unit = [id];
      }
      if (tokens[at] === 'x') {
        at++;
        times *= repeat();
      }
      if (ids.length + times * unit.length > LIMITS.sequence) {
        throw new RangeError('Enter at most ' + LIMITS.sequence + ' symbols at a time.');
      }
      for (let i = 0; i < times; i++) ids.push(...unit);
      if (separator(tokens[at])) {
        at++;
        if (at === tokens.length || tokens[at] === end) throw new Error('Expected a stitch after the comma.');
      }
    }
    if (end && tokens[at++] !== end) throw new Error('Missing closing ' + end);
    if (!ids.length) throw new Error('Enter symbols, for example 3 dc, 2 ch.');
    return ids;
  }
  return group(null, 0);
}

const colors = [INK, '#b75440', '#26776f', '#a66329'];

function swatch(lang) {
  const ru = lang === 'ru';
  const project = newProject({title: ru ? 'Учебный образец' : 'Stitch sampler', rows: 5});
  // Offset by half a cell to leave the last chain free for the turn.
  const steps = ru ? [
    ['ch', 'Начальная цепочка', 'Свяжите 15 ВП. Ближайшую к крючку петлю пропустите.'],
    ['sc', 'Столбики без накида', 'Начните со второй петли от крючка. Вяжите по 1 СБН в каждую петлю цепочки.'],
    ['hdc', 'Полустолбики с накидом', 'Поверните работу. Сделайте 2 ВП подъёма, затем вяжите по 1 ПССН в каждую петлю. Петли подъёма в счёт не входят.'],
    ['dc', 'Столбики с накидом', 'Поверните работу. Сделайте 3 ВП подъёма, затем вяжите по 1 ССН в каждую петлю. Петли подъёма в счёт не входят.'],
    ['sc', 'Кромка из СБН', 'Поверните работу. Сделайте 1 ВП подъёма, затем вяжите по 1 СБН в каждую петлю.']
  ] : [
    ['ch', 'Foundation', 'Chain 15. Skip the chain nearest the hook.'],
    ['sc', 'Single crochet', 'Work into the second chain from the hook and across.'],
    ['hdc', 'Half double crochet', 'Turn and chain 2. Work in each stitch across.'],
    ['dc', 'Double crochet', 'Turn and chain 3. Work in each stitch across.'],
    ['sc', 'Single crochet', 'Turn and chain 1. Work in each stitch across.']
  ];
  project.rows = steps.map(([type, name, note], i) => {
    const color = colors[i % colors.length];
    const stitches = Array.from({length: i ? 14 : 15}, () => makeStitch(type, 0, 0, {color}));
    const row = layoutRow({...project.rows[i], name, note, stitches}, project.mode, i, steps.length);
    if (!i) row.stitches.forEach(s => { s.x -= STEP / 2; });
    return row;
  });
  return project;
}

// A hand-positioned square, not a circle wearing a different name. Each
// three-post fan points back to the space between fans on the previous side.
function granny(lang) {
  const ru = lang === 'ru';
  const project = newProject({title: ru ? 'Бабушкин квадрат' : 'Granny square', mode: 'rounds', rows: 4});
  const notes = ru ? [
    'В кольцо амигуруми свяжите 4 группы по 3 ССН. После каждой группы сделайте 2 ВП. Замкните круг соединительным столбиком. Замыкание на схеме не показано.',
    'Начните с угла. В каждую угловую арку свяжите 3 ССН, 2 ВП и ещё 3 ССН. В боковые арки вяжите по 3 ССН. Между группами вдоль стороны делайте по 1 ВП. Замкните круг соединительным столбиком.'
  ] : [
    'Work the 4 groups into a magic ring. Join with a slip stitch. Joins are not drawn.',
    'Start in a corner. Work two groups of 3 dc separated by 2 ch in each corner and one group in each side space. Join with a slip stitch.'
  ];
  const pitch = 39;
  project.rows.forEach((row, i) => {
    const radius = (i + 1) * pitch;
    const color = colors[i];
    if (!i) row.stitches.push(makeStitch('mr', 0, 0, {color}));
    if (ru) row.name = 'Круг ' + (i + 1);
    row.note = notes[i === 0 ? 0 : 1];
    for (let side = 0; side < 4; side++) {
      const angle = -side * Math.PI / 2;
      function add(type, x, y, tilt) {
        row.stitches.push(makeStitch(type,
          tidy(x * Math.cos(angle) - y * Math.sin(angle)),
          tidy(y * Math.cos(angle) + x * Math.sin(angle)),
          {color, rotation: (tilt - side * 90 + 360) % 360}
        ));
      }
      for (let fan = 0; fan <= i; fan++) {
        const x = (i - 2 * fan) * pitch;
        for (const k of [1, 0, -1]) add('dc', x + k * 12.5, -radius, k * 20);
        if (fan < i) add('ch', x - pitch, -radius - 6, 0);
      }
      add('ch', -radius + 6, -radius - 8, -25);
      add('ch', -radius - 8, -radius + 6, -65);
    }
  });
  return project;
}

// Localize starter content only when a chart is created. Switching languages
// later must never overwrite names or notes the user has edited.
export function template(kind = 'blank', lang = 'en') {
  if (kind === 'blank') {
    const project = newProject();
    if (lang === 'ru') {
      project.title = 'Схема без названия';
      project.rows[0].name = 'Ряд 1';
    }
    return project;
  }
  if (kind === 'swatch') return swatch(lang);
  if (kind === 'granny') return granny(lang);
  throw new Error('Unknown chart template.');
}
