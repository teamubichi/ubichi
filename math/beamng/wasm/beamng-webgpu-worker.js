/**
 * Dedicated OffscreenCanvas WebGPU Render Worker for BeamNG.drive Wasm64.
 *
 * Receives `stellite-beamng-gfx` mailbox notifications directly from engine
 * Wasm Workers over per-worker MessagePorts, executes BGPU v2 packets against
 * the transferred OffscreenCanvas, and wakes each engine Worker atomically
 * without touching the main UI thread.
 */

import { createBeamngWebGpuHost } from "./beamng-webgpu.js";

const BNG_HOST_IPC_MAILBOX_BASE = 0x0a008000;
const BNG_HOST_IPC_STRIDE = 64;
const BNG_BGPU_MAILBOX_VA = 0x0afa0000;
const BNG_BGPU_SLOT_STRIDE = 128;
const BNG_BGPU_SEAL_READY = 1;
const BNG_BGPU_SEAL_SPILLED = 2;

const UTF8_ENC = new TextEncoder();
const UTF8_DEC = new TextDecoder();

let memory = null;
let gfxHost = null;
let disposed = false;
let bgpuCoalesceBuf = new Uint8Array(0);
let ipcChain = Promise.resolve();
let nextReadFileId = 1;
const pendingReadFiles = new Map();
const workerPorts = new Map();

function readGuestBytesCopy(va, len) {
	if (!memory || !va || len <= 0) return new Uint8Array(0);
	const out = new Uint8Array(len);
	out.set(new Uint8Array(memory.buffer, va, len));
	return out;
}

function requestHostFile(path) {
	return new Promise((resolve, reject) => {
		if (disposed) {
			reject(new Error("WebGPU worker disposed"));
			return;
		}
		const id = nextReadFileId++;
		const timer = setTimeout(() => {
			if (pendingReadFiles.delete(id)) {
				reject(new Error(`Timed out reading host buffer ${path}`));
			}
		}, 15000);
		pendingReadFiles.set(id, {
			resolve: (v) => {
				clearTimeout(timer);
				resolve(v);
			},
			reject: (e) => {
				clearTimeout(timer);
				reject(e);
			},
		});
		self.postMessage({ type: "read-file", id, path });
	});
}

