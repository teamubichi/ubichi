const shapes = 'm37.4 24.7 .5 .7 .8 .9 .8 1.0 .6 1.0-.1 .8-.0 .1-.6 .7-1.1 .5-1.3 .3-1.0 .2-.9 .4-.7 1.1 .1 1.0 .1 1.1 .0 1.2-.2 1.1-.4 .5-.3 .2-.8 .2-1.2-.4-1.2-.4-1.0-.5-.8-.1-1.3 .5-.5 .8-.6 .9-.6 1.0-.8 .8-.8 .2-.1-.0-.9-.3-.8-1.0-.6-1.0-.6-.9-.5-.7-1.3-.3-.9 .2-.9 .4-1.2 .5-1.2 .3-.8-.3-.0-.1-.6-.6-.1-1.2 .1-1.2 .0-1.1 .0-.9-.7-1.1-.9-.3-1.1-.3-1.2-.3-1.1-.4-.5-.8-.0 .0-.1-.9 .6-1.0 .8-.9 .8-.9 .5-.7-.0-1.4-.5-.7-.8-.9-.8-.9-.6-1.0 .1-.9 .0-.0 .5-.8 1.1-.4 1.2-.3 1.1-.3 .9-.3 .7-1.1 .0-.9-.0-1.1-.1-1.2 .1-1.2 .6-.6 .0-.1 .8-.3 1.2 .3 1.2 .5 .9 .4 .9 .2 1.3-.3 .5-.7 .6-.9 .6-1.0 .8-1.0 .9-.3 .1 .0 .8 .2 .8 .8 .6 1.0 .6 .9 .5 .8 1.3 .5 .8-.1 1.0-.5 1.2-.4 1.2-.4 .8 .2 .3 .2 .4 .5 .2 1.1-.0 1.2-.1 1.1-.1 1.0 .7 1.1 .9 .4 1.0 .2 1.3 .3 1.1 .5 .6 .7 .0 .1 .1 .8-.5 1.0-.9 1.0-.8 .9-.5 .7 z;m39.9 24.0-.3 .8-.4 .8-.3 .8-.2 1.5 .1 .9 .1 .9-.1 .9-.2 .8-.3 .8-.2 .4-.3 .4-.5 .7-.7 .5-.8 .4-.8 .4-.8 .4-1.2 1.0-.5 .7-.5 .8-.6 .6-.6 .6-.8 .4-.4 .2-.5 .1-.9 .2-.8-.0-.9-.2-.9-.3-.8-.1-1.6-.1-.8 .2-.9 .3-.9 .2-.8-.0-.9-.2-.5-.1-.4-.2-.8-.4-.6-.5-.6-.7-.5-.8-.5-.7-1.2-1.0-.7-.4-.9-.4-.8-.4-.6-.5-.6-.7-.3-.4-.2-.4-.3-.8-.2-.8-.1-.9 .1-.9 .1-.9-.2-1.5-.3-.8-.4-.8-.3-.8-.2-.8-.1-.9 .1-.7-.0-.2 .2-.8 .4-.8 .5-.7 .6-.6 .7-.7 .5-.6 .6-1.3 .3-.9 .2-.8 .3-.8 .5-.7 .5-.6 .2-.2 .5-.4 .8-.4 .8-.3 .8-.2 .9-.0 .8-.1 1.4-.5 .7-.4 .7-.5 .7-.5 .8-.3 .8-.2 .9-.1 .0-.0 .8 .1 .9 .2 .8 .3 .7 .5 .7 .5 .7 .4 1.4 .5 .8 .1 .9 .0 .9 .2 .8 .3 .7 .4 .5 .4 .2 .1 .5 .7 .5 .7 .3 .8 .2 .8 .3 .9 .6 1.3 .5 .6 .7 .7 .6 .6 .5 .7 .4 .8 .2 .8 .0 .2 .1 .7-.1 .9 z;m38.9 24.2-.2 .8-.2 .7-.3 .8-.2 .8-.3 .7-.2 .8-.3 .8-.2 .7-.3 .8-.2 .8-.3 .7-.2 .8-.4 1.0-.4 .8-.4 .8-.6 .6-.7 .5 .0 .1-.7 .4-.8 .3-.8 .3-.9 .1-1.1-.0-.8-.0-.8-.0-.8-.0-.8-.0-.8-.0-.8-.0-.8-.0-.8-.0-.8-.0-.8-.0-.8-.0-.8-.0-.8-.0-1.1-.0-.9-.1-.8-.3-.8-.3-.7-.5-.1 .0-.6-.5-.6-.7-.4-.7-.4-.8-.4-1.0-.2-.8-.3-.7-.2-.8-.3-.8-.2-.7-.3-.8-.2-.8-.3-.7-.2-.8-.3-.7-.2-.8-.3-.8-.2-.7-.3-1.1-.2-.9-.0-.8 .0-.9 .2-.8 .1-.1 .3-.7 .4-.8 .6-.6 .6-.6 .9-.7 .6-.5 .7-.4 .6-.5 .7-.5 .6-.4 .7-.5 .6-.5 .7-.5 .6-.4 .7-.5 .6-.5 .7-.4 .6-.5 .9-.7 .8-.4 .8-.3 .8-.2 .8-.0 .1-.0 .9 .0 .8 .2 .8 .3 .8 .4 .9 .7 .6 .5 .7 .4 .6 .5 .7 .5 .6 .4 .7 .5 .6 .5 .7 .5 .6 .4 .7 .5 .6 .5 .7 .4 .6 .5 .9 .7 .6 .6 .6 .7 .4 .7 .3 .7 .0 .1 .2 .8 .1 .9-.0 .9-.2 .8-.3 1.1 z;m39.6 24.0-.1 .8-.3 .8-.2 .8-.3 .7-.3 .8-.4 .7-.4 .7-.5 .6-.4 .6-.6 .6-.6 .6-.4 .4-.6 .6-.4 .5-.9 .8-.5 .5-.6 .6-.4 .4-.7 .7-.5 .5-.6 .4-.7 .5-.6 .4-.7 .4-.7 .3-.8 .3-.8 .3-.8 .2-.8 .1-.8 .1-.8 .1-.9 .0-.8-.0-.9-.1-.8-.2-.8-.2-.9-.2-.8-.3-.8-.4-.8-.4-.7-.5-.7-.5-.7-.5-.6-.6-.1-.1-.5-.6-.6-.7-.5-.7-.5-.8-.4-.7-.4-.8-.3-.8-.2-.8-.2-.9-.2-.8-.1-.9 .0-.8 .0-.9 .1-.8 .1-.8 .1-.8 .3-.8 .2-.8 .3-.7 .4-.8 .3-.7 .5-.6 .4-.7 .4-.5 .6-.6 .6-.7 .4-.4 .6-.6 .5-.4 .8-.9 .5-.5 .6-.6 .4-.4 .7-.7 .5-.5 .6-.4 .7-.5 .6-.4 .7-.4 .7-.3 .8-.3 .8-.3 .8-.2 .8-.1 .8-.1 .8-.1 .9-.0 .8 .0 .9 .1 .8 .2 .8 .2 .9 .2 .8 .4 .8 .3 .8 .4 .7 .5 .7 .5 .7 .5 .6 .7 .1-.0 .5 .6 .6 .7 .5 .7 .5 .8 .4 .7 .3 .8 .4 .8 .2 .8 .2 .9 .2 .8 .1 .9 .0 .8-.0 .8-.1 .9 z;m40.0 24.0-.1 .8-.5 .8-.6 .8-.6 .6-.6 .7-.5 .6-.7 1.2-.1 .7-.1 .8-.0 .9-.1 .9-.1 .9-.2 .9-.5 .7-.0 .0-.7 .5-.9 .2-.9 .1-.9 .1-.8 .0-.8 .1-.8 .1-1.2 .7-.6 .5-.7 .6-.6 .6-.8 .6-.8 .5-.8 .1-.0 .0-.8-.1-.8-.5-.8-.6-.6-.6-.7-.6-.6-.5-1.2-.7-.7-.1-.8-.1-.9-.0-.9-.1-.9-.1-.9-.2-.7-.5-.0 .0-.5-.7-.2-.9-.1-.9-.1-.9-.0-.8-.1-.8-.1-.8-.7-1.2-.5-.6-.6-.7-.6-.6-.6-.8-.5-.8-.1-.8-.0-.0 .1-.8 .5-.8 .6-.8 .6-.6 .6-.7 .5-.6 .7-1.2 .1-.7 .1-.8 .0-.9 .1-.9 .1-.9 .2-.9 .5-.7-.0-.0 .7-.5 .9-.2 .9-.1 .9-.1 .8-.0 .8-.1 .8-.1 1.2-.7 .6-.5 .7-.6 .6-.6 .8-.6 .8-.5 .8-.1 .0-.0 .8 .1 .8 .5 .8 .6 .6 .6 .7 .6 .6 .5 1.2 .7 .7 .1 .8 .1 .9 .0 .9 .1 .9 .1 .9 .2 .7 .5 .0-.0 .5 .7 .2 .9 .1 .9 .1 .9 .0 .8 .1 .8 .1 .8 .7 1.2 .5 .6 .6 .7 .6 .6 .6 .8 .5 .8 .1 .8 z;m36.9 24.6 .1 .7 .2 .8 .2 .7 .4 .9 .4 .9 .2 .9 .1 1.0 .1 .9-.1 .9-.3 .9-.3 .9-.4 .8-.5 .8-.6 .6-.1 .1-.6 .6-.8 .5-.8 .4-.9 .3-.9 .3-.9 .1-.9-.1-1.0-.1-.9-.2-.9-.4-.9-.4-.7-.2-.8-.2-.7-.1-1.2 .0-.7 .1-.8 .2-.7 .2-.9 .4-.9 .4-.9 .2-1.0 .1-.9 .1-.9-.1-.9-.3-.9-.3-.8-.4-.8-.5-.6-.6-.1-.1-.6-.6-.5-.8-.4-.8-.3-.9-.3-.9-.1-.9 .1-.9 .1-1.0 .2-.9 .4-.9 .4-.9 .2-.7 .2-.8 .1-.7-.0-1.2-.1-.7-.2-.8-.2-.7-.4-.9-.4-.9-.2-.9-.1-1.0-.1-.9 .1-.9 .3-.9 .3-.9 .4-.8 .5-.8 .6-.6 .1-.1 .6-.6 .8-.5 .8-.4 .9-.3 .9-.3 .9-.1 .9 .1 1.0 .1 .9 .2 .9 .4 .9 .4 .7 .2 .8 .2 .7 .1 1.2-.0 .7-.1 .8-.2 .7-.2 .9-.4 .9-.4 .9-.2 1.0-.1 .9-.1 .9 .1 .9 .3 .9 .3 .8 .4 .8 .5 .6 .6 .1 .1 .6 .6 .5 .8 .4 .8 .3 .9 .3 .9 .1 .9-.1 .9-.1 1.0-.2 .9-.4 .9-.4 .9-.2 .7-.2 .8-.1 .7 z;m37.7 24.0-.3 .7-.4 .7-.3 .6-.3 .7-.4 .6-.3 .5-.4 .6-.4 .5-.4 .5-.4 .5-.4 .5-.4 .5-.3 .4-.5 .4-.8 .8-.4 .5-.4 .3-.5 .4-.5 .4-.5 .4-.5 .4-.5 .4-.6 .4-.5 .3-.6 .4-.7 .3-.6 .3-.7 .4-.7 .3-.7 .2-.7 .3-.9 .3-.8 .2-.8 .1-.9 .1-1.0 .1-.9-.0-.9-.1-.9-.1-.9-.3-.9-.3-.8-.4-.8-.6-.7-.6-.0 .0-.6-.7-.6-.8-.4-.8-.3-.9-.3-.9-.1-.9-.1-.9 .0-.9 .1-1.0 .1-.9 .1-.8 .2-.8 .3-.9 .3-.7 .2-.7 .3-.7 .4-.7 .3-.6 .3-.7 .4-.6 .3-.5 .4-.6 .4-.5 .4-.5 .4-.5 .4-.5 .4-.5 .3-.4 .5-.4 .8-.8 .4-.5 .4-.3 .5-.4 .5-.4 .5-.4 .5-.4 .5-.4 .6-.4 .5-.3 .6-.4 .7-.3 .6-.3 .7-.4 .7-.3 .7-.2 .7-.3 .9-.3 .8-.2 .8-.1 .9-.1 1.0-.1 .9 .0 .9 .1 .9 .1 .9 .3 .9 .3 .8 .4 .8 .6 .7 .6-.0 .0 .6 .7 .6 .8 .4 .8 .3 .9 .3 .9 .1 .9 .1 .9-.0 .9-.1 1.0-.1 .9-.1 .8-.2 .8-.3 .9-.3 .7 z;m37.4 24.7 .5 .7 .8 .9 .8 1.0 .6 1.0-.1 .8-.0 .1-.6 .7-1.1 .5-1.3 .3-1.0 .2-.9 .4-.7 1.1 .1 1.0 .1 1.1 .0 1.2-.2 1.1-.4 .5-.3 .2-.8 .2-1.2-.4-1.2-.4-1.0-.5-.8-.1-1.3 .5-.5 .8-.6 .9-.6 1.0-.8 .8-.8 .2-.1-.0-.9-.3-.8-1.0-.6-1.0-.6-.9-.5-.7-1.3-.3-.9 .2-.9 .4-1.2 .5-1.2 .3-.8-.3-.0-.1-.6-.6-.1-1.2 .1-1.2 .0-1.1 .0-.9-.7-1.1-.9-.3-1.1-.3-1.2-.3-1.1-.4-.5-.8-.0 .0-.1-.9 .6-1.0 .8-.9 .8-.9 .5-.7-.0-1.4-.5-.7-.8-.9-.8-.9-.6-1.0 .1-.9 .0-.0 .5-.8 1.1-.4 1.2-.3 1.1-.3 .9-.3 .7-1.1 .0-.9-.0-1.1-.1-1.2 .1-1.2 .6-.6 .0-.1 .8-.3 1.2 .3 1.2 .5 .9 .4 .9 .2 1.3-.3 .5-.7 .6-.9 .6-1.0 .8-1.0 .9-.3 .1 .0 .8 .2 .8 .8 .6 1.0 .6 .9 .5 .8 1.3 .5 .8-.1 1.0-.5 1.2-.4 1.2-.4 .8 .2 .3 .2 .4 .5 .2 1.1-.0 1.2-.1 1.1-.1 1.0 .7 1.1 .9 .4 1.0 .2 1.3 .3 1.1 .5 .6 .7 .0 .1 .1 .8-.5 1.0-.9 1.0-.8 .9-.5 .7 z';
const timing = 'dur="5s" repeatCount="indefinite" calcMode="spline" keyTimes="0;.14;.29;.43;.57;.71;.86;1" keySplines=".5 .2 0 .8;.5 .2 0 .8;.5 .2 0 .8;.5 .2 0 .8;.5 .2 0 .8;.5 .2 0 .8;.5 .2 0 .8"';
const spin = '0 24 24;154 24 24;309 24 24;463 24 24;617 24 24;771 24 24;926 24 24;1080 24 24';
const morphing = attributes => `<path ${attributes} d="${shapes.split(';')[0]}"><animate attributeName="d" ${timing} values="${shapes}"/><animateTransform attributeName="transform" type="rotate" ${timing} values="${spin}"/></path>`;
let shapeCount = 0;

