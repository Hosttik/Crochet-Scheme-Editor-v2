import {
  LIMITS, PALETTE, newProject, template, layoutRow, makeStitch, parseSequence, summarizeRow, validateProject
} from './model.js?v=0.3.0';

const TYPES = new Map(PALETTE.map(s => [s.id, s]));
const MAX_TEXT = 64_000;
const ROW_PREFIX = /^(?:row|round|rnd|r|ряд|круг)\s*\d{1,5}\s*:\s*/iu;

function say(lang, en, ru) {
  return lang === 'ru' ? ru : en;
}

function checkRange(value, min, max, error) {
  if (!Number.isInteger(value) || value < min || value > max) throw new RangeError(error);
}

function plan({
  kind = 'rows', title = '', count = 12, rowCount = 3, type = 'sc', foundation = true, lang = 'en'
} = {}) {
  const local = (en, ru) => say(lang, en, ru);
  if (!['rows', 'rounds', 'free', 'granny'].includes(kind)) {
    throw new Error(local('Unknown starter chart.', 'Неизвестный вид заготовки.'));
  }
  if (typeof title !== 'string' || title.length > LIMITS.title ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(title)) {
    throw new Error(local(`Enter a title up to ${LIMITS.title} characters.`, `Длина названия не должна превышать ${LIMITS.title} знаков.`));
  }
  if (kind === 'free' || kind === 'granny') return {kind, title: title.trim(), lang};

  const round = kind === 'rounds';
  const base = !round && foundation;
  if (!round && typeof foundation !== 'boolean') {
    throw new Error(local('Choose whether to include a foundation chain.', 'Укажите, нужна ли начальная цепочка.'));
  }
  const maxRows = LIMITS.rows - Number(base);
  checkRange(rowCount, 1, maxRows,
    local(`Enter 1–${maxRows} working rows or rounds.`, `Число рабочих рядов или кругов: от 1 до ${maxRows}.`));
  checkRange(count, 1, LIMITS.stitches,
    local(`Enter 1–${LIMITS.stitches} starting symbols.`, `Число начальных знаков: от 1 до ${LIMITS.stitches}.`));
  if (!TYPES.has(type) || type === 'mr') {
    throw new Error(local('Choose a stitch for the working rows.', 'Выберите петлю для рабочих рядов или кругов.'));
  }

  const rows = rowCount + Number(base);
  const worked = TYPES.get(type).output * count * (round ? rowCount * (rowCount + 1) / 2 : rowCount);
  let symbols;
  if (round) {
    // The increase is one chart symbol with two crochet stitches as output.
    symbols = 1 + count * (type === 'sc'
      ? 1 + rowCount * (rowCount - 1) / 2
      : rowCount * (rowCount + 1) / 2);
  } else {
    symbols = count * rowCount + (base ? count + 1 : 0);
  }
  if (symbols > LIMITS.stitches) {
    throw new RangeError(local(`A chart can contain up to ${LIMITS.stitches} symbols.`,
      `На схеме допускается не более ${LIMITS.stitches} знаков.`));
  }
  return {kind, title: title.trim(), count, rowCount, rows, type, base, lang, symbols, worked};
}

let grannyCounts;
function countGranny() {
  if (!grannyCounts) {
    const {rows} = template('granny');
    const stats = rows.map(r => summarizeRow(r));
    grannyCounts = {
      rows: rows.length, symbols: stats.reduce((sum, r) => sum + r.count, 0),
      worked: stats.reduce((sum, r) => sum + r.outputs, 0)
    };
  }
  return {...grannyCounts};
}

/** Exact count of stored rows/symbols and nominal worked stitch arithmetic. */
export function previewCounts(opts) {
  const {kind, rows, symbols, worked} = plan(opts);
  if (kind === 'free') return {rows: 1, symbols: 0, worked: 0};
  if (kind === 'granny') return countGranny();
  return {rows, symbols, worked};
}

/**
 * rowCount counts worked rows, not their optional foundation.
 * 'free' gives a blank Rows project; 'granny' preserves the authored template.
 * Rows and rounds are chart starters, never a proof of crochet topology.
 */