function readBgpuPacket(slot, expectedEpoch) {
	const s = Number(slot) & 1;
	if (!memory) throw new Error("Wasm memory unavailable");
	const slotBase = BNG_BGPU_MAILBOX_VA + s * BNG_BGPU_SLOT_STRIDE;
	const sealI32 = new Int32Array(memory.buffer, slotBase, 1);
	const sealed = Atomics.load(sealI32, 0) >>> 0;
	if (sealed === BNG_BGPU_SEAL_READY) {
		const sdv = new DataView(memory.buffer, slotBase, BNG_BGPU_SLOT_STRIDE);
		const segCount = sdv.getUint32(4, true);
		const totalLen = sdv.getUint32(8, true);
		const hdrLen = sdv.getUint32(12, true);
		if (hdrLen !== 32 || segCount > 5) {
			throw new Error(`Malformed BGPU mailbox slot ${s} (hdrLen=${hdrLen}, segs=${segCount})`);
		}
		const hdrDv = new DataView(memory.buffer, slotBase + 16, 32);
		const hdrEpoch = hdrDv.getUint32(8, true);
		if (expectedEpoch > 0 && hdrEpoch !== expectedEpoch) {
			throw new Error(`Stale BGPU mailbox slot ${s} epoch ${hdrEpoch} != ${expectedEpoch}`);
		}
		const cmdBytes = hdrDv.getUint32(16, true);
		const uploadBytes = hdrDv.getUint32(20, true);
		if (32 + cmdBytes + uploadBytes !== totalLen) {
			throw new Error(`Truncated BGPU mailbox slot ${s} (${totalLen} != ${32 + cmdBytes + uploadBytes})`);
		}
		const segs = [];
		for (let i = 0; i < segCount; i++) {
			const off = 48 + i * 16;
			const va = Number(sdv.getBigUint64(off, true));
			const len = sdv.getUint32(off + 8, true);
			if (va + len > memory.buffer.byteLength) {
				throw new Error(`BGPU segment ${i} out of bounds (${va}+${len})`);
			}
			segs.push({ va, len });
		}
		if (cmdBytes === 0 && uploadBytes === 0 && segCount === 0) {
			return { hdrDv, cmdDv: null, cmdOffset: 0, cmdBytes: 0, uploadView: null, uploadDv: null, totalLen };
		}
		if (segCount === 1 && uploadBytes === 0 && segs[0].len === cmdBytes) {
			return {
				hdrDv,
				cmdDv: new DataView(memory.buffer, segs[0].va, cmdBytes),
				cmdOffset: 0,
				cmdBytes,
				uploadView: null,
				uploadDv: null,
				totalLen,
			};
		}
		if (segCount === 1 && cmdBytes === 0 && segs[0].len === uploadBytes) {
			return {
				hdrDv,
				cmdDv: null,
				cmdOffset: 0,
				cmdBytes: 0,
				uploadView: new Uint8Array(memory.buffer, segs[0].va, uploadBytes),
				uploadDv: new DataView(memory.buffer, segs[0].va, uploadBytes),
				totalLen,
			};
		}
		if (segCount === 2 && segs[0].len === cmdBytes && segs[1].len === uploadBytes) {
			return {
				hdrDv,
				cmdDv: new DataView(memory.buffer, segs[0].va, cmdBytes),
				cmdOffset: 0,
				cmdBytes,
				uploadView: new Uint8Array(memory.buffer, segs[1].va, uploadBytes),
				uploadDv: new DataView(memory.buffer, segs[1].va, uploadBytes),
				totalLen,
			};
		}
		if (bgpuCoalesceBuf.byteLength < totalLen) {
			let cap = Math.max(4096, bgpuCoalesceBuf.byteLength || 4096);
			while (cap < totalLen) cap *= 2;
			bgpuCoalesceBuf = new Uint8Array(cap);
		}
		bgpuCoalesceBuf.set(new Uint8Array(memory.buffer, slotBase + 16, 32), 0);
		let pos = 32;
		for (const seg of segs) {
			if (seg.len > 0) {
				bgpuCoalesceBuf.set(new Uint8Array(memory.buffer, seg.va, seg.len), pos);
				pos += seg.len;
			}
		}
		return bgpuCoalesceBuf.subarray(0, totalLen);
	}
	if (sealed === BNG_BGPU_SEAL_SPILLED) {
		return requestHostFile(`tmp/bgpu-${s}.bin`).then((raw) => {
			if (expectedEpoch > 0 && raw.byteLength >= 12) {
				const dv = new DataView(raw.buffer, raw.byteOffset, 12);
				const hdrEpoch = dv.getUint32(8, true);
				if (hdrEpoch !== expectedEpoch) {
					throw new Error(`Stale spilled BGPU slot ${s} epoch ${hdrEpoch} != ${expectedEpoch}`);
				}
			}
			return raw;
		});
	}
	throw new Error(`BGPU slot ${s} not sealed (state=${sealed})`);
}

async function serveGfxIpc(tid) {
	if (!memory || !Number.isInteger(tid) || tid < 0 || tid >= 64) return;
	const boxOff = BNG_HOST_IPC_MAILBOX_BASE + tid * BNG_HOST_IPC_STRIDE;
	const i32 = new Int32Array(memory.buffer, boxOff, 4);
	// Atomically claim the mailbox slot (1 -> 3) before reading request fields or checking disposed
	if (Atomics.compareExchange(i32, 0, 1, 3) !== 1) return;

	const dv = new DataView(memory.buffer, boxOff, BNG_HOST_IPC_STRIDE);
	let result = -1;
	try {
		if (disposed || !gfxHost) {
			result = -1;
		} else {
			const kind = dv.getInt32(4, true);
			if (kind === 1) {
				const reqPtr = Number(dv.getBigUint64(16, true));
				const replyPtr = Number(dv.getBigUint64(24, true));
				const a2 = dv.getBigUint64(32, true);
				const reqLen = Number(a2 & 0xffffffffn) >>> 0;
				const replyCap = Number((a2 >> 32n) & 0xffffffffn) >>> 0;
				const reqBytes = readGuestBytesCopy(reqPtr, reqLen);
				let nul = reqBytes.indexOf(0);
				if (nul < 0) nul = reqBytes.byteLength;
				const channel = UTF8_DEC.decode(reqBytes.subarray(0, nul));
				const payloadText = nul + 1 <= reqBytes.byteLength ? UTF8_DEC.decode(reqBytes.subarray(nul + 1)) : "";
				let parsed = null;
				if (payloadText) {
					try {
						parsed = JSON.parse(payloadText);
					} catch {
						parsed = payloadText;
					}
				}
				const replyObj = channel === "stellite-beamng-gfx" ? await gfxHost.hostCall(parsed) : { ok: false };
				const jsonBytes = UTF8_ENC.encode(JSON.stringify(replyObj ?? null));
				const replyBytes = new Uint8Array(1 + jsonBytes.byteLength);
				replyBytes[0] = 0;
				replyBytes.set(jsonBytes, 1);
				const writeLen = Math.min(replyCap, replyBytes.byteLength);
				if (writeLen > 0 && replyPtr) {
					new Uint8Array(memory.buffer, replyPtr, writeLen).set(replyBytes.subarray(0, writeLen));
				}
				result = writeLen;
			}
		}
	} catch (err) {
		self.postMessage({ type: "log", text: `[beamng-webgpu-worker] IPC error (tid=${tid}): ${err?.message ?? err}\n` });
		result = -1;
	} finally {
		dv.setInt32(12, result | 0, true);
		Atomics.store(i32, 0, 2);
		Atomics.notify(i32, 0, 1);
	}
}

