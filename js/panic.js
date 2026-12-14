import { matchesShortcut } from './shortcut.js';
const preferences = window.ubichiPreferences;
const documents = new WeakSet();
const frames = new WeakSet();
export function quickExit() {
  const settings = preferences.getSettings();
  if (!settings.panicEnabled) return;
  const destination = preferences.validPanicUrl(settings.panicUrl);
  if (!destination) return;
  // skip the exit prompt
  window.ubichiPanicInProgress = true;
  try { window.top.ubichiPanicInProgress = true; } catch {}
  try { window.top.location.replace(destination); }
  catch { window.location.replace(destination); }
}

function handleKey(event) {
  if (document.documentElement.dataset.recordingShortcut) return;
  const settings = preferences.getSettings();
  if (!settings.panicEnabled || !matchesShortcut(event, settings.panicShortcut)) return;
  if (event.target?.closest?.('#panic-options')) return;
  event.preventDefault(); event.stopImmediatePropagation(); quickExit();
}
function watchDocument(doc) {
  if (!doc || documents.has(doc)) return;
  documents.add(doc);
  doc.addEventListener('keydown', handleKey, true);
  const watchFrames = root => {
    const found = [...(root.querySelectorAll?.('iframe') || [])];
    if (root.tagName === 'IFRAME') found.push(root);
    for (const frame of found) {
      if (frames.has(frame)) continue;
      frames.add(frame);
      const attach = () => { try { watchDocument(frame.contentDocument); } catch {} };
      frame.addEventListener('load', attach); attach();
    }
  };
  watchFrames(doc);
  new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) if (node.nodeType === 1) watchFrames(node);
  }).observe(doc.documentElement, { childList: true, subtree: true });
}

watchDocument(document);
window.addEventListener('pageshow', () => { window.ubichiPanicInProgress = false; });
window.addEventListener('storage', event => {
  if (event.key === 'ubichi:settings' || event.key === null) preferences.refreshSettings();
});
