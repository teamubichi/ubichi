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
  const clean = [];
  for (const source of root.querySelectorAll('input[role="switch"]')) {
    const host = document.createElement('label');
    host.className = 'm3-switch';
    source.replaceWith(host);
    const instance = flushSync(() => mount(SettingsSwitch, { target: host, props: { source, host } }));
    clean.push(() => {
      source.checked = host.querySelector('input').checked;
      unmount(instance);
      host.replaceWith(source);
    });
  }
  for (const host of root.querySelectorAll('#cursor-options .segmented-control')) {
    const sources = [...host.querySelectorAll('button')];
    host.replaceChildren();
    host.classList.add('m3-cursor-buttons');
    const instance = flushSync(() => mount(CursorButtons, { target: host, props: { sources, host } }));
    clean.push(() => {
      unmount(instance);
      host.classList.remove('m3-cursor-buttons');
      host.replaceChildren(...sources);
    });
  }
  return () => clean.forEach(fn => fn());
}
