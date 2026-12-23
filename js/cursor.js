const cursors = [ ['default', 'arrow', 5, 5], ['pointer', 'pointer', 6, 5], ['text', 'text', 10, 14], ['not-allowed', 'disabled', 9, 11] ];
const variants = new Map();
let currentRequest = 0, appliedCursor = null;
function cursorImage(source, size, color) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
        const context = canvas.getContext('2d');
        context.imageSmoothingQuality = 'high';
        context.drawImage(image, 0, 0, size, size);
        if (color === 'dark') {
          const pixels = context.getImageData(0, 0, size, size);
          for (let index = 0; index < pixels.data.length; index++) if (index % 4 !== 3) pixels.data[index] = 255 - pixels.data[index];
          context.putImageData(pixels, 0, 0);
        }
        resolve(canvas.toDataURL('image/png'));
      } catch (error) { reject(error); }
    };
    image.onerror = reject; image.src = source;
  });
}
export async function applyCursor(settings) {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const scale = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  const aero = settings.theme === 'windows7';
  const key = JSON.stringify([aero, settings.customCursor, settings.cursorSize, settings.cursorColor, coarse, scale]);
  if (key === appliedCursor) return;
  appliedCursor = key;
  const request = ++currentRequest, root = document.documentElement;
  const native = () => { for (const [name] of cursors) root.style.setProperty(`--cursor-${name}`, name); };
  if (!settings.customCursor || coarse) { native(); return; }
  try {
    if (!variants.has(key)) {
      variants.set(key, Promise.all(cursors.map(async ([name, file, x, y]) => {
        if (aero && name === 'text') return { name, value: 'text' };
        const shape = { default: 'arrow', pointer: 'link', 'not-allowed': 'unavail' }[name];
        const asset = aero ? 'aero-' + shape + '.cur' : file + '.webp';
        const source = new URL(`../assets/cursors/${asset}`, import.meta.url).href;
        if (aero) [x, y] = { arrow: [1, 0], link: [9, 0], unavail: [11, 11] }[shape];
        const color = settings.cursorColor;
        let image = source;
        if (window.ubichiBase) {
          const response = await fetch(source);
          if (!response.ok) throw new Error('Cursor unavailable');
          image = URL.createObjectURL(await response.blob());
        }
        let data, high;
        try {
          [data, high] = await Promise.all([1, 2].map(scale => cursorImage(image, settings.cursorSize * scale, color)));
        } finally {
          if (image !== source) URL.revokeObjectURL(image);
        }
        const hotX = Math.round(x * settings.cursorSize / 32);
        const hotY = Math.round(y * settings.cursorSize / 32);
        const original = !window.ubichiBase && !aero && settings.cursorSize === 32 && settings.cursorColor === 'light';
        const scaled = `image-set(url("${data}") 1x, url("${high}") 2x) ${hotX} ${hotY}, ${name}`;
        const value = original ? `url("${source}") ${hotX} ${hotY}, ${name}` : CSS.supports('cursor', scaled) ? scaled : `url("${data}") ${hotX} ${hotY}, ${name}`;
        return { name, value, preview: high };
      })));
      if (variants.size > 16) variants.delete(variants.keys().next().value);
    }
    const values = await variants.get(key);
    if (request !== currentRequest) return;
    for (const { name, value } of values) root.style.setProperty(`--cursor-${name}`, value);
    const preview = document.getElementById('cursor-preview');
    if (preview) { preview.src = values[0].preview; preview.style.filter = 'none'; }
  } catch { variants.delete(key); if (request === currentRequest) { appliedCursor = null; native(); } }
}
