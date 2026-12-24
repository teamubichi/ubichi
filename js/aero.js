import { shell, nav, small, still, restore, hideWindow, maximize, place, setPlace, setStart, launch, library, readable, currentPage } from './windows.js';
const root = document.documentElement;
const preferences = window.ubichiPreferences;
const desktop = shell.querySelector('.windows-desktop');
const taskbar = shell.querySelector('.windows-taskbar');
const titlebar = shell.querySelector('.windows-titlebar');
const player = document.getElementById('player');
const mute = document.getElementById('mute-lesson');
const pages = [['home', 'Home'], ['lessons', 'Games'], ['science', 'Browse'], ['art', 'Art'], ['settings', 'Settings'], ['discord', 'Discord']];
const colors = { Sky: '#74b8fc', Twilight: '#0046ad', Sea: '#32cdcd', Leaf: '#14a600', Lime: '#97d937', Sun: '#fadc0e', Pumpkin: '#ff9c00', Ruby: '#ce0f0f', Fuchsia: '#ff0099', Blush: '#fcc7f8', Violet: '#6e3ba1', Lavender: '#8d5a94', Taupe: '#98844c', Chocolate: '#4f1b1b', Slate: '#555555', Frost: '#fcfcfc' };
const defaults = { color: 'Sky', intensity: 50, glass: true, icons: true, size: 'medium', gadgets: {} };
const saved = preferences.readStorage('ubichi:windows7', {});
const options = { ...defaults, ...(saved && typeof saved === 'object' ? saved : {}) };
if (!colors[options.color]) options.color = 'Sky';
if (!['large', 'medium', 'small'].includes(options.size)) options.size = 'medium';
options.intensity = Math.max(10, Math.min(100, Number(options.intensity) || 50));
if (!options.gadgets || typeof options.gadgets !== 'object') options.gadgets = {};
const save = () => preferences.saveStorage('ubichi:windows7', options);
const enabled = () => root.dataset.theme === 'windows7';
const minimized = () => root.classList.contains('windows-minimized');
const mouse = event => event.pointerType === 'mouse';
function el(tag, properties = {}, ...children) {
  const { data, style, ...rest } = properties, node = Object.assign(document.createElement(tag), rest);
  if (tag === 'button') node.type = 'button';
  Object.assign(node.dataset, data);
  for (const [name, value] of Object.entries(style || {})) node.style.setProperty(name, value);
  node.append(...children.filter(child => child !== undefined && child !== null && child !== false));
  return node;
}
function go(page, gameId) {
  restore();
  if (page === 'discord') return nav.querySelector('a.discord-invite').click();
  if (gameId) return launch(gameId);
  window.dispatchEvent(new CustomEvent('ubichi:navigate', { detail: { page } }));
}

