import { wineDemoEnvironment, keepWineDemoPrefix } from './wine.js';
import { validateProgramFiles } from './files.js';
import { needsMemory64 } from './runtime.js';
import { t as runtimeInternal } from './w64/assets/internal-r2-e93e5e9c9c.js';
import { installedShortcuts, shortcutApplication } from './installer.js';
import { lessonArchive } from '../js/archive.js';
import { library } from '../js/library.js';
import { prepareLessons } from '../js/boot.js';
import { createLoader } from '../js/loading.js';
import { setupFileDrop } from './drop.js';
import { trackLessonWorkers } from './workers.js';
import { lessonCompatibility, applyLessonCompatibility, expandedMemoryUnavailable } from './compatibility.js';
import { desktopLaunch, desktopSize, desktopFonts, prepareDesktop } from './desktop.js';
import { javaFailure, needsJavaCompatibility } from './java.js';
import { startupStatus } from './status.js';
import { watchAppWindow, appWindow } from './window.js';
import { preloadRuntimePieces, prepareRuntime } from './preload.js';
import { observeDesktopViewport } from './viewport.js';
import { createSharedLauncher, sharedAppPath, closePreviousApp } from './session.js';
import { readEngineMode, engineOptions, trackLaunch, createStartupRecovery, restartEngine } from './engine.js';
const engineMode = readEngineMode(location.search);
const launchTracker = trackLaunch(engineMode);
const sharedStore = new URLSearchParams(location.search).get('desktop') === 'shared';
const desktopSession = ['shared', 'isolated'].includes(new URLSearchParams(location.search).get('desktop'));
let guestSystem, sharedLaunch, desktopReady = false;
const welcome = document.getElementById('welcome');
const embedded = parent !== window;
const debugParam = new URLSearchParams(location.search).get('debug');
const debugWine = debugParam !== null;
const debugChannels = /^[+-][\w+,-]+$/.test(debugParam || '') ? debugParam : '';
let lesson, session, archiveURL, fontsURL, starting = false;
let lessonDirectory = '/g';
let workers;
let lastProgress = '';
let disposed = false;
let wineMemory64 = false;
let memory64RuntimeAvailable = false;
let stopWindowWatch;
let viewport, prefixSave;
const dropStatus = document.createElement('div');
dropStatus.className = 'drop-status'; dropStatus.role = 'status'; dropStatus.hidden = true;
document.body.append(dropStatus);
function showInstalledApps(paths) {
  const dialog = document.createElement('dialog'); dialog.className = "lesson-import-dialog";
  const title = document.createElement('h2'); title.textContent = 'Installed programs'; dialog.append(title);
  for (const path of paths) {
    const button = document.createElement('button'); button.className = 'button';
    button.textContent = path.split('/').at(-1).replace(/\.lnk$/i, '');
    button.onclick = () => { dialog.close(); sharedLaunch.openInstalled(path).catch(failed); }; dialog.append(button);
  }
  const close = document.createElement('button'); close.className = 'button'; close.textContent = 'Close'; close.onclick = () => dialog.close(); dialog.append(close);
  dialog.onclose = () => dialog.remove(); document.body.append(dialog); dialog.showModal();
}
const installedButton = document.createElement('button');
installedButton.type = 'button'; installedButton.className = 'installed-programs button'; installedButton.textContent = 'Installed programs'; installedButton.hidden = true;
installedButton.onclick = async () => {
  try {
    const paths = [];
    for (const path of await installedShortcuts(session.fs)) {
      if (shortcutApplication(await session.fs.readFile(path), path)) paths.push(path);
    }
    if (paths.length) showInstalledApps(paths);
    else { dropStatus.textContent = 'No installed programs yet.'; dropStatus.hidden = false; }
  } catch (error) { dropStatus.textContent = error.message; dropStatus.hidden = false; }
};
document.body.append(installedButton);
const guestWindows = () => globalThis.__gexCompositor?.windows?.() || [];
const recovery = createStartupRecovery({
  mode: engineMode, hasAppWindow: () => !!appWindow(guestWindows()),
  async restart() {
    if (disposed || appWindow(guestWindows())) return;
    report('Restarting app');
    await restartEngine('compatibility', {
      closeApps: () => closePreviousApp(guestWindows),
      stop: () => window.ubichiDisposeGame(),
      href: location.href, navigate: href => location.replace(href),
    });
  },
  onError: failed,
});
let dropTimer;
const drops = setupFileDrop(window, {
  getSession: () => session,
  fallback: () => lessonDirectory,
  highlight(active) { document.getElementById('display').classList.toggle('file-over', active); },
  status(text) {
    clearTimeout(dropTimer);
    dropStatus.textContent = text; dropStatus.hidden = false;
    dropTimer = setTimeout(() => { dropStatus.hidden = true; }, 3500);
  },
});
addEventListener('message', event => {
  if (event.origin !== location.origin || event.source !== parent || event.data?.source !== 'ubichi-player') return;
  if (event.data.type === 'files' && Array.isArray(event.data.files)) drops.accept(event.data.files, event.data.point);
});
const loader = embedded ? null : createLoader(welcome, { name: 'Your program' }, { retry: () => location.reload() });
const run = document.createElement('button');
run.type = 'button'; run.className = 'button'; run.textContent = 'Run'; run.hidden = true;
if (embedded) welcome.hidden = true;
else welcome.append(run);
const notify = (type, text) => {
  if (embedded) parent.postMessage({ source: 'ubichi-game', type, text }, location.origin);
};
function report(text) {
  if (disposed || text === lastProgress) return;
  lastProgress = text;
  loader?.status(text); notify('progress', text);
}
function failed(error) {
  if (disposed) return;
  launchTracker.clear();
  recovery.stop();
  stopWindowWatch?.();
  const detail = error.message || 'The game could not start.';
  const text = /https?:|\.wasm.*(?:404|not found)/i.test(detail) ? 'Some game files could not load. Try again.' : detail;
  loader?.error(text, { skip: false });
  welcome.hidden = embedded;
  run.hidden = true;
  notify('error', text); console.error('Local game:', error);
}
async function prepare() {
  report('Checking Wine installation');
  const response = await fetch(new URL('install.json', import.meta.url), { cache: 'no-cache' });
  if (!response.ok) throw new Error('Wine files are missing.');
  const installation = await response.json();
  if (!installation.installed) throw new Error('Wine files are missing.');
  wineMemory64 = installation.features?.wineMemory64 === true;
  memory64RuntimeAvailable = installation.features?.memory64Runtime?.installed === true;
  report('Preparing browser');
  if (await prepareLessons()) return false;
  if (!navigator.gpu) throw new Error('This game needs WebGPU. Enable hardware acceleration in your browser.');
  const id = new URLSearchParams(location.search).get('game');
  report('Reading app information');
  lesson = id ? await library('readonly', table => table.get(id)) : null;
  if (!lesson) throw new Error('Program files not found. Add the program again.');
  lesson = { ...lesson, wineDesktop: false };
  if (lesson.requiresMemory64 && !wineMemory64) throw new Error(expandedMemoryUnavailable);
  document.title = `${lesson.name} · ubichi`;
  if (loader) welcome.querySelector('.loading-name').textContent = lesson.name;
  run.disabled = false;
  return true;
}
async function launch() {
  if (!lesson || session || starting || disposed) return;
  const launchStarted = performance.now();
  starting = true; run.disabled = true; run.hidden = true;
  launchTracker.begin();
  if (!embedded) {
    const url = new URL(location.href);
    url.searchParams.set('autostart', '1');
    history.replaceState(history.state, '', url);
  }
  try {
    const handle = lesson.folder || lesson.handle;
    if (await handle.queryPermission({ mode: 'read' }) !== 'granted') {
      if (await handle.requestPermission({ mode: 'read' }) !== 'granted') throw new Error('Allow access to the game folder from Your programs.');
    }
    report('Checking program files');
    await validateProgramFiles(lesson);
    report('Reading program files');
    const root = new URL('./w64/', import.meta.url);
    const display = document.getElementById('display');
    const size = desktopSize(display.clientWidth, display.clientHeight, 'balanced');
    const initialDesktop = desktopLaunch(lesson, { args: [] }, size);
    const config = fetch(new URL('./w64/project/build/web/nt.json', import.meta.url)).then(response => {
      if (!response.ok) throw new Error('Wine configuration is missing.');
      return response.json();
    });
    const appRoot = desktopSession ? sharedAppPath(lesson.id) + '/g' : '/g';
    const archiveTask = lessonArchive(lesson, { extraFiles: initialDesktop.extraFiles, prefix: appRoot.slice(1) });
    const compatibilityTask = config.then(launch => lessonCompatibility(lesson, { d3d: launch.d3d, memory64: wineMemory64 }));
    const preloading = new AbortController();
    const bootTask = config.then(launch => preloadRuntimePieces(root, launch.params?.pieces, { signal: preloading.signal }));
    const prepared = await prepareRuntime([
      import('./w64/app-ubichi-qt20261201.mjs'),
      config,
      desktopFonts(),
      archiveTask,
      compatibilityTask,
    ], bootTask, preloading);
    let [{ start, fromLaunch }, launch, fonts, archive, compatibility] = prepared;
    const remap = text => desktopSession ? text.replaceAll('Z:\\g', 'Z:' + appRoot.replaceAll('/', '\\')) : text;
    compatibility.env = Object.fromEntries(Object.entries(compatibility.env).map(([name, value]) => [name, remap(value)]));
    const build = fromLaunch(launch, path => new URL(path.replace(/^\//, ''), root).href);
    if (debugWine) console.debug('[wine prepared]', Math.round(performance.now() - launchStarted));
    applyLessonCompatibility(build, lesson, compatibility);
    build.env = Object.entries(wineDemoEnvironment(build.env)).map(([name, value]) => `${name}=${value}`);
    const desktop = desktopLaunch(lesson, compatibility, size);
    desktop.args = desktop.args.map(remap);
    archiveURL = URL.createObjectURL(archive);
    archive = null;
    fontsURL = URL.createObjectURL(fonts);
    fonts = null;
    if (disposed) return;
    build.tar.push(fontsURL, archiveURL);
    build.argv = [];
    const path = lesson.path || lesson.handle.name;
    lessonDirectory = appRoot + (path.includes('/') ? '/' + path.slice(0, path.lastIndexOf('/')) : '');
    let openingApp = false;
    let appVisible = false;
    let lastStartupState;
    let waitingForWindow = false;
    let lastWindowState = '';
    let lastDebugPhase;
    let resolveProgramExit;
    const initialProgram = new Promise(resolve => { resolveProgramExit = code => resolve({ code }); });
    build.beforeStart = async system => {
      guestSystem = system;
      prefixSave = keepWineDemoPrefix({ system, fs: system[runtimeInternal].part('filesystem') });
      report('Applying fonts');
      const setupStarted = performance.now();
      const setup = await prepareDesktop(system, build, lessonDirectory, {
        importOnly: debugWine && new URLSearchParams(location.search).get('registry') === 'import',
      });
      if (debugWine) console.debug('[wine settings]', JSON.stringify({ method: setup,
        elapsedMs: Math.round(performance.now() - setupStarted),
        launchMs: Math.round(performance.now() - launchStarted) }));
      if (disposed) throw new Error('App closed.');
      viewport?.refresh();
      if (desktopSession) {
        sharedLaunch = createSharedLauncher({ getSystem: () => guestSystem, getWindows: guestWindows,
          getFS: () => system[runtimeInternal].part('filesystem'),
          session: { get fs() { return session?.fs || system[runtimeInternal].part('filesystem'); } },
          build, firstGame: lesson, memory64: wineMemory64, size,
          rememberJava: next => library('readwrite', table => table.put(next)),
          onStarting(next) {
            lesson = { ...next, wineDesktop: false };
            const path = lesson.path || lesson.handle.name;
            lessonDirectory = sharedAppPath(lesson.id) + '/g' + (path.includes('/') ? '/' + path.slice(0, path.lastIndexOf('/')) : '');
            const url = new URL(location.href); url.searchParams.set('game', lesson.id); history.replaceState(history.state, '', url);
            recovery.begin(); viewport?.refresh();
          },
          getSize: () => desktopSize(display.clientWidth, display.clientHeight, 'balanced'),
          onInstalledApps: showInstalledApps,
          onError(error) { dropStatus.textContent = error.message; dropStatus.hidden = false; },
        });
        await sharedLaunch.watchInitial(initialProgram);
        desktopReady = true;
        installedButton.hidden = true;
      }
      openingApp = true;
      report(`Opening ${lesson.name}`);
      stopWindowWatch = watchAppWindow({
        desktop: lesson.wineDesktop === true,
        windows: () => {
          const windows = globalThis.__gexCompositor?.windows?.() || [];
          if (debugWine) {
            const state = JSON.stringify(windows.map(w => ({ title: w.title, role: w.role,
              paints: w.paints > 0, width: w.width, height: w.height,
              connected: w.canvas?.isConnected, glShown: w.glShown, glFrame: w.glFrame,
              glass: w.glass })));
            if (state !== lastWindowState) { lastWindowState = state; console.debug('[wine windows]', state); }
          }
          return windows;
        },
        ready(window) {
          if (disposed || crashReported) return;
          launchTracker.clear();
          appVisible = true;
          installedButton.hidden = false;
          desktopReady = true;
          viewport?.refresh();
          if (debugWine) console.debug('[wine ready]', JSON.stringify({ title: window.title,
            elapsedMs: Math.round(performance.now() - launchStarted) }));
          loader?.hide();
          notify('ready');
        },
        waiting() {
          waitingForWindow = true;
          report(startupStatus(lastStartupState, { name: lesson.name, opening: true, waiting: true }));
        },
      });
    };
    const logs = [];
    let crashReported = false;
    const retryJava = output => {
      if (lesson.javaCompatibilityLearned || !needsJavaCompatibility(output)) return false;
      crashReported = true;
      stopWindowWatch?.();
      report('Restarting with Java compatibility');
      library('readwrite', table => table.put({ ...lesson, javaMode: 'compatible', javaCompatibilityLearned: true })).then(() => {
        if (disposed) return;
        const next = new URL(location.href);
        next.searchParams.set('autostart', '1');
        window.ubichiDisposeGame();
        location.replace(next.href);
      }, failed);
      return true;
    };
    recovery.begin();
    workers = trackLessonWorkers(globalThis, { onRuntimeWarning: text => recovery.warning(text) });
    viewport = observeDesktopViewport(display, { getSession: () => session,
      getDesktop: () => globalThis.__gexCompositor, wineDesktop: false, getQuality: () => 'balanced' });
    session = await start({
      baseUrl: root.href, build,
      container: display,
      background: '#' + (getComputedStyle(document.body).backgroundColor.match(/\d+/g) || ['25', '23', '28']).slice(0, 3).map(value => Math.min(255, Number(value)).toString(16).padStart(2, '0')).join(''),
      compositor: false,
      keepAlive: desktopSession,
      args: desktop.args,
      onProgramExit: resolveProgramExit,
      env: debugChannels ? { ...compatibility.env, WINEDEBUG: `err+all,fixme-all,${debugChannels}` } : compatibility.env,
      cwd: lessonDirectory,
      filesystem: { kind: 'opfs', name: sharedStore ? 'ubichi-wine-desktop' : `ubichi-wine-${lesson.id}`, cache: 32 },
      size,
      restAhead:false,
      debug: engineOptions(engineMode),
      onLog(text) { if (debugWine) console.debug('[wine]', String(text)); recovery.progress(String(text)); logs.push(String(text).slice(-2048)); if (logs.length > 16) logs.shift(); },
      onProgress(state) {
        recovery.progress(JSON.stringify([state.phase, state.fetch?.name, state.fetch?.kind,
          state.fetch?.inflight, state.download?.done, state.download?.filesDone]));
        if (debugWine && state.phase !== lastDebugPhase) {
          lastDebugPhase = state.phase;
          console.debug('[wine phase]', state.phase, state.elapsed);
        }
        if (disposed || crashReported || appVisible) return;
        lastStartupState = state;
        report(startupStatus(state, { name: lesson.name, opening: openingApp, waiting: waitingForWindow }));
      },
      onExit(code) {
        if (disposed || crashReported) return;
        recovery.stop();
        stopWindowWatch?.();
        welcome.hidden = embedded;
        report(code === 0 ? 'App closed' : `Wine stopped (${code})`);
        if (code !== 0) {
          const output = logs.join('');
          if (retryJava(output)) return;
          console.error('Wine output:', output);
          const text = javaFailure(output) || (/c000012f|read failed/i.test(output)
            ? 'A Wine file could not load. Try again.'
            : /c0000135|import_dll.*not found/i.test(output)
              ? 'A required library could not load. Check the game folder.'
              : `The game stopped (${code}).`);
          notify('error', text);
        }
        else notify('error', 'App closed');
        loader?.error(code === 0 ? 'App closed' : 'The app stopped. Try again.', { skip: false });
      },
      onCrash(error) {
        if (disposed || crashReported) return;
        recovery.stop();
        if (retryJava((error.reason || '') + logs.join(''))) return;
        crashReported = true;
        stopWindowWatch?.();
        const reason = error.reason || 'The game stopped.';
        if (/needs 64-bit memory/i.test(reason) && !lesson.requiresMemory64) {
          lesson = { ...lesson, requiresMemory64: true };
          library('readwrite', table => table.put(lesson)).then(
            () => {
              if (disposed) return;
              if (!wineMemory64 && !memory64RuntimeAvailable) {
                failed(new Error(expandedMemoryUnavailable));
                return;
              }
              report('Restarting game');
              const next = new URL(location.href);
              next.searchParams.set('autostart', '1');
              window.ubichiDisposeGame();
              location.replace(next.href);
            },
            error => {
              if (disposed) return;
              console.error('Memory preference could not save:', error);
              failed(new Error(reason));
            },
          );
        } else failed(new Error(javaFailure(reason + logs.join('')) || reason));
      },
    });
    viewport?.refresh();
    if (disposed) {
      await session.kill({ sync: 0 });
      return;
    }
    URL.revokeObjectURL(archiveURL);
    archiveURL = null;
    URL.revokeObjectURL(fontsURL);
    fontsURL = null;
    await session.exited;
  } catch (error) { failed(error); }
  finally {
    launchTracker.clear();
    prefixSave?.dispose(); prefixSave = null;
    sharedLaunch?.dispose();
    recovery.stop();
    viewport?.dispose(); viewport = null;
    stopWindowWatch?.(); stopWindowWatch = null;
    workers?.dispose(); workers = null;
    session = null; starting = false; run.disabled = false; run.hidden = true;
    if (archiveURL) { URL.revokeObjectURL(archiveURL); archiveURL = null; }
    if (fontsURL) { URL.revokeObjectURL(fontsURL); fontsURL = null; }
  }
}
async function startLesson() {
  try {
    report('Preparing game');
    if (await prepare()) await launch();
  } catch (error) { failed(error); }
}
run.addEventListener('click', startLesson);
window.ubichiOpenGame = async id => {
  if (!desktopSession || disposed) throw new Error('The program session is not running.');
  while ((!sharedLaunch || !desktopReady) && starting && !disposed) await new Promise(resolve => setTimeout(resolve, 100));
  if (!sharedLaunch || !desktopReady || disposed) throw new Error('The program session could not start.');
  const next = await library('readonly', table => table.get(id.replace(/^local:/, '')));
  if (!next) throw new Error('App files not found.');
  if (await needsMemory64(next)) {
    const url = new URL(location.href);
    url.searchParams.set('game', next.id);
    url.searchParams.set('autostart', '1');
    await window.ubichiDisposeGame();
    location.replace(url.href);
    return;
  }
  report(`Opening ${next.name}`);
  try { await sharedLaunch(next); }
  catch (error) {
    dropStatus.textContent = error.message; dropStatus.hidden = false;
    throw error;
  }
  notify('ready');
};
window.ubichiDesktopAlive = () => desktopSession && !disposed && (starting || !!session);
window.ubichiDisposeGame = () => {
  if (disposed) return;
  disposed = true;
  launchTracker.clear();
  sharedLaunch?.dispose();
  recovery.stop();
  viewport?.dispose(); viewport = null;
  stopWindowWatch?.(); stopWindowWatch = null;
  drops.dispose(); clearTimeout(dropTimer);
  const shutdown = Promise.resolve(prefixSave?.flush()).then(() => session?.kill({ sync: 1000 })).catch(() => {});
  prefixSave?.dispose();
  if (shutdown) shutdown.finally(() => { workers?.dispose(); workers = null; });
  else { workers?.dispose(); workers = null; }
  if (archiveURL) { URL.revokeObjectURL(archiveURL); archiveURL = null; }
  if (fontsURL) { URL.revokeObjectURL(fontsURL); fontsURL = null; }
  return shutdown;
};
addEventListener('pagehide', window.ubichiDisposeGame);
prepare().then(ready => {
  if (!ready) return;
  if (new URLSearchParams(location.search).get('autostart') === '1') launch();
  else { report('Choose Run to play'); run.hidden = false; }
}).catch(failed);
