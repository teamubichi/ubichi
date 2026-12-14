export const wineDemoSource = 'https://github.com/HeyPuter/wine-demo/blob/1d12cc8daa899c2c81194de3dcce9df98ec8e6e9/site/windemo.mjs';
export function wineDemoEnvironment(list, overrides = {}, persistent = true) {
  const env = Object.fromEntries((list || []).map(line => {
    const at = line.indexOf('='); return [line.slice(0, at), line.slice(at + 1)];
  }));
  Object.assign(env, overrides);
  env.GEX_WINE_PREFIX ??= '/wine';
  env.GEX_WIN_STRICT ??= '1';
  if (persistent) delete env.WINEGEX_NO_REGSAVE;
  else env.WINEGEX_NO_REGSAVE = '1';
  return env;
}
export function keepWineDemoPrefix({ system, fs, prefix = '/pfx', target = globalThis, page = document,
  now = () => performance.now() }) {
  let pending;
  const marks = () => Promise.all(['system.reg', 'user.reg', 'userdef.reg'].map(name =>
    fs.stat(`${prefix}/${name}`).then(st => `${st.ino} ${st.size} ${+st.mtime}`, () => null)));
  async function saved(before) {
    const start = now(); let changed = 0, previous = before;
    while (now() - start < 1500) {
      const next = await marks();
      if (next.some((value, i) => value !== previous[i])) { previous = next; changed = now(); }
      else if (changed && now() - changed > 40) return;
    }
  }
  function flush() {
    if (pending) return pending;
    if (system.state.phase !== 'running') return Promise.resolve();
    pending = (async () => {
      if (typeof system.signal === 'function') {
        const before = await marks();
        if (await system.signal('wineserver', 'SIGUSR1').then(() => true, () => false)) await saved(before);
      }
      await system.sync();
    })().catch(error => console.warn('Program files could not save:', error)).finally(() => { pending = null; });
    return pending;
  }
  const hidden = () => { if (page.visibilityState === 'hidden') flush(); };
  page.addEventListener('visibilitychange', hidden); target.addEventListener('pagehide', flush);
  return { flush, dispose() { page.removeEventListener('visibilitychange', hidden); target.removeEventListener('pagehide', flush); } };
}