let popup, popupOwner, returnFocus;
function closePopup(refocus) {
  if (!popup) return;
  const focus = refocus === true && returnFocus;
  popup.remove();
  popupOwner?.setAttribute('aria-expanded', 'false');
  popup = popupOwner = undefined;
  if (focus) focus.focus();
}
function openPopup(node, owner) {
  closePopup();
  hideThumb();
  returnFocus = document.activeElement;
  popup = node;
  popupOwner = owner;
  owner?.setAttribute('aria-expanded', 'true');
  shell.append(node);
}
function menuItems(items) {
  return items.filter(Boolean).map(item => {
    if (item === '-') return el('hr');
    if (item.header) return el('h4', { textContent: item.header });
    const button = el('button', { textContent: item.label, disabled: Boolean(item.disabled), tabIndex: -1 });
    button.setAttribute('role', item.radio ? 'menuitemradio' : 'checked' in item ? 'menuitemcheckbox' : 'menuitem');
    if ('checked' in item) button.setAttribute('aria-checked', String(Boolean(item.checked)));
    if (item.strong) button.classList.add('is-default');
    if (item.icon) button.append(item.icon);
    if (!item.items) {
      button.addEventListener('click', () => { closePopup(); item.action(); });
      return button;
    }
    button.setAttribute('aria-haspopup', 'menu');
    const sub = el('div', { className: 'windows-menu' }, ...menuItems(item.items));
    sub.setAttribute('role', 'menu');
    return el('div', { className: 'menu-branch' }, button, sub);
  });
}
function openMenu(items, { x, y, up, owner, jump }) {
  const menu = el('div', { className: 'windows-menu windows-popup' + (jump ? ' is-jump' : ''), tabIndex: -1 }, ...menuItems(items));
  menu.setAttribute('role', 'menu');
  openPopup(menu, owner);
  const width = menu.offsetWidth, height = menu.offsetHeight;
  if (jump) x -= width / 2;
  menu.style.left = Math.max(0, Math.min(x, innerWidth - width - 2)) + 'px';
  menu.style.top = Math.max(0, up || y + height > innerHeight ? y - height : y) + 'px';
  menu.classList.toggle('opens-left', parseFloat(menu.style.left) + width + 180 > innerWidth);
  menu.focus();
  menu.addEventListener('contextmenu', event => event.preventDefault());
  menu.addEventListener('keydown', event => {
    const level = document.activeElement.closest('.windows-menu') || menu;
    const choices = [...level.children].map(node => node.matches('.menu-branch') ? node.firstElementChild : node).filter(node => node.matches('button:enabled'));
    const index = choices.indexOf(document.activeElement);
    const next = { ArrowDown: index + 1, ArrowUp: index < 0 ? choices.length - 1 : index - 1, Home: 0, End: choices.length - 1 }[event.key];
    if (next !== undefined) choices[(next + choices.length) % choices.length]?.focus();
    else if (event.key === 'ArrowRight') document.activeElement.nextElementSibling?.querySelector?.('button:enabled')?.focus();
    else if (event.key === 'ArrowLeft') { if (level !== menu) level.previousElementSibling.focus(); }
    else if (event.key !== 'Tab') return;
    event.preventDefault();
  });
}
document.addEventListener('pointerdown', event => {
  if (popup && !popup.contains(event.target) && !popupOwner?.contains(event.target)) closePopup();
  if (thumb && !thumb.contains(event.target)) hideThumb();
}, true);
document.addEventListener('keydown', event => { if (event.key === 'Escape' && popup) { event.stopPropagation(); closePopup(true); } }, true);
for (const type of ['blur', 'resize']) window.addEventListener(type, () => { closePopup(); hideThumb(); peek(false); });

