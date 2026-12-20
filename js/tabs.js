import { loadSites } from './sites.js';
const presets = {
  none: { title: 'ubichi', icon: document.querySelector('link[data-tab-icon][href^="data:image/"]')?.href || new URL('../favicon.ico', import.meta.url).href },
  ixl: { title: 'IXL | Math, Language Arts, Science, Social Studies, and Spanish', icon: 'ixl.ico' },
  google: { title: 'Google', icon: 'google.ico' },
  blooket: { title: 'Blooket', icon: 'blooket.webp' },
  powerschool: { title: 'Student and Parent Sign In', icon: 'powerschool.webp' },
};
let rootWindow = window;
try { if (parent.ubichiShell) rootWindow = parent; } catch {}
const rootDocument = rootWindow.document;
let focused = true;
function apply() {
  const settings = window.ubichiPreferences.getSettings() || {};
  const active = !rootDocument.hidden && focused;
  const title = typeof settings.tabTitle === 'string' ? settings.tabTitle.trim() : '';
  const inactive = settings.tabCloak === 'custom' ? { title: title || 'New Tab', icon: null } : presets[settings.tabCloak] || presets.ixl;
  const preset = active ? presets.none : inactive;
  document.title = preset.title; rootDocument.title = preset.title;
  for (const target of new Set([document, rootDocument])) {
    let icon = target.querySelector('link[data-tab-icon]');
    if (!icon) { icon = target.createElement('link'); icon.rel = 'icon'; icon.dataset.tabIcon = ''; target.head.append(icon); }
    icon.href = preset.icon ? new URL(preset.icon, new URL('../assets/tabs/', import.meta.url)).href : 'data:,';
  }
}
try {
  if (!localStorage.getItem('ubichi:tab-default-v2')) {
    if (window.ubichiPreferences.getSettings().tabCloak === 'none') window.ubichiPreferences.updateSettings({ tabCloak: 'ixl' });
    localStorage.setItem('ubichi:tab-default-v2', 'true');
  }
} catch {}
rootDocument.addEventListener('visibilitychange', () => { if (!rootDocument.hidden) focused = true; apply(); });
rootWindow.addEventListener('focus', () => { focused = true; apply(); });
rootWindow.addEventListener('blur', () => setTimeout(() => { focused = rootDocument.hasFocus(); apply(); }, 50));
window.addEventListener('ubichi:settings-change', apply);
window.addEventListener('beforeunload', event => {
  if (window.ubichiPanicInProgress || window.ubichiPreferences.getSettings()?.antiClose !== true) return;
  event.preventDefault(); event.returnValue = '';
});
apply();
loadSites().then(sites => { for (const site of sites) presets[site.id] = { title: site.title, icon: site.icon }; apply(); }).catch(() => {});
