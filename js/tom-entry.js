// Native SDL threads enter guest code through an EM_ASM callback. JSPI must
// suspend at that boundary before re-entering Wasm, so semaphore waits yield.
(() => {
  if(!window.threadless)return;
  const u=n=>{const b=[];do{const x=n&127;n>>>=7;b.push(n?x|128:x);}while(n);return b;};
  const section=(n,b)=>[n,...u(b.length),...b],label=s=>[s.length,...new TextEncoder().encode(s)];
  threadless.bridge('emscripten_asm_const_double','127,127,127:124',({original,exports,memory})=>{
    const call=threadless.promising(exports.rt_call8);
    const fn=new WebAssembly.Suspending(async(code,sig,at)=>{
      if(code!==975268)return original(code,sig,at);
      const d=new DataView(memory.buffer),a=[];
      for(let t;(t=d.getUint8(sig++));){const wide=t!==105&&t!==112;if(wide&&at%8)at+=4;a.push(t===112?d.getUint32(at,true):t===106?d.getBigInt64(at,true):t===105?d.getInt32(at,true):d.getFloat64(at,true));at+=wide?8:4;}
      try{return Number(BigInt.asUintN(32,await call(a[0],...a.slice(1,9).map(BigInt))));}
      catch(e){if(e==='fiber-recycle')return -2;if(e==='unwind'||e?.name==='ExitStatus')throw e;console.error('Guest thread:',e);return -1;}
    });
    const ops=[0,32,0,32,1,32,2,16,0,11];
    const bytes=new Uint8Array([0,97,115,109,1,0,0,0,...section(1,[1,96,3,127,127,127,1,124]),...section(2,[1,...label('t'),...label('f'),0,0]),...section(3,[1,0]),...section(7,[1,...label('f'),0,1]),...section(10,[1,...u(ops.length),...ops])]);
    return new WebAssembly.Instance(new WebAssembly.Module(bytes),{t:{f:fn}}).exports.f;
  });
})();