const pageIcon = page => el('i', page === 'discord' ? { className: 'discord-invite' } : { data: { open: page } });
const icons = el('div', { className: 'desktop-icons' });
icons.setAttribute('role', 'group');
icons.setAttribute('aria-label', 'Desktop');
const gadgets = el('div', { className: 'desktop-gadgets' });
desktop.append(icons, gadgets);
for (const [page, label] of pages) {
  const button = el('button', { className: 'desktop-icon' }, pageIcon(page), el('span', { textContent: label }));
  button.addEventListener('click', event => {
    if (event.detail === 0 || event.pointerType === 'touch') return go(page);
    select(button, event.ctrlKey);
  });
  button.addEventListener('dblclick', () => go(page));
  button.addEventListener('contextmenu', event => {
    event.preventDefault();
    event.stopPropagation();
    select(button);
    openMenu([{ label: 'Open', strong: true, action: () => go(page) }], { x: event.clientX, y: event.clientY });
  });
  icons.append(button);
}
function select(button, add) {
  for (const icon of icons.children) if (!add && icon !== button) icon.classList.remove('is-selected');
  if (button) button.classList.toggle('is-selected', !add || !button.classList.contains('is-selected'));
}
let lasso;
desktop.addEventListener('pointerdown', event => {
  if (event.target !== desktop && event.target !== icons && event.target !== gadgets) return;
  select();
  if (event.button !== 0 || !mouse(event)) return;
  lasso = { x: event.clientX, y: event.clientY, box: el('div', { className: 'desktop-lasso' }) };
  desktop.append(lasso.box);
  desktop.setPointerCapture(event.pointerId);
});
desktop.addEventListener('pointermove', event => {
  if (!lasso) return;
  const left = Math.min(lasso.x, event.clientX), top = Math.min(lasso.y, event.clientY), width = Math.abs(lasso.x - event.clientX), height = Math.abs(lasso.y - event.clientY);
  Object.assign(lasso.box.style, { left: left + 'px', top: top + 'px', width: width + 'px', height: height + 'px' });
  for (const icon of icons.children) {
    const box = icon.getBoundingClientRect();
    icon.classList.toggle('is-selected', box.right > left && box.left < left + width && box.bottom > top && box.top < top + height);
  }
});
desktop.addEventListener('lostpointercapture', () => { lasso?.box.remove(); lasso = undefined; });
desktop.addEventListener('contextmenu', event => {
  event.preventDefault();
  const size = (value, label) => ({ label, radio: true, checked: options.size === value, action: () => { options.size = value; apply(); } });
  const gadget = (name, label) => ({ label, checked: Boolean(options.gadgets[name]), action: () => toggleGadget(name) });
  openMenu([
    { label: 'View', items: [size('large', 'Large icons'), size('medium', 'Medium icons'), size('small', 'Small icons'), '-', { label: 'Show desktop icons', checked: options.icons, action: () => { options.icons = !options.icons; apply(); } }] },
    { label: 'Refresh', action: () => { if (!still()) icons.animate([{ opacity: 0 }, { opacity: 1 }], 120); } },
    '-',
    { label: 'Gadgets', items: [gadget('clock', 'Clock'), gadget('calendar', 'Calendar')] },
    { label: 'Personalize', action: personalize },
  ], { x: event.clientX, y: event.clientY });
});
function personalize() {
  go('settings');
  document.getElementById('settings-tab-appearance')?.click();
}

