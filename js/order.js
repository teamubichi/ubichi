import { cancelRipples } from './effects.js';
import { buzz } from './haptics.js';
import { gamesScroller } from './scroll.js';
export function mergeLessonOrder(allIds, stored, visible) {
  const known = new Set(allIds);
  const ordered = [...new Set([...(Array.isArray(stored) ? stored : []), ...allIds])].filter(id => known.has(id));
  const moving = new Set(visible);
  let index = 0;
  return ordered.map(id => moving.has(id) ? visible[index++] : id);
}
export function setupLessonReorder(grid, allIds) {
  const { readStorage, saveStorage, updateSettings } = window.ubichiPreferences;
  let candidate, dragging, ghost, timer, scrollFrame, lastPoint;
  let blockClickUntil = 0;
  const settling = new WeakSet();
  const movements = new Map();
  const canAnimate = () => window.ubichiPreferences.getSettings().motion !== false && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  function animateArtwork(element, from, to, duration) {
    const art = element.querySelector(".lesson-art");
    if (!art) return;
    art.style.setProperty('--art-surface-duration', `${duration}ms`);
    art.style.setProperty('--art-surface-scale', canAnimate() ? String(from) : '1');
    art.getBoundingClientRect();
    art.style.setProperty('--art-surface-scale', canAnimate() ? String(to) : '1');
  }
  function settle(clone, card) {
    const reveal = () => { clone.remove(); card.classList.remove("lesson-drag-source"); settling.delete(card); };
    if (!canAnimate() || !clone.animate) { reveal(); return; }
    settling.add(card);
    clone.classList.add("lesson-drop-ghost");
    const from = clone.getBoundingClientRect(), to = card.getBoundingClientRect();
    animateArtwork(clone, 1.025, 1, 190);
    const animation = clone.animate([
      { transform: 'translate(0, 0)' },
      { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px)` },
    ], { duration: 190, easing: 'cubic-bezier(.2,.7,.25,1)', fill: 'forwards' });
    animation.finished.then(reveal, reveal);
  }
  function save() {
    const visible = [...grid.children].map(card => card.dataset.lessonId);
    saveStorage('ubichi:game-order', mergeLessonOrder(allIds(), readStorage('ubichi:game-order', []), visible));
    if (window.ubichiPreferences.getSettings().gameSort !== 'default') updateSettings({ gameSort: 'default' });
  }
  function begin() {
    if (!candidate) return;
    dragging = candidate;
    cancelRipples();
    grid.classList.add('is-reordering');
    const bounds = grid.getBoundingClientRect();
    const rect = dragging.card.getBoundingClientRect();
    dragging.index = [...grid.children].indexOf(dragging.card);
    dragging.slots = [...grid.children].map(card => {
      const box = card.getBoundingClientRect();
      return { left: box.left - bounds.left, top: box.top - bounds.top, width: box.width, height: box.height };
    });
    ghost = dragging.card.cloneNode(true);
    for (const ripple of ghost.querySelectorAll('.active-ripple')) ripple.remove();
    ghost.removeAttribute('id'); ghost.setAttribute('aria-hidden', 'true');
    ghost.classList.add("lesson-drag-ghost");
    ghost.inert = true;
    for (const element of [ghost, ...ghost.querySelectorAll('*')]) {
      element.classList.remove('press-feedback', 'is-loading-art');
      element.removeAttribute('id');
      element.style.removeProperty('transform');
    }
    ghost.style.width = `${rect.width}px`;
    ghost.style.height = `${rect.height}px`;
    ghost.style.left = `${rect.left}px`;
    ghost.style.top = `${rect.top}px`;
    document.body.append(ghost);
    if (canAnimate() && ghost.animate) ghost.animate([{ opacity: .85, filter: 'drop-shadow(0 0 0 #0000)' }, { opacity: 1, filter: 'drop-shadow(0 8px 14px #0004)' }], { duration: 170, easing: 'cubic-bezier(.2,.7,.25,1)' });
    animateArtwork(ghost, 1, 1.025, 170);
    dragging.card.classList.add("lesson-drag-source");
    buzz(14);
    grid.classList.add('is-reordering');
    dragging.card.setPointerCapture(dragging.pointerId);
    move(lastPoint);
  }
  function move(point) {
    if (!dragging || !point) return;
    const bounds = grid.getBoundingClientRect();
    const width = ghost.offsetWidth, height = ghost.offsetHeight;
    const left = Math.max(bounds.left, Math.min(point.x - dragging.offsetX, bounds.right - width));
    const top = Math.max(bounds.top, Math.min(point.y - dragging.offsetY, bounds.bottom - height));
    ghost.style.left = `${left}px`; ghost.style.top = `${top}px`;
    if (point.x < bounds.left || point.x > bounds.right || point.y < bounds.top || point.y > bounds.bottom) return;
    const x = point.x - bounds.left, y = point.y - bounds.top;
    let index = dragging.index, closest = Infinity;
    dragging.slots.forEach((slot, i) => {
      const distance = (x - slot.left - slot.width / 2) ** 2 + (y - slot.top - slot.height / 2) ** 2;
      if (distance < closest) { closest = distance; index = i; }
    });
    if (index === dragging.index) return;
    const slot = dragging.slots[index];
    if (x < slot.left + slot.width * .12 || x > slot.left + slot.width * .88 || y < slot.top + slot.height * .12 || y > slot.top + slot.height * .88) return;
    const cards = [...grid.children];
    const positions = canAnimate() ? new Map(cards.map(card => [card, card.getBoundingClientRect()])) : null;
    for (const animation of movements.values()) animation.cancel?.();
    movements.clear();
    const target = cards[index];
    grid.insertBefore(dragging.card, index < dragging.index ? target : target.nextSibling);
    dragging.index = index;
    buzz(4);
    if (positions) for (const [card, from] of positions) {
      if (card === dragging.card || !card.animate) continue;
      const to = card.getBoundingClientRect();
      if (from.left === to.left && from.top === to.top) continue;
      const animation = card.animate([
        { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` },
        { transform: 'translate(0, 0)' },
      ], { duration: 150, easing: 'cubic-bezier(.2,.7,.25,1)' });
      movements.set(card, animation);
      animation.finished.then(() => { if (movements.get(card) === animation) movements.delete(card); }, () => {});
    }
  }
  function autoScroll() {
    scrollFrame = 0;
    if (!dragging) return;
    const bounds = grid.getBoundingClientRect();
    const point = lastPoint;
    const viewport = gamesScroller();
    const box = viewport.getBoundingClientRect();
    const top = Math.max(0, box.top), bottom = Math.min(innerHeight, box.bottom);
    let scroll = 0;
    if (point.x >= bounds.left && point.x <= bounds.right) {
      const edge = 110;
      if (point.y > bottom - edge && bounds.bottom > bottom - 70) scroll = Math.ceil(18 * Math.min(1, (point.y - bottom + edge) / edge));
      if (point.y < top + edge && bounds.top < top + edge && viewport.scrollTop > 0) scroll = -Math.ceil(18 * Math.min(1, (top + edge - point.y) / edge));
    }
    if (scroll) viewport.scrollTop += scroll;
    move(point);
    if (scroll) scrollFrame = requestAnimationFrame(autoScroll);
  }
  function finish(cancelled = false) {
    clearTimeout(timer); cancelAnimationFrame(scrollFrame); scrollFrame = 0;
    if (dragging && !cancelled) move(lastPoint);
    const active = dragging;
    if (active) {
      const bounds = grid.getBoundingClientRect();
      const inside = lastPoint && lastPoint.x >= bounds.left && lastPoint.x <= bounds.right && lastPoint.y >= bounds.top && lastPoint.y <= bounds.bottom;
      for (const animation of movements.values()) animation.cancel?.();
      movements.clear();
      if (cancelled || !inside) for (const card of active.original) grid.append(card);
      if (active.card.hasPointerCapture(active.pointerId)) active.card.releasePointerCapture(active.pointerId);
      const droppingGhost = ghost;
      grid.classList.remove('is-reordering');
      blockClickUntil = performance.now() + 350;
      dragging = candidate = ghost = null;
      if (!cancelled && inside) save();
      if (droppingGhost) settle(droppingGhost, active.card);
    } else candidate = null;
  }
  grid.addEventListener('dragstart', event => event.preventDefault());
  grid.addEventListener('contextmenu', event => { if (dragging) event.preventDefault(); });
  grid.addEventListener('click', event => {
    if (performance.now() < blockClickUntil) { event.preventDefault(); event.stopImmediatePropagation(); }
  }, true);
  grid.addEventListener('pointerdown', event => {
    if (grid.hasAttribute('data-fixed') || event.button !== 0 || !event.isPrimary || event.target.closest('.favorite-button')) return;
    const card = event.target.closest(".lesson-card");
    if (!card || card.parentElement !== grid || settling.has(card)) return;
    const rect = card.getBoundingClientRect();
    candidate = { card, pointerId: event.pointerId, offsetX: event.clientX - rect.left, offsetY: event.clientY - rect.top, x: event.clientX, y: event.clientY, original: [...grid.children] };
    lastPoint = { x: event.clientX, y: event.clientY };
    timer = setTimeout(begin, 280);
  });
  window.addEventListener('pointermove', event => {
    if (!candidate || event.pointerId !== candidate.pointerId) return;
    lastPoint = { x: event.clientX, y: event.clientY };
    if (!dragging && Math.hypot(event.clientX - candidate.x, event.clientY - candidate.y) > 8) {
      clearTimeout(timer);
      if (event.pointerType === 'mouse') begin();
      else { candidate = null; return; }
    }
    if (dragging) { event.preventDefault(); if (!scrollFrame) scrollFrame = requestAnimationFrame(autoScroll); }
  }, { passive: false });
  window.addEventListener('touchmove', event => {
    if (dragging && event.cancelable) event.preventDefault();
  }, { passive: false });
  window.addEventListener('pointerup', event => { if (candidate?.pointerId === event.pointerId) finish(); });
  window.addEventListener('pointercancel', () => finish(true));
  window.addEventListener('blur', () => finish(true));
  window.addEventListener('ubichi:navigate', () => finish(true));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && dragging) { event.preventDefault(); finish(true); }
  });
  grid.addEventListener('keydown', event => {
    if (event.key === 'Escape' && dragging) { finish(true); return; }
    if (grid.hasAttribute('data-fixed') || !event.altKey || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    const card = event.target.closest(".lesson-card");
    if (!card) return;
    event.preventDefault();
    const cards = [...grid.children], index = cards.indexOf(card);
    const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[event.key];
    const target = cards[Math.max(0, Math.min(cards.length - 1, index + offset))];
    if (target !== card) { grid.insertBefore(card, offset < 0 ? target : target.nextSibling); save(); card.querySelector(".lesson-launch").focus(); }
  });
}

export { mergeLessonOrder as "merge\u0047ameOrder", setupLessonReorder as "setup\u0047ameReorder" };
