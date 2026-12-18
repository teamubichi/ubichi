const defaults = { kind: 'stamp', tip: 'round', spacing: .1, flow: 1, scatter: 0, vary: 0, angle: 0, turn: '', taper: 0, hue: 0, opacity: 1, blend: '', glow: false };
const list = [
  ['Basic', 'Pen', { kind: 'line' }],
  ['Basic', 'Soft round', { tip: 'soft', flow: .5, spacing: .07 }],
  ['Basic', 'Square', { tip: 'square', spacing: .04 }],
  ['Basic', 'Highlighter', { tip: 'flat', angle: -60, spacing: .03, opacity: .45, blend: 'multiply' }],
  ['Basic', 'Pixel', { kind: 'pixel' }],
  ['Ink', 'Dip pen', { kind: 'line', taper: .85 }],
  ['Ink', 'Fineliner', { kind: 'line', taper: .2 }],
  ['Ink', 'Brush pen', { tip: 'round', spacing: .03, taper: .95 }],
  ['Ink', 'Calligraphy', { tip: 'flat', angle: -45, spacing: .02 }],
  ['Ink', 'Dry ink', { tip: 'bristle', spacing: .03, turn: 'follow', taper: .4 }],
  ['Sketch', 'Pencil', { tip: 'grain', spacing: .12, flow: .6, turn: 'random' }],
  ['Sketch', 'Soft pencil', { tip: 'grain', spacing: .07, flow: .35, turn: 'random', vary: .2 }],
  ['Sketch', 'Charcoal', { tip: 'chalk', spacing: .08, flow: .5, turn: 'random', vary: .2 }],
  ['Sketch', 'Crayon', { tip: 'chalk', spacing: .16, flow: .85, turn: 'random', scatter: .08 }],
  ['Sketch', 'Chalk', { tip: 'sponge', spacing: .12, flow: .55, turn: 'random', scatter: .06 }],
  ['Paint', 'Airbrush', { tip: 'soft', flow: .12, spacing: .08 }],
  ['Paint', 'Watercolor', { tip: 'cloud', flow: .09, spacing: .09, turn: 'random', vary: .25, scatter: .08 }],
  ['Paint', 'Oil', { tip: 'bristle', flow: .7, spacing: .025, turn: 'follow', hue: .012 }],
  ['Paint', 'Gouache', { tip: 'bristle', flow: .95, spacing: .05, turn: 'follow', scatter: .03 }],
  ['Paint', 'Sponge', { tip: 'sponge', flow: .5, spacing: .35, turn: 'random', scatter: .2 }],
  ['Effects', 'Spray', { tip: 'spray', spacing: .18, flow: .8, turn: 'random', scatter: .2 }],
  ['Effects', 'Dots', { spacing: 1.5 }],
  ['Effects', 'Dashes', { tip: 'dash', spacing: 1.5, turn: 'follow' }],
  ['Effects', 'Neon', { kind: 'line', glow: true }],
  ['Effects', 'Rainbow', { tip: 'round', spacing: .04, hue: 1 }],
  ['Effects', 'Stars', { tip: 'star', spacing: 1.1, turn: 'random', vary: .6, scatter: .7 }],
  ['Effects', 'Hearts', { tip: 'heart', spacing: 1.3, vary: .5, scatter: .5 }],
  ['Effects', 'Leaves', { tip: 'leaf', spacing: .7, turn: 'random', vary: .5, scatter: .6, hue: .05 }],
  ['Effects', 'Grass', { tip: 'grass', spacing: .3, vary: .5, hue: .03 }],
  ['Effects', 'Bubbles', { tip: 'ring', spacing: .9, vary: .8, scatter: 1 }],
  ['Effects', 'Flowers', { tip: 'flower', spacing: 1.2, turn: 'random', vary: .5, scatter: .6, hue: .06 }],
];
export const brushes = list.map(([group, name, options]) => ({ ...defaults, ...options, group, name, id: name.toLowerCase().replaceAll(' ', '-') }));
const size = 256, middle = size / 2;
export const canvas = (width, height) => Object.assign(document.createElement('canvas'), { width, height });
const round = (ctx, x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
function noise(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
function scatterDots(ctx, count, low, high, seed, dense = .5) {
  const next = noise(seed);
  for (let i = 0; i < count; i++) {
    const turn = next() * Math.PI * 2, far = next() ** dense * (middle - high), r = low + next() * (high - low);
    round(ctx, middle + Math.cos(turn) * far, middle + Math.sin(turn) * far, r);
  }
}
function soft(ctx, x, y, r, alpha = 1) {
  const fill = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (let i = 0; i <= 8; i++) fill.addColorStop(i / 8, `rgba(0,0,0,${alpha * (Math.cos(i / 8 * Math.PI) + 1) / 2})`);
  ctx.fillStyle = fill; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.fillStyle = '#000';
}
const tips = {
  round: ctx => round(ctx, middle, middle, middle - 1),
  soft: ctx => soft(ctx, middle, middle, middle),
  square: ctx => ctx.fillRect(0, 0, size, size),
  flat: ctx => ctx.fillRect(0, middle - 24, size, 48),
  dash: ctx => { ctx.beginPath(); ctx.roundRect(8, middle - 40, size - 16, 80, 40); ctx.fill(); },
  bristle: ctx => {
    const next = noise(7);
    for (let i = 0; i < 46; i++) { ctx.globalAlpha = .25 + next() * .75; const y = 8 + next() * 240, half = Math.sqrt(Math.max(0, middle ** 2 - (y - middle) ** 2)) * .35; ctx.fillRect(middle - half, y - 3, half * 2, 2 + next() * 7); }
  },
  grain: ctx => { scatterDots(ctx, 900, 1.5, 5, 11, .6); },
  chalk: ctx => { round(ctx, middle, middle, middle - 8); ctx.globalCompositeOperation = 'destination-out'; scatterDots(ctx, 620, 2, 8, 23, .45); },
  spray: ctx => scatterDots(ctx, 170, 1.5, 5, 41, .7),
  sponge: ctx => { ctx.globalAlpha = .6; scatterDots(ctx, 70, 8, 26, 5); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'destination-out'; scatterDots(ctx, 110, 3, 13, 19); },
  cloud: ctx => { const next = noise(31); for (let i = 0; i < 9; i++) { const r = 50 + next() * 45, turn = next() * 7; soft(ctx, middle + Math.cos(turn) * (middle - r), middle + Math.sin(turn) * (middle - r), r, .6); } },
  ring: ctx => { ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(middle, middle, middle - 10, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(middle, middle, middle - 38, 3.5, 4.4); ctx.stroke(); },
  star: ctx => { shape(ctx, 'star', 4, 4, size - 8, size - 8); ctx.fill(); },
  heart: ctx => { shape(ctx, 'heart', 8, 8, size - 16, size - 16); ctx.fill(); },
  leaf: ctx => { ctx.beginPath(); ctx.moveTo(middle, 6); ctx.bezierCurveTo(230, 80, 210, 190, middle, 250); ctx.bezierCurveTo(46, 190, 26, 80, middle, 6); ctx.fill(); ctx.globalCompositeOperation = 'destination-out'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(middle, 56); ctx.lineTo(middle, 250); ctx.stroke(); },
  grass: ctx => { for (const [x, lean, top] of [[70, -50, 70], [110, -14, 10], [146, 26, 30], [186, 60, 90]]) { ctx.beginPath(); ctx.moveTo(x - 11, 250); ctx.quadraticCurveTo(x, 150, x + lean, top); ctx.quadraticCurveTo(x + 16, 160, x + 11, 250); ctx.fill(); } },
  flower: ctx => { for (let i = 0; i < 5; i++) round(ctx, middle + Math.sin(i * 1.2566) * 72, middle - Math.cos(i * 1.2566) * 72, 50); ctx.globalCompositeOperation = 'destination-out'; round(ctx, middle, middle, 26); },
};
export function shape(ctx, kind, x, y, w, h) {
  const at = (u, v) => [x + u * w, y + v * h];
  const points = list => { ctx.beginPath(); list.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...at(...p))); ctx.closePath(); };
  if (kind === 'ellipse') { ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2); }
  else if (kind === 'rounded') { ctx.beginPath(); ctx.roundRect(Math.min(x, x + w), Math.min(y, y + h), Math.abs(w), Math.abs(h), Math.min(Math.abs(w), Math.abs(h)) * .2); }
  else if (kind === 'diamond') points([[.5,0],[1,.5],[.5,1],[0,.5]]);
  else if (kind === 'pentagon') points([[.5,0],[1,.38],[.81,1],[.19,1],[0,.38]]);
  else if (kind === 'triangle') points([[.5, 0], [1, 1], [0, 1]]);
  else if (kind === 'hexagon') points([[.25, 0], [.75, 0], [1, .5], [.75, 1], [.25, 1], [0, .5]]);
  else if (kind === 'star') points(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? .21 : .5, t = i * Math.PI / 5; return [.5 + Math.sin(t) * r, .5 - Math.cos(t) * r]; }));
  else if (kind === 'heart') {
    ctx.beginPath(); ctx.moveTo(...at(.5, 1));
    ctx.bezierCurveTo(...at(-.35, .42), ...at(.12, -.22), ...at(.5, .2)); ctx.bezierCurveTo(...at(.88, -.22), ...at(1.35, .42), ...at(.5, 1)); ctx.closePath();
  } else if (kind === 'bubble') points([[.06, 0], [.94, 0], [1, .07], [1, .68], [.94, .75], [.45, .75], [.2, 1], [.22, .75], [.06, .75], [0, .68], [0, .07]]);
  else points([[0, 0], [1, 0], [1, 1], [0, 1]]);
}
const tipCache = new Map(), tintCache = new Map();
function tipOf(brush) {
  if (brush.image) return brush.image;
  if (!tipCache.has(brush.tip)) { const tip = canvas(size, size); tips[brush.tip](tip.getContext('2d')); tipCache.set(brush.tip, tip); }
  return tipCache.get(brush.tip);
}
function tint(brush, color) {
  const key = (brush.image ? brush.id : brush.tip) + color;
  if (tintCache.has(key)) return tintCache.get(key);
  const tip = canvas(size, size), ctx = tip.getContext('2d');
  ctx.drawImage(tipOf(brush), 0, 0); ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = color; ctx.fillRect(0, 0, size, size);
  if (tintCache.size > 60) tintCache.delete(tintCache.keys().next().value);
  tintCache.set(key, tip);
  return tip;
}
function shiftHue(hex, amount, vivid) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let l = (max + min) / 2, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  const h = !d ? 0 : max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  if (vivid) { s = Math.max(s, .8); l = Math.min(.62, Math.max(.5, l)); }
  return `hsl(${Math.round(h * 60 + amount * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
}
export function draw(ctx, brush, a, b, radius, color, trace) {
  const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy);
  let r = radius;
  if (brush.taper) {
    const speed = Math.max(0, 1 - length / Math.max(40, radius * 6)), goal = 1 - brush.taper + brush.taper * speed;
    trace.width = trace.width === undefined ? 1 - brush.taper * .9 : trace.width + (goal - trace.width) * .22;
    r *= trace.width;
  }
  r = Math.max(.3, r);
  ctx.fillStyle = ctx.strokeStyle = color;
  if (brush.kind === 'line') {
    if (!length) return round(ctx, b.x, b.y, r);
    ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = r * 2;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    return;
  }
  if (brush.kind === 'pixel') {
    const side = Math.max(1, Math.round(radius * 2)), steps = Math.max(1, Math.ceil(length / Math.max(.5, side / 4)));
    for (let i = 0; i <= steps; i++) ctx.fillRect(Math.floor(a.x + dx * i / steps - (side - 1) / 2), Math.floor(a.y + dy * i / steps - (side - 1) / 2), side, side);
    return;
  }
  const step = Math.max(.5, r * 2 * brush.spacing);
  let at = trace.left || 0;
  const facing = length ? Math.atan2(dy, dx) : trace.facing || 0;
  trace.facing = facing;
  for (; at <= length; at += step) {
    trace.run = (trace.run || 0) + step;
    const t = length ? at / length : 0, away = brush.scatter * r * 2;
    const x = a.x + dx * t + (Math.random() - .5) * away, y = a.y + dy * t + (Math.random() - .5) * away;
    const dab = r * (1 - Math.random() * brush.vary);
    let ink = color;
    if (brush.hue === 1) ink = shiftHue(color, Math.round(trace.run / 14 % 36) / 36, true);
    else if (brush.hue) ink = shiftHue(color, Math.round((Math.random() - .5) * 4) / 2 * brush.hue, false);
    ctx.globalAlpha = brush.flow;
    const turn = brush.turn === 'random' ? Math.random() * Math.PI * 2 : brush.turn === 'follow' ? facing : brush.angle * Math.PI / 180;
    ctx.save(); ctx.translate(x, y); if (turn) ctx.rotate(turn);
    ctx.drawImage(tint(brush, ink), -dab, -dab, dab * 2, dab * 2); ctx.restore();
  }
  trace.left = at - length;
  ctx.globalAlpha = 1;
}
export function preview(target, brush, color) {
  const ctx = target.getContext('2d'), { width: w, height: h } = target, trace = {};
  const big = brush.kind === 'stamp' && brush.spacing >= .3, r = brush.kind === 'pixel' ? 4 : big ? h * .2 : brush.kind === 'line' ? h * .09 : h * .17;
  let last;
  ctx.clearRect(0, 0, w, h);
  if (brush.glow) { ctx.shadowColor = color; ctx.shadowBlur = 14; }
  ctx.save();
  for (let i = 0; i <= 60; i++) {
    const t = i / 60, p = { x: h * .45 + t * (w - h * .9), y: h / 2 - Math.sin(t * Math.PI * 2) * h * .2 };
    const press = brush.taper ? .25 + Math.sin(t * Math.PI) * .9 : 1;
    draw(ctx, { ...brush, taper: 0 }, last || p, p, r * press, color, trace); last = p;
  }
  ctx.restore();
}
export function tipFromImage(source) {
  const tip = canvas(size, size), ctx = tip.getContext('2d', { willReadFrequently: true }), k = Math.min(size / source.width, size / source.height);
  ctx.drawImage(source, (size - source.width * k) / 2, (size - source.height * k) / 2, source.width * k, source.height * k);
  const frame = ctx.getImageData(0, 0, size, size), d = frame.data;
  let clear = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 250) clear++;
  const cutout = clear > d.length / 4 * .05 && source.width === source.height || clear > d.length / 4 * .6;
  for (let i = 0; i < d.length; i += 4) {
    if (!cutout) d[i + 3] = d[i + 3] * (255 - (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11)) / 255;
    d[i] = d[i + 1] = d[i + 2] = 0;
  }
  ctx.putImageData(frame, 0, 0);
  return tip;
}
export const customBrush = (id, name, image) => ({ ...defaults, id, name, group: 'My brushes', image, spacing: .25, custom: true });
