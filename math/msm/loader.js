
async function startPagesBuild(module, status) {
  if (!crossOriginIsolated && !window.threadless) {
    if (!navigator.serviceWorker) throw Error('Open this build over HTTPS to enable game workers.');
    if (sessionStorage.getItem('msm-isolation-reload')) {
      sessionStorage.removeItem('msm-isolation-reload');
      throw Error('Could not enable game workers. Reload the page to retry.');
    }
    status('Enabling game workers...');
    await navigator.serviceWorker.register('./isolate.js');
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve,reject) => {
        const ready = () => {clearTimeout(timer); resolve();};
        const timer = setTimeout(() => {
          navigator.serviceWorker.removeEventListener('controllerchange',ready);
          reject(Error('Game workers could not start. Reload to retry.'));
        },10000);
        navigator.serviceWorker.addEventListener('controllerchange',ready,{once:true});
        if (navigator.serviceWorker.controller) ready();
      });
    }
    sessionStorage.setItem('msm-isolation-reload','1');
    location.reload();
    await new Promise(() => {});
  }
  sessionStorage.removeItem('msm-isolation-reload');
  async function json(path) {
    const response = await fetch(path);
    if (!response.ok) throw Error('Could not load '+path);
    return response.json();
  }
  const manifest = await json('./engine/parts.json');

  async function getPart(name, size) {
    const response = await fetch('./engine/'+name);
    if (!response.ok) throw Error('Could not load '+name+' (HTTP '+response.status+')');
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length !== size) throw Error('Wrong file size for '+name);
    return bytes;
  }
  const parts = manifest['arc_boot.data.lazy'];
  const [, finalStart, finalSize] = parts.at(-1);
  const native = parts.find(([, start]) => start === 109169771);
  status('Loading game engine...');
  const nativeBytes = await getPart(native[0], native[2]);
  const pack = await json('./pack.json');
  const blocks = new Map();
  const chunks = new Map();

  function chunk(index) {
    if (chunks.has(index)) return chunks.get(index);
    const request = new XMLHttpRequest();
    request.open('GET', './parts/' + String(index).padStart(4, '0') + '.bin', false);
    request.overrideMimeType('text/plain; charset=x-user-defined');
    request.send();
    const raw = request.responseText;
    if (request.status !== 200 || raw.length !== Math.min(pack.partSize, pack.bytes - index * pack.partSize)) {
      throw Error('Could not read game data. Reload to retry.');
    }
    if (chunks.size >= 2) chunks.delete(chunks.keys().next().value);
    chunks.set(index, raw);
    return raw;
  }

  function readBlock(part) {
    if (part === native) return nativeBytes;
    const [name,, size] = part;
    if (blocks.has(name)) return blocks.get(name);
    const [offset, length, expected, method] = pack.files['engine/' + name];
    if (size !== expected) throw Error('Game data size mismatch.');
    const packed = new Uint8Array(length);
    let copied = 0;
    while (copied < length) {
      const position = offset + copied;
      const raw = chunk(Math.floor(position / pack.partSize));
      const start = position % pack.partSize;
      const count = Math.min(length - copied, raw.length - start);
      if (count <= 0) throw Error('Incomplete game data.');
      for (let i = 0; i < count; i++) packed[copied + i] = raw.charCodeAt(start + i);
      copied += count;
    }
    const bytes = method === 8 ? ubichiInflateSync(packed, size) : packed;
    if (bytes.length !== size) throw Error('Incomplete game data.');
    if (blocks.size >= 8) blocks.delete(blocks.keys().next().value);
    blocks.set(name, bytes);
    return bytes;
  }

  module.pagesData = {
    size: finalStart + finalSize,
    read(position, buffer, offset, length) {
      const end = position + length;
      while (position < end) {
        const part = parts.findLast(([, start]) => start <= position);
        const bytes = readBlock(part);
        const withinBlock = position - part[1];
        const count = Math.min(end - position, bytes.length - withinBlock);
        if (count <= 0) throw Error('Game data read exceeds package size.');
        buffer.set(bytes.subarray(withinBlock, withinBlock+count), offset);
        position += count;
        offset += count;
      }
      return length;
    },
  };

  status('Compiling game engine...');
  module.fetchPagesWasm = async () => {
    const entries=manifest['arc_boot.wasm'];
    let next=0;
    return new Response(new ReadableStream({
      async pull(controller){
        if(next===entries.length){controller.close();return;}
        const [name,size]=entries[next++];
        try{controller.enqueue(await getPart(name,size));}
        catch(error){controller.error(error);}
      }
    }),{headers:{'Content-Type':'application/wasm'}});
  };
}

