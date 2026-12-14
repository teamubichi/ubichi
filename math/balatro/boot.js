window.FullScreenHook = () => {
  const canvas = document.getElementById('canvas');
  canvas.width = innerWidth;
  canvas.height = innerHeight;
};
window.goFullScreen = () => document.getElementById('canvas').requestFullscreen?.();
window.callad = () => window.parent.postMessage({ type: 'adcall' }, location.origin);
window.FullScreenHook();
var Module = {
  arguments: ["./game.love"],
  INITIAL_MEMORY: 256000000,
  canvas: document.getElementById("canvas"),
  printErr: console.error.bind(console),
  setStatus(text) {
    if (text) window.ubichiGameProgress(text);
    else if (this.remainingDependencies === 0) window.ubichiGameReady();
  },
  totalDependencies: 0,
  remainingDependencies: 0,
  monitorRunDependencies(left) {
    this.remainingDependencies = left;
    this.totalDependencies = Math.max(this.totalDependencies, left);
    window.ubichiGameProgress("Preparing game");
  },
  onAbort(message) {
    window.ubichiGameError(String(message));
  },
};
(async () => {
  for (const source of ["game.js", "love.js"]) {
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = source;
      script.onload = resolve;
      script.onerror = () => reject(new Error("A game file could not load."));
      document.head.append(script);
    });
  }
  await Love(Module);
})().catch((error) => window.ubichiGameError(error.message));
