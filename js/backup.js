const excludedDB = /science|scramjet|ublock|bare|transport|wisp|cache|ubichi-your-games/i;
const excludedKey = /^(?:ubichi:(?:science|resume|game-resume)|science|scramjet|ublock|bare|wisp)/i;
export const lessonDatabase = name => typeof name === 'string' && name.length > 0 && !excludedDB.test(name);
export const lessonStorageKey = key => typeof key === 'string' && !excludedKey.test(key) && !['ubichi:settings', 'ubichi:favorites', 'ubichi:recent', 'ubichi:shortcuts', 'ubichi:collections'].includes(key);
function base64(bytes) {
  let text = '';
  for (let i = 0; i < bytes.length; i += 16384) text += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(text);
}
export async function pack(value) {
  if (value === undefined) return ['undefined'];
  if (typeof value === 'bigint') return ['bigint', String(value)];
  if (typeof value === 'number' && !Number.isFinite(value)) return ['number', String(value)];
  if (value === null || typeof value !== 'object') return ['value', value];
  if (value instanceof Date) return ['date', value.toISOString()];
  if (value instanceof ArrayBuffer) return ['buffer', base64(new Uint8Array(value))];
  if (ArrayBuffer.isView(value)) return ['view', value.constructor.name, base64(new Uint8Array(value.buffer, value.byteOffset, value.byteLength))];
  if (value instanceof Blob) return ['blob', value.type, base64(new Uint8Array(await value.arrayBuffer()))];
  if (Array.isArray(value)) return ['array', await Promise.all(value.map(pack))];
  if (value instanceof Map) return ['map', await Promise.all([...value].map(async ([k, v]) => [await pack(k), await pack(v)]))];
  if (value instanceof Set) return ['set', await Promise.all([...value].map(pack))];
  if (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) throw new Error('A game uses an unsupported save format');
  return ['object', await Promise.all(Object.entries(value).map(async ([k, v]) => [k, await pack(v)]))];
}
export function unpack(node) {
  if (!Array.isArray(node)) throw new Error('Invalid save data');
  const [type, value, bytes] = node;
  const buffer = text => Uint8Array.from(atob(text), c => c.charCodeAt(0)).buffer;
  switch (type) {
    case 'undefined': return undefined;
    case 'value': if (value === null || ['string', 'number', 'boolean'].includes(typeof value)) return value; break;
    case 'bigint': return BigInt(value);
    case 'number': if (['NaN', 'Infinity', '-Infinity'].includes(value)) return Number(value); break;
    case 'date': return new Date(value);
    case 'buffer': return buffer(value);
    case 'blob': return new Blob([buffer(bytes)], { type: value });
    case 'view': {
      const types = { Uint8Array, Uint8ClampedArray, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array, Float64Array, BigInt64Array, BigUint64Array, DataView };
      if (Object.hasOwn(types, value)) return new types[value](buffer(bytes));
      break;
    }
    case 'array': return value.map(unpack);
    case 'object': return Object.fromEntries(value.map(([k, v]) => [k, unpack(v)]));
    case 'map': return new Map(value.map(([k, v]) => [unpack(k), unpack(v)]));
    case 'set': return new Set(value.map(unpack));
  }
  throw new Error('Invalid save data');
}
function openDB(name, version, upgrade) {
  return new Promise((resolve, reject) => {
    let blocked = false;
    const request = version ? indexedDB.open(name, version) : indexedDB.open(name);
    request.onupgradeneeded = () => { if (blocked) request.transaction.abort(); else upgrade?.(request.result); };
    request.onsuccess = () => {
      if (blocked) { request.result.close(); return; }
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => { blocked = true; reject(new Error('Close other ubichi tabs and try again')); };
  });
}
function completed(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = tx.onabort = () => reject(tx.error || new Error('Game save storage failed'));
  });
}
export async function exportLessonSaves() {
  if (!indexedDB.databases) throw new Error('This browser cannot export game databases. Use a browser with IndexedDB database listing.');
  const storage = Object.fromEntries(Object.keys(localStorage).filter(lessonStorageKey).map(key => [key, localStorage.getItem(key)]));
  const databases = [];
  for (const { name } of await indexedDB.databases()) {
    if (!lessonDatabase(name)) continue;
    const db = await openDB(name);
    try {
      const stores = [];
      for (const storeName of db.objectStoreNames) {
        const tx = db.transaction(storeName, 'readonly');
        const done = completed(tx);
        const table = tx.objectStore(storeName);
        const records = [];
        const request = table.openCursor();
        request.onsuccess = () => {
          const cursor = request.result;
          if (cursor) { records.push([cursor.key, cursor.value]); cursor.continue(); }
        };
        const schema = { name: storeName, keyPath: table.keyPath, autoIncrement: table.autoIncrement,
          indexes: [...table.indexNames].map(name => { const index = table.index(name); return { name, keyPath: index.keyPath, unique: index.unique, multiEntry: index.multiEntry }; }) };
        await done;
        stores.push({ ...schema, records: await Promise.all(records.map(async ([key, value]) => [await pack(key), await pack(value)])) });
      }
      databases.push({ name, version: db.version, stores });
    } finally { db.close(); }
  }
  return { storage, databases };
}
export function validateLessonSaves(saves) {
  if (!saves || !saves.storage || typeof saves.storage !== 'object' || Array.isArray(saves.storage) || !Array.isArray(saves.databases)) throw new Error('Invalid game backup');
  for (const [key, value] of Object.entries(saves.storage)) if (!lessonStorageKey(key) || typeof value !== 'string') throw new Error('Invalid game storage');
  for (const db of saves.databases) {
    if (!lessonDatabase(db.name) || !Number.isSafeInteger(db.version) || db.version < 1 || !Array.isArray(db.stores)) throw new Error('Invalid game database');
    for (const store of db.stores) {
      const keyPath = path => path === null || typeof path === 'string' || (Array.isArray(path) && path.every(part => typeof part === 'string'));
      if (typeof store.name !== 'string' || !keyPath(store.keyPath) || typeof store.autoIncrement !== 'boolean' || !Array.isArray(store.records) || !Array.isArray(store.indexes)) throw new Error('Invalid save table');
      for (const index of store.indexes) {
        if (typeof index.name !== 'string' || index.keyPath === null || !keyPath(index.keyPath) || typeof index.unique !== 'boolean' || typeof index.multiEntry !== 'boolean') throw new Error('Invalid save index');
      }
      for (const [key, value] of store.records) { indexedDB.cmp(unpack(key), unpack(key)); unpack(value); }
    }
  }
}
export async function importLessonSaves(saves) {
  validateLessonSaves(saves);
  for (const backup of saves.databases) {
    const createStores = db => {
      for (const store of backup.stores) {
        const table = db.createObjectStore(store.name, { keyPath: store.keyPath, autoIncrement: store.autoIncrement });
        for (const index of store.indexes) table.createIndex(index.name, index.keyPath, index);
      }
    };
    let db = await openDB(backup.name, undefined, createStores);
    try {
      const missing = backup.stores.filter(store => !db.objectStoreNames.contains(store.name));
      if (missing.length || db.version < backup.version) {
        const version = Math.max(db.version + 1, backup.version);
        db.close();
        db = await openDB(backup.name, version, upgraded => {
          for (const store of missing) {
            const table = upgraded.createObjectStore(store.name, { keyPath: store.keyPath, autoIncrement: store.autoIncrement });
            for (const index of store.indexes) table.createIndex(index.name, index.keyPath, index);
          }
        });
      }
      if (!backup.stores.length) continue;
      const decoded = backup.stores.map(store => ({ ...store, records: store.records.map(([k, v]) => [unpack(k), unpack(v)]) }));
      const tx = db.transaction(decoded.map(store => store.name), 'readwrite');
      const done = completed(tx);
      try {
        for (const store of decoded) {
          const table = tx.objectStore(store.name);
          if (JSON.stringify(table.keyPath) !== JSON.stringify(store.keyPath)) throw new Error('Game save format differs from this backup');
          for (const [key, value] of store.records) table.keyPath === null ? table.put(value, key) : table.put(value);
        }
      } catch (error) { tx.abort(); await done.catch(() => {}); throw error; }
      await done;
    } finally { db.close(); }
  }
  const previous = new Map(Object.keys(saves.storage).map(key => [key, localStorage.getItem(key)]));
  try { for (const [key, value] of Object.entries(saves.storage)) localStorage.setItem(key, value); }
  catch (error) {
    for (const [key, value] of previous) value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value);
    throw error;
  }
}

export { lessonDatabase as "\u0067ameDatabase", lessonStorageKey as "\u0067ameStorageKey", exportLessonSaves as "export\u0047ameSaves", validateLessonSaves as "validate\u0047ameSaves", importLessonSaves as "import\u0047ameSaves" };
