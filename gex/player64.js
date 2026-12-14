import { library } from '../js/library.js';
import { prepareLessons } from '../js/boot.js';
import { createLoader } from '../js/loading.js';
import { lessonCompatibility, inspectUnityLesson } from './compatibility.js';
import { validateProgramFiles } from './files.js';
import { programDirectory } from './mount.js';
import { memory64StoreName } from './store.js';
import { desktopSize, desktopLaunch, desktopFonts, prepareDesktop } from './desktop.js';
import { trackLessonWorkers } from './workers.js';
import { readEngineMode, engineOptions, trackLaunch } from './engine.js';
const engineMode = readEngineMode(location.search);
const launchTracker = trackLaunch(engineMode);
const embedded = parent !== window;
const display = document.getElementById('display');
const welcome = document.getElementById('welcome');
const query = new URLSearchParams(location.search);
const loader = embedded ? null : createLoader(welcome, { name: 'Your program' }, { retry: () => location.reload() });
const run = document.createElement('button');
run.type = 'button'; run.className = 'button'; run.textContent = 'Run'; run.hidden = true;
welcome.append(run);
if (embedded) welcome.hidden = true;
let lesson, session, bootSystem, audio, workers, starting = false, disposed = false, failed = false;
let size, observer, resizeTimer, lastPhase, ready = false, muted = false;
try { muted = localStorage.getItem('ubichi:muted') === 'true'; } catch {}
const notify = (type, text) => {
  if (embedded) parent.postMessage({ source: 'ubichi-game', type, text }, location.origin);
};
function status(text) {
  if (disposed || failed || ready) return;
  loader?.status(text); notify('progress', text);
}
function failure(error) {
  if (disposed || failed) return;
  failed = true;
  launchTracker.clear();
  const text = error.message || 'The program could not start.';
  loader?.error(text, { skip: false }); notify('error', text);
  console.error('Memory64 game:', error);
  cleanup().catch(() => {});
}
async function cleanup() {
  observer?.disconnect(); clearTimeout(resizeTimer);
  removeEventListener('pointerdown', resumeAudio, true);
  const system = session?.system || bootSystem;
  try { if (system?.state.phase === 'running') await system.sync(); }
  finally {
    await audio?.close().catch(() => {});
    await system?.shutdown().catch(() => {});
    workers?.dispose(); workers = null;
  }
}
function resumeAudio() {
  if (!muted) audio?.context?.resume().catch(() => {});
}
window.ubichiSetMuted = value => {
  muted = !!value;
  if (muted) audio?.context?.suspend().catch(() => {});
  else resumeAudio();
};
window.ubichiDesktopAlive = () => false;
window.ubichiDisposeGame = async () => {
  if (disposed) return;
  disposed = true;
  launchTracker.clear();
  await cleanup();
};
addEventListener('pagehide', window.ubichiDisposeGame);
addEventListener('pointerdown', resumeAudio, true);
addEventListener('message', event => {
  if (event.origin !== location.origin || event.source !== parent || event.data?.source !== 'ubichi-player') return;
  if (event.data.type === 'mute') window.ubichiSetMuted(event.data.muted);
});
async function launch() {
  if (starting || disposed) return;
  starting = true; run.hidden = true;
  launchTracker.begin();
  const startedAt = performance.now();
  try {
    const handle = lesson.folder || lesson.handle;
    if (await handle.queryPermission({ mode: 'read' }) !== 'granted' &&
        await handle.requestPermission({ mode: 'read' }) !== 'granted')
      throw new Error('Allow access to the complete program folder from Your programs.');
    status('Checking program files');
    await validateProgramFiles(lesson);
    const unityTask = inspectUnityLesson(lesson);
    const [{ start }, { WebAudio }, fonts, compatibility, unity] = await Promise.all([
      import('./m64/site/windemo.mjs'), import('./m64/rt/audio.mjs'), desktopFonts(),
      lessonCompatibility(lesson, { memory64: true, unity: unityTask }), unityTask,
    ]);
    if (disposed) return;
    size = desktopSize(display.clientWidth, display.clientHeight, 'smooth');
    const desktop = desktopLaunch(lesson, compatibility, size);
    if (unity) desktop.args.push('-screen-width', String(size.w), '-screen-height', String(size.h), '-screen-fullscreen', '0');
    const path = lesson.path || lesson.handle.name;
    const cwd = '/g' + (path.includes('/') ? '/' + path.slice(0, path.lastIndexOf('/')) : '');
    const exe = '/w64/lib/wine/x86_64-unix/wine';
    const env = { ...compatibility.env, GEX_MEM64: '1' };
    const storeName = await memory64StoreName(lesson.id);
    workers = trackLessonWorkers(globalThis, {
      onRuntimeWarning: text => console.warn('[wine memory64 engine]', text),
    });
    status('Starting Wine');
    session = await start({
      // Only this game asks for memory64. Wine's helper processes keep
      // their smaller default layout instead of all taking a 64-bit memory.
      container: display, size, scale: 1, mem64: false, exe, cwd,
      args: desktop.args, env, extraTars: [fonts], restAhead: false,
      // The new matched tree gets its own store; prefixes from w64 are not mixed in.
      filesystem: { kind: 'opfs', name: storeName, cache: 32 },
      xcache: engineMode === 'compatibility' ? false : 'ubichi-memory64-guarded-v1',
      debug: engineOptions(engineMode),
      onSystem({ system }) {
        bootSystem = system;
        audio = new WebAudio(system, { latency: 'interactive' });
      },
      async beforeStart({ system, filesystem: fs, env: wineEnv }) {
        bootSystem = system;
        if (disposed) throw new Error('App closed.');
        try { await fs.readlink('/pfx/dosdevices/z:'); }
        catch (error) {
          if (error.code !== 'ENOENT') throw error;
          await fs.symlink('/', '/pfx/dosdevices/z:');
        }
        await fs.chmod(exe + '.m64', 0o755);
        await fs.mkdir('/g', { recursive: true });
        await fs.mount('/g', programDirectory(lesson)).ready;
        for (const [name, blob] of desktop.extraFiles)
          await fs.writeFile('/' + name, new Uint8Array(await blob.arrayBuffer()));
        await prepareDesktop(system, { exe, env: wineEnv }, cwd, { filesystem: fs });
        await audio.ready;
        if (muted) await audio.context?.suspend();
        status(`Opening ${lesson.name}`);
      },
      onProgress(progress) {
        if (disposed || failed) return;
        if (progress.phase === 'ready') {
          launchTracker.clear();
          ready = true; welcome.hidden = true; loader?.hide(); notify('ready');
          console.debug('[wine memory64 ready]', { elapsedMs: Math.round(performance.now() - startedAt) });
        } else if (progress.phase !== lastPhase) {
          lastPhase = progress.phase;
          status(progress.phase === 'download' ? 'Loading Wine files' : 'Starting Wine');
        }
      },
      onCrash(crash) { failure(new Error(crash.reason || 'The program stopped.')); },
      onLog(text) { if (query.has('debug')) console.debug('[wine memory64]', text); },
    });
    if (disposed || failed) { await cleanup(); return; }
    observer = new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const next = desktopSize(display.clientWidth, display.clientHeight, 'smooth');
        if (next.w !== size.w || next.h !== size.h) { size = next; session?.resize(size); }
      }, 150);
    });
    observer.observe(display);
    const code = await session.exited;
    if (!disposed && !failed) {
      notify('error', code === 0 ? 'App closed' : `The program stopped (${code}).`);
      loader?.error(code === 0 ? 'App closed' : `The program stopped (${code}).`, { skip: false });
      await cleanup();
    }
  } catch (error) { failure(error); }
}
async function prepare() {
  status('Preparing browser');
  if (await prepareLessons()) return;
  try { new WebAssembly.Memory({ address: 'i64', initial: 0n, maximum: 0n }); }
  catch { throw new Error('This program needs a browser with WebAssembly memory64 support.'); }
  lesson = await library('readonly', table => table.get(query.get('game')));
  if (!lesson) throw new Error('Program files not found. Add the complete program folder again.');
  document.title = `${lesson.name} · ubichi`;
  if (query.get('autostart') === '1') await launch();
  else { status('Choose Run to play'); run.hidden = false; }
}
run.addEventListener('click', launch);
prepare().catch(failure);
