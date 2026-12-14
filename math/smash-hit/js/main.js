import { Engine } from './engine.js';

const canvas = document.getElementById('canvas');

function resize() {
  const width = innerWidth;
  const height = innerHeight;
  const aspect = Math.min(2.4, Math.max(4 / 3, width / height));
  const canvasWidth = Math.min(width, Math.round(height * aspect));
  const canvasHeight = Math.min(height, Math.round(width / aspect));
  Object.assign(canvas.style, {
    position: 'fixed',
    width: `${canvasWidth}px`,
    height: `${canvasHeight}px`,
    left: `${Math.floor((width - canvasWidth) / 2)}px`,
    top: `${Math.floor((height - canvasHeight) / 2)}px`,
  });
}

async function start() {
  if (!window.WebGL2RenderingContext)
    throw new Error('This game needs a browser with WebGL 2.');
  resize();
  window.addEventListener('resize', resize);
  const engine = new Engine(canvas);
  window.smashhit = engine;
  const response = await fetch('smashhit.apk');
  if (!response.ok) throw new Error('The game files could not load. Retry.');
  const bytes = await response.arrayBuffer();
  await engine.boot(bytes, (message) => window.ubichiGameProgress(message));
  engine.start();
  canvas.focus();
  requestAnimationFrame(() => window.ubichiGameReady());

  function unlockAudio() {
    engine.audio.unlock();
    if (engine.audio.ctx.state === 'running') {
      for (const event of ['pointerdown', 'keydown', 'touchend'])
        window.removeEventListener(event, unlockAudio, true);
    }
  }
  for (const event of ['pointerdown', 'keydown', 'touchend'])
    window.addEventListener(event, unlockAudio, true);
}

start().catch((error) => window.ubichiGameError(error.message));
