import { canvas } from './brushes.js';

function reader(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  let pos = 0;
  const take = n => {
    if (n < 0 || pos + n > bytes.length) throw Error('Invalid IPV record');
    pos += n;
    return pos - n;
  };
  const u16 = () => view.getUint16(take(2)), u32 = () => view.getUint32(take(4));
  const slice = n => bytes.subarray(take(n), pos);
  return {
    take, slice, u16, u32, float: () => view.getFloat32(take(4)),
    text: () => new TextDecoder().decode(slice(u16())),
    get left() { return bytes.length - pos; },
    record() {
      const code = u32(), length = u32(), data = slice(length);
      if (view.getInt32(take(4)) !== -8 - length) throw Error('Invalid IPV length');
      return { kind: code >>> 24, type: code >> 8 & 255, data };
    }
  };
}

async function pixels(data, w, h) {
  const image = canvas(w, h);
  if (!data.length) return image;
  const r = reader(data);
  if (r.u32() !== 0x52504e47 || r.u32() !== 45) throw Error('Unknown IPV bitmap');
  r.take(5);
  if (r.u32() !== w || r.u32() !== h) throw Error('Incorrect layer size');
  const bw = r.u32(), bh = r.u32(), x = r.u32(), y = r.u32(), pw = r.u32(), ph = r.u32();
  if (!bw || !bh || bw + x > w || bh + y > h || !pw || !ph || pw * ph > w * h + 8192) throw Error('Invalid layer bounds');
  r.take(8);
  const runs = reader(r.slice(r.u32())), png = r.slice(r.u32()), header = reader(png);
  header.take(16);
  if (header.u32() !== pw || header.u32() !== ph) throw Error('Invalid packed bitmap');
  const bitmap = await createImageBitmap(new Blob([png], { type: 'image/png' }));
  const packed = canvas(pw, ph).getContext('2d');
  packed.drawImage(bitmap, 0, 0);
  bitmap.close();
  const source = packed.getImageData(0, 0, pw, ph).data;
  const ctx = image.getContext('2d'), result = ctx.createImageData(bw, bh);
  let at = 0, used = 0;
  while (runs.left) {
    at += runs.u16();
    const length = runs.u16();
    if (at + length > bw * bh || used + length > pw * ph) throw Error('Invalid IPV run');
    for (let end = at + length; at < end;) {
      const n = Math.min(end - at, bw - at % bw, pw - used % pw);
      const src = ((ph - 1 - Math.floor(used / pw)) * pw + used % pw) * 4;
      const dst = ((bh - 1 - Math.floor(at / bw)) * bw + at % bw) * 4;
      result.data.set(source.subarray(src, src + n * 4), dst);
      at += n;
      used += n;
    }
  }
  ctx.putImageData(result, x, h - y - bh);
  return image;
}

export async function readIpv(buffer, valid) {
  const input = reader(new Uint8Array(buffer)), images = new Map();
  let footer, preview;
  while (input.left) {
    const { kind, type, data } = input.record();
    if (kind !== 1) continue;
    if (type === 6) footer = reader(data);
    if (type !== 5) continue;
    const r = reader(data);
    r.take(8);
    const id = r.u32(), layer = r.u32();
    r.take(2);
    const bytes = r.slice(r.u32());
    if (!layer) preview = bytes;
    else if (id !== 0xffffffff) images.set(id, bytes);
  }
  try {
    footer.take(4);
    footer.text();
    footer.text();
    footer.take(50);
    const w = footer.u32(), h = footer.u32();
    footer.text();
    footer.take(10);
    const count = footer.u32(), layers = [];
    if (!valid(w, h, images.size) || count > 512) throw Error('Unsupported layer stack');
    for (let i = 0; i < count; i++) {
      const { data, kind, type } = footer.record();
      if (kind !== 3 || type !== 4) throw Error('Unsupported IPV layer');
      const r = reader(data), id = r.u32();
      if (id === 0xffffffff) continue;
      const visible = !!(r.slice(1)[0] & 1), alpha = r.float(), blend = r.u32();
      if (!images.has(id) || blend || !(alpha >= 0 && alpha <= 1)) throw Error('Unsupported layer settings');
      r.take(8);
      const name = r.text().slice(0, 65) || 'Layer ' + (i + 1);
      layers.push({ name, alpha, visible, image: await pixels(images.get(id), w, h) });
      images.delete(id);
    }
    if (images.size || !layers.length) throw Error('Incomplete layer stack');
    return { w, h, layers };
  } catch (error) {
    if (!preview?.length) throw error;
    return { preview: await createImageBitmap(new Blob([preview], { type: 'image/png' })) };
  }
}
