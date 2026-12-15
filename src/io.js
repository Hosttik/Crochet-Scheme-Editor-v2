import { validateProject } from './model.js?v=0.2.0';

// GitHub Pages shares this origin with v1. Never clear or enumerate the store.
export const LIBRARY_KEY = 'hosttik.crochet-v2.library.v1';
export const MAX_PROJECTS = 30;
export const MAX_IMPORT_BYTES = 2_000_000;
const messages = {
  access: ['Browser storage is unavailable. Download your project as JSON.', 'Хранилище браузера недоступно. Скачайте проект в JSON.'],
  quota: ['Browser storage is full. Download your project as JSON.', 'В хранилище нет места. Скачайте проект в JSON.'],
  corrupt: ['The saved library could not be read. It has not been overwritten.', 'Не удалось прочитать библиотеку. Сохранённые данные не перезаписаны.'],
  invalid: ['Invalid project library. Your changes were not saved.', 'Ошибка в данных библиотеки. Изменения не сохранены.'],
  conflict: ['The library changed in another tab. Download your changes as JSON before reloading.', 'Библиотека изменилась в другой вкладке. Скачайте изменения в JSON перед перезагрузкой.'],
  file: ['Choose a Crochet Scheme Editor v2 JSON project.', 'Выберите JSON-проект Crochet Scheme Editor v2.'],
  size: ['JSON file is larger than 2 MB.', 'Размер JSON-файла больше 2 МБ.'],
  legacy: ['This is a v1 project. Open it in the original editor.', 'Это проект v1. Откройте его в первом редакторе.'],
  png: ['Could not create the PNG. Try exporting SVG instead.', 'Не удалось создать PNG. Попробуйте экспорт в SVG.'],
};

function failure(code, cause) {
  const ru = globalThis.document?.documentElement?.lang?.toLowerCase().startsWith('ru');
  const error = new Error(messages[code][ru ? 1 : 0], { cause });
  error.code = code;
  return error;
}

function validateLibrary(data) {
  if (!Array.isArray(data?.projects) || data.projects.length > MAX_PROJECTS) throw failure('invalid');
  const ids = new Set();
  const projects = [];
  for (const entry of data.projects) {
    const { id, updatedAt, project } = entry ?? {};
    const time = typeof updatedAt === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(updatedAt)
      ? Date.parse(updatedAt) : updatedAt;
    if (typeof id !== 'string' || !/^[\w-]{1,96}$/.test(id) || ids.has(id)
      || ['__proto__', 'prototype', 'constructor'].includes(id)
      || !Number.isSafeInteger(time) || time < 0 || time > 8.64e15) throw failure('invalid');
    ids.add(id);
    projects.push({ id, updatedAt, project: validateProject(project) });
  }
  if (projects.length ? !ids.has(data.activeId) : data.activeId !== null) throw failure('invalid');
  return { activeId: data.activeId, projects };
}

export function createLibrary(storage) {
  // Reading window.localStorage itself can throw (e.g. restricted browser mode).
  const store = () => storage === undefined ? globalThis.localStorage : storage;
  let snapshot;

  function read() {
    try {
      return store().getItem(LIBRARY_KEY);
    } catch (error) {
      throw failure('access', error);
    }
  }

  function decode(raw) {
    try {
      return raw === null ? { activeId: null, projects: [] } : validateLibrary(JSON.parse(raw));
    } catch (error) {
      throw failure('corrupt', error);
    }
  }

  function load() {
    const raw = read();
    const data = decode(raw);
    snapshot = raw;
    return data;
  }

  function save(data) {
    let raw;
    try {
      raw = JSON.stringify(validateLibrary(data));
    } catch (error) {
      throw failure('invalid', error);
    }
    // Avoid clobbering a corrupted record, or edits already made in another tab.
    // This is an optimistic check, not a transaction across browser tabs.
    const current = read();
    if (snapshot === undefined && current !== null) {
      decode(current);
      if (current !== raw) throw failure('conflict');
      snapshot = current;
    } else if (snapshot !== undefined && current !== snapshot) {
      throw failure('conflict');
    }
    if (raw === current) return;
    try {
      store().setItem(LIBRARY_KEY, raw);
      snapshot = raw;
    } catch (error) {
      const quota = ['QuotaExceededError', 'NS_ERROR_DOM_QUOTA_REACHED'].includes(error?.name);
      throw failure(quota ? 'quota' : 'access', error);
    }
  }

  return { load, save };
}

export function parseProject(text) {
  if (typeof text !== 'string') throw failure('file');
  if (text.length > MAX_IMPORT_BYTES || new Blob([text]).size > MAX_IMPORT_BYTES) throw failure('size');
  let project;
  try {
    project = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (error) {
    throw failure('file', error);
  }
  if (project?.schemaVersion && Array.isArray(project.elements)) throw failure('legacy');
  if (project?.schema !== 'crochet-studio-v2' || project.version !== 1) throw failure('file');
  return validateProject(project);
}

export function serializeProject(project) {
  return JSON.stringify(validateProject(project), null, 2) + '\n';
}

export function safeFilename(title) {
  const base = String(title ?? '').normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069<>:"/\\|?*]+/gu, ' ')
    .replace(/\s+/gu, ' ').replace(/^[. ]+/, '');
  const name = Array.from(base).slice(0, 60).join('').replace(/[. ]+$/, '');
  if (!name) return 'crochet';
  return /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name) ? '_' + name : name;
}

function download(blob, title, ext) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  try {
    link.hidden = true;
    link.href = url;
    link.download = safeFilename(title) + '.' + ext;
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    // Wait until the browser has actually started the download.
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
}

export function downloadJson(project) {
  download(new Blob([serializeProject(project)], { type: 'application/json;charset=utf-8' }), project.title, 'json');
}

// The only SVG source is renderSvgMarkup. Imported files are JSON, never SVG.
const svgBlob = text => new Blob([text], { type: 'image/svg+xml;charset=utf-8' });

export function downloadSvg(svgText, title) {
  download(svgBlob(svgText), title, 'svg');
}

export function pngDimensions(width, height) {
  if (![width, height].every(n => Number.isFinite(n) && n > 0)) throw failure('png');
  // A 2× raster for normal charts. Limit the backing store to 48 MiB even
  // when a project contains distant objects or thousands of stitches.
  const scale = Math.min(2, 4096 / Math.max(width, height), Math.sqrt(12 * 1024 * 1024 / (width * height)));
  return [width, height].map(n => Math.max(1, Math.floor(n * scale)));
}

export async function downloadPng(svgText, title) {
  const canvas = document.createElement('canvas');
  let url;
  try {
    // Bound the SVG viewport *before* decoding, not just the destination canvas.
    const svg = new DOMParser().parseFromString(svgText, 'image/svg+xml').documentElement;
    if (svg.localName !== 'svg' || !svg.hasAttribute('viewBox')) throw failure('png');
    const [w, h] = pngDimensions(Number(svg.getAttribute('width')), Number(svg.getAttribute('height')));
    svg.setAttribute('width', w);
    svg.setAttribute('height', h);
    url = URL.createObjectURL(svgBlob(new XMLSerializer().serializeToString(svg)));
    const image = new Image();
    image.src = url;
    await image.decode();
    canvas.width = w;
    canvas.height = h;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0, w, h);
    const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!png) throw failure('png');
    download(png, title, 'png');
  } catch (error) {
    throw failure('png', error);
  } finally {
    if (url) URL.revokeObjectURL(url);
    canvas.width = canvas.height = 0;
  }
}
