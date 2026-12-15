import { canvas } from './brushes.js';
const limit = 4096;
async function inflate(bytes, format, max) {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format)).getReader();
  const parts = []; let total = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > max) { reader.cancel().catch(() => {}); throw Error('A file inside is too large'); }
    parts.push(value);
  }
  const out = new Uint8Array(total); let at = 0;
  for (const part of parts) { out.set(part, at); at += part.length; }
  return out;
}
export async function unzip(buffer, test, { count = 100, max = 25 * 1024 * 1024 } = {}) {
  const view = new DataView(buffer), files = [];
  let end = buffer.byteLength - 22;
  while (end >= 0 && end > buffer.byteLength - 65558 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0 || view.getUint32(end, true) !== 0x06054b50) throw Error('That is not a zip file');
  const entries = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true), total = 0;
  for (let i = 0; i < entries && files.length < count; i++) {
    if (view.getUint32(at, true) !== 0x02014b50) throw Error('That zip file is damaged');
    const flags = view.getUint16(at + 8, true), method = view.getUint16(at + 10, true), packed = view.getUint32(at + 20, true);
    const nameSize = view.getUint16(at + 28, true), extra = view.getUint16(at + 30, true), note = view.getUint16(at + 32, true), local = view.getUint32(at + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(buffer, at + 46, nameSize));
    at += 46 + nameSize + extra + note;
    if (name.startsWith('__MACOSX') || !test(name) || flags & 1 || method !== 0 && method !== 8) continue;
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    const raw = new Uint8Array(buffer, start, packed);
    const data = method ? await inflate(raw, 'deflate-raw', max) : raw.slice();
    total += data.length;
    if (total > max * 6) throw Error('That zip is too large');
    files.push({ name: name.split('/').pop(), data });
  }
  return files;
}
const blends = { norm: 'source-over', pass: 'source-over', mul: 'multiply', scrn: 'screen', over: 'overlay', dark: 'darken', lite: 'lighten', div: 'color-dodge', idiv: 'color-burn', hLit: 'hard-light', sLit: 'soft-light', diff: 'difference', smud: 'exclusion', hue: 'hue', sat: 'saturation', colr: 'color', lum: 'luminosity', lddg: 'lighter' };
async function plane(bytes, kind, w, h) {
  const out = new Uint8Array(w * h);
  if (!out.length) return out;
  if (kind === 0) { out.set(bytes.subarray(0, out.length)); return out; }
  if (kind === 1) {
    const counts = new DataView(bytes.buffer, bytes.byteOffset, h * 2);
    let at = h * 2;
    for (let y = 0; y < h; y++) {
      const stop = at + counts.getUint16(y * 2);
      let to = y * w; const edge = to + w;
      while (at < stop && to < edge) {
        const n = bytes[at++];
        if (n < 128) { const take = Math.min(n + 1, edge - to); out.set(bytes.subarray(at, at + take), to); to += take; at += n + 1; }
        else if (n > 128) { out.fill(bytes[at++], to, Math.min(edge, to + 257 - n)); to += 257 - n; }
      }
      at = stop;
    }
    return out;
  }
  if (kind !== 2 && kind !== 3) throw Error('This PSD uses a compression type that is not supported');
  out.set((await inflate(bytes, 'deflate', w * h + 1024)).subarray(0, out.length));
  if (kind === 3) for (let y = 0; y < h; y++) for (let x = 1; x < w; x++) out[y * w + x] += out[y * w + x - 1];
  return out;
}
export async function readPsd(buffer) {
  const view = new DataView(buffer), bytes = new Uint8Array(buffer);
  const tag = at => String.fromCharCode(...bytes.subarray(at, at + 4));
  if (tag(0) !== '8BPS') throw Error('That is not a PSD file');
  if (view.getUint16(4) !== 1) throw Error('PSB files are not supported, save it as PSD');
  const channels = view.getUint16(12), h = view.getUint32(14), w = view.getUint32(18), depth = view.getUint16(22), mode = view.getUint16(24);
  if (depth !== 8 || mode !== 3 && mode !== 1) throw Error('Save the PSD as 8 bit RGB and try again');
  if (!w || !h || w > 30000 || h > 30000 || w * h > 120000000) throw Error('That PSD is too large');
  const k = Math.min(1, limit / Math.max(w, h)), width = Math.max(1, Math.round(w * k)), height = Math.max(1, Math.round(h * k));
  const picture = (planes, rw, rh, gray, alpha) => {
    const image = canvas(rw, rh), ctx = image.getContext('2d'), frame = ctx.createImageData(rw, rh), d = frame.data;
    const [r, g, b] = gray ? [planes[0], planes[0], planes[0]] : planes;
    for (let i = 0, p = 0; i < d.length; i += 4, p++) { d[i] = r?.[p] ?? 0; d[i + 1] = g?.[p] ?? 0; d[i + 2] = b?.[p] ?? 0; d[i + 3] = alpha ? alpha[p] : 255; }
    ctx.putImageData(frame, 0, 0);
    return image;
  };
  let at = 26;
  at += 4 + view.getUint32(at); at += 4 + view.getUint32(at);
  const sectionEnd = at + 4 + view.getUint32(at);
  const layers = [];
  if (sectionEnd > at + 4 && view.getUint32(at + 4)) {
    at += 8;
    const count = Math.abs(view.getInt16(at)); at += 2;
    if (count > 500) throw Error('That PSD has too many layers');
    const records = [];
    for (let i = 0; i < count; i++) {
      const top = view.getInt32(at), left = view.getInt32(at + 4), bottom = view.getInt32(at + 8), right = view.getInt32(at + 12), parts = view.getUint16(at + 16);
      at += 18;
      const item = { top, left, w: Math.max(0, right - left), h: Math.max(0, bottom - top), parts: [], name: 'Layer ' + (i + 1), group: 0 };
      if (item.w > 30000 || item.h > 30000 || item.w * item.h > 120000000) throw Error('That PSD is too large');
      for (let c = 0; c < parts; c++) { item.parts.push([view.getInt16(at), view.getUint32(at + 2)]); at += 6; }
      item.mode = blends[tag(at + 4).trim()] || 'source-over';
      item.alpha = bytes[at + 8] / 255; item.clip = bytes[at + 9] === 1; item.visible = !(bytes[at + 10] & 2);
      at += 12;
      const extraEnd = at + 4 + view.getUint32(at); at += 4;
      const maskSize = view.getUint32(at);
      if (maskSize >= 18) item.mask = { top: view.getInt32(at + 4), left: view.getInt32(at + 8), h: view.getInt32(at + 12) - view.getInt32(at + 4), w: view.getInt32(at + 16) - view.getInt32(at + 8), rest: bytes[at + 20], off: !!(bytes[at + 21] & 2) };
      at += 4 + maskSize; at += 4 + view.getUint32(at);
      const size = bytes[at];
      if (size) item.name = new TextDecoder('latin1').decode(bytes.subarray(at + 1, at + 1 + size));
      at += Math.ceil((size + 1) / 4) * 4;
      while (at + 12 <= extraEnd) {
        const key = tag(at + 4), length = view.getUint32(at + 8), start = at + 12;
        if (key === 'luni') item.name = new TextDecoder('utf-16be').decode(bytes.subarray(start + 4, start + 4 + view.getUint32(start) * 2)).replace(/\0+$/, '');
        if (key === 'lsct') item.group = view.getUint32(start);
        at = start + length + (length & 1);
      }
      at = extraEnd; records.push(item);
    }
    for (const item of records) {
      const found = {};
      for (const [id, length] of item.parts) {
        const box = id === -2 ? item.mask : item;
        if (id >= -2 && id < 3 && length > 2 && box && box.w > 0 && box.h > 0) found[id] = await plane(bytes.subarray(at + 2, at + length), view.getUint16(at), box.w, box.h);
        at += length;
      }
      if (item.group || !item.w || !item.h) continue;
      const alpha = found[-1] || new Uint8Array(item.w * item.h).fill(255), mask = item.mask;
      if (mask && !mask.off && found[-2]) for (let y = 0; y < item.h; y++) for (let x = 0; x < item.w; x++) {
        const mx = x + item.left - mask.left, my = y + item.top - mask.top;
        alpha[y * item.w + x] *= (mx >= 0 && my >= 0 && mx < mask.w && my < mask.h ? found[-2][my * mask.w + mx] : mask.rest) / 255;
      }
      item.image = canvas(width, height);
      item.image.getContext('2d').drawImage(picture([found[0], found[1], found[2]], item.w, item.h, mode === 1, alpha), item.left * k, item.top * k, item.w * k, item.h * k);
    }
    const folders = [];
    for (const item of records.reverse()) {
      if (item.group === 3) { folders.pop(); continue; }
      if (item.group) { folders.push(item); continue; }
      for (const folder of folders) { item.alpha *= folder.alpha; item.visible &&= folder.visible; }
      layers.unshift({ name: item.name.slice(0, 65) || 'Layer', image: item.image || canvas(width, height), visible: item.visible, alpha: item.alpha, mode: item.mode, clip: item.clip });
    }
  }
  if (!layers.length) {
    at = sectionEnd;
    const kind = view.getUint16(at), planes = []; at += 2;
    if (kind > 1) throw Error('This PSD uses a compression type that is not supported');
    let data = at + (kind ? channels * h * 2 : 0);
    for (let c = 0; c < Math.min(channels, 4); c++) {
      if (!kind) { planes.push(bytes.slice(data, data + w * h)); data += w * h; continue; }
      let length = 0; for (let y = 0; y < h; y++) length += view.getUint16(at + (c * h + y) * 2);
      const joined = new Uint8Array(h * 2 + length); joined.set(bytes.subarray(at + c * h * 2, at + (c + 1) * h * 2)); joined.set(bytes.subarray(data, data + length), h * 2);
      planes.push(await plane(joined, 1, w, h)); data += length;
    }
    const image = canvas(width, height);
    image.getContext('2d').drawImage(picture(planes, w, h, mode === 1, mode === 3 && channels > 3 ? planes[3] : null), 0, 0, width, height);
    layers.push({ name: 'Image', image, visible: true, alpha: 1, mode: 'source-over', clip: false });
  }
  return { w: width, h: height, layers };
}
function packRow(row) {
  const out = [];
  for (let i = 0; i < row.length;) {
    let run = 1; while (run < 128 && i + run < row.length && row[i + run] === row[i]) run++;
    if (run > 2) { out.push(257 - run, row[i]); i += run; continue; }
    const start = i; i += run;
    while (i < row.length && i - start < 128 && !(row[i] === row[i + 1] && row[i] === row[i + 2])) i++;
    out.push(i - start - 1); for (let j = start; j < i; j++) out.push(row[j]);
  }
  return out;
}
function writer() {
  const parts = [];
  const number = (size, set) => value => { const b = new Uint8Array(size); new DataView(b.buffer)[set](0, value); parts.push(b); };
  return { parts, u8: number(1, 'setUint8'), u16: number(2, 'setUint16'), i16: number(2, 'setInt16'), u32: number(4, 'setUint32'), i32: number(4, 'setInt32'),
    text: value => parts.push(Uint8Array.from(value, c => c.charCodeAt(0))), bytes: value => parts.push(value), get size() { return parts.reduce((n, p) => n + p.length, 0); } };
}
function packPlane(d, w, h, channel) {
  const counts = new Uint8Array(h * 2), rows = [], row = new Uint8Array(w);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) row[x] = d[(y * w + x) * 4 + channel];
    const packed = Uint8Array.from(packRow(row)); rows.push(packed);
    counts[y * 2] = packed.length >> 8; counts[y * 2 + 1] = packed.length & 255;
  }
  return { counts, rows, size: counts.length + rows.reduce((n, r) => n + r.length, 0) };
}
export function bounds(image) {
  const { width: w, height: h } = image, small = canvas(w, h), ctx = small.getContext('2d', { willReadFrequently: true }); ctx.drawImage(image, 0, 0);
  const d = new Uint32Array(ctx.getImageData(0, 0, w, h).data.buffer);
  let left = w, top = h, right = -1, bottom = -1;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (d[i] >>> 24) { if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; bottom = y; }
  return right < 0 ? null : { x: left, y: top, w: right - left + 1, h: bottom - top + 1 };
}
export function writePsd(project, merged) {
  const { w, h } = project, out = writer(), layers = [...project.layers];
  if (!project.transparent) {
    const image = canvas(w, h), ctx = image.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    layers.unshift({ name: 'Background', image, visible: true, alpha: 1, mode: 'source-over' });
  }
  out.text('8BPS'); out.u16(1); out.bytes(new Uint8Array(6)); out.u16(3); out.u32(h); out.u32(w); out.u16(8); out.u16(3); out.u32(0); out.u32(0);
  const info = writer(), planes = [];
  info.i16(layers.length);
  for (const layer of layers) {
    const box = bounds(layer.image) || { x: 0, y: 0, w: 0, h: 0 };
    const d = box.w ? layer.image.getContext('2d').getImageData(box.x, box.y, box.w, box.h).data : new Uint8Array();
    const set = [3, 0, 1, 2].map(c => packPlane(d, box.w, box.h, c)); planes.push(...set);
    info.i32(box.y); info.i32(box.x); info.i32(box.y + box.h); info.i32(box.x + box.w); info.u16(4);
    set.forEach((p, i) => { info.i16(i - 1); info.u32(p.size + 2); });
    const blend = Object.keys(blends).find(key => key !== 'pass' && blends[key] === layer.mode) || 'norm';
    info.text('8BIM'); info.text(blend.padEnd(4)); info.u8(Math.round(layer.alpha * 255)); info.u8(layer.clip ? 1 : 0); info.u8(layer.visible ? 0 : 2); info.u8(0);
    const name = layer.name.slice(0, 65), plain = name.replace(/[^\x20-\x7e]/g, '_').slice(0, 31), extra = writer();
    extra.u32(0); extra.u32(0); extra.u8(plain.length); extra.text(plain); extra.bytes(new Uint8Array((4 - (plain.length + 1) % 4) % 4));
    const padded = name.length + name.length % 2;
    extra.text('8BIMluni'); extra.u32(4 + padded * 2); extra.u32(name.length); for (let i = 0; i < padded; i++) extra.u16(name.charCodeAt(i) || 0);
    info.u32(extra.size); extra.parts.forEach(info.bytes);
  }
  for (const p of planes) { info.u16(1); info.bytes(p.counts); p.rows.forEach(info.bytes); }
  const odd = info.size % 2; if (odd) info.u8(0);
  out.u32(info.size + 8); out.u32(info.size); info.parts.forEach(out.bytes); out.u32(0);
  const flat = canvas(w, h), ctx = flat.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(merged, 0, 0);
  const d = ctx.getImageData(0, 0, w, h).data, rgb = [0, 1, 2].map(c => packPlane(d, w, h, c));
  out.u16(1); rgb.forEach(p => out.bytes(p.counts)); rgb.forEach(p => p.rows.forEach(out.bytes));
  return new Blob(out.parts, { type: 'image/vnd.adobe.photoshop' });
}
export async function findPicture(buffer) {
  const bytes = new Uint8Array(buffer), found = [];
  for (let i = 0; i < bytes.length - 12 && found.length < 60; i++) {
    if (bytes[i] === 0x89 && bytes[i + 1] === 0x50 && bytes[i + 2] === 0x4e && bytes[i + 3] === 0x47) {
      for (let j = i + 8; j < bytes.length - 7; j++) if (bytes[j] === 0x49 && bytes[j + 1] === 0x45 && bytes[j + 2] === 0x4e && bytes[j + 3] === 0x44) { found.push(new Blob([bytes.subarray(i, j + 8)], { type: 'image/png' })); i = j + 7; break; }
    } else if (bytes[i] === 0xff && bytes[i + 1] === 0xd8 && bytes[i + 2] === 0xff) {
      for (let j = i + 3; j < bytes.length - 1; j++) if (bytes[j] === 0xff && bytes[j + 1] === 0xd9) { found.push(new Blob([bytes.subarray(i, j + 2)], { type: 'image/jpeg' })); i = j + 1; break; }
    }
  }
  let best = null;
  for (const blob of found.sort((a, b) => b.size - a.size).slice(0, 8)) {
    const image = await createImageBitmap(blob).catch(() => null);
    if (image && (!best || image.width * image.height > best.width * best.height)) best = image;
  }
  return best;
}
const hex = (...rgb) => '#' + rgb.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export async function readPalette(file) {
  const ext = file.name.split('.').pop().toLowerCase(), colors = [];
  if (file.type.startsWith('image/')) {
    const image = await createImageBitmap(file), small = canvas(96, 96), ctx = small.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, 96, 96);
    const d = ctx.getImageData(0, 0, 96, 96).data, groups = new Map();
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 128) continue;
      const key = (d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | d[i + 2] >> 4, g = groups.get(key) || [0, 0, 0, 0];
      g[0] += d[i]; g[1] += d[i + 1]; g[2] += d[i + 2]; g[3]++; groups.set(key, g);
    }
    const picked = [];
    for (const [r, g, b, n] of [...groups.values()].sort((a, b) => b[3] - a[3])) {
      const c = [r / n, g / n, b / n];
      if (picked.every(p => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) > 34)) picked.push(c);
      if (picked.length === 20) break;
    }
    return picked.map(c => hex(...c));
  }
  if (file.size > 2 * 1024 * 1024) throw Error('That palette file is too large');
  const buffer = await file.arrayBuffer(), view = new DataView(buffer);
  if (ext === 'ase' && view.getUint32(0) === 0x41534546) {
    for (let i = 0, at = 12, n = view.getUint32(8); i < n && at + 6 <= buffer.byteLength; i++) {
      const type = view.getUint16(at), next = at + 6 + view.getUint32(at + 2);
      if (type === 1) {
        let p = at + 8 + view.getUint16(at + 6) * 2;
        const model = String.fromCharCode(...new Uint8Array(buffer, p, 4)); p += 4;
        const f = n => view.getFloat32(p + n * 4) * 255;
        if (model === 'RGB ') colors.push(hex(f(0), f(1), f(2)));
        if (model === 'Gray') colors.push(hex(f(0), f(0), f(0)));
        if (model === 'CMYK') { const key = 1 - f(3) / 255; colors.push(hex((255 - f(0)) * key, (255 - f(1)) * key, (255 - f(2)) * key)); }
      }
      at = next;
    }
  } else if (ext === 'aco') {
    for (let i = 0, n = view.getUint16(2); i < n && i < 1000; i++) if (view.getUint16(4 + i * 10) === 0) colors.push(hex(view.getUint16(6 + i * 10) / 257, view.getUint16(8 + i * 10) / 257, view.getUint16(10 + i * 10) / 257));
  } else {
    const text = new TextDecoder().decode(buffer);
    if (/^\s*GIMP Palette/.test(text)) { for (const m of text.matchAll(/^\s*(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})/gm)) colors.push(hex(+m[1], +m[2], +m[3])); }
    else if (/paint\.net/i.test(text)) { for (const m of text.matchAll(/^\s*([a-f0-9]{2})([a-f0-9]{6})\s*$/gim)) colors.push('#' + m[2].toLowerCase() + (m[1].toLowerCase() === 'ff' ? '' : m[1].toLowerCase())); }
    else for (const m of text.matchAll(/(?:^|[^a-z0-9])#?([a-f0-9]{6})(?![a-z0-9])/gi)) colors.push('#' + m[1].toLowerCase());
  }
  if (!colors.length) throw Error('No colors were found in that file');
  return [...new Set(colors)].slice(0, 120);
}
export const writePalette = (name, colors) => new Blob([`GIMP Palette\nName: ${name.replace(/[\r\n]/g, ' ')}\nColumns: 8\n#\n` + colors.filter(c => c !== 'clear').map(c => [1, 3, 5].map(i => String(parseInt(c.slice(i, i + 2), 16)).padStart(3)).join(' ') + '\t' + c).join('\n') + '\n'], { type: 'text/plain' });
