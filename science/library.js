import { mount, unmount, flushSync } from 'svelte';
import CollectionCheckbox from './components/CollectionCheckbox.svelte';
import SettingsSwitch from './components/SettingsSwitch.svelte';
import CursorButtons from './components/CursorButtons.svelte';
export function upgradeCheckbox(source) {
  const host = document.createElement('label');
  host.className = 'm3-checkbox';
  source.replaceWith(host);
  const component = flushSync(() => mount(CollectionCheckbox, { target: host, props: { source } }));
  return () => unmount(component);
}
export function upgradeSettings(root) {
  for (const source of root.querySelectorAll('input[role="switch"]')) {
    const host = document.createElement('label');
    host.className = 'm3-switch';
    source.replaceWith(host);
    flushSync(() => mount(SettingsSwitch, { target: host, props: { source, host } }));
  }
  for (const host of root.querySelectorAll('#cursor-options .segmented-control')) {
    const sources = [...host.querySelectorAll('button')];
    host.replaceChildren();
    host.classList.add('m3-cursor-buttons');
    flushSync(() => mount(CursorButtons, { target: host, props: { sources, host } }));
  }
}
