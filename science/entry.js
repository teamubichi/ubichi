import { flushSync, mount } from 'svelte';
import Toolbar from './components/Toolbar.svelte';
export function setupToolbar(target) {
  return flushSync(() => mount(Toolbar, { target }));
}