export function loadingShape() {
  return `<svg viewBox="0 0 48 48" aria-hidden="true">${morphing('fill="currentColor"')}</svg>`;
}

function stillMotion() {
  return document.documentElement.classList.contains('reduce-motion')
    || document.body?.classList.contains('reduce-motion')
    || matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function wavePath(from, to, phase, amplitude) {
  if (to <= from) return '';
  const height = x => {
    const edge = Math.min(1, (x - from) / 12, (to - x) / 12);
    return 6 + Math.sin(x * .157 - phase) * amplitude * edge * edge * (3 - 2 * edge);
  };
  let path = `M${from.toFixed(2)} 6`;
  for (let x = from + 1; x < to; x += 1) path += `L${x.toFixed(2)} ${height(x).toFixed(2)}`;
  return path + `L${to.toFixed(2)} 6`;
}

export function createLoader(element, lesson, { skip, retry, skipId } = {}) {
  element.ubichiDisposeLoader?.();
  clearTimeout(element.ubichiHideTimer);
  element.classList.add('lesson-loader');
  element.classList.remove('has-error', 'is-leaving');
  element.setAttribute('role', 'status');
  const clip = 'loading-shape-' + ++shapeCount;
  element.innerHTML = `
    <svg class="loading-art" viewBox="7 7 34 34" aria-hidden="true">
      <clipPath id="${clip}">${morphing('')}</clipPath>
      <g clip-path="url(#${clip})"><rect x="7" y="7" width="34" height="34"/><image x="7" y="7" width="34" height="34" preserveAspectRatio="xMidYMid slice"/></g>
    </svg>
    <span class="loading-spinner marquee" role="progressbar" aria-label="Loading" aria-valuemin="0" aria-valuemax="100"><div></div></span>
    <h2 class="loading-name"></h2>
    <svg class="loading-wave is-indeterminate" viewBox="0 0 240 12" aria-hidden="true">
      <path class="wave-track"/><path class="wave-track"/><path class="wave-fill"/><circle cx="238" cy="6" r="2"/>
    </svg>
    <p class="loading-status" aria-live="polite">Loading</p>
    <div class="loading-actions">
      <button type="button" class="loading-retry" hidden>Retry</button>
      <button type="button" class="loading-skip" hidden>Skip</button>
    </div>`;
  element.querySelector('.loading-name').textContent = lesson.name;
  const art = element.querySelector('.loading-art');
  const picture = art.querySelector('image');
  picture.addEventListener('error', () => { picture.remove(); art.classList.add('is-plain'); }, { once: true });
  if (lesson.cover) picture.setAttribute('href', lesson.cover);
  else {
    picture.remove();
    art.classList.add('is-plain');
  }
  const status = element.querySelector('.loading-status');
  const spinner = element.querySelector('.loading-spinner');
  const wave = element.querySelector('.loading-wave');
  const [trackStart, trackEnd, fill] = wave.querySelectorAll('path');
  const skipButton = element.querySelector('.loading-skip');
  const retryButton = element.querySelector('.loading-retry');
  if (skipId) skipButton.id = skipId;
  skipButton.addEventListener('click', () => skip?.());
  retryButton.addEventListener('click', () => retry?.());
  let active = true;
  let target;
  let shown = 0;
  let frame = 0;
  const started = performance.now();
  let previous = started;
  const still = stillMotion();
  const plain = document.documentElement.classList.contains('plain-controls');
  if (still || plain) art.pauseAnimations?.();
  function draw(now) {
    frame = 0;
    if (!active || plain || element.hidden || !element.isConnected) return;
    const time = still ? 900 : now - started;
    const elapsed = Math.min(100, Math.max(0, now - previous));
    previous = now;
    let from = 2;
    let to;
    let amplitude = 3;
    if (target === undefined) {
      const sweep = (time % 1800) / 1800;
      const head = 2 + sweep * 312;
      to = Math.min(238, head);
      from = Math.min(238, Math.max(2, head - 76));
    } else {
      shown += (target - shown) * (still ? 1 : 1 - Math.exp(-elapsed / 130));
      to = 2 + (shown / 100) * 236;
      amplitude = 3 * Math.min(1, shown / 6, (100 - shown) / 6);
    }
    fill.setAttribute('d', wavePath(from, to, time / 160, amplitude));
    fill.style.opacity = String(Math.min(1, Math.max(0, to - from) / 12));
    trackStart.setAttribute('d', from > 12 ? `M2 6H${from - 8}` : '');
    trackEnd.setAttribute('d', to < 230 ? `M${to + 8} 6H238` : '');
    if (!still || Math.abs(target - shown) > .1) frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
  const timer = setTimeout(() => { if (active) skipButton.hidden = !skip; }, 8000);
  function stop() {
    active = false;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    frame = 0;
  }
  function dispose() {
    stop();
    if (element.ubichiDisposeLoader === dispose) delete element.ubichiDisposeLoader;
  }
  element.ubichiDisposeLoader = dispose;
  element.hidden = false;
  return {
    status(text) {
      if (!active || typeof text !== 'string') return;
      const match = text.match(/(?:^|[^\d])(\d{1,3}(?:\.\d+)?)%/);
      const value = match ? Math.min(100, Math.round(Number(match[1]))) : undefined;
      const label = value === undefined ? 'Loading' : `Loading ${value}%`;
      if (status.textContent !== label) status.textContent = label;
      spinner.firstElementChild.style.width = (value ?? 0) + '%';
      spinner.classList.toggle('marquee', value === undefined);
      if (target === undefined && value !== undefined) shown = 0;
      target = value;
      wave.classList.toggle('is-indeterminate', value === undefined);
      if (value === undefined) spinner.removeAttribute('aria-valuenow');
      else spinner.setAttribute('aria-valuenow', String(value));
      if (!frame) frame = requestAnimationFrame(draw);
    },
    error(text, { retry: allowRetry = true, skip: allowSkip = true, exact = false } = {}) {
      if (!active) return;
      stop();
      art.pauseAnimations?.();
      element.classList.add('has-error');
      status.textContent = text === 'WebGL 2 unavailable'
        ? 'WebGL 2 is unavailable. Enable graphics acceleration and restart your browser.'
        : exact ? text : 'This page could not load.';
      retryButton.hidden = !retry || !allowRetry;
      skipButton.hidden = !skip || !allowSkip;
    },
    hide() {
      if (!active) return;
      stop();
      element.hidden = true;
    },
    dispose,
  };
}
