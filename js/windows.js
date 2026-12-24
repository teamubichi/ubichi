const root = document.documentElement;
const main = document.getElementById('main');
const pages = [['home', 'Home'], ['lessons', 'Games'], ['science', 'Browse'], ['art', 'Art'], ['settings', 'Settings']];
const shell = document.createElement('div');
shell.className = 'windows-shell';
shell.hidden = true;
shell.innerHTML = `
  <div class="windows-desktop"></div>
  <div class="windows-snap" aria-hidden="true"></div>
  <header class="windows-titlebar title-bar active">
    <span class="windows-caption title-bar-text"></span>
    <div class="title-bar-controls">
      <button data-action="minimize" aria-label="Minimize"></button>
      <button data-action="maximize" aria-label="Maximize"></button>
      <button data-action="close" aria-label="Close"></button>
    </div>
  </header>
  <div class="windows-resize" aria-hidden="true">${['n', 'e', 's', 'w', 'ne', 'nw', 'se', 'sw'].map(edge => `<i data-edge="${edge}"></i>`).join('')}</div>
  <section class="windows-start" aria-label="Start" hidden>
    <div class="programs">
      ${pages.map(([page,label]) => `<button data-open="${page}">${label}</button>`).join('')}
      <button type="button" class="discord-invite" data-action="discord">Discord</button>
      <div class="results"></div>
      <button type="button" class="all-programs" data-action="all">All Programs</button>
    </div>
    <div class="jump-list"><h3>Favorites</h3><div class="pinned"></div><h3>Recent</h3><div class="recent"></div></div>
    <input type="search" placeholder="Search programs and games" aria-label="Search programs and games">
    <img class="start-user" src="assets/app-192.webp" alt="">
    <footer class="start-power"><button type="button" data-power="shutdown">Shut down</button><button type="button" data-power="menu" aria-label="More power options"></button></footer>
  </section>
  <footer class="windows-taskbar">
    <button class="windows-start-button" data-action="start" aria-label="Start" aria-expanded="false"></button>
    <div class="windows-tray"><button type="button" class="windows-clock" aria-label="Date and time"><time></time></button></div>
    <button class="windows-show-desktop" data-action="desktop" aria-label="Show desktop"></button>
  </footer>`;
