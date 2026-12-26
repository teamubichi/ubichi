
import { flushLessonSaves } from './save.js';
import { exportLessonSaves, importLessonSaves, validateLessonSaves } from './backup.js';
import { validateCollections } from './colls.js';
import { readPlaytime, validatePlaytime } from './time.js';
import './stats.js';
import { loadSites } from './sites.js';
import { shortcutFromEvent, shortcutLabel } from './keys.js';
const sites = await loadSites().catch(() => []);
for (const [id, extra] of [['panic-site', []], ['tab-cloak', [{ id: 'none', name: 'ubichi' }, { id: 'google', name: 'Google' }]]]) {
  const select = document.getElementById(id);
  select.replaceChildren(...[...extra, ...sites, { id: 'custom', name: 'Custom' }].map(site => {
    const option = document.createElement('option'); option.value = site.id; option.textContent = site.id === 'custom' ? window.ubichiI18n?.t('Custom') || 'Custom' : site.name; option.translate = site.id === 'custom'; return option;
  }));
  select.dispatchEvent(new Event('ubichi:sync'));
}
let recordingShortcut = false;
const {
  getSettings,
  updateSettings,
  replaceSettings,
  readStorage,
  saveStorage,
  showNotice,
} = window.ubichiPreferences;
function showSettings() {
  const settings = getSettings();
  for (const [id, key] of [
    ['search-engine', 'searchEngine'],
    ["lesson-size", 'gameSize'],
    ["lesson-layout", 'gameLayout'],
    ["lesson-sort-setting", 'gameSort'],
    ['break-reminder', 'breakReminder'],
    ['background-color', 'customBackground'],
    ['accent-color', 'customAccent'],
    ['tab-cloak', 'tabCloak'],
    ['tab-title', 'tabTitle'],
    ['panic-url', 'panicUrl'],
    ['panic-site', 'panicSite'],
  ]) {
    const control = document.getElementById(id);
    control.value = settings[key];
    control.dispatchEvent(new Event('ubichi:sync'));
  }
  for (const [id, key] of [
    ['animations', 'motion'],
    ['font-mapping', 'fontMapping'],
    ['custom-cursor', 'customCursor'],
    ['search-new-tab', 'searchNewTab'],
    ['background-dots', 'backgroundDots'],
    ['liquid-glass', 'liquidGlass'],
    ['remember-page', 'rememberPage'],
    ['start-muted', 'startMuted'],
    ['game-names', 'gameNames'],
    ['favorites-first', 'favoritesFirst'],
    ['keep-awake', 'keepAwake'],
    ['save-recent', 'saveRecent'],
    ['play-stats', 'playStats'],
    ['swipe-pages', 'swipePages'],
    ['vibration', 'vibration'],
    ['game-new-tab', 'gameNewTab'],
    ['warn-downloads', 'warnDownloads'],
    ['perf-stats', 'perfStats'],
    ['pad-nav', 'gamepadNav'],
    ["lesson-hover", 'gameHover'],
    ["lesson-autofullscreen", 'gameAutoFullscreen'],
    ['confirm-exit', 'confirmExit'],
    ['anti-close', 'antiClose'],
    ['panic-enabled', 'panicEnabled'],
  ]) {
    const input = document.getElementById(id);
    input.checked = settings[key];
    input.dispatchEvent(new Event('ubichi:sync'));
  }
  document.getElementById('custom-colors').hidden = settings.theme !== 'custom';
  for (const button of document.querySelectorAll('#secret-themes .theme-option')) button.hidden = !settings.unlockedThemes.includes(button.dataset.theme);
  document.getElementById('secret-themes').hidden = !settings.unlockedThemes.length;
  document.getElementById('cursor-options').hidden = !settings.customCursor;
  document.getElementById('tab-title-control').hidden = settings.tabCloak !== 'custom';
  document.getElementById('panic-options').hidden = !settings.panicEnabled;
  document.getElementById('panic-custom-url').hidden = settings.panicSite !== 'custom';
  if (!recordingShortcut) document.getElementById('panic-shortcut').textContent = shortcutLabel(settings.panicShortcut);
  document.getElementById('panic-url').removeAttribute('aria-invalid');
  document.getElementById('panic-url-error').hidden = true;
  const cursorPreview = document.getElementById('cursor-preview');
  cursorPreview.hidden = !settings.customCursor;
  cursorPreview.width = cursorPreview.height = settings.cursorSize;
  for (const button of document.querySelectorAll('[data-cursor-size]')) {
    button.setAttribute(
      'aria-pressed',
      String(Number(button.dataset.cursorSize) === settings.cursorSize),
    );
  }
  for (const button of document.querySelectorAll('[data-cursor-color]')) {
    button.setAttribute(
      'aria-pressed',
      String(button.dataset.cursorColor === settings.cursorColor),
    );
  }
  for (const button of document.querySelectorAll('.theme-option')) {
    button.setAttribute(
      'aria-pressed',
      String(button.dataset.theme === settings.theme),
    );
  }
}
async function saveData() {
  const button = document.getElementById('save-data');
  button.disabled = true;
  try {
    showNotice('Preparing game saves…');
    await flushLessonSaves();
    const lessonSaves = await exportLessonSaves();
    const contents = JSON.stringify(
      {
        format: 'ubichi-backup',
        version: 2,
        gameSaves: lessonSaves,
        collections: readStorage('ubichi:collections', []),
        settings: getSettings(),
        favorites: readStorage('ubichi:favorites', []),
        recent: readStorage('ubichi:recent', []),
        playtime: readPlaytime(),
      },
      null,
      2,
    );
    const blob = new Blob([contents], { type: 'application/json' });
    if (blob.size > 268435456) throw new Error('This backup exceeds the 256 MB import limit');
    const address = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = address;
    link.download = 'ubichi-data.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(address), 1000);
    showNotice('Backup exported');
  } catch (error) { showNotice(`Export failed: ${error.message}`); }
  finally { button.disabled = false; }
}
async function loadData(file) {
  if (!file) return;
  const button = document.getElementById('load-data');
  button.disabled = true;
  try {
    if (file.size > 268435456) throw new Error('Choose a file under 256 MB');
    const data = JSON.parse(await file.text());
    if (!data.settings || !Array.isArray(data.favorites))
      throw new Error('Choose an ubichi data file');
    if (data.version !== undefined && (data.format !== 'ubichi-backup' || data.version !== 2)) throw new Error('Unsupported backup version');
    if (data.collections !== undefined) validateCollections(data.collections);
    if (data.gameSaves !== undefined) validateLessonSaves(data.gameSaves);
    showNotice('Restoring backup…');
    if (data.gameSaves !== undefined) await importLessonSaves(data.gameSaves);
    if (data.collections !== undefined) {
      saveStorage('ubichi:collections', data.collections);
      window.dispatchEvent(new Event('ubichi:collections-change'));
    }
    saveStorage('ubichi:favorites', [
      ...new Set(data.favorites.filter((id) => typeof id === 'string')),
    ]);
    if (Array.isArray(data.recent))
      saveStorage(
        'ubichi:recent',
        data.recent
          .filter(
            (entry) => typeof entry?.id === 'string' && Number.isFinite(entry.time),
          )
          .slice(0, 100),
      );
    if (data.playtime) saveStorage('ubichi:playtime', validatePlaytime(data.playtime));
    replaceSettings(data.settings);
    window.dispatchEvent(new Event('ubichi:playtime-change'));
    window.dispatchEvent(new Event('ubichi:recent-change'));
    window.dispatchEvent(new Event('ubichi:favorites-change'));
    window.dispatchEvent(new Event('ubichi:backup-restored'));
    showNotice('Backup restored');
  } catch (error) {
    showNotice(`Import failed: ${error.message}. Any saves already restored are kept.`);
  } finally { button.disabled = false; }
}
for (const button of document.querySelectorAll('.theme-option')) {
  button.addEventListener('click', () =>
    updateSettings({ theme: button.dataset.theme }),
  );
}
for (const [id, key] of [
    ['animations', 'motion'],
    ['font-mapping', 'fontMapping'],
    ['custom-cursor', 'customCursor'],
    ['search-new-tab', 'searchNewTab'],
    ['background-dots', 'backgroundDots'],
    ['liquid-glass', 'liquidGlass'],
    ['remember-page', 'rememberPage'],
    ['start-muted', 'startMuted'],
    ['game-names', 'gameNames'],
    ['favorites-first', 'favoritesFirst'],
    ['keep-awake', 'keepAwake'],
    ['save-recent', 'saveRecent'],
    ['play-stats', 'playStats'],
    ['swipe-pages', 'swipePages'],
    ['vibration', 'vibration'],
    ['game-new-tab', 'gameNewTab'],
    ['warn-downloads', 'warnDownloads'],
    ['perf-stats', 'perfStats'],
    ['pad-nav', 'gamepadNav'],
    ["lesson-hover", 'gameHover'],
    ["lesson-autofullscreen", 'gameAutoFullscreen'],
    ['confirm-exit', 'confirmExit'],
    ['anti-close', 'antiClose'],
    ['panic-enabled', 'panicEnabled'],
])
  document
    .getElementById(id)
    .addEventListener('change', (event) =>
      updateSettings({ [key]: event.target.checked }),
    );
