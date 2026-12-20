export function createTask(self) {
/**
 * Dedicated Asynchronous VFS Block Reader Worker for BeamNG.drive Wasm64 Runtime.
 *
 * Serves synchronous `Atomics.wait` `host_vfs_read` requests from up to 64 guest
 * engine/thread Workers via per-tid 64-byte mailboxes at `BNG_VFS_RING_VA` (`0x0a20_0000`),
 * writing fetched bytes directly into shared `memory64`.
 *
 * Uses aligned 256 KiB `?bytes=<start>-<end>` block requests (so Cloudflare caches every
 * slice of multi-GB `.zip` archives without hitting its 512 MiB whole-object bypass),
 * deduplicates in-flight block fetches, maintains a 128 MiB (512 x 256 KiB) LRU block
 * cache, and speculatively prefetches sequential archive blocks in parallel.
 */

const VFS_RING_VA = 0x0a200000;
const BLOCK_SHIFT = 18;
const BLOCK_BYTES = 1 << BLOCK_SHIFT; // 256 KiB
let maxCacheBlocks = 512; // 128 MiB LRU cache (32 MiB on low-RAM)
const PREFETCH_AHEAD = 1;
let maxPrefetchInflight = 4;
let maxReqConcurrency = 6;

let memory = null;
let portBaseUrl = "";
let manifestVersion = 0;
let files = []; // [{ path, size, sha256 }]

// Key: `${fileId}:${blockIdx}` -> Uint8Array (Map iteration order = LRU oldest-first)
const blockCache = new Map();
// Key: `${fileId}:${blockIdx}` -> Promise<Uint8Array>
const inflightBlocks = new Map();
// Track last block accessed per fileId to trigger sequential prefetching
const lastSeqBlock = new Map();
let activePrefetches = 0;

function encodePathSegments(relPath) {
	return relPath
		.split("/")
		.map((s) => encodeURIComponent(s))
		.join("/");
}

function buildBlockUrl(entry, firstByte, lastByte) {
	if (entry.sha256 && entry.sha256.length >= 32) {
		return `${portBaseUrl}assets/${entry.sha256.slice(0, 32)}.bin?bytes=${firstByte}-${lastByte}`;
	}
	return `${portBaseUrl}v${manifestVersion}/files/${encodePathSegments(entry.path)}?bytes=${firstByte}-${lastByte}`;
}

function buildRawFileUrl(entry) {
	if (entry.sha256 && entry.sha256.length >= 32) {
		return `${portBaseUrl}assets/${entry.sha256.slice(0, 32)}.bin`;
	}
	return `${portBaseUrl}v${manifestVersion}/files/${encodePathSegments(entry.path)}`;
}

function touchCache(key, bytes) {
	if (blockCache.has(key)) blockCache.delete(key);
	blockCache.set(key, bytes);
	while (blockCache.size > maxCacheBlocks) {
		const oldest = blockCache.keys().next().value;
		if (oldest === undefined) break;
		blockCache.delete(oldest);
	}
}

async function fetchSingleBlock(fileId, blockIdx) {
	const entry = files[fileId];
	if (!entry) throw new Error(`invalid fileId ${fileId}`);
	const firstByte = blockIdx * BLOCK_BYTES;
	if (firstByte >= entry.size) return new Uint8Array(0);
	const expectedLen = Math.min(BLOCK_BYTES, entry.size - firstByte);
	const lastByte = firstByte + expectedLen - 1;

	const key = `${fileId}:${blockIdx}`;
	const cached = blockCache.get(key);
	if (cached) {
		touchCache(key, cached);
		return cached;
	}
	const existing = inflightBlocks.get(key);
	if (existing) return existing;

	const promise = (async () => {
		const url = buildBlockUrl(entry, firstByte, lastByte);
		let lastErr = null;
		for (let attempt = 0; attempt < 3; attempt++) {
			try {
				// The bounded block LRU already retains recently accessed archive ranges.
				const res = await fetch(url, { credentials: "same-origin", cache: "no-store" });
				if (!res.ok) throw new Error(`HTTP ${res.status} on ${url}`);
				const ab = await res.arrayBuffer();
				let data = new Uint8Array(ab);
				// Fallback if a plain dev server ignored `?bytes=` and returned the entire file
				if (data.byteLength > expectedLen && data.byteLength === entry.size) {
					data = data.slice(firstByte, firstByte + expectedLen);
				}
				if (data.byteLength !== expectedLen) {
					throw new Error(`Short or mismatched block length ${data.byteLength} !== ${expectedLen} on ${url}`);
				}
				touchCache(key, data);
				return data;
			} catch (err) {
				lastErr = err;
				// Fallback on second attempt to explicit Range header
				if (attempt === 1) {
					try {
						const rRes = await fetch(buildRawFileUrl(entry), {
							cache: "no-store",
							headers: { Range: `bytes=${firstByte}-${lastByte}` },
							credentials: "same-origin",
						});
						if (rRes.status === 206 || rRes.status === 200) {
							const ab = await rRes.arrayBuffer();
							let data = new Uint8Array(ab);
							if (rRes.status === 200 && data.byteLength === entry.size) {
								data = data.slice(firstByte, firstByte + expectedLen);
							}
							if (data.byteLength === expectedLen) {
								touchCache(key, data);
								return data;
							}
						}
					} catch {}
				}
				await new Promise((r) => setTimeout(r, 80 * (attempt + 1)));
			}
		}
		throw lastErr || new Error(`VFS block read failed for ${entry.path}`);
	})().finally(() => {
		inflightBlocks.delete(key);
	});

	inflightBlocks.set(key, promise);
	return promise;
}

function maybePrefetchAhead(fileId, blockIdx) {
	const entry = files[fileId];
	if (!entry || entry.size <= BLOCK_BYTES) return;
	const prev = lastSeqBlock.get(fileId);
	lastSeqBlock.set(fileId, blockIdx);
	// Trigger pipelined prefetch when reading sequentially or reading EOCD tail of a .zip
	const isSequential = prev === blockIdx || prev === blockIdx - 1 || blockIdx === 0;
	if (!isSequential) return;

	const totalBlocks = Math.ceil(entry.size / BLOCK_BYTES);
	for (let k = 1; k <= PREFETCH_AHEAD; k++) {
		if (activePrefetches >= maxPrefetchInflight) break;
		const nextBlk = blockIdx + k;
		if (nextBlk >= totalBlocks) break;
		const key = `${fileId}:${nextBlk}`;
		if (blockCache.has(key) || inflightBlocks.has(key)) continue;
		activePrefetches++;
		fetchSingleBlock(fileId, nextBlk)
			.catch(() => {})
			.finally(() => {
				activePrefetches--;
			});
	}
}

async function serveTidRequest(tid) {
	if (!memory || !Number.isInteger(tid) || tid < 0 || tid >= 64) return;
	const slotByteOff = VFS_RING_VA + tid * 64;
	const i32 = new Int32Array(memory.buffer, slotByteOff, 16);
	const dv = new DataView(memory.buffer, slotByteOff, 64);

	if (Atomics.load(i32, 0) !== 1) return;

	const fileId = dv.getInt32(4, true);
	const offset = Number(dv.getBigUint64(8, true));
	const dstPtr = Number(dv.getBigUint64(16, true));
	const reqLen = dv.getUint32(24, true);

	let resultBytes = -1;
	try {
		const entry = files[fileId];
		if (!entry) {
			resultBytes = -1;
		} else if (offset >= entry.size || reqLen === 0) {
			resultBytes = 0;
		} else {
			const avail = Math.min(reqLen, entry.size - offset);
			const firstBlk = Math.floor(offset / BLOCK_BYTES);
			const lastBlk = Math.floor((offset + avail - 1) / BLOCK_BYTES);

			// Fetch needed 256 KiB blocks with bounded per-request concurrency (`M13`)
			const blockCount = lastBlk - firstBlk + 1;
			const blocks = new Array(blockCount);
			let nextOffset = 0;
			const workers = [];
			const workerCount = Math.min(maxReqConcurrency, blockCount);
			for (let w = 0; w < workerCount; w++) {
				workers.push(
					(async () => {
						for (;;) {
							const idx = nextOffset++;
							if (idx >= blockCount) break;
							blocks[idx] = await fetchSingleBlock(fileId, firstBlk + idx);
						}
					})(),
				);
			}
			maybePrefetchAhead(fileId, lastBlk);
			await Promise.all(workers);
			const memU8 = new Uint8Array(memory.buffer);
			let written = 0;
			for (let idx = 0; idx < blocks.length; idx++) {
				const blkIdx = firstBlk + idx;
				const blkData = blocks[idx];
				const blkFileStart = blkIdx * BLOCK_BYTES;
				const sliceStart = idx === 0 ? offset - blkFileStart : 0;
				if (sliceStart >= blkData.byteLength) break;
				const canTake = Math.min(avail - written, blkData.byteLength - sliceStart);
				if (canTake <= 0) break;
				memU8.set(blkData.subarray(sliceStart, sliceStart + canTake), dstPtr + written);
				written += canTake;
			}
			resultBytes = written;
		}
	} catch (err) {
		console.error("[beamng-vfs] read error:", err);
		resultBytes = -1;
	}

	const i32After = new Int32Array(memory.buffer, slotByteOff, 16);
	i32After[7] = resultBytes;
	Atomics.store(i32After, 0, 2);
	Atomics.notify(i32After, 0, 1);
}

const taskPorts = new Set();
if(self.cooperative)self.dispose=()=>{
	for(const port of taskPorts)port.close();
	taskPorts.clear();
	blockCache.clear();
};
function attachWorkerPort(port) {
	if(self.cooperative)taskPorts.add(port);
	port.onmessage = (ev) => {
		const tid = typeof ev.data === "number" ? ev.data : ev.data?.tid;
		if (typeof tid === "number") {
			void serveTidRequest(tid);
		}
	};
	port.start?.();
}

self.onmessage = (ev) => {
	const msg = ev.data;
	if (!msg || typeof msg !== "object") return;
	if (msg.type === "init") {
		memory = msg.memory;
		portBaseUrl = msg.portBaseUrl;
		manifestVersion = msg.manifestVersion;
		files = msg.files || [];
		if (msg.lowRam || msg.tier === "critical" || msg.tier === "constrained") {
			maxCacheBlocks = 64; // 32 MiB LRU cache on constrained Chromebooks
			maxPrefetchInflight = 1;
			maxReqConcurrency = 2;
		}
		if (msg.port) attachWorkerPort(msg.port);
		self.postMessage({ type: "ready" });
	} else if (msg.type === "connect" && msg.port) {
		attachWorkerPort(msg.port);
	}
};


}
if (typeof document === "undefined") createTask(globalThis);
