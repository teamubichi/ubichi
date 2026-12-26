import { captureContainer, transformContainer } from './fx.js';
import { bundles } from './dsc.js';
import { gamesScroller } from './scroll.js';
let upgradeCheckbox;
function loadControls() {
  if (!upgradeCheckbox && !document.documentElement.classList.contains('plain-controls'))
    return import('./vendor/controls.js').then(module => { upgradeCheckbox = module.upgradeCheckbox; }, () => {});
}
const storageKey = 'ubichi:collections';
export function validateCollections(value) {
  if (!Array.isArray(value) || value.length > 100) throw new Error('Invalid collections');
  const ids = new Set();
  for (const item of value) {
    if (!item || typeof item.id !== 'string' || !item.id || ids.has(item.id) || typeof item.name !== 'string' || !item.name.trim() || item.name.length > 48 || !Array.isArray(item.games) || item.games.length > 500 || item.games.some(id => typeof id !== 'string')) throw new Error('Invalid collection');
    ids.add(item.id);
  }
  return value;
}
export function readCollections() {
  try { return validateCollections(window.ubichiPreferences.readStorage(storageKey, [])); }
  catch { return []; }
}
const classic = () => document.documentElement.dataset.theme === 'windows7';
function mosaic(ids, lessons) {
  const cover = document.createElement('span'); cover.className = 'collection-cover';
  const visible = ids.map(id => lessons.find(lesson => lesson.id === id)).filter(Boolean).slice(0, classic() ? 4 : 3);
  const posters = !classic() && visible.length === 3;
  cover.dataset.count = String(visible.length);
  for (const lesson of visible) {
    const cell = document.createElement('span');
    const source = posters && lesson.card || lesson.cover;
    if (source) {
      const image = document.createElement('img'); image.src = source; image.decoding = 'async'; image.alt = ''; image.loading = 'lazy';
      image.addEventListener('error', () => image.remove()); cell.append(image);
    }
    cover.append(cell);
  }
  return cover;
}
export function setupCollections(getLessons, refresh, showAll) {
  let activeId = null;
  const root = document.getElementById('collections-library');
  const grid = document.getElementById('collections-grid');
  const expand = document.querySelector('#collections-title button');
  const title = document.querySelector('#collections-title > span');
  expand.onclick = showAll;
  const active = () => activeId && (bundles.find(item => item.id === activeId) || readCollections().find(item => item.id === activeId));
  let previousScroll = 0;
  function persist(items) {
    validateCollections(items);
    if (window.ubichiPreferences.saveStorage(storageKey, items) === false) throw new Error('Could not save the collection');
    window.dispatchEvent(new Event('ubichi:collections-change'));
  }
  async function edit(item) {
    await loadControls();
    const lessons = getLessons();
    const chosen = new Set(item?.games || []);
    const dialog = document.createElement('dialog'); dialog.className = 'collection-dialog';
    dialog.innerHTML = `<form><div class="collection-editor-heading"><h2>${item ? 'Edit collection' : 'New collection'}</h2></div>
      <label class="sr-only" for="collection-name">Collection name</label><input id="collection-name" name="name" class="collection-name-input" placeholder="Collection name" maxlength="48" required>
      <label class="sr-only" for="collection-search">Find games</label><input id="collection-search" type="search" placeholder="Find games" autocomplete="off">
      <div class="collection-picker" role="group" aria-label="Games in collection"></div><p class="collection-error" role="alert"></p>
      <div class="collection-editor-actions"><button class="text-button" type="button" data-remove ${item ? '' : 'hidden'}>Delete collection</button><span></span><button class="text-button" type="button" data-cancel>Cancel</button><button class="button" type="submit">${item ? 'Save' : 'Create'}</button></div></form>`;
    const form = dialog.querySelector('form'), picker = dialog.querySelector('.collection-picker');
    form.elements.name.value = item?.name || '';
    let disposeChoices = [];
    function renderPicker(query = '') {
      for (const dispose of disposeChoices) dispose();
      disposeChoices = [];
      picker.replaceChildren(...lessons.filter(lesson => lesson.name.toLocaleLowerCase().includes(query.toLocaleLowerCase())).map(lesson => {
        const label = document.createElement(document.documentElement.dataset.theme === 'windows7' ? 'label' : 'div'); label.className = 'collection-choice';
        const checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.checked = chosen.has(lesson.id);
        checkbox.setAttribute('aria-label', lesson.name);
        checkbox.addEventListener('change', () => { checkbox.checked ? chosen.add(lesson.id) : chosen.delete(lesson.id); });
        const image = document.createElement('img'); image.src = lesson.cover; image.alt = ''; image.loading = 'lazy';
        const name = document.createElement('span'); name.textContent = lesson.name;
        label.append(checkbox, image, name);
        if (upgradeCheckbox && !document.documentElement.classList.contains('plain-controls'))
          disposeChoices.push(upgradeCheckbox(checkbox));
        return label;
      }));
    }
    renderPicker();
    dialog.querySelector('#collection-search').addEventListener('input', event => renderPicker(event.target.value));
    form.addEventListener('submit', event => {
      event.preventDefault();
      const next = { id: item?.id || crypto.randomUUID(), name: form.elements.name.value.trim(), games: [...chosen] };
      try {
        const current = readCollections();
        const items = item ? current.map(value => value.id === item.id ? next : value) : [...current, next];
        persist(items); dialog.close();
      } catch (error) { dialog.querySelector('[role="alert"]').textContent = error.message; }
    });
    dialog.querySelector('[data-cancel]').onclick = () => dialog.close();
    dialog.querySelector('[data-remove]').onclick = () => {
      const button = dialog.querySelector('[data-remove]');
      if (button.dataset.confirm !== 'true') { button.dataset.confirm = 'true'; button.textContent = 'Delete this collection?'; return; }
      activeId = null; persist(readCollections().filter(value => value.id !== item.id)); dialog.close();
    };
    dialog.addEventListener('close', () => { for (const dispose of disposeChoices) dispose(); dialog.remove(); }); document.body.append(dialog); dialog.showModal();
  }
  document.getElementById('create-collection').onclick = () => edit();
  document.getElementById('edit-collection').onclick = () => { if (active()) edit(active()); };
  document.getElementById('collections-back').onclick = () => {
    const source = captureContainer(document.getElementById("lesson-grid"));
    const id = activeId; activeId = null; refresh(true);
    gamesScroller().scrollTop = previousScroll;
    transformContainer(source, [...grid.children].find(button => button.dataset.collectionId === id));
  };
  window.addEventListener('ubichi:collections-change', refresh);
  window.addEventListener('storage', event => { if (event.key === storageKey || event.key === null) refresh(); });
  return {
    close() { activeId = null; },
    current: () => active()?.name,
    render(filter, query) {
      root.hidden = filter !== 'all' && filter !== 'collections';
      if (root.hidden) return false;
      const current = active();
      const page = filter === 'collections';
      root.classList.toggle('collections-page', page && !current);
      title.hidden = !current && !query && !page;
      title.textContent = current?.name || 'Collections';
      title.translate = !current;
      const back = document.getElementById('collections-back');
      back.hidden = !current;
      document.getElementById('edit-collection').hidden = !current || current.builtIn === true;
      document.getElementById('create-collection').hidden = Boolean(current);
      grid.hidden = Boolean(current);
      expand.hidden = Boolean(current || query || page);
      if (current) return new Set(current.games);
      const items = [...readCollections(), ...bundles].filter(item => item.name.toLocaleLowerCase().includes(query));
      root.hidden = Boolean(query && !items.length);
      grid.replaceChildren(...(page || query ? items : items.slice(0, 4)).map(item => {
        const button = document.createElement('button'); button.type = 'button'; button.className = 'collection-card'; button.dataset.collectionId = item.id; button.setAttribute('aria-label', item.name);
        const name = document.createElement('span'); name.className = 'collection-title'; name.textContent = item.name;
        const count = document.createElement('span'); count.className = 'collection-count'; const size = getLessons().filter(lesson => item.games.includes(lesson.id)).length; count.textContent = size + (size === 1 ? ' game' : ' games');
        button.append(mosaic(item.games, getLessons()), name, count);
        button.addEventListener('click', () => {
          const source = captureContainer(button);
          previousScroll = gamesScroller().scrollTop;
          activeId = item.id;
          refresh(true);
          gamesScroller().scrollTop = 0;
          back.focus({ preventScroll: true });
          transformContainer(source, document.getElementById("lesson-grid"));
        });
        return button;
      }));
      return false;
    },
  };
}
