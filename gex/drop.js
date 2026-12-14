export function setupFileDrop(target, { getSession, fallback, status, highlight }) {
  let busy = false, depth = 0, lastProgress = 0;
  const hasFiles = event => Array.from(event.dataTransfer?.types || []).includes('Files');
  const clear = () => { depth = 0; highlight(false); };
  function accept(data, point = {}) {
    const session = getSession();
    clear();
    if (!session?.drop) { status('The game is still starting.'); return Promise.resolve(); }
    if (busy) return Promise.resolve();
    busy = true;
    lastProgress = 0;
    status('Adding files');
    let copy;
    try {
      copy = session.drop(data, {
        x: point.x ?? target.innerWidth / 2,
        y: point.y ?? target.innerHeight / 2,
        fallback: fallback(),
        onProgress(progress) {
          const now = performance.now();
          if (now - lastProgress < 120 || !progress.total) return;
          lastProgress = now;
          status(`Adding files ${Math.min(100, Math.floor(progress.done / progress.total * 100))}%`);
        },
      });
    } catch (error) { copy = Promise.reject(error); }
    return Promise.resolve(copy).then(result => {
      status(result.accepted ? 'File added' : 'Saved to game folder');
      Promise.resolve(session.sync?.()).catch(error => console.warn('Saving added files:', error));
      return result;
    }, error => {
      console.error('Game file drop:', error);
      status('Could not add these files. Try again.');
    }).finally(() => { busy = false; });
  }
  const enter = event => {
    if (!hasFiles(event)) return;
    event.preventDefault(); depth++; highlight(true);
  };
  const over = event => {
    if (!hasFiles(event)) return;
    event.preventDefault(); event.dataTransfer.dropEffect = 'copy';
  };
  const leave = event => {
    if (!depth) return;
    depth = Math.max(0, depth - 1);
    if (!depth) highlight(false);
  };
  const drop = event => {
    if (!hasFiles(event)) return;
    event.preventDefault(); event.stopPropagation();
    accept(event.dataTransfer, { x: event.clientX, y: event.clientY });
  };
  const handlers = { dragenter: enter, dragover: over, dragleave: leave, dragend: clear, drop };
  const options = { capture: true };
  for (const [name, listener] of Object.entries(handlers)) target.addEventListener(name, listener, options);
  return {
    accept,
    dispose() {
      clear();
      for (const [name, listener] of Object.entries(handlers)) target.removeEventListener(name, listener, options);
    },
  };
}
