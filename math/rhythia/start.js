(async () => {
  if (!Engine.isWebGLAvailable(2)) {
    window.ubichiGameUnsupported('Rhythia needs WebGL 2. Enable hardware acceleration.');
    return;
  }

  const total = 98192960;
  const pieces = new Array(8);
  let downloaded = 0;
  let next = 0;
  async function download() {
    while (next < pieces.length) {
      const index = next++;
      const name = `parts/pck-${String(index).padStart(2, '0')}.bin`;
      const response = await fetch(name);
      if (!response.ok) throw new Error(`Game data: HTTP ${response.status}`);
      pieces[index] = new Uint8Array(await response.arrayBuffer());
      downloaded += pieces[index].byteLength;
      window.ubichiGameProgress(`Loading ${Math.round((downloaded / total) * 100)}%`);
    }
  }
  await Promise.all([download(), download()]);
  if (downloaded !== total) throw new Error('Game data is incomplete. Reload to retry.');
  const pack = new Uint8Array(total);
  let offset = 0;
  for (const piece of pieces) {
    pack.set(piece, offset);
    offset += piece.byteLength;
  }
  pieces.length = 0;
  window.ubichiGameProgress('Loading engine');
  const engine = new Engine({
    executable: 'index',
    canvas: document.getElementById('canvas'),
    canvasResizePolicy: 2,
    focusCanvas: true,
    onPrintError: (...values) => console.error(...values),
  });
  await engine.init('index');
  window.ubichiGameProgress('Preparing data');
  await engine.preloadFile(pack, 'rhythia.pck');
  window.ubichiGameProgress('Starting renderer');
  await engine.start({ args: ['--main-pack', 'rhythia.pck', '--video-driver', 'GLES2'] });
  window.ubichiGameReady();
})().catch((error) => {
  console.error(error);
  window.ubichiGameError(error.message || 'Rhythia could not start.');
});