for (const [id, key] of [
  ['search-engine', 'searchEngine'],
  ["lesson-size", 'gameSize'],
  ["lesson-layout", 'gameLayout'],
  ["lesson-sort-setting", 'gameSort'],
  ['break-reminder', 'breakReminder'],
]) {
  document
    .getElementById(id)
    .addEventListener('change', (event) =>
      updateSettings({ [key]: event.target.value }),
    );
}
for (const button of document.querySelectorAll('[data-cursor-size]')) {
  button.addEventListener('click', () =>
    updateSettings({ cursorSize: Number(button.dataset.cursorSize) }),
  );
}
for (const button of document.querySelectorAll('[data-cursor-color]')) {
  button.addEventListener('click', () =>
    updateSettings({ cursorColor: button.dataset.cursorColor }),
  );
}
for (const [id, key] of [
  ['background-color', 'customBackground'],
  ['accent-color', 'customAccent'],
]) {
  document
    .getElementById(id)
    .addEventListener('input', (event) =>
      updateSettings({ [key]: event.target.value }),
    );
}
document.getElementById('save-data').addEventListener('click', saveData);
document
  .getElementById('load-data')
  .addEventListener('click', () => document.getElementById('data-file').click());
document.getElementById('data-file').addEventListener('change', (event) => {
  loadData(event.target.files[0]);
  event.target.value = '';
});
window.addEventListener('ubichi:settings-change', showSettings);
document.getElementById('clear-recent').addEventListener('click', () => {
  saveStorage('ubichi:recent', []);
  window.dispatchEvent(new CustomEvent('ubichi:recent-change'));
  showNotice('Recent games cleared');
});
showSettings();
const categoryTabs = [...document.querySelectorAll('.settings-nav [role="tab"]')];
function selectCategory(tab) {
  const previous = categoryTabs.find(item => item.getAttribute('aria-selected') === 'true');
  if (previous === tab) return;
  for (const item of categoryTabs) {
    const active = item === tab;
    item.setAttribute('aria-selected', String(active));
    item.tabIndex = active ? 0 : -1;
    document.getElementById(item.getAttribute('aria-controls')).hidden = !active;
  }
}
for (const [index, tab] of categoryTabs.entries()) {
  tab.addEventListener('click', () => selectCategory(tab));
  tab.addEventListener('keydown', event => {
    let next;
    if (['ArrowDown', 'ArrowRight'].includes(event.key)) next = categoryTabs[(index + 1) % categoryTabs.length];
    if (['ArrowUp', 'ArrowLeft'].includes(event.key)) next = categoryTabs[(index + categoryTabs.length - 1) % categoryTabs.length];
    if (event.key === 'Home') next = categoryTabs[0];
    if (event.key === 'End') next = categoryTabs.at(-1);
    if (next) { event.preventDefault(); selectCategory(next); next.focus(); }
  });
}
const narrowSettings = matchMedia('(max-width: 760px)');
function orientCategories() {
  document.querySelector('.settings-nav').setAttribute('aria-orientation', narrowSettings.matches ? 'horizontal' : 'vertical');
}
narrowSettings.addEventListener('change', orientCategories);
orientCategories();
document.getElementById('tab-cloak').addEventListener('change', event => updateSettings({ tabCloak: event.target.value }));
document.getElementById('tab-title').addEventListener('input', event => updateSettings({ tabTitle: event.target.value }));
document.getElementById('panic-url').addEventListener('change', event => {
  const value = window.ubichiPreferences.validPanicUrl(event.target.value.trim());
  event.target.setAttribute('aria-invalid', String(!value));
  document.getElementById('panic-url-error').hidden = Boolean(value);
  if (value) updateSettings({ panicUrl: value, panicSite: 'custom' });
});
document.getElementById('panic-site').addEventListener('change', event => {
  const site = sites.find(site => site.id === event.target.value);
  updateSettings(site ? { panicSite: site.id, panicUrl: site.url } : { panicSite: 'custom' });
});
const shortcutButton = document.getElementById('panic-shortcut');
function stopRecording() {
  recordingShortcut = false;
  delete document.documentElement.dataset.recordingShortcut;
  shortcutButton.setAttribute('aria-pressed', 'false');
  document.removeEventListener('keydown', recordShortcut, true);
  shortcutButton.textContent = shortcutLabel(getSettings().panicShortcut);
}
function recordShortcut(event) {
  event.preventDefault(); event.stopImmediatePropagation();
  const shortcut = shortcutFromEvent(event);
  if (!shortcut) return;
  updateSettings({ panicShortcut: shortcut });
  stopRecording(); shortcutButton.focus();
}
shortcutButton.addEventListener('click', () => {
  if (recordingShortcut) { stopRecording(); return; }
  recordingShortcut = true;
  document.documentElement.dataset.recordingShortcut = 'true';
  shortcutButton.setAttribute('aria-pressed', 'true');
  shortcutButton.textContent = '…';
  document.addEventListener('keydown', recordShortcut, true);
});
document.getElementById('panic-shortcut-clear').addEventListener('click', () => { stopRecording(); updateSettings({ panicShortcut: null }); });
document.addEventListener('pointerdown', event => { if (recordingShortcut && !shortcutButton.contains(event.target)) stopRecording(); });
window.addEventListener('blur', stopRecording);
document.getElementById("reset-lesson-order").addEventListener('click', () => {
  saveStorage('ubichi:game-order', []);
  updateSettings({ gameSort: 'default' });
  showNotice('Order reset');
});
const settingsPage = document.querySelector('.settings-page');
let disposeControls;
async function syncControls() {
  if (document.documentElement.classList.contains('plain-controls')) {
    disposeControls?.();
    disposeControls = undefined;
    return;
  }
  if (disposeControls) return;
  const { upgradeSettings } = await import('./vendor/controls.js');
  if (disposeControls || document.documentElement.classList.contains('plain-controls')) return;
  const mount = () => { disposeControls = upgradeSettings(settingsPage); };
  if (window.ubichiTextMap) window.ubichiTextMap.plain(settingsPage, mount);
  else mount();
}
window.addEventListener('ubichi:settings-change', syncControls);
syncControls();
window.dispatchEvent(new Event('ubichi:settings-ready'));
document.getElementById('show-credits')?.addEventListener('click', async event => {
  const button = event.currentTarget; button.disabled = true;
  try { const { showCredits } = await import('./credits.js'); await showCredits(); }
  catch { showNotice('Credits could not load. Try again.'); }
  finally { button.disabled = false; }
});

document.getElementById('install-app')?.addEventListener('click', async () => {
  const install = window.parent.ubichiInstallApp || window.ubichiInstallApp;
  const message = install ? await install() : 'Use your browser menu to install this site.';
  if (message) showNotice(message);
});
