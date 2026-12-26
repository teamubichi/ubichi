import(new URL('text-map.js', document.currentScript.src).href).catch(() => {});
(() => {
  const openDatabase = IDBFactory.prototype.open;
  IDBFactory.prototype.open = function (name, version) {
    if (name === 'UnityCache' && version < 4) name += version;
    return version === undefined ? openDatabase.call(this, name) : openDatabase.call(this, name, version);
  };
  const port = document.documentElement.dataset.port;
  if (port) return setupPort(port);
  const create = window.createUnityInstance;
  let unityFactory = create;
  Object.defineProperty(window, 'createUnityInstance', {
    configurable: true,
    get() { return unityFactory; },
    set(factory) {
      if (typeof factory !== 'function') { unityFactory = factory; return; }
      unityFactory = async (canvas, config, ...args) => {
        config.devicePixelRatio = Math.min(config.devicePixelRatio || 1, 1);
        config.matchWebGLToCanvasSize = true;
        const instance = await factory(canvas, config, ...args);
        window.unityInstance = instance;
        return instance;
      };
    },
  });
  if (create) window.createUnityInstance = create;
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, attributes, ...args) {
    if (['webgl', 'webgl2', 'experimental-webgl'].includes(type) && !attributes?.powerPreference) {
      const context = getContext.call(this, type, { ...attributes, powerPreference: 'high-performance' }, ...args);
      if (context) return context;
    }
    return getContext.apply(this, arguments);
  };
  const source = document.currentScript.src;
  import(new URL('save.js', source).href).then(({ installLessonSaving }) => installLessonSaving());
  const embedded = window.parent !== window && window.name === 'ubichi-player';
  let loader;
  let ready = false;
  let finishing = false;
  let message = 'Loading';
  let failure;
  let unsupported = false;
  let poll;
  function send(type, text) {
    if (embedded)
      parent.postMessage({ source: 'ubichi-game', type, text }, location.origin);
  }
  window.ubichiGameReady = () => {
    if (ready || finishing || failure) return;
    finishing = true;
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (ready || failure) return;
        ready = true;
        clearInterval(poll);
        loader?.hide();
        send('ready');
      }),
    );
  };
  window.ubichiGameProgress = (text) => {
    if (ready || failure || typeof text !== 'string' || !text.trim()) return;
    message = text.trim();
    if (
      /^(Failed|Could not|Startup stopped|Initialization stopped|This build needs|This browser lacks|Real threads need)/i.test(
        message,
      )
    ) {
      window.ubichiGameError(message);
      return;
    }
    loader?.status(message);
    send('progress', message);
  };
  window.ubichiGameError = (text) => {
    if (ready || failure) return;
    failure = String(text || 'The game could not load. Retry.');
    clearInterval(poll);
    loader?.error(failure);
    send('error', failure);
  };
  window.ubichiGameUnsupported = (text) => {
    if (ready || failure) return;
    unsupported = true;
    failure = String(text);
    clearInterval(poll);
    loader?.error(failure, { retry: false, skip: false });
    send('unsupported', failure);
  };
  send('loading');
  window.addEventListener(
    'error',
    (event) => {
      if (event.message) window.ubichiGameError(event.message);
      else if (event.target?.tagName === 'SCRIPT' && !event.target.hasAttribute('data-analytics'))
        window.ubichiGameError('A game file could not load. Retry.');
    },
    true,
  );
  window.addEventListener('unhandledrejection', (event) => {
    window.ubichiGameError(event.reason?.message || event.reason);
  });
  document.addEventListener('DOMContentLoaded', async () => {
    const lessonId = document.body.dataset.game || location.pathname.split('/').at(-2);
    if (lessonId.startsWith('retro-bowl')) {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (...args) {
        const context = getContext.apply(this, args);
        if (this.id !== 'canvas' || !context || context.ubichiWatched) return context;
        context.ubichiWatched = true;
        let draws = 0;
        let queued = false;
        for (const method of ['drawArrays', 'drawElements', 'drawImage']) {
          if (typeof context[method] !== 'function') continue;
          const draw = context[method];
          context[method] = function (...values) {
            const result = draw.apply(this, values);
            if (!ready) {
              draws++;
              if (method !== 'drawImage' || draws >= 6) window.ubichiGameReady();
              if (!queued) {
                queued = true;
                requestAnimationFrame(() => {
                  draws = 0;
                  queued = false;
                });
              }
            } else context[method] = draw;
            return result;
          };
        }
        return context;
      };
    }
    if (!embedded) {
      if (!document.querySelector("link[data-lesson-loading]")) {
        const style = document.createElement('link');
        style.rel = 'stylesheet';
        style.href = new URL("../css/progress.css", source).href;
        document.head.append(style);
      }
      let motion = true;
      try {
        motion =
          JSON.parse(localStorage.getItem('ubichi:settings') || '{}').motion !== false;
      } catch {}
      document.body.classList.toggle('reduce-motion', !motion);
      try {
        const [{ createLoader }, response] = await Promise.all([
          import(new URL('loading.js', source).href),
          fetch(new URL('../json/math.json', source)),
        ]);
        const lessons = await response.json();
        const lesson = lessons.find((entry) => entry.id === lessonId || entry.url.split('/')[1] === lessonId);
        if (lesson && !ready) {
          const element = document.createElement('div');
          element.className = 'standalone-loader';
          document.body.append(element);
          loader = createLoader(
            element,
            {
              name: lesson.name,
              cover: lesson.cover ? new URL('../' + lesson.cover, source).href : '',
            },
            { skip: () => loader.hide(), retry: () => location.reload() },
          );
          if (failure) loader.error(failure, { retry: !unsupported, skip: !unsupported });
          else loader.status(message);
        }
      } catch (error) {
        console.error('Game loader could not start', error);
      }
    }
    const status = document.querySelector('#status, #msg, #recovery-loading-status');
    if (status) {
      const observer = new MutationObserver(() => {
        if (ready || failure) observer.disconnect();
        else window.ubichiGameProgress(status.textContent);
      });
      observer.observe(status, { childList: true, characterData: true, subtree: true });
      window.ubichiGameProgress(status.textContent);
    }
    if (lessonId === 'octodad') {
      poll = setInterval(() => {
        if (window.Module?.uewPresents > 0) window.ubichiGameReady();
      }, 100);
    }
    if (ready || failure) clearInterval(poll);
  });
  function resumeAudio() {
    window.rexcomp?.audioContext?.resume().catch(() => {});
  }
  document.addEventListener('pointerdown', resumeAudio);
  document.addEventListener('keydown', resumeAudio);
})();

