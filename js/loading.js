export function createLoader(element, lesson, { skip, retry, skipId } = {}) {
  element.ubichiDisposeLoader?.();
  clearTimeout(element.ubichiHideTimer);
  element.classList.add("lesson-loader");
  element.classList.remove('has-error', 'is-leaving');
  element.setAttribute('role', 'status');
  element.innerHTML = `
    <span class="loading-spinner marquee" role="progressbar" aria-label="Loading" aria-valuemin="0" aria-valuemax="100"><div></div></span>
    <h2 class="loading-name"></h2>
    <p class="loading-status" aria-live="polite">Loading</p>
    <div class="loading-actions">
      <button type="button" class="loading-retry" hidden>Retry</button>
      <button type="button" class="loading-skip" hidden>Skip</button>
    </div>`;
  element.querySelector('.loading-name').textContent = lesson.name;
  const status = element.querySelector('.loading-status');
  const spinner = element.querySelector('.loading-spinner');
  const skipButton = element.querySelector('.loading-skip');
  const retryButton = element.querySelector('.loading-retry');
  if (skipId) skipButton.id = skipId;
  skipButton.addEventListener('click', () => skip?.());
  retryButton.addEventListener('click', () => retry?.());
  let active = true;
  const timer = setTimeout(() => { if (active) skipButton.hidden = !skip; }, 8000);
  function stop() { active = false; clearTimeout(timer); }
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
      if (value === undefined) spinner.removeAttribute('aria-valuenow');
      else spinner.setAttribute('aria-valuenow', String(value));
    },
    error(text, { retry: allowRetry = true, skip: allowSkip = true } = {}) {
      if (!active) return;
      stop();
      element.classList.add('has-error');
      status.textContent = text === 'WebGL 2 unavailable'
        ? 'WebGL 2 is unavailable. Enable graphics acceleration and restart your browser.'
        : 'This page could not load.';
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
