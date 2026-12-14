export function downloadParts(path, count, options = {}) {
  return downloadFiles(Array.from({ length: count }, (_, index) => `${path}.part${index + 1}`), {
    ...options,
    type: path.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream',
  });
}
export async function downloadFiles(files, { signal, progress = () => {}, type = 'application/octet-stream' } = {}) {
  const count = files.length;
  const parts = new Array(count);
  const controller = new AbortController();
  const abort = () => controller.abort(signal.reason);
  if (signal?.aborted) abort();
  else signal?.addEventListener('abort', abort, { once: true });
  let next = 0;
  async function download() {
    while (next < count) {
      const index = next++;
      const response = await fetch(files[index], { signal: controller.signal });
      if (!response.ok) throw new Error(`Could not load ${files[index]}.`);
      // use less memory
      parts[index] = await response.blob();
      progress(parts[index].size, index, count);
    }
  }
  const memory = globalThis.navigator?.deviceMemory;
  const safari = /Safari\//.test(globalThis.navigator?.userAgent || '') && !/(?:Chrome|Chromium|CriOS|Edg)\//.test(globalThis.navigator?.userAgent || '');
  const limit = safari || memory && memory <= 4 ? 2 : 4;
  const workers = Array.from({ length: Math.min(limit, count) }, download);
  try {
    await Promise.all(workers);
    return new Blob(parts, { type });
  } catch (error) {
    controller.abort();
    await Promise.allSettled(workers);
    throw error;
  } finally {
    parts.length = 0;
    signal?.removeEventListener('abort', abort);
  }
}
