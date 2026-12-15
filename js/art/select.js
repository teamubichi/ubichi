import { canvas } from './brushes.js';
const frameOf = image => {
  const copy = canvas(image.width, image.height), ctx = copy.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0); return ctx.getImageData(0, 0, image.width, image.height);
};
export function match(image, x, y, tolerance, grow = 0) {
  const { width: w, height: h } = image, d = frameOf(image).data, hit = new Uint8Array(w * h), start = y * w + x;
  const [r, g, b, a] = d.subarray(start * 4, start * 4 + 4), max = (tolerance / 100 * 255) ** 2 * 4;
  const near = n => {
    const i = n * 4, o = d[i + 3];
    if (!a && !o) return true;
    const k = Math.min(a, o) / 255;
    return ((d[i] - r) ** 2 + (d[i + 1] - g) ** 2 + (d[i + 2] - b) ** 2) * k + (o - a) ** 2 <= max;
  };
  const stack = [start];
  while (stack.length) {
    let n = stack.pop(); if (hit[n] || !near(n)) continue;
    const left = n - n % w, right = left + w;
    while (n > left && !hit[n - 1] && near(n - 1)) n--;
    let above = false, below = false;
    for (; n < right && !hit[n] && near(n); n++) {
      hit[n] = 1;
      const up = n >= w && !hit[n - w] && near(n - w), down = n + w < hit.length && !hit[n + w] && near(n + w);
      if (up && !above) stack.push(n - w);
      if (down && !below) stack.push(n + w);
      above = up; below = down;
    }
  }
  for (let n = 0; n < grow; n++) {
    const from = hit.slice();
    for (let i = 0; i < from.length; i++) if (!from[i] && (i % w && from[i - 1] || (i + 1) % w && from[i + 1] || from[i - w] || from[i + w])) hit[i] = 1;
  }
  return hit;
}
export function toMask(hit, w, h) {
  const mask = canvas(w, h), ctx = mask.getContext('2d'), frame = ctx.createImageData(w, h), d = new Uint32Array(frame.data.buffer);
  for (let i = 0; i < hit.length; i++) if (hit[i]) d[i] = 0xff000000;
  ctx.putImageData(frame, 0, 0); return mask;
}
export function selectionFrom(mask) {
  const { width: w, height: h } = mask, d = frameOf(mask).data, on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 127;
  let left = w, top = h, right = -1, bottom = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) { if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; bottom = y; }
  if (right < 0) return null;
  const path = [];
  for (let y = top; y <= bottom + 1; y++) for (let x = left, from = -1, side = 0; x <= right + 1; x++) {
    const a = on(x, y), b = on(x, y - 1), now = x <= right && a !== b ? (a ? 1 : 2) : 0;
    if (now !== side) { if (side) path.push(`M${from} ${y}H${x}`); from = x; side = now; }
  }
  for (let x = left; x <= right + 1; x++) for (let y = top, from = -1, side = 0; y <= bottom + 1; y++) {
    const a = on(x, y), b = on(x - 1, y), now = y <= bottom && a !== b ? (a ? 1 : 2) : 0;
    if (now !== side) { if (side) path.push(`M${x} ${from}V${y}`); from = y; side = now; }
  }
  const box = { x: left, y: top, w: right - left + 1, h: bottom - top + 1 };
  return { mask, ...box, path: path.length < 40000 ? path.join('') : `M${box.x} ${box.y}h${box.w}v${box.h}h${-box.w}z` };
}
export function combine(old, mask, mode) {
  if (!old || mode === 'new') return mode === 'cut' ? null : selectionFrom(mask);
  const out = canvas(mask.width, mask.height), ctx = out.getContext('2d');
  ctx.drawImage(old.mask, 0, 0); ctx.globalCompositeOperation = mode === 'cut' ? 'destination-out' : 'source-over'; ctx.drawImage(mask, 0, 0);
  return selectionFrom(out);
}
export function invert(old, w, h) {
  const out = canvas(w, h), ctx = out.getContext('2d');
  ctx.fillRect(0, 0, w, h); if (old) { ctx.globalCompositeOperation = 'destination-out'; ctx.drawImage(old.mask, 0, 0); }
  return selectionFrom(out);
}
