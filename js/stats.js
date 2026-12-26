import { clearPlaytime, dayName, readPlaytime } from './time.js';
const { getSettings, showNotice } = window.ubichiPreferences;
const body = document.getElementById('play-stats-body');
const reset = document.getElementById('clear-play-stats');
let catalog, expanded = false, drawing = 0;
const t = (message, values) => window.ubichiI18n?.t(message, values) || message;
const locale = () => window.ubichiI18n?.getLanguage() || 'en';
const part = (value, unit) => new Intl.NumberFormat(locale(), { style: 'unit', unit, unitDisplay: 'narrow' }).format(value);
function length(seconds) {
  if (!seconds) return '0';
  const minutes = Math.floor(seconds / 60), hours = Math.floor(minutes / 60);
  if (!minutes) return part(Math.max(1, Math.round(seconds)), 'second');
  return [hours && part(hours, 'hour'), minutes % 60 && part(minutes % 60, 'minute')].filter(Boolean).join(' ');
}
function make(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}
function picture(source) {
  const image = make('img'); image.src = source || 'assets/a192.webp'; image.alt = ''; image.decoding = 'async';
  image.addEventListener('error', () => { image.style.visibility = 'hidden'; });
  return image;
}
async function open(game) {
  if (game.rom) window.dispatchEvent(new CustomEvent('ubichi:navigate', { detail: { page: 'lesson', gameId: game.id } }));
  else (await import('./lsn.js')).launchById(game.id);
}
function named(text) { const name = make('span', 'play-name', text); name.translate = false; return name; }
function daysBack(count) { const date = new Date(); date.setDate(date.getDate() - count); return date; }
function lastPlayed(time) {
  const midnight = date => new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const days = Math.round((midnight(new Date(time)) - midnight(new Date())) / 864e5);
  const words = new Intl.RelativeTimeFormat(locale(), { numeric: 'auto' });
  const when = days > -7 ? words.format(days, 'day') : days > -60 ? words.format(Math.round(days / 7), 'week') : words.format(Math.round(days / 30), 'month');
  return t('Last played {when}', { when }).replace('{when}', when);
}
function streak(days) {
  let count = 0, back = days[dayName(new Date())] ? 0 : 1;
  while (days[dayName(daysBack(back++))]) count++;
  return count;
}
function weekChart(days) {
  const week = Array.from({ length: 7 }, (_, index) => { const date = daysBack(6 - index); return { date, time: days[dayName(date)] || 0 }; });
  const most = Math.max(...week.map(day => day.time)), chart = make('ol', 'play-week');
  week.forEach(({ date, time }, index) => {
    const day = make('li', index === 6 ? 'is-today' : ''), bar = make('i');
    day.tabIndex = 0;
    day.setAttribute('aria-label', `${date.toLocaleDateString(locale(), { weekday: 'long' })}, ${length(time)}`);
    if (time) bar.style.setProperty('--share', Math.max(.04, time / most));
    if (time && time === most) day.classList.add('is-most');
    const value = make('span', 'play-day-time', length(time)); value.translate = false;
    const name = make('span', 'play-day', date.toLocaleDateString(locale(), { weekday: 'short' })); name.translate = false;
    day.append(value, bar, name); chart.append(day);
  });
  return chart;
}
export async function renderPlayStats() {
  const request = ++drawing, enabled = getSettings().playStats;
  body.hidden = reset.hidden = !enabled;
  if (!enabled) { body.replaceChildren(); return; }
  catalog ||= fetch(new URL('../json/math.json', import.meta.url)).then(response => response.json()).catch(() => { catalog = undefined; return []; });
  const data = readPlaytime(), games = new Map((await catalog).map(game => [game.id, game]));
  if (Object.keys(data.games).some(id => id.startsWith('rom:'))) {
    const { listRoms } = await import('./sys.js');
    for (const rom of await listRoms().catch(() => [])) games.set(rom.id, rom);
  }
  if (request !== drawing) return;
  const played = Object.entries(data.games).filter(([id]) => games.has(id)).map(([id, entry]) => ({ ...games.get(id), ...entry })).sort((a, b) => b.time - a.time);
  reset.disabled = !played.length;
  if (!played.length) { body.replaceChildren(make('p', 'setting-help', 'Play something and it will show up here.')); return; }
  const [top, ...rest] = played;
  const favorite = make('button', 'play-top'); favorite.type = 'button';
  const words = make('span', 'play-words');
  words.append(make('small', '', 'Most played'), named(top.name), make('strong', '', length(top.time)));
  if (top.last) words.append(make('small', '', lastPlayed(top.last)));
  favorite.append(picture(top.card || top.cover), words);
  favorite.onclick = () => open(top);
  const list = make('ol', 'play-list');
  for (const game of rest.slice(0, expanded ? 50 : 4)) {
    const item = make('li'), button = make('button'); button.type = 'button'; button.onclick = () => open(game);
    if (game.last) button.title = lastPlayed(game.last);
    const bar = make('i'); bar.style.setProperty('--share', Math.max(.02, game.time / top.time));
    button.append(picture(game.cover), named(game.name), make('span', 'play-time', length(game.time)), bar);
    item.append(button); list.append(item);
  }
  const side = make('div', 'play-side'); side.append(list);
  if (rest.length > 4) {
    const more = make('button', 'text-button play-all', expanded ? 'Show less' : 'Show all'); more.type = 'button';
    more.setAttribute('aria-expanded', String(expanded));
    more.onclick = async () => { expanded = !expanded; await renderPlayStats(); body.querySelector('.play-all')?.focus({ preventScroll: true }); };
    side.append(more);
  }
  const week = Array.from({ length: 7 }, (_, index) => data.days[dayName(daysBack(index))] || 0).reduce((sum, time) => sum + time, 0);
  const totals = make('dl', 'play-totals');
  for (const [name, value] of [['Today', length(data.days[dayName(new Date())])], ['Last 7 days', length(week)], ['All time', length(played.reduce((sum, game) => sum + game.time, 0))], ['Longest sitting', length(Math.max(...played.map(game => game.longest)))], ['Games played', String(played.length)], ['Days in a row', String(streak(data.days))]]) {
    const row = make('div'); row.append(make('dt', '', name), make('dd', '', value)); totals.append(row);
  }
  const shelf = make('div', 'play-shelf'); shelf.append(favorite); if (rest.length) shelf.append(side);
  const summary = make('div', 'play-summary'); if (week) summary.append(weekChart(data.days)); summary.append(totals);
  body.replaceChildren(shelf, summary);
}
reset.addEventListener('click', () => {
  if (!window.confirm(t('Clear your play time?'))) return;
  clearPlaytime(); showNotice('Play time cleared');
});
let shown = getSettings().playStats;
window.addEventListener('ubichi:playtime-change', renderPlayStats);
window.addEventListener('ubichi:language-change', renderPlayStats);
window.addEventListener('ubichi:settings-change', () => { if (shown !== getSettings().playStats) { shown = getSettings().playStats; renderPlayStats(); } });
window.addEventListener('storage', event => { if (event.key === 'ubichi:playtime') renderPlayStats(); });
renderPlayStats();
