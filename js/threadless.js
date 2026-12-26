(() => {
  const W = WebAssembly;
  const cooperative64 = globalThis.document?.currentScript?.hasAttribute('data-cooperative64');
  if ((!cooperative64 && globalThis.crossOriginIsolated) || !W.Suspending || !W.promising) return;
  const { Instance, Module: Compiled } = W;
  const Shared = new W.Memory({ initial: 0, maximum: 0, shared: true }).buffer.constructor;
  globalThis.SharedArrayBuffer ??= Shared;
  const compile = W.compile, instantiate = W.instantiate;
  const patched = new WeakMap(), sources = new Map(), waiters = [];
  let direct = false, suspendable = false, busy = false, queued = false, timer = 0, slice = 0;
  let ids = 0;
  window.threadless = { bridge: (name, signature, build) => bridges.set(name, { signature, build }) };

  const leb = (b, i) => { let r = 0, s = 1, x; do { x = b[i++]; r += (x & 127) * s; s *= 128; } while (x & 128); return [r, i]; };
  const uleb = n => { const out = []; do { const x = n % 128; n = Math.floor(n / 128); out.push(n ? x | 128 : x); } while (n); return out; };
  const sleb = n => { const out = []; for (;;) { const x = n & 127; n >>= 7; if (!n && !(x & 64) || n === -1 && x & 64) return out.push(x), out; out.push(x | 128); } };
  const section = (id, body) => [id, ...uleb(body.length), ...body];
  const code = ops => { const bytes = [0, ...ops, 0x0b]; return [...uleb(bytes.length), ...bytes]; };
  const skip = (b, i) => { const [n, j] = leb(b, i); return j + n; };
  const limits = (b, i) => { const flags = b[i]; let j = leb(b, i + 1)[1]; if (flags & 1) j = leb(b, j)[1]; return j; };
  const kind = value => Object.prototype.toString.call(value).slice(20, -1);
  const mains = new WeakMap();
  const heap = owner => { const buffer = owner.memory.buffer; if (owner.view?.buffer !== buffer) owner.view = new Int32Array(buffer); return owner.view; };

  // Memory64 guests use inline atomic waits instead of Emscripten's futex
  // functions. A private table keeps all existing function indices stable.
  if (cooperative64) {
    const join = chunks => {
      const out = new Uint8Array(chunks.reduce((n,c)=>n+c.length,0));
      let pos=0;
      for(const chunk of chunks){ out.set(chunk,pos); pos+=chunk.length; }
      return out;
    };
    const wrap = (tag,data) => join([[tag],uleb(data.length),data]);
    const signature = [96,4,126,127,126,126,1,127];
    const field = [6,95,95,119,97,105,116];
    function rewrite(bytes, expected) {
      const result=[bytes.subarray(0,8)];
      let type,table,start,imported=0,seen=0;
      for(let i=8;i<bytes.length;){
        const tag=bytes[i++], [len,at]=leb(bytes,i);
        i=at+len;
        const [n,p]=leb(bytes,at);
        let data=bytes.subarray(at,i);
        if(tag===2){
          let j=p;
          for(let k=0;k<n;k++){
            j=skip(bytes,skip(bytes,j));
            const kind=bytes[j++];
            if(kind===0){imported++;j=leb(bytes,j)[1];}
            else if(kind===2)j=limits(bytes,j);
            else throw Error('Unsupported cooperative module import');
          }
        }
        if(tag===8)start=n;
        if(tag===1||tag===4||tag===7){
          if(tag===1)type=n;
          if(tag===4)table=n;
          const item=tag===1?signature:tag===4?[112,1,1,1]:[...field,1,...uleb(table)];
          data=join([uleb(n+1),bytes.subarray(p,i),item]);
        }
        if(tag===10){
          const bodies=[uleb(n)];
          let j=p;
          for(let k=0;k<n;k++){
            const [length,begin]=leb(bytes,j);
            const end=begin+length, chunks=[];
            let from=begin;
            // The data segment initializer runs synchronously before the
            // table can be populated. Instances are created serially.
            if(k+imported!==start)for(let x=begin;x<end-3;x++){
              if(bytes[x]!==254||bytes[x+1]!==1||bytes[x+2]!==2)continue;
              const [offset,next]=leb(bytes,x+3);
              const imm=uleb(offset);
              if(imm.at(-1)&64){imm[imm.length-1]|=128;imm.push(0);}
              chunks.push(bytes.subarray(from,x),[66,...imm,65,0,17,...uleb(type),...uleb(table)]);
              seen++;from=next;x=next-1;
            }
            chunks.push(bytes.subarray(from,end));
            const body=join(chunks);
            bodies.push(uleb(body.length),body);
            j=end;
          }
          data=join(bodies);
        }
        result.push(wrap(tag,data));
      }
      if(seen!==expected)throw Error('Unexpected Memory64 wait sites: '+seen);
      return W.compile(join(result));
    }
    const adapter = new Compiled(new Uint8Array([0,97,115,109,1,0,0,0,
      ...section(1,[1,...signature]),...section(2,[1,0,0,0,0]),...section(7,[1,0,0,0])]));
    const pendingWaits = new Set();
    let stopped=false;
    function stop(){
      stopped=true;
      for(const {words,index} of pendingWaits)Atomics.notify(words,index);
      pendingWaits.clear();
    }
    window.addEventListener('pagehide',stop,{once:true});
    function attach(instance,mem){
      const words=new Int32Array(mem.buffer);
      const wait=new W.Suspending((address,value,ns,offset)=>{
        if(stopped)throw Error('Guest stopped');
        const index=Number(address+offset)/4;
        const r=Atomics.waitAsync(words,index,value,ns<0n?Infinity:Number(ns)/1e6);
        const code=s=>s==='ok'?0:s==='not-equal'?1:2;
        if(!r.async)return code(r.value);
        const token={words,index};
        pendingWaits.add(token);
        return r.value.then(result=>{
          pendingWaits.delete(token);
          if(stopped)throw Error('Guest stopped');
          return code(result);
        });
      });
      instance.exports.__wait.set(0,new Instance(adapter,{'':{'':wait}}).exports['']);
      return instance;
    }
    let deadline=0;
    function yieldIfNeeded(){
      if(performance.now()<deadline)return;
      deadline=performance.now()+8;
      return globalThis.scheduler?.yield?.() ?? new Promise(resolve=>setTimeout(resolve,0));
    }
    function task(create){
      let closed=false;
      const scope={cooperative:window.threadless,postMessage(data){
        queueMicrotask(()=>{if(!closed)port.onmessage?.({data});});
      }};
      const port={
        postMessage(data){
          Promise.resolve().then(()=>!closed&&scope.onmessage({data})).catch(error=>{
            if(!closed)port.onerror?.({message:error.message,error});
          });
        },
        terminate(){
          closed=true;
          scope.dispose?.();
          scope.onmessage=port.onmessage=port.onerror=null;
        }
      };
      create(scope);
      return port;
    }
    window.threadless={rewrite,attach,task,yieldIfNeeded,stop};
    return;
  }

  function patch(source) {
    const b = source instanceof Uint8Array ? source : ArrayBuffer.isView(source) ? new Uint8Array(source.buffer, source.byteOffset, source.byteLength) : new Uint8Array(source);
    const parts = [];
    for (let i = 8; i < b.length;) { const [size, start] = leb(b, i + 1); parts.push({ id: b[i], head: i, start, end: start + size }); i = start + size; }
    const get = id => parts.find(part => part.id === id);
    const types = get(1), imports = get(2), functions = get(3), table = get(4), body = get(10);
    if (!types || !functions || !table || !body) return null;
    const signatures = [];
    for (let [n, i] = leb(b, types.start); n--;) {
      if (b[i] !== 0x60) return null;
      const [p, j] = leb(b, i + 1), [r, x] = leb(b, j + p);
      signatures.push([...b.subarray(j, j + p)].join() + ':' + [...b.subarray(x, x + r)].join());
      i = x + r;
    }
    let imported = 0, now = -1;
    const invokes = {}, calls = {}, text = (from, to) => new TextDecoder().decode(b.subarray(from, to));
    if (imports) {
      let [n, i] = leb(b, imports.start);
      while (n--) {
        const from = i, field = skip(b, i);
        i = skip(b, field);
        const k = b[i++];
        if (k === 0) {
          const [type, next] = leb(b, i), label = text(leb(b, field)[1], i - 1);
          if (label === 'emscripten_get_now') now = imported;
          if (label.startsWith('invoke_') && text(leb(b, from)[1], field) === 'env' && /^(12[4-7](,12[4-7])*)?:(12[4-7])?$/.test(signatures[type])) invokes[label] = signatures[type];
          calls[label] = signatures[type];
          imported++;
          i = next;
        } else if (k === 1) i = limits(b, i + 1); else if (k === 2) i = limits(b, i); else if (k === 3) i += 2; else i = leb(b, i + 1)[1];
      }
    }
    const typeIndex = [];
    for (let [n, i] = leb(b, functions.start); n--;) { const [t, j] = leb(b, i); typeIndex.push(t); i = j; }
    const bodies = [];
    for (let [n, i] = leb(b, body.start); n--;) { const [size, start] = leb(b, i); bodies.push([i, start, start + size]); i = start + size; }
    const found = {};
    const turns = window.threadless.turns ?? [], want = ['emscripten_futex_wait', 'emscripten_futex_wake', 'sched_yield', ...turns];
    for (const part of parts) {
      if (part.id || b[part.start] !== 4 || String.fromCharCode(...b.subarray(part.start + 1, part.start + 5)) !== 'name') continue;
      for (let i = part.start + 5; i < part.end;) {
        const [size, j] = leb(b, i + 1);
        if (b[i] === 1) for (let [n, k] = leb(b, j); n--;) {
          let index, length;
          [index, k] = leb(b, k); [length, k] = leb(b, k);
          const label = new TextDecoder().decode(b.subarray(k, k + length));
          if (want.includes(label)) found[label] = index - imported;
          k += length;
        }
        i = j + size;
      }
    }
    const contains = (k, pattern) => { const [, start, end] = bodies[k]; outer: for (let i = start; i < end - pattern.length; i++) { for (let j = 0; j < pattern.length; j++) if (b[i + j] !== pattern[j]) continue outer; return true; } return false; };
    const only = (signs, pattern) => { const hits = []; typeIndex.forEach((t, k) => { if (signs.includes(signatures[t]) && contains(k, pattern)) hits.push(k); }); return hits.length === 1 ? hits[0] : undefined; };
    const wait = found.emscripten_futex_wait ?? only(['127,127,124:127', '126,127,124:127'], [0xfe, 1, 2]);
    const wake = found.emscripten_futex_wake ?? only(['127,127:127', '126,127:127'], [0xfe, 0, 2]);
    if (wait === undefined || wake === undefined) return null;
    const waitType = typeIndex[wait], wakeType = typeIndex[wake];
    const pointer = signatures[waitType].split(',')[0];
    // Some Emscripten builds discard the wake count in the function itself.
    // Call the same table entry and drop its result for the void signature.
    const voidWake = signatures[wakeType] === pointer + ',127:';
    const wakeCallType = voidWake ? signatures.indexOf(pointer + ',127:127') : wakeType;
    if (signatures[waitType] !== pointer + ',127,124:127' || signatures[wakeCallType] !== pointer + ',127:127') return null;
    const at = leb(b, table.start)[1], flags = b[at + 1];
    if (b[at] !== 0x70) return null;
    const place = flags & 4 ? 0x42 : 0x41;
    const [min, j] = leb(b, at + 2);
    let tail = j, max = Infinity;
    if (flags & 1) [max, tail] = leb(b, j);
    const resized = section(4, [...b.subarray(table.start, at + 1), flags, ...uleb(min), ...(flags & 1 ? uleb(Math.max(max, min + 4)) : []), ...b.subarray(tail, table.end)]);
    const replace = new Map([
      [wait, code([0x20, 0, 0x20, 1, 0x20, 2, place, ...sleb(min), 0x11, ...uleb(waitType), 0])],
      [wake, code([0x20, 0, 0x20, 1, place, ...sleb(min + 1), 0x11, ...uleb(wakeCallType), 0, ...(voidWake ? [0x1a] : [])])],
    ]);
    const callsIn = k => { const [, start, end] = bodies[k], out = new Set(); for (let i = start; i < end - 1; i++) if (b[i] === 0x10) out.add(leb(b, i + 1)[0]); return out; };
    const yielding = () => {
      if (now < 0) return;
      const near = callsIn(wait), hits = [];
      typeIndex.forEach((t, k) => {
        const [, start, end] = bodies[k];
        if (signatures[t] !== ':127' || end - start > 24 || b[start] !== 0 || b[start + 1] !== 0x10) return;
        const [first, i] = leb(b, start + 2);
        if (first !== now || b[i] !== 0x10) return;
        if (near.has(leb(b, i + 1)[0])) hits.push(k);
      });
      return hits.length === 1 ? hits[0] : undefined;
    };
    const yields = found.sched_yield ?? yielding();
    if (yields !== undefined && signatures[typeIndex[yields]] === ':127') replace.set(yields, code([...(pointer === '126' ? [0x42] : [0x41]), ...sleb(-1), 0x41, 0, 0x44, 0, 0, 0, 0, 0, 0, 0, 0, place, ...sleb(min), 0x11, ...uleb(waitType), 0, 0x1a, 0x41, 0]));
    const asking = signatures.indexOf(':127');
    if (asking >= 0) for (const name of turns) {
      const k = found[name];
      if (!(k >= 0) || replace.has(k)) continue;
      const [, start, end] = bodies[k];
      let [n, i] = leb(b, start);
      while (n--) i = leb(b, i)[1] + 1;
      const ask = [place, ...sleb(min + 3), 0x11, ...uleb(asking), 0, 0x04, 0x40, pointer === '126' ? 0x42 : 0x41, ...sleb(-1), 0x41, 0, 0x44, 0, 0, 0, 0, 0, 0, 0, 0, place, ...sleb(min), 0x11, ...uleb(waitType), 0, 0x1a, 0x0b];
      replace.set(k, [...uleb(end - start + ask.length), ...b.subarray(start, i), ...ask, ...b.subarray(i, end)]);
    }
    const pieces = [];
    let from = body.start;
    bodies.forEach(([head, , end], k) => { if (replace.has(k)) { pieces.push(b.subarray(from, head), new Uint8Array(replace.get(k))); from = end; } });
    pieces.push(b.subarray(from, body.end));
    const chunks = [b.subarray(0, 8)];
    for (const part of parts) {
      if (part.id === 4) chunks.push(new Uint8Array(resized));
      else if (part.id === 10) chunks.push(new Uint8Array([10, ...uleb(pieces.reduce((n, piece) => n + piece.length, 0))]), ...pieces);
      else chunks.push(b.subarray(part.head, part.end));
    }
    const out = new Uint8Array(chunks.reduce((n, chunk) => n + chunk.length, 0));
    let offset = 0;
    for (const chunk of chunks) { out.set(chunk, offset); offset += chunk.length; }
    const proxies = {}, exported = get(7);
    if (exported) for (let [n, i] = leb(b, exported.start); n--;) {
      const [length, j] = leb(b, i), label = new TextDecoder().decode(b.subarray(j, j + length)), [index, k] = leb(b, j + length + 1);
      if (b[j + length] === 0 && /^_emscripten_run_(js_on_main_thread|on_main_thread_js|in_main_runtime_thread_js)$/.test(label) && index >= imported) proxies[label] = signatures[typeIndex[index - imported]];
      i = k;
    }
    return { bytes: out, slot: min, pointer: Number(pointer), proxies, invokes, calls, wide: place === 0x42 };
  }
  const channel = new MessageChannel();
  channel.port1.onmessage = () => { queued = false; slice = performance.now() + 8; pick(); };
  const schedule = () => { if (!queued) { queued = true; channel.port2.postMessage(0); } };
  const next = () => { if (!busy) performance.now() < slice ? pick() : schedule(); };
  function pick() {
    if (busy) return;
    const now = performance.now();
    let soonest = Infinity;
    for (let k = 0; k < waiters.length; k++) {
      const w = waiters[k], changed = w.woken || Atomics.load(heap(w.owner), w.address / 4) !== w.value, late = now >= w.until;
      if (changed || late || now - w.since > 100) {
        waiters.splice(k, 1);
        busy = true;
        w.resolve(changed || !late ? 0 : -73);
        return;
      }
      soonest = Math.min(soonest, w.until, w.since + 100);
    }
    clearTimeout(timer);
    if (waiters.length) timer = setTimeout(schedule, Math.max(0, Math.min(4, soonest - now)));
  }

  function hold(address, value, ms, owner) {
    if (address === -1) return 0;
    if (Atomics.load(heap(owner), address / 4) !== value) return -6;
    return -73;
  }
  function wait(address, value, ms, owner) {
    if (address === -1) {
      suspendable = busy = false;
      const now = performance.now();
      return new Promise(resolve => { waiters.push({ address, owner, since: now, until: now, resolve, woken: true }); next(); });
    }
    if (Atomics.load(heap(owner), address / 4) !== value) return direct = true, -6;
    suspendable = busy = false;
    const since = performance.now();
    return new Promise(resolve => { waiters.push({ address, value, owner, since, until: since + ms, resolve, woken: false }); next(); });
  }
  function wake(address, count, owner) {
    let woken = 0;
    for (const w of waiters) if (w.address === address && w.owner.memory === owner.memory && !w.woken && woken < count) { w.woken = true; woken++; }
    woken += Atomics.notify(heap(owner), address / 4, count);
    if (woken) schedule();
    return woken;
  }
  const helperBytes = p => new Uint8Array([
    0, 97, 115, 109, 1, 0, 0, 0,
    ...section(1, [6, 0x60, 3, p, 127, 124, 1, 127, 0x60, 2, p, 127, 1, 127, 0x60, 0, 0, 0x60, 1, p, 1, p, 0x60, 1, p, 0, 0x60, 0, 1, 127]),
    ...section(2, [6, 1, 116, 1, 119, 0, 0, 1, 116, 1, 110, 0, 1, 1, 116, 1, 114, 0, 2, 1, 116, 1, 100, 0, 2, 1, 116, 1, 99, 0, 5, 1, 116, 1, 115, 0, 0]),
    ...section(3, [5, 0, 1, 3, 4, 2]),
    ...section(4, [1, 0x70, 0, 1]),
    ...section(7, [6, 1, 119, 0, 6, 1, 110, 0, 7, 1, 97, 0, 8, 1, 98, 0, 9, 1, 118, 0, 10, 1, 116, 1, 0]),
    ...section(10, [5,
      ...code([0x10, 4, 0x04, 0x7f, 0x20, 0, 0x20, 1, 0x20, 2, 0x10, 0, 0x10, 2, 0x05, 0x20, 0, 0x20, 1, 0x20, 2, 0x10, 5, 0x0b]),
      ...code([0x20, 0, 0x20, 1, 0x10, 1]),
      ...code([0x20, 0, 0x41, 0, 0x11, 3, 0, 0x10, 3]),
      ...code([0x20, 0, 0x41, 0, 0x11, 4, 0, 0x10, 3]),
      ...code([0x41, 0, 0x11, 2, 0, 0x10, 3]),
    ]),
  ]);
  const helperModules = {}, runners = {};
  let started = 0;
  const resume = () => { if (direct) direct = false; else { suspendable = true; started = performance.now(); } }, done = () => { suspendable = false; }, can = () => suspendable ? 1 : 0;
  const due = () => suspendable && performance.now() - started > 8;
  const spot = a => typeof a === 'bigint' ? Number(a) : a === -1 ? a : a >>> 0;
  const helperFor = (owner, p) => new Instance(helperModules[p] ??= new Compiled(helperBytes(p)), { t: {
    w: new W.Suspending((a, v, ms) => wait(spot(a), v, ms, owner)),
    n: (a, count) => wake(spot(a), count, owner),
    r: resume, d: done, c: can,
    s: (a, v, ms) => hold(spot(a), v, ms, owner),
  } }).exports;
  const runner = p => runners[p] ??= (h => ({ t: h.t, a: W.promising(h.a), b: W.promising(h.b), v: W.promising(h.v) }))(helperFor({}, p));

  // A port with its own frame loop can park its main WebAssembly call during
  // a condition-variable wait, letting cooperative workers make progress.
  window.threadless.promising = fn => {
    const run = W.promising(fn);
    return async (...args) => {
      suspendable = true;
      started = performance.now();
      let promise;
      try { promise = run(...args); } finally { suspendable = false; }
      try {
        return await promise;
      } finally {
        suspendable = busy = false;
        next();
      }
    };
  };

  function enter(fn, arg, type, p) {
    const run = runner(p);
    run.t.set(0, fn);
    suspendable = true;
    started = performance.now();
    let promise;
    try { promise = run[type](arg); } finally { suspendable = false; }
    return promise.finally(() => { busy = false; next(); });
  }
  const shield = fn => function (...args) { const outer = suspendable; suspendable = false; const value = fn.apply(this, args); suspendable = outer; return value; };
  const report = error => { if (error !== 'unwind' && error?.name !== 'ExitStatus') console.error(error); };
  const primary = () => ({ primary: true });
  const listOf = text => text ? text.split(',').map(Number) : [];
  const label = text => [...uleb(text.length), ...new TextEncoder().encode(text)];
  const typeOf = signature => { const [params, results] = signature.split(':').map(listOf); return [0x60, params.length, ...params, results.length, ...results]; };
  const wasmFunction = (signature, fn) => {
    const bytes = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, ...section(1, [1, ...typeOf(signature)]), ...section(2, [1, 1, 101, 1, 102, 0, 0]), ...section(7, [1, 1, 102, 0, 0])]);
    return new Instance(new Compiled(bytes), { e: { f: fn } }).exports.f;
  };
  function stubs(signatures) {
    const bodies = signatures.flatMap((signature, k) => code([...listOf(signature.split(':')[0]).flatMap((_, i) => [0x20, ...uleb(i)]), 0x41, ...sleb(k), 0x11, ...uleb(k), 0]));
    const slots = new W.Table({ element: 'anyfunc', initial: signatures.length });
    const exports = new Instance(new Compiled(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0,
      ...section(1, [...uleb(signatures.length), ...signatures.flatMap(typeOf)]),
      ...section(2, [1, ...label('t'), ...label('t'), 1, 0x70, 0, ...uleb(signatures.length)]),
      ...section(3, [...uleb(signatures.length), ...signatures.flatMap((_, k) => uleb(k))]),
      ...section(7, [...uleb(signatures.length), ...signatures.flatMap((_, k) => [...label(String(k)), 0, ...uleb(k)])]),
      ...section(10, [...uleb(signatures.length), ...bodies])])), { t: { t: slots } }).exports;
    return { slots, functions: signatures.map((_, k) => exports[k]) };
  }
  const zero = { 127: [0x41, 0], 126: [0x42, 0], 125: [0x43, 0, 0, 0, 0], 124: [0x44, 0, 0, 0, 0, 0, 0, 0, 0] };
  function invokers(invokes, p) {
    const names = Object.keys(invokes), types = [[0x60, 1, 0x6f, 0], [0x60, 0, 1, p], [0x60, 2, 0x6f, p, 0]], bodies = [];
    names.forEach((name, k) => {
      const [params, results] = invokes[name].split(':').map(listOf), sp = params.length;
      types.push(typeOf(invokes[name]), [0x60, params.length - 1, ...params.slice(1), results.length, ...results]);
      const index = params[0] === 126 ? [0x20, 0, 0xa7] : [0x20, 0];
      const args = params.slice(1).flatMap((_, i) => [0x20, ...uleb(i + 1)]);
      const ops = [1, 1, p, 0x10, 0, 0x21, ...uleb(sp), 0x06, results.length ? results[0] : 0x40, ...args, ...index, 0x11, ...uleb(4 + 2 * k), 0, 0x07, 0, 0x20, ...uleb(sp), 0x10, 1, ...(results.length ? zero[results[0]] : []), 0x0b, 0x0b];
      bodies.push(...uleb(ops.length), ...ops);
    });
    return new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0,
      ...section(1, [...uleb(types.length), ...types.flat()]),
      ...section(2, [4, ...label('t'), ...label('g'), 4, 0, 0, ...label('t'), ...label('s'), 0, 1, ...label('t'), ...label('f'), 0, 2, ...label('t'), ...label('t'), 1, 0x70, 0, 0]),
      ...section(3, [...uleb(names.length), ...names.flatMap((_, k) => uleb(3 + 2 * k))]),
      ...section(7, [...uleb(names.length), ...names.flatMap((name, k) => [...label(name), 0, ...uleb(2 + k)])]),
      ...section(10, [...uleb(names.length), ...bodies])]);
  }
  const bridges = new Map();
  const leave = () => { suspendable = busy = false; next(); }, back = () => { direct = false; suspendable = true; started = performance.now(); };
  function pausing(signature, call) {
    const [params, results] = signature.split(':').map(listOf), n = params.length;
    const ops = [1, 1, 127, 0x10, 1, 0x21, ...uleb(n), 0x10, 2, ...params.flatMap((_, i) => [0x20, ...uleb(i)]), 0x10, 0, 0x20, ...uleb(n), 0x04, 0x40, 0x10, 3, 0x0b, 0x0b];
    return new Instance(new Compiled(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0,
      ...section(1, [3, ...typeOf(signature), 0x60, 0, 1, 127, 0x60, 0, 0]),
      ...section(2, [4, ...['f', 'c', 'l', 'b'].flatMap((name, k) => [...label('e'), ...label(name), 0, [0, 1, 2, 2][k]])]),
      ...section(3, [1, 0]), ...section(7, [1, ...label('g'), 0, 4]), ...section(10, [1, ...uleb(ops.length), ...ops])])), { e: { f: call, c: can, l: leave, b: back } }).exports.g;
  }
  function guard(module, imports, owner) {
    const info = patched.get(module);
    if (!info || !imports) return imports;
    const exported = new Set(Compiled.exports(module).map(entry => entry.name)), env = imports.env ?? {}, late = [];
    if (W.JSTag && (exported.has('emscripten_stack_get_current') || exported.has('stackSave')) && (exported.has('_emscripten_stack_restore') || exported.has('stackRestore')))
      for (const name in info.invokes) if (typeof env[name] === 'function') late.push({ name, signature: info.invokes[name] });
    for (const [name, bridge] of bridges) if (typeof env[name] === 'function') late.push({ name, ...bridge });
    const helpers = {};
    if (late.length) {
      const { slots, functions } = stubs(late.map(item => item.signature));
      late.forEach((item, k) => { helpers[item.name] = functions[k]; item.slot = k; });
      owner.late = { slots, late };
    }
    const wrapped = new Map();
    const wrap = (key, value) => {
      if (value instanceof W.Suspending && info.calls[key]) {
        if (!wrapped.has(value)) wrapped.set(value, pausing(info.calls[key], value));
        return wrapped.get(value);
      }
      if (typeof value !== 'function' || /^\d+$/.test(value.name) && /\[native code\]/.test(Function.prototype.toString.call(value))) return value;
      if (!wrapped.has(value)) {
        const safe = shield(value);
        wrapped.set(value, key === 'emscripten_set_main_loop' ? (func, ...rest) => { owner.loop = Number(func); return safe(func, ...rest); } : safe);
      }
      return wrapped.get(value);
    };
    const fields = new Map();
    return new Proxy(imports, { get(target, name) {
      const value = target[name];
      if (!value || typeof value !== 'object') return value;
      if (!fields.has(value)) fields.set(value, new Proxy(value, { get: (object, key) => name === 'env' && helpers[key] || wrap(key, object[key]) }));
      return fields.get(value);
    } });
  }
  function bind(late, instance, imports, info, table, owner, own) {
    const exports = instance.exports, env = imports.env, { slot, pointer, invokes } = info;
    const save = exports.emscripten_stack_get_current ?? exports.stackSave, restore = exports._emscripten_stack_restore ?? exports.stackRestore;
    let invoking, pending;
    for (const item of late.late) {
      if (item.build) { late.slots.set(item.slot, item.build({ table, memory: owner.memory, win: owner.win ?? window, original: shield(env[item.name]), exports, due, pause: own.w })); continue; }
      if (!invoking) {
        const names = Object.keys(invokes).filter(name => typeof env[name] === 'function'), first = listOf(invokes[names[0]].split(':')[0])[0], original = env[names[0]];
        table.set(slot + 2, wasmFunction(':', () => { throw pending; }));
        const fail = (error, sp) => { restore(sp); pending = error; try { original(first === 126 ? BigInt(slot + 2) : slot + 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); } finally { pending = undefined; } };
        info.invoking ??= new Compiled(invokers(Object.fromEntries(names.map(name => [name, invokes[name]])), pointer));
        invoking = new Instance(info.invoking, { t: { g: W.JSTag, s: save, f: fail, t: table } }).exports;
      }
      late.slots.set(item.slot, invoking[item.name]);
    }
  }
  function adapt(instance, module, imports, owner) {
    const info = patched.get(module);
    if (!info) return instance;
    const { slot, pointer, proxies, wide } = info, index = value => wide ? BigInt(value) : value;
    const exports = instance.exports, values = Object.values(exports);
    const table = values.find(value => kind(value) === 'Table');
    owner.memory ??= Object.values(imports?.env ?? {}).find(value => kind(value) === 'Memory') ?? values.find(value => kind(value) === 'Memory');
    if (Number(table.grow(index(4))) !== slot) throw Error('Unexpected thread table');
    const own = helperFor(owner, pointer), late = owner.late;
    owner.late = undefined;
    table.set(index(slot), own.w);
    table.set(index(slot + 1), own.n);
    if (window.threadless.turns) table.set(index(slot + 3), wasmFunction(':127', () => due() ? 1 : 0));
    if (owner.primary) mains.set(owner.memory, imports);
    if (late) bind(late, instance, imports, info, table, owner, own);
    const get = Object.getPrototypeOf(table).get, wrappers = new Map();
    table.get = function (index) {
      const at = Number(index), fn = get.call(this, index);
      if (wrappers.has(at)) return wrappers.get(at);
      if (at === owner.loop) wrappers.set(at, () => {
        if (owner.looping) return;
        owner.looping = true;
        enter(fn, 0, 'v', pointer).catch(report).finally(() => { owner.looping = false; });
      });
      else if (at === owner.entry) wrappers.set(at, (arg, ...rest) => {
        if (owner.entry !== at) return fn(arg, ...rest);
        owner.entry = undefined;
        owner.win.noExitRuntime = true;
        enter(fn, arg, 'a', pointer).then(value => enter(exports._emscripten_thread_exit, value, 'b', pointer)).catch(report);
        throw 'unwind';
      });
      return wrappers.get(at) ?? fn;
    };
    if (owner.primary) return instance;
    const main = mains.get(owner.memory);
    const local = { ...exports }, receive = main?.env?._emscripten_receive_on_main_thread_js;
    const native = (name, fn) => wasmFunction(proxies[name], fn);
    if (proxies._emscripten_run_in_main_runtime_thread_js) local._emscripten_run_in_main_runtime_thread_js = native('_emscripten_run_in_main_runtime_thread_js', main.env.emscripten_receive_on_main_thread_js);
    if (proxies._emscripten_run_js_on_main_thread) local._emscripten_run_js_on_main_thread = native('_emscripten_run_js_on_main_thread', (index, code, count, args) => receive(index, code, exports.pthread_self(), count, args));
    if (proxies._emscripten_run_on_main_thread_js) local._emscripten_run_on_main_thread_js = native('_emscripten_run_on_main_thread_js', (index, count, args) => receive(index, exports.pthread_self(), count, args));
    return Object.create(Object.getPrototypeOf(instance), { exports: { value: local } });
  }
  const bytesOf = async source => (await source).arrayBuffer();
  W.compile = async source => {
    const out = patch(source);
    const module = await compile(out ? out.bytes : source);
    if (out) patched.set(module, { slot: out.slot, pointer: out.pointer, proxies: out.proxies, invokes: out.invokes, calls: out.calls, wide: out.wide });
    return module;
  };
  W.instantiate = async (source, imports) => {
    const owner = primary();
    if (source instanceof Compiled) return adapt(await instantiate(source, guard(source, imports, owner)), source, imports, owner);
    const module = await W.compile(source);
    return { module, instance: adapt(await instantiate(module, guard(module, imports, owner)), module, imports, owner) };
  };
  W.compileStreaming = async source => W.compile(await bytesOf(source));
  W.instantiateStreaming = async (source, imports) => W.instantiate(await bytesOf(source), imports);
  W.Instance = function (module, imports) { const owner = primary(); return adapt(new Instance(module, guard(module, imports, owner)), module, imports, owner); };
  W.Instance.prototype = Instance.prototype;
  const notify = Atomics.notify;
  Atomics.notify = (...args) => { const woken = notify(...args); schedule(); return woken; };

  const tasks = [], mail = new MessageChannel();
  mail.port1.onmessage = () => { for (const task of tasks.splice(0)) try { task(); } catch (error) { setTimeout(() => { throw error; }); } };
  const post = task => { tasks.push(task); if (tasks.length === 1) mail.port2.postMessage(0); };
  const source = url => {
    url = new URL(url, document.baseURI).href;
    if (!sources.has(url)) {
      const request = new XMLHttpRequest();
      request.open('GET', url, false);
      request.send();
      if (request.status && request.status !== 200) throw Error('Missing thread script');
      sources.set(url, request.responseText + '\n//# sourceURL=' + url);
    }
    return sources.get(url);
  };

  class Thread {
    constructor(url, options) {
      this.id = ++ids;
      this.ready = new Promise(resolve => this.loaded = resolve);
      const frame = this.frame = document.createElement('iframe');
      frame.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none';
      frame.tabIndex = -1;
      frame.setAttribute('aria-hidden', 'true');
      document.documentElement.appendChild(frame);
      const thread = this, win = this.win = frame.contentWindow, realm = win.WebAssembly;
      const run = text => { const script = win.document.createElement('script'); script.textContent = text; win.document.head.appendChild(script); script.remove(); };
      this.onmessage = this.onerror = null;
      this.listeners = {};
      win.name = options?.name || 'em-pthread';
      win.WorkerGlobalScope = function () {};
      win.SharedArrayBuffer ??= Shared;
      win.importScripts = (...urls) => { for (const url of urls) run(source(url)); };
      win.postMessage = data => {
        // Asynchronous Emscripten workers announce readiness after instantiation.
        if (data?.cmd === 'loaded') this.loaded();
        this.emit('message', { data, target: this });
      };
      win.close = () => {};
      win.fetch = (...args) => fetch(...args);
      win.XMLHttpRequest = class extends XMLHttpRequest {
        open(method, url, async = true, ...rest) { this.sync = !async; this.kind = ''; this.data = undefined; return super.open(method, url, async, ...rest); }
        get responseType() { return this.sync ? this.kind : super.responseType; }
        set responseType(type) {
          if (!this.sync) { super.responseType = type; return; }
          this.kind = type;
          if (type === 'arraybuffer' || type === 'blob') this.overrideMimeType('text/plain; charset=x-user-defined');
        }
        get response() {
          if (!this.sync || !this.kind || this.kind === 'text' || this.readyState !== 4) return super.response;
          if (this.data !== undefined) return this.data;
          const text = super.responseText;
          if (this.kind === 'json') { try { return this.data = JSON.parse(text); } catch { return this.data = null; } }
          if (this.kind === 'document') return this.data = super.responseXML;
          const bytes = new Uint8Array(text.length);
          for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
          return this.data = this.kind === 'blob' ? new Blob([bytes]) : bytes.buffer;
        }
      };
      win.addEventListener('error', event => this.emit('error', event));
      const RInstance = realm.Instance, rinstantiate = realm.instantiate, rnotify = win.Atomics.notify;
      for (const name of ['Module', 'Memory', 'Table', 'Global', 'Tag']) if (W[name]) realm[name] = W[name];
      for (const name of ['OffscreenCanvas', 'WebGLRenderingContext', 'WebGL2RenderingContext', 'ImageBitmap', 'OffscreenCanvasRenderingContext2D']) if (window[name]) win[name] = window[name];
      realm.Instance = function (module, imports) { const instance = adapt(new RInstance(module, guard(module, imports, thread)), module, imports, thread); thread.loaded(); return instance; };
      realm.Instance.prototype = RInstance.prototype;
      realm.instantiate = async (module, imports) => {
        const result = await rinstantiate(module, guard(module, imports, thread));
        post(thread.loaded);
        return result.instance ? { module: result.module, instance: adapt(result.instance, result.module, imports, thread) } : adapt(result, module, imports, thread);
      };
      const instantiateWasm = (imports, receive) => {
        realm.instantiate(this.module, imports).then(instance => { receive(instance, this.module); this.loaded(); }, error => console.error(error));
        return {};
      };
      const hook = object => { if (object && Object.getOwnPropertyDescriptor(object, 'instantiateWasm')?.get !== hooked) Object.defineProperty(object, 'instantiateWasm', { enumerable: true, configurable: true, get: hooked, set() {} }); return object; };
      const hooked = () => instantiateWasm;
      let shared = hook({});
      Object.defineProperty(win, 'Module', { configurable: true, get: () => shared, set: value => { shared = hook(value); } });
      win.Atomics.notify = (...args) => { const woken = rnotify(...args); schedule(); return woken; };
      run(source(url));
    }
    postMessage(data) {
      if (data && 'start_routine' in data) {
        this.entry = Number(data.start_routine);
        const mirror = this.win.wasmTableMirror;
        if (Array.isArray(mirror)) delete mirror[this.entry];
      }
      const deliver = () => post(() => this.win.onmessage?.({ data }));
      if (data?.wasmModule) { this.module = data.wasmModule; deliver(); } else this.ready.then(deliver);
    }
    emit(type, event) { post(() => { this['on' + type]?.(event); for (const listener of this.listeners[type] ?? []) typeof listener === 'function' ? listener.call(this, event) : listener.handleEvent(event); }); }
    addEventListener(type, listener) { (this.listeners[type] ??= new Set()).add(listener); }
    removeEventListener(type, listener) { this.listeners[type]?.delete(listener); }
    terminate() { this.frame.remove(); }
  }
  const Native = window.Worker;
  window.Worker = function (url, options) {
    if (String(options?.name ?? '').startsWith('em-pthread') || /\.worker\.js(\?|$)/.test(String(url))) return new Thread(url, options);
    return new Native(url, options);
  };
  window.Worker.prototype = Native.prototype;
})();
