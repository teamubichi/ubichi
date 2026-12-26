import { setupMaterialEffects } from './fx.js';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let readMotionSetting = () => true;
function motionEnabled() {
  return readMotionSetting() && !reducedMotion.matches;
}
export function updateSelectionIndicators(animate = true) {
  if (document.documentElement.classList.contains('plain-controls')) return;
  const changes = [];
  for (const group of document.querySelectorAll(".site-nav, .lesson-filters")) {
    if (group.classList.contains('is-swiping')) continue;
    if (!group.offsetWidth) continue;
    const button = group.querySelector('[aria-current="page"], [aria-pressed="true"]');
    if (!button) continue;
    const target = button.querySelector('.nav-icon') || button;
    const nested = target !== button;
    const skipAnimation =
      !animate || !motionEnabled() || !group.classList.contains('has-indicator');
    const x = button.offsetLeft + (nested ? target.offsetLeft : 0);
    const y = button.offsetTop + (nested ? target.offsetTop : 0);
    changes.push({group, skipAnimation, x, y, width:target.offsetWidth, height:target.offsetHeight});
  }
  for (const {group, skipAnimation, x, y, width, height} of changes) {
    if (skipAnimation) group.classList.add('no-selection-motion');
    group.style.setProperty('--selection-x', `${x}px`);
    group.style.setProperty('--selection-y', `${y}px`);
    group.style.setProperty('--selection-width', `${width}px`);
    group.style.setProperty('--selection-height', `${height}px`);
    group.classList.add('has-indicator');
  }
  if (changes.some(change => change.skipAnimation)) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      for (const {group, skipAnimation} of changes)
        if (skipAnimation) group.classList.remove('no-selection-motion');
    }));
  }
}
const hoverGroups = [
  [".lesson-filters", 'button'],
  ['.player-actions', 'button'],
  ['.segmented-control', 'button'],
  ['.data-buttons', 'button'],
];
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
function attachHover(group, itemSelector, surfaceSelector, signal) {
  if (group.querySelector(':scope > .hover-indicator')) return;
  const indicator = document.createElement('span');
  indicator.className = 'hover-indicator';
  indicator.setAttribute('aria-hidden', 'true');
  group.classList.add('hover-group');
  group.append(indicator);
  signal.addEventListener('abort', () => {
    indicator.remove();
    group.classList.remove('hover-group');
  });
  let active = null;
  function place(item, instant) {
    const surface = (surfaceSelector && item.querySelector(surfaceSelector)) || item;
    const box = group.getBoundingClientRect();
    const rect = surface.getBoundingClientRect();
    const radius = getComputedStyle(surface).borderTopLeftRadius;
    indicator.classList.toggle('is-placing', instant);
    indicator.style.setProperty('--hover-x', `${rect.left - box.left - group.clientLeft}px`);
    indicator.style.setProperty('--hover-y', `${rect.top - box.top - group.clientTop}px`);
    indicator.style.setProperty('--hover-width', `${rect.width}px`);
    indicator.style.setProperty('--hover-height', `${rect.height}px`);
    indicator.style.setProperty(
      '--hover-radius',
      parseFloat(radius) >= Math.min(rect.width, rect.height) / 2 ? '999px' : radius,
    );
    if (instant) {
      indicator.getBoundingClientRect();
      indicator.classList.remove('is-placing');
    }
  }
  function show(item) {
    if (item === active) return;
    const instant = !active || !motionEnabled();
    if (!active) {
      indicator.classList.add('is-placing');
      indicator.style.transition = 'none';
      place(item, true);
      indicator.getBoundingClientRect();
      indicator.style.transition = '';
    } else place(item, instant);
    active = item;
    indicator.classList.add('is-visible');
  }
  function hide() {
    active = null;
    indicator.classList.remove('is-visible', 'is-pressed');
  }
  group.addEventListener('pointerover', (event) => {
    if (event.pointerType !== 'mouse' || !finePointer.matches) return;
    const item = event.target.closest?.(itemSelector);
    if (!item || !group.contains(item) || item.disabled) return;
    show(item);
  }, { signal });
  group.addEventListener('pointerout', (event) => {
    if (event.relatedTarget && group.contains(event.relatedTarget)) {
      const item = event.relatedTarget.closest?.(itemSelector);
      if (item && group.contains(item)) return;
    }
    hide();
  }, { signal });
  group.addEventListener('pointerdown', () => {
    if (active) indicator.classList.add('is-pressed');
  }, { signal });
  group.addEventListener('pointerup', () => indicator.classList.remove('is-pressed'), { signal });
  group.addEventListener('click', () => {
    if (active) requestAnimationFrame(() => active && place(active, false));
  }, { signal });
  window.addEventListener('resize', hide, { signal });
  window.addEventListener('scroll', () => active && place(active, true), { passive: true, signal });
}
let hover;
export function setupHover(root = document) {
  if (document.documentElement.classList.contains('plain-controls')) {
    hover?.abort();
    hover = undefined;
    for (const group of root.querySelectorAll('.has-indicator')) group.classList.remove('has-indicator');
    return;
  }
  hover ||= new AbortController();
  for (const [selector, item, surface] of hoverGroups) {
    for (const group of root.querySelectorAll(selector)) attachHover(group, item, surface, hover.signal);
  }
}
export function setupMotion(readSetting) {
  readMotionSetting = readSetting;
  setupHover();
  window.addEventListener('ubichi:settings-change', () => setupHover());
  setupMaterialEffects(readSetting);
  let resizeFrame;
  window.addEventListener('resize', () => {
    if (resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      updateSelectionIndicators(false);
    });
  });
  reducedMotion.addEventListener('change', () => updateSelectionIndicators(false));
  document.fonts?.ready.then(() => updateSelectionIndicators(false));
}
