// A file-URL page cannot transfer SharedArrayBuffers to an AudioWorklet.
// Keep the audio ring in this realm and use the browser's audio callback.
(() => {
  if (crossOriginIsolated || !window.AudioOut) return;
  AudioOut.start = async Mod => {
    const ctx = new AudioContext({latencyHint:'interactive'});
    const node = ctx.createScriptProcessor(2048, 2, 2);
    const threaded = !!Mod._sl_out_attach;
    const pointer = threaded ? Mod._sl_out_attach(ctx.sampleRate) >>> 0 : 0;
    const capacity = threaded ? Mod._sl_out_ring_frames() : 2048;
    if (!threaded) Mod._sl_set_rate(ctx.sampleRate);
    const buffer = threaded ? 0 : Mod._malloc(2048 * 8);
    const routed = new WeakSet();
    let muted = false, gain = 0, heartbeat = performance.now();
    node.onaudioprocess = event => {
      const left = event.outputBuffer.getChannelData(0), right = event.outputBuffer.getChannelData(1);
      const inputL = event.inputBuffer.getChannelData(0), inputR = event.inputBuffer.getChannelData(1);
      const frozen = performance.now() - heartbeat > 250;
      if (!threaded && !frozen) Mod._sl_render(buffer, left.length);
      const memory = Mod.heap().buffer;
      const control = threaded ? new Int32Array(memory, pointer, 4) : null;
      const samples = new Float32Array(memory, threaded ? pointer + 16 : buffer, capacity * 2);
      const written = control ? Atomics.load(control, 0) : left.length;
      let read = control ? Atomics.load(control, 1) : 0;
      if (frozen) read = written;
      for (let i = 0; i < left.length; i++) {
        gain += ((muted || frozen ? 0 : 1) - gain) * 0.004;
        let l = 0, r = 0;
        if ((written - read | 0) > 0) {
          const at = (read >>> 0) % capacity * 2;
          l = samples[at]; r = samples[at + 1]; read = read + 1 | 0;
        }
        left[i] = (l + inputL[i]) * gain;
        right[i] = (r + inputR[i]) * gain;
      }
      if (control) Atomics.store(control, 1, read);
    };
    node.connect(ctx.destination);
    await ctx.resume();
    return {
      ctx, node,
      pump() { heartbeat = performance.now(); },
      route(element) {
        if (!element || routed.has(element)) return;
        routed.add(element);
        ctx.createMediaElementSource(element).connect(node);
      },
      setMuted(value) { muted = !!value; },
      isMuted() { return muted; }
    };
  };
})();
