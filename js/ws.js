import './install.js';
import { prepareLessons } from './boot.js';
import { loadingShape } from './loading.js';
window.ubichiShell = true;
const frame = document.getElementById('surface');
const root = new URL('../', import.meta.url);
const versions = new Map();
let checking = false;
let pendingUpdate = false;
let lastCheck = 0;

function interfaceWindows() {
  const app = frame.contentWindow;
  const browser = app.document.getElementById('science-shell')?.contentWindow;
  return [window, app, browser].filter(view => view && view.location.origin === root.origin);
}

async function checkUpdates() {
  if (!opened || checking || document.hidden || !navigator.onLine || Date.now() - lastCheck < 4000) return;
  checking = true;
  lastCheck = Date.now();
  try {
    const views = interfaceWindows();
    const files = new Set();
    for (const view of views) {
      for (const name of [view.location.href, ...view.performance.getEntriesByType('resource').map(entry => entry.name)]) {
        if (!name.startsWith(root.href)) continue;
        const path = new URL(name).pathname.slice(root.pathname.length);
        if (/^(?:index\.html|app\.html|(?:js|css|science)\/[\w.-]+\.(?:js|css|html))$/.test(path))
          files.add(new URL(path, root).href);
      }
    }
    await Promise.allSettled([...files].map(async url => {
      const response = await fetch(url, { cache: 'no-cache', priority: 'low' });
      if (!response.ok) return;
      const version = response.headers.get('etag') || Array.from(new Uint8Array(
        await crypto.subtle.digest('SHA-256', await response.arrayBuffer())
      )).join('.');
      const old = versions.get(url);
      versions.set(url, version);
      if (!old || old === version) return;
      if (!url.endsWith('.css')) {
        pendingUpdate = true;
        return;
      }
      for (const view of views) {
        for (const link of view.document.querySelectorAll('link[rel="stylesheet"]')) {
          if (link.href !== url) continue;
          const fresh = link.cloneNode();
          fresh.onload = () => link.remove();
          link.after(fresh);
        }
      }
    }));
    if (!pendingUpdate) return;
    const app = frame.contentWindow;
    const page = app.document.documentElement.dataset.page;
    if (!['home', 'settings', 'science'].includes(page) || app.ubichiPreferences?.getSettings().antiClose) return;
    if (views.some(view => view.document.querySelector('dialog[open], :is(:popover-open), .page-sliding, .dragging-pill, .bookmark-dragging, input:focus:not(:placeholder-shown), textarea:focus, [contenteditable=true]:focus'))) return;
    if (views.some(view => view.document.querySelector('#science-frame:not([hidden]), .science-local-frame:not([hidden])'))) return;
    pendingUpdate = false;
    location.reload();
  } finally {
    checking = false;
  }
}

if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
  frame.addEventListener('load', checkUpdates);
  window.addEventListener('focus', checkUpdates);
  document.addEventListener('visibilitychange', checkUpdates);
  setInterval(checkUpdates, 15000);
}
let opened = false;
window.addEventListener('pageshow', event => { if (event.persisted && !opened) location.reload(); });
const startupSpinner = document.querySelector('#startup .loading-spinner');
if (startupSpinner) startupSpinner.innerHTML = loadingShape();
function openPage() {
  opened = true;
  frame.src = new URL(`../app.html${location.search}${location.hash}`, import.meta.url).href;
  if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
  frame.hidden = false;
  setTimeout(() => navigator.serviceWorker?.controller?.postMessage({ type: 'ubichi:offline' }), 20000);
  document.getElementById('startup').hidden = true;
}
const framedTab = (() => {
  try { return window.parent !== window && top.name.startsWith('ubichi-game-'); } catch { return false; }
})();
prepareLessons({ isolate: !framedTab }).then(reloading => { if (!reloading) openPage(); }).catch(error => {
  console.warn('Browser setup:', error);
  openPage();
});
window.addEventListener('hashchange', () => { if (opened) frame.src = new URL(`../app.html${location.search}${location.hash}`, import.meta.url).href; });
window.addEventListener('message', event => {
  if (event.origin !== location.origin || event.source !== frame.contentWindow || event.data?.source !== 'ubichi-game' || event.data.type !== 'prepare') return;
  if (framedTab && top.ubichiDirect) return top.ubichiDirect();
  if (event.data.state?.page) {
    try { sessionStorage.setItem('ubichi:game-resume', JSON.stringify({ state: event.data.state, time: Date.now() })); } catch {}
  }
  prepareLessons().then(reloading => { if (!reloading) frame.contentWindow.location.reload(); }).catch(error => {
    frame.contentWindow.postMessage({ source: 'ubichi-shell', type: 'error', text: error.message }, location.origin);
  });
});
window.addEventListener('beforeunload', event => {
  try {
    if (!window.ubichiPanicInProgress && frame.contentWindow.ubichiPreferences?.getSettings().antiClose) {
      event.preventDefault(); event.returnValue = '';
    }
  } catch {}
});
