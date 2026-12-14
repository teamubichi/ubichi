import { createTranslator, validateMessages } from './i18n-core.js';

const preferences = window.ubichiPreferences;
const directory = new URL('../json/locales/', import.meta.url);
const attributes = ['aria-label', 'title', 'placeholder', 'alt'];
const excluded = "script, style, noscript, code, pre, textarea, [translate=\"no\"], .lesson-name, .loading-name, .collection-title, .collection-choice span, #player-title, .search-suggestions";
const originals = new WeakMap();
const cache = new Map();
let translate = createTranslator();
let language = 'en';
let request = 0;
let catalog = [];
let english;

export const t = (message, values) => translate(message, values);
window.ubichiI18n = { t, getLanguage: () => language };

function localizeValue(node, key, current, write) {
  if (!current?.trim()) return;
  let entries = originals.get(node);
  if (!entries) { entries = new Map(); originals.set(node, entries); }
  let entry = entries.get(key);
  if (!entry || current !== entry.output) entry = { source: current };
  const source = entry.source;
  const trimmed = source.trim().replace(/\s+/g, ' ');
  const output = source.replace(source.trim(), translate(trimmed));
  entry.output = output;
  entries.set(key, entry);
  if (output !== current) write(output);
}

function localize(root) {
  if (!root || !document.body) return;
  observer.disconnect();
  try {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let node = root;
    do {
      const element = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
      if (!element?.closest || element.closest(excluded)) continue;
      if (node.nodeType === Node.TEXT_NODE) {
        localizeValue(node, 'text', window.ubichiTextMap?.read(node) ?? node.textContent, value => { if (window.ubichiTextMap) window.ubichiTextMap.write(node, value); else node.textContent = value; });
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        for (const attribute of attributes) localizeValue(node, attribute, node.getAttribute(attribute), value => node.setAttribute(attribute, value));
      }
    } while ((node = walker.nextNode()));
  } finally {
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: attributes });
  }
}
const observer = new MutationObserver(records => {
  const roots = new Set();
  for (const record of records) {
    if (record.type === 'childList') for (const node of record.addedNodes) roots.add(node);
    else roots.add(record.target);
  }
  for (const root of roots) if (root.isConnected) localize(root);
});

async function json(name) {
  const response = await fetch(new URL(name, directory));
  if (!response.ok) throw new Error('Translation file could not load');
  return response.json();
}

function syncPicker() {
  const picker = document.getElementById('site-language');
  if (!picker) return;
  const ready = catalog.filter(item => item.ready);
  picker.replaceChildren(...ready.map(item => {
    const option = document.createElement('option');
    option.value = item.code; option.textContent = item.nativeName;
    option.lang = item.code; option.dir = item.dir || 'ltr'; option.dataset.flag = item.flag;
    return option;
  }));
  picker.value = language;
  picker.dispatchEvent(new Event('ubichi:sync'));
}

async function selectLanguage(code, persist = false) {
  const id = ++request;
  const locale = catalog.find(item => item.code === code && item.ready) || catalog.find(item => item.code === 'en');
  if (!locale) return;
  const picker = document.getElementById('site-language');
  if (picker) { picker.disabled = true; picker.dispatchEvent(new Event('ubichi:sync')); }
  try {
    if (!cache.has(locale.code)) cache.set(locale.code, validateMessages(await json(`${locale.code}.json`), english));
    if (id !== request) return;
    translate = createTranslator(cache.get(locale.code));
    language = locale.code;
    document.documentElement.lang = language;
    document.documentElement.dir = locale.dir || 'ltr';
    localize(document.body);
    if ((persist || code !== locale.code) && preferences.getSettings().language !== language) preferences.updateSettings({ language });
    window.dispatchEvent(new CustomEvent('ubichi:language-change', { detail: { language } }));
    document.querySelectorAll('select').forEach(select => select.dispatchEvent(new Event('ubichi:sync')));
  } catch {
    if (id === request) preferences.showNotice(t('This language could not load. Please try again.'));
  } finally {
    if (id === request && picker) {
      picker.disabled = false; picker.value = language; picker.dispatchEvent(new Event('ubichi:sync'));
      if (persist && document.activeElement === document.body) picker.nextElementSibling?.focus();
    }
  }
}

document.getElementById('site-language')?.addEventListener('change', event => selectLanguage(event.target.value, true));
window.addEventListener('ubichi:settings-change', () => {
  const next = preferences.getSettings().language;
  if (next !== language) selectLanguage(next);
});
window.addEventListener('storage', event => {
  if (event.key === 'ubichi:settings' || event.key === null) preferences.refreshSettings();
});

async function initialize() {
try {
  [catalog, english] = await Promise.all([json('languages.json'), json('en.json')]);
  cache.set('en', english);
  syncPicker();
  await selectLanguage(preferences.getSettings().language);
} catch {
  // use English if translations fail
  localize(document.body);
}

}
initialize();
