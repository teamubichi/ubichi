// Virtual files over small, uncompressed BIN parts. Also runs inside asset workers.
function installBinFiles(base, pack) {
  const network = globalThis.fetch.bind(globalThis);
  const cache = new Map(), pending = new Map();
  const queue = [];
  let active = 0;
  async function chunk(n, signal) {
    if (cache.has(n)) {
      const bytes = cache.get(n);
      cache.delete(n); cache.set(n, bytes);
      return bytes;
    }
    if (!pending.has(n)) {
      const job = (async () => {
        if (active >= 2) await new Promise(resolve => queue.push(resolve)); else active++;
        try {
          const response = await network(new URL('parts/' + String(n).padStart(4, '0') + '.bin', base), {signal});
          if (!response.ok) throw Error('Could not load local BIN part ' + n);
          const bytes = new Uint8Array(await response.arrayBuffer());
          if (bytes.length !== Math.min(pack.partSize, pack.bytes - n * pack.partSize)) throw Error('Incomplete local BIN part ' + n);
          cache.set(n, bytes);
          while (cache.size > 2) cache.delete(cache.keys().next().value);
          return bytes;
        } finally {
          if (queue.length) queue.shift()(); else active--;
        }
      })().finally(() => pending.delete(n));
      pending.set(n, job);
    }
    return pending.get(n);
  }
  globalThis.localBinPack = pack;
  globalThis.fetch = async (input, options = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url || String(input), base);
    const name = url.href.startsWith(base) ? decodeURIComponent(url.pathname.slice(new URL(base).pathname.length)) : '';
    const entry = Object.hasOwn(pack.files, name) && pack.files[name];
    if (!entry) {
      if (url.href.startsWith(base) && /^(game\.wasm|image\.bin|assets\.data)(\.gz)?$/.test(name)) return new Response(null, {status:404});
      return network(input, options);
    }
    const [offset, , size] = entry;
    const headers = new Headers({'Content-Length': String(size), 'Content-Type': name.endsWith('.json') ? 'application/json' : name.includes('.wasm') && !name.endsWith('.gz') ? 'application/wasm' : 'application/octet-stream'});
    if (pack.hashes?.[name]) headers.set('ETag', '"' + pack.hashes[name] + '"');
    if ((options.method || input.method || 'GET') === 'HEAD') return new Response(null, {headers});
    const range = new Headers(options.headers || input.headers).get('range');
    let start = 0, end = size;
    if (range) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(range);
      if (!match) return new Response(null, {status:416});
      start = Number(match[1]); end = match[2] ? Math.min(size, Number(match[2]) + 1) : size;
      if (start >= end) return new Response(null, {status:416});
      headers.set('Content-Range', `bytes ${start}-${end - 1}/${size}`);
      headers.set('Content-Length', String(end - start));
    }
    let at = offset + start;
    const stop = offset + end;
    const body = new ReadableStream({
      async pull(controller) {
        try {
          if (at >= stop) { controller.close(); return; }
          const n = Math.floor(at / pack.partSize), from = at % pack.partSize;
          const length = Math.min(stop - at, pack.partSize - from);
          const bytes = (await chunk(n, options.signal)).subarray(from, from + length);
          at += length; controller.enqueue(bytes);
          if (at >= stop) controller.close();
        } catch (error) { controller.error(error); }
      }
    }, {highWaterMark:0});
    return new Response(body, {status:range ? 206 : 200, headers});
  };
}
