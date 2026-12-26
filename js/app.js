import './windows.js';
import './aero.js';
import './i18n.js';
import './text-map.js';
import './panic.js';
import './ctl.js';
import './pad.js';
import './glass.js';
import './pglass.js';
import './tabs.js';
import { setupMotion, updateSelectionIndicators } from './motion.js';
import { applyCursor } from './cursor.js';
import { setupTooltip } from './tooltip.js';
import './mma.js';
import { setupAutocomplete } from './acomp.js';
import { setupSmoothScroll } from './scroll.js';
import { setupPageTransitions } from './pages.js';
import { createPageIndicator } from './ind.js';
import { setupTrackpadNavigation } from './swipes.js';
import { buzz } from './hap.js';
const { getSettings, refreshSettings, searchEngines } = window.ubichiPreferences;
const requestedImport = new URL(location.href).searchParams.get('programs');
const requestedGame = new URL(location.href).searchParams.get('game');
const scrolling = setupSmoothScroll(getSettings);
const siteNav = document.querySelector('.site-nav');
const pageTransitions = setupPageTransitions(getSettings, (from, to) => {
  if (!document.documentElement.classList.contains('plain-controls') && siteNav.dataset.dragTarget !== to) return createPageIndicator(from, to);
});
const navigation = { page: document.documentElement.dataset.page };
let lessonsModule;
let settingsModule;
let pendingScienceQuery = '';
let pageRequest = 0;
const browseURL = 'science/index.html';
let scienceReady;
let swipeReady;
siteNav.addEventListener('click', event => {
  const button = event.target.closest('button[data-page]');
  if (button) navigate({ page: button.dataset.page });
});
const hideTooltip = setupTooltip(siteNav);
setupNavDrag(page => navigate({ page }), () => pageTransitions.running, hideTooltip);
setupTrackpadNavigation({
  getPage: () => history.state?.page || document.documentElement.dataset.page,
  navigate: page => navigate({ page }),
  busy: () => pageTransitions.running || history.state?.page !== document.documentElement.dataset.page,
  prepare: page => {
    const promise = preparePage(page);
    swipeReady = { page, promise };
    return promise;
  },
  drag: (page, distance) => pageTransitions.drag(page, distance),
  cancel: () => { swipeReady = undefined; return pageTransitions.cancelDrag(); },
  frames: [document.getElementById('science-shell')],
  swipes: () => getSettings().swipePages !== false,
});
async function preparePage(page) {
  let module;
  if (page === "lessons" || page === "lesson") {
    lessonsModule ||= import("./lsn.js").catch(error => { lessonsModule = undefined; throw error; });
    module = await lessonsModule;
    if (page === "lessons") {
      if (module.prepareLibrary) await module.prepareLibrary();
      else module.enterLessons();
    }
  }
  if (page === "lesson") await module.loadPlayer();
  if (page === 'art') await import('./art.js');
  if (page === 'settings') {
    settingsModule ||= import('./settings.js').catch(error => { settingsModule = undefined; throw error; });
    await settingsModule;
  }
  if (page === 'science') await prepareScience();
  return module;
}
async function showPage() {
  const request = ++pageRequest;
  const requested = history.state?.page || document.documentElement.dataset.page;
  const page = ['home', "lessons", 'science', 'art', 'settings', "lesson"].includes(requested) ? requested : 'home';
  const preparation = swipeReady?.page === page ? swipeReady.promise : preparePage(page);
  swipeReady = undefined;
  let module;
  try { module = await preparation; } catch {
    if (request === pageRequest) {
      history.replaceState({ page: document.documentElement.dataset.page }, '');
      window.ubichiPreferences.showNotice('This page could not load. Try again.');
    }
    return;
  }
  if (request !== pageRequest) return;
  const transition = pageTransitions.change(page, () => {
    document.documentElement.dataset.page = page;
    scrolling.update();
    if (getSettings().rememberPage && page !== "lesson")
      window.ubichiPreferences.saveStorage('ubichi:last-page', page);
    document.body.classList.toggle('is-playing', page === "lesson");
    document.getElementById('main').hidden = page === "lesson";
    for (const section of document.querySelectorAll('#main > .page-view'))
      section.hidden = section.id !== `view-${page}`;
    navigation.page = page === "lesson" ? "lessons" : page;
    for (const button of document.querySelectorAll('.site-nav button[data-page]')) {
      if (button.dataset.page === navigation.page) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    scrolling.reset();
  });
  updateSelectionIndicators();
  if (page !== "lesson")
    lessonsModule?.then((module) => {
      if (history.state?.page !== "lesson") module.closePlayer();
    });
  if (page === "lesson") module.enterLessons();
  await transition;
  if (request !== pageRequest) return;
  if (page === 'lessons' && requestedImport && !history.state.importFocused) {
    history.replaceState({ ...history.state, importFocused: true }, '');
    const target = document.getElementById(requestedImport === 'folder' ? 'import-lesson-folder' : 'import-your-lesson');
    target?.scrollIntoView({ block: 'center' });
    target?.focus();
  }
  if (page === 'science') openScience();
  if (page !== 'science') { try { document.getElementById('science-shell').contentWindow?.ubichiPreferences?.refreshSettings(); } catch {} }
  updateSelectionIndicators(false);
}
function navigate({ page, gameId: lessonId, replace = false }) {
  hideTooltip();
  if (history.state?.page === page && history.state?.gameId === lessonId) return;
  const state = { page };
  if (lessonId) {
    state.gameId = lessonId;
    state.fromGames = history.state?.page === "lessons";
  }
  history[replace ? 'replaceState' : 'pushState'](state, '');
  return showPage();
}
function applySettings() {
  const settings = getSettings();
  scrolling.update();
  const form = document.getElementById('home-search-form');
  form.action = 'science/';
  form.target = settings.searchNewTab ? '_blank' : '_self';
  form.rel = 'noopener';
  applyCursor(settings);
  const background = getComputedStyle(document.documentElement)
    .getPropertyValue('--background')
    .trim();
  if (background) document.querySelector('meta[name="theme-color"]').content = background;
  updateSelectionIndicators(false);
}
window.addEventListener('ubichi:navigate', (event) => navigate(event.detail));
window.addEventListener('message', event => {
  if (event.origin === location.origin && event.source === window.parent && event.data?.source === 'ubichi-shell' && event.data.type === 'error') window.ubichiPreferences.showNotice(event.data.text);
});
window.addEventListener('popstate', async () => {
  if (history.state?.page === 'lessons' && document.documentElement.dataset.page === 'lessons' && (await lessonsModule)?.syncShelf()) return;
  showPage();
});
window.addEventListener('ubichi:settings-change', applySettings);
window.addEventListener('storage', (event) => {
  if (event.key === null || event.key === 'ubichi:settings') refreshSettings();
});
window.addEventListener('pageshow', refreshSettings);
window.addEventListener('pagehide', () => {
  if (window.ubichiPanicInProgress || !history.state?.page || history.state.page === 'lesson') return;
  try { sessionStorage.setItem('ubichi:game-resume', JSON.stringify({ state: history.state, time: Date.now() })); } catch {}
});
document.querySelector('.skip-link').addEventListener('click', (event) => {
  event.preventDefault();
  document.getElementById('main').focus();
});
history.replaceState(
  history.state || { page: document.documentElement.dataset.page },
  '',
  location.pathname,
);
setupMotion(() => getSettings().motion);
applySettings();
const queuedLessonId = requestedGame || sessionStorage.getItem('ubichi:launch-game');
const queuedLesson = ['suimouse', 'fnf-vs-suicide-mouse'].includes(queuedLessonId) ? 'fnf-suicide-mouse' : queuedLessonId;
sessionStorage.removeItem('ubichi:launch-game');
const queuedSearch = sessionStorage.getItem('ubichi:science-search');
if (queuedLesson) history.replaceState({ page: "lesson", gameId: queuedLesson }, '');
if (history.state?.page === "lesson") sessionStorage.removeItem('ubichi:science-search');
else if (queuedSearch) history.replaceState({ page: 'science' }, '');
showPage();
if (queuedSearch && history.state?.page === 'science') openScience(queuedSearch);
const homeSearch = document.getElementById('home-search');
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey || event.key.length !== 1 || event.key === ' ') return;
  const root = document.documentElement;
  if (root.dataset.page !== 'lessons' || root.classList.contains('windows-minimized') || document.activeElement?.closest('input, textarea, select, [contenteditable=true], iframe, [role=menu], .windows-start')) return;
  if (document.querySelector('dialog[open], .windows-popup, .windows-start:not([hidden]), :is(:popover-open)')) return;
  const input = document.getElementById('lesson-search');
  if (!input.getClientRects().length) return;
  input.focus();
  if (event.key === '/') event.preventDefault();
});
const homeForm = homeSearch.form;
setupAutocomplete(homeSearch, () => homeForm.requestSubmit());
homeForm.addEventListener('submit', event => {
  event.preventDefault();
  const query = homeSearch.value.trim();
  if (!query) return;
  if (getSettings().searchNewTab) {
    const next = window.open('about:blank', '_blank');
    if (next) { next.sessionStorage.setItem('ubichi:science-search', query); next.location.replace(location.pathname); next.opener = null; }
  } else { navigate({ page: 'science' }); openScience(query); }
});
function openScience(query) {
  const frame = document.getElementById('science-shell');
  if (query) pendingScienceQuery = query;
  if (!frame.getAttribute('src')) frame.src = browseURL;
  if (pendingScienceQuery && document.documentElement.dataset.page === 'science' && !pageTransitions.running) {
    try {
      if (typeof frame.contentWindow.scienceOpenPage === 'function') {
        frame.contentWindow.scienceOpenPage(pendingScienceQuery);
        pendingScienceQuery = '';
      }
    } catch {}
  }
}
function prepareScience() {
  scienceReady ||= new Promise(resolve => {
    const frame = document.getElementById('science-shell');
    let timer;
    const ready = () => { clearTimeout(timer); frame.removeEventListener('load', ready); resolve(); };
    frame.addEventListener('load', ready);
    timer = setTimeout(ready, 800);
    if (!frame.getAttribute('src')) frame.src = browseURL;
    else { try { if (typeof frame.contentWindow.scienceOpenPage === 'function') ready(); } catch {} }
  });
  return scienceReady;
}
document.getElementById('science-shell').addEventListener('load', () => openScience());
window.addEventListener('message', event => {
  if (event.origin !== location.origin || event.source !== document.getElementById('science-shell').contentWindow) return;
  if (event.data?.source === 'ubichi-science' && event.data.type === 'navigate') navigate({ page: event.data.page });
});

