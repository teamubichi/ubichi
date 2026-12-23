export function gamesScroller() {
  return document.documentElement.dataset.theme === 'windows7' ? document.querySelector('.games-content') : document.getElementById('view-lessons');
}
function scrollerFor(event) {
  for (let node = event.target; node instanceof Element && node !== document.documentElement; node = node.parentElement) {
    if (node.scrollHeight > node.clientHeight + 1) {
      const style = getComputedStyle(node);
      if (/auto|scroll/.test(style.overflowY)) {
        const room = event.deltaY < 0 ? node.scrollTop > 0 : node.scrollTop < node.scrollHeight - node.clientHeight - 1;
        if (room || style.overscrollBehaviorY !== 'auto') return room ? node : null;
      }
    }
    if (node.matches('dialog, [popover], select, textarea')) return null;
  }
  return null;
}
export function setupSmoothScroll(getSettings) {
  let scroller, target, position, last, frame, trackpad = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function stop() {
    cancelAnimationFrame(frame);
    scroller = undefined;
  }
  function step(now) {
    if (Math.abs(scroller.scrollTop - position) > 2) { stop(); return; }
    target = Math.max(0, Math.min(target, scroller.scrollHeight - scroller.clientHeight));
    const next = position + (target - position) * (1 - Math.exp(-Math.min(50, Math.max(1, now - last)) / 90));
    last = now;
    position = Math.abs(target - next) < .5 ? target : next;
    scroller.scrollTop = position;
    if (position === target) stop();
    else frame = requestAnimationFrame(step);
  }
  window.addEventListener('wheel', event => {
    const lines = event.deltaMode === 1;
    const notch = Math.abs(event.wheelDeltaY || 0);
    if (!lines && event.deltaMode !== 2 && (notch < 120 || notch % 120)) { trackpad = event.timeStamp; stop(); return; }
    if (event.defaultPrevented || !event.cancelable || event.ctrlKey || event.shiftKey || event.metaKey || event.altKey || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    if (event.timeStamp - trackpad < 400 || getSettings().motion === false || reduced.matches) return;
    const next = scroller && scroller.contains(event.target) && Math.sign(target - position) === Math.sign(event.deltaY) ? scroller : scrollerFor(event);
    if (!next) return;
    event.preventDefault();
    const distance = event.deltaY * (lines ? 100 / 3 : event.deltaMode === 2 ? next.clientHeight * .9 : 1);
    const moving = next === scroller && Math.sign(target - position) === Math.sign(distance);
    if (!moving) {
      stop();
      scroller = next;
      target = position = scroller.scrollTop;
      last = performance.now();
      frame = requestAnimationFrame(step);
    }
    target += distance;
  }, { passive: false });
  for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, stop, { capture: true, passive: true });
  return {
    update() {},
    reset() {
      stop();
      const page = document.getElementById(`view-${document.documentElement.dataset.page}`);
      if (page) { page.scrollTop = 0; page.scrollLeft = 0; }
      else window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    },
  };
}
