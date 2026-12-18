const root = document.documentElement;
const main = document.getElementById('main');
const pages = [['home', 'Home'], ['lessons', 'Games'], ['science', 'Browse'], ['art', 'Art'], ['settings', 'Settings']];
const shell = document.createElement('div');
shell.className = 'windows-shell';
shell.hidden = true;
shell.innerHTML = `
  <header class="windows-titlebar title-bar active">
    <span class="windows-caption title-bar-text"></span>
    <div class="title-bar-controls">
      <button data-action="minimize" aria-label="Minimize"></button>
      <button data-action="maximize" aria-label="Maximize"></button>
      <button data-action="close" aria-label="Close"></button>
    </div>
  </header>
  <section class="windows-start" aria-label="Start" hidden>
    <div class="programs">
      ${pages.map(([page,label]) => `<button data-open="${page}">${label}</button>`).join('')}
      <button type="button" class="discord-invite" data-action="discord">Discord</button>
      <div class="results"></div>
    </div>
    <div class="jump-list"><h3>Favorites</h3><div class="pinned"></div><h3>Recent</h3><div class="recent"></div></div>
    <input type="search" placeholder="Search programs and games" aria-label="Search programs and games">
    <button data-action="desktop">Show desktop</button>
  </section>
  <footer class="windows-taskbar">
    <button class="windows-start-button" data-action="start" aria-label="Start" aria-expanded="false"></button>
    <time></time>
    <button class="windows-show-desktop" data-action="desktop" aria-label="Show desktop"></button>
  </footer>`;
