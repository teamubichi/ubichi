const mark = document.querySelector('.wordmark');
const ink = mark?.querySelector('.wordmark-ink');
let shapes, paintedWeight;
fetch(new URL('../json/wordmark.json', import.meta.url)).then(response => {
  if (!response.ok) throw Error('Wordmark unavailable');
  return response.json();
}).then(data => { shapes = data; render(); }).catch(() => {});
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const base = 650;
const stiffness = 300;
const damping = 9;
const pull = -300;
const hold = 120;
let offset = 0;
let velocity = 0;
let releaseAt = 0;
let frame = 0;
let last = 0;
function outline(weight) {
  let upper = shapes.weights.findIndex(value => value >= weight);
  if (upper < 0) upper = shapes.weights.length - 1;
  const lower = Math.max(0, upper - 1);
  const distance = shapes.weights[upper] - shapes.weights[lower];
  const progress = distance ? (weight - shapes.weights[lower]) / distance : 0;
  const a = shapes.frames[lower], b = shapes.frames[upper];
  const lengths = { M: 2, L: 2, Q: 4, C: 6, Z: 0 };
  let cursor = 0;
  return shapes.commands.map(command => {
    const values = [];
    for (let index = 0; index < lengths[command]; index++, cursor++) values.push((a[cursor] + (b[cursor] - a[cursor]) * progress).toFixed(3));
    return command + values.join(' ');
  }).join('');
}
function render() {
  if (!mark) return;
  const weight = Math.round(base + offset);
  if (shapes && paintedWeight !== weight) {
    ink.setAttribute('d', outline(weight)); paintedWeight = weight;
  }
  if (!offset && !velocity) {
    mark.style.removeProperty('font-weight');
    mark.style.removeProperty('letter-spacing');
    mark.style.removeProperty('transform');
    return;
  }
  mark.style.fontWeight = weight;
  mark.style.letterSpacing = `${-5 - offset * 0.006}px`;
  mark.style.transform = `scale(${1 + offset * 0.00012})`;
}
function step(now) {
  let elapsed = Math.min((now - last) / 1000, 1 / 20);
  last = now;
  const target = now < releaseAt ? pull : 0;
  while (elapsed > 0) {
    const dt = Math.min(elapsed, 1 / 240);
    velocity += (-stiffness * (offset - target) - damping * velocity) * dt;
    offset += velocity * dt;
    elapsed -= dt;
  }
  if (offset < -480 || offset > 330) {
    offset = Math.max(-480, Math.min(330, offset));
    velocity = 0;
  }
  if (!target && Math.abs(offset) < 0.5 && Math.abs(velocity) < 5) {
    offset = 0;
    velocity = 0;
    frame = 0;
  } else frame = requestAnimationFrame(step);
  render();
}
if (mark) {
  const press = (event) => {
    if (event.button !== 0 || reduced.matches || mark.closest('.reduce-motion')) return;
    releaseAt = performance.now() + hold;
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(step);
    }
  };
  mark.querySelector('.wordmark-ink').addEventListener('pointerdown', press);
  mark.addEventListener('keydown', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault(); press({ button: 0 });
  });
}
