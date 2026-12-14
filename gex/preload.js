export async function prepareRuntime(tasks, warmup, controller) {
  warmup.catch(() => {});
  try { return await Promise.all(tasks); }
  finally { controller.abort(); }
}
export async function preloadRuntimePieces(root, piecesPath, { fetch: request = globalThis.fetch, caches: storage = globalThis.caches, signal } = {}) {
  if (!piecesPath || !storage || signal?.aborted) return;
  try {
    const cache = await storage.open('gex-pieces-v1');
    const resolve = path => new URL(path.replace(/^\/+/, ''), root);
    const [packResponse, piecesResponse] = await Promise.all([
      request(resolve('pack.json'), { signal }), request(resolve(piecesPath), { signal }),
    ]);
    if (!packResponse.ok || !piecesResponse.ok) return;
    const [pack, pieces] = await Promise.all([packResponse.json(), piecesResponse.json()]);
    const paths = [...new Set((pieces.pieces || []).map(([path]) => path))];
    let next = 0;
    async function worker() {
      while (!signal?.aborted && next < paths.length) {
        const path = paths[next++];
        if (!pack.files?.[path]) continue;
        const url = resolve(path);
        url.pathname += '.zst';
        url.search = '';
        if ((await cache.match(url.href))?.ok) continue;
        const response = await request(url.href, { priority: 'low', signal });
        if (response.ok && !signal?.aborted) await cache.put(url.href, response);
      }
    }
    await Promise.allSettled(Array.from({ length: Math.min(2, paths.length) }, worker));
  } catch {
  }
}
