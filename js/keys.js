const modifiers = new Set(['Control', 'Alt', 'Shift', 'Meta', 'AltGraph', 'Dead', 'Unidentified']);
export function shortcutFromEvent(event) {
  if (!event.key || modifiers.has(event.key) || event.isComposing) return null;
  return { key: event.key, code: event.code || '', ctrl: event.ctrlKey === true, alt: event.altKey === true, shift: event.shiftKey === true, meta: event.metaKey === true };
}
export function shortcutLabel(shortcut) {
  if (!shortcut) return '—';
  const key = { ' ': 'Space', Escape: 'Esc', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' }[shortcut.key] || (shortcut.key.length === 1 ? shortcut.key.toUpperCase() : shortcut.key);
  return [shortcut.ctrl && 'Ctrl', shortcut.alt && 'Alt', shortcut.shift && 'Shift', shortcut.meta && '⌘', key].filter(Boolean).join(' + ');
}
export function matchesShortcut(event, shortcut) {
  if (!shortcut || event.repeat || event.isComposing) return false;
  const keyMatches = shortcut.code && event.code ? shortcut.code === event.code : shortcut.key.toLowerCase() === event.key?.toLowerCase();
  return keyMatches && Boolean(event.ctrlKey) === shortcut.ctrl && Boolean(event.altKey) === shortcut.alt && Boolean(event.shiftKey) === shortcut.shift && Boolean(event.metaKey) === shortcut.meta;
}
