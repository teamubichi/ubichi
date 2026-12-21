import { pageOrder } from './pages.js';
import { buzz } from './haptics.js';
export function setupTrackpadNavigation({ getPage, navigate, busy = () => false, prepare = () => Promise.resolve(), drag, cancel = () => Promise.resolve(), frames = [], target = document, swipes = () => true }) {
  const documents = new WeakSet();
  let last = -Infinity, triggered = -Infinity, axis, distance = 0, locked = false;
  let peak = 0, previous = 0, fading = 0, lastDirection = 0, navigating = false, queued = 0;
  let live, waiting, resolving, touch, settling = false, lastInput = -Infinity, lastStart = -Infinity;
  const excluded = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="slider"], dialog, [popover], canvas, video, audio, .is-reordering, .site-nav';
  function nativeControl(node, doc) {
    if (doc.fullscreenElement || doc.pointerLockElement) return true;
    if (node?.closest?.(excluded) || doc.querySelector('dialog[open], .is-reordering')) return true;
    try { if (doc.querySelector('[popover]:popover-open')) return true; } catch {}
    const scroller = doc.scrollingElement;
    if (scroller && scroller.scrollWidth > scroller.clientWidth + 2) return true;
    for (let element = node; element && element !== doc.documentElement; element = element.parentElement) {
      if (!Number.isFinite(element.scrollWidth) || element.scrollWidth <= element.clientWidth + 2) continue;
      if (['auto', 'scroll', 'overlay'].includes(doc.defaultView.getComputedStyle(element).overflowX)) return true;
    }
    return false;
  }
  function wheel(event, doc) {
    if (event.defaultPrevented) return;
    const now = performance.now();
    const gap = now - last;
    last = now;
    const index = pageOrder.indexOf(getPage());
    if (index < 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.buttons) { axis = 'native'; return; }
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 800 : 1;
    const x = event.deltaX * scale, y = event.deltaY * scale;
    const magnitude = Math.abs(x), direction = Math.sign(x);
    const renewed = locked && now - triggered >= 180 && (
      (direction !== lastDirection && magnitude >= 8) ||
      (fading >= 2 && magnitude >= 6 && magnitude >= previous * 1.7)
    );
    if (gap > 100 || renewed) {
      axis = undefined; distance = 0; locked = false; peak = 0; fading = 0;
    }
    peak = Math.max(peak, magnitude);
    if (locked && magnitude < peak * .45) fading++; else if (!locked) fading = 0;
    previous = magnitude;
    if (!axis) {
      if (Math.max(Math.abs(x), Math.abs(y)) < 2) return;
      if (Math.abs(y) > Math.abs(x)) { axis = 'vertical'; return; }
      if (Math.abs(x) < Math.abs(y) * 1.5) return;
      axis = nativeControl(event.target, doc) ? 'native' : 'horizontal';
    }
    if (axis !== 'horizontal' || Math.abs(y) > Math.abs(x) * 1.5) return;
    if (locked) return;
    if (busy() && !navigating) { locked = true; triggered = now; lastDirection = direction; return; }
    distance += x;
    if (Math.abs(distance) < 36 || now - triggered < 180) return;
    locked = true; triggered = now; lastDirection = Math.sign(distance);
    move(lastDirection);
  }
  function move(direction) {
    const index = pageOrder.indexOf(getPage());
    if (index < 0) return;
    const next = pageOrder[index + direction];
    if (!next) return;
    if (navigating) { if (!queued) queued = direction; return; }
    const result = navigate(next);
    if (!result?.then) return;
    navigating = true;
    result.then(() => {
      navigating = false;
      const pending = queued; queued = 0;
      if (pending) move(pending);
    }, () => { navigating = false; queued = 0; });
  }
  function preview(gesture) {
    if (!gesture.valid || gesture.blocked) return;
    if (settling || (resolving && resolving !== gesture)) { if (!waiting) waiting = gesture; return; }
    if (!gesture.started) {
      if (busy()) { gesture.blocked = true; if (gesture.released) settle(gesture); return; }
      gesture.started = true; gesture.from = getPage();
    }
    if (getPage() !== gesture.from) { gesture.blocked = true; settle(gesture); return; }
    const direction = Math.sign(gesture.distance);
    const page = pageOrder[pageOrder.indexOf(gesture.from) + direction];
    if (!direction || !page || page === gesture.from) {
      if (gesture.page) drag(gesture.page, 0);
      if (gesture.released) settle(gesture);
      return;
    }
    if (gesture.page !== page) {
      if (gesture.page) drag(gesture.page, 0);
      gesture.page = page; gesture.ready = false;
      const version = ++gesture.version;
      Promise.resolve().then(() => prepare(page)).then(() => {
        if (!gesture.valid || gesture.version !== version) return;
        gesture.ready = true;
        preview(gesture);
      }, () => { gesture.blocked = true; settle(gesture); });
      return;
    }
    if (!gesture.ready) return;
    drag(page, Math.abs(gesture.distance));
    if (gesture.released) settle(gesture);
  }
  function settle(gesture) {
    if (!gesture.valid) return;
    gesture.valid = false; clearTimeout(gesture.timer);
    if (resolving === gesture) resolving = undefined;
    const width = Math.max(1, target.documentElement.clientWidth);
    const direction = Math.sign(gesture.distance);
    const page = pageOrder[pageOrder.indexOf(gesture.from) + direction];
    const distance = Math.abs(gesture.distance);
    const forward = gesture.velocity * direction;
    const commit = !gesture.blocked && getPage() === gesture.from && page && page !== gesture.from && (
      distance >= width * .55 || (gesture.pullback < 16 && (
        (distance >= Math.min(180, width * .22) && forward >= -.15) || (distance >= 40 && forward >= .55)
      ))
    );
    settling = true;
    if (commit) buzz(10);
    let result;
    try { result = commit ? navigate(page) : cancel(); } catch { result = cancel(); }
    Promise.resolve(result).then(complete, complete);
    function complete() {
      settling = false;
      const next = waiting; waiting = undefined;
      if (next?.valid) preview(next);
    }
  }
  function release(gesture) {
    if (gesture.released || !gesture.valid) return;
    gesture.released = true; clearTimeout(gesture.timer);
    if (waiting === gesture && (settling || resolving)) return;
    if (!gesture.started || gesture.blocked || !gesture.page) { settle(gesture); return; }
    if (gesture.ready) settle(gesture); else resolving = gesture;
  }
  function directWheel(event, doc) {
    if (event.defaultPrevented) return;
    const now = performance.now(), gap = now - lastInput;
    lastInput = now;
    if (pageOrder.indexOf(getPage()) < 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.buttons) {
      if (live?.valid && !live.released) { live.blocked = true; release(live); }
      return;
    }
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 800 : 1;
    const x = event.deltaX * scale, y = event.deltaY * scale;
    const magnitude = Math.abs(x);
    const renewed = live?.released && now - lastStart >= 180 && (
      (Math.sign(x) !== Math.sign(live.distance) && magnitude >= 8) ||
      (live.fading >= 2 && magnitude >= 6 && magnitude >= live.previous * 1.7)
    );
    if (!live || (gap > 100 && (!live.released || now - lastStart >= 180)) || renewed) {
      if (live && !live.released) release(live);
      if (waiting && (settling || resolving)) return;
      live = { valid: true, distance: 0, velocity: 0, pullback: 0, peak: 0, fading: 0, previous: 0, last: now - 16, version: 0 };
    }
    const gesture = live;
    gesture.peak = Math.max(gesture.peak, magnitude);
    if (magnitude < gesture.peak * .45) gesture.fading++;
    gesture.previous = magnitude;
    if (gesture.released || !gesture.valid) return;
    if (!gesture.axis) {
      if (Math.max(magnitude, Math.abs(y)) < 2) return;
      if (Math.abs(y) > magnitude) { gesture.axis = 'native'; return; }
      if (magnitude < Math.abs(y) * 1.5) return;
      gesture.axis = nativeControl(event.target, doc) ? 'native' : 'horizontal';
      if (gesture.axis === 'horizontal') lastStart = now;
    }
    if (gesture.axis !== 'horizontal' || Math.abs(y) > magnitude * 1.5) return;
    const elapsed = Math.max(8, Math.min(80, now - gesture.last));
    gesture.last = now;
    gesture.velocity = gesture.velocity * .45 + x / elapsed * .55;
    const width = Math.max(1, target.documentElement.clientWidth);
    gesture.distance = Math.max(-width, Math.min(width, gesture.distance + x));
    gesture.pullback = Math.sign(x) !== Math.sign(gesture.distance) ? gesture.pullback + magnitude : 0;
    clearTimeout(gesture.timer); gesture.timer = setTimeout(() => release(gesture), 80);
    preview(gesture);
  }
  function touchStart(event, doc) {
    touch = undefined;
    if (!drag || !swipes() || event.touches.length !== 1) return;
    const point = event.touches[0];
    const edge = Math.max(1, doc.documentElement.clientWidth);
    if (point.clientX < 24 || point.clientX > edge - 24) return;
    touch = { x: point.clientX, y: point.clientY, last: point.clientX, time: performance.now(), node: event.target, doc };
  }
  function touchMove(event) {
    if (!touch) return;
    if (event.touches.length !== 1) return touchEnd();
    const point = event.touches[0], now = performance.now();
    if (!touch.gesture) {
      const dx = point.clientX - touch.x, dy = point.clientY - touch.y;
      if (Math.hypot(dx, dy) < 10) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.2 || pageOrder.indexOf(getPage()) < 0 || nativeControl(touch.node, touch.doc) || (waiting && (settling || resolving))) {
        touch = undefined;
        return;
      }
      touch.gesture = { valid: true, distance: 0, velocity: 0, pullback: 0, version: 0 };
    }
    if (event.cancelable) event.preventDefault();
    const gesture = touch.gesture;
    if (!gesture.valid || gesture.released) return;
    const step = touch.last - point.clientX;
    const elapsed = Math.max(8, Math.min(80, now - touch.time));
    touch.last = point.clientX;
    touch.time = now;
    if (!step) return;
    gesture.moved = now;
    const width = Math.max(1, target.documentElement.clientWidth);
    gesture.velocity = gesture.velocity * .45 + step / elapsed * .55;
    gesture.distance = Math.max(-width, Math.min(width, gesture.distance + step));
    gesture.pullback = Math.sign(step) !== Math.sign(gesture.distance) ? gesture.pullback + Math.abs(step) : 0;
    preview(gesture);
  }
  function touchEnd() {
    const gesture = touch?.gesture;
    touch = undefined;
    if (!gesture) return;
    if (performance.now() - (gesture.moved || 0) > 120) gesture.velocity = 0;
    release(gesture);
  }
  function connectFrame(frame) {
    try { if (frame.contentDocument) connectDocument(frame.contentDocument, true); } catch {}
  }
  function connectDocument(doc, nested = false) {
    if (documents.has(doc)) return;
    documents.add(doc);
    doc.addEventListener('wheel', event => drag ? directWheel(event, doc) : wheel(event, doc), { passive: true });
    doc.addEventListener('touchstart', event => touchStart(event, doc), { passive: true });
    doc.addEventListener('touchmove', touchMove, { passive: false });
    doc.addEventListener('touchend', touchEnd);
    doc.addEventListener('touchcancel', touchEnd);
    if (!nested) return;
    doc.documentElement.style.overscrollBehaviorX = 'none';
    doc.addEventListener('load', event => {
      if (['IFRAME', 'FRAME'].includes(event.target?.tagName)) connectFrame(event.target);
    }, true);
    for (const frame of doc.querySelectorAll('iframe, frame')) connectFrame(frame);
  }
  connectDocument(target);
  const abort = () => {
    for (const gesture of [live, waiting, resolving, touch?.gesture]) if (gesture) { gesture.valid = false; clearTimeout(gesture.timer); }
    touch = undefined;
    waiting = resolving = undefined;
    if (drag) cancel();
  };
  target.addEventListener('visibilitychange', () => { if (target.hidden) abort(); });
  target.defaultView?.addEventListener?.('blur', abort);
  for (const frame of frames) {
    frame.addEventListener('load', () => connectFrame(frame));
    connectFrame(frame);
  }
}