function analog() {
  const marks = Array.from({ length: 12 }, (_, hour) => `<path d="M50 9v${hour % 3 ? 4 : 8}" transform="rotate(${hour * 30} 50 50)" stroke-width="${hour % 3 ? 1.5 : 2.5}"/>`).join('');
  const face = el('div', { className: 'aero-clock' });
  face.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="aero-face" cx=".5" cy=".3" r=".8"><stop stop-color="#fff"/><stop offset="1" stop-color="#cfdbe8"/></radialGradient><linearGradient id="aero-rim" x2="0" y2="1"><stop stop-color="#f7fafd"/><stop offset=".5" stop-color="#8295a9"/><stop offset="1" stop-color="#dbe4ee"/></linearGradient></defs><circle cx="50" cy="50" r="48" fill="url(#aero-rim)" stroke="#53667a"/><circle cx="50" cy="50" r="43" fill="url(#aero-face)" stroke="#74869a" stroke-width=".7"/><g stroke="#33475c">${marks}</g><g stroke-linecap="round" stroke="#22303e"><path class="hour" d="M50 54V28" stroke-width="4"/><path class="minute" d="M50 56V16" stroke-width="2.8"/><path class="second" d="M50 60V13" stroke="#c62b1e" stroke-width="1.1"/></g><circle cx="50" cy="50" r="2.6" fill="#22303e"/></svg>`;
  return face;
}
function turn(face, now) {
  const seconds = now.getSeconds(), minutes = now.getMinutes() + seconds / 60, hours = now.getHours() % 12 + minutes / 60;
  for (const [name, angle] of [['hour', hours * 30], ['minute', minutes * 6], ['second', seconds * 6]]) face.querySelector('.' + name).setAttribute('transform', `rotate(${angle} 50 50)`);
}
function calendar() {
  const now = new Date(), shown = new Date(now.getFullYear(), now.getMonth(), 1);
  const heading = el('strong'), grid = el('div', { className: 'calendar-days' });
  heading.setAttribute('aria-live', 'polite');
  const step = (amount, label) => {
    const button = el('button', { className: amount < 0 ? 'previous' : 'next' });
    button.setAttribute('aria-label', label);
    button.addEventListener('click', () => { shown.setMonth(shown.getMonth() + amount); draw(); });
    return button;
  };
  function draw() {
    heading.textContent = shown.toLocaleDateString([], { month: 'long', year: 'numeric' });
    const first = new Date(shown.getFullYear(), shown.getMonth(), 1 - shown.getDay()), today = new Date().toDateString();
    grid.replaceChildren(...Array.from({ length: 49 }, (_, index) => {
      const day = new Date(first.getFullYear(), first.getMonth(), first.getDate() + (index < 7 ? index : index - 7));
      if (index < 7) return el('b', { textContent: day.toLocaleDateString([], { weekday: 'short' }).slice(0, 2) });
      return el('span', { textContent: day.getDate(), className: (day.getMonth() !== shown.getMonth() ? 'other' : '') + (day.toDateString() === today ? ' today' : '') });
    }));
  }
  draw();
  return el('div', { className: 'aero-calendar' }, el('header', {}, step(-1, 'Previous month'), heading, step(1, 'Next month')), grid);
}
const clockButton = shell.querySelector('.windows-clock');
clockButton.setAttribute('aria-expanded', 'false');
clockButton.addEventListener('click', () => {
  if (popupOwner === clockButton) return closePopup();
  setStart(false);
  const now = new Date();
  const flyout = el('div', { className: 'windows-popup clock-flyout', tabIndex: -1 }, el('h3', { textContent: now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) }), calendar(), el('div', { className: 'clock-side' }, analog(), el('time')));
  flyout.setAttribute('role', 'dialog');
  flyout.setAttribute('aria-label', 'Date and time');
  openPopup(flyout, clockButton);
  flyout.focus();
  tick();
});

const builders = {
  clock: () => analog(),
  calendar: () => el('div', { className: 'day-tile' }, el('span', { className: 'weekday' }), el('strong'), el('span', { className: 'month' })),
};
function drawGadgets() {
  gadgets.replaceChildren(...Object.keys(builders).filter(name => options.gadgets[name]).map(name => {
    const close = el('button', { className: 'gadget-close' });
    close.setAttribute('aria-label', 'Close gadget');
    close.addEventListener('click', () => toggleGadget(name));
    const node = el('div', { className: 'desktop-gadget', data: { gadget: name } }, builders[name](), close);
    const spot = options.gadgets[name];
    const put = (right, top) => {
      spot.right = Math.max(0, Math.min(innerWidth - 150, right));
      spot.top = Math.max(0, Math.min(innerHeight - 190, top));
      node.style.right = spot.right + 'px';
      node.style.top = spot.top + 'px';
    };
    put(Number(spot.right) || 0, Number(spot.top) || 0);
    let grab;
    node.addEventListener('pointerdown', event => {
      if (event.button !== 0 || event.target.closest('button')) return;
      grab = { x: event.clientX + spot.right, y: event.clientY - spot.top };
      node.setPointerCapture(event.pointerId);
    });
    node.addEventListener('pointermove', event => { if (grab) put(grab.x - event.clientX, event.clientY - grab.y); });
    node.addEventListener('lostpointercapture', () => { grab = undefined; save(); });
    node.addEventListener('contextmenu', event => {
      event.preventDefault();
      event.stopPropagation();
      openMenu([{ label: 'Close gadget', action: () => toggleGadget(name) }], { x: event.clientX, y: event.clientY });
    });
    return node;
  }));
  tick();
}
function toggleGadget(name) {
  if (options.gadgets[name]) delete options.gadgets[name];
  else options.gadgets[name] = { right: 18, top: name === 'clock' ? 18 : 168 };
  save();
  drawGadgets();
}
function tick() {
  if (!enabled() || document.hidden) return;
  const now = new Date();
  for (const face of shell.querySelectorAll('.aero-clock')) turn(face, now);
  const digital = popup?.querySelector('.clock-side time');
  if (digital) digital.textContent = now.toLocaleTimeString();
  const day = gadgets.querySelector('.day-tile');
  if (day && day.dataset.day !== now.toDateString()) {
    day.dataset.day = now.toDateString();
    day.children[0].textContent = now.toLocaleDateString([], { weekday: 'long' });
    day.children[1].textContent = now.getDate();
    day.children[2].textContent = now.toLocaleDateString([], { month: 'long', year: 'numeric' });
  }
}
setInterval(tick, 1000);

const tray = shell.querySelector('.windows-tray');
const network = el('button', { className: 'tray-network' }), volume = el('button', { className: 'tray-volume' });
network.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1 12h2v2H1zM4.5 9.500h2V14h-2zM8 7h2v7H8zM11.500 3.500h2V14h-2z"/><path class="off" d="m9.500 9.500 5 5m0-5-5 5"/></svg>';
volume.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1 6h3l4-3.500v11L4 10H1z"/><path class="waves" d="M10 5.500q2 2.500 0 5M12 3.500q3.500 4.500 0 9"/><path class="off" d="m10 6 4 4m0-4-4 4"/></svg>';
tray.prepend(network, volume);
function syncTray() {
  const online = navigator.onLine !== false, muted = mute?.getAttribute('aria-pressed') === 'true';
  network.classList.toggle('is-off', !online);
  network.title = online ? 'Internet access' : 'No internet access';
  network.setAttribute('aria-label', network.title);
  volume.classList.toggle('is-off', muted);
  volume.title = muted ? 'Games are muted' : 'Mute games';
  volume.setAttribute('aria-label', volume.title);
  volume.setAttribute('aria-pressed', String(muted));
}
volume.addEventListener('click', () => mute?.click());
network.addEventListener('click', () => {
  const box = network.getBoundingClientRect();
  if (popupOwner === network) return closePopup();
  openMenu([{ header: navigator.onLine !== false ? 'Connected: Internet access' : 'Not connected' }, { label: 'Open Browse', action: () => go('science') }], { x: box.x + box.width / 2, y: innerHeight - 44, up: true, jump: true, owner: network });
});
if (mute) new MutationObserver(syncTray).observe(mute, { attributes: true, attributeFilter: ['aria-pressed'] });
for (const type of ['online', 'offline']) window.addEventListener(type, syncTray);
syncTray();

const running = () => root.classList.contains('windows-closed') ? undefined : currentPage();
async function jumpList(button) {
  const page = button.dataset.page || 'discord', label = pages.find(item => item[0] === page)[1], box = button.getBoundingClientRect();
  let recent = [];
  if (page === 'lessons') {
    const games = await library(), entries = preferences.readStorage('ubichi:recent', []);
    recent = (Array.isArray(entries) ? entries : []).map(entry => games.find(game => game.id === entry?.id)).filter(Boolean).slice(0, 7);
  }
  setStart(false);
  openMenu([
    recent.length && { header: 'Recent' },
    ...recent.map(game => ({ label: game.name, icon: el('img', { src: game.card || game.cover, alt: '' }), action: () => go('lesson', game.id) })),
    recent.length && '-',
    { label, icon: pageIcon(page), action: () => go(page) },
    running() === page && { label: 'Close window', icon: el('i', { className: 'close-glyph' }), action: () => titlebar.querySelector('.title-bar-controls').lastElementChild.click() },
  ], { x: box.x + box.width / 2, y: innerHeight - 42, up: true, jump: true });
}
nav.addEventListener('contextmenu', event => {
  const button = enabled() && event.target.closest('button[data-page], a.discord-invite');
  if (!button) return;
  event.preventDefault();
  hideThumb();
  jumpList(button);
});
taskbar.addEventListener('contextmenu', event => {
  event.preventDefault();
  if (event.target.closest('button')) return;
  openMenu([
    minimized() ? { label: 'Show open window', action: restore } : { label: 'Show the desktop', action: () => hideWindow() },
    '-',
    { label: 'Properties', action: personalize },
  ], { x: event.clientX, y: event.clientY, up: true });
});
const captionIcon = el('button', { className: 'windows-caption-icon', tabIndex: -1 });
captionIcon.setAttribute('aria-label', 'Window menu');
titlebar.prepend(captionIcon);
function systemMenu(x, y) {
  const full = place() === 'windows-maximized';
  openMenu([
    { label: 'Restore', disabled: !place() || small.matches, action: () => setPlace() },
    { label: 'Minimize', action: () => hideWindow() },
    { label: 'Maximize', disabled: full || small.matches, action: maximize },
    '-',
    { label: 'Close', strong: true, action: () => titlebar.querySelector('.title-bar-controls').lastElementChild.click() },
  ], { x, y, owner: captionIcon });
}
captionIcon.addEventListener('click', event => {
  if (event.detail > 1) return;
  if (popupOwner === captionIcon) return closePopup();
  const box = captionIcon.getBoundingClientRect();
  systemMenu(box.x - 2, box.bottom + 2);
});
captionIcon.addEventListener('dblclick', () => { closePopup(); titlebar.querySelector('.title-bar-controls').lastElementChild.click(); });
titlebar.addEventListener('contextmenu', event => {
  if (event.target.closest('.title-bar-controls')) return;
  event.preventDefault();
  systemMenu(event.clientX, event.clientY);
});

let thumb, thumbTimer, peekTimer;
function hideThumb() {
  clearTimeout(thumbTimer);
  clearTimeout(peekTimer);
  root.classList.remove('windows-peek-window');
  thumb?.remove();
  thumb = undefined;
}
async function showThumb(button) {
  const page = running();
  if (!enabled() || popup || button.dataset.page !== page || !shell.querySelector('.windows-start').hidden) return;
  const game = root.dataset.page === 'lesson' && (await library()).find(item => item.id === history.state?.gameId);
  if (!button.matches(':hover')) return;
  hideThumb();
  const close = el('button', { className: 'thumb-close' });
  close.setAttribute('aria-label', 'Close window');
  close.addEventListener('click', () => { hideThumb(); titlebar.querySelector('.title-bar-controls').lastElementChild.click(); });
  const view = el('button', { className: 'thumb-view' }, game ? el('img', { src: game.cover || game.card, alt: '' }) : pageIcon(page));
  view.setAttribute('aria-label', 'Show window');
  view.addEventListener('click', () => { hideThumb(); restore(); });
  view.addEventListener('pointerenter', event => { if (mouse(event) && minimized()) peekTimer = setTimeout(() => root.classList.add('windows-peek-window'), 350); });
  view.addEventListener('pointerleave', () => { clearTimeout(peekTimer); root.classList.remove('windows-peek-window'); });
  thumb = el('div', { className: 'windows-thumb' }, el('header', {}, pageIcon(page), el('span', { textContent: game ? game.name : pages.find(item => item[0] === page)[1] }), close), view);
  thumb.addEventListener('pointerenter', () => clearTimeout(thumbTimer));
  thumb.addEventListener('pointerleave', leaveThumb);
  shell.append(thumb);
  const box = button.getBoundingClientRect();
  thumb.style.left = Math.max(4, box.x + box.width / 2 - thumb.offsetWidth / 2) + 'px';
}
function leaveThumb() { clearTimeout(thumbTimer); thumbTimer = setTimeout(hideThumb, 220); }
nav.addEventListener('pointerover', event => {
  const button = enabled() && mouse(event) && event.target.closest('button[data-page]');
  if (!button || button.contains(event.relatedTarget)) return;
  clearTimeout(thumbTimer);
  if (thumb && button.dataset.page !== running()) return leaveThumb();
  if (!thumb) thumbTimer = setTimeout(() => showThumb(button), 400);
});
nav.addEventListener('pointerleave', leaveThumb);
nav.addEventListener('click', hideThumb, true);
nav.addEventListener('pointermove', event => {
  const button = enabled() && event.target.closest('button, a');
  if (button) button.style.setProperty('--hot', event.clientX - button.getBoundingClientRect().x + 'px');
});
const corner = shell.querySelector('.windows-show-desktop');
let cornerTimer;
function peek(on) {
  clearTimeout(cornerTimer);
  if (on) cornerTimer = setTimeout(() => { closePopup(); if (!minimized()) root.classList.add('windows-peek'); }, 450);
  else if (root.classList.contains('windows-peek')) root.classList.remove('windows-peek');
}
corner.addEventListener('pointerenter', event => { if (mouse(event)) peek(true); });
corner.addEventListener('pointerleave', () => peek(false));
corner.addEventListener('click', () => peek(false));

const gamesButton = nav.querySelector('[data-page=lessons]');
function syncProgress() {
  const bar = player.querySelector('.lesson-loader:not([hidden], .is-leaving, .has-error) [role=progressbar]');
  const loading = Boolean(bar) && !player.hidden && enabled(), value = bar?.getAttribute('aria-valuenow');
  gamesButton.classList.toggle('is-loading', loading);
  gamesButton.classList.toggle('is-waiting', loading && value === null);
  if (loading) gamesButton.style.setProperty('--load', (value ?? 100) + '%');
}
new MutationObserver(syncProgress).observe(player, { subtree: true, attributes: true, attributeFilter: ['aria-valuenow', 'hidden', 'class'] });

const settingsBlock = el('section', { className: 'settings-block windows-color' });
settingsBlock.innerHTML = `<h3>Window color</h3><div class="glass-colors" role="group" aria-label="Window color">${Object.entries(colors).map(([name, color]) => `<button type="button" data-glass="${name}" title="${name}" aria-label="${name}" style="--color:${color}"></button>`).join('')}</div>
<div class="setting-toggle"><span id="aero-glass-label">Enable transparency</span><input id="aero-glass" type="checkbox" role="switch" aria-labelledby="aero-glass-label"></div>
<label class="glass-intensity"><span>Color intensity</span><input id="aero-intensity" type="range" min="10" max="100"></label>`;
document.querySelector('#settings-appearance .theme-block').after(settingsBlock);
settingsBlock.addEventListener('click', event => {
  const name = event.target.closest('[data-glass]')?.dataset.glass;
  if (name) { options.color = name; options.intensity = 50; apply(); }
});
settingsBlock.querySelector('#aero-glass').addEventListener('change', event => { options.glass = event.target.checked; apply(); });
settingsBlock.querySelector('#aero-intensity').addEventListener('input', event => { options.intensity = Number(event.target.value); apply(); });
function apply() {
  save();
  desktop.dataset.size = options.size;
  icons.hidden = !options.icons;
  root.classList.toggle('windows-opaque', !options.glass);
  const color = colors[options.color], level = options.intensity, stock = options.color === 'Sky' && level === 50 && options.glass;
  const values = stock ? {} : options.glass ? {
    '--glass': `color-mix(in srgb, ${color} ${Math.round(18 + level * .72)}%, transparent)`,
    '--glass-dark': `color-mix(in srgb, color-mix(in srgb, ${color} 50%, #0b1015) ${Math.round(42 + level * .45)}%, transparent)`,
    '--glass-start': `color-mix(in srgb, color-mix(in srgb, ${color} 45%, #0b1015) ${Math.round(62 + level * .3)}%, transparent)`,
  } : {
    '--glass': `color-mix(in srgb, ${color} ${Math.round(20 + level * .7)}%, #e6ebf0)`,
    '--glass-dark': `color-mix(in srgb, ${color} 42%, #10161d)`,
    '--glass-start': `color-mix(in srgb, ${color} 42%, #10161d)`,
  };
  if (!stock) {
    values['--glass-shine'] = 'linear-gradient(60deg,#ffffff70 20%,#fff4 21%,#fff2 38%,#fff5 39%,#fff3 56%,#ffffff70 57%)';
    values['--taskbar-shine'] = 'linear-gradient(115deg,#ffffff40,#0002 42%,#ffffff24 60%,#0003)';
  }
  for (const name of ['--glass', '--glass-dark', '--glass-start', '--glass-shine', '--taskbar-shine']) values[name] ? root.style.setProperty(name, values[name]) : root.style.removeProperty(name);
  for (const button of settingsBlock.querySelectorAll('[data-glass]')) button.setAttribute('aria-pressed', String(button.dataset.glass === options.color));
  settingsBlock.querySelector('#aero-glass').checked = options.glass;
  settingsBlock.querySelector('#aero-intensity').value = level;
}

const power = el('dialog', { className: 'windows-power' });
document.body.append(power);
let wake;
const pause = time => new Promise(resolve => { const timer = setTimeout(resolve, time); wake = () => { clearTimeout(timer); resolve(); }; });
const press = () => new Promise(resolve => { wake = resolve; });
power.addEventListener('cancel', event => { event.preventDefault(); wake?.(); });
power.addEventListener('click', event => { if (!event.target.closest('button')) wake?.(); });
power.addEventListener('keydown', event => { if (!event.target.closest('button') && !event.ctrlKey && !event.metaKey && !event.altKey) wake?.(); });
function screen(name, ...content) {
  power.dataset.screen = name;
  power.replaceChildren(el('div', {}, ...content));
}
const busy = text => el('p', { className: 'power-busy' }, el('i'), el('span', { textContent: text }));
const portrait = () => el('img', { className: 'power-user', src: 'assets/app-192.webp', alt: '' });
function ask(build) {
  return new Promise(resolve => { wake = undefined; build(resolve); power.querySelector('button')?.focus(); });
}
async function welcome() {
  screen('blue', portrait(), busy('Welcome'));
  await pause(1100);
  if (!still()) await power.animate([{ opacity: 1 }, { opacity: 0 }], 280).finished.catch(() => {});
}
async function runPower(kind) {
  if (power.open) return;
  setStart(false);
  closePopup();
  power.showModal();
  try {
    if (kind === 'lock') {
      await ask(done => {
        const enter = el('button', { className: 'power-enter' });
        enter.setAttribute('aria-label', 'Unlock');
        enter.addEventListener('click', done);
        screen('blue', portrait(), el('strong', { textContent: 'ubichi' }), el('p', { textContent: 'Locked' }), enter);
      });
      return await welcome();
    }
    if (root.dataset.page === 'lesson' && !player.hidden) {
      const name = readable(document.getElementById('player-title'));
      const force = await ask(done => {
        const yes = el('button', { textContent: kind === 'restart' ? 'Force restart' : 'Force shut down' }), no = el('button', { textContent: 'Cancel' });
        yes.addEventListener('click', () => done(true));
        no.addEventListener('click', () => done(false));
        screen('blue', el('strong', { textContent: '1 program still needs to close' }), el('p', { textContent: name }), el('div', { className: 'power-actions' }, yes, no));
        wake = () => done(false);
        queueMicrotask(() => no.focus());
      });
      if (!force) return;
      power.close();
      document.getElementById('close-lesson').click();
      await new Promise(resolve => setTimeout(resolve, 60));
      if (root.dataset.page === 'lesson' || document.querySelector('dialog[open]')) return;
      power.showModal();
    }
    screen('blue', busy(kind === 'restart' ? 'Restarting...' : 'Shutting down...'));
    await pause(1500);
    screen('off', kind === 'shutdown' && el('p', { textContent: 'Press any key or tap to start' }));
    if (kind === 'shutdown') await press();
    else await pause(500);
    screen('boot', el('i', { className: 'boot-orb' }), el('p', { textContent: 'Starting Windows' }));
    await pause(2300);
    await welcome();
  } finally {
    wake = undefined;
    if (power.open) power.close();
    power.replaceChildren();
  }
}
shell.querySelector('.start-power').addEventListener('click', event => {
  const kind = event.target.closest('button')?.dataset.power;
  if (kind === 'shutdown') runPower(kind);
  if (kind !== 'menu') return;
  const button = event.target.closest('button'), box = button.getBoundingClientRect();
  if (popupOwner === button) return closePopup();
  openMenu([{ label: 'Lock', action: () => runPower('lock') }, '-', { label: 'Restart', action: () => runPower('restart') }], { x: box.right - 6, y: box.bottom, up: true, owner: button });
});

function syncTheme() {
  if (!enabled()) { closePopup(); hideThumb(); peek(false); }
  else tick();
}
new MutationObserver(syncTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
apply();
drawGadgets();
