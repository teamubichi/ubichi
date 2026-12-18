// File inputs yield snapshots. IndexedDB clones their data but drops prototypes.
class Snapshot {
  async queryPermission() { return 'granted'; }
  async requestPermission() { return 'granted'; }
  async getFile() { return this.file; }
  entries() { return this.children.entries(); }
  async getFileHandle(name) { return this.child(name, 'file'); }
  async getDirectoryHandle(name) { return this.child(name, 'directory'); }
  child(name, kind) {
    const entry = this.children.get(name);
    if (!entry || entry.kind !== kind) throw new DOMException('Missing entry', 'NotFoundError');
    return entry;
  }
}
function snapshot(name, file) {
  return Object.assign(new Snapshot(), file
    ? { kind: 'file', name, file }
    : { kind: 'directory', name, children: new Map() });
}
export function programSnapshot(files, folder) {
  if (!folder) return snapshot(files[0].name, files[0]);
  const root = snapshot(files[0].webkitRelativePath.split('/')[0]);
  for (const file of files) {
    const parts = file.webkitRelativePath.split('/');
    if (parts.length < 2) throw new Error('This browser did not provide folder paths.');
    let parent = root;
    for (const name of parts.slice(1, -1)) {
      if (!parent.children.has(name)) parent.children.set(name, snapshot(name));
      parent = parent.children.get(name);
    }
    parent.children.set(file.name, snapshot(file.name, file));
  }
  return root;
}
function restore(entry) {
  if (!entry || !(entry.file instanceof Blob || entry.children instanceof Map)) return;
  Object.setPrototypeOf(entry, Snapshot.prototype);
  entry.children?.forEach(restore);
}
let database;
function open() {
  database ||= new Promise((resolve, reject) => {
    const request = indexedDB.open('ubichi-your-games', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('games', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { database = undefined; reject(request.error); };
  });
  return database;
}
export async function library(mode, action) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('games', mode);
    const request = action(transaction.objectStore('games'));
    transaction.oncomplete = () => {
      const result = request.result;
      for (const lesson of Array.isArray(result) ? result : [result]) {
        restore(lesson?.handle);
        restore(lesson?.folder);
      }
      resolve(result);
    };
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}
export async function localLesson(id) {
  const lesson = await library('readonly', table => table.get(id.replace(/^local:/, '')));
  if (!lesson) return null;
  return { id: `local:${lesson.id}`, name: lesson.name, cover: lesson.icon ? URL.createObjectURL(lesson.icon) : '', url: `gex/play.html?desktop=shared&game=${encodeURIComponent(lesson.id)}&autostart=1`, loader: true, local: true };
}

export { localLesson as "local\u0047ame" };