function setupPort(id) {
  const overlays = { megabonk: 'overlay', 'shrek-kart': 'loading', 'beach-buggy-racing': 'loading', 'minion-rush': 'loading', bitlife: 'startup', chuchel: 'boot', 'henry-stickmin-collection': 'loading', 'wheres-my-water': 'loading', 'your-only-move-is-hustle': 'loading' };
  let ready = false, failed = false, timer, lastProgress = '';
  function send(type, text) {
    if (parent !== window) parent.postMessage({ source: 'ubichi-game', type, text }, location.origin);
  }
  function check() {
    if (ready || failed) return;
    const overlay = document.getElementById(overlays[id]);
    let loaded = overlay?.hidden;
    if (id === 'beach-buggy-racing') loaded = overlay?.dataset.ready === 'true';
    if (id === 'talking-john-dog') {
      const runtime = window.Module;
      const bar = document.querySelector('progress');
      bar.value = (runtime?.portExecutableVerifiedBytes || 0) + (runtime?.portPayloadStats?.verifiedBytes || 0);
      loaded = runtime?.portPersistenceReady && runtime._arecomp_frame_count?.() >= 5;
      if (loaded) runtime.canvas.focus({preventScroll: true});
    }
    if (id === 'my-talking-tom' && window.runtimeReady) {
      try { loaded = (window.Module?._arecomp_frame_count?.() || 0) > 2; } catch {}
    }
    if (!loaded) {
      const payload = window.Module?.payloadLoading;
      const bar = document.querySelector('progress');
      let text = document.getElementById('status')?.textContent || overlay?.getAttribute('aria-label') || '';
      if (payload?.totalBytes) text = Math.floor(payload.verifiedBytes / payload.totalBytes * 100) + '%';
      else if (bar?.max > 0 && bar.value > 0) text = Math.floor(bar.value / bar.max * 100) + '%';
      if (id === 'talking-john-dog' && !/^\d+%$/.test(text)) text = 'Loading…';
      if (text !== lastProgress) { lastProgress = text; send('progress', text); }
      return;
    }
    ready = true; clearInterval(timer); send('ready');
  }
  window.ubichiPortError = error => {
    if (failed) return;
    failed = true; clearInterval(timer);
    if (error === 'WebGL 2 unavailable') return send('error', error);
    send('error', id === 'talking-john-dog' ? 'Talking John Dog could not start. Try again.' : error?.message || String(error));
  };
  addEventListener('error', event => { if (event.message) window.ubichiPortError(event.message); });
  addEventListener('unhandledrejection', event => window.ubichiPortError(event.reason));
  addEventListener('DOMContentLoaded', () => { timer = setInterval(check, 250); check(); }, { once: true });
  addEventListener('pagehide', () => clearInterval(timer), { once: true });
  send('loading');
}
