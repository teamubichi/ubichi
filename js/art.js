import { readIpv } from './art/ipv.js';
import { recorder, duration, play } from './art/replay.js';
import { brushes as builtIn, canvas, customBrush, draw, preview, shape, tipFromImage } from './art/brushes.js';
import { bounds, findPicture, readPalette, readPsd, unzip, writePalette, writePsd } from './art/formats.js';
import { effects } from './art/effects.js';
import { combine, invert, match, selectionFrom, toMask } from './art/select.js';
const root = document.querySelector('#page-art');
const $ = selector => root.querySelector(selector);
const icon = name => `<svg aria-hidden="true"><use href="assets/symbols.svg#${name}"/></svg>`;
const button = (action, symbol, label) => `<button type="button" class="art-icon" data-act="${action}" title="${label}" aria-label="${label}">${icon(symbol)}</button>`;
const labelled = (action, symbol, label, tip) => `<button type="button" data-act="${action}" data-tip="${tip}">${icon(symbol)}<span>${label}</span></button>`;
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) if (key in node && key !== 'style') node[key] = value; else node.setAttribute(key, value);
  node.append(...children.filter(child => child !== null && child !== undefined && child !== false));
  return node;
}
function symbol(name) { const box = document.createElement('template'); box.innerHTML = icon(name); return box.content.firstChild; }
const iconButton = (name, label, onclick, props = {}) => el('button', { type: 'button', className: 'art-icon', title: label, 'aria-label': label, onclick, ...props }, symbol(name));
const tile = (name, label, onclick, props = {}) => el('button', { type: 'button', onclick, ...props }, symbol(name), el('span', { textContent: label }));
const textButton = (label, onclick, main) => el('button', { type: 'button', className: main ? 'art-main' : 'art-text', textContent: label, onclick });
const chip = (name, label, onclick) => el('button', { type: 'button', className: 'art-chip', onclick }, symbol(name), el('span', { textContent: label }));
const note = text => el('p', { className: 'art-note', textContent: text });
const clamp = (x, low, high) => Math.max(low, Math.min(high, x));
const notice = text => window.ubichiPreferences.showNotice(text);
const tools = {
  brush: ['brush', 'Brush', 'Draws on the current layer'],
  eraser: ['ink_eraser', 'Eraser', 'Rubs out parts of the current layer'],
  fill: ['format_color_fill', 'Fill', 'Tap an area to fill it, or drag for a gradient'],
  shape: ['interests', 'Shape', 'Drag to draw, hold Shift to keep it even'],
  text: ['text_fields', 'Text', 'Tap the canvas to type, drag the text to move it'],
  select: ['select', 'Select', 'Drawing and effects stay inside the selection'],
  move: ['open_with', 'Move', 'Drag to move, pull a corner to resize, or the top dot to turn'],
  pick: ['colorize', 'Pick', 'Tap the canvas to take a color from it'],
  pan: ['pan_tool', 'Pan', 'Drag to look around, scroll or pinch to zoom'],
};
const size = (label, start, max = 400) => [label, 1, max, start, 'px'], opacity = label => [label, 1, 100, 100, '%'];
const sample = ['Look at', [['layer', 'This layer'], ['all', 'All layers']]];
const specs = {
  brush: { size: size('Size', 16), opacity: opacity('Opacity'), smooth: ['Smoothing', 0, 95, 30, '%'], symmetry: ['Symmetry', [['off', 'Off'], ['x', 'Left and right'], ['y', 'Up and down'], ['four', 'Four ways'], ['radial', 'Circle']]] },
  eraser: { size: size('Size', 40), opacity: opacity('Strength'), tip: ['Edge', [['hard', 'Hard'], ['soft', 'Soft'], ['brush', 'Same as brush']]], smooth: ['Smoothing', 0, 95, 20, '%'] },
  fill: { kind: ['Fill with', [['color', 'Color'], ['linear', 'Gradient'], ['radial', 'Round gradient']]], tolerance: ['Color match', 0, 100, 12, '%'], opacity: opacity('Opacity'), grow: ['Grow into lines', 0, 6, 1, 'px'], sample },
  shape: {
    kind: ['Shape', [['line', 'Line', 'horizontal_rule'], ['arrow', 'Arrow', 'arrow_outward'], ['rectangle', 'Rectangle', 'rectangle'], ['rounded', 'Rounded', 'crop_square'], ['ellipse', 'Oval', 'circle'], ['triangle', 'Triangle', 'change_history'], ['hexagon', 'Hexagon', 'hexagon'], ['star', 'Star', 'star'], ['heart', 'Heart', 'favorite'], ['bubble', 'Bubble', 'chat_bubble']], 'rectangle'],
    style: ['Style', [['outline', 'Outline'], ['fill', 'Filled'], ['both', 'Outline and fill']]], size: size('Thickness', 12, 200), opacity: opacity('Opacity'),
  },
  text: { size: ['Size', 6, 800, 96, 'px'], opacity: opacity('Opacity'), weight: ['Weight', [['normal', 'Normal'], ['bold', 'Bold']]], slant: ['Slant', [['normal', 'Straight'], ['italic', 'Italic']]], align: ['Align', [['left', 'Left'], ['center', 'Center'], ['right', 'Right']]], outline: ['Outline', 0, 60, 0, 'px'], spacing: ['Letter spacing', -20, 100, 0, 'px'], line: ['Line height', 60, 250, 120, '%'] },
  select: { kind: ['Shape', [['rectangle', 'Box', 'select'], ['ellipse', 'Oval', 'circle'], ['lasso', 'Lasso', 'lasso_select'], ['wand', 'Wand', 'wand_stars']]], mode: ['When selecting again', [['new', 'Start over'], ['add', 'Add'], ['cut', 'Take away']]], tolerance: ['Wand tolerance', 0, 100, 15, '%'], sample },
  move: {}, pick: { sample: ['Look at', [['all', 'All layers'], ['layer', 'This layer']]] }, pan: {},
};
const tweakSpecs = { spacing: ['Spacing', 2, 300, 10, '%'], flow: ['Flow', 1, 100, 100, '%'], scatter: ['Scatter', 0, 200, 0, '%'], vary: ['Size variety', 0, 100, 0, '%'] };
const sizes = [['Square', 2048, 2048], ['Portrait', 1536, 2048], ['Phone', 1080, 1920], ['Wide', 1920, 1080], ['Banner', 1500, 500], ['Sticker', 512, 512], ['A4', 1240, 1754]];
const starters = {
  Basics: '#000000 #ffffff #96909b #dd5267 #ed8757 #efc662 #88b76a #3faaa0 #528eda #7966c2 #e88eb6 #915e48',
  Skin: '#fde3cf #f6c9a8 #e8ae86 #d19066 #b1734a #8d5536 #6b3d26 #4a2818 #f4a59a #d9736b',
  Pastel: '#ffd1dc #ffe0c2 #fff3bf #d3f2cf #c5ecf2 #cfd8ff #e4d1ff #f7cfee #f5f0e6 #b8c0cc',
  Nature: '#23402b #3f6b3c #7fa650 #c9cf72 #e7d8a1 #b98b52 #7b5233 #4f8fa8 #a3cfd9 #e07a4b',
};
const modes = [['source-over', 'Normal'], ['multiply', 'Multiply'], ['screen', 'Screen'], ['overlay', 'Overlay'], ['darken', 'Darken'], ['lighten', 'Lighten'], ['color-dodge', 'Color dodge'], ['color-burn', 'Color burn'], ['hard-light', 'Hard light'], ['soft-light', 'Soft light'], ['lighter', 'Add'], ['difference', 'Difference'], ['exclusion', 'Exclusion'], ['hue', 'Hue'], ['saturation', 'Saturation'], ['color', 'Color'], ['luminosity', 'Luminosity']];
const validMode = mode => modes.some(([value]) => value === mode) ? mode : 'source-over';
const validColor = color => typeof color === 'string' && (color === 'clear' || /^#[a-f0-9]{6}([a-f0-9]{2})?$/.test(color));
const maxPixels = 100000000;
const valid = (w, h, n = 1) => Number.isInteger(w) && Number.isInteger(h) && w > 0 && h > 0 && w <= 4096 && h <= 4096 && n > 0 && n <= 60 && w * h * n <= maxPixels;
root.innerHTML = `
<section id="art-gallery">
  <header><h1>Art</h1><button type="button" class="art-text" data-act="import">${icon('file_upload')}Import</button><button type="button" class="art-main" data-act="new">${icon('add')}New</button></header>
  <section class="art-loved" aria-labelledby="art-loved-title"><h2 id="art-loved-title">Favorite artwork</h2><div></div></section>
  <div class="art-library"><strong>My drawings</strong><small id="art-count"></small><select id="art-order" aria-label="Sort drawings"><option value="recent">Last edited</option><option value="name">Name</option><option value="time">Drawing time</option></select></div>
  <div id="art-empty" hidden><b>No artwork yet</b><span>Start a canvas or import a picture, PSD or ibisPaint file</span></div>
  <div id="art-grid"></div>
</section>
<section id="art-studio" hidden>
  <div id="paint-status"><span id="paint-size"></span><button type="button" id="paint-fit" title="Fit to window">Fit</button><output id="paint-percent"></output><input type="range" id="paint-zoom" aria-label="Canvas zoom" min="-6" max="5" step="0.05"></div>
  <div id="art-board"><div id="art-paper"><canvas tabindex="0" aria-label="Drawing canvas"></canvas><svg><path class="art-guide"/><path class="art-ants"/><path class="art-ants"/><g></g></svg></div></div>
  <div class="art-surface art-top">${button('back', 'arrow_back', 'Gallery')}<button type="button" data-act="rename" id="art-name" title="Rename"></button><span id="art-save" role="status"></span></div>
  <div class="art-surface art-top art-end"><button type="button" data-act="fit" id="art-zoom" title="Fit to screen"></button>${button('undo', 'undo', 'Undo')}${button('redo', 'redo', 'Redo')}${button('inspect', 'visibility', 'Hide controls (Tab)')}${button('export', 'download', 'Export')}${button('canvas', 'more_vert', 'Canvas options')}</div>
  <aside class="art-surface art-panel" hidden></aside>
  <aside class="art-surface art-favorites" aria-label="Favorite tools"></aside>
  <aside class="art-surface art-quick" aria-label="Quick colors"></aside>
  <div class="art-surface art-bar"></div>
  <div class="art-surface art-dock" role="toolbar" aria-label="Drawing tools">${labelled('tools', 'brush', 'Brush', 'Choose a tool')}${labelled('options', 'tune', 'Settings', 'Tool settings')}<hr>
    <button type="button" data-act="color" data-tip="Colors, palettes and transparency"><span class="art-inks"><i></i><i></i></span><span>Color</span></button>${labelled('layers', 'layers', 'Layers', 'Stack, hide and blend layers')}${labelled('effects', 'auto_fix_high', 'Effects', 'Blur, adjust and restyle a layer')}</div>
</section>
<input type="file" hidden id="art-file">
<dialog id="art-dialog"><form></form></dialog>`;
const gallery = $('#art-gallery'), studio = $('#art-studio'), grid = $('#art-grid'), board = $('#art-board'), paper = $('#art-paper'), view = $('canvas'), panel = $('.art-panel'), bar = $('.art-bar'), dock = $('.art-dock'), dialog = $('dialog'), file = $('#art-file'), overlay = $('#art-paper svg');
const context = view.getContext('2d');
const action = name => $(`[data-act="${name}"]`);
const wideQuery = matchMedia('(min-width: 901px) and (min-height: 561px)'), smallQuery = matchMedia('(max-width: 800px), (max-height: 560px)');
const copy = source => { const out = canvas(source.width, source.height); out.getContext('2d').drawImage(source, 0, 0); return out; };
let project, active = 0, tool = 'brush', scale = 1, offsetX = 0, offsetY = 0, fitted = true, spaceDown = false;
let live = null, stroke = null, float = null, typing = null, effect = null, selection = null, pinch = null;
let past = [], future = [], stepping = false, rev = 0, saved = 0, saveTimer, queue = Promise.resolve(), galleryToken = 0;
let paintRibbon;
let brushId = 'pen', colors = ['#000000', '#ffffff'], slot = 0, paletteId = '', editing = false, group = 'Basic';
let favorites = [], colorTab = 'Wheel';
let palettes = [], customBrushes = [], customFonts = [], tweaks = {};
const points = new Map();
const options = Object.fromEntries(Object.entries(specs).map(([name, spec]) => [name, Object.fromEntries(Object.entries(spec).map(([key, s]) => [key, Array.isArray(s[1]) ? s[2] || s[1][0][0] : s[3]]))]));
options.text.font = 'rounded';
const fonts = [['rounded', 'Rounded', '"Google Sans Flex Rounded", system-ui'], ['sans', 'Sans', 'system-ui, sans-serif'], ['serif', 'Serif', 'Georgia, serif'], ['mono', 'Mono', 'ui-monospace, Consolas, monospace'], ['comic', 'Comic', '"Comic Sans MS", "Comic Neue", cursive'], ['poster', 'Poster', 'Impact, "Arial Narrow", sans-serif'], ['script', 'Script', '"Segoe Script", "Snell Roundhand", cursive']].map(([id, name, family]) => ({ id, name, family }));
function loadSettings() {
  let data;
  try { data = JSON.parse(localStorage.getItem('ubichi:art-tools')); } catch {}
  if (!data || typeof data !== 'object') return;
  for (const [name, spec] of Object.entries(specs)) for (const [key, s] of Object.entries(spec)) {
    const value = data.options?.[name]?.[key];
    if (Array.isArray(s[1]) ? s[1].some(([id]) => id === value) : Number.isFinite(value)) options[name][key] = Array.isArray(s[1]) ? value : clamp(value, s[1], s[2]);
  }
  if (typeof data.options?.text?.font === 'string') options.text.font = data.options.text.font;
  if (Array.isArray(data.colors) && data.colors.length === 2 && data.colors.every(c => validColor(c) && c.length < 8)) colors = data.colors;
  if (Array.isArray(data.favorites)) favorites = [...new Set(data.favorites.filter(key => Object.hasOwn(tools, key)))];
  if (typeof data.brush === 'string') brushId = data.brush;
  if (typeof data.palette === 'string') paletteId = data.palette;
  for (const [id, set] of Object.entries(data.tweaks || {})) {
    const clean = Object.entries(set || {}).filter(([key, value]) => Object.hasOwn(tweakSpecs, key) && Number.isFinite(value)).map(([key, value]) => [key, clamp(value, tweakSpecs[key][1] / 100, tweakSpecs[key][2] / 100)]);
    if (clean.length) tweaks[id] = Object.fromEntries(clean);
  }
}
let settingsTimer;
function saveSettings() {
  clearTimeout(settingsTimer);
  settingsTimer = setTimeout(() => { try { localStorage.setItem('ubichi:art-tools', JSON.stringify({ options, colors, brush: brushId, palette: paletteId, favorites, tweaks })); } catch {} }, 300);
}
let database;
function connect() {
  return database ||= new Promise((resolve, reject) => {
    const request = indexedDB.open('ubichi-art', 2);
    request.onupgradeneeded = () => { for (const name of ['gallery', 'library']) if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name, { keyPath: 'id' }); };
    request.onsuccess = () => { request.result.onversionchange = () => { request.result.close(); database = null; }; resolve(request.result); };
    request.onerror = () => { database = null; reject(request.error); };
  });
}
async function store(op, value, table = 'gallery') {
  const db = await connect();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(table, op === 'getAll' ? 'readonly' : 'readwrite'), request = tx.objectStore(table)[op](value);
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
  });
}
const keep = record => store('put', record, 'library').catch(() => notice('Could not save that on this device'));
const forget = id => store('delete', id, 'library').catch(() => {});
const encode = (image, type = 'image/png') => new Promise((resolve, reject) => image.toBlob(blob => blob ? resolve(blob) : reject(Error('Could not encode image')), type, .94));
const dataUrl = blob => new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(reader.error); reader.readAsDataURL(blob); });
const encoded = new WeakMap();
function pack(image) {
  if (!encoded.has(image)) encoded.set(image, encode(image).catch(error => { encoded.delete(image); throw error; }));
  return encoded.get(image);
}
const layer = (name, w = project.w, h = project.h) => ({ name, visible: true, alpha: 1, mode: 'source-over', clip: false, lock: false, image: canvas(w, h) });
const current = () => project.layers[active];
let scratch = canvas(1, 1), masked = canvas(1, 1);
function fresh(target) {
  if (target.width !== view.width || target.height !== view.height) { target.width = view.width; target.height = view.height; }
  const ctx = target.getContext('2d'); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.clearRect(0, 0, target.width, target.height);
  return ctx;
}
const pixels = item => live && item === current() ? live : item.image;
function flatten(ctx, layers) {
  let base = null;
  for (const item of layers) {
    let image = pixels(item);
    if (item.clip && base) {
      if (!base.visible) continue;
      const mix = fresh(scratch); mix.drawImage(image, 0, 0); mix.globalCompositeOperation = 'destination-in'; mix.drawImage(pixels(base), 0, 0); image = scratch;
    } else base = item;
    if (!item.visible) continue;
    ctx.globalAlpha = item.alpha * (image === scratch ? base.alpha : 1); ctx.globalCompositeOperation = item.mode; ctx.drawImage(image, 0, 0);
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
function render() {
  context.clearRect(0, 0, view.width, view.height);
  if (!project.transparent) { context.fillStyle = 'white'; context.fillRect(0, 0, view.width, view.height); }
  flatten(context, project.layers);
}
let redraw = 0;
function invalidate() { if (!redraw) redraw = requestAnimationFrame(() => { redraw = 0; if (!project) return; if (stroke?.wet) stamp(stroke.wet.canvas, stroke.look); render(); }); }
let recording;
document.addEventListener("visibilitychange", () => recording?.resume());
function changed(initial = false) {
  render(); rev++; recording.mark(initial === true);
  action('undo').disabled = !past.length; action('redo').disabled = !future.length;
  $('#art-save').textContent = 'Saving';
  clearTimeout(saveTimer); saveTimer = setTimeout(() => save().catch(() => {}), 600);
  if (open('layers')) showLayers();
  if (tool === 'move' && !float) lift();
}
function save() {
  clearTimeout(saveTimer);
  if (!project || saved === rev) return queue;
  const id = project.id, version = rev, k = Math.min(1, 480 / Math.max(view.width, view.height));
  const thumb = canvas(Math.max(1, Math.round(view.width * k)), Math.max(1, Math.round(view.height * k)));
  thumb.getContext('2d').drawImage(view, 0, 0, thumb.width, thumb.height);
  const record = { ...project, active, updated: Date.now() }, current = project, ready = recording.ready();
  const snapshot = Promise.all([encode(thumb, 'image/webp'), ...project.layers.map(async l => ({ ...l, image: await pack(l.image) }))]);
  snapshot.catch(() => {});
  queue = queue.catch(() => {}).then(async () => {
    const [preview, ...layers] = await snapshot;
    await ready;
    await store('put', { ...record, frames: current.frames, layers, preview });
    if (project?.id === id && rev === version) { saved = version; $('#art-save').textContent = 'Saved'; }
  }).catch(error => { $('#art-save').textContent = 'Not saved'; notice('Could not save here, export your artwork to keep it'); throw error; });
  return queue;
}
const state = () => ({ active, w: project.w, h: project.h, transparent: project.transparent, selection, layers: project.layers.map(l => ({ ...l })) });
function remember() {
  past.push(state()); if (past.length > 60) past.shift();
  future = []; shrink();
}
function shrink() {
  const recent = new Set([...project.layers, ...past.slice(-5).flatMap(s => s.layers), ...future.slice(-3).flatMap(s => s.layers)].map(l => l.image));
  for (const entry of [...past.slice(0, -5), ...future.slice(0, -3)]) for (const l of entry.layers) if (l.image instanceof HTMLCanvasElement && !recent.has(l.image)) {
    const image = l.image;
    pack(image).then(blob => { if (l.image === image && !project?.layers.some(now => now.image === image)) l.image = blob; }).catch(() => {});
  }
}
async function step(from, to) {
  if (!from.length || stroke || stepping) return;
  stepping = true;
  try {
    const entry = from.pop(), here = state(), opened = new Map();
    for (const l of entry.layers) if (l.image instanceof Blob) {
      if (!opened.has(l.image)) {
        const same = here.layers.find(now => encoded.has(now.image) && now.name === l.name && now.image.width === entry.w);
        const blob = l.image, now = same && await pack(same.image) === blob ? same.image : null;
        if (now) opened.set(blob, now);
        else { const bitmap = await createImageBitmap(blob), image = copy(bitmap); bitmap.close(); encoded.set(image, Promise.resolve(blob)); opened.set(blob, image); }
      }
      l.image = opened.get(l.image);
    }
    to.push(here);
    const resized = entry.w !== project.w || entry.h !== project.h;
    Object.assign(project, { w: entry.w, h: entry.h, transparent: entry.transparent, layers: entry.layers }); active = entry.active; selection = entry.selection;
    if (resized) { resizeView(); fit(); }
    changed(); shrink(); drawOverlay(); drawBar();
  } finally { stepping = false; }
}
function undo() { if (float?.dirty || typing || effect) { drop(); if (tool === 'move') lift(); drawBar(); if (open('options')) showOptions(); if (open('effects')) showEffects(); } else { drop(); step(past, future); } }
function redo() { if (float?.dirty || typing || effect) return; drop(); step(future, past); }
function commit() {
  const image = live; live = null;
  if (!image) return;
  remember(); current().image = image; changed();
}
function drop() { const had = live; live = float = typing = effect = null; if (had && project) render(); drawOverlay(); }
function settle() {
  if (float?.dirty) {
    const f = float; float = null;
    const moved = selection && selectionFrom(transformed(selection.mask, f));
    commit(); if (selection) selection = moved;
    if (tool === 'move') { float = null; live = null; }
  } else if (typing?.text.trim()) { typing = null; commit(); }
  drop();
}
$('#art-order').onchange = () => list().catch(() => notice('Could not load drawings'));
function showFavorites(records) {
  const loved = records.filter(record => record.favorite).sort((a, b) => b.updated - a.updated);
  $('.art-loved > div').replaceChildren(...(loved.length ? loved.map(record => {
    const image = el('img', { alt: '', className: record.transparent ? 'art-transparent' : '' });
    if (record.preview instanceof Blob) { const url = URL.createObjectURL(record.preview); image.onload = image.onerror = () => URL.revokeObjectURL(url); image.src = url; }
    return el('button', { type: 'button', title: record.name, 'aria-label': 'Open ' + record.name, style: '--ratio:' + clamp(record.w / record.h, .55, 1.85), onclick: () => openRecord(record).catch(() => notice('Could not open this artwork')) }, image);
  }) : [el('p', { className: 'art-note', textContent: 'Tap the heart on a drawing to keep it here' })]));
}
async function list() {
  const token = ++galleryToken, records = await store('getAll');
  if (token !== galleryToken) return;
  $('#art-empty').hidden = !!records.length;
  $('#art-count').textContent = records.length;
  showFavorites(records);
  const order = $('#art-order').value;
  records.sort((a, b) => order === 'name' ? a.name.localeCompare(b.name, undefined, { numeric: true }) : order === 'time' ? (b.elapsed || 0) - (a.elapsed || 0) : b.updated - a.updated);
  grid.replaceChildren(...records.map(record => {
    const image = el('img', { alt: '', decoding: 'async' });
    const ratio = record.w / record.h;
    if (record.transparent) image.className = 'art-transparent';
    const date = new Date(record.updated);
    const stamp = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(date.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
    const replay = record.frames?.length > 1 && record.preview ? el('button', { type: 'button', className: 'art-watch', title: 'Watch timelapse', 'aria-label': 'Watch timelapse of ' + record.name, onclick: () => {
      anchor = null;
      play(record, dialog, el, iconButton);
      if (windowsPaint()) dragTitle(dialog.querySelector('header'), dialog);
    } }, duration(record.elapsed)) : null;
    if (record.preview instanceof Blob) { const url = URL.createObjectURL(record.preview); image.onload = image.onerror = () => URL.revokeObjectURL(url); image.src = url; }
    return el('article', { style: '--ratio:' + clamp(ratio, .55, 1.85) }, el('button', { type: 'button', className: 'art-open', 'aria-label': 'Open ' + record.name, onclick: () => openRecord(record).catch(() => notice('Could not open this artwork')) }, image), replay,
      el('span', { title: date.toLocaleString() }, record.name, el('small', { textContent: stamp + ' · ' + record.w + ' × ' + record.h })), iconButton(record.favorite ? 'favorite_filled' : 'favorite', record.favorite ? 'Unfavorite' : 'Favorite', () => attempt(async () => {
        await store('put', { ...record, favorite: !record.favorite }); await list();
        grid.querySelector(`[data-heart="${record.id}"]`)?.focus({ preventScroll: true });
      }), { 'data-heart': record.id, 'aria-pressed': String(!!record.favorite) }), iconButton('more_horiz', 'Options', () => recordOptions(record)));
  }));
}
async function openRecord(record, imported = false) {
  const { w, h, layers } = record;
  if (!Array.isArray(layers) || !valid(w, h, layers.length)) throw Error('That project is damaged or too large');
  const restored = [];
  for (const item of layers) {
    const l = layer(String(item.name).slice(0, 65), w, h), blob = item.image;
    if (!(blob instanceof Blob) && !(typeof blob === 'string' && blob.startsWith('data:image/png;base64,'))) throw Error('That project is damaged');
    const bitmap = await createImageBitmap(typeof blob === 'string' ? await (await fetch(blob)).blob() : blob);
    l.image.getContext('2d').drawImage(bitmap, 0, 0, w, h); bitmap.close();
    restored.push({ ...l, visible: item.visible !== false, alpha: clamp(Number(item.alpha) || 0, 0, 1), mode: validMode(item.mode), clip: item.clip === true, lock: item.lock === true });
  }
  const frames = imported && Array.isArray(record.frames) ? await Promise.all(record.frames.slice(-120).filter(f => typeof f === 'string' && /^data:image\/(webp|png);base64,/.test(f)).map(async f => (await fetch(f)).blob())) : record.frames;
  start({ frames, elapsed: record.elapsed, id: imported ? crypto.randomUUID() : record.id, w, h, name: String(record.name).slice(0, 80), layers: restored, transparent: !!record.transparent, favorite: !imported && record.favorite === true }, record.active | 0, imported);
}
function resizeView() {
  view.width = project.w; view.height = project.h;
  paper.style.width = project.w + 'px'; paper.style.height = project.h + 'px';
  overlay.setAttribute('viewBox', `0 0 ${project.w} ${project.h}`);
}
function start(data, index = data.layers.length - 1, isNew = true) {
  project = data;
  paintRibbon?.home();
  recording = recorder(project, view);
  active = clamp(index, 0, data.layers.length - 1);
  resizeView();
  studio.hidden = false; gallery.hidden = true; closePanel(); root.parentNode.scrollTop = 0;
  action('rename').textContent = project.name; past = []; future = []; saved = rev = 0;
  action('undo').disabled = action('redo').disabled = true; $('#art-save').textContent = 'Saved';
  selection = live = float = typing = effect = stroke = null;
  select('brush');
  fit(true);
  render();
  if (isNew) changed(true);
  else if (!project.frames.length) recording.mark(true);
}
async function leave() {
  settle();
  try { await save(); } catch { return; }
  if (studio.classList.contains('art-inspect')) actions.inspect();
  closePanel(); studio.hidden = true; gallery.hidden = false; project = null; recording = null; past = []; future = []; selection = null; view.width = view.height = scratch.width = masked.width = 1;
  await list();
}
function recordOptions(record) {
  menu(record.name, [
    ['edit', 'Rename', '', () => ask('Rename', record.name, async name => { await store('put', { ...record, name }); await list(); })],
    ['content_copy', 'Duplicate', '', async () => { await store('put', { ...record, id: crypto.randomUUID(), favorite: false, name: (record.name + ' copy').slice(0, 80), updated: Date.now() }); await list(); }],
    ['delete', 'Delete', '', () => form('Delete this artwork?', [note('This removes it from this device')], 'Delete', async () => { await store('delete', record.id); await list(); })],
  ], record.w + ' × ' + record.h + ' pixels');
}
let anchor = null;
for (const type of ['pointerdown', 'click']) root.addEventListener(type, event => { const target = event.target.closest?.('button'); if (target && !dialog.contains(target)) anchor = target; }, true);
const heading = (text, plain) => el('h2', { textContent: text, tabIndex: -1, autofocus: !plain });
function show() {
  dialog.dataset.kind = ['art-size', 'art-menu', 'paint-brush-grid', 'paint-edit'].find(kind => dialog.querySelector('.' + kind)) || '';
  if (!dialog.open) dialog.showModal();
  const box = anchor?.isConnected ? anchor.getBoundingClientRect() : null, pad = 12, gap = 6;
  dialog.style.cssText = ''; dialog.scrollTop = 0; dialog.classList.toggle('art-center', !box?.width);
  if (!box?.width) return;
  const w = dialog.offsetWidth, h = dialog.offsetHeight, below = innerHeight - box.bottom - gap - pad, above = box.top - gap - pad, down = h <= below || below >= above, room = down ? below : above;
  const left = clamp(box.left + box.width / 2 > innerWidth / 2 ? box.right - w : box.left, pad, innerWidth - w - pad), top = down ? box.bottom + gap : box.top - gap - Math.min(h, room);
  dialog.style.cssText = `left:${left}px;top:${top}px;max-height:${room}px;transform-origin:${clamp(box.left + box.width / 2 - left, 0, w)}px ${down ? '0' : '100%'}`;
}
function attempt(run, ...values) { return Promise.resolve().then(() => run(...values)).catch(error => { console.error(error); notice(error instanceof TypeError || error instanceof RangeError || error instanceof DOMException || !error.message ? 'That did not work, try again' : error.message); }); }
function form(title, fields, submit, run) {
  const box = dialog.querySelector('form'), typed = fields.some(f => f.querySelector?.('input') || f.matches?.('input'));
  box.replaceChildren(heading(title, typed), ...fields, el('div', { className: 'art-row' }, textButton('Cancel', () => dialog.close()), el('button', { type: 'submit', className: 'art-main', textContent: submit })));
  box.onsubmit = event => { event.preventDefault(); const data = Object.fromEntries(new FormData(box)); dialog.close(); attempt(run, data); };
  show();
}
function ask(title, value, run, label = 'Save') {
  const input = el('input', { name: 'name', maxLength: 80, required: true, pattern: '.*\\S.*', value, autofocus: true, 'aria-label': 'Name' });
  form(title, [input], label, data => run(data.name.trim())); input.select();
}
function menu(title, rows, about, ...extra) {
  const box = dialog.querySelector('form');
  box.onsubmit = event => event.preventDefault();
  box.replaceChildren(heading(title), ...(about ? [note(about)] : []), ...extra, el('div', { className: 'art-menu' }, ...rows.map(([name, label, about, run]) =>
    el('button', { type: 'button', onclick: () => { dialog.close(); attempt(run); } }, typeof name === 'string' ? symbol(name) : name, el('span', { textContent: label }), el('small', { textContent: about })))));
  show();
}
const numberField = (name, label, value, max = 4096) => el('label', {}, el('span', { textContent: label }), el('input', { type: 'number', name, min: 1, max, value, required: true }));
const sizeFields = (w, h) => el('div', { className: 'art-custom' }, numberField('w', 'Width', w), numberField('h', 'Height', h));
function create() {
  const blank = (w, h) => {
    if (!valid(w, h)) throw Error('Use a size from 1 to 4096 pixels');
    start({ w, h, name: 'Untitled ' + (grid.childElementCount + 1), id: crypto.randomUUID(), transparent: clear.checked, layers: [layer('Layer 1', w, h)] });
  };
  const clear = el('input', { type: 'checkbox', name: 'clear' }), custom = sizeFields(1200, 1200);
  custom.append(el('button', { type: 'submit', className: 'art-main', textContent: 'Create' }));
  menu('New canvas', sizes.map(([name, w, h]) => [el('span', { className: 'art-size' }, el('i', { style: `width:${22 * Math.min(1, w / h)}px;aspect-ratio:${w}/${h}` })), name, w + ' × ' + h, () => blank(w, h)]), '', custom, el('label', { className: 'art-check-row' }, clear, el('span', { textContent: 'Transparent background' })));
  dialog.querySelector('form').onsubmit = event => { event.preventDefault(); const data = new FormData(event.target); dialog.close(); attempt(() => blank(+data.get('w'), +data.get('h'))); };
}
let picked = null;
function choose(accept, run, multiple = false) { picked = run; file.accept = accept; file.multiple = multiple; file.value = ''; file.click(); }
file.onchange = () => { const files = [...file.files]; if (files.length) attempt(picked, multipleFiles(files)); };
const multipleFiles = files => file.multiple ? files : files[0];
const baseName = name => name.replace(/\.[^.]+$/, '').slice(0, 65) || 'Picture';
function importMenu() {
  menu('Import', [
    ['image', 'Picture', 'PNG, JPG, WebP', () => choose('image/*', importArt)],
    ['brush', 'ibisPaint artwork', 'IPV', () => choose('.ipv', importArt)],
    ['layers', 'Photoshop', 'PSD', () => choose('.psd', importArt)],
    ['folder_open', 'ubichi project', 'UBART', () => choose('', importArt)],
  ], 'For complex ibisPaint projects, export as PSD to preserve layers');
}
async function importArt(input) {
  const ext = input.name.split('.').pop().toLowerCase();
  if (ext === 'ubart') { let data; try { data = JSON.parse(await input.text()); } catch { throw Error('That project is damaged'); } return openRecord(data, true); }
  const head = new Uint8Array(await input.slice(0, 4).arrayBuffer());
  if (ext === 'psd' || String.fromCharCode(...head) === '8BPS') {
    notice('Opening layers');
    const psd = await readPsd(await input.arrayBuffer());
    const layers = psd.layers.map(l => ({ ...l, mode: validMode(l.mode), lock: false }));
    if (psd.shrunk) notice('This file was made smaller to fit');
    return start({ w: psd.w, h: psd.h, name: baseName(input.name), id: crypto.randomUUID(), transparent: true, layers });
  }
  let image;
  if (ext === 'ipv') {
    if (input.size > 300 * 1024 * 1024) throw Error('This IPV exceeds 300 MB');
    const ipv = await readIpv(await input.arrayBuffer(), valid).catch(() => null);
    if (ipv?.layers) return start({ id: crypto.randomUUID(), name: baseName(input.name), w: ipv.w, h: ipv.h, transparent: false, layers: ipv.layers.map(l => ({ ...l, mode: 'source-over', lock: false, clip: false })) });
    image = ipv?.preview;
    if (image) notice('Opened the flattened ibisPaint preview');
  }
  image ||= await createImageBitmap(input, { imageOrientation: 'from-image' }).catch(() => null);
  if (!image) {
    image = ext !== 'ipv' && input.size < 300 * 1024 * 1024 ? await findPicture(await input.arrayBuffer()) : null;
    if (!image) return menu('That file can’t be opened', [['layers', 'Choose another file', '', () => choose('', importArt)]], ext === 'ipv' ? 'Could not read this IPV version. Export it as PSD in ibisPaint and try again' : 'Try a PNG, JPG, WebP, PSD or UBART file');
    notice('Only the flat picture could be read, use a PSD to keep layers');
  }
  const k = Math.min(4096 / image.width, 4096 / image.height, 1), w = Math.max(1, Math.round(image.width * k)), h = Math.max(1, Math.round(image.height * k)), item = layer(baseName(input.name), w, h);
  item.image.getContext('2d').drawImage(image, 0, 0, w, h); image.close();
  start({ w, h, name: item.name, id: crypto.randomUUID(), transparent: true, layers: [item] });
}
async function importLayer(input) {
  const image = await createImageBitmap(input, { imageOrientation: 'from-image' }).catch(() => { throw Error('Choose a PNG, JPG or WebP picture'); });
  settle();
  const k = Math.min(view.width / image.width, view.height / image.height, 1), w = image.width * k, h = image.height * k, item = layer(baseName(input.name || 'Picture'));
  item.image.getContext('2d').drawImage(image, (view.width - w) / 2, (view.height - h) / 2, w, h); image.close();
  addLayer(item); select('move');
}
function download(blob, name) {
  const link = el('a', { href: URL.createObjectURL(blob), download: name }); link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
async function exportAs(type) {
  if (type === 'ubart') {
    const layers = await Promise.all(project.layers.map(async l => ({ ...l, image: await dataUrl(await pack(l.image)) })));
    await recording.ready();
    const frames = await Promise.all(project.frames.map(dataUrl));
    return download(new Blob([JSON.stringify({ ...project, frames, layers, active, version: 2 })], { type: 'application/json' }), project.name + '.ubart');
  }
  if (type === 'psd') return download(writePsd(project, view), project.name + '.psd');
  let output = view;
  if (type === 'jpeg') { output = canvas(view.width, view.height); const ctx = output.getContext('2d'); ctx.fillStyle = 'white'; ctx.fillRect(0, 0, view.width, view.height); ctx.drawImage(view, 0, 0); }
  download(await encode(output, 'image/' + type), project.name + '.' + (type === 'jpeg' ? 'jpg' : type));
}
function exportMenu() {
  settle();
  menu('Export', [
    ['image', 'PNG', 'Best quality', () => exportAs('png')], ['image', 'JPG', 'Smaller file', () => exportAs('jpeg')], ['image', 'WebP', 'Smallest file', () => exportAs('webp')],
    ['layers', 'PSD', 'Layers for ibisPaint', () => exportAs('psd')], ['folder_open', 'ubichi project', 'Keeps everything', () => exportAs('ubart')],
    ['content_copy', 'Copy picture', 'To paste elsewhere', async () => { await navigator.clipboard.write([new ClipboardItem({ 'image/png': encode(view) })]); notice('Picture copied'); }],
  ]);
}
function reshape(w, h, paint) {
  if (!valid(w, h, project.layers.length)) throw Error('That size is too large for this many layers');
  settle(); float = live = null; remember();
  project.layers = project.layers.map(l => { const image = canvas(w, h); paint(image.getContext('2d'), l.image); return { ...l, image }; });
  project.w = w; project.h = h; selection = null; resizeView(); changed(); fit(); drawBar();
}
function turn(direction) {
  const { w, h } = project;
  reshape(h, w, (ctx, image) => { ctx.translate(h / 2, w / 2); ctx.rotate(direction * Math.PI / 2); ctx.drawImage(image, -w / 2, -h / 2); });
}
const flipAll = (x, y) => { const { w, h } = project; reshape(w, h, (ctx, image) => { ctx.translate(x ? w : 0, y ? h : 0); ctx.scale(x ? -1 : 1, y ? -1 : 1); ctx.drawImage(image, 0, 0); }); };
function canvasMenu() {
  const { w, h } = project, box = selection;
  menu('Canvas', [
    ['photo_size_select_large', 'Resize picture', 'Stretches the art', () => form('Resize picture', [sizeFields(w, h)], 'Resize', d => reshape(+d.w, +d.h, (ctx, image) => { ctx.imageSmoothingQuality = 'high'; ctx.drawImage(image, 0, 0, +d.w, +d.h); }))],
    ['aspect_ratio', 'Resize canvas', 'Adds or cuts space', () => form('Resize canvas', [sizeFields(w, h)], 'Resize', d => reshape(+d.w, +d.h, (ctx, image) => ctx.drawImage(image, Math.round((d.w - w) / 2), Math.round((d.h - h) / 2))))],
    ...(box ? [['crop', 'Crop to selection', box.w + ' × ' + box.h, () => reshape(box.w, box.h, (ctx, image) => ctx.drawImage(image, -box.x, -box.y))]] : []),
    ['rotate_90_degrees_cw', 'Rotate right', '', () => turn(1)], ['rotate_90_degrees_ccw', 'Rotate left', '', () => turn(-1)],
    ['flip', 'Flip sideways', '', () => flipAll(true, false)],
    ['help', 'Shortcuts', '', shortcuts],
  ], w + ' × ' + h + ' pixels');
}
function shortcuts() {
  const keys = [['B', 'Brush'], ['E', 'Eraser'], ['G', 'Fill'], ['U', 'Shape'], ['T', 'Text'], ['M', 'Select'], ['V', 'Move'], ['I', 'Pick a color'], ['X', 'Swap colors'], ['[  ]', 'Brush size'], ['Space', 'Hold to pan'], ['Alt', 'Hold to pick a color'], ['Ctrl Z', 'Undo'], ['Ctrl Y', 'Redo'], ['Ctrl S', 'Export'], ['Ctrl A', 'Select all'], ['Ctrl D', 'Deselect'], ['Two-finger tap', 'Undo'], ['Three-finger tap', 'Redo']];
  dialog.querySelector('form').replaceChildren(heading('Shortcuts'), el('dl', {}, ...keys.flatMap(([key, label]) => [el('dt', { textContent: label }), el('dd', { textContent: key })])));
  show();
}
const sync = () => root.querySelectorAll('[data-control]').forEach(node => node.read());
function range([label, min, max, , unit = ''], get, set, done) {
  const curved = unit === 'px' && max >= 200, to = v => curved ? Math.sqrt((v - min) / (max - min)) * 1000 : v, from = v => curved ? Math.round(min + (v / 1000) ** 2 * (max - min)) : +v;
  const slider = el('input', { type: 'range', min: curved ? 0 : min, max: curved ? 1000 : max, 'aria-label': label }), number = el('input', { type: 'number', min, max, 'aria-label': label + ' value' });
  const node = el('div', { className: 'art-range', 'data-control': '' }, el('span', { textContent: label }), el('label', {}, number, el('small', { textContent: unit })), slider);
  slider.oninput = () => set(from(slider.value)); slider.onchange = () => done?.();
  number.onchange = () => { set(clamp(Math.round(+number.value) || 0, min, max)); number.value = get(); done?.(); };
  node.read = () => {
    const value = get();
    if (document.activeElement !== number) number.value = value;
    if (document.activeElement !== slider || from(slider.value) !== value) slider.value = to(value);
    slider.style.setProperty('--at', (slider.value - slider.min) / (slider.max - slider.min) * 100 + '%');
  };
  node.read(); return node;
}
function choice([label, list], get, set, quiet) {
  const tiles = list[0].length > 2, buttons = list.map(([value, text, symbolName]) => tiles ? tile(symbolName, text, () => set(value), { title: text }) : el('button', { type: 'button', textContent: text, onclick: () => set(value) }));
  const node = el('div', { className: 'art-choice', 'data-control': '' }, quiet ? null : el('span', { textContent: label }), el('div', { className: tiles ? 'art-tiles' : 'art-pills', role: 'group', 'aria-label': label }, ...buttons));
  node.read = () => list.forEach(([value], i) => buttons[i].setAttribute('aria-pressed', String(value === get())));
  node.read(); return node;
}
function toggle(label, about, on, run) {
  return el('button', { type: 'button', className: 'art-toggle', role: 'switch', 'aria-checked': String(on), onclick: run }, el('span', {}, el('b', { textContent: label }), el('small', { textContent: about })), el('i'));
}
function control(name, key, quiet) {
  const spec = specs[name][key], get = () => options[name][key];
  return (Array.isArray(spec[1]) ? choice : range)(spec, get, value => { if (get() === value) return; options[name][key] = value; tuned(name, key); }, quiet);
}
function tuned(name, key) {
  sync(); saveSettings();
  if (typing && name === 'text') drawText();
  if (key === 'symmetry') drawOverlay();
  if (key === 'kind') { drawBar(); if (open('options') && name !== 'shape') showOptions(); }
}
const open = mode => !panel.hidden && panel.dataset.mode === mode;
const paintWindow = el('dialog', { className: 'paint-window', 'aria-labelledby': 'paint-tool-title' });
const toolPositions = new Map();
const windowsPaint = () => document.documentElement.dataset.theme === 'windows7';
function placeToolWindow(point = toolPositions.get(panel.dataset.mode)) {
  if (!paintWindow.open || !studio.clientWidth) return;
  const maxX = studio.clientWidth - paintWindow.offsetWidth;
  const maxY = studio.clientHeight - paintWindow.offsetHeight;
  const x = clamp(point?.x ?? maxX - 18, 0, maxX);
  const y = clamp(point?.y ?? Math.min(136, maxY / 2 + 45), 0, maxY);
  paintWindow.style.left = x + 'px';
  paintWindow.style.top = y + 'px';
}
function dragTitle(title, target, container) {
  title.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('button')) return;
    event.preventDefault();
    const rect = target.getBoundingClientRect();
    const offsetX = event.clientX - rect.left;
    const offsetY = event.clientY - rect.top;
    title.setPointerCapture(event.pointerId);
    title.onpointermove = move => {
      if (move.pointerId !== event.pointerId) return;
      const x = move.clientX - offsetX, y = move.clientY - offsetY;
      if (container) {
        const bounds = container.getBoundingClientRect();
        placeToolWindow({x:x - bounds.left, y:y - bounds.top});
        toolPositions.set(panel.dataset.mode, {x:target.offsetLeft, y:target.offsetTop});
      } else {
        target.style.margin = '0';
        target.style.inset = clamp(y,0,innerHeight-rect.height)+'px auto auto '+clamp(x,0,innerWidth-rect.width)+'px';
      }
    };
    title.onlostpointercapture = () => { title.onpointermove = null; };
  };
}
function showToolWindow(header) {
  if (!paintWindow.open) panel.before(paintWindow);
  header.firstChild.id = 'paint-tool-title';
  paintWindow.replaceChildren(header, panel);
  dragTitle(header, paintWindow, studio);
  if (!paintWindow.open) paintWindow.show();
  placeToolWindow();
}
function hideToolWindow() {
  if (!paintWindow.open) return;
  paintWindow.close();
  paintWindow.replaceWith(panel);
}
const toolResize = new ResizeObserver(() => placeToolWindow());
toolResize.observe(studio);
toolResize.observe(paintWindow);
function closePanel() {
  if (panel.hidden) return;
  if (effect) drop();
  if (open('color')) drawQuickColors();
  hideToolWindow();
  panel.hidden = true; editing = false;
  for (const b of dock.querySelectorAll('button')) b.removeAttribute('aria-expanded');
  if (!windowsPaint() && fitted && wideQuery.matches && project) fit();
}
function showPanel(mode, title, tools, ...content) {
  const was = panel.hidden, changedMode = was || panel.dataset.mode !== mode || panel.dataset.title !== title, top = changedMode ? 0 : panel.scrollTop;
  if (effect && mode !== 'effects') drop();
  panel.dataset.mode = mode; panel.dataset.title = title;
  const header = el('header', {}, el('h2', { textContent: title }), ...tools, iconButton('close', 'Close', closePanel));
  panel.replaceChildren(el('div', { className: 'art-sheet' + (changedMode ? ' art-enter' : '') }, header, ...content.flat().filter(Boolean)));
  if (windowsPaint()) showToolWindow(header);
  panel.hidden = false; panel.scrollTop = top;
  if (paintWindow.open) placeToolWindow();
  for (const b of dock.querySelectorAll('button')) if (b.dataset.act === mode) b.setAttribute('aria-expanded', 'true'); else b.removeAttribute('aria-expanded');
  if (!windowsPaint() && was && fitted && wideQuery.matches) fit();
}
function drawFavorites() {
  $('.art-favorites').replaceChildren(...favorites.map(key => iconButton(tools[key][0], tools[key][1], () => {
    if (stroke) return;
    closePanel();
    select(key);
  }, { 'aria-pressed': String(tool === key) })));
}
function showTools(edit = false) {
  const order = [...favorites, ...Object.keys(tools).filter(key => !favorites.includes(key))];
  const items = order.map(key => {
    const [name, label] = tools[key];
    return tile(name, label, () => {
      if (edit) {
        favorites = favorites.includes(key) ? favorites.filter(id => id !== key) : [...favorites, key];
        saveSettings(); drawFavorites(); showTools(true);
      } else {
        closePanel();
        select(key);
      }
    }, { 'aria-pressed': String(edit ? favorites.includes(key) : key === tool), className: favorites.includes(key) ? 'art-starred' : '' });
  });
  showPanel('tools', edit ? 'Favorite tools' : 'Tools', [iconButton(edit ? 'check' : 'star', edit ? 'Done' : 'Choose favorites', () => showTools(!edit))],
    el('div', { className: 'art-tiles' }, ...items), edit ? note('Tap tools to pin them to the front of the menu.') : null);
}
function showOptions() {
  const [, label, about] = tools[tool], o = options[tool], all = [iconButton('grid_view', 'All tools', () => showTools())];
  const body = {
    brush: brushOptions,
    eraser: () => [control('eraser', 'size'), control('eraser', 'opacity'), control('eraser', 'tip'), control('eraser', 'smooth')],
    fill: () => [control('fill', 'kind'), ...(o.kind === 'color' ? [control('fill', 'tolerance'), control('fill', 'grow'), control('fill', 'sample')] : [note('Blends from your main color into your second color')]), control('fill', 'opacity')],
    shape: () => [control('shape', 'kind'), control('shape', 'style'), control('shape', 'size'), control('shape', 'opacity')],
    text: textOptions,
    select: () => [control('select', 'kind'), control('select', 'mode'), ...(o.kind === 'wand' ? [control('select', 'tolerance'), control('select', 'sample')] : []), el('div', { className: 'art-tiles' }, ...selectionTiles())],
    move: () => [moveControls(), el('div', { className: 'art-tiles' }, tile('flip', 'Flip', () => adjust(f => f.sx *= -1)), tile('swap_vert', 'Flip up', () => adjust(f => f.sy *= -1)), tile('rotate_90_degrees_cw', 'Turn', () => adjust(f => f.angle += Math.PI / 2)), tile('fit_screen', 'Fill canvas', () => adjust(f => { f.sx = f.sy = Math.min(view.width / f.box.w, view.height / f.box.h); f.cx = view.width / 2; f.cy = view.height / 2; })))],
    pick: () => [control('pick', 'sample')],
    pan: () => [el('div', { className: 'art-tiles' }, tile('fit_screen', 'Fit', fit), tile('crop_free', 'Full size', () => { const b = board.getBoundingClientRect(); zoomAt(1, b.left + b.width / 2, b.top + b.height / 2); }))],
  }[tool]();
  showPanel('options', label, all, tool === 'brush' || tool === 'text' && typing ? null : note(about), body);
}
function drawBar() {
  paintRibbon?.refresh();
  if (!project) return;
  const parts = [];
  if (effect) return void (bar.hidden = true);
  if (tool === 'move') { parts.push(note(float ? 'Drag to move, corners resize, the top dot turns' : 'This layer is empty')); if (float?.dirty) parts.push(textButton('Cancel', undo), textButton('Done', () => { settle(); lift(); drawBar(); }, true)); }
  else if (tool === 'select') {
    parts.push(control('select', 'kind', true));
    if (selection) parts.push(chip('content_copy', 'Copy to layer', copySelection), chip('delete', 'Clear inside', clearSelection));
  } else if (tool === 'text') { if (typing) parts.push(control('text', 'size'), textButton('Cancel', undo), textButton('Done', finishText, true)); else parts.push(note('Tap where the text goes')); }
  else if (tool === 'fill') parts.push(...options.fill.kind === 'color' ? [control('fill', 'tolerance'), control('fill', 'opacity')] : [note('Drag to place the gradient'), control('fill', 'opacity')]);
  else if (specs[tool].size) parts.push(control(tool, 'size'), control(tool, 'opacity'));
  else parts.push(note(tools[tool][2]));
  if (selection && !typing && !float?.dirty) parts.push(chip('deselect', 'Deselect', () => setSelection(null)));
  bar.hidden = !parts.length; if (parts.length) bar.replaceChildren(...parts);
}
function select(name) {
  if (stroke) return;
  const keepOpen = open('options') && wideQuery.matches;
  if (effect) closePanel();
  if (tool !== name || typing) settle(); else if (name !== 'move') drop();
  tool = name; board.dataset.tool = name;
  const slotButton = action('tools');
  slotButton.querySelector('use').setAttribute('href', 'assets/symbols.svg#' + tools[name][0]);
  slotButton.querySelector('span').textContent = tools[name][1];
  slotButton.setAttribute('aria-label', tools[name][1] + ', choose tool');
  drawFavorites();
  if (name === 'move' && !float) lift();
  drawInks(); drawOverlay(); drawBar();
  if (keepOpen) showOptions();
}
const allBrushes = () => [...builtIn, ...customBrushes];
const baseBrush = () => allBrushes().find(b => b.id === brushId) || builtIn[0];
const tuneBrush = brush => Object.hasOwn(tweaks, brush.id) ? { ...brush, ...tweaks[brush.id] } : brush;
function activeBrush() {
  if (tool !== 'eraser' || options.eraser.tip === 'brush') {
    const brush = tuneBrush(baseBrush());
    if (document.documentElement.dataset.theme === 'windows7' && brush.name === 'Calligraphy' && paintRibbon?.reverseNib) return {...brush,angle:45};
    return brush;
  }
  return builtIn.find(b => b.id === (options.eraser.tip === 'soft' ? 'soft-round' : 'pen'));
}
const themeInk = () => { const text = getComputedStyle(document.documentElement).getPropertyValue('--text').trim(); return /^#[a-f0-9]{6}$/i.test(text) ? text.toLowerCase() : '#808080'; };
function brushOptions() {
  const brush = baseBrush(), groups = [...new Set(builtIn.map(b => b.group)), 'My brushes'], ink = themeInk();
  const tabs = el('div', { className: 'art-tabs', role: 'group', 'aria-label': 'Brush groups' }, ...groups.map(name => el('button', { type: 'button', textContent: name, 'aria-pressed': String(name === group), onclick: () => { group = name; showOptions(); } })));
  const rows = allBrushes().filter(b => b.group === group).map(b => {
    const image = canvas(300, 72); preview(image, tuneBrush(b), ink);
    const pick = el('button', { type: 'button', 'aria-pressed': String(b.id === brush.id), onclick: () => { brushId = b.id; saveSettings(); if (wideQuery.matches) showOptions(); else closePanel(); } }, el('span', { textContent: b.name, title: b.name }), image);
    return b.custom ? el('div', {}, pick, iconButton('delete', 'Delete brush', () => { customBrushes = customBrushes.filter(c => c !== b); forget(b.id); showOptions(); })) : pick;
  });
  const fine = brush.kind === 'stamp' && el('details', { open: brushOptions.fine, ontoggle: event => { brushOptions.fine = event.target.open; } }, el('summary', { title: brush.name }, el('span', { textContent: 'Adjust ' + brush.name })),
    ...Object.entries(tweakSpecs).map(([key, spec]) => range(spec, () => Math.round(tuneBrush(brush)[key] * 100), value => { tweaks[brush.id] = { ...tweaks[brush.id], [key]: value / 100 }; sync(); saveSettings(); }, showOptions)),
    textButton('Reset brush', () => { delete tweaks[brush.id]; saveSettings(); showOptions(); }));
  return [tabs, el('div', { className: 'art-brushes' }, ...rows, group === 'My brushes' && !rows.length && note('Make a brush from a picture or your drawing')),
    group === 'My brushes' && el('div', { className: 'art-tiles art-brush-import' }, tile('image', 'From picture', () => choose('image/*', async f => addBrush(await createImageBitmap(f).catch(() => { throw Error('Choose a PNG, JPG or WebP picture'); }), baseName(f.name)))), tile('select', selection ? 'From selection' : 'From layer', () => attempt(brushFromLayer))),
    fine, control('brush', 'smooth'), control('brush', 'symmetry')];
}
async function addBrush(source, name) {
  const image = tipFromImage(source), id = crypto.randomUUID();
  if (!bounds(image)) throw Error('That picture is too light to make a brush from');
  customBrushes.push(customBrush(id, name, image)); brushId = id; group = 'My brushes'; saveSettings();
  await keep({ id, kind: 'brush', name, image: await encode(image) });
  if (tool !== 'brush') select('brush');
  showOptions();
}
function brushFromLayer() {
  const source = selection ? cutOut(current().image) : current().image, box = bounds(source);
  if (!box) throw Error('Draw something first');
  const image = canvas(box.w, box.h); image.getContext('2d').drawImage(source, -box.x, -box.y);
  return addBrush(image, 'Brush ' + (customBrushes.length + 1));
}
const ink = () => colors[0] === 'clear' ? '#000000' : colors[0];
function paintSwatch(node, color) { node.classList.toggle('art-clear', color === 'clear'); node.style.background = color === 'clear' ? '' : color; }
const quick = $('.art-quick');
function drawQuickColors() {
  const list = palette()?.colors.slice(0, 12) || [];
  quick.replaceChildren(...list.map(color => {
    const dot = el('button', { type: 'button', className: 'art-color-dot', title: color, 'aria-label': 'Use ' + color, onclick: () => { if (!stroke) setColor(color); } });
    paintSwatch(dot, color);
    return dot;
  }), iconButton('swap_horiz', 'Swap colors (X)', () => { if (!stroke) swapColors(); }));
  drawInks();
}
function drawInks() {
  paintRibbon?.refresh();
  for (const dot of quick.querySelectorAll('.art-color-dot')) dot.setAttribute('aria-pressed', String(dot.title === colors[0]));
  const [back, front] = dock.querySelectorAll('.art-inks i'); paintSwatch(back, colors[1]); paintSwatch(front, colors[0]);
}
function setColor(value, which = 0) {
  colors[which] = value === 'clear' ? value : value.slice(0, 7); drawInks(); saveSettings();
  if (value.length === 9 && options[tool].opacity) { options[tool].opacity = Math.max(1, Math.round(parseInt(value.slice(7), 16) / 2.55)); sync(); }
  if (which === 0 && ['eraser', 'pick'].includes(tool)) select('brush');
  if (typing) drawText();
  if (effect) previewEffect();
}
function toHsv(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  return { h: 60 * (!d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4), s: max ? d / max : 0, v: max };
}
function toHex({ h, s, v }) {
  const part = n => { const k = (n + h / 60) % 6; return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, '0'); };
  return '#' + part(5) + part(3) + part(1);
}
const palette = () => palettes.find(p => p.id === paletteId) || palettes[0];
function showColors() {
  if (!palette()) return notice('Loading palettes');
  if (document.documentElement.dataset.theme === 'windows7') return paintRibbon.editColors();
  const inks = [0, 1].map(i => { const swatch = el('i'); paintSwatch(swatch, colors[i]); return el('button', { type: 'button', 'aria-pressed': String(slot === i), onclick: () => { slot = i; showColors(); } }, swatch, el('span', { textContent: i ? 'Second' : 'Main' })); });
  const wheel = el('div', { className: 'art-wheel' }, el('div', { className: 'art-hue' }), el('div', { className: 'art-shade' }), el('b'), el('b')), [, shade, hueDot, shadeDot] = wheel.children;
  const hex = el('input', { className: 'art-hex', maxLength: 7, spellcheck: false, placeholder: 'Color code', 'aria-label': 'Color code' }), clearButton = el('button', { type: 'button', className: 'art-clear-button', onclick: () => { setColor('clear', slot); update(); } }, el('i', { className: 'art-clear' }), 'Transparent');
  let hsv = toHsv(colors[slot] === 'clear' ? '#000000' : colors[slot]);
  const channels = [];
  const update = () => {
    channels.forEach(channel => channel.read());
    const color = colors[slot], a = hsv.h * Math.PI / 180;
    hueDot.style.cssText = `left:${50 + Math.sin(a) * 44.5}%;top:${50 - Math.cos(a) * 44.5}%;background:hsl(${hsv.h} 100% 50%)`;
    shadeDot.style.cssText = `left:${24 + hsv.s * 52}%;top:${24 + (1 - hsv.v) * 52}%;background:${toHex(hsv)}`;
    shade.style.setProperty('--hue', hsv.h); paintSwatch(inks[slot].firstChild, color);
    clearButton.setAttribute('aria-pressed', String(color === 'clear'));
    if (document.activeElement !== hex) hex.value = color === 'clear' ? '' : color;
  };
  const use = value => { setColor(value, slot); if (value !== 'clear') hsv = toHsv(colors[slot]); update(); };
  wheel.onpointerdown = event => {
    event.preventDefault(); hex.blur();
    const box = wheel.getBoundingClientRect(), at = e => ({ x: (e.clientX - box.left) / box.width - .5, y: (e.clientY - box.top) / box.height - .5 }), first = at(event), ring = Math.hypot(first.x, first.y) > .385;
    const move = e => {
      const { x, y } = at(e);
      if (ring) hsv.h = (Math.atan2(x, -y) * 180 / Math.PI + 360) % 360; else { hsv.s = clamp((x + .26) / .52, 0, 1); hsv.v = clamp(1 - (y + .26) / .52, 0, 1); }
      setColor(toHex(hsv), slot); update();
    };
    wheel.setPointerCapture(event.pointerId); wheel.onpointermove = move; wheel.onpointerup = wheel.onpointercancel = () => { wheel.onpointermove = null; }; move(event);
  };
  hex.oninput = () => { const value = '#' + hex.value.replace('#', '').toLowerCase(); if (value.length === 7 && validColor(value)) use(value); };
  drawQuickColors();
  const set = palette(), swatch = (color, i) => {
    const node = el('button', { type: 'button', 'aria-label': (editing ? 'Remove ' : '') + color, title: color, onclick: () => { if (!editing) return use(color); set.colors.splice(i, 1); keep(set); showColors(); } }, editing && symbol('close'));
    paintSwatch(node, color); return node;
  };
  const picker = el('select', { 'aria-label': 'Palette', onchange: () => { paletteId = picker.value; saveSettings(); showColors(); } }, ...palettes.map(p => el('option', { value: p.id, textContent: p.name, selected: p === set })));
  const tabs = choice(['Color model', ['Wheel', 'RGB', 'HSB', 'Palette'].map(mode => [mode, mode])], () => colorTab, mode => { colorTab = mode; showColors(); }, true);
  if (colorTab === 'RGB') {
    const rgb = () => colors[slot] === 'clear' ? [0, 0, 0] : [1, 3, 5].map(i => parseInt(colors[slot].slice(i, i + 2), 16) || 0);
    ['Red', 'Green', 'Blue'].forEach((label, i) => channels.push(range([label, 0, 255], () => rgb()[i], value => {
      const values = rgb();
      values[i] = value;
      use('#' + values.map(v => v.toString(16).padStart(2, '0')).join(''));
    })));
  } else if (colorTab === 'HSB') {
    for (const [key, label] of [['h', 'Hue'], ['s', 'Saturation'], ['v', 'Brightness']]) {
      const factor = key === 'h' ? 1 : 100;
      channels.push(range([label, 0, key === 'h' ? 360 : 100, 0, key === 'h' ? '°' : '%'], () => Math.round(hsv[key] * factor), value => {
        hsv[key] = value / factor;
        setColor(toHex(hsv), slot);
        update();
      }));
    }
  }
  showPanel('color', 'Color', [iconButton('swap_horiz', 'Swap colors', () => { swapColors(); showColors(); })],
    el('div', { className: 'art-pair' }, ...inks), tabs, colorTab === 'Wheel' ? wheel : channels, el('div', { className: 'art-code' }, hex, clearButton),
    ...(colorTab === 'Palette' ? [
    el('div', { className: 'art-palette' }, picker, iconButton(editing ? 'check' : 'edit', editing ? 'Done' : 'Remove colors', () => { editing = !editing; showColors(); }), iconButton('more_vert', 'Palette options', paletteMenu)),
    el('div', { className: 'art-swatches' }, ...set.colors.map(swatch), el('button', { type: 'button', className: 'art-add', title: 'Add this color', 'aria-label': 'Add this color', onclick: () => { if (!set.colors.includes(colors[slot])) { set.colors.push(colors[slot]); keep(set); showColors(); } } }, symbol('add')))] : []));
  update();
}
function swapColors() { colors.reverse(); drawInks(); saveSettings(); if (typing) drawText(); }
async function addPalette(name, list) {
  const record = { id: crypto.randomUUID(), kind: 'palette', name: name.slice(0, 40), colors: list };
  palettes.push(record); paletteId = record.id; saveSettings(); await keep(record); if (project) showColors();
}
function paletteMenu() {
  const set = palette();
  menu(set.name, [
    ['add', 'New palette', '', () => ask('New palette', '', name => addPalette(name, colors.filter((c, i) => colors.indexOf(c) === i)), 'Create')],
    ['image', 'From a picture', 'Finds its colors', () => choose('image/*', async f => addPalette(baseName(f.name), await readPalette(f)))],
    ['brush', 'From this artwork', 'Finds its colors', async () => addPalette(project.name, await readPalette(new File([await encode(view)], 'art.png', { type: 'image/png' })))],
    ['folder_open', 'Import', 'GPL, ASE, ACO, HEX, TXT', () => choose('', async f => addPalette(baseName(f.name), await readPalette(f)))],
    ['download', 'Export', 'GPL', () => download(writePalette(set.name, set.colors), set.name + '.gpl')],
    ['edit', 'Rename', '', () => ask('Rename palette', set.name, async name => { set.name = name.slice(0, 40); await keep(set); showColors(); })],
    ...(palettes.length > 1 ? [['delete', 'Delete', '', () => form('Delete this palette?', [], 'Delete', async () => { palettes = palettes.filter(p => p !== set); paletteId = palettes[0].id; await forget(set.id); showColors(); })]] : []),
  ]);
}
const fontOf = id => [...fonts, ...customFonts].find(f => f.id === id) || fonts[0];
function textOptions() {
  const rows = [...fonts, ...customFonts].map(f => {
    const pick = el('button', { type: 'button', textContent: f.name, 'aria-pressed': String(f.id === fontOf(options.text.font).id), onclick: () => { options.text.font = f.id; tuned('text', 'font'); for (const b of panel.querySelectorAll('.art-fonts button[aria-pressed]')) b.setAttribute('aria-pressed', String(b === pick)); } });
    pick.style.fontFamily = f.family;
    return f.custom ? el('div', {}, pick, iconButton('delete', 'Delete font', () => { customFonts = customFonts.filter(c => c !== f); document.fonts.delete(f.face); forget(f.id); if (typing) drawText(); showOptions(); })) : pick;
  });
  const field = typing && el('textarea', { value: typing.text, rows: 2, maxLength: 2000, placeholder: 'Type your text', 'aria-label': 'Text', oninput: () => { typing.text = field.value; drawText(); } });
  return [field, el('div', { className: 'art-label' }, el('span', { textContent: 'Font' }), el('button', { type: 'button', className: 'art-text', title: 'TTF, OTF, WOFF or a zip of them', onclick: () => choose('', addFonts, true) }, symbol('font_download'), 'Add fonts')), el('div', { className: 'art-fonts' }, ...rows),
    ...['size', 'weight', 'slant', 'align', 'outline', 'spacing'].map(key => control('text', key)), control('text', 'line'), control('text', 'opacity')];
}
let fontCount = 0;
async function loadFont({ id, name, data }) {
  const family = 'ubichi-art-' + ++fontCount, face = new FontFace(family, data);
  await face.load(); document.fonts.add(face);
  customFonts.push({ id, name, family: `"${family}"`, face, custom: true });
}
async function addFonts(files) {
  const found = [], isFont = name => /\.(ttf|otf|woff2?)$/i.test(name);
  for (const f of files) {
    if (f.size > 100 * 1024 * 1024) throw Error('Choose files under 100 MB');
    const data = await f.arrayBuffer();
    if (/\.zip$/i.test(f.name)) found.push(...(await unzip(data, isFont)).map(({ name, data }) => ({ name, data: data.buffer }))); else if (isFont(f.name)) found.push({ name: f.name, data });
  }
  if (!found.length) throw Error('No fonts found, use TTF, OTF, WOFF or a zip of them');
  let added = 0;
  for (const { name, data } of found) {
    const record = { id: crypto.randomUUID(), kind: 'font', name: baseName(name).replace(/[-_]+/g, ' '), data };
    try { await loadFont(record); } catch { continue; }
    added++; options.text.font = record.id; await keep(record);
  }
  if (!added) throw Error('Those fonts could not be read');
  notice(added === 1 ? 'Font added' : added + ' fonts added' + (added < found.length ? ', ' + (found.length - added) + ' could not be read' : ''));
  tuned('text', 'font'); if (project && tool === 'text') showOptions();
}
function drawText() {
  const o = options.text, wet = canvas(view.width, view.height), ctx = wet.getContext('2d'), lines = typing.text.split('\n'), height = o.size * o.line / 100;
  ctx.font = `${o.slant} ${o.weight} ${o.size}px ${fontOf(o.font).family}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = o.spacing + 'px';
  const widths = lines.map(line => ctx.measureText(line).width), width = Math.max(o.size * .3, ...widths);
  const left = typing.x - width * { left: 0, center: .5, right: 1 }[o.align];
  ctx.lineJoin = 'round'; ctx.lineWidth = o.outline * 2; ctx.fillStyle = ink(); ctx.strokeStyle = colors[1] === 'clear' ? '#000000' : colors[1];
  lines.forEach((line, i) => {
    const x = left + (width - widths[i]) * { left: 0, center: .5, right: 1 }[o.align], y = typing.y + height * (i + .5);
    if (o.outline) ctx.strokeText(line, x, y);
    ctx.fillText(line, x, y);
  });
  typing.box = { x: left, y: typing.y, w: width, h: height * lines.length };
  stamp(wet, { alpha: o.opacity / 100, erase: colors[0] === 'clear' }); invalidate(); drawOverlay();
}
function finishText() { settle(); closePanel(); drawBar(); }
function cutOut(source) { const ctx = fresh(masked); ctx.drawImage(source, 0, 0); ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(selection.mask, 0, 0); return masked; }
function setSelection(value) { settle(); selection = value; if (tool === 'move') lift(); drawOverlay(); drawBar(); if (open('options') && ['select', 'brush'].includes(tool)) showOptions(); }
const selectionTiles = () => [
  tile('select_all', 'All', () => setSelection(invert(null, view.width, view.height))),
  ...(selection ? [tile('invert_colors', 'Invert', () => setSelection(invert(selection, view.width, view.height))), tile('content_copy', 'Copy to layer', copySelection), tile('delete', 'Clear inside', clearSelection), tile('deselect', 'Deselect', () => setSelection(null))] : []),
];
function clearSelection() {
  if (!selection) return;
  settle(); live = copy(current().image); const ctx = live.getContext('2d'); ctx.globalCompositeOperation = 'destination-out'; ctx.drawImage(selection.mask, 0, 0); commit();
}
function copySelection() {
  if (!selection) return;
  settle(); addLayer({ ...current(), name: (current().name + ' copy').slice(0, 65), clip: false, image: copy(cutOut(current().image)) });
}
const number = value => Math.round(value * 10) / 10;
function outline(kind, a, b, list, even) {
  if (kind === 'lasso') return 'M' + list.map(p => number(p.x) + ' ' + number(p.y)).join('L') + 'Z';
  let w = b.x - a.x, h = b.y - a.y;
  if (even) { const side = Math.max(Math.abs(w), Math.abs(h)); w = side * (Math.sign(w) || 1); h = side * (Math.sign(h) || 1); }
  if (kind === 'ellipse') { const rx = number(Math.abs(w / 2)), ry = number(Math.abs(h / 2)), y = number(a.y + h / 2); return `M${number(a.x)} ${y}a${rx} ${ry} 0 1 0 ${number(w)} 0a${rx} ${ry} 0 1 0 ${number(-w)} 0Z`; }
  return `M${Math.round(a.x)} ${Math.round(a.y)}H${Math.round(a.x + w)}V${Math.round(a.y + h)}H${Math.round(a.x)}Z`;
}
function lift() {
  const image = current().image, piece = selection ? copy(cutOut(image)) : image, box = current().visible && bounds(piece);
  float = null; live = null;
  if (box) {
    let base = null;
    if (selection) { base = copy(image); const ctx = base.getContext('2d'); ctx.globalCompositeOperation = 'destination-out'; ctx.drawImage(selection.mask, 0, 0); }
    float = { piece, base, box, cx: box.x + box.w / 2, cy: box.y + box.h / 2, sx: 1, sy: 1, angle: 0, dirty: false };
  }
  drawOverlay();
}
function transformed(source, f) {
  const out = canvas(view.width, view.height), ctx = out.getContext('2d'); ctx.imageSmoothingQuality = 'high';
  ctx.translate(f.cx, f.cy); ctx.rotate(f.angle); ctx.scale(f.sx, f.sy); ctx.translate(-f.box.x - f.box.w / 2, -f.box.y - f.box.h / 2); ctx.drawImage(source, 0, 0);
  return out;
}
function adjust(change) {
  if (!float) return notice('This layer is empty');
  const first = !float.dirty;
  change(float); float.dirty = true;
  live = transformed(float.piece, float);
  if (float.base) { const ctx = live.getContext('2d'); ctx.globalCompositeOperation = 'destination-over'; ctx.drawImage(float.base, 0, 0); }
  invalidate(); drawOverlay(); sync(); if (first) drawBar();
}
const degrees = angle => Math.round(((angle * 180 / Math.PI + 180) % 360 + 360) % 360 - 180);
const moveControls = () => el('div', { className: 'art-stack-gap' },
  range(['Size', 1, 500, 100, '%'], () => float ? Math.round(Math.abs(float.sx) * 100) : 100, value => adjust(f => { const k = value / 100 / Math.abs(f.sx); f.sx *= k; f.sy *= k; })),
  range(['Angle', -180, 180, 0, '°'], () => float ? degrees(float.angle) : 0, value => adjust(f => { f.angle = value * Math.PI / 180; })));
const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]], edges = [[0, -1], [1, 0], [0, 1], [-1, 0]];
function place([u, v], lift = 0) {
  const x = u * float.box.w / 2 * Math.abs(float.sx), y = v * float.box.h / 2 * Math.abs(float.sy) - lift, c = Math.cos(float.angle), s = Math.sin(float.angle);
  return { x: float.cx + x * c - y * s, y: float.cy + x * s + y * c };
}
function grab(p, touch) {
  const reach = (touch ? 26 : 14) / scale, near = q => Math.hypot(p.x - q.x, p.y - q.y) < reach, from = { ...float };
  if (near(place([0, -1], 30 / scale))) return (q, even) => adjust(f => { const turn = Math.atan2(q.y - from.cy, q.x - from.cx) + Math.PI / 2; f.angle = even ? Math.round(turn / (Math.PI / 12)) * Math.PI / 12 : Math.abs(turn - Math.round(turn / (Math.PI / 2)) * Math.PI / 2) < .03 ? Math.round(turn / (Math.PI / 2)) * Math.PI / 2 : turn; });
  for (const handle of [...corners, ...edges]) if (near(place(handle))) {
    const anchor = place([-handle[0], -handle[1]]), c = Math.cos(-from.angle), s = Math.sin(-from.angle), w = from.box.w * Math.abs(from.sx), h = from.box.h * Math.abs(from.sy);
    return (q, free) => adjust(f => {
      const dx = q.x - anchor.x, dy = q.y - anchor.y;
      let kx = handle[0] ? Math.max(.01, (dx * c - dy * s) * handle[0] / w) : 1, ky = handle[1] ? Math.max(.01, (dx * s + dy * c) * handle[1] / h) : 1;
      if (handle[0] && handle[1] && !free) kx = ky = Math.max(kx, ky);
      f.sx = from.sx * kx; f.sy = from.sy * ky;
      const hx = handle[0] * w * kx / 2, hy = handle[1] * h * ky / 2;
      f.cx = anchor.x + hx * Math.cos(f.angle) - hy * Math.sin(f.angle); f.cy = anchor.y + hx * Math.sin(f.angle) + hy * Math.cos(f.angle);
    });
  }
  return q => adjust(f => { f.cx = from.cx + Math.round(q.x - p.x); f.cy = from.cy + Math.round(q.y - p.y); });
}
function drawOverlay() {
  if (!project) return;
  const [guide, under, over] = overlay.querySelectorAll('path'), handles = overlay.querySelector('g'), { w, h } = project;
  const path = stroke?.path || selection?.path || ''; for (const p of [under, over]) if (p.getAttribute('d') !== path) p.setAttribute('d', path);
  const mirror = tool === 'brush' ? options.brush.symmetry : 'off';
  guide.setAttribute('d', (mirror === 'x' || mirror === 'four' ? `M${w / 2} 0V${h}` : '') + (mirror === 'y' || mirror === 'four' ? `M0 ${h / 2}H${w}` : '') + (mirror === 'radial' ? [0, 1, 2].map(i => { const r = Math.hypot(w, h), x = Math.cos(i * Math.PI / 3) * r, y = Math.sin(i * Math.PI / 3) * r; return `M${w / 2 - x} ${h / 2 - y}L${w / 2 + x} ${h / 2 + y}`; }).join('') : ''));
  const shape = (tag, props) => { const node = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const key in props) node.setAttribute(key, props[key]); return node; };
  if (typing?.box) { const { x, y, w, h } = typing.box, pad = 8 / scale; handles.replaceChildren(shape('rect', { x: x - pad, y: y - pad, width: w + pad * 2, height: h + pad * 2 })); }
  else if (float) {
    const top = place([0, -1]), knob = place([0, -1], 30 / scale), dot = (p, r) => shape('circle', { cx: p.x, cy: p.y, r: r / scale });
    handles.replaceChildren(shape('path', { d: 'M' + corners.map(c => { const p = place(c); return p.x + ' ' + p.y; }).join('L') + `ZM${top.x} ${top.y}L${knob.x} ${knob.y}` }), ...corners.map(c => dot(place(c), 7)), ...edges.map(c => dot(place(c), 4.5)), dot(knob, 7));
  } else handles.replaceChildren();
}
function addLayer(item) {
  if (!valid(project.w, project.h, project.layers.length + 1)) return notice('That is the most layers this canvas size can have');
  remember(); float = live = null; project.layers.splice(++active, 0, item); changed(); drawBar(); if (!wideQuery.matches || open('layers')) showLayers();
}
function change(run) { settle(); remember(); run(); float = live = null; changed(); drawBar(); showLayers(); }
function showLayers() {
  const item = current(), all = project.layers, stack = el('div', { className: 'art-stack' });
  for (let i = all.length - 1; i >= 0; i--) {
    const l = all[i], thumb = canvas(72, 72), k = Math.min(72 / project.w, 72 / project.h), w = project.w * k, h = project.h * k;
    thumb.className = 'art-clear'; thumb.getContext('2d').drawImage(pixels(l), (72 - w) / 2, (72 - h) / 2, w, h);
    stack.append(el('div', { className: 'art-layer' + (l.visible ? '' : ' art-off') + (l.clip && i ? ' art-clipped' : ''), 'aria-current': String(i === active) },
      el('button', { type: 'button', onclick: () => { if (i === active) return layerName(); settle(); active = i; if (tool === 'move') lift(); drawBar(); showLayers(); } }, thumb, el('span', { textContent: l.name })),
      l.lock && symbol('lock'), iconButton(l.visible ? 'visibility' : 'visibility_off', l.visible ? 'Hide' : 'Show', () => change(() => { project.layers[i].visible = !l.visible; }))));
  }
  const blend = el('select', { 'aria-label': 'Blend mode', onchange: () => change(() => { current().mode = blend.value; }) }, ...modes.map(([value, label]) => el('option', { value, textContent: label, selected: value === item.mode })));
  let sliding = false;
  const back = el('i', { className: project.transparent ? 'art-clear' : '' });
  showPanel('layers', 'Layers', [iconButton('add_photo_alternate', 'Add picture', () => choose('image/*', importLayer)), iconButton('add', 'Add layer', () => { settle(); addLayer(layer('Layer ' + (all.length + 1))); })], stack,
    el('button', { type: 'button', className: 'art-back', onclick: () => change(() => { project.transparent = !project.transparent; }) }, back, el('span', { textContent: 'Background' }), el('small', { textContent: project.transparent ? 'Transparent' : 'White' })),
    el('div', { className: 'art-label' }, el('span', { textContent: 'Blend' }), blend),
    range(['Opacity', 0, 100, 100, '%'], () => Math.round(current().alpha * 100), value => { if (!sliding) { settle(); remember(); sliding = true; } current().alpha = value / 100; sync(); render(); }, () => { sliding = false; changed(); }),
    active > 0 && toggle('Clip to layer below', 'Only shows where that layer has paint', item.clip, () => change(() => { current().clip = !current().clip; })),
    toggle('Lock transparency', 'Keeps paint inside what is already drawn', item.lock, () => change(() => { current().lock = !current().lock; })),
    el('div', { className: 'art-tiles' },
      tile('arrow_upward', 'Up', () => shift(1), { disabled: active === all.length - 1 }), tile('arrow_downward', 'Down', () => shift(-1), { disabled: !active }),
      tile('content_copy', 'Duplicate', () => { settle(); addLayer({ ...current(), name: (current().name + ' copy').slice(0, 65) }); }), tile('merge', 'Merge down', mergeDown, { disabled: !active }),
      tile('edit', 'Rename', layerName), tile('flip', 'Flip', flipLayer), tile('ink_eraser', 'Clear', () => change(() => { current().image = canvas(project.w, project.h); })),
      tile('delete', 'Delete', () => change(() => { project.layers.splice(active, 1); active = Math.max(0, active - 1); }), { disabled: all.length === 1 })));
}
const layerName = () => ask('Layer name', current().name, name => change(() => { current().name = name.slice(0, 65); }));
const shift = by => change(() => { const { layers } = project, to = active + by; [layers[to], layers[active]] = [layers[active], layers[to]]; active = to; });
const flipLayer = () => change(() => { const image = canvas(project.w, project.h), ctx = image.getContext('2d'); ctx.translate(project.w, 0); ctx.scale(-1, 1); ctx.drawImage(current().image, 0, 0); current().image = image; });
const mergeDown = () => change(() => {
  const { layers } = project, lower = layers[active - 1], image = canvas(project.w, project.h);
  flatten(image.getContext('2d'), [{ ...lower, mode: 'source-over', clip: false }, layers[active]]);
  layers.splice(active - 1, 2, { ...lower, image, visible: true, alpha: 1 }); active--;
});
function showEffects() {
  settle(); if (tool === 'move') lift(); drawBar();
  const paint = windowsPaint();
  const choices = effects.map(fx => {
    const button = tile(fx.icon, fx.name, () => openEffect(fx), { title: fx.note });
    if (paint) {
      const w = 60, h = 40, preview = canvas(w, h);
      const ctx = preview.getContext('2d');
      const scale = Math.min(w / project.w, h / project.h);
      ctx.drawImage(current().image, (w - project.w * scale) / 2, (h - project.h * scale) / 2, project.w * scale, project.h * scale);
      const frame = ctx.getImageData(0, 0, w, h);
      fx.run(frame.data, w, h, fx.sliders.map(s => s[3]), Math.max(.2, scale), ink());
      ctx.putImageData(frame, 0, 0);
      button.firstChild.replaceWith(preview);
    }
    return button;
  });
  showPanel('effects', 'Effects', [], note(selection ? 'Changes the selected part of this layer' : 'Changes the current layer'), el('div', { className: 'art-tiles' }, ...choices));
}
function openEffect(fx) {
  if (!bounds(current().image)) return notice('This layer is empty, pick one with something on it');
  drop(); effect = { fx, values: fx.sliders.map(s => s[3]) }; drawBar();
  showPanel('effects', fx.name, [iconButton('arrow_back', 'All effects', () => { drop(); showEffects(); })], fx.note && note(fx.note),
    ...fx.sliders.map((s, i) => range(s, () => effect?.values[i] ?? s[3], value => { effect.values[i] = value; sync(); previewEffect(); })),
    el('div', { className: 'art-row' }, textButton('Cancel', () => { drop(); showEffects(); }), textButton('Apply', () => { runEffect(1); effect = null; commit(); showEffects(); }, true)));
  previewEffect();
}
let effectFrame = 0;
function previewEffect() { if (!effectFrame) effectFrame = requestAnimationFrame(() => { effectFrame = 0; if (effect) { runEffect(Math.min(1, 900 / Math.max(project.w, project.h))); render(); } }); }
function runEffect(k) {
  const { fx, values } = effect, source = current().image, w = Math.max(1, Math.round(project.w * k)), h = Math.max(1, Math.round(project.h * k));
  const small = canvas(w, h), ctx = small.getContext('2d', { willReadFrequently: true }); ctx.drawImage(source, 0, 0, w, h);
  const frame = ctx.getImageData(0, 0, w, h); fx.run(frame.data, w, h, values, k, ink()); ctx.putImageData(frame, 0, 0);
  live = canvas(project.w, project.h); const out = live.getContext('2d');
  out.drawImage(small, 0, 0, project.w, project.h);
  if (selection) { const part = copy(cutOut(live)); out.clearRect(0, 0, project.w, project.h); out.drawImage(source, 0, 0); out.globalCompositeOperation = 'destination-out'; out.drawImage(selection.mask, 0, 0); out.globalCompositeOperation = 'lighter'; out.drawImage(part, 0, 0); }
}
function position() {
  paper.style.transform = `translate(-50%,-50%) translate(${offsetX}px,${offsetY}px) scale(${scale})`; paper.classList.toggle('art-pixels', scale >= 3);
  paper.style.setProperty('--px', 1 / scale + 'px');
  $('#art-zoom').textContent = Math.round(scale * 100) + '%'; drawOverlay();
  if (document.documentElement.dataset.theme === 'windows7') {
    paintRibbon?.drawRulers();
    $('#paint-size').textContent = view.width + ' × ' + view.height + ' px';
    $('#paint-percent').textContent = $('#art-zoom').textContent;
    $('#paint-zoom').value = Math.log2(scale);
  }
}
$('#paint-fit').onclick = () => fit();
$('#paint-zoom').oninput = event => {
  const rect = board.getBoundingClientRect();
  zoomAt(2 ** Number(event.target.value), rect.left + rect.width / 2, rect.top + rect.height / 2);
};
new ResizeObserver(() => {
  if (project && fitted && board.offsetWidth && document.documentElement.dataset.theme === 'windows7') fit(true);
  else paintRibbon?.drawRulers();
}).observe(board);
let glide;
function fit(instant) {
  const { width, height } = board.getBoundingClientRect(), inspecting = studio.classList.contains('art-inspect');
  const paint = document.documentElement.dataset.theme === 'windows7';
  const side = !inspecting && wideQuery.matches && (!paint || $('.art-favorites').childElementCount) ? 76 : 12;
  const right = !paint && wideQuery.matches && !panel.hidden ? 344 : !inspecting && wideQuery.matches && !paint ? 76 : 12;
  const top = paint ? (studio.classList.contains('paint-rulers') ? 30 : 12) : 68, bottom = paint || inspecting ? 12 : (height <= 560 ? 80 : 92) + bar.offsetHeight;
  scale = clamp(Math.min((width - side - right) / view.width, (height - top - bottom) / view.height), .01, 16); offsetX = (side - right) / 2; offsetY = (top - bottom) / 2; fitted = true;
  clearTimeout(glide);
  if (instant === true) paper.classList.remove('art-glide'); else { paper.classList.add('art-glide'); glide = setTimeout(() => paper.classList.remove('art-glide'), 350); }
  position();
}
function zoomAt(value, x, y) {
  const box = board.getBoundingClientRect(), nx = x - box.left - box.width / 2, ny = y - box.top - box.height / 2, ratio = clamp(value, .02, 32) / scale;
  offsetX = nx - (nx - offsetX) * ratio; offsetY = ny - (ny - offsetY) * ratio; scale *= ratio; fitted = false; paper.classList.remove('art-glide'); position();
}
board.onwheel = event => {
  event.preventDefault(); event.stopPropagation();
  if (event.shiftKey) { offsetX -= event.deltaY || event.deltaX; fitted = false; position(); } else zoomAt(scale * Math.exp(-event.deltaY * (event.ctrlKey ? .008 : .0015)), event.clientX, event.clientY);
};
const xy = event => { const r = view.getBoundingClientRect(), k = r.width / view.width; return { x: (event.clientX - r.left) / k, y: (event.clientY - r.top) / k, p: event.pointerType === 'pen' ? clamp(event.pressure * 1.5, .12, 1) : 1 }; };
function stamp(wet, { alpha = 1, blend = '', glow = 0, erase = false } = {}) {
  live ||= canvas(view.width, view.height);
  const ctx = live.getContext('2d'); ctx.save(); ctx.clearRect(0, 0, live.width, live.height); ctx.drawImage(current().image, 0, 0);
  const source = selection ? cutOut(wet) : wet;
  ctx.globalAlpha = alpha; ctx.globalCompositeOperation = erase ? current().lock ? 'destination-over' : 'destination-out' : current().lock ? 'source-atop' : blend || 'source-over';
  if (glow && !erase) { ctx.shadowColor = ink(); ctx.shadowBlur = glow; ctx.drawImage(source, 0, 0); }
  if (!erase || !current().lock) ctx.drawImage(source, 0, 0);
  ctx.restore();
}
function sides() {
  const w = view.width, h = view.height, plain = [1, 0, 0, 1, 0, 0], x = [-1, 0, 0, 1, w, 0], y = [1, 0, 0, -1, 0, h];
  const mode = tool === 'brush' ? options.brush.symmetry : 'off';
  if (mode === 'radial') return Array.from({ length: 6 }, (_, i) => { const c = Math.cos(i * Math.PI / 3), s = Math.sin(i * Math.PI / 3), cx = w / 2, cy = h / 2; return [c, s, -s, c, cx - cx * c + cy * s, cy - cx * s - cy * c]; });
  return { off: [plain], x: [plain, x], y: [plain, y], four: [plain, x, y, [-1, 0, 0, -1, w, h]] }[mode];
}
function paint(p) {
  const { wet, brush, last, traces } = stroke;
  stroke.sides.forEach((side, i) => { wet.save(); wet.setTransform(...side); draw(wet, brush, last, p, options[tool].size * p.p / 2, ink(), traces[i]); wet.restore(); });
  stroke.last = p;
}
function trail(p) { const k = 1 - options[tool].smooth / 100, { last } = stroke; paint({ x: last.x + (p.x - last.x) * k, y: last.y + (p.y - last.y) * k, p: last.p + (p.p - last.p) * k }); }
function drawShape(p, even) {
  const { wet: ctx, first: a } = stroke, o = options.shape; let w = p.x - a.x, h = p.y - a.y;
  ctx.clearRect(0, 0, view.width, view.height); ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = o.size; ctx.strokeStyle = ctx.fillStyle = ink();
  if (o.kind === 'line' || o.kind === 'arrow') {
    let turn = Math.atan2(h, w); const length = Math.hypot(w, h);
    if (even) { turn = Math.round(turn / (Math.PI / 12)) * Math.PI / 12; w = Math.cos(turn) * length; h = Math.sin(turn) * length; }
    const x = a.x + w, y = a.y + h, head = Math.min(length, o.size * 3 + 12);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(x, y);
    if (o.kind === 'arrow') { ctx.moveTo(x - Math.cos(turn - .55) * head, y - Math.sin(turn - .55) * head); ctx.lineTo(x, y); ctx.lineTo(x - Math.cos(turn + .55) * head, y - Math.sin(turn + .55) * head); }
    return ctx.stroke();
  }
  if (even) { const side = Math.max(Math.abs(w), Math.abs(h)); w = side * (Math.sign(w) || 1); h = side * (Math.sign(h) || 1); }
  shape(ctx, o.kind, a.x, a.y, w, h);
  if (o.style === 'both' && colors[1] !== 'clear') { ctx.fillStyle = colors[1]; ctx.fill(); } else if (o.style === 'fill') ctx.fill();
  if (o.style !== 'fill') ctx.stroke();
}
function drawGradient(p) {
  const { wet: ctx, first: a } = stroke, round = options.fill.kind === 'radial', [one, two] = colors;
  const blend = round ? ctx.createRadialGradient(a.x, a.y, 0, a.x, a.y, Math.max(1, Math.hypot(p.x - a.x, p.y - a.y))) : ctx.createLinearGradient(a.x, a.y, p.x, p.y);
  blend.addColorStop(0, one === 'clear' ? (two === 'clear' ? '#000000' : two) + '00' : one); blend.addColorStop(1, two === 'clear' ? (one === 'clear' ? '#000000' : one) + '00' : two);
  ctx.clearRect(0, 0, view.width, view.height); ctx.fillStyle = blend; ctx.fillRect(0, 0, view.width, view.height);
}
function fillAt(p) {
  const o = options.fill, x = Math.floor(p.x), y = Math.floor(p.y), wet = toMask(match(o.sample === 'all' ? view : current().image, x, y, o.tolerance, o.grow), view.width, view.height), ctx = wet.getContext('2d');
  ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = ink(); ctx.fillRect(0, 0, wet.width, wet.height);
  stamp(wet, { alpha: o.opacity / 100, erase: colors[0] === 'clear' }); commit();
}
function pickAt(p) {
  const all = tool !== 'pick' || options.pick.sample === 'all', source = all ? view : current().image, dot = canvas(1, 1).getContext('2d');
  dot.drawImage(source, -Math.floor(p.x), -Math.floor(p.y)); const [r, g, b, a] = dot.getImageData(0, 0, 1, 1).data;
  setColor(a < 8 ? 'clear' : '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')); if (open('color')) showColors();
}
const inside = p => p.x >= 0 && p.y >= 0 && p.x < view.width && p.y < view.height;
function begin(p, event) {
  if (tool === 'pan' || spaceDown || event.button === 1 || effect) { stroke = { type: 'pan', x: event.clientX - offsetX, y: event.clientY - offsetY }; return; }
  if (event.altKey && ['brush', 'fill', 'shape'].includes(tool) || tool === 'pick') { if (inside(p)) pickAt(p); return; }
  if (tool === 'select') {
    const o = options.select, mode = event.shiftKey ? 'add' : event.altKey ? 'cut' : o.mode;
    if (o.kind === 'wand') { if (inside(p)) setSelection(combine(selection, toMask(match(o.sample === 'all' ? view : current().image, Math.floor(p.x), Math.floor(p.y), o.tolerance), view.width, view.height), mode)); return; }
    stroke = { type: 'select', first: p, last: p, list: [p], mode }; return;
  }
  if (!current().visible) return notice('This layer is hidden');
  if (tool === 'move') { if (!float) return notice('This layer is empty, pick one with something on it'); stroke = { type: 'move', run: grab(p, event.pointerType !== 'mouse'), first: p }; return; }
  if (tool === 'text') {
    if (!typing) { if (!inside(p)) return; typing = { x: p.x, y: p.y - options.text.size * options.text.line / 200, text: '' }; drawText(); drawBar(); showOptions(); stroke = { type: 'focus' }; return; }
    stroke = { type: 'text', dx: typing.x - p.x, dy: typing.y - p.y }; return;
  }
  if (tool === 'fill' && options.fill.kind === 'color') { if (inside(p)) fillAt(p); return; }
  const brush = activeBrush(), painting = tool === 'brush' || tool === 'eraser', erase = tool === 'eraser' || colors[0] === 'clear' && tool !== 'fill';
  if (erase && current().lock) return notice('Transparency is locked on this layer');
  const look = { alpha: options[tool].opacity / 100 * (painting ? brush.opacity : 1), blend: painting ? brush.blend : '', glow: painting && brush.glow ? options[tool].size * 1.2 : 0, erase };
  stroke = { type: painting ? 'paint' : tool, first: p, last: p, look, brush, wet: canvas(view.width, view.height).getContext('2d') };
  if (painting) { stroke.sides = sides(); stroke.traces = stroke.sides.map(() => ({})); paint(p); invalidate(); }
}
function distance() { const [a, b] = points.values(); return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, d: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)) }; }
let tap = null;
board.oncontextmenu = event => event.preventDefault();
board.onmousedown = event => event.preventDefault();
board.onpointerdown = event => {
  if (event.button > 1 || stepping) return;
  if (!typing) document.activeElement?.blur?.();
  if (!windowsPaint() && !panel.hidden && !wideQuery.matches && !typing && !effect && !points.size) return closePanel();
  board.setPointerCapture(event.pointerId); points.set(event.pointerId, event); paper.classList.remove('art-glide');
  if (points.size > 1) {
    if (stroke?.wet) { live = null; render(); }
    stroke = null; pinch = distance(); tap = { time: performance.now(), count: points.size, start: tap && tap.count > 1 ? tap.start : pinch, moved: tap?.moved || false }; drawOverlay(); return;
  }
  tap = null; begin(xy(event), event);
};
board.onpointermove = event => {
  if (!points.has(event.pointerId)) return;
  points.set(event.pointerId, event);
  if (pinch && points.size > 1) {
    const next = distance();
    if (tap && Math.hypot(next.x - tap.start.x, next.y - tap.start.y) + Math.abs(next.d - tap.start.d) > 14) tap.moved = true;
    offsetX += next.x - pinch.x; offsetY += next.y - pinch.y; zoomAt(scale * next.d / pinch.d, next.x, next.y); pinch = next; return;
  }
  if (!stroke) return;
  const p = xy(event);
  if (stroke.type === 'pan') { offsetX = event.clientX - stroke.x; offsetY = event.clientY - stroke.y; fitted = false; position(); return; }
  if (stroke.type === 'move') return stroke.run(p, event.shiftKey);
  if (stroke.type === 'text') { typing.x = p.x + stroke.dx; typing.y = p.y + stroke.dy; return drawText(); }
  stroke.end = p;
  if (stroke.type === 'select') { const edge = { x: clamp(p.x, 0, view.width), y: clamp(p.y, 0, view.height) }; stroke.last = edge; stroke.list.push(edge); stroke.path = outline(options.select.kind, stroke.first, edge, stroke.list, event.shiftKey && !selection); return drawOverlay(); }
  if (stroke.type === 'shape') drawShape(p, event.shiftKey);
  else if (stroke.type === 'fill') drawGradient(p);
  else if (stroke.type === 'paint') { const samples = event.getCoalescedEvents?.(); for (const sample of samples?.length ? samples : [event]) trail(xy(sample)); }
  invalidate();
};
board.onpointercancel = board.onlostpointercapture = board.onpointerup = event => {
  if (!points.delete(event.pointerId)) return;
  if (points.size < 2) pinch = null;
  if (!points.size && tap) { const done = tap; tap = null; if (!done.moved && performance.now() - done.time < 350 && event.type === 'pointerup') done.count === 2 ? undo() : redo(); return; }
  const s = stroke; if (!s) return;
  if (s.type === 'paint' && s.end) paint(s.end);
  if (s.wet && (s.type === 'paint' || s.end)) { stamp(s.wet.canvas, s.look); stroke = null; commit(); }
  stroke = null;
  if (s.type === 'focus') panel.querySelector('textarea')?.focus();
  if (s.type === 'select') {
    const moved = s.path && Math.hypot(s.last.x - s.first.x, s.last.y - s.first.y) * scale > 3 || s.list.length > 12;
    if (!moved) { if (s.mode === 'new') setSelection(null); else drawOverlay(); return; }
    const mask = canvas(view.width, view.height); mask.getContext('2d').fill(new Path2D(s.path)); setSelection(combine(selection, mask, s.mode));
  }
};
const actions = {
  new: create, import: importMenu, back: leave, fit, undo, redo, export: exportMenu, canvas: canvasMenu,
  rename: () => ask('Rename', project.name, name => { project.name = name; action('rename').textContent = name; changed(); }),
  color: () => open('color') ? closePanel() : showColors(), layers: () => open('layers') ? closePanel() : showLayers(), effects: () => open('effects') ? closePanel() : showEffects(),
  tools: () => open('tools') ? closePanel() : showTools(),
  options: () => open('options') ? closePanel() : showOptions(),
  inspect: () => {
    closePanel();
    const hidden = studio.classList.toggle('art-inspect');
    const toggle = action('inspect');
    toggle.title = hidden ? 'Show controls (Tab)' : 'Hide controls (Tab)';
    toggle.setAttribute('aria-label', toggle.title);
    toggle.querySelector('use').setAttribute('href', 'assets/symbols.svg#' + (hidden ? 'visibility_off' : 'visibility'));
    if (fitted) fit();
  },
};
root.addEventListener('click', event => {
  const name = event.target.closest('button')?.dataset.act;
  if (!name || stroke || !project && !['new', 'import'].includes(name)) return;
  attempt(actions[name]);
});
dialog.onclick = event => { const box = dialog.getBoundingClientRect(); if (event.target === dialog && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) dialog.close(); };
window.addEventListener('resize', () => { if (dialog.open) show(); });
const tip = el('span', { className: 'art-tip', role: 'tooltip' });
studio.append(tip);
let tipTimer, tapped = null;
const hover = matchMedia('(hover: hover) and (pointer: fine)');
const raise = by => { bar.style.translate = by ? `0 ${-by}px` : ''; };
const hideTip = () => { clearTimeout(tipTimer); tip.classList.remove('art-show'); raise(0); };
function showTip(target) {
  const key = Object.keys(keys).find(k => keys[k] === (target.dataset.act === 'tools' ? tool : target.dataset.act)), box = target.getBoundingClientRect(), frame = studio.getBoundingClientRect();
  tip.replaceChildren(el('span', { textContent: target.dataset.tip }), ...key ? [el('kbd', { textContent: key.toUpperCase() })] : []);
  const w = tip.offsetWidth, x = clamp(box.left + box.width / 2 - frame.left, w / 2 + 8, frame.width - w / 2 - 8), base = frame.bottom - dock.getBoundingClientRect().top + 8;
  tip.style.bottom = base + 'px'; tip.style.left = x + 'px';
  if (!tip.classList.contains('art-show')) { void tip.offsetWidth; tip.classList.add('art-show'); }
  const b = bar.getBoundingClientRect(), left = frame.left + x - w / 2 - 8, right = left + w + 16;
  raise(!bar.hidden && b.width && b.left < right && b.right > left ? Math.max(0, base + tip.offsetHeight + 8 - parseFloat(getComputedStyle(bar).bottom)) : 0);
}
dock.addEventListener('pointerover', event => {
  const target = event.target.closest('button');
  if (event.pointerType !== 'mouse' || !hover.matches || !target?.dataset.tip || target === tapped) return;
  tapped = null; clearTimeout(tipTimer);
  if (tip.classList.contains('art-show')) showTip(target); else tipTimer = setTimeout(() => showTip(target), 500);
});
dock.addEventListener('pointerleave', () => { tapped = null; hideTip(); });
dock.addEventListener('pointerdown', event => { tapped = event.target.closest('button'); hideTip(); });
const busy = event => !project || dialog.open || document.documentElement.dataset.page !== 'art' || event.target.matches?.('input:not([type=range]), textarea, select');
const keys = { b: 'brush', e: 'eraser', g: 'fill', u: 'shape', t: 'text', m: 'select', v: 'move', i: 'pick', h: 'pan' };
window.addEventListener('keydown', event => {
  if (typing && event.key === 'Escape') { event.preventDefault(); return undo(); }
  if (busy(event)) return;
  const key = event.key.toLowerCase(), command = event.ctrlKey || event.metaKey, stop = () => event.preventDefault();
  if (command) {
    if (key === 'z') { stop(); event.shiftKey ? redo() : undo(); } else if (key === 'y') { stop(); redo(); } else if (key === 's') { stop(); anchor = action('export'); exportMenu(); }
    else if (key === 'a') { stop(); setSelection(invert(null, view.width, view.height)); } else if (key === 'd') { stop(); setSelection(null); } else if (key === 'j') { stop(); copySelection(); }
    return;
  }
  if (event.altKey) return;
  if (key === 'tab' && !event.shiftKey && (event.target === document.body || board.contains(event.target) || event.target === action('inspect'))) { stop(); actions.inspect(); }
  else if (key === ' ' && !event.target.matches?.('button, summary')) { stop(); spaceDown = true; board.dataset.pan = ''; }
  else if (key === 'escape') { if (float?.dirty) undo(); else if (!panel.hidden) closePanel(); else if (selection) setSelection(null); }
  else if (key === 'enter' && (float?.dirty || typing)) { stop(); settle(); if (tool === 'move') lift(); drawBar(); }
  else if (float && key.startsWith('arrow')) { stop(); const by = event.shiftKey ? 10 : 1; adjust(f => { f.cx += key === 'arrowleft' ? -by : key === 'arrowright' ? by : 0; f.cy += key === 'arrowup' ? -by : key === 'arrowdown' ? by : 0; }); }
  else if (selection && (key === 'delete' || key === 'backspace')) { stop(); clearSelection(); }
  else if ((key === '[' || key === ']') && specs[tool].size) { const [, min, max] = specs[tool].size, now = options[tool].size; options[tool].size = clamp(now + (key === ']' ? 1 : -1) * Math.max(1, Math.round(now * .12)), min, max); tuned(tool, 'size'); }
  else if (key === 'x') { swapColors(); if (open('color')) showColors(); }
  else if (keys[key] && keys[key] !== tool) select(keys[key]);
});
window.addEventListener('keyup', event => { if (event.key === ' ') { spaceDown = false; delete board.dataset.pan; } });
window.addEventListener('blur', () => { spaceDown = false; delete board.dataset.pan; });
window.addEventListener('paste', event => {
  if (busy(event)) return;
  const image = [...event.clipboardData?.files || []].find(f => f.type.startsWith('image/'));
  if (image) { event.preventDefault(); attempt(importLayer, image); }
});
root.parentNode.addEventListener('dragover', event => { if (event.dataTransfer?.types.includes('Files')) event.preventDefault(); });
root.parentNode.addEventListener('drop', event => {
  const files = [...event.dataTransfer?.files || []]; if (!files.length) return;
  event.preventDefault(); anchor = null;
  if (files.some(f => /\.(ttf|otf|woff2?|zip)$/i.test(f.name))) return attempt(addFonts, files);
  attempt(project && files[0].type.startsWith('image/') && !/\.psd$/i.test(files[0].name) ? importLayer : async f => { if (project) await leave(); return importArt(f); }, files[0]);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) save().catch(() => {}); });
window.addEventListener('pagehide', () => { if (project) settle(); save().catch(() => {}); });
let lastWidth = innerWidth;
window.addEventListener('resize', () => {
  if (!project || !studio.offsetWidth) return;
  if (innerWidth === lastWidth && document.activeElement?.matches('input, textarea')) return;
  lastWidth = innerWidth; if (!windowsPaint() && !wideQuery.matches && !typing) closePanel(); fit();
});
async function loadLibrary() {
  for (const record of await store('getAll', undefined, 'library')) {
    const id = String(record.id), name = String(record.name).slice(0, 65);
    if (id === 'starter-basics' && record.colors?.join?.(' ') === '#000000 #ffffff #8a8a8a #f0525f #f7934c #fcd34d #5cb87a #3f9ee0 #6d5bd0 #ef8fbd #7a4a2b #1f3a5f') record.colors = starters.Basics.split(' ');
    if (record.kind === 'palette' && Array.isArray(record.colors)) palettes.push({ id, kind: 'palette', name, colors: record.colors.filter(validColor).slice(0, 400) });
    else if (record.kind === 'brush' && record.image instanceof Blob) await createImageBitmap(record.image).then(bitmap => { const image = canvas(256, 256); image.getContext('2d').drawImage(bitmap, 0, 0, 256, 256); customBrushes.push(customBrush(id, name, image)); }).catch(() => {});
    else if (record.kind === 'font' && record.data instanceof ArrayBuffer) await loadFont({ id, name, data: record.data }).catch(() => {});
  }
}
loadSettings();
window.dispatchEvent(new Event('ubichi:settings-ready'));
function setupPaintRibbon() {
  const ribbon = document.createElement('div');
  ribbon.id = 'paint-ribbon';
  const palette = '000000 7f7f7f 880015 ed1c24 ff7f27 fff200 22b14c 00a2e8 3f48cc a349a4 ffffff c3c3c3 b97a57 ffaec9 ffc90e efe4b0 b5e61d 99d9ea 7092be c8bfe7'.split(' ');
  const icons = {
    'Zoom in':[19,61,32], 'Zoom out':[61,61,32], '100%':[103,61,32], 'Full screen':[270,60,32],
    Paste:[25,58,32], Cut:[65,58], Copy:[65,80], Select:[142,60,32], Crop:[182,58],
    Resize:[182,81], Rotate:[182,103], Pencil:[274,67], Fill:[298,67], Text:[320,67],
    Eraser:[274,96], Pick:[297,96], Magnifier:[320,96], Brushes:[370,59,32],
    Size:[647,58,32], 'Edit colors':[996,59,32], File:[22,32], Save:[43,9], Undo:[65,9], Redo:[86,9]
  };
  const shapes = { line:[435,61], ellipse:[476,61], rectangle:[496,61], rounded:[435,81], triangle:[476,81], diamond:[435,101], pentagon:[456,101], hexagon:[476,101], arrow:[496,101], star:'☆', heart:'♡', bubble:'▢' };
  const cmd = (name, key = name, kind = '') => {
    const [x,y,w = 16] = icons[name] || [];
    const icon = x ? `<i style="width:${w}px;height:${w}px;background-position:-${x}px -${y}px"></i>` : '';
    return `<button type="button" class="${kind}" data-paint="${key}" title="${name}" aria-label="${name}">${icon}${kind === 'icon' ? '' : name}</button>`;
  };
  const section = (title, contents) => `<section><div>${contents}</div><small>${title}</small></section>`;
  const tools = ['Pencil','Fill','Text','Eraser','Pick','Magnifier'].map(name => cmd(name,name,'icon')).join('');
  const gallery = Object.entries(shapes).map(([name,xy]) => `<button data-shape="${name}" title="${name}" aria-label="${name}">${typeof xy === 'string' ? xy : `<i style="background-position:-${xy[0]}px -${xy[1]}px"></i>`}</button>`).join('');
  const savedColors = window.ubichiPreferences.readStorage('ubichi:paint-colors', []);
  const customColors = Array.from({length:16}, (_,i) => /^#[a-f0-9]{6}$/i.test(savedColors?.[i]) ? savedColors[i] : '');
  const customRow = customColors.slice(0,10).map((color,i) => `<button data-custom="${i}" title="Custom color ${i+1}" aria-label="Custom color ${i+1}" style="background-color:${color || 'white'}"></button>`).join('');
  const swatches = palette.map(hex => `<button title="#${hex}" aria-label="#${hex}" data-ink="#${hex}" style="background-color:#${hex}"></button>`).join('');
  ribbon.innerHTML = `<div class="paint-tabs">${cmd('File','File','icon')}${cmd('Home')}${cmd('View')}${cmd('Save','Save','icon')}${cmd('Undo','Undo','icon')}${cmd('Redo','Redo','icon')}</div>
    <div class="paint-band">
    ${section('Clipboard',cmd('Paste','Paste','big')+'<div>'+cmd('Cut')+cmd('Copy')+'</div>')}
    ${section('Image',cmd('Select','Select','big')+'<div>'+cmd('Crop')+cmd('Resize')+cmd('Rotate')+'</div>')}
    ${section('Tools','<div class="paint-tools">'+tools+'</div>')}
    ${section('',cmd('Brushes','Brushes','big'))}
    ${section('Shapes','<div class="paint-shapes">'+gallery+'</div><div>'+cmd('Outline')+cmd('Fill style')+'</div>')}
    ${section('',cmd('Size','Size','big'))}
    ${section('Colors','<button data-paint="Primary"><b></b>Color 1</button><button data-paint="Secondary"><b></b>Color 2</button><div class="paint-colors">'+swatches+customRow+'</div>'+cmd('Edit colors','Edit','big'))}
    </div>
    <div class="paint-band" hidden>
    ${section('Zoom',['Zoom in','Zoom out','100%'].map(key=>cmd(key,key,'big')).join('')+cmd('Fit'))}
    ${section('Show or hide', ['Rulers','Gridlines','Status bar'].map(name => '<label><input type="checkbox" data-check="'+name+'">'+name+'</label>').join(''))}
    ${section('Display',cmd('Full screen','Full screen','big')+cmd('Hide controls'))}
    ${section('Drawing',cmd('Layers')+cmd('Effects')+cmd('Tool settings')+cmd('Pan'))}
    </div>`;
  studio.append(ribbon);
  const [home, viewTab] = ribbon.querySelectorAll('.paint-band');
  const find = key => ribbon.querySelector('[data-paint="'+key+'"]');
  const check = key => ribbon.querySelector('[data-check="'+key+'"]');
  check('Status bar').checked = true;
  let clipboard;
  const zoom = value => {
    const rect = board.getBoundingClientRect();
    zoomAt(value, rect.left + rect.width / 2, rect.top + rect.height / 2);
  };
  function take(cut) {
    settle();
    clipboard = copy(selection ? cutOut(current().image) : current().image);
    if (cut) clearSelection();
    refresh();
  }
  function chooseSelection(kind) {
    closePanel();
    options.select.kind = kind;
    options.select.mode = 'new';
    select('select');
  }
  function useBrush(brush) {
    closePanel();
    brushId = brush.id;
    group = brush.group;
    select('brush');
    saveSettings();
  }
  function editColors(index) {
    closePanel();
    anchor = null;
    const form = dialog.querySelector('form');
    const basic = 'ff8080 ffff80 80ff80 00ff80 80ffff 0080ff ff80c0 ff80ff ff0000 ffff00 80ff00 00ff40 00ffff 0080c0 8080c0 ff00ff 804040 ff8040 00ff00 008080 004080 8080ff 800040 ff0080 800000 ff8000 008000 008040 0000ff 0000a0 800080 8000ff 400000 804000 004000 004040 000080 000040 400040 400080 000000 808000 808040 808080 408080 c0c0c0 400040 ffffff'.split(' ');
    const saved = customColors.slice();
    let next = index ?? Math.max(0, saved.indexOf(''));
    let hex, h, s, l;
    const button = (textContent, onclick, props) => el('button', {type:'button', textContent, onclick, ...props});
    const cancel = () => dialog.close();
    const sample = el('div');
    const field = el('div', {className:'pc-field'}, el('i'));
    const light = el('div', {className:'pc-light'}, el('i'));
    const fields = ['Hue','Sat','Lum','Red','Green','Blue'].map((name,i) => {
      const max = i === 0 ? 239 : i < 3 ? 240 : 255;
      const input = el('input', {type:'number', min:0, max, required:true, 'aria-label':name});
      input.oninput = () => {
        if (!input.validity.valid) return;
        const values = fields.map(f => +f.value);
        if (i < 3) {
          [h,s,l] = values.slice(0,3);
          update();
        } else read('#' + values.slice(3).map(v => v.toString(16).padStart(2,'0')).join(''));
      };
      return input;
    });
    function read(value) {
      const hsv = toHsv(value);
      const lum = hsv.v * (1 - hsv.s / 2);
      h = hsv.s ? Math.round(hsv.h / 1.5) % 240 : 160;
      l = Math.round(lum * 240);
      s = lum === 0 || lum === 1 ? 0 : Math.round((hsv.v - lum) / Math.min(lum,1-lum) * 240);
      update(value);
    }
    function update(value) {
      const v = (l + s * Math.min(l,240-l) / 240) / 240;
      hex = value || toHex({h:h*1.5, s:v ? 2*(1-l/240/v) : 0, v});
      sample.style.background = hex;
      field.firstChild.style.left = h/239*100 + '%';
      field.firstChild.style.top = (1-s/240)*100 + '%';
      light.firstChild.style.top = (1-l/240)*100 + '%';
      light.style.setProperty('--mid','hsl('+h*1.5+' '+s/2.4+'% 50%)');
      const values = [h,s,l,...[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))];
      fields.forEach((input,i) => { if (+input.value !== values[i] || !input.value) input.value = values[i]; });
    }
    for (const area of [field,light]) {
      area.onpointerdown = e => {
        area.setPointerCapture(e.pointerId);
        const rect = area.getBoundingClientRect();
        area.onpointermove = event => {
          const y = Math.round(clamp(1-(event.clientY-rect.top)/rect.height,0,1)*240);
          if (area === light) l = y;
          else {
            h = Math.round(clamp((event.clientX-rect.left)/rect.width,0,1)*239);
            s = y;
          }
          update();
        };
        area.onpointermove(e);
      };
      area.onlostpointercapture = () => { area.onpointermove = null; };
    }
    const grid = (list,custom) => el('div',{className:'pc-grid'},...list.map((color,i) => {
      const cell = button('', () => {
        if (custom) next = i;
        read(list[i] || '#ffffff');
      }, {title:color || 'Custom color '+(i+1)});
      cell.style.backgroundColor = color || '#ffffff';
      cell.ondblclick = () => form.requestSubmit();
      return cell;
    }));
    const custom = grid(saved,true);
    const add = () => {
      saved[next] = hex;
      const cell = custom.children[next];
      cell.title = hex;
      cell.style.backgroundColor = hex;
      next = (next+1)%saved.length;
    };
    const ok = el('button',{type:'submit',textContent:'OK',autofocus:true});
    const left = el('div',{className:'pc-left'},'Basic colors:',grid(basic.map(c=>'#'+c),false),'Custom colors:',custom,
      button('Define Custom Colors >>',null,{disabled:true}),el('div',{},ok,button('Cancel',cancel)));
    const right = el('div',{className:'pc-right'},field,light,
      el('div',{className:'pc-values'},el('div',{},sample,'Color|Solid'),...fields.map(input=>el('label',{},input.getAttribute('aria-label')+':',input))),
      button('Add to Custom Colors',add));
    form.replaceChildren(el('div',{className:'paint-edit'},el('header',{},'Edit Colors',button('×',cancel,{'aria-label':'Close'})),el('div',{className:'pc-body'},left,right)));
    form.onsubmit = event => {
      event.preventDefault();
      if (index !== undefined) saved[index] = hex;
      customColors.splice(0,16,...saved);
      ribbon.querySelectorAll('[data-custom]').forEach((cell,i) => {
        cell.style.backgroundColor = saved[i] || 'white';
        cell.title = saved[i] || 'Custom color '+(i+1);
      });
      window.ubichiPreferences.saveStorage('ubichi:paint-colors',customColors);
      setColor(hex,slot);
      dialog.close();
    };
    const title = form.querySelector('header');
    dragTitle(title, dialog);
    read(saved[index] || (colors[slot] === 'clear' ? '#ffffff' : colors[slot]));
    show();
  }
  const brushNames = ['Brush','Calligraphy brush 1','Calligraphy brush 2','Airbrush','Oil brush','Crayon','Marker','Natural pencil','Watercolor brush'];
  const paintBrushes = ['Pen','Calligraphy','Calligraphy','Airbrush','Oil','Crayon','Highlighter','Pencil','Watercolor'].map(name=>builtIn.find(b=>b.name===name));
  function brushIcon(icon,i) {
    icon.style.background = 'url("assets/pb.webp") '+(-90.24-i%4*40.16)+'px '+(-77.44-Math.floor(i/4)*40.16)+'px / 256px auto no-repeat';
  }
  function brushMenu() {
    const form = dialog.querySelector('form');
    const grid = el('div',{className:'paint-brush-grid',role:'group','aria-label':'Brushes'});
    paintBrushes.forEach((brush,i) => {
      const icon = el('i');
      brushIcon(icon,i);
      const selected = brushIndex() === i;
      grid.append(el('button',{type:'button',title:brushNames[i],'aria-label':brushNames[i],'aria-pressed':String(selected),autofocus:selected,onclick:()=>{
        dialog.close();
        if (options.brush.size === 1) options.brush.size = 8;
        paintRibbon.reverseNib = i === 2;
        useBrush(brush);
      }},icon));
    });
    grid.onkeydown = event => {
      const step = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-4,ArrowDown:4}[event.key];
      if (!step) return;
      event.preventDefault();
      grid.children[Array.from(grid.children).indexOf(event.target)+step]?.focus();
    };
    form.replaceChildren(grid);
    form.onsubmit = e => e.preventDefault();
    show();
  }
  function brushIndex() {
    const i = paintBrushes.indexOf(baseBrush());
    return i === 1 && paintRibbon?.reverseNib ? 2 : Math.max(0,i);
  }
  const commands = {
    Home: () => { home.hidden = false; viewTab.hidden = true; },
    View: () => { home.hidden = true; viewTab.hidden = false; },
    File: () => menu('File', [['arrow_back','Gallery','',leave],['edit','Rename','',actions.rename],['download','Save as','',exportMenu],['settings','Canvas options','',canvasMenu],['help','Keyboard shortcuts','',shortcuts]]),
    Save: exportMenu, Undo: undo, Redo: redo,
    Cut: () => take(true), Copy: () => take(false),
    Paste: () => {
      settle();
      const item = layer('Pasted image',project.w,project.h);
      item.image.getContext('2d').drawImage(clipboard,0,0);
      setSelection(null);
      addLayer(item);
      select('move');
    },
    Select: () => menu('Select', [['select','Rectangular selection','',()=>chooseSelection('rectangle')], ['lasso_select','Free-form selection','',()=>chooseSelection('lasso')], ['circle','Oval selection','',()=>chooseSelection('ellipse')], ['open_with','Move selection','',()=>select('move')], ['close','Deselect','',()=>setSelection(null)]]),
    Crop: () => { const {w,h,x,y} = selection; reshape(w,h,(ctx,img) => ctx.drawImage(img,-x,-y)); },
    Resize: () => form('Resize picture',[sizeFields(project.w,project.h)],'Resize',d => reshape(+d.w,+d.h,(ctx,img) => ctx.drawImage(img,0,0,+d.w,+d.h))),
    Rotate: () => menu('Rotate', [['rotate_90_degrees_cw','Rotate right 90°','',()=>turn(1)],['rotate_90_degrees_ccw','Rotate left 90°','',()=>turn(-1)],['flip','Flip horizontal','',()=>flipAll(true,false)],['flip','Flip vertical','',()=>flipAll(false,true)]]),
    Pencil: () => { options.brush.size = 1; useBrush(builtIn[0]); },
    Fill: () => { options.fill.kind = 'color'; select('fill'); },
    Text: () => select('text'), Eraser: () => select('eraser'), Pick: () => select('pick'),
    Magnifier: () => zoom(scale * 2),
    Brushes: brushMenu,
    Outline: () => { options.shape.style = 'outline'; select('shape'); saveSettings(); },
    'Fill style': () => menu('Shape fill', ['outline','both','fill'].map((style,i)=>['format_color_fill',['No fill','Color 2 with outline','Color 1 only'][i],'',()=>{ options.shape.style = style; select('shape'); saveSettings(); }])),
    Size: () => {
      const target = options[tool].size ? tool : 'brush';
      const [,,max] = specs[target].size;
      menu('Size',[1,3,5,8,16,32,64].filter(n=>n<=max && n>=specs[target].size[1]).map(n=>['horizontal_rule',n+' px','',()=>{ options[target].size=n; select(target); saveSettings(); }]));
    },
    Primary: () => { slot=0; }, Secondary: () => { slot=1; }, Edit: () => editColors(),
    'Zoom in': () => zoom(scale*2), 'Zoom out': () => zoom(scale/2), '100%': () => zoom(1), Fit: () => fit(),
    'Full screen': () => document.fullscreenElement || document.webkitFullscreenElement ? (document.exitFullscreen || document.webkitExitFullscreen)?.call(document) : (studio.requestFullscreen || studio.webkitRequestFullscreen)?.call(studio),
    'Hide controls': actions.inspect, Layers: actions.layers, Effects: actions.effects, 'Tool settings': actions.options, Pan: () => { select('pan'); if (!open('options') || !wideQuery.matches) showOptions(); }
  };
  function refresh() {
    for (const name of ['Home','View']) find(name).setAttribute('aria-pressed',String(name === 'Home' ? !home.hidden : home.hidden));
    for (const [i,name] of ['Primary','Secondary'].entries()) {
      paintSwatch(find(name).querySelector('b'),colors[i]);
      find(name).setAttribute('aria-pressed',String(slot === i));
    }
    for (const node of ribbon.querySelectorAll('[data-shape]')) node.setAttribute('aria-pressed',String(tool === 'shape' && node.dataset.shape === options.shape.kind));
    brushIcon(find("Brushes").querySelector("i"),brushIndex());
    const selectedTool = {brush:brushId === 'pen' && options.brush.size === 1 ? 'Pencil' : 'Brushes', select:'Select', text:'Text', eraser:'Eraser', pick:'Pick', fill:'Fill'}[tool];
    for (const key of ['Brushes','Pencil','Fill','Text','Eraser','Pick','Select']) find(key).setAttribute('aria-pressed',String(key === selectedTool));
    find('Paste').disabled = !clipboard;
    find('Crop').disabled = !selection;
    find('Cut').disabled = !selection;
    find('Undo').disabled = action('undo').disabled;
    find('Redo').disabled = action('redo').disabled;
  }
  ribbon.onclick = event => {
    const button = event.target.closest('button');
    if (!button || stroke) return;
    const {paint,ink,shape,custom} = button.dataset;
    if (custom !== undefined) {
      if (customColors[custom] && !event.shiftKey) setColor(customColors[custom],slot);
      else editColors(+custom);
      return;
    }
    if (paint && ['Pencil','Fill','Text','Eraser','Pick','Select','Brushes','Size','Fill style','Rotate'].includes(paint)) closePanel();
    if (shape) { closePanel(); options.shape.kind = shape; select('shape'); saveSettings(); }
    else if (ink) setColor(ink,slot);
    else if (commands[paint]) attempt(commands[paint]);
    refresh();
  };
  ribbon.oncontextmenu = event => {
    const ink = event.target.closest('[data-ink]')?.dataset.ink;
    if (ink) { event.preventDefault(); setColor(ink,1); refresh(); }
  };
  ribbon.onchange = () => {
    studio.classList.toggle('paint-grid',check('Gridlines').checked);
    studio.classList.toggle('paint-rulers',check('Rulers').checked);
    studio.classList.toggle('paint-no-status',!check('Status bar').checked);
    if (fitted) fit(true); else drawRulers();
  };
  const rulers = ['horizontal','vertical'].map(axis => {
    const ruler = canvas(1,1);
    ruler.className = 'paint-ruler '+axis;
    board.append(ruler);
    return ruler;
  });
  function drawRulers() {
    if (!studio.classList.contains('paint-rulers') || !board.offsetWidth || !scale) return;
    const rect = paper.getBoundingClientRect(), box = board.getBoundingClientRect();
    rulers.forEach((ruler,i)=>{
      const length = i ? box.height : box.width;
      ruler.width = i ? 18 : length;
      ruler.height = i ? length : 18;
      const ctx = ruler.getContext('2d');
      if (i) { ctx.translate(18,0); ctx.rotate(Math.PI/2); }
      const origin = i ? rect.top-box.top : rect.left-box.left;
      const step = Math.pow(2,Math.ceil(Math.log2(50/scale)))*scale;
      for(let n=Math.ceil(-origin/step);origin+n*step<length;n++){
        const x = Math.round(origin+n*step);
        ctx.fillText(String(Math.round(n*step/scale)),x+2,10);
        for(let j=0;j<5;j++) ctx.fillRect(Math.round(x+j*step/5),j?14:8,1,10);
      }
    });
  }
  const observer = new MutationObserver(refresh);
  for (const item of [action('undo'),action('redo')]) observer.observe(item,{attributes:true,attributeFilter:['disabled']});
  refresh();
  return {refresh,drawRulers,editColors,home:commands.Home};
}

function syncPaintRibbon() {
  if (!panel.hidden && windowsPaint() !== paintWindow.open) closePanel();
  if (document.documentElement.dataset.theme === 'windows7') paintRibbon ||= setupPaintRibbon();
}
window.addEventListener('ubichi:settings-change', syncPaintRibbon);
syncPaintRibbon();
loadLibrary().catch(() => {}).then(() => {
  if (!palettes.length) for (const [name, list] of Object.entries(starters)) { const record = { id: 'starter-' + name.toLowerCase(), kind: 'palette', name, colors: list.split(' ') }; palettes.push(record); store('put', record, 'library').catch(() => {}); }
  drawQuickColors();
  if (open('color')) showColors();
});
list().catch(() => notice('The gallery is unavailable, export your work before closing'));
