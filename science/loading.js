import { loadingShape } from '../js/loading.js';

export function setupPageLoading(element) {
  const spinner = document.createElement('span');
  spinner.className = 'loading-spinner';
  spinner.innerHTML = loadingShape();
  spinner.setAttribute('aria-label', 'Loading page');
  spinner.hidden = true;
  const message = document.createElement('span');
  element.replaceChildren(spinner, message);
  let active = false;
  return {
    start(text = 'Loading', resume = false) {
      active = true;
      element.hidden = false;
      element.setAttribute('aria-busy', 'true');
      spinner.hidden = false;
      message.textContent = 'Loading';
    },
    stage() { message.textContent = 'Loading'; },
    get active() { return active; },
    finish(error) {
      active = false;
      spinner.hidden = true;
      element.setAttribute('aria-busy', 'false');
      if (error) console.warn('Loading:', error);
      message.textContent = error ? 'This page could not load.' : '';
      element.hidden = !error;
      try { sessionStorage.removeItem('science:load-start'); } catch {}
    },
  };
}
