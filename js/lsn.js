import { setupLessonReorder } from './order.js';
import { categories, discover, genres, localDay } from './dsc.js';
import { isMobileDevice, matchesDevice, jspiMissing } from './inp.js';
import { hasController } from './pad.js';
import { setupCollections } from './colls.js';
import { setYourLessonsFilter } from './progs.js';
import { localLesson } from './lib.js';
import { includedSystem, romLesson, setEmulatorFilter, setupEmulator } from './sys.js';
import { readPlaytime } from './time.js';
import { updateSelectionIndicators } from './motion.js';
import { checkDownload, inGameTab, leaveGameTab, openInTab } from './launch.js';
import { gamesScroller } from './scroll.js';
import { countClicks, unlockTheme } from './secrets.js';
const { readStorage, saveStorage, getSettings, updateSettings } =
  window.ubichiPreferences;
const savedFavorites = readStorage('ubichi:favorites', []);
let favorites = new Set(Array.isArray(savedFavorites) ? savedFavorites.map(id => ['suimouse', 'fnf-vs-suicide-mouse'].includes(id) ? 'fnf-suicide-mouse' : id) : []);
if (Array.isArray(savedFavorites) && savedFavorites.some(id => ['suimouse', 'fnf-vs-suicide-mouse'].includes(id))) saveStorage('ubichi:favorites', [...favorites]);
let lessons = [];
let games = [];
let activeLesson = null;
let filter = 'all';
const deviceKey = 'ubichi:device-filter';
const deviceButtons = [...document.querySelectorAll('#device-filters button')];
const autoButton = deviceButtons.find(button => button.dataset.device === 'auto');
const devicePicker = document.getElementById('lesson-device');
devicePicker.onchange = () => deviceButtons.find(button => button.dataset.device === devicePicker.value).click();
const savedDevice = readStorage(deviceKey, 'auto');
let deviceMode = deviceButtons.some(button => button.dataset.device === savedDevice) ? savedDevice : 'auto';
let detectedDevice;
let search = '';
let catalogLoading = false;
let catalogLoaded = false;
let catalogTask;
const collections = setupCollections(() => games, resetSearch => {
  if (resetSearch === true) {
    search = '';
    document.getElementById('lesson-search').value = '';
  }
  if (catalogLoaded) renderLessons();
}, () => { document.querySelector('[data-filter=collections]').click(); gamesScroller().scrollTop = 0; });
setupEmulator(launchById, () => { if (catalogLoaded) renderLessons(); });
const batch = 48;
const rooms = new Map();
let room = batch, place, listed = [];
const lastCard = new IntersectionObserver(entries => {
  if (entries.some(entry => entry.isIntersecting) && !document.getElementById('lesson-grid').classList.contains('is-reordering')) { addCards(); watchLastCard(); }
}, { scrollMargin: '1200px 0px' });
function addCards() {
  const next = listed.slice(room, room + batch);
  if (!next.length) return [];
  rooms.set(place, room += batch);
  return renderCards(document.getElementById('lesson-grid'), next, getSettings(), true);
}
function watchLastCard() {
  lastCard.disconnect();
  if (room < listed.length) lastCard.observe(document.getElementById('lesson-grid').lastElementChild);
}
setupLessonReorder(document.getElementById("lesson-grid"), () => lessons.map(lesson => lesson.id), { add: addCards, watch: watchLastCard, rest: () => listed.slice(room).map(lesson => lesson.id) });
let player, playerTask;
export function loadPlayer() {
  return playerTask ||= import('./view.js').then(module => {
    module.setupPlayer({
      onClose: () => {
        if (inGameTab()) leaveGameTab();
        else if (history.state?.fromGames) history.back();
        else window.dispatchEvent(new CustomEvent('ubichi:navigate', { detail: { page: "lessons", replace: true } }));
      },
      onFavorite: () => {
        if (activeLesson) toggleFavorite(activeLesson.id, document.getElementById('favorite-lesson'));
      },
    });
    return player = module;
  }).catch(error => { playerTask = undefined; throw error; });
}
function play(lesson, saved) {
  if (player) player.openLesson(lesson, saved);
  else loadPlayer().then(() => { if (activeLesson === lesson) player.openLesson(lesson, saved); }, () => window.ubichiPreferences.showNotice('This page could not load. Try again.'));
}
document.getElementById('page-lessons').addEventListener('pointerdown', event => {
  if (event.target.closest('.lesson-launch, .cover-play, .covers')) loadPlayer().catch(() => {});
}, { passive: true });
export async function showLesson() {
  const requestedId = history.state?.gameId;
  if (history.state?.page === "lesson" && /^(local|rom):/.test(requestedId)) {
    if (activeLesson?.id === requestedId) return;
    const lesson = await (requestedId.startsWith('rom:') ? romLesson : localLesson)(requestedId);
    if (lesson?.rom) lesson.url = lessonAddress(lesson.url);
    if (history.state?.page !== "lesson" || history.state?.gameId !== requestedId) { if (lesson?.cover) URL.revokeObjectURL(lesson.cover); return; }
    if (lesson) {
      if ((activeLesson?.local || activeLesson?.rom) && activeLesson.cover) URL.revokeObjectURL(activeLesson.cover);
      activeLesson = lesson; play(lesson);
    }
    return;
  }
  const lesson =
    history.state?.page === "lesson"
      ? lessons.find((entry) => entry.id === history.state.gameId)
      : null;
  if (lesson && activeLesson?.id !== lesson.id) {
    if (activeLesson?.local && activeLesson.cover) URL.revokeObjectURL(activeLesson.cover);
    activeLesson = lesson;
    play(lesson, favorites.has(lesson.id));
  } else if (!lesson) closePlayer();
}
export function closePlayer() {
  player?.closeLesson({ animate: true });
  if ((activeLesson?.local || activeLesson?.rom) && activeLesson.cover) URL.revokeObjectURL(activeLesson.cover);
  activeLesson = null;
}
function launchLesson(lesson) {
  const allowed = checkDownload(lesson);
  if (allowed === true) startLesson(lesson);
  else allowed.then(ok => { if (ok) startLesson(lesson); });
}
export async function launchById(id) {
  await prepareLibrary();
  const lesson = lessons.find(entry => entry.id === id);
  if (lesson && activeLesson?.id !== id) launchLesson(lesson);
}
function startLesson(lesson) {
  const recent = readStorage('ubichi:recent', []);
  const before = Array.isArray(recent) && recent.find((entry) => entry?.id === lesson.id);
  if (getSettings().saveRecent) saveStorage(
    'ubichi:recent',
    [
      { id: lesson.id, time: Date.now(), plays: before ? (before.plays || 1) + 1 : 1 },
      ...(Array.isArray(recent) ? recent.filter((entry) => entry.id !== lesson.id) : []),
    ].slice(0, 100),
  );
  if (getSettings().gameNewTab && !lesson.local && !inGameTab() && openInTab(lesson)) { renderLessons(); return; }
  window.dispatchEvent(
    new CustomEvent('ubichi:navigate', { detail: { page: "lesson", gameId: lesson.id } }),
  );
}
function lessonAddress(path) {
  const address = new URL(path, location.href);
  if (!['https:', 'http:'].includes(address.protocol)) {
    throw new Error('Game files must use an HTTP or HTTPS address');
  }
  return address.href;
}
export async function loadLessons() {
  if (catalogLoading) return;
  catalogLoading = true;
  document.getElementById('lesson-count').hidden = true;
  const status = document.getElementById("lesson-status");
  status.textContent = 'Loading games';
  delete status.dataset.empty;
  status.hidden = filter === "your-lessons";
  document.getElementById("retry-lessons").hidden = true;
  try {
    const response = await fetch('json/math.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error('Could not read json/math.json');
    const entries = await response.json();
    if (!Array.isArray(entries))
      throw new Error('json/math.json must contain an array');
    const ids = new Set();
    lessons = entries.map((entry, index) => {
      if (
        !entry ||
        typeof entry.name !== 'string' ||
        !entry.name.trim() ||
        typeof entry.url !== 'string' ||
        !entry.url.trim()
      ) {
        throw new Error(`Game ${index + 1} needs a name and URL`);
      }
      const id = String(
        entry.id || entry.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-'),
      );
      if (ids.has(id)) throw new Error(`Duplicate game ID: ${id}`);
      ids.add(id);
      return {
        id,
        name: entry.name.trim(),
        url: lessonAddress(entry.url),
        singleFile: entry.singleFile === true && !entry.external,
        useFrameUrl: entry.useFrameUrl === true && !entry.external,
        cover: entry.cover ? lessonAddress(entry.cover) : '',
        card: entry.card ? lessonAddress(entry.card) : '',
        loader: entry.loader === true,
        packed: entry.packed === true,
        jspi: entry.jspi === true,
        threads: entry.threads === true,
        external: entry.external === true,
        app: entry.app === true,
        microphone: entry.microphone === true,
      };
    });
    games = lessons.filter(lesson => !lesson.app);
    catalogLoaded = true;
    renderLessons();
    if (history.state?.page === "lesson") showLesson();
  } catch (error) {
    console.error(error);
    lessons = games = [];
    document.getElementById('lesson-count').hidden = true;
    document.getElementById("lesson-grid").replaceChildren();
    status.textContent = 'Games could not load';
    delete status.dataset.empty;
    status.hidden = filter === "your-lessons";
    document.getElementById("retry-lessons").hidden = filter === "your-lessons";
  } finally {
    catalogLoading = false;
  }
}
const arrivals = [];
let settling;
function arrive(show) {
  arrivals.push(show);
  settling ||= setTimeout(() => { settling = 0; for (const each of arrivals.splice(0)) each(); }, 220);
}
const nearby = new IntersectionObserver(entries => {
  for (const { isIntersecting, target } of entries) if (isIntersecting) { nearby.unobserve(target); target.loadArtwork?.(); }
}, { root: document.getElementById('view-lessons'), rootMargin: '600px 0px' });
function updateArtwork(card, lesson, portrait, grouped) {
  const source = portrait || lesson.cover;
  if (card.artworkSource === source && card.artworkPortrait === portrait) return;
  card.artworkSource = source;
  card.artworkPortrait = portrait;
  const image = card.querySelector('img');
  const placeholder = card.querySelector('.cover-placeholder');
  const surface = card.querySelector(".lesson-art");
  surface.classList.toggle('is-loading-art', Boolean(source));
  surface.classList.toggle('has-art', image.classList.contains('art-ready'));
  placeholder.hidden = true;
  if (!source) {
    image.hidden = true;
    placeholder.hidden = false;
    return;
  }
  image.width = portrait ? 400 : 512;
  image.height = portrait ? 600 : 512;
  const alternate = portrait ? lesson.cover : lesson.card;
  let retried = false, usedAlternate = false;
  const fail = () => {
    if (image.onerror !== fail) return;
    if (!retried) {
      retried = true;
      const retry = new URL(source);
      retry.searchParams.set('retry', '1');
      setTimeout(() => {
        if (image.onerror === fail) load(retry.href);
      }, 500);
      return;
    }
    if (alternate && alternate !== source && !usedAlternate) {
      usedAlternate = true;
      load(alternate);
      return;
    }
    image.onerror = null;
    card.artworkSource = null;
    surface.classList.remove('is-loading-art');
    image.hidden = true;
    placeholder.hidden = false;
  };
  const load = url => {
    if (!grouped) { image.src = url; return; }
    const art = new Image();
    art.onload = () => arrive(() => { if (image.onerror === fail) { image.src = url; image.onload(); } });
    art.onerror = fail;
    art.src = url;
  };
  image.loading = grouped ? 'eager' : 'lazy';
  image.decoding = 'async';
  image.onload = () => {
    if (image.onerror !== fail) return;
    image.onerror = null;
    image.hidden = false;
    image.classList.add('art-ready');
    surface.classList.remove('is-loading-art');
  };
  image.onerror = fail;
  image.hidden = false;
  nearby.unobserve(card);
  if (!grouped) { image.src = source; return; }
  card.loadArtwork = () => { if (image.onerror === fail) load(source); };
  nearby.observe(card);
}
function renderCards(grid, visibleLessons, settings, added) {
  const compact = grid.classList.contains('compact-track');
  const posters = grid.classList.contains('poster-track') && settings.theme !== 'windows7';
  const existing = new Map(
    added ? [] : [...grid.children].map((card) => [card.dataset.lessonId, card]),
  );
  const ordered = [];
  const template = document.getElementById("lesson-card-template");
  for (const lesson of visibleLessons) {
    const previous = existing.get(lesson.id);
    const card = previous || template.content.firstElementChild.cloneNode(true);
    card.dataset.lessonId = lesson.id;
    const name = card.querySelector(".lesson-name");
    if (!previous || name.title !== lesson.name) {
      const label = document.createElement('span');
      label.className = 'game-title';
      label.textContent = lesson.name;
      name.replaceChildren(label);
      name.title = lesson.name;
    }
    for (const button of card.querySelectorAll(".lesson-launch")) {
      button.setAttribute('aria-label', `${lesson.app ? 'Open' : 'Play'} ${lesson.name}`);
      if (!previous) button.addEventListener('click', () => launchLesson(lesson));
    }
    const tags = categories(lesson.id);
    name.dataset.genre = filter === 'emulator' && !shelf ? includedSystem(lesson.id) : compact ? tags.slice(0, 2).join(', ') : grid.dataset.genre ? tags.find(tag => tag !== grid.dataset.genre) || grid.dataset.genre : tags.includes(picker.value) ? picker.value : tags[0] || '';
    const portrait = !compact && (posters || settings.gameLayout === 'cards') && lesson.card;
    card.classList.toggle('has-poster', Boolean(portrait));
    updateArtwork(card, lesson, portrait, grid.id === 'lesson-grid' && settings.theme !== 'windows7');
    const favorite = card.querySelector('.favorite-button');
    const saved = favorites.has(lesson.id);
    favorite.setAttribute('aria-pressed', String(saved));
    favorite.setAttribute(
      'aria-label',
      `${saved ? 'Unfavorite' : 'Favorite'} ${lesson.name}`,
    );
    if (!previous) favorite.addEventListener('click', () => toggleFavorite(lesson.id, favorite));
    ordered.push(card);
  }
  if (added) { grid.append(...ordered); return ordered; }
  const wanted = new Set(ordered);
  for (const card of [...grid.children]) if (!wanted.has(card)) card.remove();
  for (let index = 0; index < ordered.length; index++) if (grid.children[index] !== ordered[index]) grid.insertBefore(ordered[index], grid.children[index] || null);
}
const picker = document.getElementById('lesson-genre');
const toolbar = document.querySelector('.library-toolbar');
const jump = document.getElementById('jump-to-games');
const catalogTitle = document.getElementById('all-games-title');
jump.onclick = () => {
  catalogTitle.scrollIntoView({ block: 'start', behavior: getSettings().motion ? 'smooth' : 'instant' });
  catalogTitle.focus({ preventScroll: true });
};
const classic = () => document.documentElement.dataset.theme === 'windows7';
const library = document.getElementById('page-lessons');
const chips = document.createElement('div');
chips.id = 'genre-chips';
chips.setAttribute('role', 'group');
chips.setAttribute('aria-label', 'Genre');
for (const genre of Object.keys(genres)) {
  picker.add(new Option(genre, genre));
  const chip = document.createElement('button');
  chip.textContent = genre;
  chip.dataset.genre = genre;
  chip.onclick = () => {
    if (!shelf) openShelf({ title: genre, genre });
    else if (shelf.genre !== genre) {
      history.replaceState({ page: 'lessons', shelf: { title: genre, genre } }, '');
      renderLessons(true);
      gamesScroller().scrollTop = 0;
      chip.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
  };
  chips.append(chip);
}
toolbar.after(chips);
let coverFlow, coverTask, covers;
function showCovers(...next) {
  covers = next;
  if (coverFlow) coverFlow.render(...covers);
  else if (document.documentElement.dataset.theme === 'coverflow') coverTask ||= import('./flow.js').then(({ setupCoverFlow }) => {
    coverFlow = setupCoverFlow(launchLesson, id => lessons.find(lesson => lesson.id === id));
    toolbar.after(coverFlow.stage);
    coverFlow.render(...covers);
  }).catch(() => { coverTask = undefined; });
}
const shelfBar = document.createElement('header');
shelfBar.id = 'shelf-bar';
shelfBar.hidden = true;
shelfBar.innerHTML = '<button aria-label="Back" title="Back"><svg aria-hidden="true"><use href="assets/symbols.svg#arrow_back"></use></svg></button><h1 tabindex="-1"></h1><span></span>';
library.prepend(shelfBar);
let shelf = null;
let shelfScroll = 0;
let shelfOpener;
function showShelf() {
  renderLessons(true);
  if (getSettings().motion && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    library.animate([{ opacity: 0, transform: `translateY(${shelf ? 16 : -16}px)` }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.05, .7, .1, 1)' });
  }
}
function openShelf(next) {
  shelfOpener = document.activeElement;
  shelfScroll = gamesScroller().scrollTop;
  history.pushState({ page: 'lessons', shelf: next }, '');
  showShelf();
  gamesScroller().scrollTop = 0;
  chips.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  shelfBar.querySelector('h1').focus({ preventScroll: true });
}
shelfBar.querySelector('button').onclick = () => history.back();
export function syncShelf() {
  if (!shelf === !history.state?.shelf) return false;
  showShelf();
  gamesScroller().scrollTop = shelf ? 0 : shelfScroll;
  if (!shelf) shelfOpener?.focus({ preventScroll: true });
  return true;
}
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !event.defaultPrevented && !shelfBar.hidden && document.documentElement.dataset.page === 'lessons' && !document.querySelector(':is(dialog[open], :popover-open, .is-reordering)')) history.back();
});
document.querySelector('.site-nav [data-page=lessons]').addEventListener('click', () => {
  if (shelf && document.documentElement.dataset.page === 'lessons') history.back();
});
function updateLibraryFilter() {
  const top = toolbar.getBoundingClientRect().top;
  renderLessons();
  gamesScroller().scrollTop += toolbar.getBoundingClientRect().top - top;
}
picker.addEventListener('change', updateLibraryFilter);
const discovery = document.getElementById('discovery');
const refreshPicks = document.createElement('button');
refreshPicks.className = 'refresh-picks';
refreshPicks.title = 'Refresh recommendations';
refreshPicks.setAttribute('aria-label', refreshPicks.title);
refreshPicks.setAttribute('aria-controls', 'suggested-games');
refreshPicks.innerHTML = '<svg aria-hidden="true"><use href="assets/symbols.svg#refresh"></use></svg>';
function createRow(id, compact = false) {
  const section = document.createElement('section');
  const controls = document.createElement('div');
  controls.className = 'browse-heading';
  const heading = document.createElement('h2');
  const toggle = document.createElement('button');
  toggle.className = 'row-toggle';
  const titleText = document.createElement('span');
  toggle.innerHTML = '<svg aria-hidden="true"><use href="assets/symbols.svg#arrow_back"></use></svg>';
  toggle.prepend(titleText);
  heading.append(toggle);
  controls.append(heading);
  if (id === 'suggested-games') controls.append(refreshPicks);
  const strip = document.createElement('div');
  strip.id = id;
  strip.className = 'browse-track';
  if (compact) strip.classList.add('compact-track');
  strip.setAttribute('role', 'group');
  const arrows = [-1, 1].map(direction => {
    const button = document.createElement('button');
    button.className = 'browse-arrow';
    button.innerHTML = `<svg aria-hidden="true"><use href="assets/symbols.svg#keyboard_arrow_${direction < 0 ? 'left' : 'right'}"></use></svg>`;
    button.onclick = () => {
      const sign = document.dir === 'rtl' ? -direction : direction;
      const gap = parseFloat(getComputedStyle(strip).columnGap);
      const step = strip.firstElementChild.getBoundingClientRect().width + gap;
      const columns = Math.max(1, Math.floor((strip.clientWidth + gap) / step));
      strip.scrollBy({ left: sign * step * columns, behavior: getSettings().motion ? 'smooth' : 'instant' });
    };
    controls.append(button);
    return button;
  });
  function update() {
    const end = strip.scrollWidth - strip.clientWidth;
    const offset = Math.abs(strip.scrollLeft);
    const expanded = strip.classList.contains('expanded');
    toggle.disabled = !expanded && end <= 1;
    if (classic()) toggle.setAttribute('aria-expanded', String(expanded));
    else toggle.removeAttribute('aria-expanded');
    for (const arrow of arrows) arrow.hidden = expanded || end <= 1;
    arrows[0].disabled = offset < 1;
    arrows[1].disabled = offset >= end - 1;
  }
  function setExpanded(expanded) {
    strip.classList.toggle('expanded', expanded);
    strip.scrollLeft = 0;
    update();
  }
  let shown = [];
  toggle.onclick = () => {
    if (classic()) setExpanded(!strip.classList.contains('expanded'));
    else openShelf({ title: previousTitle, ids: shown });
  };
  new ResizeObserver(update).observe(strip);
  strip.addEventListener('scroll', update);
  section.append(controls, strip);
  discovery.append(section);
  let previousTitle;
  return (title, games, settings, all = games) => {
    section.hidden = !games.length;
    shown = all.map(game => game.id);
    if (!classic() && strip.classList.contains('expanded')) setExpanded(false);
    if (previousTitle !== title) {
      previousTitle = title;
      titleText.textContent = title;
      strip.setAttribute('aria-label', title);
      arrows[0].setAttribute('aria-label', 'Previous ' + title);
      arrows[1].setAttribute('aria-label', 'Next ' + title);
      setExpanded(false);
    }
    const changed = strip.firstElementChild?.dataset.lessonId !== games[0]?.id;
    renderCards(strip, games, settings);
    if (changed) strip.scrollLeft = 0;
    update();
  };
}
const featuredRow = createRow('featured-games');
const suggestedRow = createRow('suggested-games', true);
const relatedRow = createRow('related-games', true);
const featuredTrack = document.getElementById('featured-games');
featuredTrack.classList.add('poster-track');
const flipped = countClicks(3, () => unlockTheme('coverflow'), 5000);
let featuredEnd = false;
featuredTrack.addEventListener('scroll', () => {
  const end = featuredTrack.scrollWidth - featuredTrack.clientWidth, offset = Math.abs(featuredTrack.scrollLeft);
  if (end < 2 || (featuredEnd ? offset > 1 : offset < end - 1)) return;
  featuredEnd = !featuredEnd;
  flipped();
});
const placeLabel = document.getElementById('games-place');
const details = document.getElementById('game-details');
const content = document.querySelector('.games-content');
let shownPlace, shownDetails, itemCount = 0;
function showPlace(collection) {
  const name = collection || { apps: 'Apps', collections: 'Collections', emulator: 'Emulator', favorites: 'Favorites', recent: 'Recent' }[filter] || 'All games';
  if (shownPlace === name) return;
  shownPlace = name;
  placeLabel.translate = !collection;
  placeLabel.textContent = name;
}
function showDetails(id) {
  const lesson = lessons.find(entry => entry.id === id);
  const key = lesson ? lesson.id : itemCount;
  if (shownDetails === key || document.documentElement.dataset.theme !== 'windows7') return;
  shownDetails = key;
  details.querySelector('img').src = lesson?.cover || 'assets/s20.ico';
  details.querySelector('strong').textContent = lesson ? lesson.name : itemCount + (itemCount === 1 ? ' item' : ' items');
  details.querySelector('span').textContent = lesson ? categories(lesson.id).join(', ') : '';
}
for (const event of ['pointerover', 'focusin']) content.addEventListener(event, ({ target }) => showDetails(target.closest('.lesson-card')?.dataset.lessonId));
content.addEventListener('pointerleave', () => showDetails());
let recommendations;
let day = localDay();
let midnightTimer;
const seen = new Map();
let round = 0;
function resetPicks() {
  seen.clear();
  round = 0;
  recommendations = null;
}
function scheduleDailyPicks() {
  clearTimeout(midnightTimer);
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  midnightTimer = setTimeout(scheduleDailyPicks, midnight - now + 100);
  if (day === localDay(now)) return;
  day = localDay(now);
  resetPicks();
  if (catalogLoaded) renderLessons();
}
scheduleDailyPicks();
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) scheduleDailyPicks();
});
window.addEventListener('pageshow', scheduleDailyPicks);
function updateDeviceButtons() {
  const names = { pc: 'PC', mobile: 'Mobile', controller: 'Controller' };
  const label = names[detectedDevice];
  autoButton.textContent = 'Auto';
  if (deviceMode === 'auto') {
    const icon = deviceButtons.find(button => button.dataset.device === detectedDevice).querySelector('svg');
    autoButton.prepend(icon.cloneNode(true));
  }
  autoButton.title = 'Automatic recommendations for ' + label;
  autoButton.setAttribute('aria-label', autoButton.title);
  for (const button of deviceButtons) button.setAttribute('aria-pressed', String(button.dataset.device === deviceMode));
  devicePicker.value = deviceMode;
  devicePicker.dispatchEvent(new Event('ubichi:sync'));
}
function detectDevice() {
  const next = hasController() ? 'controller' : isMobileDevice() ? 'mobile' : 'pc';
  if (next === detectedDevice) return;
  detectedDevice = next;
  updateDeviceButtons();
  if (deviceMode !== 'auto') return;
  resetPicks();
  if (catalogLoaded) renderLessons();
}
detectDevice();
for (const event of ['gamepadconnected', 'gamepaddisconnected', 'pageshow', 'focus']) {
  window.addEventListener(event, detectDevice);
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) detectDevice();
});
for (const button of deviceButtons) {
  button.onclick = () => {
    if (deviceMode === button.dataset.device) return;
    deviceMode = button.dataset.device;
    saveStorage(deviceKey, deviceMode);
    updateDeviceButtons();
    collections.close();
    resetPicks();
    if (catalogLoaded) renderLessons();
  };
}
refreshPicks.onclick = () => {
  if (!recommendations) return;
  round++;
  for (const game of recommendations.suggested) seen.set(game.id, round);
  renderLessons();
  if (getSettings().motion && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    refreshPicks.querySelector('svg').animate([{ rotate: '0deg' }, { rotate: '360deg' }], { duration: 380, easing: 'ease-out' });
  }
};
function renderLessons(keepPicks = false) {
  if (document.getElementById("lesson-grid").classList.contains('is-reordering')) return;
  const settings = getSettings();
  const savedRecent = readStorage('ubichi:recent', []);
  const recent = new Map(
    (Array.isArray(savedRecent) ? savedRecent : [])
      .filter((entry) => typeof entry?.id === 'string' && Number.isFinite(entry.time))
      .map((entry) => [entry.id, entry.time]),
  );
  if (history.state?.page === 'lessons') shelf = !classic() && history.state.shelf || null;
  const plays = new Map([...recent.keys()].map(id => [id, savedRecent.find(entry => entry?.id === id).plays || 1]));
  const query = shelf ? '' : search.trim().toLocaleLowerCase();
  const library = filter === 'all';
  document.getElementById('page-lessons').dataset.view = filter;
  const apps = !shelf && filter === 'apps';
  const groups = !shelf && filter === 'collections';
  const emulator = !shelf && filter === 'emulator';
  const genre = shelf || groups ? '' : classic() ? picker.value : picker.value = '';
  const device = apps || groups || emulator || deviceMode === 'auto' ? '' : deviceMode;
  const pool = apps ? lessons.filter(lesson => lesson.app) : shelf || library && !query ? games : lessons;
  const runs = game => !game.jspi || !jspiMissing();
  const available = device ? pool.filter(game => matchesDevice(game.id, device) && (device === 'pc' || runs(game))) : deviceMode === 'auto' && !query && (library || shelf) && !apps ? pool.filter(runs) : pool;
  const collectionOpen = collections.render(shelf || genre || device ? 'hidden' : filter, query);
  const browsing = !shelf && library && !collectionOpen && !query && !genre;
  document.getElementById('genre-control').hidden = !library || !!collectionOpen;
  document.getElementById('device-control').hidden = document.getElementById('device-filters').hidden = apps || groups || emulator;
  document.getElementById('lesson-sort').closest('.library-tools').hidden = groups && !collectionOpen || emulator;
  setEmulatorFilter(emulator, query, lessons);
  document.querySelector('.games-root').textContent = apps && !classic() ? 'Apps' : 'Games';
  const field = document.getElementById('lesson-search');
  field.placeholder = field.labels[0].textContent = apps ? 'Search apps' : groups ? 'Search collections' : 'Search games';
  chips.hidden = !browsing && !shelf?.genre;
  for (const chip of chips.children) chip.setAttribute('aria-current', String(chip.dataset.genre === shelf?.genre));
  document.getElementById('page-lessons').classList.toggle('shelf-open', Boolean(shelf));
  document.getElementById('page-lessons').classList.toggle('collection-open', Boolean(collectionOpen));
  shelfBar.hidden = !shelf;
  toolbar.hidden = !!collectionOpen && document.documentElement.dataset.theme !== 'windows7';
  catalogTitle.hidden = !browsing || !catalogLoaded;
  showPlace(collectionOpen ? collections.current() : '');
  discovery.hidden = !browsing || !catalogLoaded || settings.theme === 'coverflow';
  if (!discovery.hidden) {
    if (keepPicks !== true || !recommendations) {
      const playable = deviceMode === 'auto' ? games.filter(game => matchesDevice(game.id, detectedDevice) && runs(game)) : available;
      recommendations = discover(playable, recent, favorites, day, seen, games, plays);
    }
    const { picks, last, suggested, related, more } = recommendations;
    featuredRow('Featured', picks, settings);
    suggestedRow('For you', suggested, settings, more);
    relatedRow(last ? 'Because you played ' + last.name : '', related, settings);
  }
  const visibleLessons = shelf ? shelf.genre ? available.filter(game => categories(game.id).includes(shelf.genre)) : shelf.ids.map(id => lessons.find(game => game.id === id)).filter(Boolean) : available.filter((lesson) => {
    const matchesSearch = lesson.name.toLocaleLowerCase().includes(query);
    const matchesFilter = apps ||
      (emulator && includedSystem(lesson.id)) ||
      ((library || groups && collectionOpen) && (!genre || categories(lesson.id).includes(genre)) && (!collectionOpen || collectionOpen.has(lesson.id))) ||
      (filter === 'favorites' && favorites.has(lesson.id)) ||
      (filter === 'recent' && recent.has(lesson.id));
    return matchesSearch && matchesFilter;
  });
  if (shelf) {
    const title = shelfBar.querySelector('h1');
    if (title.dataset.title !== shelf.title) {
      title.dataset.title = shelf.title;
      title.textContent = shelf.title;
    }
    shelfBar.lastElementChild.textContent = visibleLessons.length + (visibleLessons.length === 1 ? ' game' : ' games');
  }
  const count = document.getElementById('lesson-count');
  jump.hidden = !catalogLoaded;
  jump.disabled = discovery.hidden;
  jump.setAttribute('aria-label', discovery.hidden ? 'Matching games' : 'Go to all games');
  count.hidden = !catalogLoaded || groups && !collectionOpen || emulator || filter === 'your-lessons';
  const size = apps ? available.length : games.length;
  const total = `${size.toLocaleString()} ${apps ? 'app' : 'game'}${size === 1 ? '' : 's'}`;
  count.textContent = query || !library && !apps || collectionOpen || genre || device || available.length < pool.length
    ? `${visibleLessons.length.toLocaleString()} of ${total}`
    : total;
  itemCount = groups && !collectionOpen ? document.getElementById('collections-grid').children.length : visibleLessons.length;
  showDetails();
  const savedOrder = readStorage('ubichi:game-order', []);
  const order = Array.isArray(savedOrder) ? savedOrder : [];
  const newPorts = ['pjsk', 'hiveswap-act-1', 'fnf-vslice', 'drive-mad', 'flowfree', 'geometry-dash-world', 'geometry-dash-subzero', 'geometry-dash-meltdown', 'nathanrun', 'simulacra', 'megabonk', 'shrek-kart'].filter(id => !order.includes(id));
  const ranks = new Map([...newPorts, ...order].map((id, index) => [id, index]));
  if (!shelf?.ids) {
    if (settings.gameSort === 'default') visibleLessons.sort((a, b) => (ranks.get(a.id) ?? 1e6) - (ranks.get(b.id) ?? 1e6));
    if (settings.gameSort === 'name')
      visibleLessons.sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true }),
      );
    else if (settings.gameSort === 'recent' || filter === 'recent')
      visibleLessons.sort((a, b) => (recent.get(b.id) || 0) - (recent.get(a.id) || 0));
    else if (settings.gameSort === 'played') {
      const played = readPlaytime().games;
      visibleLessons.sort((a, b) => (played[b.id]?.time || 0) - (played[a.id]?.time || 0));
    }
    if (settings.favoritesFirst && filter !== 'recent') visibleLessons.sort((a, b) => favorites.has(b.id) - favorites.has(a.id));
  }
  const grid = document.getElementById("lesson-grid");
  grid.toggleAttribute('data-fixed', Boolean(shelf?.ids));
  if (shelf?.genre) grid.dataset.genre = shelf.genre;
  else delete grid.dataset.genre;
  setYourLessonsFilter(shelf || genre || collectionOpen || device ? 'hidden' : filter, query);
  if (filter === "your-lessons") document.getElementById("retry-lessons").hidden = true;
  place = [filter, shelf?.title, collections.current(), query, genre, device].join('\n');
  room = rooms.get(place) || batch;
  listed = visibleLessons;
  renderCards(grid, listed.slice(0, room), settings);
  watchLastCard();
  showCovers(visibleLessons, recent);
  const status = document.getElementById("lesson-status");
  if (emulator && query && !visibleLessons.length) document.getElementById('included-title').hidden = true;
  status.hidden = visibleLessons.length > 0 || emulator || groups && !collectionOpen && !document.getElementById('collections-library').hidden;
  status.dataset.empty = !lessons.length ? 'games' : query ? 'search' : filter === 'recent' ? 'recent' : collectionOpen ? 'collection' : 'favorites';
  status.textContent = !lessons.length
    ? 'No games yet'
    : query || device
      ? apps ? 'No matching apps' : groups ? 'No matching collections' : 'No matching games'
      : filter === 'recent'
        ? 'No recent games yet'
        : collectionOpen ? 'No games in this collection' : 'No favorites yet';
  for (const button of document.querySelectorAll('[data-filter]')) {
    const selected = button.dataset.filter === filter;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  }
  document.getElementById("lesson-sort").value = settings.gameSort;
  updateSelectionIndicators();
  window.dispatchEvent(new Event('ubichi:games-rendered'));
}
function toggleFavorite(id, button) {
  if (favorites.has(id)) favorites.delete(id);
  else {
    favorites.add(id);
    if (getSettings().motion !== false) button?.querySelector('svg')?.animate([{ scale: .5 }, { scale: 1.3, offset: .4 }, { scale: 1 }], { duration: 500, easing: 'cubic-bezier(.2, 0, 0, 1)' });
  }
  saveStorage('ubichi:favorites', [...favorites]);
  if (activeLesson) player?.setPlayerFavorite(favorites.has(activeLesson.id));
  renderLessons(Boolean(button?.closest('#discovery')));
}
for (const button of document.querySelectorAll('[data-filter]')) {
  button.addEventListener('click', () => {
    filter = button.dataset.filter;
    picker.value = '';
    picker.dispatchEvent(new Event('ubichi:sync'));
    collections.close();
    updateLibraryFilter();
    button.scrollIntoView({ block: 'nearest', inline: 'center', behavior: getSettings().motion === false ? 'instant' : 'smooth' });
  });
}
document.getElementById("lesson-search").addEventListener('input', (event) => {
  search = event.target.value;
  renderLessons();
});
document.getElementById("lesson-search-form").addEventListener('submit', (event) => {
  event.preventDefault();
  renderLessons();
});
document.getElementById("retry-lessons").addEventListener('click', loadLessons);
document
  .getElementById("lesson-sort")
  .addEventListener('change', (event) =>
    updateSettings({ gameSort: event.target.value }),
  );
