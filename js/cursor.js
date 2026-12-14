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
        context.filter = color === 'dark' ? 'invert(1)' : 'none';
        context.drawImage(image, 0, 0, size, size);
        resolve(canvas.toDataURL('image/png'));
      } catch (error) { reject(error); }
    };
    image.onerror = reject; image.src = source;
  });
}
export async function applyCursor(settings) {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const scale = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  const key = JSON.stringify([settings.customCursor, settings.cursorSize, settings.cursorColor, coarse, scale]);
  if (key === appliedCursor) return;
  appliedCursor = key;
  const request = ++currentRequest, root = document.documentElement;
  const native = () => { for (const [name] of cursors) root.style.setProperty(`--cursor-${name}`, name); };
  if (!settings.customCursor || coarse) { native(); return; }
  try {
    if (!variants.has(key)) {
      variants.set(key, Promise.all(cursors.map(async ([name, file, x, y]) => {
        const source = new URL(`../assets/cursors/${file}.png`, import.meta.url).href;
        const color = settings.cursorColor;
        const data = await cursorImage(source, settings.cursorSize, color);
        const high = await cursorImage(source, settings.cursorSize * 2, color);
        const hotX = Math.round(x * settings.cursorSize / 32);
        const hotY = Math.round(y * settings.cursorSize / 32);
        const original = settings.cursorSize === 32 && settings.cursorColor === 'light';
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