function enqueueGfxIpc(tid) {
	ipcChain = ipcChain.then(() => serveGfxIpc(tid));
}

self.onmessage = async (ev) => {
	const msg = ev.data;
	if (!msg || typeof msg !== "object") return;
	switch (msg.type) {
		case "probe": {
			let ok = false;
			try {
				if (navigator.gpu) {
					const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
					if (adapter) {
						const testDev = await adapter.requestDevice();
						testDev?.destroy();
						ok = true;
					}
				}
			} catch {
				ok = false;
			}
			self.postMessage({ type: "probe-result", ok });
			break;
		}
		case "init": {
			try {
				memory = msg.memory;
				gfxHost = createBeamngWebGpuHost({
					onFirstFrame: () => self.postMessage({ type: "first-frame" }),
					onLog: (text) => self.postMessage({ type: "log", text }),
					statsSab: msg.statsSab ?? null,
					debugScopes: Boolean(msg.debugScopes),
					lowRam: msg.lowRam,
				});
				gfxHost.setHostContext({
					canvas: msg.canvas,
					fs: {
						readBgpuPacket,
						readFile: (p) => requestHostFile(p),
					},
				});
				self.postMessage({ type: "ready" });
			} catch (err) {
				self.postMessage({ type: "init-failed", error: String(err?.message ?? err) });
			}
			break;
		}
		case "connect": {
			const port = msg.port;
			const key = msg.portKey;
			if (port) {
				if (key !== undefined) {
					const prev = workerPorts.get(key);
					if (prev) {
						prev.onmessage = null;
						try {
							prev.close();
						} catch {}
					}
					workerPorts.set(key, port);
				}
				port.onmessage = (pev) => {
					enqueueGfxIpc(pev.data);
				};
			}
			break;
		}
		case "disconnect": {
			const prev = workerPorts.get(msg.portKey);
			if (prev) {
				workerPorts.delete(msg.portKey);
				prev.onmessage = null;
				try {
					prev.close();
				} catch {}
			}
			break;
		}
		case "observed-size": {
			gfxHost?.setObservedSize?.(msg.width | 0, msg.height | 0);
			break;
		}
		case "host-call": {
			const id = msg.id;
			ipcChain = ipcChain.then(async () => {
				let reply = { ok: false };
				try {
					if (gfxHost && !disposed) {
						reply = await gfxHost.hostCall(msg.arg);
					}
				} catch (err) {
					reply = { ok: false, error: String(err?.message ?? err) };
				}
				self.postMessage({ type: "host-call-result", id, reply });
			});
			break;
		}
		case "read-file-result": {
			const pending = pendingReadFiles.get(msg.id);
			if (pending) {
				pendingReadFiles.delete(msg.id);
				if (msg.error) {
					pending.reject(new Error(msg.error));
				} else {
					pending.resolve(new Uint8Array(msg.buffer, msg.byteOffset || 0, msg.byteLength || 0));
				}
			}
			break;
		}
		case "dispose": {
			disposed = true;
			for (const port of workerPorts.values()) {
				port.onmessage = null;
				try {
					port.close();
				} catch {}
			}
			workerPorts.clear();
			for (const pending of pendingReadFiles.values()) {
				pending.reject(new Error("WebGPU worker disposed"));
			}
			pendingReadFiles.clear();
			gfxHost?.dispose?.();
			gfxHost = null;
			break;
		}
		default:
			break;
	}
};