document.body.append(shell);
const start = shell.querySelector('.windows-start');
const startButton = shell.querySelector('.windows-start-button');
const titlebar = shell.querySelector('.windows-titlebar');
const gameTitle = document.getElementById('player-title');
const player = document.getElementById('player');
let active = false;
let drag;
const search = start.querySelector('input');
const programs = start.querySelector('.programs');
let catalog;
function populate(games) {
  const query = search.value.trim().toLowerCase();
  for (const item of programs.querySelectorAll(':scope > button')) item.hidden = Boolean(query) && !item.textContent.toLowerCase().includes(query);
  const read = key => {
    const list = window.ubichiPreferences.readStorage('ubichi:' + key, []);
    return Array.isArray(list) ? list : [];
  };
  const favorites = read('favorites');
  const recent = read('recent').map(entry => entry?.id);
  function fill(target, items) {
    const buttons = items.filter(Boolean).slice(0, 6).map(game => {
      const button = document.createElement('button');
      button.dataset.game = game.id;
      button.textContent = game.name;
      return button;
    });
    target.replaceChildren(...buttons);
    if (!buttons.length) target.textContent = 'None';
  }
  const lookup = id => games.find(game => game.id === id);
  const results = start.querySelector('.results');
  if (query) fill(results, games.filter(game => game.name.toLowerCase().includes(query)));
  else results.replaceChildren();
  const pinned = favorites.map(lookup).filter(Boolean);
  start.querySelector('h3').textContent = pinned.length ? 'Favorites' : 'Games';
  fill(start.querySelector('.pinned'), pinned.length ? pinned : games.slice(0, 5));
  fill(start.querySelector('.recent'), recent.map(lookup));
}
async function updateMenu() {
  try {
    catalog ||= fetch('json/math.json').then(response => response.json());
    populate(await catalog);
  } catch { catalog = undefined; }
}
search.addEventListener('input', updateMenu);
search.addEventListener('keydown', event => {
  if (event.key === 'Enter') start.querySelector('.programs button:not([hidden])')?.click();
});
function setStart(open) {
  if (open) {
    programs.scrollTop = 0;
    search.value = '';
    updateMenu();
  }
  start.hidden = !open;
  startButton.setAttribute('aria-expanded', String(open));
  if (open) search.focus();
}
function restore() {
  root.classList.remove('windows-minimized');
  setStart(false);
}
shell.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.game) {
    restore();
    window.dispatchEvent(new CustomEvent('ubichi:navigate', { detail: { page: 'lesson', gameId: button.dataset.game } }));
  }
  if (button.dataset.open) {
    restore();
    window.dispatchEvent(new CustomEvent('ubichi:navigate', { detail: { page: button.dataset.open } }));
  }
  const action = button.dataset.action;
  if (action === 'discord') {
    setStart(false);
    return document.querySelector('.site-nav a.discord-invite').click();
  }
  if (action === 'close' && root.dataset.page === 'lesson') return document.getElementById('close-lesson').click();
  if (action === 'start') setStart(start.hidden);
  if (action === 'desktop' && root.classList.contains('windows-minimized')) return restore();
  if (['desktop', 'minimize', 'close'].includes(action)) {
    root.classList.add('windows-minimized');
    setStart(false);
  }
  if (action === 'maximize') maximize();
});
function maximize() {
  const maximized = root.classList.toggle('windows-maximized');
  titlebar.querySelector('[data-action="maximize"]').setAttribute('aria-label', maximized ? 'Restore' : 'Maximize');
  root.style.removeProperty('--window-x');
  root.style.removeProperty('--window-y');
}
titlebar.addEventListener('dblclick', event => { if (!event.target.closest('button')) maximize(); });
titlebar.addEventListener('pointerdown', event => {
  if (event.target.closest('button') || root.classList.contains('windows-maximized') || event.button !== 0) return;
  const bounds = titlebar.getBoundingClientRect();
  drag = { x: event.clientX - bounds.x, y: event.clientY - bounds.y };
  titlebar.setPointerCapture(event.pointerId);
});
titlebar.addEventListener('pointermove', event => {
  if (!drag) return;
  const bounds = titlebar.getBoundingClientRect();
  root.style.setProperty('--window-x', `${7 + Math.max(0, Math.min(innerWidth - bounds.width, event.clientX - drag.x))}px`);
  root.style.setProperty('--window-y', `${Math.max(0, Math.min(innerHeight - bounds.height - 40, event.clientY - drag.y))}px`);
});
titlebar.addEventListener('lostpointercapture', () => { drag = undefined; });
titlebar.addEventListener('pointerup', event => { if (titlebar.hasPointerCapture(event.pointerId)) titlebar.releasePointerCapture(event.pointerId); });
document.addEventListener('pointerdown', event => {
  if (active && !start.hidden && !start.contains(event.target) && !startButton.contains(event.target)) setStart(false);
});
document.addEventListener('keydown', event => {
  if (!active) return;
  if (event.key === 'Escape' && !start.hidden) { setStart(false); startButton.focus(); }
  if (event.ctrlKey && event.key === 'Escape') { event.preventDefault(); setStart(start.hidden); }
});
function sync() {
  if (active && root.dataset.theme !== shell.dataset.theme) setStart(false);
  shell.dataset.theme = root.dataset.theme;
  if (root.dataset.page === 'lesson' && !start.hidden) setStart(false);
  active = root.dataset.theme === 'windows7';
  shell.hidden = !active;
  if (!active) {
    for (const name of ['windows-minimized', 'windows-maximized']) {
      if (root.classList.contains(name)) root.classList.remove(name);
    }
    setStart(false);
  }
  const label = pages.find(([page]) => page === root.dataset.page)?.[1] || 'Games';
  shell.querySelector('.windows-caption').textContent = root.dataset.page === 'lesson' ? gameTitle.textContent || label : label;
  player.inert = active && root.classList.contains('windows-minimized');
  main.inert = active && root.classList.contains('windows-minimized');
}
new MutationObserver(sync).observe(gameTitle, { childList:true, characterData:true, subtree:true });
document.querySelector('.site-nav').addEventListener('click', event => {
  if (!active || root.dataset.page !== 'lesson' || !event.target.closest('[data-page="lessons"]')) return;
  event.stopImmediatePropagation();
  if (root.classList.contains('windows-minimized')) restore();
  else root.classList.add('windows-minimized');
}, true);
document.querySelector?.('.site-nav')?.addEventListener('click', event => {
  if (root.dataset.theme === 'windows7' && event.target.closest('button[data-page]')) restore();
});
new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-page', 'class'] });
window.addEventListener('ubichi:settings-change', sync);
function tick() {
  const now = new Date();
  const time = shell.querySelector('time');
  time.dateTime = now.toISOString();
  time.innerHTML = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '<br>' + now.toLocaleDateString();
}
tick();
setInterval(() => { if (active) tick(); }, 30000);
sync();
