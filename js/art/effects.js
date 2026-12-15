const clampByte = v => v < 0 ? 0 : v > 255 ? 255 : v;
function each(d, fn) { for (let i = 0; i < d.length; i += 4) if (d[i + 3]) fn(i); }
function curve(d, fn) {
  const table = Uint8ClampedArray.from({ length: 256 }, (_, v) => fn(v));
  each(d, i => { d[i] = table[d[i]]; d[i + 1] = table[d[i + 1]]; d[i + 2] = table[d[i + 2]]; });
}
function blurPlane(p, w, h, radius) {
  const r = Math.max(1, Math.round(radius * .6)), out = new Float32Array(p.length), span = r * 2 + 1;
  const pass = (from, to, count, length, step, stride) => {
    for (let line = 0; line < count; line++) {
      const start = line * stride; let sum = 0;
      for (let i = -r; i <= r; i++) sum += from[start + Math.max(0, Math.min(length - 1, i)) * step];
      for (let i = 0; i < length; i++) {
        to[start + i * step] = sum / span;
        sum += from[start + Math.min(length - 1, i + r + 1) * step] - from[start + Math.max(0, i - r) * step];
      }
    }
  };
  for (let n = 0; n < 3; n++) { pass(p, out, h, w, 1, w); pass(out, p, w, h, w, 1); }
  return p;
}
function blurred(d, w, h, radius) {
  const planes = [0, 1, 2, 3].map(c => {
    const p = new Float32Array(w * h);
    for (let i = 0, n = 0; i < d.length; i += 4, n++) p[n] = c === 3 ? d[i + 3] : d[i + c] * d[i + 3] / 255;
    return blurPlane(p, w, h, radius);
  });
  const out = new Uint8ClampedArray(d.length);
  for (let i = 0, n = 0; i < d.length; i += 4, n++) {
    const a = planes[3][n]; out[i + 3] = a;
    if (a > .01) for (let c = 0; c < 3; c++) out[i + c] = planes[c][n] * 255 / a;
  }
  return out;
}
function under(d, alpha, [r, g, b]) {
  for (let i = 0, n = 0; i < d.length; i += 4, n++) {
    const top = d[i + 3] / 255, low = alpha[n] * (1 - top), all = top + low;
    if (!all) continue;
    d[i] = (d[i] * top + r * low) / all; d[i + 1] = (d[i + 1] * top + g * low) / all; d[i + 2] = (d[i + 2] * top + b * low) / all; d[i + 3] = all * 255;
  }
}
const channels = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
export const effects = [
  { name: 'Light', icon: 'contrast', note: 'Makes the layer brighter or darker, and gives it more or less contrast', sliders: [['Brightness', -100, 100, 15], ['Contrast', -100, 100, 15]], run(d, w, h, [light, contrast]) {
    const k = contrast < 0 ? 1 + contrast / 100 : 1 + contrast / 40; curve(d, v => (v - 128) * k + 128 + light * 1.3);
  } },
  { name: 'Color', icon: 'palette', note: 'Turns every color around the color wheel, makes colors stronger or duller, and warms or cools them', sliders: [['Hue', -180, 180, 40, '°'], ['Saturation', -100, 100, 20], ['Warmth', -100, 100, 0]], run(d, w, h, [hue, saturation, warmth]) {
    const t = hue * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), k = saturation < 0 ? 1 + saturation / 100 : 1 + saturation / 50;
    const m = [.213 + c * .787 - s * .213, .715 - c * .715 - s * .715, .072 - c * .072 + s * .928, .213 - c * .213 + s * .143, .715 + c * .285 + s * .14, .072 - c * .072 - s * .283, .213 - c * .213 - s * .787, .715 - c * .715 + s * .715, .072 + c * .928 + s * .072];
    each(d, i => {
      const r = d[i], g = d[i + 1], b = d[i + 2], R = m[0] * r + m[1] * g + m[2] * b, G = m[3] * r + m[4] * g + m[5] * b, B = m[6] * r + m[7] * g + m[8] * b, y = R * .3 + G * .59 + B * .11;
      d[i] = y + (R - y) * k + warmth * .5; d[i + 1] = y + (G - y) * k; d[i + 2] = y + (B - y) * k - warmth * .5;
    });
  } },
  { name: 'Black & white', icon: 'filter_b_and_w', note: 'Takes the color out, leaving shades of gray', sliders: [['Strength', 0, 100, 100, '%']], run(d, w, h, [amount]) {
    each(d, i => { const y = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; for (let c = 0; c < 3; c++) d[i + c] += (y - d[i + c]) * amount / 100; });
  } },
  { name: 'Sepia', icon: 'filter_vintage', note: 'Gives it the brown look of an old photo', sliders: [['Strength', 0, 100, 80, '%']], run(d, w, h, [amount]) {
    each(d, i => { const y = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; [y * 1.12 + 18, y * .95 + 6, y * .74].forEach((v, c) => { d[i + c] += (clampByte(v) - d[i + c]) * amount / 100; }); });
  } },
  { name: 'Invert', icon: 'invert_colors', note: 'Swaps every color for its opposite, like a film negative', sliders: [], run: d => curve(d, v => 255 - v) },
  { name: 'Posterize', icon: 'tonality', note: 'Cuts down the number of shades for a flat, poster look', sliders: [['Colors per channel', 2, 16, 4]], run: (d, w, h, [steps]) => curve(d, v => Math.round(v / 255 * (steps - 1)) / (steps - 1) * 255) },
  { name: 'Blur', icon: 'blur_on', note: 'Softens the layer so edges fade into each other', sliders: [['Amount', 1, 100, 12, 'px']], run(d, w, h, [r], k) { d.set(blurred(d, w, h, r * k)); } },
  { name: 'Sharpen', icon: 'deblur', note: 'Makes edges and small details crisper', sliders: [['Strength', 0, 300, 100, '%']], run(d, w, h, [amount], k) {
    const low = blurred(d, w, h, Math.max(1, 2 * k)); each(d, i => { for (let c = 0; c < 3; c++) d[i + c] += (d[i + c] - low[i + c]) * amount / 100; });
  } },
  { name: 'Glow', icon: 'flare', note: 'Adds a soft light that spreads out from bright parts', sliders: [['Size', 2, 120, 30, 'px'], ['Strength', 0, 100, 60, '%']], run(d, w, h, [r, amount], k) {
    const low = blurred(d, w, h, r * k); each(d, i => { for (let c = 0; c < 3; c++) d[i + c] = 255 - (255 - d[i + c]) * (255 - low[i + c] * amount / 100) / 255; });
  } },
  { name: 'Pixelate', icon: 'grid_on', note: 'Turns the layer into big square blocks, like pixel art', sliders: [['Block size', 2, 100, 16, 'px']], run(d, w, h, [block], k) {
    const n = Math.max(2, Math.round(block * k));
    for (let y = 0; y < h; y += n) for (let x = 0; x < w; x += n) {
      let r = 0, g = 0, b = 0, a = 0, count = 0;
      for (let v = y; v < Math.min(h, y + n); v++) for (let u = x; u < Math.min(w, x + n); u++) { const i = (v * w + u) * 4, o = d[i + 3]; r += d[i] * o; g += d[i + 1] * o; b += d[i + 2] * o; a += o; count++; }
      for (let v = y; v < Math.min(h, y + n); v++) for (let u = x; u < Math.min(w, x + n); u++) { const i = (v * w + u) * 4; if (a) { d[i] = r / a; d[i + 1] = g / a; d[i + 2] = b / a; } d[i + 3] = a / count; }
    }
  } },
  { name: 'Noise', icon: 'grain', note: 'Sprinkles in grain, like film or old paper', sliders: [['Amount', 0, 100, 25, '%']], run(d, w, h, [amount]) { each(d, i => { const n = (Math.random() - .5) * amount * 2.2; d[i] += n; d[i + 1] += n; d[i + 2] += n; }); } },
  { name: 'Vignette', icon: 'vignette', note: 'Darkens toward the edges to pull the eye to the middle', sliders: [['Strength', 0, 100, 55, '%'], ['Size', 0, 100, 45, '%']], run(d, w, h, [amount, size]) {
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      const far = Math.hypot(x / w - .5, y / h - .5) * 1.4142, t = Math.max(0, Math.min(1, (far - (1 - size / 100) * .8) / .6)), k = 1 - t * t * amount / 100;
      d[i] *= k; d[i + 1] *= k; d[i + 2] *= k;
    }
  } },
  { name: 'Color split', icon: 'blur_linear', note: 'Pulls the red and blue apart, like an old screen or a 3D picture', sliders: [['Distance', 0, 60, 8, 'px']], run(d, w, h, [far], k) {
    const from = d.slice(), n = Math.round(far * k);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      const a = (y * w + Math.max(0, x - n)) * 4, b = (y * w + Math.min(w - 1, x + n)) * 4;
      const ra = from[a + 3], ba = from[b + 3], alpha = Math.max(from[i + 3], ra, ba);
      d[i] = from[a] * ra / 255; d[i + 1] = from[i + 1] * from[i + 3] / 255; d[i + 2] = from[b + 2] * ba / 255;
      if (alpha) for (let c = 0; c < 3; c++) d[i + c] = d[i + c] * 255 / alpha;
      d[i + 3] = alpha;
    }
  } },
  { name: 'Outline', icon: 'draw', note: 'Draws around the layer in your main color', sliders: [['Thickness', 1, 60, 8, 'px']], run(d, w, h, [size], k, color) {
    const p = new Float32Array(w * h); for (let i = 3, n = 0; i < d.length; i += 4, n++) p[n] = d[i] > 127 ? 1 : 0;
    blurPlane(p, w, h, size * k); for (let n = 0; n < p.length; n++) p[n] = Math.min(1, p[n] * 14);
    under(d, p, channels(color));
  } },
  { name: 'Shadow', icon: 'shadow', note: 'Drops a soft shadow behind the layer', sliders: [['Distance', 0, 120, 16, 'px'], ['Softness', 1, 80, 14, 'px'], ['Strength', 0, 100, 50, '%']], run(d, w, h, [far, size, amount], k) {
    const n = Math.round(far * k * .7), p = new Float32Array(w * h);
    for (let y = n; y < h; y++) for (let x = n; x < w; x++) p[y * w + x] = d[((y - n) * w + x - n) * 4 + 3] / 255;
    blurPlane(p, w, h, size * k); for (let i = 0; i < p.length; i++) p[i] *= amount / 100;
    under(d, p, [0, 0, 0]);
  } },
];
