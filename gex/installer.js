export async function installedShortcuts(fs) {
  if (!fs?.readdir) return [];
  const roots = ['/pfx/drive_c/ProgramData/Microsoft/Windows/Start Menu/Programs'];
  const users = await fs.readdir('/pfx/drive_c/users');
  for (const user of users) if (user.type === 'directory' && !/[\\/]/.test(user.name)) {
    const home = '/pfx/drive_c/users/' + user.name;
    roots.push(home + '/Desktop', home + '/AppData/Roaming/Microsoft/Windows/Start Menu/Programs');
  }
  const found = []; let visited = 0;
  async function walk(dir, depth = 0) {
    if (++visited > 1000 || depth > 8) throw new Error('Shortcut scan exceeded its limit.');
    let entries;
    try { entries = await fs.readdir(dir); }
    catch (error) { if (error.code === 'ENOENT' || /ENOENT|not found/i.test(error.message)) return; throw error; }
    for (const entry of entries) {
      if (/[\\/]/.test(entry.name) || entry.name === '.' || entry.name === '..') continue;
      const path = dir + '/' + entry.name;
      if (entry.type === 'directory') await walk(path, depth + 1);
      else if (entry.type === 'file' && /\.lnk$/i.test(entry.name)) found.push(path);
    }
  }
  for (const root of roots) await walk(root);
  return found.sort();
}
export function shortcutApplication(bytes, name) {
  if (bytes.length < 76 || bytes.length > 262144 || /(?:uninstall|unins\d*|remove|repair|readme|help|update|setup|installer)/i.test(name.split('/').at(-1))) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== 76 || [...bytes.subarray(4, 20)].map(n => n.toString(16).padStart(2, '0')).join('') !== '0114020000000000c000000000000046') return null;
  const flags = view.getUint32(20, true), wide = !!(flags & 128);
  let at = 76, target = '', relative = '', working = '', args = '';
  const text = (start, end, unicode) => new TextDecoder(unicode ? 'utf-16le' : 'windows-1252').decode(bytes.subarray(start, end)).split('\0')[0];
  try {
    if (flags & 1) at += 2 + view.getUint16(at, true);
    if (flags & 2) {
      const length = view.getUint32(at, true), header = view.getUint32(at + 4, true);
      if (length < 28 || at + length > bytes.length) return null;
      const unicode = header >= 36 && view.getUint32(at + 28, true);
      const offset = unicode || view.getUint32(at + 16, true);
      if (offset >= header && offset < length) target = text(at + offset, at + length, !!unicode);
      at += length;
    }
    for (const bit of [4, 8, 16, 32, 64]) if (flags & bit) {
      const count = view.getUint16(at, true), start = at + 2;
      at = start + count * (wide ? 2 : 1);
      if (at > bytes.length) return null;
      const value = text(start, at, wide);
      if (bit === 8) relative = value;
      if (bit === 16) working = value;
      if (bit === 32) args = value;
    }
  } catch { return null; }
  target ||= /^c:\\/i.test(relative) ? relative : working && relative ? working.replace(/\\$/, '') + '\\' + relative : '';
  if (!/^c:\\[^\0\r\n]*\.exe$/i.test(target) || /(?:uninstall|unins\d*|setup|installer)\.exe$/i.test(target) || /(?:^|\s)[/-]+(?:uninstall|remove|repair)\b/i.test(args)) return null;
  return target;
}
export function createInstallerHandoff({ getFS, hasAppWindow, launch, multiple = () => {}, onError = console.warn,
  schedule = (fn, ms) => setTimeout(fn, ms), cancel = clearTimeout, now = () => performance.now() }) {
  let generation = 0, timer;
  function stop() { generation++; if (timer !== undefined) cancel(timer); timer = undefined; }
  return {
    stop,
    async prepare() {
      stop(); const id = generation, fs = getFS();
      let baseline;
      try { baseline = new Set(await installedShortcuts(fs)); }
      catch (error) { onError(error); return () => {}; }
      const started = now(); let previous = '', changed = started, idle = started, completed = false;
      async function tick() {
        timer = undefined;
        if (id !== generation || now() - started > 600000) return;
        try {
          if (!completed || hasAppWindow()) { idle = now(); }
          else {
            const added = (await installedShortcuts(fs)).filter(path => !baseline.has(path));
            if (id !== generation) return;
            const key = JSON.stringify(added);
            if (key !== previous) { previous = key; changed = now(); }
            if (added.length && now() - Math.max(idle, changed) >= 10000) {
              const apps = [];
              for (const path of added) {
                if (fs.stat && Number((await fs.stat(path)).size) > 262144) continue;
                if (shortcutApplication(await fs.readFile(path), path)) apps.push(path);
              }
              if (id !== generation) return;
              stop();
              if (hasAppWindow()) return;  
              if (apps.length === 1) await launch(apps[0]);
              else if (apps.length > 1) multiple(apps);
              return;
            }
          }
        } catch (error) { if (id === generation) onError(error); }
        if (id === generation) timer = schedule(tick, 3000);
      }
      return (running = Promise.resolve({ code: 0 })) => {
        Promise.resolve(running).then(result => { if (id === generation && result.code === 0) completed = true; }, () => {});
        if (id === generation && fs?.readdir) timer = schedule(tick, 3000);
      };
    },
  };
}
