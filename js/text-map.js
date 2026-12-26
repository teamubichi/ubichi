const base = new URL('../', import.meta.url);
const excluded = 'script,style,noscript,code,pre,textarea,input,select,option,svg,canvas,.achievement-stack,[contenteditable]:not([contenteditable="false"])';
let config, ready = false, enabled = true, pending = false;
const encoded = new Map(), decoded = new Map(), rendered = new WeakMap();
const convert = (value, table) => [...value].map(char => table.get(char) || char).join('');
const encode = value => convert(value, encoded);
const decode = value => convert(value, decoded);
function settings() {
  try { return (window.ubichiPreferences || parent.ubichiPreferences)?.getSettings(); } catch { return null; }
}
function read(node) {
  if (!rendered.has(node) && node.parentElement?.classList.contains('mapped-text')) {
    const label = node.parentElement.getAttribute('aria-label');
    if (label !== null && node.data === encode(label)) rendered.set(node, node.data);
  }
  return rendered.has(node) && node.data === rendered.get(node) ? decode(node.data) : node.data;
}
function write(node, value) {
  const mapped = node.parentElement?.classList.contains('mapped-text');
  const next = mapped && enabled && ready ? encode(value) : value;
  rendered.set(node, next);
  if (node.data !== next) node.data = next;
  if (mapped && node.parentElement.getAttribute('aria-label') !== value) node.parentElement.setAttribute('aria-label', value);
}
function text(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), values = [];
  let node; while ((node = walker.nextNode())) values.push(read(node));
  return values.join('');
}
function plain(root, run) {
  observer.disconnect();
  for (const span of root.querySelectorAll('.mapped-text')) {
    const node = span.firstChild;
    if (node?.nodeType === Node.TEXT_NODE) { node.data = read(node); rendered.delete(node); span.replaceWith(node); }
  }
  try { return run(); } finally { observer.observe(document.body, { childList: true, characterData: true, subtree: true }); schedule(); }
}
window.ubichiTextMap = { encode, decode, read, write, text, plain };
const dirty = new Set();
let fullScan = true;
function apply() {
  const roots = fullScan ? [document.body] : [...dirty].filter(root => root.isConnected);
  dirty.clear();
  fullScan = false;
  pending = false;
  if (!ready || !document.body) return;
  observer.disconnect();
  try {
    if (!enabled) {
      for (const span of document.querySelectorAll('.mapped-text')) {
        const node = span.firstChild;
        if (node?.nodeType === Node.TEXT_NODE) { node.data = read(node); rendered.delete(node); span.replaceWith(node); }
      }
      return;
    }
    const nodes = [], mappedNodes = new Set(), fontCache = new WeakMap();
    const candidates = new Set();
    for (const root of roots) {
      if (root.nodeType === Node.TEXT_NODE) candidates.add(root);
      else {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) candidates.add(node);
      }
    }
    for (const node of candidates) {
      const element = node.parentElement;
      if (element?.classList.contains('mapped-text')) {
        if (rendered.get(node) !== node.data) mappedNodes.add(node);
        continue;
      }
      if (!node.data.trim() || !element || element.closest(excluded + ',.mapped-text')) continue;
      let usesMappedFont = fontCache.get(element);
      if (usesMappedFont === undefined) { usesMappedFont = getComputedStyle(element).fontFamily.includes('Google Sans Flex'); fontCache.set(element, usesMappedFont); }
      if (!usesMappedFont) continue;
      if (encode(node.data) !== node.data) nodes.push(node);
    }
    for (const node of mappedNodes) write(node, read(node));
    for (const node of nodes) {
      const span = document.createElement('span'); span.className = 'mapped-text';
      const value = node.data; node.replaceWith(span); span.append(node); write(node, value);
    }
  } finally { observer.observe(document.body, { childList: true, characterData: true, subtree: true }); }
}
function schedule(all = true) { if (all) fullScan = true; if (!pending) { pending = true; requestAnimationFrame(apply); } }
const observer = new MutationObserver(records => {
  if (!enabled || fullScan) return;
  for (const record of records) {
    if (record.type === 'characterData') dirty.add(record.target);
    else for (const node of record.addedNodes) dirty.add(node);
  }
  if (dirty.size) schedule(false);
});
function sync() {
  enabled = settings()?.fontMapping !== false && settings()?.theme !== 'coverflow';
  schedule();
  for (const frame of document.querySelectorAll('iframe')) {
    if (!frame.hasAttribute('srcdoc') && !frame.getAttribute('src')) continue;
    try { frame.contentWindow?.postMessage({ source: 'ubichi-text', enabled }, location.protocol === 'file:' ? '*' : location.origin); } catch {}
  }
}
addEventListener('ubichi:settings-change', sync);
addEventListener('ubichi:language-change', schedule);
addEventListener('message', event => {
  if (event.origin === location.origin && event.source === parent && event.data?.source === 'ubichi-text') { enabled = event.data.enabled !== false; schedule(); }
});
document.addEventListener('copy', event => {
  if (!enabled || !ready || event.target.closest?.(excluded)) return;
  const selection = getSelection();
  if (!selection?.toString() || !event.clipboardData || !selection.rangeCount) return;
  const range = selection.getRangeAt(0), root = range.commonAncestorContainer;
  const nodes = [];
  if (root.nodeType === Node.TEXT_NODE) nodes.push(root);
  else {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node; while ((node = walker.nextNode())) if (range.intersectsNode(node)) nodes.push(node);
  }
  const text = nodes.map(node => {
    const start = node === range.startContainer ? range.startOffset : 0;
    const end = node === range.endContainer ? range.endOffset : node.data.length;
    read(node);
    const value = node.data.slice(start, end);
    return rendered.has(node) && node.data === rendered.get(node) ? value : encode(value);
  }).join('');
  event.clipboardData.setData('text/plain', text); event.preventDefault();
});
async function initialize() {
try {
  const response = await fetch(new URL('json/text-map.json', base));
  if (!response.ok) throw Error('Text mapping unavailable');
  config = await response.json();
  if (config.plain.length !== config.encoded.length || new Set(config.encoded).size !== config.encoded.length) throw Error('Invalid text map');
  [...config.plain].forEach((char, i) => { encoded.set(char, config.encoded[i]); decoded.set(config.encoded[i], char); });
  const face = new FontFace('StudyText', `url("${new URL(config.font, base).href}")`, { weight: '100 1000' });
  await face.load(); document.fonts.add(face);
  const style = document.createElement('style'); style.textContent = '.mapped-text{font-family:StudyText,"Google Sans Flex Rounded",sans-serif!important}'; document.head.append(style);
  ready = true; sync();
} catch { observer.disconnect(); }

}
initialize();
