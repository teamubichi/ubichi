import { getScienceTransport } from './transport.js';
const cache = new Map();
async function googleSuggestions(query, signal) {
  const transport = await getScienceTransport();
  if (signal.aborted) return [];
  const url = new URL('https://suggestqueries.google.com/complete/search');
  url.search = new URLSearchParams({ client: 'firefox', q: query });
  const response = await transport.request(url, 'GET', null, [], signal);
  const data = await new Response(response.body).json();
  return Array.isArray(data?.[1]) ? data[1].filter(item => typeof item === 'string').slice(0, 6) : [];
}
function searchIcon() {
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(icon.namespaceURI, 'use');
  use.setAttribute('href', new URL('../assets/symbols.svg#search', import.meta.url).href);
  icon.setAttribute('aria-hidden', 'true');
  icon.append(use);
  return icon;
}
export function setupAutocomplete(input, submit) {
  const list = document.createElement('div');
  list.className = 'search-suggestions';
  list.id = `${input.id}-suggestions`;
  list.role = 'listbox';
  list.setAttribute('aria-label', 'Google search suggestions');
  list.hidden = true;
  input.form.append(list);
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-haspopup', 'listbox');
  input.setAttribute('aria-controls', list.id);
  input.setAttribute('aria-expanded', 'false');
  const home = input.closest('.home-page');
  function positionSuggestions() {
    if (!home || list.hidden) return;
    const viewport = window.visualViewport;
    const viewportTop = viewport?.offsetTop || 0;
    const viewportBottom = viewportTop + (viewport?.height || innerHeight);
    const nav = document.querySelector('.site-nav');
    const bottom = Math.min(viewportBottom - 16, nav ? nav.getBoundingClientRect().top - 16 : viewportBottom - 16);
    const transform = getComputedStyle(home).transform;
    const offset = transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42;
    const top = home.getBoundingClientRect().top - offset;
    const roomAbove = Math.max(0, top - viewportTop - 20);
    const formBottom = input.form.getBoundingClientRect().bottom - offset;
    list.style.maxHeight = `${Math.max(80, bottom - formBottom + roomAbove - 8)}px`;
    const needed = list.getBoundingClientRect().bottom - offset - bottom;
    home.style.setProperty('--search-lift', `${Math.min(roomAbove, Math.max(24, needed))}px`);
  }
  window.addEventListener('resize', positionSuggestions);
  window.visualViewport?.addEventListener('resize', positionSuggestions);
  let items = [], active = -1, timer, request = 0, controller;
  function close(reset = true) {
    clearTimeout(timer);
    controller?.abort();
    request++;
    list.hidden = true;
    if (reset !== false) home?.style.setProperty('--search-lift', '0px');
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    active = -1;
  }
  function choose(value) {
    input.value = value;
    close();
    submit(value);
  }
  function render(values, query) {
    items = values;
    active = -1;
    input.removeAttribute('aria-activedescendant');
    list.replaceChildren(...items.map((text, index) => {
      const row = document.createElement('div');
      row.role = 'option';
      row.id = `${list.id}-${index}`;
      row.setAttribute('aria-selected', 'false');
      const label = document.createElement('span');
      const start = text.toLowerCase().indexOf(query.toLowerCase());
      if (start < 0) label.textContent = text;
      else {
        const match = document.createElement('strong');
        match.textContent = text.slice(start, start + query.length);
        label.append(text.slice(0, start), match, text.slice(start + query.length));
      }
      row.append(searchIcon(), label);
      row.addEventListener('pointerdown', event => event.preventDefault());
      row.addEventListener('click', () => choose(text));
      return row;
    }));
    list.hidden = !items.length;
    input.setAttribute('aria-expanded', String(Boolean(items.length)));
    if (items.length) positionSuggestions();
    else home?.style.setProperty('--search-lift', '0px');
  }
  input.addEventListener('input', () => {
    close(false);
    const id = request;
    const query = input.value.trim();
    if (query.length < 2 || /^https?:\/\//i.test(query)) { close(); return; }
    const key = query.toLowerCase();
    const saved = cache.get(key);
    if (saved && Date.now() - saved.time < 300000) { render(saved.items, query); return; }
    const prefix = [...cache.keys()].filter(value => key.startsWith(value)).sort((a, b) => b.length - a.length)[0];
    if (prefix) render(cache.get(prefix).items.filter(text => text.toLowerCase().startsWith(key)), query);
    timer = setTimeout(async () => {
      controller = new AbortController();
      const signal = controller.signal;
      const timeout = setTimeout(() => controller?.signal === signal && controller.abort(), 5000);
      try {
        const values = await googleSuggestions(query, signal);
        if (signal.aborted) return;
        cache.set(key, { items: values, time: Date.now() });
        if (cache.size > 80) cache.delete(cache.keys().next().value);
        if (id === request && document.activeElement === input) render(values, query);
      } catch { if (id === request) render([], query); }
      finally { clearTimeout(timeout); }
    }, 180);
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'Escape') { close(); return; }
    if (list.hidden) return;
    if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      active = active < 0 ? (event.key === 'ArrowDown' ? 0 : items.length - 1) : (active + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      [...list.children].forEach((row, index) => row.setAttribute('aria-selected', String(index === active)));
      input.setAttribute('aria-activedescendant', list.children[active].id);
    } else if (event.key === 'Enter' && active >= 0) {
      event.preventDefault();
      choose(items[active]);
    }
  });
  input.addEventListener('blur', close);
  input.form.addEventListener('submit', close);
}
