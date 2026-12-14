export const engineStorageKey = 'ubichi-wine-engine';
const launchKey = 'ubichi-wine-starting';
export function readEngineMode(search, storage) {
  const explicit = new URLSearchParams(search).get('engine');
  if (explicit === 'fast' || explicit === 'compatibility') return explicit;
  try {
    storage ||= globalThis.localStorage;
    if (storage?.getItem(engineStorageKey) === 'compatibility') return 'compatibility';
  } catch {}
  try {
    const pending = JSON.parse(globalThis.sessionStorage?.getItem(launchKey) || 'null');
    if (pending && Date.now() - pending.time >= 0 && Date.now() - pending.time < 1800000) {
      try { storage?.setItem(engineStorageKey, 'compatibility'); } catch {}
      return 'compatibility';
    }
  } catch {}
  return 'fast';
}
export function engineOptions(mode, device = globalThis.navigator) {
  const cpus = Math.max(1, Math.min(device?.deviceMemory <= 4 ? 2 : 4, device?.hardwareConcurrency || 2));
  return mode === 'compatibility'
    ? { fjit: '0', cgen: '0', xcache: '0', unitcache: '0', wgslcache: 'browser', cpus: String(cpus) }
    : { fjit: 'hot', cgen: '33', unguarded: '0', xcache: '1', unitcache: '1', wgslcache: 'browser', cpus: String(cpus) };
}
export function trackLaunch(mode, target = globalThis) {
  let active = false;
  function clear() {
    if (!active) return;
    active = false;
    try { target.sessionStorage?.removeItem(launchKey); } catch {}
    target.removeEventListener?.('pagehide', clear);
  }
  return {
    begin() {
      active = true;
      try { target.sessionStorage?.setItem(launchKey, JSON.stringify({ mode, time: Date.now() })); } catch {}
      target.addEventListener?.('pagehide', clear, { once: true });
    },
    clear,
  };
}
export function isDispatchWarning(text) {
  return /^gex: LIVELOCK\? pid \d+ missed dispatch at 0x[\da-f]+ \d+ times in \d+ misses\b/i.test(text);
}
export function createStartupRecovery({ mode, hasAppWindow, restart, onError,
  now = () => performance.now(), schedule = (fn, ms) => setTimeout(fn, ms),
  cancel = clearTimeout, grace = 15000, interval = 250 }) {
  let timer, active = false, warned = false, warningAt = 0, progressAt = 0, progressKey;
  function stop() {
    active = false;
    if (timer !== undefined) cancel(timer);
    timer = undefined;
  }
  function tick() {
    timer = undefined;
    if (!active) return;
    if (hasAppWindow()) { stop(); return; }
    if (warned && now() - Math.max(warningAt, progressAt) >= grace) {
      stop();
      Promise.resolve().then(() => restart()).catch(onError);
      return;
    }
    timer = schedule(tick, interval);
  }
  return {
    begin() {
      stop();
      if (mode !== 'fast') return;
      active = true; warned = false; progressKey = undefined; progressAt = now();
      timer = schedule(tick, interval);
    },
    progress(key) {
      if (active && key !== progressKey) { progressKey = key; progressAt = now(); }
    },
    warning(text) {
      if (!active || warned || !isDispatchWarning(text)) return;
      warned = true; warningAt = now();
    },
    stop,
  };
}
export async function restartEngine(mode, { closeApps, stop, storage, href, navigate }) {
  if (mode !== 'fast' && mode !== 'compatibility') throw new Error('Unknown Wine engine mode.');
  await closeApps();
  await stop();
  try { (storage || globalThis.localStorage)?.setItem(engineStorageKey, mode); } catch {}
  const next = new URL(href);
  next.searchParams.set('engine', mode);
  next.searchParams.set('autostart', '1');
  navigate(next.href);
}