function setupNavDrag(select, busy, hideTooltip) {
  const nav = siteNav;
  let drag, frame = 0, suppressClick = false;
  nav.addEventListener('pointerdown', event => {
    if (document.documentElement.classList.contains('plain-controls')) return;
    if (!event.isPrimary || event.button !== 0 || drag) return;
    suppressClick = false;
    const button = event.target.closest('button[aria-current="page"]');
    if (!button || busy() || nav.dataset.dragTarget) return;
    const stops = [...nav.querySelectorAll('button[data-page]')].map(item => {
      const icon = item.querySelector('.nav-icon');
      return { page: item.dataset.page, x: item.offsetLeft + icon.offsetLeft };
    }).sort((a, b) => a.x - b.x);
    const origin = stops.find(stop => stop.page === button.dataset.page);
    drag = { id: event.pointerId, start: event.clientX, stops, origin, target: origin };
    button.setPointerCapture(event.pointerId);
  });
  nav.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const delta = event.clientX - drag.start;
    if (!drag.moved && Math.abs(delta) < 5) return;
    if (!drag.moved) {
      hideTooltip();
      drag.moved = true;
      nav.classList.add('dragging-pill');
    }
    const { stops, origin } = drag;
    const x = Math.max(stops[0].x, Math.min(stops.at(-1).x, origin.x + delta));
    const target = stops.reduce((a, b) => Math.abs(x - a.x) < Math.abs(x - b.x) ? a : b);
    if (target !== drag.target) buzz(4);
    drag.target = target;
    drag.offset = x - origin.x;
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      if (drag?.moved) nav.style.setProperty('--pill-offset', drag.offset + 'px');
    });
  });
  nav.addEventListener('touchmove', event => {
    if (drag?.moved && event.cancelable) event.preventDefault();
  }, { passive: false });
  async function finish(commit) {
    const current = drag;
    drag = undefined;
    cancelAnimationFrame(frame);
    frame = 0;
    if (!current?.moved) return;
    suppressClick = true;
    const { origin, target } = current;
    const change = commit && origin !== target && !busy();
    const offset = current.offset || 0;
    nav.style.setProperty('--selection-x', (origin.x + offset) + 'px');
    nav.style.removeProperty('--pill-offset');
    getComputedStyle(nav, '::before').left;
    nav.classList.remove('dragging-pill');
    if (!change) {
      nav.style.setProperty('--selection-x', origin.x + 'px');
      return;
    }
    nav.dataset.dragTarget = target.page;
    nav.style.setProperty('--selection-x', target.x + 'px');
    try { await select(target.page); }
    finally {
      delete nav.dataset.dragTarget;
      if (document.documentElement.dataset.page === origin.page)
        nav.style.setProperty('--selection-x', origin.x + 'px');
    }
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    nav.addEventListener(type, event => {
      if (event.pointerId === drag?.id) finish(type === 'pointerup');
    });
  window.addEventListener('blur', () => finish(false));
  window.addEventListener('resize', () => finish(false));
  nav.addEventListener('click', event => {
    if (!suppressClick || !event.detail) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    suppressClick = false;
  }, true);
}
