const lessonDownloads = new AbortController();
let releaseDownloads = () => {};
let releaseStartup = () => {};
window.addEventListener('pagehide', () => {
  lessonDownloads.abort();
  releaseDownloads();
}, { once: true });
(async () => {
  const canvas = document.getElementById("canvas");
  const config = JSON.parse(document.getElementById("game-config").textContent);
  const splitFiles = config.splitFiles || {};
  delete config.splitFiles;
  const mergedFiles = new Map();
  const totalParts = Object.values(splitFiles).reduce(
    (sum, count) => sum + count,
    0,
  );
  let loadedParts = 0;
  const { downloadParts } = await import('./download.js');
  for (const [path, count] of Object.entries(splitFiles)) {
    const blob = await downloadParts(path, count, {
      signal: lessonDownloads.signal,
      progress: () => window.ubichiGameProgress(`Downloading ${Math.round((++loadedParts / totalParts) * 100)}%`),
    });
    mergedFiles.set(
      new URL(path, location.href).href,
      URL.createObjectURL(blob),
    );
    releaseDownloads = () => {
      for (const url of mergedFiles.values()) URL.revokeObjectURL(url);
      mergedFiles.clear();
    };
  }
  if (mergedFiles.size) {
    const resolveFile = (path) =>
      mergedFiles.get(new URL(path, location.href).href) || path;
    const startup = [];
    for (const name of ["dataUrl", "codeUrl", "frameworkUrl"]) {
      if (!config[name]) continue;
      const key = new URL(config[name], location.href).href;
      if (mergedFiles.has(key)) startup.push(key);
      config[name] = resolveFile(config[name]);
    }
    releaseStartup = () => {
      for (const key of startup) {
        URL.revokeObjectURL(mergedFiles.get(key));
        mergedFiles.delete(key);
      }
      if (!mergedFiles.size) releaseDownloads();
    };
    const originalFetch = window.fetch.bind(window);
    const redirectedFetch = (input, options) => {
      const replacement = resolveFile(
        typeof input === "string" || input instanceof URL ? input : input.url,
      );
      return originalFetch(
        input instanceof Request
          ? new Request(replacement, input)
          : replacement,
        options,
      );
    };
    const originalOpen = XMLHttpRequest.prototype.open;
    const redirectedOpen = function (method, url, ...args) {
      return originalOpen.call(this, method, resolveFile(url), ...args);
    };
    window.fetch = redirectedFetch;
    XMLHttpRequest.prototype.open = redirectedOpen;
    const release = releaseDownloads;
    releaseDownloads = () => {
      if (window.fetch === redirectedFetch) window.fetch = originalFetch;
      if (XMLHttpRequest.prototype.open === redirectedOpen) XMLHttpRequest.prototype.open = originalOpen;
      release();
    };
  }
  const loader = document.createElement("script");
  loader.src = config.loaderUrl;
  delete config.loaderUrl;
  config.streamingAssetsUrl ||= "StreamingAssets";
  config.companyName ||= "Ubichi";
  config.productVersion ||= "1.0";
  config.matchWebGLToCanvasSize = true;
  config.devicePixelRatio ??= 1;
  config.showBanner = (message, type) => {
    if (type === "error") window.ubichiGameError(message);
    else console.warn(message);
  };
  await new Promise((resolve, reject) => {
    loader.onload = resolve;
    loader.onerror = () => reject(new Error("The game engine could not load."));
    document.head.append(loader);
  });
  window.unityInstance = await createUnityInstance(canvas, config, (progress) =>
    window.ubichiGameProgress(`Loading ${Math.round(progress * 100)}%`),
  );
  releaseStartup();
  window.ubichiGameReady();
  canvas.focus();
})().catch((error) => {
  lessonDownloads.abort();
  releaseDownloads();
  if (error.name !== 'AbortError') window.ubichiGameError(error.message || String(error));
});
