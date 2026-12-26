const key = 'ubichi:playtime';
const preferences = window.ubichiPreferences;
let current = null, last = 0, sitting = 0, timer;
export function validatePlaytime(value) {
  const games = {}, days = {};
  for (const [id, entry] of Object.entries(value?.games || {}).slice(0, 1000)) {
    if (!Number.isFinite(entry?.time) || entry.time <= 0) continue;
    games[id] = { time: entry.time, longest: Number.isFinite(entry.longest) ? entry.longest : 0, last: Number.isFinite(entry.last) ? entry.last : 0 };
  }
  for (const [day, time] of Object.entries(value?.days || {})) if (/^\d{4}-\d\d-\d\d$/.test(day) && Number.isFinite(time)) days[day] = time;
  return { games, days };
}
export const readPlaytime = () => validatePlaytime(preferences.readStorage(key, {}));
export const dayName = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
function tick() {
  const now = Date.now(), time = Math.min(60, (now - last) / 1000);
  last = now;
  if (!current || time < .5) return;
  const { playStats, breakReminder } = preferences.getSettings(), rest = breakReminder * 60;
  sitting += time;
  if (rest && Math.floor(sitting / rest) > Math.floor((sitting - time) / rest)) {
    const minutes = Math.round(sitting / 60);
    preferences.showNotice(window.ubichiI18n?.t('You have been playing for {minutes} minutes. Time for a break?', { minutes }) || 'Time for a break?', 12000);
  }
  if (!playStats) return;
  const data = readPlaytime(), entry = data.games[current] ||= { time: 0, longest: 0, last: 0 };
  entry.time += time; entry.longest = Math.max(entry.longest, sitting); entry.last = now;
  const today = dayName(new Date(now));
  data.days[today] = (data.days[today] || 0) + time;
  for (const day of Object.keys(data.days).sort().slice(0, -60)) delete data.days[day];
  preferences.saveStorage(key, data);
}
function run() {
  clearInterval(timer);
  last = Date.now();
  if (current && !document.hidden) timer = setInterval(tick, 20000);
}
export function startPlaytime(id) { stopPlaytime(); current = id; sitting = 0; run(); }
export function stopPlaytime() {
  if (!current) return;
  if (!document.hidden) tick();
  current = null; clearInterval(timer);
  window.dispatchEvent(new Event('ubichi:playtime-change'));
}
export function clearPlaytime() {
  sitting = 0; last = Date.now();
  preferences.saveStorage(key, {});
  window.dispatchEvent(new Event('ubichi:playtime-change'));
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && current) tick();
  run();
});
window.addEventListener('pagehide', () => { if (current && !document.hidden) tick(); });
