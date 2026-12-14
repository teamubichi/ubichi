import './install.js';
import { prepareLessons } from './boot.js';
window.ubichiShell = true;
const frame = document.getElementById('surface');
let opened = false;
function openPage() {
  opened = true;
  frame.src = new URL(`../app.html${location.hash}`, import.meta.url).href;
  frame.hidden = false;
  navigator.serviceWorker?.controller?.postMessage({ type: 'ubichi:offline' });
  document.getElementById('startup').hidden = true;
}
prepareLessons().then(reloading => { if (!reloading) openPage(); }).catch(error => {
  console.warn('Browser setup:', error);
  openPage();
});
window.addEventListener('hashchange', () => { if (opened) frame.src = new URL(`../app.html${location.hash}`, import.meta.url).href; });
window.addEventListener('message', event => {
  if (event.origin !== location.origin || event.source !== frame.contentWindow || event.data?.source !== 'ubichi-game' || event.data.type !== 'prepare') return;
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
