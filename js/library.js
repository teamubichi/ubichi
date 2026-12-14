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
    transaction.oncomplete = () => resolve(request.result);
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
