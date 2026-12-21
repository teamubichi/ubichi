// Recompiled Android engines have guest spin waits that poll clock_gettime.
// Yield from Wasm itself so no JavaScript callback remains on the JSPI stack.
(() => {
  if (!window.threadless) return;
  const leb = n => { const bytes = []; do { const b = n & 127; n >>>= 7; bytes.push(n ? b | 128 : b); } while (n); return bytes; };
  const section = (id, bytes) => [id, ...leb(bytes.length), ...bytes];
  const label = s => [s.length, ...new TextEncoder().encode(s)];
  threadless.bridge('clock_time_get', '127,126,127:127', ({original, due, pause}) => {
    const ops = [0,
      0x10, 1, 0x04, 0x40,
      0x41, 0x7f, 0x41, 0, 0x44, 0, 0, 0, 0, 0, 0, 0, 0,
      0x10, 2, 0x1a, 0x0b,
      0x20, 0, 0x20, 1, 0x20, 2, 0x10, 0, 0x0b];
    const bytes = new Uint8Array([0,97,115,109,1,0,0,0,
      ...section(1, [3, 0x60,3,127,126,127,1,127, 0x60,0,1,127, 0x60,3,127,127,124,1,127]),
      ...section(2, [3, ...label('t'),...label('f'),0,0, ...label('t'),...label('d'),0,1, ...label('t'),...label('p'),0,2]),
      ...section(3, [1,0]),
      ...section(7, [1,...label('f'),0,3]),
      ...section(10, [1,...leb(ops.length),...ops])]);
    return new WebAssembly.Instance(new WebAssembly.Module(bytes), {t:{f:original,d:due,p:pause}}).exports.f;
  });
})();
