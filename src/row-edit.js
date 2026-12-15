import {LIMITS, makeStitch, layoutRow, parseSequence, summarizeRow} from './model.js?v=0.6.0';

// The first row of a flat starter is a setup chain, not a counted working row.
// Never renumber existing names: the user may have changed them deliberately.
export function nextRowName(project, lang) {
  const ring = project.mode === 'rounds';
  const prefix = ring ? lang === 'ru' ? 'Круг ' : 'Round ' : lang === 'ru' ? 'Ряд ' : 'Row ';
  const foundation = !ring && ['Foundation chain', 'Начальная цепочка', 'Foundation'].includes(project.rows[0]?.name);
  let number = project.rows.length + 1 - Number(foundation);
  const known = new Set(project.rows.map(r => r.name));
  while (known.has(prefix + number)) number++;
  return prefix + number;
}

// Copy working order into the new direction, NOT merely the same left-to-right
// picture. Keep the original bounds, even for an off-centre manually placed row.
export function copyFlatPositions(source, direction, topY) {
  const xs = source.stitches.map(s => s.x);
  const mid = Math.min(...xs) + Math.max(...xs);
  const front = Math.max(...source.stitches.map(s => s.y));
  return source.stitches.map(s => ({
    ...s,
    x: direction === source.direction ? s.x : mid - s.x,
    y: topY + (s.y - front)
  }));
}

export const signature = row => row.stitches.map(s => s.type).join(',');
export function rowPlan(project, index, input) {
  const active = project.rows[index];
  if (!active) throw new Error('Choose a row first.');
  if (/[\r\n]/.test(input)) throw new Error('Use Build to add more than one line.');
  const types = parseSequence(input);
  const symbols = project.rows.reduce((n,r) => n + r.stitches.length, 0);
  const before = active.stitches.length;
  const after = types.length;
  const same = active.stitches.every((s,i) => types[i] === s.type) && before === after;
  const sameRing = project.mode !== 'rounds' || (
    active.stitches.every((s,i) => s.type !== 'mr' || types[i] === 'mr') &&
    types.every((id,i) => id !== 'mr' || active.stitches[i]?.type === 'mr')
  );
  const resize = !!before && before !== after;
  const stats = summarizeRow({stitches:types.map(type=>({type}))});
  return {
    types, before, after, same, resize, sameRing,
    inputs: stats.inputs, outputs: stats.outputs,
    room: symbols - before + after <= LIMITS.stitches,
    canAdd: symbols + after <= LIMITS.stitches && project.rows.length < LIMITS.rows &&
      (project.mode !== 'rounds' || !types.includes('mr'))
  };
}

// Never rewrite a neighbour to make a local edit fit. Resizing is an explicit
// action; reflow and removed tail positions are disclosed before committing.
export function editRow(project, index, input, color, allowReflow = false) {
  const plan = rowPlan(project,index,input);
  const old = project.rows[index];
  if (!plan.sameRing) throw new Error('Keep the central ring in place.');
  if (!plan.room) throw new Error('Too many symbols for this chart.');
  if (plan.resize && !allowReflow) throw new Error('Confirm the new row layout first.');
  if (plan.same) return old;
  // On insertions and deletions keep an unchanged suffix (including its
  // custom colours) instead of shifting all attributes onto other stitches.
  let start = 0, end = 0;
  if (plan.resize) {
    const overlap = Math.min(plan.before,plan.after);
    while(start < overlap && old.stitches[start].type === plan.types[start]) start++;
    while(end < overlap-start && old.stitches.at(-1-end).type === plan.types.at(-1-end)) end++;
  }
  const row = {...old, stitches:plan.types.map((type,i) => {
    const at = i >= plan.after - end ? i + plan.before - plan.after : i < plan.before - end ? i : -1;
    const s = old.stitches[at];
    if (!s) return makeStitch(type,0,0,{color});
    return {...s, type, flip:['fpdc','bpdc'].includes(type) ? false : s.flip};
  })};
  if (plan.before && !plan.resize) return row;
  const result = layoutRow(row,project.mode,index,project.rows.length,project.rows.slice(0,index));
  if (project.mode === 'rows') {
    // Stay on the same row even if it was previously offset by hand.
    const original = old.stitches;
    const center = original.length
      ? (Math.min(...original.map(s=>s.x)) + Math.max(...original.map(s=>s.x)))/2 : 0;
    const y = original.length ? original[0].y : emptyRowY(project,index);
    for (const s of result.stitches) {s.x += center; s.y = y;}
  }
  if (project.mode === 'rounds') {
    const all = project.rows.flatMap(r=>r.stitches);
    const marks = all.filter(s=>s.type === 'mr');
    const center = marks.length === 1 ? marks[0] : {x:0,y:0};
    const radius = s=>Math.hypot(s.x-center.x,s.y-center.y);
    const next = project.rows.slice(index+1).flatMap(r=>r.stitches).filter(s=>s.type!=='mr');
    if (next.length && Math.max(...result.stitches.map(radius)) + 15 > Math.min(...next.map(radius))) {
      throw new Error('This layout would overlap another row. Use fewer symbols or add a new row instead.');
    }
  }
  const other = project.rows.flatMap((r,i) => i === index ? [] : r.stitches);
  if (result.stitches.some(s => s.type !== 'mr' && other.some(a => Math.hypot(s.x-a.x,s.y-a.y) < 15))) {
    throw new Error('This layout would overlap another row. Use fewer symbols or add a new row instead.');
  }
  return result;
}

export function emptyRowY(project,index) {
  for (let i = index - 1; i >= 0; i--) {
    const points = project.rows[i].stitches;
    if (points.length) return Math.min(...points.map(s=>s.y)) - 30 * (index-i);
  }
  for (let i = index + 1; i < project.rows.length; i++) {
    const points = project.rows[i].stitches;
    if (points.length) return Math.max(...points.map(s=>s.y)) + 30 * (i-index);
  }
  return -index * 30;
}

// The editor exposes runs rather than requiring users to write brackets or
// remember abbreviations. Runs are not persisted: the chart remains canonical.
export function groupTypes(types) {
  const runs = [];
  for (const type of types) {
    if (runs.at(-1)?.type === type) runs.at(-1).n++;
    else runs.push({type,n:1});
  }
  return runs;
}

export function groupFormula(runs,lang) {
  const parts = [];
  let n = 0;
  for (const run of runs) {
    if (!Number.isInteger(run.n) || run.n < 1 || (n += run.n) > LIMITS.stitches) {
      throw new Error('Too many symbols for this chart.');
    }
    const label = summarizeRow({stitches:[{type:run.type}]},lang).written;
    parts.push((run.n > 1 ? run.n + ' ' : '') + label);
  }
  return parts.join(', ');
}