window.threadless?.bridge?.('arc_browser_native_impl', '127,127,127,127:', ({table, memory, win, original, due, pause}) => {
  const signatures = win.arcNativeSignatures, get = WebAssembly.Table.prototype.get, cache = new Map();
  if (!signatures) return original;
  const leb = value => { const out = []; do { let byte = value & 127; value >>>= 7; if (value) byte |= 128; out.push(byte); } while (value); return out; };
  const text = value => [value.length, ...new TextEncoder().encode(value)];
  const part = (id, body) => [id, ...leb(body.length), ...body];
  const load = {127: [0x28, 2], 126: [0x29, 3], 125: [0x2a, 2], 124: [0x2b, 3]};
  const supported = signatures.types.map(([results, params]) => results.length <= 1 && [...results, ...params].every(kind => load[kind]));
  const types = [[0x60, 4, 127, 127, 127, 127, 0], [0x60, 1, 127, 1, 127], ...signatures.types.map(([results, params]) => [0x60, ...leb(params.length), ...params, results.length, ...results]), [0x60, 3, 127, 127, 124, 1, 127]];
  const cases = signatures.types.flatMap(([results, params], k) => {
    if (!supported[k]) return [0x0b, 0x00];
    const out = [0x0b], spilled = params.filter(kind => kind > 125).length > 8 || params.filter(kind => kind < 126).length > 8;
    if (spilled) out.push(0x20, 0, 0x20, 3, 0x6a, 0x29, 3, 0, 0xa7, 0x21, 5);
    if (results[0] > 125) out.push(0x20, 0);
    let gp = 0, fp = 0, sp = 0;
    for (const kind of params) {
      if (kind > 125 && gp < 8) out.push(0x20, 0, ...load[kind], ...leb(8 * gp++));
      else if (kind < 126 && fp < 8) out.push(0x20, 6, ...load[kind], ...leb(16 * fp++));
      else out.push(0x20, 5, ...load[kind], ...leb(8 * sp++));
    }
    out.push(0x20, 1, 0x11, ...leb(2 + k), 0);
    const clear = [0x20, 6, 0x42, 0, 0x37, 3, 0, 0x20, 6, 0x42, 0, 0x37, 3, 8];
    if (results[0] === 127) out.push(0xad, 0x37, 3, 0);
    else if (results[0] === 126) out.push(0x37, 3, 0);
    else if (results[0] === 125) out.push(0x21, 7, ...clear, 0x20, 6, 0x20, 7, 0x38, 2, 0);
    else if (results[0] === 124) out.push(0x21, 8, ...clear, 0x20, 6, 0x20, 8, 0x39, 3, 0);
    out.push(0x0f);
    return out;
  });
  const count = signatures.types.length;
  const body = [3, 3, 127, 1, 125, 1, 124, 0x20, 0, 0x20, 2, 0x6a, 0x21, 6, 0x20, 1, 0x10, 0, 0x22, 4, 0x41, 0x7e, 0x46, 0x04, 0x40, 0x41, 0x7f, 0x41, 0, 0x44, 0, 0, 0, 0, 0, 0, 0, 0, 0x10, 2, 0x1a, 0x20, 1, 0x10, 0, 0x21, 4, 0x0b, 0x20, 4, 0x41, 0, 0x48, 0x04, 0x40, 0x20, 0, 0x20, 1, 0x20, 2, 0x20, 3, 0x10, 1, 0x0f, 0x0b,
    ...Array(count).fill([0x02, 0x40]).flat(), 0x20, 4, 0x0e, ...leb(count), ...Array.from({length: count}, (_, k) => leb(k)).flat(), ...leb(count - 1), ...cases, 0x0b];
  const bytes = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0,
    ...part(1, [...leb(types.length), ...types.flat()]),
    ...part(2, [5, ...text('a'), ...text('m'), 2, 3, 0, ...leb(65536), ...text('a'), ...text('t'), 1, 0x70, 0, 0, ...text('a'), ...text('c'), 0, 1, ...text('a'), ...text('o'), 0, 0, ...text('a'), ...text('y'), 0, ...leb(types.length - 1)]),
    ...part(3, [1, 0]),
    ...part(7, [1, ...text('f'), 0, 3]),
    ...part(10, [1, ...leb(body.length), ...body])]);
  const classify = target => {
    if (due?.() && pause) return -2;
    if (signatures.dynamic[target]) return -1;
    const fn = get.call(table, target);
    let entry = cache.get(target);
    if (!entry || entry.fn !== fn) {
      const index = fn && (/^[0-9]+$/.test(fn.name) ? Number(fn.name) : signatures.names[fn.name]), type = signatures.functions[index];
      entry = {fn, type: supported[type] ? type : -1};
      cache.set(target, entry);
    }
    return entry.type;
  };
  return new WebAssembly.Instance(new WebAssembly.Module(bytes), {a: {m: memory, t: table, c: classify, o: original, y: pause ?? (() => 0)}}).exports.f;
});