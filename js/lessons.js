import { setupLessonReorder } from './order.js';
import { setupCollections } from './collections.js';
import { setYourLessonsFilter } from './programs.js';
import { localLesson } from './library.js';
import { openLesson, closeLesson, setupPlayer, setPlayerFavorite } from './player.js';
import { updateSelectionIndicators } from './motion.js';
import { checkDownload, inGameTab, leaveGameTab, openInTab } from './launch.js';
const { readStorage, saveStorage, getSettings, updateSettings } =
  window.ubichiPreferences;
const savedFavorites = readStorage('ubichi:favorites', []);
let favorites = new Set(Array.isArray(savedFavorites) ? savedFavorites.map(id => ['suimouse', 'fnf-vs-suicide-mouse'].includes(id) ? 'fnf-suicide-mouse' : id) : []);
if (Array.isArray(savedFavorites) && savedFavorites.some(id => ['suimouse', 'fnf-vs-suicide-mouse'].includes(id))) saveStorage('ubichi:favorites', [...favorites]);
let lessons = [];
let activeLesson = null;
let filter = 'all';
let search = '';
let catalogLoading = false;
let catalogLoaded = false;
let catalogTask;
const collections = setupCollections(() => lessons, () => { if (catalogLoaded) renderLessons(); });
setupLessonReorder(document.getElementById("lesson-grid"), () => lessons.map(lesson => lesson.id));
export async function showLesson() {
  const requestedId = history.state?.gameId;
  if (history.state?.page === "lesson" && requestedId?.startsWith('local:')) {
    if (activeLesson?.id === requestedId) return;
    const lesson = await localLesson(requestedId);
    if (history.state?.page !== "lesson" || history.state?.gameId !== requestedId) { if (lesson?.cover) URL.revokeObjectURL(lesson.cover); return; }
    if (lesson) {
      if (activeLesson?.local && activeLesson.cover) URL.revokeObjectURL(activeLesson.cover);
      activeLesson = lesson; openLesson(lesson);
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
    openLesson(lesson, favorites.has(lesson.id));
  } else if (!lesson) closePlayer();
}
export function closePlayer() {
  closeLesson({ animate: true });
  if (activeLesson?.local && activeLesson.cover) URL.revokeObjectURL(activeLesson.cover);
  activeLesson = null;
}
function launchLesson(lesson) {
  const allowed = checkDownload(lesson);
  if (allowed === true) startLesson(lesson);
  else allowed.then(ok => { if (ok) startLesson(lesson); });
}
function startLesson(lesson) {
  const recent = readStorage('ubichi:recent', []);
  if (getSettings().saveRecent) saveStorage(
    'ubichi:recent',
    [
      { id: lesson.id, time: Date.now() },
      ...(Array.isArray(recent) ? recent.filter((entry) => entry.id !== lesson.id) : []),
    ].slice(0, 100),
  );
  if (getSettings().gameNewTab && !lesson.local && !inGameTab() && openInTab(lesson)) return;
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
        external: entry.external === true,
      };
    });
    catalogLoaded = true;
    renderLessons();
    if (history.state?.page === "lesson") showLesson();
  } catch (error) {
    console.error(error);
    lessons = [];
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
function updateArtwork(card, lesson, portrait) {
  const source = portrait || lesson.cover;
  if (card.artworkSource === source && card.artworkPortrait === portrait) return;
  card.artworkSource = source;
  card.artworkPortrait = portrait;
  const image = card.querySelector('img');
  const placeholder = card.querySelector('.cover-placeholder');
  const surface = card.querySelector(".lesson-art");
  surface.classList.toggle('is-loading-art', Boolean(source));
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
        if (image.onerror === fail) image.src = retry.href;
      }, 500);
      return;
    }
    if (alternate && alternate !== source && !usedAlternate) {
      usedAlternate = true;
      image.src = alternate;
      return;
    }
    image.onerror = null;
    card.artworkSource = null;
    surface.classList.remove('is-loading-art');
    image.hidden = true;
    placeholder.hidden = false;
  };
  image.loading = 'lazy';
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
  image.src = source;
}
function renderLessons() {
  if (document.getElementById("lesson-grid").classList.contains('is-reordering')) return;
  const settings = getSettings();
  const savedRecent = readStorage('ubichi:recent', []);
  const recent = new Map(
    (Array.isArray(savedRecent) ? savedRecent : [])
      .filter((entry) => typeof entry?.id === 'string' && Number.isFinite(entry.time))
      .map((entry) => [entry.id, entry.time]),
  );
  const query = search.trim().toLocaleLowerCase();
  const collectionOpen = collections.render(filter, query);
  const visibleLessons = lessons.filter((lesson) => {
    const matchesSearch = lesson.name.toLocaleLowerCase().includes(query);
    const matchesFilter =
      (filter === 'all' && (!collectionOpen || collections.contains(lesson.id))) ||
      (filter === 'favorites' && favorites.has(lesson.id)) ||
      (filter === 'recent' && recent.has(lesson.id));
    return matchesSearch && matchesFilter;
  });
  const count = document.getElementById('lesson-count');
  count.hidden = !catalogLoaded || filter === 'your-lessons';
  const total = `${lessons.length.toLocaleString()} ${lessons.length === 1 ? 'game' : 'games'}`;
  count.textContent = query || filter !== 'all' || collectionOpen
    ? `${visibleLessons.length.toLocaleString()} of ${total}`
    : total;
  const savedOrder = readStorage('ubichi:game-order', []);
  const order = Array.isArray(savedOrder) ? savedOrder : [];
  const newPorts = ['hiveswap-act-1', 'fnf-vslice', 'drive-mad', 'flowfree', 'geometry-dash-world', 'geometry-dash-subzero', 'geometry-dash-meltdown', 'nathanrun', 'simulacra', 'megabonk', 'shrek-kart'].filter(id => !order.includes(id));
  const ranks = new Map([...newPorts, ...order].map((id, index) => [id, index]));
  if (settings.gameSort === 'default') visibleLessons.sort((a, b) => (ranks.get(a.id) ?? 1e6) - (ranks.get(b.id) ?? 1e6));
  if (settings.gameSort === 'name')
    visibleLessons.sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true }),
    );
  else if (settings.gameSort === 'recent' || filter === 'recent')
    visibleLessons.sort((a, b) => (recent.get(b.id) || 0) - (recent.get(a.id) || 0));
  if (settings.favoritesFirst && filter !== 'recent') visibleLessons.sort((a, b) => favorites.has(b.id) - favorites.has(a.id));
  const grid = document.getElementById("lesson-grid");
  grid.hidden = false;
  setYourLessonsFilter(collectionOpen ? 'hidden' : filter, query);
  document.querySelector('.library-tools').hidden = false;
  if (filter === "your-lessons") document.getElementById("retry-lessons").hidden = true;
  const existing = new Map(
    [...grid.children].map((card) => [card.dataset.lessonId, card]),
  );
  const ordered = [];
  const template = document.getElementById("lesson-card-template");
  for (const lesson of visibleLessons) {
    const previous = existing.get(lesson.id);
    const card = previous || template.content.firstElementChild.cloneNode(true);
    card.dataset.lessonId = lesson.id;
    const name = card.querySelector(".lesson-name");
    if (!previous || name.title !== lesson.name) {
      name.textContent = lesson.name;
      name.title = lesson.name;
    }
    for (const button of card.querySelectorAll(".lesson-launch")) {
      button.setAttribute('aria-label', `Play ${lesson.name}`);
      if (!previous) button.addEventListener('click', () => launchLesson(lesson));
    }
    const portrait = settings.gameLayout === 'cards' && lesson.card;
    card.classList.toggle('has-poster', Boolean(portrait));
    updateArtwork(card, lesson, portrait);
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
  const wanted = new Set(ordered);
  for (const card of [...grid.children]) if (!wanted.has(card)) card.remove();
  for (let index = 0; index < ordered.length; index++) if (grid.children[index] !== ordered[index]) grid.insertBefore(ordered[index], grid.children[index] || null);
  const status = document.getElementById("lesson-status");
  status.hidden = visibleLessons.length > 0;
  status.dataset.empty = !lessons.length ? 'games' : query ? 'search' : filter === 'recent' ? 'recent' : collectionOpen ? 'collection' : 'favorites';
  status.textContent = !lessons.length
    ? 'No games yet'
    : query
      ? 'No games found'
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
}
function toggleFavorite(id, button) {
  if (favorites.has(id)) favorites.delete(id);
  else {
    favorites.add(id);
    if (getSettings().motion !== false) button?.querySelector('svg')?.animate([{ scale: .5 }, { scale: 1.3, offset: .4 }, { scale: 1 }], { duration: 500, easing: 'cubic-bezier(.2, 0, 0, 1)' });
  }
  saveStorage('ubichi:favorites', [...favorites]);
  if (activeLesson) setPlayerFavorite(favorites.has(activeLesson.id));
  renderLessons();
}
for (const button of document.querySelectorAll('[data-filter]')) {
  button.addEventListener('click', () => {
    filter = button.dataset.filter;
    collections.close();
    renderLessons();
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
  if (activeLesson) setPlayerFavorite(favorites.has(activeLesson.id));
  if (catalogLoaded) renderLessons();
}
window.addEventListener('pageshow', refreshFavorites);
window.addEventListener('ubichi:favorites-change', refreshFavorites);
window.addEventListener('storage', (event) => {
  if (event.key === null || event.key === 'ubichi:favorites') refreshFavorites();
});
setupPlayer({
  onClose: () => {
    if (inGameTab()) leaveGameTab();
    else if (history.state?.fromGames) history.back();
    else
      window.dispatchEvent(
        new CustomEvent('ubichi:navigate', {
          detail: { page: "lessons", replace: true },
        }),
      );
  },
  onFavorite: () => {
    if (activeLesson) toggleFavorite(activeLesson.id, document.getElementById('favorite-lesson'));
  },
});
export function prepareLibrary() {
  if (catalogLoaded) { renderLessons(); return Promise.resolve(); }
  catalogTask ||= loadLessons().finally(() => { catalogTask = undefined; });
  return catalogTask;
}
export function enterLessons() {
  if (history.state?.page === "lesson" && history.state?.gameId?.startsWith('local:')) { showLesson(); return; }
  if (!catalogLoaded && !catalogLoading) loadLessons();
  else if (history.state?.page === "lesson") showLesson();
  else if (catalogLoaded) renderLessons();
}

export { showLesson as "show\u0047ame", loadLessons as "load\u0047ames", enterLessons as "enter\u0047ames" };
