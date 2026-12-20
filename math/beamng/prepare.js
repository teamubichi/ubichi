export async function prepareGame(url, gameId) {
  const base = new URL('./',url);
  if (base.origin !== location.origin) throw Error('Open Ubichi from the local server to play BeamNG.');
  if (!crossOriginIsolated) {
    sessionStorage.setItem('ubichi:launch-game',gameId);
    const {prepareLessons} = await import(new URL('../../js/boot.js',base).href);
    if (await prepareLessons()) return true;
    sessionStorage.removeItem('ubichi:launch-game');
  }
  if (!navigator.serviceWorker) throw Error('BeamNG needs a localhost or HTTPS server with service worker support.');
  const registration = await navigator.serviceWorker.register(new URL('parts-worker.js',base),{
    type:'module',scope:base.href,updateViaCache:'none'
  });
  const next = registration.installing || registration.waiting || registration.active;
  if (!next) throw Error('The BeamNG file reader did not start.');
  if (next.state !== 'activated') await new Promise((resolve,reject)=>{
    const changed = () => {
      if (next.state === 'activated') resolve();
      if (next.state === 'redundant') reject(Error('The BeamNG file reader could not activate.'));
    };
    next.addEventListener('statechange',changed);
    changed();
  });
  return false;
}
