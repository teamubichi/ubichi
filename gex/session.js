import { wineDemoEnvironment } from './wine.js';
import { validateProgramFiles } from './files.js';
import { lessonArchive } from '../js/archive.js';
import { lessonCompatibility } from './compatibility.js';
import { desktopLaunch } from './desktop.js';
import { createInstallerHandoff } from './installer.js';
import { appWindow } from './window.js';
import { runWithJavaCompatibility } from './java.js';
export function sharedAppPath(id) {
  if (!/^[a-zA-Z0-9._-]+$/.test(id)) throw new Error('Invalid app identifier.');
  return `/apps/${id}`;
}
export async function closePreviousApp(getWindows, { timeout = 30000, wait = ms => new Promise(resolve => setTimeout(resolve, ms)), now = () => performance.now() } = {}) {
  const isApp = window => window.role === 1 && !window.closed && window.canvas?.isConnected &&
    !/^(?:Wine Desktop|(?:shell|ubichi) - Wine desktop|Desktop|Wine System Tray|WineAppBar|Shell_TrayWnd|Program Manager|explorer)$/i.test(window.title?.trim() || '');
  const previous = getWindows().filter(isApp);
  for (const window of previous) window.close();
  const keys = new Set(previous.map(window => window.key));
  const started = now();
  while (getWindows().some(window => keys.has(window.key) && isApp(window))) {
    if (now() - started >= timeout) throw new Error('The previous app is still open. Finish its save prompt or close it, then try again.');
    await wait(100);
  }
}
export function createSharedLauncher({ getSystem, getWindows = () => [], desktopWindowKeys = new Set(), session, getFS = () => session.fs, build, firstGame: firstLesson, memory64, size, getSize, onError, onStarting = () => {}, onInstalledApps = () => {}, rememberJava }) {
  const directories = new Map([[firstLesson.id, sharedAppPath(firstLesson.id) + '/g']]);
  const handoff = createInstallerHandoff({ getFS,
    hasAppWindow: () => !!appWindow(getWindows()),
    launch: path => openInstalled(path),
    multiple(paths) { onInstalledApps(paths); },
    onError(error) { console.warn('Installer shortcuts:', error); },
  });
  let pending = Promise.resolve();
  const open = lesson => {
    const task = pending.then(async () => {
      const handle = lesson.folder || lesson.handle;
      if (await handle.queryPermission({ mode: 'read' }) !== 'granted' &&
          await handle.requestPermission({ mode: 'read' }) !== 'granted') throw new Error('Allow access to the app folder.');
      await validateProgramFiles(lesson);
      const compatibility = await lessonCompatibility(lesson, { d3d: build.d3d, memory64 });
      let directory = directories.get(lesson.id);
      if (!directory) {
        const base = sharedAppPath(lesson.id);
        await session.fs.mkdir(base, { recursive: true });
        await session.fs.addTar(await lessonArchive(lesson), { at: base });
        directory = base + '/g';
        directories.set(lesson.id, directory);
      }
      const windowsDirectory = 'Z:' + directory.replaceAll('/', '\\');
      const remap = text => text.replaceAll('Z:\\g', windowsDirectory);
      const args = desktopLaunch({ ...lesson, wineDesktop: false }, compatibility, getSize?.() || size).args.map(remap);
      const env = wineDemoEnvironment(build.env);
      for (const [name, value] of Object.entries(compatibility.env)) env[name] = remap(value);
      const path = lesson.path || lesson.handle.name;
      const cwd = directory + (path.includes('/') ? '/' + path.slice(0, path.lastIndexOf('/')) : '');
      await closePreviousApp(() => getWindows().filter(window => !desktopWindowKeys.has(window.key)));
      const watchInstallation = await handoff.prepare();
      onStarting(lesson);
      const running = runWithJavaCompatibility({ game: lesson, java: compatibility.java, env, remember: rememberJava,
        run: env => getSystem().run([build.exe, ...args], { env, cwd }) });
      running.then(result => {
        if (result.code !== 0) { handoff.stop(); onError(new Error(`${lesson.name} stopped (${result.code}).`)); }
      }, onError);
      watchInstallation(running);
    });
    pending = task.catch(() => {});
    return task;
  };
  async function openInstalled(path) {
    handoff.stop();
    await closePreviousApp(getWindows);
    const env = wineDemoEnvironment(build.env);
    getSystem().run([build.exe, 'C:\\windows\\system32\\start.exe', '/unix', path], { env, cwd: '/pfx/drive_c' }).then(result => {
      if (result.code !== 0) onError(new Error(`Installed app stopped (${result.code}).`));
    }, onError);
  }
  open.openInstalled = openInstalled;
  open.watchInitial = async running => { const watch = await handoff.prepare(); watch(running); };
  open.dispose = () => handoff.stop();
  return open;
}
