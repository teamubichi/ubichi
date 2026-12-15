import { canvas } from './brushes.js';

export function duration(ms) {
  const seconds = Math.floor(ms / 1000);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .slice(seconds >= 3600 ? 0 : 1).map(n => String(n).padStart(2, '0')).join(':');
}

export function recorder(project, source) {
  let last = performance.now(), interval = 0, captured = -Infinity, pending = Promise.resolve();
  project.elapsed = Number.isSafeInteger(project.elapsed) && project.elapsed > 0 ? project.elapsed : 0;
  project.frames = Array.isArray(project.frames) ? project.frames.slice(-120).filter(f => f instanceof Blob) : [];
  function mark(initial = false) {
    const now = performance.now();
    if (!initial) project.elapsed += Math.round(Math.min(30000, now - last));
    last = now;
    if (now - captured < interval) return;
    captured = now;
    const k = Math.min(1, 480 / Math.max(source.width, source.height));
    const frame = canvas(Math.max(1, Math.round(source.width * k)), Math.max(1, Math.round(source.height * k)));
    frame.getContext('2d').drawImage(source, 0, 0, frame.width, frame.height);
    const encoded = new Promise(resolve => frame.toBlob(resolve, 'image/webp', .8));
    pending = pending.then(async () => {
      const blob = await encoded;
      if (!blob) return;
      if (project.frames.length >= 120) {
        project.frames = project.frames.filter((_, i) => !(i % 2));
        interval = Math.min(5000, Math.max(250, interval * 2));
      }
      project.frames.push(blob);
    });
  }
  return { mark, ready: () => pending, resume: () => { last = performance.now(); } };
}

export function play(record, dialog, el, iconButton) {
  const frames = [...record.frames, record.preview].filter(Boolean);
  const urls = frames.map(blob => URL.createObjectURL(blob));
  const image = el('img', { alt: record.name, className: 'art-film' });
  const seek = el('input', { type: 'range', min: 0, max: urls.length - 1, value: 0, 'aria-label': 'Timelapse position' });
  const toggle = el('button', { type: 'button', className: 'art-text', onclick: () => timer ? pause() : run() });
  let timer;
  function paint() {
    image.src = urls[seek.value];
    seek.style.setProperty('--at', 100 * seek.value / seek.max + '%');
  }
  function pause() {
    clearInterval(timer);
    timer = null;
    toggle.textContent = +seek.value === urls.length - 1 ? 'Replay' : 'Play';
  }
  function run() {
    if (+seek.value === urls.length - 1) seek.value = 0;
    paint();
    toggle.textContent = 'Pause';
    timer = setInterval(() => {
      seek.stepUp();
      paint();
      if (+seek.value === urls.length - 1) pause();
    }, Math.max(90, Math.min(700, 6000 / urls.length)));
  }
  seek.oninput = () => { pause(); paint(); };
  dialog.querySelector('form').replaceChildren(
    el('header', {}, el('h2', { textContent: record.name }), iconButton('close', 'Close', () => dialog.close())),
    image, el('header', {}, toggle, seek, el('small', { textContent: duration(record.elapsed) })));
  dialog.classList.add('art-center', 'art-replay');
  dialog.style.cssText = '';
  dialog.addEventListener('close', () => {
    pause();
    urls.forEach(url => URL.revokeObjectURL(url));
    dialog.classList.remove('art-replay');
  }, { once: true });
  dialog.showModal();
  run();
}
