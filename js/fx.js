let effects;
export function cancelRipples() { effects?.cancelRipples(); }
let readMotion = () => true;
let initialized = false;
let active;
let colorContext;
const surfaces = ".site-nav .nav-icon, .collection-editor-actions .button, .lesson-import-dialog .button";
function enabled() {
  return effects && !document.documentElement.classList.contains('plain-controls') && readMotion() !== false && !document.documentElement.classList.contains('reduce-motion') && !matchMedia('(prefers-reduced-motion: reduce)').matches;
}
function color(value) {
  if (/^rgba?\(/.test(value)) return value;
  colorContext ||= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!colorContext) return value;
  colorContext.clearRect(0, 0, 1, 1);
  colorContext.fillStyle = value;
  colorContext.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = colorContext.getImageData(0, 0, 1, 1).data;
  return `rgba(${r}, ${g}, ${b}, ${a / 255})`;
}
export function captureContainer(node) {
  if (!node || !enabled()) return null;
  const rect = node.getBoundingClientRect();
  if (!rect.width || !rect.height || rect.bottom < 0 || rect.top > innerHeight) return null;
  const style = getComputedStyle(node);
  let background = style.backgroundColor;
  for (let parent = node.parentElement; parent && (!background || background === 'transparent' || background === 'rgba(0, 0, 0, 0)'); parent = parent.parentElement) background = getComputedStyle(parent).backgroundColor;
  const shallow = node.querySelectorAll('*').length > 160;
  const clone = node.cloneNode(!shallow);
  for (const element of clone.querySelectorAll('iframe, audio, video, script, .active-ripple')) element.remove();
  for (const element of [clone, ...clone.querySelectorAll('[id]')]) element.removeAttribute('id');
  clone.removeAttribute('popover'); clone.removeAttribute('hidden');
  clone.setAttribute('aria-hidden', 'true'); clone.inert = true;
  const height = Math.min(rect.height, Math.max(1, innerHeight - rect.top));
  Object.assign(clone.style, {
    position: 'fixed', inset: 'auto', left: `${rect.left}px`, top: `${rect.top}px`,
    width: `${rect.width}px`, height: `${height}px`, minWidth: '0', minHeight: '0', maxWidth: 'none', maxHeight: 'none',
    margin: '0', boxSizing: 'border-box', pointerEvents: 'none', visibility: 'visible',
    background: color(background), color: style.color, borderRadius: style.borderRadius,
    border: `${style.borderLeftWidth} ${style.borderLeftStyle} ${color(style.borderLeftColor)}`,
    font: style.font, boxShadow: style.boxShadow, display: style.display === 'none' ? 'block' : style.display,
    opacity: '1', transform: 'none', translate: 'none', animation: 'none', transition: 'none', overflow: 'hidden',
  });
  return { node, clone, rect: { ...rect.toJSON?.(), left: rect.left, top: rect.top, width: rect.width, height, right: rect.right, bottom: rect.top + height } };
}
function run(source, target) {
  active?.();
  const from = source?.clone ? source : captureContainer(source);
  const to = captureContainer(target);
  if (!from || !to) return false;
  const portal = document.createElement('div');
  portal.className = 'material-transition-portal'; portal.setAttribute('popover', 'manual'); portal.setAttribute('aria-hidden', 'true'); portal.inert = true;
  portal.append(from.clone, to.clone); document.body.append(portal);
  try { portal.showPopover?.(); } catch {}
  from.clone.getBoundingClientRect = () => from.rect;
  to.clone.getBoundingClientRect = () => to.rect;
  const duration = 220;
  const [send, receive] = effects.containerTransform({ duration, bgContainerZ: 1, fgContainerZ: 2 });
  const leave = send(from.clone, { key: 'surface' });
  const enter = receive(to.clone, { key: 'surface' });
  const outgoing = leave(), incoming = enter();
  const originals = [from, to].map(item => ({ node: item.node, opacity: item.node.style.opacity, pointer: item.node.style.pointerEvents }));
  for (const item of originals) { item.node.style.opacity = '0'; item.node.style.pointerEvents = 'none'; }
  const bases = [from.clone.style.cssText, to.clone.style.cssText];
  let frame, started, finished = false;
  function paint(config, clone, base, progress) {
    clone.style.cssText = base + ';' + (config.css?.(progress, 1 - progress) || '');
    const last = document.body.lastElementChild;
    config.tick?.(progress, 1 - progress);
    const added = document.body.lastElementChild;
    if (added !== last && added !== portal && added?.style.position === 'fixed') portal.prepend(added);
  }
  function finish() {
    if (finished) return;
    finished = true; cancelAnimationFrame(frame);
    try { outgoing.tick?.(0, 1); incoming.tick?.(1, 0); } catch {}
    portal.remove();
    for (const item of originals) { item.node.style.opacity = item.opacity; item.node.style.pointerEvents = item.pointer; }
    if (active === finish) active = undefined;
  }
  function tick(now) {
    if (started === undefined) started = now;
    const progress = Math.min(1, (now - started) / duration);
    try {
      paint(outgoing, from.clone, bases[0], outgoing.easing?.(1 - progress) ?? 1 - progress);
      paint(incoming, to.clone, bases[1], incoming.easing?.(progress) ?? progress);
    } catch { finish(); return; }
    if (progress === 1) finish(); else frame = requestAnimationFrame(tick);
  }
  active = finish;
  frame = requestAnimationFrame(tick);
  return true;
}
export function transformContainer(source, target) { return run(source, target); }
export function setupMaterialEffects(readSetting = () => true) {
  readMotion = readSetting;
  if (initialized) return;
  initialized = true;
  const tag = event => {
    if (!enabled()) return;
    const target = event.target;
    if (!(target instanceof Element) || target.closest("input, textarea, select, .lesson-drag-ghost")) return;
    const button = target.closest('button, a[href], summary');
    const surface = target.closest(surfaces) || button?.querySelector('.nav-icon');
    if (!surface || surface.disabled) return;
    surface.classList.add('m3-layer');
  };
  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('./vendor/effects.css', import.meta.url).href;
  async function syncLayers() {
    if (document.documentElement.classList.contains('plain-controls')) {
      stylesheet.remove();
      for (const node of document.querySelectorAll('.m3-layer')) node.classList.remove('m3-layer');
      return;
    }
    if (!stylesheet.isConnected) document.head.append(stylesheet);
    effects ||= await import('./vendor/effects.js');
    if (!document.documentElement.classList.contains('plain-controls'))
      for (const surface of document.querySelectorAll(surfaces)) surface.classList.add('m3-layer');
  }
  syncLayers();
  window.addEventListener('ubichi:settings-change', syncLayers);
  document.addEventListener('pointerdown', tag, true);
  document.addEventListener('keydown', tag, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) active?.(); });
  window.addEventListener('resize', () => active?.());
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  reduced.addEventListener('change', () => { if (reduced.matches) { active?.(); cancelRipples(); } });
  window.addEventListener('ubichi:settings-change', () => { if (!enabled()) { active?.(); cancelRipples(); } });
}
