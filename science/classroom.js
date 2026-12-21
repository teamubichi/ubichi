import '../js/text-map.js';
if (parent === window) {
  const query = new URLSearchParams(location.search).get('q');
  if (query) sessionStorage.setItem('ubichi:science-search', query);
  sessionStorage.setItem('ubichi:last-page', JSON.stringify('science'));
  location.replace(new URL('../', location.href));
}
import { configureBrowseRelay, defaultRelay, getScienceTransport, normalizeRelay, pingRelay } from '../js/transport.js';
import { prepareLessons } from '../js/boot.js';
import { applyCursor } from '../js/cursor.js';
import { setupToolbar } from './toolbar.js';
import { setupAutocomplete } from '../js/autocomplete.js';
import { setupBlocker } from './blocker.js';
import { setupMotion } from '../js/motion.js';
import { setupPageLoading } from './loading.js';
import { loadingShape } from '../js/loading.js';
import { setupStudyTools } from './tools.js';
import { keepBrowsingInside } from './navigation.js';
const activeRelay = configureBrowseRelay();
const toolbar = setupToolbar(document.getElementById('science-toolbar'), go);
const status = document.getElementById('science-status');
const address = document.getElementById('science-address');
const iframe = document.getElementById('science-frame');
const landing = document.getElementById('science-landing');
const localFrame = document.createElement('iframe');
localFrame.className = 'science-local-frame';
localFrame.title = 'uBlock page';
localFrame.hidden = true;
iframe.after(localFrame);
localFrame.addEventListener('load', () => { if (!localFrame.hidden) loading.finish(); });
let scienceFrame;
let scienceController;
let startup;
let navigationRequest = 0;
let showingLanding = true;
let runtime;
const loading = setupPageLoading(status);
function target(text) {
  const value = text.trim();
  if (/^https?:\/\//i.test(value)) return new URL(value).href;
  if (/^[a-z][a-z\d+.-]*:/i.test(value) && !/^localhost:\d+/i.test(value)) throw new Error('Enter an HTTP or HTTPS address.');
  if (/^(localhost(?::\d+)?|[^\s/]+\.[^\s/]+)(\/[^\s]*)?$/i.test(value)) return new URL(`https://${value}`).href;
  const { searchEngines, getSettings } = window.ubichiPreferences;
  const engine = getSettings().searchEngine;
  const url = new URL(engine === 'duckduckgo' ? 'https://html.duckduckgo.com/html/' : searchEngines[engine]);
  url.searchParams.set('q', value);
  if (url.hostname.endsWith('google.com')) url.searchParams.set('gbv', '1');
  return url.href;
}
function loadRuntime() {
  runtime ||= Promise.all(['science.js', 'science.api.js'].map(name => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL(`./vendor/${name}`, import.meta.url).href;
    script.async = false;
    script.onload = resolve;
    script.onerror = () => { script.remove(); reject(new Error('Browsing files could not load. Try again.')); };
    document.head.append(script);
  }))).catch(error => { runtime = undefined; throw error; });
  return runtime;
}
async function initialize() {
  if (!isSecureContext || !navigator.serviceWorker) throw new Error('Open this site on localhost or over HTTPS.');
  const [recovering, transport] = await Promise.all([prepareLessons({ isolate: false }), getScienceTransport(), loadRuntime(), blocker.prepare()]);
  if (recovering) return false;
  if (!navigator.serviceWorker.controller) throw new Error('The browser worker could not start. Reload to retry.');
  scienceController = new window.$scienceController.Controller({
    serviceworker: navigator.serviceWorker.controller,
    transport,
    scienceConfig: { flags: { allowInvalidJs: true, rewriterLogs: false, captureErrors: false, sourcemaps: false, debugTrampolines: false, debugSourceURL: false, cleanErrors: true } },
    config: {
      prefix: new URL('./route/', location.href).pathname,
      sciencePath: new URL('./vendor/science.js', location.href).href,
      injectPath: new URL('./vendor/science.inject.js', location.href).href,
      wasmPath: new URL('./vendor/science.wasm', location.href).href,
      virtualWasmPath: 'science.wasm.js',
    },
  });
  let timeout;
  try {
    await Promise.race([
      scienceController.wait(),
      new Promise((resolve, reject) => {
        timeout = setTimeout(() => reject(new Error('Browsing could not start. Reload to retry.')), 20000);
      }),
    ]);
  } finally {
    clearTimeout(timeout);
  }
  scienceFrame = scienceController.createFrame(iframe);
  keepBrowsingInside(scienceFrame, window.$science.Tap.tap);
  await blocker.attach(scienceFrame);
  iframe.addEventListener('load', () => {
    if (showingLanding || iframe.hidden || !iframe.getAttribute('src') || iframe.getAttribute('src') === 'about:blank') return;
    loading.finish();
    landing.hidden = true;
    try {
      const page = new URL(iframe.contentWindow.location.href);
      const prefix = new URL(scienceFrame.prefix, location.href);
      const value = page.origin === prefix.origin && page.pathname.startsWith(prefix.pathname)
        ? scienceController.config.codec.decode(page.href.slice(prefix.href.length)) : page.href;
      if (/^https?:\/\//.test(value) && !value.startsWith(prefix.href)) {
        address.value = value;
        sessionStorage.setItem('ubichi:science-last', value);
        const doc = iframe.contentDocument;
        const link = doc?.querySelector('link[rel~="icon" i]')?.getAttribute('href');
        let icon = new URL('/favicon.ico', value);
        try {
          const candidate = new URL(link || '/favicon.ico', link?.startsWith(prefix.pathname) ? prefix : value);
          if (/^https?:$/.test(candidate.protocol) || candidate.protocol === 'data:') icon = candidate;
        } catch {}
        const src = icon.href.startsWith(prefix.href) || icon.href.startsWith('data:image/')
          ? icon.href : prefix.href + scienceController.config.codec.encode(icon.href);
        toolbar.setBookmarkPage(value, doc?.title, src);
        blocker.setPage(value, false);
        studyTools.setPage(value);
      }
    } catch {}
  });
  return true;
}
async function go(text, resume = false) {
  if (!text.trim()) return;
  const request = ++navigationRequest;
  try {
    if (text.startsWith('ublock://')) {
      const name = text.slice('ublock://'.length).replace(/\/$/, '');
      if (!['dashboard.html', 'support.html', 'logger-ui.html'].includes(name)) throw new Error('Unknown uBlock page');
      document.getElementById('science-blocker-panel').hidePopover?.();
      showingLanding = false;
      address.value = text;
      toolbar.setBookmarkPage('');
      loading.start('Opening uBlock');
      iframe.hidden = true;
      localFrame.hidden = false;
      landing.hidden = true;
      studyTools.setPage('');
      localFrame.src = new URL(`./ublock/${name}`, location.href);
      return;
    }
    const url = target(text);
    studyTools.close();
    localFrame.hidden = true;
    blocker.setPage(url);
    sessionStorage.setItem('ubichi:science-search', url);
    loading.start('Loading', resume);
    startup ||= initialize();
    if (!await startup || request !== navigationRequest) return;
    address.value = url;
    sessionStorage.removeItem('ubichi:science-search');
    sessionStorage.setItem('ubichi:science-last', url);
    showingLanding = false;
    landing.hidden = true;
    iframe.hidden = false;
    scienceFrame.go(url);
    toolbar.setBookmarkPage(url);
    studyTools.setPage(url);
  } catch (error) {
    if (request !== navigationRequest) return;
    if (!scienceFrame) {
      startup = undefined;
    }
    loading.finish(error.message || 'This page could not load.');
  }
}
function visit(action) {
  if (!localFrame.hidden) { localFrame.contentWindow.location.reload(); return; }
  if (!scienceFrame) return;
  action();
}
document.getElementById('science-search').addEventListener('submit', event => {
  event.preventDefault();
  go(address.value);
});
document.getElementById('science-back').addEventListener('click', () => visit(() => scienceFrame.back()));
document.getElementById('science-forward').addEventListener('click', () => visit(() => scienceFrame.forward()));
document.getElementById('science-reload').addEventListener('click', () => scienceFrame ? visit(() => scienceFrame.reload()) : address.value.trim() && go(address.value));
applyCursor(window.ubichiPreferences.getSettings());
setupMotion(() => window.ubichiPreferences.getSettings().motion);
const blocker = setupBlocker(() => visit(() => scienceFrame.reload()));
window.scienceBlocker = blocker;
window.scienceOpenPage = go;
const studyTools = setupStudyTools({ frame: iframe });
const relayDialog = document.getElementById('relay-dialog');
const checkIP = document.getElementById('relay-check');
const relayResult = document.getElementById('relay-result');
const relayInput = document.getElementById('relay-url');
const pingButton = document.getElementById('relay-ping');
let relayTask;
relayDialog.querySelector('.loading-spinner').innerHTML = loadingShape();
function setRelayBusy(busy) {
  relayDialog.querySelector('.loading-spinner').hidden = !busy;
  relayInput.readOnly = busy;
  checkIP.disabled = pingButton.disabled = document.getElementById('relay-reconnect').disabled = busy;
  document.getElementById('relay-reset').disabled = busy || relayInput.value === defaultRelay;
}
relayDialog.addEventListener('close', () => {
  relayTask?.abort();
  relayTask = undefined;
  setRelayBusy(false);
});
document.getElementById('relay-summary').textContent = new URL(activeRelay).host;
function updateRelayForm() {
  relayResult.textContent = '';
  const changed = normalizeRelay(relayInput.value) !== activeRelay;
  document.getElementById('relay-reconnect').textContent = changed ? 'Apply' : 'Reconnect';
  document.getElementById('relay-reset').disabled = relayInput.value === defaultRelay;
  relayInput.setCustomValidity('');
}
relayInput.oninput = updateRelayForm;
document.getElementById('relay-reset').onclick = () => {
  relayInput.value = defaultRelay;
  updateRelayForm();
};
document.getElementById('relay-cancel').onclick = () => relayDialog.close();
document.getElementById('relay-open').onclick = () => {
  studyTools.close();
  relayInput.value = activeRelay;
  updateRelayForm();
  relayDialog.showModal();
};
checkIP.onclick = async () => {
  const task = relayTask = new AbortController();
  setRelayBusy(true);
  relayResult.textContent = 'Checking…';
  try {
    const transport = await getScienceTransport();
    const endpoint = new URL('https://www.cloudflare.com/cdn-cgi/trace');
    const response = await transport.request(endpoint, 'GET', null, [], AbortSignal.any([task.signal, AbortSignal.timeout(12000)]));
    const trace = await new Response(response.body).text();
    const ip = trace.match(/^ip=([0-9a-f:.]+)$/im)?.[1];
    const country = trace.match(/^loc=([A-Z]{2})$/m)?.[1];
    if (!ip) throw new Error();
    const region = country && new Intl.DisplayNames([document.documentElement.lang || 'en'], { type: 'region' }).of(country);
    if (!task.signal.aborted) relayResult.textContent = region ? ip + ' · ' + region : ip;
  } catch {
    if (!task.signal.aborted) relayResult.textContent = 'Could not check the proxy IP. Try again.';
  } finally {
    if (task === relayTask) setRelayBusy(false);
  }
};
pingButton.onclick = () => connectRelay(false);
document.getElementById('relay-form').onsubmit = event => {
  event.preventDefault();
  connectRelay(true);
};
async function connectRelay(apply) {
  if (relayInput.readOnly) return;
  const server = normalizeRelay(relayInput.value);
  if (!server || !server.endsWith('/')) {
    relayInput.setCustomValidity('Enter a Wisp URL ending in /, such as wss://truffled.cfd/wisp/.');
    relayInput.reportValidity();
    return;
  }
  const task = relayTask = new AbortController();
  setRelayBusy(true);
  relayResult.textContent = apply ? 'Connecting…' : 'Pinging…';
  try {
    const ms = await pingRelay(server, task.signal);
    if (task.signal.aborted) return;
    relayResult.textContent = apply ? 'Reloading Browse…' : 'Handshake · ' + ms + ' ms';
    if (!apply) return;
  } catch (error) {
    if (!task.signal.aborted) relayResult.textContent = error.message;
    return;
  } finally {
    if (relayTask === task) setRelayBusy(false);
  }
  try {
    if (server === defaultRelay) localStorage.removeItem('ubichi:wisp-server');
    else localStorage.setItem('ubichi:wisp-server', server);
  } catch {
    relayResult.textContent = 'Could not save the server on this device.';
    return;
  }
  const last = sessionStorage.getItem('ubichi:science-last');
  if (!iframe.hidden && last) sessionStorage.setItem('ubichi:science-search', last);
  location.reload();
}
setupAutocomplete(address, go);
const pending = new URLSearchParams(location.search).get('q') || sessionStorage.getItem('ubichi:science-search');
if (pending) { address.value = pending; go(pending, true); }
else { status.hidden = true; address.focus(); }
document.querySelector('.science-home').addEventListener('click', event => {
  event.preventDefault();
  navigationRequest++;
  showingLanding = true;
  try { iframe.contentWindow.stop(); } catch {}
  iframe.src = 'about:blank';
  iframe.hidden = true;
  localFrame.src = 'about:blank';
  localFrame.hidden = true;
  landing.hidden = false;
  studyTools.close();
  studyTools.setPage('');
  blocker.setPage('');
  document.getElementById('science-blocker-panel').hidePopover?.();
  sessionStorage.removeItem('ubichi:science-search');
  sessionStorage.removeItem('ubichi:science-last');
  loading.finish();
  address.value = '';
  toolbar.setBookmarkPage('');
  address.focus();
});
window.addEventListener('ubichi:settings-change', () => applyCursor(window.ubichiPreferences.getSettings()));
window.addEventListener('storage', event => {
  if (event.key === 'ubichi:settings') window.ubichiPreferences.refreshSettings();
});