export function createQuickProject(opts) {
  const {kind, title, count, rows, type, base, lang} = plan(opts);
  if (kind === 'free' || kind === 'granny') {
    const project = template(kind === 'free' ? 'blank' : 'granny', lang);
    if (title) project.title = title;
    return validateProject(project);
  }
  const round = kind === 'rounds';
  const local = (en, ru) => say(lang, en, ru);
  const name = title || (round ? local('New round chart', 'Новая круговая схема') : local('New row chart', 'Новая схема рядами'));
  const project = newProject({title: name, mode: kind, rows});
  const placed = [];
  const plain = id => makeStitch(id, 0, 0);
  const regular = (n, id) => Array.from({length: n}, () => plain(id));
  const chartOnly = local(
    'Chart starter only. Choose stitch placement, joins, and turning chains to suit your pattern.',
    'Это заготовка схемы. Расположение петель, замыкание и петли подъёма задайте по своему узору.'
  );

  for (let index = 0; index < rows; index++) {
    const row = {...project.rows[index]};
    const working = index + 1 - Number(base);
    if (working === 0) {
      row.name = local('Foundation chain', 'Начальная цепочка');
      row.note = type === 'sc'
        ? local(`Chain ${count + 1}. Skip the chain nearest the hook for Row 1.`,
          `Свяжите ${count + 1} ВП. В первом ряду пропустите ближайшую к крючку петлю.`)
        : chartOnly;
      row.stitches = regular(count + 1, 'ch');
    } else if (round) {
      row.name = local('Round ', 'Круг ') + working;
      if (working === 1) {
        row.stitches = [plain('mr'), ...regular(count, type)];
        row.note = type === 'sc'
          ? local(`Work ${count} sc into the magic ring. Continue in a spiral if desired. A flat circle is not guaranteed for every starting count and gauge.`,
            `Свяжите ${count} СБН в кольцо амигуруми. Можно продолжить по спирали. Круг не обязательно будет плоским при любом числе петель и плотности.`)
          : chartOnly;
      } else if (type === 'sc') {
        row.stitches = [];
        for (let sector = 0; sector < count; sector++) {
          row.stitches.push(...regular(working - 2, 'sc'), plain('inc'));
        }
        row.note = local(
          `Repeat ${count} times: ${working === 2 ? '' : `${working - 2} sc, then `}2 sc into the next base.`,
          `Повторите ${count} раз: ${working === 2 ? '' : `${working - 2} СБН в отдельные петли, затем `}2 СБН в одну следующую петлю.`
        );
      } else {
        row.stitches = regular(count * working, type);
        row.note = chartOnly;
      }
    } else {
      row.name = local('Row ', 'Ряд ') + working;
      row.stitches = regular(count, type);
      row.note = type === 'sc' && base
        ? working === 1
          ? local('Work one sc in each chain from the second chain from the hook.',
            'Начните со второй петли от крючка. Вяжите по одному СБН в каждую петлю цепочки.')
          : local('Turn, chain one (not counted), and work one sc in each stitch across.',
            'Поверните работу. Сделайте одну ВП подъёма (не входит в счёт) и вяжите по одному СБН в каждую петлю ряда.')
        : chartOnly;
    }

    const layout = layoutRow(row, kind, index, rows, placed);
    if (base && index === 0) {
      // The final chain is nearest to the hook on the left. Shift the wider
      // foundation by half a cell to align the first row with the other chains.
      const offset = (layout.stitches[0].x - layout.stitches[1].x) / 2;
      for (const stitch of layout.stitches) stitch.x -= offset;
    }
    placed.push(layout);
  }
  return validateProject({...project, rows: placed});
}

function lineError(line, lang, message, cause) {
  const label = say(lang, 'Line ', 'Строка ');
  const error = new Error(label + line + ': ' + message, cause ? {cause} : undefined);
  error.line = line;
  return error;
}

function translateSequenceError(error, lang) {
  if (lang !== 'ru') return error.message;
  const message = error.message;
  if (message.startsWith('Unknown symbol: ')) return 'Неизвестное обозначение: ' + message.slice('Unknown symbol: '.length);
  if (message.startsWith('Missing closing ')) return 'Нет закрывающей скобки ' + message.at(-1);
  if (message.startsWith('Repeat count ')) return 'Число повторов: от 1 до ' + LIMITS.sequence + '.';
  if (message.startsWith('Enter at most ')) return 'В строке допускается до ' + LIMITS.sequence + ' знаков.';
  return ({
    'Sequence text is too long.': 'Строка слишком длинная.',
    'Use at most 8 nested groups.': 'Допускается не больше 8 вложенных групп.',
    'Expected a stitch after the count.': 'После числа укажите обозначение петли.',
    'Expected a stitch after the comma.': 'После запятой укажите обозначение петли.',
    'Enter symbols, for example 3 dc, 2 ch.': 'Введите обозначения, например 3 ССН, 2 ВП.'
  })[message] || message;
}

/** One editable stitch sequence per nonblank line. Error.line is a physical line number. */
export function parseRowLines(text, lang = 'en') {
  if (typeof text !== 'string' || text.length > MAX_TEXT) {
    throw new Error(say(lang, 'Row text is too long.', 'Текст рядов слишком длинный.'));
  }
  const result = [];
  let total = 0;
  const lines = text.split(/\r\n|\n|\r/);
  for (let i = 0; i < lines.length; i++) {
    const text = lines[i].trim();
    if (!text) continue;
    const line = i + 1;
    if (result.length >= LIMITS.rows) {
      throw lineError(line, lang, say(lang, `Enter at most ${LIMITS.rows} rows.`, `Допускается до ${LIMITS.rows} рядов.`));
    }
    let ids;
    try {
      ids = parseSequence(text.replace(ROW_PREFIX, ''));
    } catch (error) {
      throw lineError(line, lang, translateSequenceError(error, lang), error);
    }
    total += ids.length;
    if (total > LIMITS.stitches) {
      throw lineError(line, lang, say(lang,
        `Enter at most ${LIMITS.stitches} symbols in total.`, `Всего допускается до ${LIMITS.stitches} знаков.`));
    }
    result.push(ids);
  }
  return result;
}
