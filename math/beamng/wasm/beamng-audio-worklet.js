/**
 * WebAudio AudioWorklet consumer for BeamNG.drive's lock-free Win64 WASAPI SPSC ring
 * (`BNG_AUDIO_RING_VA = 0x0a0a_0000` inside shared `memory64`).
 */

const AUD_MAGIC = 0x42415544; // "BAUD"

class BeamngWasapiProcessor extends (globalThis.AudioWorkletProcessor || class { port = {}; }) {
	constructor() {
		super();
		this.memory = null;
		this.ringOffset = 0x0a0a0000;
		this.cachedBuf = null;
		this.hdrU32 = null;
		this.samplesF32 = null;
		this.gain = 1.0;

		this.port.onmessage = (ev) => {
			const msg = ev.data;
			if (!msg || typeof msg !== "object") return;
			if (msg.type === "init" && msg.memory) {
				this.memory = msg.memory;
				if (typeof msg.ringOffset === "number") this.ringOffset = msg.ringOffset;
				this.refreshViews();
			} else if (msg.type === "volume" && typeof msg.gain === "number") {
				this.gain = Math.max(0, Math.min(2, msg.gain));
			}
		};
	}

	refreshViews() {
		if (!this.memory) return false;
		const buf = this.memory.buffer;
		if (buf !== this.cachedBuf) {
			this.cachedBuf = buf;
			this.hdrU32 = new Uint32Array(buf, this.ringOffset, 8);
			this.samplesF32 = new Float32Array(buf, this.ringOffset + 64, 32768 * 2);
		}
		return true;
	}

	process(_inputs, outputs) {
		const out = outputs[0];
		if (!out || out.length === 0) return true;
		const outL = out[0];
		const outR = out.length > 1 ? out[1] : out[0];
		const frames = outL.length;

		if (!this.refreshViews() || !this.hdrU32 || !this.samplesF32) {
			outL.fill(0);
			if (outR !== outL) outR.fill(0);
			return true;
		}

		const hdr = this.hdrU32;
		if (Atomics.load(hdr, 0) !== AUD_MAGIC || Atomics.load(hdr, 6) === 0) {
			outL.fill(0);
			if (outR !== outL) outR.fill(0);
			return true;
		}

		const cap = Atomics.load(hdr, 3) || 32768;
		const mask = cap - 1;
		const w = Atomics.load(hdr, 4) >>> 0;
		let r = Atomics.load(hdr, 5) >>> 0;
		let avail = (w - r) >>> 0;
		if (avail > cap) {
			/* Fast-forward consumer cursor after browser autoplay suspension */
			r = (w - (cap >>> 2)) >>> 0;
			avail = cap >>> 2;
		}
		const take = avail < frames ? avail : frames;
		const gain = this.gain;
		const ring = this.samplesF32;

		for (let i = 0; i < take; i++) {
			const idx = ((r + i) & mask) * 2;
			outL[i] = ring[idx] * gain;
			outR[i] = ring[idx + 1] * gain;
		}
		for (let i = take; i < frames; i++) {
			outL[i] = 0;
			outR[i] = 0;
		}

		if (take > 0 || avail > 0) {
			Atomics.store(hdr, 5, (r + take) >>> 0);
		}
		return true;
	}
}

if (typeof registerProcessor === "function") registerProcessor("beamng-wasapi-processor", BeamngWasapiProcessor);

// Keep the guest memory in the document when browser isolation is unavailable.
export function connectAudio(ctx,memory,ringOffset) {
    const reader=new BeamngWasapiProcessor();
    reader.memory=memory;
    reader.ringOffset=ringOffset;
    const node=ctx.createScriptProcessor(2048,0,2);
    node.onaudioprocess=({outputBuffer})=>reader.process([],[[outputBuffer.getChannelData(0),outputBuffer.getChannelData(1)]]);
    node.connect(ctx.destination);
    return node;
}
