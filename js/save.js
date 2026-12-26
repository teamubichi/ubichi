const pending = new WeakMap();
function flushFilesystem(fs) {
  if (!fs?.syncfs) return Promise.resolve();
  if (pending.has(fs)) return pending.get(fs);
  const task = new Promise((resolve, reject) => {
    fs.syncfs(false, error => error ? reject(error) : resolve());
  }).finally(() => pending.delete(fs));
  pending.set(fs, task);
  return task;
}
export async function flushLessonSaves(target = window) {
  const jobs = [];
  try {
    const filesystems = new Set([target.FS, target.Module?.FS, target.unityInstance?.Module?.FS]);
    for (const fs of filesystems) if (fs) jobs.push(flushFilesystem(fs));
    for (const frame of target.document.querySelectorAll('iframe:not([data-ubichi-worker])')) jobs.push(flushLessonSaves(frame.contentWindow));
  } catch {                                                  }
  await Promise.all(jobs);
}
export function installLessonSaving(target = window) {
  const flush = () => flushLessonSaves(target).catch(error => console.warn('Game saves could not sync:', error));
  const timer = target.setInterval(flush, 15000);
  target.document.addEventListener('visibilitychange', () => { if (target.document.hidden) flush(); });
  target.addEventListener('pagehide', () => { target.clearInterval(timer); flush(); });
  return flush;
}
export async function finishLessonSaving(target) {
  let timer;
  try {
    await Promise.race([flushLessonSaves(target), new Promise(resolve => { timer = setTimeout(resolve, 2000); })]);
  } catch (error) { console.warn('Game saves could not sync:', error); }
  finally { clearTimeout(timer); }
}

export { flushLessonSaves as "flush\u0047ameSaves", installLessonSaving as "install\u0047ameSaving", finishLessonSaving as "finish\u0047ameSaving" };
