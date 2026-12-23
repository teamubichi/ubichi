const recoveryParameter = '__ubichi_boot';
let preparing;
function bounded(task, milliseconds = 10000) {
  let timer;
  return Promise.race([
    task,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Browser setup took too long. Try again.')), milliseconds);
    }),
  ]).finally(() => clearTimeout(timer));
}
function waitFor(check, target, eventName, milliseconds = 10000) {
  if (check()) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const done = () => {
      if (!check()) return;
      clearTimeout(timer);
      target.removeEventListener(eventName, done);
      resolve();
    };
    const timer = setTimeout(() => {
      target.removeEventListener(eventName, done);
      reject(new Error('Game setup took too long. Try again.'));
    }, milliseconds);
    target.addEventListener(eventName, done);
    done();
  });
}
function clearRecoveryURL() {
  const url = new URL(location.href);
  if (!url.searchParams.has(recoveryParameter)) return;
  url.searchParams.delete(recoveryParameter);
  history.replaceState(history.state, '', url);
}
function restart() {
  const url = new URL(location.href);
  if (url.searchParams.has(recoveryParameter)) return false;
  if (window.parent === window && history.state?.page) {
    try {
      sessionStorage.setItem('ubichi:game-resume', JSON.stringify({ state: history.state, time: Date.now() }));
    } catch {}
  }
  url.searchParams.set(recoveryParameter, '1');
  location.replace(url);
  return true;
}
async function initialize(reload, isolate) {
  if (!('serviceWorker' in navigator) || !window.isSecureContext)
    throw new Error('Open the site over HTTPS or localhost to play.');
  const workerURL = new URL('../worker.js', import.meta.url);
  const workerOptions = { scope: new URL('./', workerURL).pathname, updateViaCache: 'none' };
  if (reload && window.parent === window && !navigator.serviceWorker.controller) {
    const saved = await bounded(navigator.serviceWorker.getRegistration(workerURL), 2000).catch(() => {});
    if (saved?.active?.scriptURL === workerURL.href && restart()) return true;
  }
  let registration;
  try {
    registration = await bounded(navigator.serviceWorker.register(workerURL, workerOptions));
  } catch (error) {
    let response;
    try { response = await fetch(workerURL, { cache: 'no-store', signal: AbortSignal.timeout?.(5000) }); }
    catch { throw new Error('The local server stopped. Start it again, then retry.'); }
    if (!response.ok || !/(?:javascript|ecmascript)/i.test(response.headers.get('content-type') || ''))
      throw new Error('Game setup could not finish. Try again.');
    registration = await bounded(navigator.serviceWorker.register(workerURL, workerOptions));
  }
  if (registration.active && navigator.onLine) {
    try { await bounded(registration.update(), 4000); } catch {}
  }
  const next = registration.installing || registration.waiting;
  if (next) {
    if (next.state === 'installed') next.postMessage({ type: 'ubichi:activate' });
    await waitFor(() => next.state === 'activated' || next.state === 'redundant', next, 'statechange');
    if (next.state === 'redundant' && !registration.active)
      throw new Error('Game setup could not finish. Try again.');
  }
  if (!navigator.serviceWorker.controller) registration.active?.postMessage({ type: 'ubichi:activate' });
  await waitFor(() => Boolean(navigator.serviceWorker.controller), navigator.serviceWorker, 'controllerchange');
  try { sessionStorage.removeItem('ubichi:worker-reload'); } catch {}
  if (!isolate || globalThis.crossOriginIsolated) {
    clearRecoveryURL();
    return false;
  }
  if (!reload)
    throw new Error('This game could not start in this browser. Try opening the site in a new tab.');
  if (window.parent !== window) {
    if (!window.parent.crossOriginIsolated) {
      window.parent.postMessage({ source: 'ubichi-game', type: 'prepare', state: history.state }, location.origin);
      return true;
    }
  }
  const url = new URL(location.href);
  if (url.searchParams.has(recoveryParameter)) {
    clearRecoveryURL();
    throw new Error('This game could not start in this browser. Try opening the site in a new tab.');
  }
  return restart();
}
export function prepareLessons({ reload = true, isolate = true } = {}) {
  if (!reload && (!isolate || globalThis.crossOriginIsolated) && navigator.serviceWorker?.controller)
    return Promise.resolve(false);
  preparing ||= initialize(reload, isolate).catch(error => {
    preparing = undefined;
    console.error('Game setup:', error);
    throw error;
  });
  return preparing;
}

export { prepareLessons as "prepare\u0047ames" };

export async function preparePackedScope(url) {
  if (!navigator.serviceWorker?.getRegistration) return;
  let registration = await navigator.serviceWorker.getRegistration(url);
  if (!registration?.active || !new URL(registration.active.scriptURL).pathname.endsWith('/coi-sw.js') || !/\/math\/[^/]+\/$/.test(new URL(registration.scope).pathname)) return;
  registration = await navigator.serviceWorker.register(registration.active.scriptURL, { scope: registration.scope });
  const next = registration.installing || registration.waiting;
  if (!next) return;
  if (next.state === 'installed') next.postMessage({ type: 'ubichi:activate' });
  await waitFor(() => next.state === 'activated' || next.state === 'redundant', next, 'statechange');
  if (next.state === 'redundant') throw Error('The file reader could not start. Try again.');
}