document.body.append(shell);
const start = shell.querySelector('.windows-start');
const startButton = shell.querySelector('.windows-start-button');
const titlebar = shell.querySelector('.windows-titlebar');
const gameTitle = document.getElementById('player-title');
const player = document.getElementById('player');
const nav = document.querySelector('.site-nav');
const preview = shell.querySelector('.windows-snap');
const small = matchMedia('(max-width:700px),(max-height:480px)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const places = ['windows-maximized', 'windows-snap-left', 'windows-snap-right', 'windows-snap-tall'];
let active = false, allPrograms = false;
let drag, bounds, zone, moving = [];
const search = start.querySelector('input');
const programs = start.querySelector('.programs');
let catalog;
function populate(games) {
  const query = search.value.trim().toLowerCase();
  const all = programs.querySelector('.all-programs');
  for (const item of programs.querySelectorAll(':scope > button')) if (item !== all) item.hidden = allPrograms && !query || Boolean(query) && !readable(item).toLowerCase().includes(query);
  all.hidden = Boolean(query);
  all.textContent = allPrograms ? 'Back' : 'All Programs';
  programs.classList.toggle('all', allPrograms && !query);
  const read = key => {
    const list = window.ubichiPreferences.readStorage('ubichi:' + key, []);
    return Array.isArray(list) ? list : [];
  };
  const favorites = read('favorites');
  const recent = read('recent').map(entry => entry?.id);
  function fill(target, items, limit = 6) {
    const buttons = items.filter(Boolean).slice(0, limit).map(game => {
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
  if (query) fill(results, games.filter(game => game.name.toLowerCase().includes(query)), 30);
  else if (allPrograms) fill(results, [...games].sort((a, b) => a.name.localeCompare(b.name)), games.length);
  else results.replaceChildren();
  const pinned = favorites.map(lookup).filter(Boolean);
  start.querySelector('h3').textContent = pinned.length ? 'Favorites' : 'Games';
  fill(start.querySelector('.pinned'), pinned.length ? pinned : games.slice(0, 5));
  fill(start.querySelector('.recent'), recent.map(lookup));
}
function readable(node) { return window.ubichiTextMap?.text(node) ?? node.textContent; }
async function library() {
  try { return await (catalog ||= fetch('json/math.json').then(response => response.json())); }
  catch { catalog = undefined; return []; }
}
async function updateMenu() { populate(await library()); }
search.addEventListener('input', updateMenu);
search.addEventListener('keydown', event => {
  if (event.key === 'Enter') start.querySelector('.programs button:not([hidden], .all-programs)')?.click();
});
function setStart(open) {
  if (open) {
    programs.scrollTop = 0;
    allPrograms = false;
    search.value = '';
    updateMenu();
  }
  start.hidden = !open;
  startButton.setAttribute('aria-expanded', String(open));
  if (open) search.focus();
}
const still = () => reduced.matches || window.ubichiPreferences.getSettings().motion === false;
const place = () => places.find(name => root.classList.contains(name));
const currentPage = () => root.dataset.page === 'lesson' ? 'lessons' : root.dataset.page;
function animate(frames, duration, origin) {
  for (const animation of moving) animation.cancel();
  moving = [];
  if (still()) return;
  const area = titlebar.getBoundingClientRect();
  origin ||= { x: area.x + area.width / 2, y: area.y + area.height / 2 };
  for (const part of [main, titlebar, player]) {
    if (part.hidden) continue;
    const box = part.getBoundingClientRect();
    const transformOrigin = `${origin.x - box.x}px ${origin.y - box.y}px`;
    moving.push(part.animate(frames.map(frame => ({ transformOrigin, visibility: 'visible', ...frame })), { duration, easing: 'cubic-bezier(.2,.6,.3,1)' }));
  }
}
function taskbarOrigin() {
  const box = (nav.querySelector(`[data-page="${currentPage()}"]`) || startButton).getBoundingClientRect();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
const away = { opacity: 0, transform: 'scale(.35)' }, gone = { opacity: 0, transform: 'scale(.93)' }, shown = { opacity: 1, transform: 'none' };
function hideWindow(closed = false) {
  setStart(false);
  if (root.classList.contains('windows-minimized')) return;
  root.classList.add('windows-minimized');
  root.classList.toggle('windows-closed', closed);
  animate([shown, closed ? gone : away], closed ? 160 : 230, closed ? undefined : taskbarOrigin());
}
function restore() {
  setStart(false);
  titlebar.classList.add('active');
  if (!root.classList.contains('windows-minimized')) return;
  const closed = root.classList.contains('windows-closed');
  root.classList.remove('windows-minimized', 'windows-closed');
  animate([closed ? gone : away, shown], closed ? 180 : 230, closed ? undefined : taskbarOrigin());
}
function setPlace(name, quiet) {
  root.classList.remove(...places);
  if (name) root.classList.add(name);
  titlebar.querySelector('.title-bar-controls').children[1].setAttribute('aria-label', name === 'windows-maximized' ? 'Restore' : 'Maximize');
  if (!quiet) animate([{ opacity: .7, transform: 'scale(.97)' }, shown], 160);
}
function setBounds(next) {
  bounds = next;
  const values = next && { x: next.x + 7, y: next.y, width: next.width - 14, height: next.height - 38 };
  for (const name of ['x', 'y', 'width', 'height']) {
    if (values) root.style.setProperty('--window-' + name, Math.round(values[name]) + 'px');
    else root.style.removeProperty('--window-' + name);
  }
}
function fit() {
  if (!bounds) return;
  const width = Math.min(bounds.width, innerWidth), height = Math.min(bounds.height, innerHeight - 40);
  setBounds({ width, height, x: Math.max(0, Math.min(bounds.x, innerWidth - width)), y: Math.max(0, Math.min(bounds.y, innerHeight - 40 - height)) });
}
function showSnap(next, event) {
  if (next === zone) return;
  const fresh = !zone;
  zone = next;
  preview.classList.toggle('is-visible', Boolean(next));
  if (!next) return;
  const area = titlebar.getBoundingClientRect(), height = innerHeight - 40;
  const target = {
    'windows-maximized': [0, innerWidth], 'windows-snap-left': [0, innerWidth / 2],
    'windows-snap-right': [innerWidth / 2, innerWidth / 2], 'windows-snap-tall': [area.x, area.width],
  }[next];
  const set = (x, y, width, height) => Object.assign(preview.style, { left: x + 'px', top: y + 'px', width: width + 'px', height: height + 'px' });
  if (fresh) {
    preview.style.transition = 'none';
    set(event.clientX - 20, event.clientY - 20, 40, 40);
    preview.getBoundingClientRect();
    preview.style.transition = still() ? 'none' : '';
  }
  set(target[0] + 8, 8, target[1] - 16, height - 16);
}
function finishDrag(commit) {
  if (!drag) return;
  const { moved, before, original } = drag, target = zone;
  drag = undefined;
  showSnap();
  root.classList.remove('windows-dragging');
  if (!moved) return;
  if (!commit) { setBounds(original); setPlace(before, true); }
  else if (target) { setBounds(original); setPlace(target); }
}
async function launch(id) { (await import('./lessons.js')).launchById(id); }
shell.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.game) {
    restore();
    launch(button.dataset.game);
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
  if (['desktop', 'minimize', 'close'].includes(action)) hideWindow(action === 'close');
  if (action === 'all') { allPrograms = !allPrograms; programs.scrollTop = 0; updateMenu(); }
  if (action === 'maximize') maximize();
});
function maximize() { setPlace(place() === 'windows-maximized' ? undefined : 'windows-maximized'); }
titlebar.addEventListener('dblclick', event => { if (!small.matches && !event.target.closest('button, .windows-caption-icon')) maximize(); });
titlebar.addEventListener('pointerdown', event => {
  if (event.target.closest('button, .windows-caption-icon') || small.matches || event.button !== 0) return;
  const box = titlebar.getBoundingClientRect();
  drag = { box, x: event.clientX - box.x, y: event.clientY - box.y, startX: event.clientX, startY: event.clientY, before: place(), original: bounds };
  titlebar.setPointerCapture(event.pointerId);
});
titlebar.addEventListener('pointermove', event => {
  if (!drag) return;
  if (!drag.moved) {
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 4) return;
    drag.moved = true;
    root.classList.add('windows-dragging');
    if (drag.before) {
      setPlace(undefined, true);
      const box = titlebar.getBoundingClientRect();
      drag.x = drag.x / drag.box.width * box.width;
      drag.box = box;
    }
  }
  const { width, height } = drag.box;
  setBounds({ width, height, x: Math.max(80 - width, Math.min(innerWidth - 80, event.clientX - drag.x)), y: Math.max(0, Math.min(innerHeight - 70, event.clientY - drag.y)) });
  showSnap(event.clientY <= 3 ? 'windows-maximized' : event.clientX <= 6 ? 'windows-snap-left' : event.clientX >= innerWidth - 7 ? 'windows-snap-right' : undefined, event);
});
const sizer = shell.querySelector('.windows-resize');
sizer.addEventListener('pointerdown', event => {
  const edge = event.target.dataset.edge;
  if (!edge || event.button !== 0) return;
  event.preventDefault();
  drag = { edge, box: titlebar.getBoundingClientRect(), startX: event.clientX, startY: event.clientY, before: place(), original: bounds };
  event.target.setPointerCapture(event.pointerId);
});
sizer.addEventListener('pointermove', event => {
  if (!drag?.edge) return;
  const { edge, box } = drag, x = event.clientX - drag.startX, y = event.clientY - drag.startY;
  if (!drag.moved) {
    if (Math.hypot(x, y) < 2) return;
    drag.moved = true;
    root.classList.add('windows-dragging');
    if (drag.before) setPlace(undefined, true);
  }
  let { left, top, right, bottom } = box;
  if (edge.includes('w')) left = Math.max(0, Math.min(right - 460, left + x));
  if (edge.includes('e')) right = Math.min(innerWidth, Math.max(left + 460, right + x));
  if (edge.includes('n')) top = Math.max(0, Math.min(bottom - 300, top + y));
  if (edge.includes('s')) bottom = Math.min(innerHeight - 40, Math.max(top + 300, bottom + y));
  setBounds({ x: left, y: top, width: right - left, height: bottom - top });
  showSnap(edge === 'n' && event.clientY <= 3 || edge === 's' && event.clientY >= innerHeight - 43 ? 'windows-snap-tall' : undefined, event);
});
sizer.addEventListener('dblclick', event => {
  if (['n', 's'].includes(event.target.dataset.edge)) setPlace(place() === 'windows-snap-tall' ? undefined : 'windows-snap-tall');
});
for (const target of [titlebar, sizer]) {
  target.addEventListener('pointerup', () => finishDrag(true));
  for (const type of ['pointercancel', 'lostpointercapture']) target.addEventListener(type, () => finishDrag(false));
}
window.addEventListener('resize', fit);
new ResizeObserver(([entry]) => {
  const width = entry.contentRect.width;
  root.classList.toggle('windows-narrow', active && width < 780);
  root.classList.toggle('windows-slim', active && width < 600);
}).observe(main);
document.addEventListener('pointerdown', event => {
  if (active) titlebar.classList.toggle('active', !event.target.closest?.('.windows-desktop, .windows-taskbar, .windows-start, .site-nav'));
}, true);
window.addEventListener('blur', () => {
  if (!active || document.activeElement?.tagName !== 'IFRAME') return;
  setStart(false);
  titlebar.classList.add('active');
});
document.addEventListener('pointerdown', event => {
  if (active && !start.hidden && !start.contains(event.target) && !startButton.contains(event.target)) setStart(false);
});
document.addEventListener('keydown', event => {
  if (!active) return;
  if (event.key === 'Escape' && !start.hidden) { setStart(false); startButton.focus(); }
  if (event.ctrlKey && event.key === 'Escape') { event.preventDefault(); setStart(start.hidden); }
  if (event.key === 'Escape' && drag) finishDrag(false);
  if (!event.ctrlKey || !event.altKey || small.matches || document.querySelector('dialog[open]')) return;
  const side = { ArrowLeft: 'windows-snap-left', ArrowRight: 'windows-snap-right' }[event.key], now = place(), minimized = root.classList.contains('windows-minimized');
  if (!side && !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
  event.preventDefault();
  if (minimized) { if (event.key !== 'ArrowDown') restore(); }
  else if (side) setPlace(now && now !== side && now.includes('snap-') && now !== 'windows-snap-tall' ? undefined : side);
  else if (event.key === 'ArrowUp') setPlace(event.shiftKey ? 'windows-snap-tall' : 'windows-maximized');
  else if (now) setPlace();
  else hideWindow();
});
function sync() {
  if (active && root.dataset.theme !== shell.dataset.theme) setStart(false);
  shell.dataset.theme = root.dataset.theme;
  if (root.dataset.page === 'lesson' && !start.hidden) setStart(false);
  active = root.dataset.theme === 'windows7';
  shell.hidden = !active;
  if (!active) {
    for (const name of ['windows-minimized', 'windows-closed', 'windows-peek', ...places]) {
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
nav.addEventListener('click', event => {
  const button = active && event.target.closest('button[data-page]');
  if (!button) return;
  if (button.dataset.page !== currentPage()) return restore();
  event.stopImmediatePropagation();
  if (root.classList.contains('windows-minimized')) restore();
  else hideWindow();
}, true);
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
export { shell, nav, small, still, restore, hideWindow, maximize, place, setPlace, setStart, launch, library, readable, currentPage };