window.addEventListener('ubichi:settings-change', () => {
  if (catalogLoaded) renderLessons();
});
window.addEventListener('ubichi:recent-change', () => {
  if (catalogLoaded) renderLessons();
});
function refreshFavorites() {
  const saved = readStorage('ubichi:favorites', []);
  favorites = new Set(Array.isArray(saved) ? saved : []);
  if (activeLesson) player?.setPlayerFavorite(favorites.has(activeLesson.id));
  if (catalogLoaded) renderLessons();
}
window.addEventListener('pageshow', refreshFavorites);
window.addEventListener('ubichi:favorites-change', refreshFavorites);
window.addEventListener('storage', (event) => {
  if (event.key === 'ubichi:recent' && catalogLoaded) renderLessons();
  if (event.key === null || event.key === 'ubichi:favorites') refreshFavorites();
});
export function prepareLibrary() {
  if (catalogLoaded) { rooms.clear(); renderLessons(); return Promise.resolve(coverTask); }
  catalogTask ||= loadLessons().then(() => coverTask).finally(() => { catalogTask = undefined; });
  return catalogTask;
}
export function enterLessons() {
  if (history.state?.page === "lesson" && /^(local|rom):/.test(history.state?.gameId)) { showLesson(); return; }
  if (!catalogLoaded && !catalogLoading) loadLessons();
  else if (history.state?.page === "lesson") showLesson();
  else if (catalogLoaded) renderLessons();
}

export { showLesson as "show\u0047ame", loadLessons as "load\u0047ames", enterLessons as "enter\u0047ames" };
