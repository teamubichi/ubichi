export const pageOrder = ['home', "lessons", 'science', 'settings'];
export function setupPageTransitions(readSettings, createIndicator = () => undefined) {
  const root = document.documentElement;
  const pages = new Map(pageOrder.map(page => [page, document.getElementById('view-' + page)]));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let current, finish, tracking;
  const enabled = () => readSettings().motion !== false && !reduced.matches && !document.hidden;
  function session(from, to) {
    const source = pages.get(from), target = pages.get(to);
    const direction = Math.sign(pageOrder.indexOf(to) - pageOrder.indexOf(from));
    const originals = [source, target].map(node => ({ node, transform: node.style.transform, inert: node.inert }));
    const aria = source.getAttribute('aria-hidden');
    for (const { node } of originals) {
      node.inert = true; node.hidden = false; node.classList.add('page-sliding');
    }
    const scroll = target.scrollTop; target.scrollTop = 0;
    const indicator = createIndicator(from, to);
    root.classList.add('is-page-sliding'); source.setAttribute('aria-hidden', 'true');
    let progress = 0, frame, animations = [], done = false, commit = false, resolve;
    const finished = new Promise(complete => { resolve = complete; });
    const transform = (outgoing, value) => 'translate3d(' + direction * (outgoing ? -value : 1 - value) * 100 + '%, 0, 0)';
    function paint() {
      frame = undefined;
      source.style.transform = transform(true, progress);
      target.style.transform = transform(false, progress);
      indicator?.update(progress);
    }
    function complete() {
      if (done) return;
      done = true; cancelAnimationFrame(frame);
      for (const animation of animations) animation.cancel();
      for (const item of originals) {
        item.node.style.transform = item.transform; item.node.inert = item.inert;
        item.node.classList.remove('page-sliding');
      }
      source.hidden = commit; target.hidden = !commit;
      if (!commit) target.scrollTop = scroll;
      if (aria === null) source.removeAttribute('aria-hidden'); else source.setAttribute('aria-hidden', aria);
      root.classList.remove('is-page-sliding');
      indicator?.complete(commit);
      if (finish === complete) finish = undefined;
      if (tracking?.complete === complete) tracking = undefined;
      resolve();
    }
    function update(value) {
      if (done) return;
      progress = Math.max(0, Math.min(1, value));
      if (frame === undefined) frame = requestAnimationFrame(paint);
    }
    function run(end, duration, warm = false) {
      commit = end === 1;
      cancelAnimationFrame(frame); paint();
      const start = () => {
        if (done) return;
        const options = { duration, easing: 'cubic-bezier(.22, .6, .25, 1)', fill: 'both' };
        try {
          animations.push(source.animate([{ transform: transform(true, progress) }, { transform: transform(true, end) }], options));
          animations.push(target.animate([{ transform: transform(false, progress) }, { transform: transform(false, end) }], options));
          const selection = indicator?.run(progress, end, options);
          if (selection) animations.push(selection);
          Promise.all(animations.map(animation => animation.finished)).then(complete, complete);
        } catch {
          for (const animation of animations) animation.finished.catch(() => {});
          complete();
        }
      };
      if (warm) frame = requestAnimationFrame(() => { frame = requestAnimationFrame(start); });
      else start();
      return finished;
    }
    paint(); finish = complete;
    return { from, to, direction, update, run, complete, get progress() { return progress; } };
  }
  function change(page, render) {
    if (tracking?.to === page && tracking.from === current) {
      const active = tracking; tracking = undefined;
      render(); current = page;
      pages.get(active.from).hidden = false; pages.get(page).hidden = false;
      return active.run(1, Math.round(140 + (1 - active.progress) * 100));
    }
    finish?.();
    const source = pages.get(current), target = pages.get(page);
    const from = current;
    const animate = source && target && source !== target && enabled() && typeof target.animate === 'function';
    render(); current = page;
    if (!animate) return Promise.resolve();
    return session(from, page).run(1, 300, true);
  }
  function drag(page, distance) {
    const source = pages.get(current), target = pages.get(page);
    if (!source || !target || source === target || !enabled() || typeof target.animate !== 'function') return false;
    if (finish && !tracking) return false;
    if (tracking?.to !== page) { tracking?.complete(); tracking = session(current, page); }
    tracking.update(distance / Math.max(1, root.clientWidth));
    return true;
  }
  function cancelDrag() {
    if (!tracking) return Promise.resolve();
    const active = tracking; tracking = undefined;
    return active.run(0, Math.round(140 + active.progress * 80));
  }
  window.addEventListener('resize', () => finish?.());
  document.addEventListener('visibilitychange', () => { if (document.hidden) finish?.(); });
  reduced.addEventListener('change', () => { if (reduced.matches) finish?.(); });
  window.addEventListener('ubichi:settings-change', () => { if (readSettings().motion === false) finish?.(); });
  return { change, drag, cancelDrag, get running() { return Boolean(finish); } };
}
