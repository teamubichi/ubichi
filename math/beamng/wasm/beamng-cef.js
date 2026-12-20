/**
 * Host-side CEF bridge for BeamNG.drive inside public/gex-host.js.
 *
 * Handles the `/dev/gex-host` `stellite-beamng-cef` hostcall emitted by native/beamng-cef/libcef.dll,
 * mounts BeamNG's real HTML/AngularJS/Vue3 UI inside a local menu iframe
 * over the gex canvas, relays allowlisted CefProcessMessage and VFS traffic over a dedicated
 * MessageChannel, manages pointer-events between interactive menus and 3D gameplay, and forwards
 * live Lua game state to Stellite's player for adaptive mobile controls.
 */

const STORAGE_KEY = "stellite:beamng-ui-storage";
const ALLOWED_MESSAGES = new Set([
	"__sge",
	"__sol",
	"__bol",
	"__sel",
	"__gsi",
	"__ui_u",
	"__ui_d",
	"__loadURL",
	"__subsc",
	"__fdone",
]);
const INTERACTIVE_SCREENS = new Set(["boot", "loading", "menu", "paused", "radial"]);
const MAX_INBOUND_QUEUE = 512;
const MAX_PENDING_TO_FRAME = 512;
const MAX_INFLIGHT_VFS = 256;
const MAX_PRESSED_KEYS = 64;
const MAX_MSG_STR_LEN = 65536;
const MAX_STORAGE_KEYS = 512;
const MAX_STORAGE_VAL_LEN = 65536;
const MAX_HOSTCALL_REPLY_BYTES = 96000;
const MAX_SINGLE_ITEM_BYTES = 110000;
const PLATE_EVAL_MAX_PARTS = 256;
const PLATE_EVAL_MAX_BYTES = 524288;
const PLATE_EVAL_TTL_MS = 15000;
const PLATE_IMAGE_CACHE_MAX = 32;
const PLATE_IMAGE_MAX_DIM = 4096;
const PLATE_STRIP_RAW_BUDGET = 54000;
const PLATE_VFS_MAX_BYTES = 8 * 1024 * 1024;
const PLATE_VFS_TIMEOUT_MS = 30000;
const PLATE_VFS_MAX_RETRIES = 3;
const PLATE_VFS_RETRY_DELAY_MS = 120;
const PLATE_VFS_MAX_CONCURRENT = 2;
const ALLOWED_PLATE_MODES = new Set(["diffuse", "bump", "specular"]);
const UTF8_ENC = new TextEncoder();

function isPlateBrowserUrl(raw) {
	return /\/licenseplates\/[^?]*\.html(?:[?#]|$)/i.test(String(raw || "").trim());
}

function bytesToBase64(bytes) {
	let bin = "";
	for (let i = 0; i < bytes.length; i += 8192) {
		const slice = bytes.subarray(i, Math.min(bytes.length, i + 8192));
		bin += String.fromCharCode.apply(null, slice);
	}
	return btoa(bin);
}

function base64ToBytes(b64) {
	const bin = atob(b64);
	const out = new Uint8Array(bin.length);
	for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
	return out;
}

function parsePlateInitCall(code) {
	const s = String(code || "").trim();
	const m = /^init\s*\(([\s\S]*)\)\s*;?\s*$/.exec(s);
	if (!m) return null;
	const inner = m[1].trim();
	try {
		const parsed = JSON.parse(`[${inner}]`);
		if (Array.isArray(parsed) && parsed.length >= 2 && typeof parsed[0] === "string" && ALLOWED_PLATE_MODES.has(parsed[0])) {
			return {
				mode: parsed[0],
				text: parsed[1] == null ? "" : String(parsed[1]),
				design: parsed[2] && typeof parsed[2] === "object" ? parsed[2] : null,
			};
		}
	} catch {}
	/* Fallback if plate text contained an unescaped quote or single-quoted mode */
	const modeMatch = /^["'](diffuse|bump|specular)["']\s*,\s*/.exec(inner);
	if (!modeMatch) return null;
	const rest = inner.slice(modeMatch[0].length);
	const objIdx = rest.indexOf("{");
	const objEnd = rest.lastIndexOf("}");
	let design = null;
	let textPart = rest;
	if (objIdx >= 0 && objEnd > objIdx) {
		try {
			design = JSON.parse(rest.slice(objIdx, objEnd + 1));
			textPart = rest.slice(0, objIdx).replace(/,\s*$/, "").trim();
		} catch {
			return null;
		}
	}
	if ((textPart.startsWith('"') && textPart.endsWith('"')) || (textPart.startsWith("'") && textPart.endsWith("'"))) {
		textPart = textPart.slice(1, -1);
	}
	return { mode: modeMatch[1], text: textPart, design };
}

function isHighPriorityLifecycle(item) {
	return item.t === "ready" || (item.t === "msg" && item.n === "pong");
}

function isLifecycleInbound(item) {
	return isHighPriorityLifecycle(item) || item.t === "vfs-cancel";
}

function isAllowedVfsUrl(raw) {
	if (typeof raw !== "string" || raw.length === 0 || raw.length > 1024) return false;
	for (let i = 0; i < raw.length; i++) {
		const c = raw.charCodeAt(i);
		if (c < 0x20 || c === 0x7f) return false;
	}
	if (!raw.startsWith("local://local/") || raw.startsWith("local://local/ui/")) return false;
	const rel = raw.slice("local://local/".length).split(/[?#]/, 1)[0];
	if (!rel || rel.includes("\\")) return false;
	let decoded = rel;
	try {
		decoded = decodeURIComponent(rel);
	} catch {
		return false;
	}
	if (decoded.includes("\\") || decoded.includes("\0")) return false;
	const parts = decoded.split("/");
	for (const part of parts) {
		if (part === "..") return false;
	}
	return true;
}

function readStoredMap() {
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (!raw) return {};
		const parsed = JSON.parse(raw);
		if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
	} catch {}
	return {};
}

function writeStoredMap(map) {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
	} catch {}
}

export function createBeamngCefBridge({ uiBase, getCanvas, onState, onReady, onLog }) {
	const inboundToGuest = [];
	const stored = readStoredMap();
	const browsers = new Map();
	const pressedKeys = new Map();
	const plateImageCache = new Map();
	const plateImageInflight = new Map();
	const plateVfsQueue = [];
	let plateVfsActive = 0;
	let mainBrowserId = 1;
	let interactive = true;
	let disposed = false;

	function dropQueuedPaintFrame(browserId, seq) {
		for (let i = inboundToGuest.length - 1; i >= 0; i--) {
			const x = inboundToGuest[i];
			if ((x.t === "paint" || x._paintSeq !== undefined) && x.id === browserId && (x.seq === seq || x._paintSeq === seq)) {
				inboundToGuest.splice(i, 1);
			}
		}
	}

	function dropQueuedPaintsForBrowser(browserId) {
		for (let i = inboundToGuest.length - 1; i >= 0; i--) {
			const x = inboundToGuest[i];
			if ((x.t === "paint" || x._paintSeq !== undefined) && x.id === browserId) {
				inboundToGuest.splice(i, 1);
			}
		}
	}

	function enqueueInbound(item) {
		if (disposed) return false;
		if (item.t === "vfs-cancel") {
			const queuedVfsIdx = inboundToGuest.findIndex(
				(x) => x.t === "vfs" && x.id === item.id && x.reqId === item.reqId,
			);
			if (queuedVfsIdx >= 0) {
				inboundToGuest.splice(queuedVfsIdx, 1);
				return true;
			}
		}
		if (
			isHighPriorityLifecycle(item) &&
			inboundToGuest.some((x) => x.t === item.t && x.id === item.id && x.n === item.n)
		) {
			return true;
		}
		if (inboundToGuest.length >= MAX_INBOUND_QUEUE) {
			/* Evict droppable __fdone before whole paint frames; let ready/pong evict vfs-cancel if needed */
			let idx = inboundToGuest.findIndex((x) => x.t === "msg" && x.n === "__fdone");
			if (idx >= 0) {
				inboundToGuest.splice(idx, 1);
			} else {
				const itemPaintSeq = item.t === "paint" ? item.seq : item._paintSeq;
				const paintVictim = inboundToGuest.find(
					(x) => x.t === "paint" && !(itemPaintSeq !== undefined && x.id === item.id && x.seq === itemPaintSeq),
				);
				if (paintVictim) {
					dropQueuedPaintFrame(paintVictim.id, paintVictim.seq);
				} else if (isLifecycleInbound(item)) {
					idx = inboundToGuest.findIndex((x) => !isLifecycleInbound(x));
					if (idx >= 0) {
						const v = inboundToGuest[idx];
						const vSeq = v.t === "paint" ? v.seq : v._paintSeq;
						if (vSeq !== undefined) dropQueuedPaintFrame(v.id, vSeq);
						else inboundToGuest.splice(idx, 1);
					} else if (isHighPriorityLifecycle(item)) {
						idx = inboundToGuest.findIndex((x) => x.t === "vfs-cancel");
						if (idx >= 0) inboundToGuest.splice(idx, 1);
						else return false;
					} else {
						return false;
					}
				} else {
					return false;
				}
			}
		}
		inboundToGuest.push(item);
		return true;
	}

	function acquirePlateVfsSlot() {
		if (plateVfsActive < PLATE_VFS_MAX_CONCURRENT) {
			plateVfsActive++;
			return Promise.resolve();
		}
		return new Promise((resolve) => {
			plateVfsQueue.push(resolve);
		});
	}

	function releasePlateVfsSlot() {
		if (plateVfsQueue.length > 0 && !disposed) {
			const next = plateVfsQueue.shift();
			next();
		} else if (plateVfsActive > 0) {
			plateVfsActive--;
		}
	}

	function settlePlateWaiter(entry, reqId, result, cancelGuest) {
		if (!entry.plateVfsWaiters) return;
		const waiter = entry.plateVfsWaiters.get(reqId);
		if (!waiter) return;
		entry.plateVfsWaiters.delete(reqId);
		if (waiter.timer) clearTimeout(waiter.timer);
		if (cancelGuest && entry.inflightVfs.delete(reqId)) {
			enqueueInbound({ t: "vfs-cancel", id: entry.id, reqId });
		}
		waiter.resolve(result);
	}

	function resetPlateState(entry) {
		if (!entry) return;
		entry.plateRenderGen = (entry.plateRenderGen || 0) + 1;
		if (entry.plateEvalParts) entry.plateEvalParts.clear();
		if (entry.plateVfsWaiters) {
			for (const reqId of Array.from(entry.plateVfsWaiters.keys())) {
				settlePlateWaiter(entry, reqId, { status: 499, blob: null, aborted: true }, true);
			}
		}
		dropQueuedPaintsForBrowser(entry.id);
	}

	function normalizePlateAssetUrl(relPath) {
		const raw = String(relPath || "").trim().replace(/^\/+/, "");
		if (!raw || raw.includes("\\") || raw.includes("..")) return null;
		const full = raw.startsWith("local://local/") ? raw : `local://local/${raw}`;
		return isAllowedVfsUrl(full) ? full : null;
	}

	async function fetchPlateVfsOnce(entry, url) {
		await acquirePlateVfsSlot();
		try {
			if (disposed || entry.closed || !entry.isPlate || !entry.plateVfsWaiters) {
				return { status: 499, blob: null, aborted: true };
			}
			if (entry.inflightVfs.size >= MAX_INFLIGHT_VFS) {
				return { status: 503, blob: null, aborted: false };
			}
			const reqId = (entry.plateVfsNextId = (entry.plateVfsNextId || 0) + 1);
			if (!enqueueInbound({ t: "vfs", id: entry.id, reqId, u: url })) {
				return { status: 503, blob: null, aborted: false };
			}
			entry.inflightVfs.add(reqId);
			return await new Promise((resolve) => {
				const timer = setTimeout(() => {
					settlePlateWaiter(entry, reqId, { status: 504, blob: null, aborted: false }, true);
				}, PLATE_VFS_TIMEOUT_MS);
				entry.plateVfsWaiters.set(reqId, {
					chunks: [],
					totalBytes: 0,
					mime: "image/png",
					status: 200,
					timer,
					resolve,
				});
			});
		} finally {
			releasePlateVfsSlot();
		}
	}

	async function fetchPlateVfsWithRetry(entry, url) {
		for (let attempt = 0; attempt <= PLATE_VFS_MAX_RETRIES; attempt++) {
			const res = await fetchPlateVfsOnce(entry, url);
			if (res.blob || res.aborted || res.status !== 503) return res;
			if (attempt < PLATE_VFS_MAX_RETRIES && !disposed && !entry.closed && entry.isPlate) {
				await new Promise((r) => setTimeout(r, PLATE_VFS_RETRY_DELAY_MS * (attempt + 1)));
			}
		}
		return { status: 503, blob: null, aborted: false };
	}

	async function fetchPlateStaticHttp(url) {
		if (!url.startsWith("local://local/")) return null;
		const rel = url.slice("local://local/".length).split(/[?#]/, 1)[0];
		if (!rel || rel.includes("\\") || rel.includes("..")) return null;
		let resolved;
		try {
			const vfsBase = new URL("vfs/", baseUrl);
			resolved = new URL(rel, vfsBase);
			if (resolved.origin !== baseUrl.origin || !resolved.pathname.startsWith(vfsBase.pathname)) {
				return null;
			}
		} catch {
			return null;
		}
		try {
			const fetchOpts = { credentials: "same-origin" };
			if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
				fetchOpts.signal = AbortSignal.timeout(PLATE_VFS_TIMEOUT_MS);
			}
			const resp = await fetch(resolved.href, fetchOpts);
			if (!resp.ok) return null;
			const ct = (resp.headers.get("content-type") || "").toLowerCase();
			if (ct && !ct.startsWith("image/")) return null;
			const cl = Number(resp.headers.get("content-length") || 0);
			if (cl > PLATE_VFS_MAX_BYTES) return null;
			const blob = await resp.blob();
			if (!blob || blob.size === 0 || blob.size > PLATE_VFS_MAX_BYTES) return null;
			return blob;
		} catch {
			return null;
		}
	}

	async function fetchPlateImage(entry, relPath) {
		const url = normalizePlateAssetUrl(relPath);
		if (!url || disposed || entry.closed || !entry.isPlate) return null;
		const cached = plateImageCache.get(url);
		if (cached) {
			plateImageCache.delete(url);
			plateImageCache.set(url, cached);
			return cached;
		}
		for (let hop = 0; hop < 3; hop++) {
			const pending = plateImageInflight.get(url);
			if (!pending) break;
			const shared = await pending;
			if (shared.bmp) return shared.bmp;
			if (!shared.aborted || disposed || entry.closed || !entry.isPlate) return null;
			const nowCached = plateImageCache.get(url);
			if (nowCached) return nowCached;
		}
		const loadPromise = (async () => {
			let bmp = null;
			let aborted = false;
			const staticBlob = await fetchPlateStaticHttp(url);
			if (staticBlob && !disposed) {
				try {
					bmp = await createImageBitmap(staticBlob);
				} catch {
					bmp = null;
				}
			}
			if (!bmp && !disposed) {
				const res = await fetchPlateVfsWithRetry(entry, url);
				aborted = res.aborted;
				if (res.blob && !disposed) {
					try {
						bmp = await createImageBitmap(res.blob);
					} catch {
						return { bmp: null, aborted: false };
					}
				}
			}
			if (!bmp) return { bmp: null, aborted };
			if (disposed || bmp.width <= 0 || bmp.height <= 0 || bmp.width > PLATE_IMAGE_MAX_DIM || bmp.height > PLATE_IMAGE_MAX_DIM) {
				try {
					bmp.close();
				} catch {}
				return { bmp: null, aborted: false };
			}
			const existing = plateImageCache.get(url);
			if (existing) {
				try {
					bmp.close();
				} catch {}
				return { bmp: existing, aborted: false };
			}
			if (plateImageCache.size >= PLATE_IMAGE_CACHE_MAX) {
				const oldestKey = plateImageCache.keys().next().value;
				if (oldestKey !== undefined) {
					plateImageCache.delete(oldestKey);
				}
			}
			plateImageCache.set(url, bmp);
			return { bmp, aborted: false };
		})();
		plateImageInflight.set(url, loadPromise);
		try {
			const res = await loadPromise;
			return res.bmp;
		} finally {
			if (plateImageInflight.get(url) === loadPromise) {
				plateImageInflight.delete(url);
			}
		}
	}

	async function renderLicensePlate(entry, code) {
		const call = parsePlateInitCall(code);
		if (!call || disposed || entry.closed || !entry.isPlate) return;
		const { mode, design } = call;
		const data = design?.data;
		const modeCfg = data?.[mode];
		if (!modeCfg || typeof modeCfg !== "object") return;
		const gen = (entry.plateRenderGen = (entry.plateRenderGen || 0) + 1);
		let text = call.text;
		const textCfg = data.text && typeof data.text === "object" ? data.text : {};
		const textLimit = Number.isFinite(textCfg.limit) && textCfg.limit > 0 ? Math.min(64, textCfg.limit | 0) : 64;
		if (text.length > textLimit) {
			text = text.substring(0, textLimit);
		}
		const viewW = Number.isInteger(entry.width) && entry.width >= 16 && entry.width <= 1024 ? entry.width : 0;
		const viewH = Number.isInteger(entry.height) && entry.height >= 16 && entry.height <= 1024 ? entry.height : 0;
		const w = viewW || Math.max(16, Math.min(1024, (Number(data.size?.x) || 512) | 0));
		const h = viewH || Math.max(16, Math.min(1024, (Number(data.size?.y) || 256) | 0));

		const [background, sprites] = await Promise.all([
			modeCfg.backgroundImg ? fetchPlateImage(entry, modeCfg.backgroundImg) : Promise.resolve(null),
			modeCfg.spriteImg ? fetchPlateImage(entry, modeCfg.spriteImg) : Promise.resolve(null),
		]);
		if (disposed || entry.closed || !entry.isPlate || entry.plateRenderGen !== gen) return;

		const canvas = document.createElement("canvas");
		canvas.width = w;
		canvas.height = h;
		const ctx = canvas.getContext("2d", { willReadFrequently: true });
		if (!ctx) return;

		ctx.fillStyle = typeof modeCfg.fillStyle === "string" && modeCfg.fillStyle ? modeCfg.fillStyle : mode === "bump" ? "rgb(128,128,255)" : "white";
		ctx.fillRect(0, 0, w, h);

		if (background) {
			ctx.drawImage(background, 0, 0, background.width, background.height, 0, 0, w, h);
		}

		const font = data.characterLayout;
		const rawChars = Array.isArray(font?.chars?.char) ? font.chars.char : null;
		if (sprites && rawChars && rawChars.length > 0 && text.length > 0) {
			const charMap = new Map();
			for (const raw of rawChars) {
				if (!raw || typeof raw !== "object") continue;
				const cid = Number.parseInt(raw.id, 10);
				if (!Number.isFinite(cid)) continue;
				charMap.set(cid, {
					x: Number.parseInt(raw.x, 10) || 0,
					y: Number.parseInt(raw.y, 10) || 0,
					width: Number.parseInt(raw.width, 10) || 0,
					height: Number.parseInt(raw.height, 10) || 0,
					xoffset: Number.parseInt(raw.xoffset, 10) || 0,
					yoffset: Number.parseInt(raw.yoffset, 10) || 0,
					xadvance: Number.parseInt(raw.xadvance, 10) || 0,
				});
			}
			let glyphSource = sprites;
			if (mode === "diffuse") {
				const tintCanvas = document.createElement("canvas");
				tintCanvas.width = sprites.width;
				tintCanvas.height = sprites.height;
				const tintCtx = tintCanvas.getContext("2d");
				if (tintCtx) {
					tintCtx.fillStyle = typeof textCfg.color === "string" && textCfg.color ? textCfg.color : "black";
					tintCtx.fillRect(0, 0, tintCanvas.width, tintCanvas.height);
					tintCtx.globalCompositeOperation = "multiply";
					tintCtx.drawImage(sprites, 0, 0);
					tintCtx.globalCompositeOperation = "destination-in";
					tintCtx.drawImage(sprites, 0, 0);
					glyphSource = tintCanvas;
				}
			}
			const lineHeight = Number.parseInt(font.common?.lineHeight, 10) || 64;
			const lineBase = Number.parseInt(font.common?.base, 10) || lineHeight;
			const scale = Number.isFinite(Number(textCfg.scale)) && Number(textCfg.scale) > 0 ? Number(textCfg.scale) : 1;
			let textWidth = 0;
			for (let ci = 0; ci < text.length; ci++) {
				const g = charMap.get(text.charCodeAt(ci));
				if (g) textWidth += g.xadvance * scale + 2;
			}
			const tx = Number.isFinite(Number(textCfg.x)) ? Number(textCfg.x) : 0.5;
			const ty = Number.isFinite(Number(textCfg.y)) ? Number(textCfg.y) : 0.5;
			let x = w * tx - textWidth * 0.5;
			const y = h * ty - lineHeight * 0.5;
			for (let ci = 0; ci < text.length; ci++) {
				const g = charMap.get(text.charCodeAt(ci));
				if (!g) continue;
				if (g.width > 0 && g.height > 0) {
					ctx.drawImage(
						glyphSource,
						g.x,
						g.y,
						g.width,
						g.height,
						x + g.xoffset * scale,
						y - (lineHeight - lineBase) - g.yoffset * scale,
						g.width * scale,
						g.height * scale,
					);
				}
				x += g.xadvance * scale + 2;
			}
		} else if (mode === "diffuse" && text.length > 0) {
			ctx.fillStyle = typeof textCfg.color === "string" && textCfg.color ? textCfg.color : "#111";
			ctx.font = `bold ${Math.round(h * 0.44)}px sans-serif`;
			ctx.textAlign = "center";
			ctx.textBaseline = "middle";
			ctx.fillText(text, w * 0.5, h * 0.54, w * 0.9);
		}

		const pixels = ctx.getImageData(0, 0, w, h).data;
		for (let i = 0; i < pixels.length; i += 4) {
			const r = pixels[i];
			const g = pixels[i + 1];
			const b = pixels[i + 2];
			const a = pixels[i + 3];
			if (a < 255) {
				pixels[i] = ((b * a + 127) / 255) | 0;
				pixels[i + 1] = ((g * a + 127) / 255) | 0;
				pixels[i + 2] = ((r * a + 127) / 255) | 0;
			} else {
				pixels[i] = b;
				pixels[i + 2] = r;
			}
		}
		const rowBytes = w * 4;
		const stripRows = Math.max(1, Math.min(h, Math.floor(PLATE_STRIP_RAW_BUDGET / rowBytes)));
		const seq = (entry.platePaintSeq = (entry.platePaintSeq || 0) + 1);
		dropQueuedPaintsForBrowser(entry.id);
		const strips = [];
		for (let y = 0; y < h; y += stripRows) {
			const rh = Math.min(stripRows, h - y);
			const strip = pixels.subarray(y * rowBytes, (y + rh) * rowBytes);
			strips.push({
				t: "paint",
				id: entry.id,
				seq,
				w,
				h,
				y,
				rh,
				d: bytesToBase64(strip),
				done: y + rh >= h ? 1 : 0,
			});
		}
		for (const item of strips) {
			if (!enqueueInbound(item)) {
				dropQueuedPaintFrame(entry.id, seq);
				return;
			}
		}
		if (!enqueueInbound({ t: "msg", id: entry.id, n: "__ui_u", _paintSeq: seq }) ||
			!enqueueInbound({ t: "msg", id: entry.id, n: "__ui_d", _paintSeq: seq })) {
			dropQueuedPaintFrame(entry.id, seq);
			return;
		}
		const safeText = text.replace(/[\x00-\x1f\x7f]/g, " ").slice(0, 16);
		onLog?.(`[beamng-plate] painted id=${entry.id} mode=${mode} ${w}x${h} bg=${background ? 1 : 0} spr=${sprites ? 1 : 0} text=${safeText}\n`);
	}

	function handlePlateEvent(entry, ev) {
		if (disposed || entry.closed || !entry.isPlate) return;
		if (ev.t === "vfs-res" && Number.isInteger(ev.reqId)) {
			const waiter = entry.plateVfsWaiters?.get(ev.reqId);
			if (!waiter) return;
			if (typeof ev.status === "number") waiter.status = ev.status;
			if (typeof ev.mime === "string" && ev.mime) waiter.mime = ev.mime;
			if (typeof ev.d === "string" && ev.d.length > 0) {
				try {
					const bytes = base64ToBytes(ev.d);
					waiter.totalBytes += bytes.byteLength;
					if (waiter.totalBytes <= PLATE_VFS_MAX_BYTES) {
						waiter.chunks.push(bytes);
					} else {
						waiter.status = 413;
					}
				} catch {
					waiter.status = 500;
				}
			}
			if (ev.done) {
				const blob =
					waiter.status >= 200 && waiter.status < 300 && waiter.chunks.length > 0
						? new Blob(waiter.chunks, { type: waiter.mime || "image/png" })
						: null;
				settlePlateWaiter(entry, ev.reqId, { status: waiter.status, blob, aborted: false }, false);
			}
			return;
		}
		if (ev.t === "eval" && typeof ev.c === "string") {
			renderLicensePlate(entry, ev.c).catch(() => {});
			return;
		}
		if (
			ev.t === "eval-part" &&
			Number.isInteger(ev.eid) &&
			Number.isInteger(ev.seq) &&
			ev.seq >= 0 &&
			ev.seq < PLATE_EVAL_MAX_PARTS &&
			typeof ev.c === "string"
		) {
			const now = Date.now();
			for (const [k, rec] of entry.plateEvalParts) {
				if (now - rec.ts > PLATE_EVAL_TTL_MS) entry.plateEvalParts.delete(k);
			}
			let rec = entry.plateEvalParts.get(ev.eid);
			if (!rec) {
				if (entry.plateEvalParts.size >= 8) {
					const oldest = entry.plateEvalParts.keys().next().value;
					if (oldest !== undefined) entry.plateEvalParts.delete(oldest);
				}
				rec = { parts: [], bytes: 0, ts: now, lastSeq: -1 };
				entry.plateEvalParts.set(ev.eid, rec);
			}
			const prevLen = typeof rec.parts[ev.seq] === "string" ? rec.parts[ev.seq].length : 0;
			rec.bytes += ev.c.length - prevLen;
			if (rec.bytes > PLATE_EVAL_MAX_BYTES) {
				entry.plateEvalParts.delete(ev.eid);
				return;
			}
			rec.parts[ev.seq] = ev.c;
			rec.ts = now;
			if (ev.last) rec.lastSeq = ev.seq;
			if (rec.lastSeq >= 0) {
				let complete = true;
				for (let i = 0; i <= rec.lastSeq; i++) {
					if (typeof rec.parts[i] !== "string") {
						complete = false;
						break;
					}
				}
				if (complete) {
					entry.plateEvalParts.delete(ev.eid);
					renderLicensePlate(entry, rec.parts.slice(0, rec.lastSeq + 1).join("")).catch(() => {});
				}
			}
		}
	}

	function resolveTargetCanvas() {
		const own = typeof getCanvas === "function" ? getCanvas() : null;
		if (own instanceof HTMLElement) return own;
		return document.querySelector("body > canvas, body > .gex-desktop");
	}

	function releasePressedKeys() {
		if (pressedKeys.size === 0) return;
		const target = resolveTargetCanvas();
		const entries = Array.from(pressedKeys.values());
		pressedKeys.clear();
		if (!target) return;
		for (const init of entries) {
			try {
				target.dispatchEvent(new KeyboardEvent("keyup", init));
			} catch {}
		}
	}

	function setInteractive(next) {
		const main = browsers.get(mainBrowserId);
		if (interactive === next && main?.frame) return;
		interactive = next;
		if (main?.frame) main.frame.style.pointerEvents = interactive ? "auto" : "none";
		if (interactive) {
			releasePressedKeys();
			try {
				if (document.pointerLockElement) document.exitPointerLock();
			} catch {}
			try {
				main?.frame?.focus?.({ preventScroll: true });
			} catch {}
		} else {
			const active = document.activeElement;
			const isTextInput =
				active instanceof HTMLInputElement &&
				active.type !== "button" &&
				active.type !== "checkbox" &&
				active.type !== "radio" &&
				active.type !== "submit" &&
				active.type !== "reset";
			const isEditableHostInput =
				active instanceof HTMLElement &&
				(active.isContentEditable ||
					isTextInput ||
					active.tagName === "TEXTAREA" ||
					active.tagName === "SELECT");
			if (!isEditableHostInput) {
				try {
					main?.frame?.blur?.();
				} catch {}
				const target = resolveTargetCanvas();
				if (target instanceof HTMLElement) {
					if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
					target.style.outline = "none";
					target.focus?.({ preventScroll: true });
				}
			}
		}
	}

	function sendToBrowser(entry, msg) {
		if (disposed || !entry || entry.closed) return;
		if (entry.port) entry.port.postMessage(msg);
		else if (entry.pending.length < MAX_PENDING_TO_FRAME) entry.pending.push(msg);
	}

	function closePort(entry) {
		if (!entry) return;
		if (entry.port) {
			try {
				entry.port.onmessage = null;
				entry.port.close();
			} catch {}
			entry.port = null;
		}
		/* Drop queued VFS replies and cancel guest VFS slots scoped to the previous document */
		if (entry.pending.length > 0) {
			entry.pending = entry.pending.filter((m) => m.t !== "vfs-res");
		}
		if (entry.inflightVfs.size > 0) {
			for (const reqId of entry.inflightVfs) {
				enqueueInbound({ t: "vfs-cancel", id: entry.id, reqId });
			}
			entry.inflightVfs.clear();
		}
	}

	const baseUrl = new URL(uiBase.endsWith("/") ? uiBase : `${uiBase}/`, location.href);
	const defaultMainUrl = new URL("entrypoints/main/index.html", baseUrl).href;

	function resolveUiUrl(rawUrl, allowMainFallback) {
		const s = String(rawUrl || "").trim();
		if (s.startsWith("local://local/ui/")) {
			const rel = s.slice("local://local/ui/".length);
			if (!rel.includes("\\")) {
				try {
					const resolved = new URL(rel, baseUrl);
					if (resolved.origin === baseUrl.origin && resolved.pathname.startsWith(baseUrl.pathname)) {
						return resolved.href;
					}
				} catch {}
			}
		}
		return allowMainFallback ? defaultMainUrl : null;
	}

	function applyFrameStyle(entry) {
		if (!entry.frame) return;
		if (entry.isMain) {
			entry.frame.style.cssText =
				`position:fixed;inset:0;width:100%;height:100%;border:0;background:transparent;z-index:5;color-scheme:dark;pointer-events:${interactive ? "auto" : "none"};`;
		} else {
			const w = Math.max(64, Math.min(1024, entry.width || 512));
			const h = Math.max(64, Math.min(1024, entry.height || 256));
			entry.frame.style.cssText =
				`position:fixed;left:-9999px;top:-9999px;width:${w}px;height:${h}px;border:0;visibility:hidden;pointer-events:none;`;
		}
	}

	async function loadMenu(frame, url) {
		frame.dataset.menuUrl = url.href;
		try {
			const response = await fetch(url, {redirect:"error"});
			if (!response.ok) throw Error("Menu HTTP " + response.status);
			let html = await response.text();
			if (!frame.isConnected || frame.dataset.menuUrl !== url.href) return;
			const base = document.createElement("base");
			base.href = url.href;
            if (window.beamngAsset) {
                const doc=new DOMParser().parseFromString(html,"text/html");
                const tags=[...doc.querySelectorAll('script[src],link[rel="stylesheet"]')];
                async function loadTag(){
                    while(tags.length){
                        const el=tags.pop();
                        const attr=el.localName==="script"?"src":"href";
                        const target=new URL(el.getAttribute(attr),url);
                        const asset=await fetch(target);
                        if(!asset.ok)throw Error("Menu asset "+target.pathname+" "+asset.status);
                        let data=await asset.text();
                        if(attr==="href") data=data.replace(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g,(match,name)=>name.startsWith("data:")||name.startsWith("#")?match:'url("'+window.beamngAsset(new URL(name,target))+'")');
                        el.setAttribute(attr,URL.createObjectURL(new Blob([data],{type:attr==="src"?"text/javascript":"text/css"})));
                    }
                }
                await Promise.all(Array.from({length:5},loadTag));
                html="<!doctype html>"+doc.documentElement.outerHTML;
            }
			// srcdoc inherits the isolated player policy on static hosts.
			frame.srcdoc = html.replace(/<head[^>]*>/i, head => head + base.outerHTML +
				'<meta http-equiv="Content-Security-Policy" content="default-src \'self\' data: blob: '+baseUrl.origin+'; script-src \'self\' \'unsafe-inline\' \'unsafe-eval\' blob:; style-src \'self\' \'unsafe-inline\' blob:; form-action \'none\'">');
		} catch (error) {
			console.error("BeamNG menu", error);
			frame.srcdoc = "<p style='color:white'>Unable to load the local BeamNG menu.</p>";
		}
	}

	function mountBrowserFrame(entry) {
		if (entry.frame || disposed || entry.closed) return;
		const src = resolveUiUrl(entry.url, entry.isMain);
		if (!src) return;
		const frame = document.createElement("iframe");
		// Only bundled UI documents can use the scoped static file reader.
		const menu = new URL(src);
		if (menu.origin !== new URL(window.beamngBase || location.href).origin || !menu.pathname.startsWith(baseUrl.pathname)) return;
		frame.setAttribute("sandbox", "allow-scripts allow-same-origin");
		entry.frame = frame;
		applyFrameStyle(entry);
		entry.awaitingHandshake = true;
		// Append to <html> rather than <body> because gex scales <body> with a CSS transform
		document.documentElement.appendChild(frame);
		loadMenu(frame, menu);
	}

	function hasLiveMain() {
		const m = browsers.get(mainBrowserId);
		return Boolean(m && m.isMain && !m.closed);
	}

	function ensureBrowser(id, url, width, height) {
		const bid = Number.isInteger(id) && id > 0 ? id : mainBrowserId;
		let entry = browsers.get(bid);
		const urlStr = String(url || "");
		const wantMain = !hasLiveMain() && (urlStr.includes("entrypoints/main") || bid === 1);
		const wantPlate = !wantMain && isPlateBrowserUrl(urlStr);
		if (!entry) {
			entry = {
				id: bid,
				isMain: wantMain,
				isPlate: wantPlate,
				url: urlStr,
				width: width || 1280,
				height: height || 720,
				frame: null,
				port: null,
				pending: [],
				inflightVfs: new Set(),
				plateEvalParts: wantPlate ? new Map() : null,
				plateVfsWaiters: wantPlate ? new Map() : null,
				plateVfsNextId: 0,
				plateRenderGen: 0,
				platePaintSeq: 0,
				docNonce: null,
				readySent: false,
				awaitingHandshake: true,
				closed: false,
			};
			browsers.set(bid, entry);
			if (wantMain) mainBrowserId = bid;
			if (wantPlate && enqueueInbound({ t: "ready", id: bid })) {
				entry.readySent = true;
			}
		} else {
			if (urlStr) entry.url = urlStr;
			if (width > 0) entry.width = width;
			if (height > 0) entry.height = height;
			if (!entry.isMain && !hasLiveMain() && urlStr.includes("entrypoints/main")) {
				if (entry.isPlate) {
					resetPlateState(entry);
					entry.plateEvalParts = null;
					entry.plateVfsWaiters = null;
				}
				entry.isMain = true;
				entry.isPlate = false;
				mainBrowserId = bid;
				applyFrameStyle(entry);
			} else if (!entry.isMain && wantPlate && !entry.isPlate) {
				entry.isPlate = true;
				entry.plateEvalParts = new Map();
				entry.plateVfsWaiters = new Map();
				entry.readySent = enqueueInbound({ t: "ready", id: bid });
			}
		}
		if (!entry.isPlate && (entry.isMain || urlStr.startsWith("local://local/ui/"))) {
			mountBrowserFrame(entry);
		}
		return entry;
	}

	function destroyBrowser(id) {
		const entry = browsers.get(id);
		if (!entry) return;
		entry.closed = true;
		resetPlateState(entry);
		closePort(entry);
		if (entry.frame) {
			entry.frame.remove();
			entry.frame = null;
		}
		entry.pending.length = 0;
		browsers.delete(id);
		if (id === mainBrowserId) releasePressedKeys();
	}

	function findBrowserBySource(win) {
		if (!win) return null;
		for (const entry of browsers.values()) {
			if (entry.frame && entry.frame.contentWindow === win) return entry;
		}
		return null;
	}

	function onWindowMessage(ev) {
		if (disposed) return;
		const entry = findBrowserBySource(ev.source);
		if (!entry || entry.closed) return;
		if (ev.data?.source !== "beamng-cef-boot") return;
		const nonce = typeof ev.data.nonce === "string" && ev.data.nonce.length >= 8 && ev.data.nonce.length <= 128 ? ev.data.nonce : null;
		if (!nonce || nonce === entry.docNonce) return;
		/* Reject repeated handshakes from an already-bound document until explicit reload/navigation */
		if (!entry.awaitingHandshake && entry.port) return;
		entry.awaitingHandshake = false;
		entry.docNonce = nonce;
		entry.readySent = false;
		closePort(entry);

		const channel = new MessageChannel();
		entry.port = channel.port1;
		const bid = entry.id;
		entry.port.onmessage = (me) => {
			if (disposed || entry.closed || entry.port !== channel.port1) return;
			const m = me.data;
			if (!m || typeof m !== "object") return;
			if (m.t === "bye") {
				entry.awaitingHandshake = true;
				closePort(entry);
				if (entry.isMain) releasePressedKeys();
			} else if (m.t === "ready") {
				if (entry.readySent) return;
				if (enqueueInbound({ t: "ready", id: bid })) {
					entry.readySent = true;
					if (entry.isMain) onReady?.();
				}
			} else if (m.t === "msg" && typeof m.n === "string" && ALLOWED_MESSAGES.has(m.n)) {
				const item = { t: "msg", id: bid, n: m.n };
				if (typeof m.s === "string") {
					if (m.s.length > MAX_MSG_STR_LEN) return;
					item.s = m.s;
				} else if (typeof m.i === "number" && Number.isInteger(m.i)) {
					item.i = m.i;
				}
				enqueueInbound(item);
			} else if (m.t === "vfs" && Number.isInteger(m.reqId) && m.reqId > 0) {
				if (
					isAllowedVfsUrl(m.u) &&
					entry.inflightVfs.size < MAX_INFLIGHT_VFS &&
					!entry.inflightVfs.has(m.reqId) &&
					enqueueInbound({ t: "vfs", id: bid, reqId: m.reqId, u: m.u })
				) {
					entry.inflightVfs.add(m.reqId);
				} else {
					sendToBrowser(entry, { t: "vfs-res", reqId: m.reqId, status: 404, done: 1 });
				}
			} else if (m.t === "vfs-cancel" && Number.isInteger(m.reqId) && m.reqId > 0) {
				if (entry.inflightVfs.delete(m.reqId)) {
					enqueueInbound({ t: "vfs-cancel", id: bid, reqId: m.reqId });
				}
			} else if (
				entry.isMain &&
				m.t === "state" &&
				m.state &&
				typeof m.state === "object" &&
				!Array.isArray(m.state)
			) {
				const screen = typeof m.state.screen === "string" ? m.state.screen : "menu";
				setInteractive(INTERACTIVE_SCREENS.has(screen));
				onState?.(m.state);
			} else if (
				entry.isMain &&
				m.t === "key" &&
				(m.ev === "keydown" || m.ev === "keyup") &&
				typeof m.code === "string" &&
				m.code.length <= 32
			) {
				const target = resolveTargetCanvas();
				if (target) {
					const keyCode = typeof m.keyCode === "number" && Number.isFinite(m.keyCode) ? m.keyCode | 0 : 0;
					const init = {
						code: m.code,
						key: typeof m.key === "string" && m.key.length <= 32 ? m.key : "",
						keyCode,
						shiftKey: Boolean(m.shiftKey),
						ctrlKey: Boolean(m.ctrlKey),
						altKey: Boolean(m.altKey),
						metaKey: Boolean(m.metaKey),
						bubbles: true,
						cancelable: true,
					};
					const trackKey = m.code || (keyCode ? `k${keyCode}` : init.key);
					if (trackKey) {
						if (m.ev === "keydown") {
							if (pressedKeys.size < MAX_PRESSED_KEYS || pressedKeys.has(trackKey)) pressedKeys.set(trackKey, init);
						} else {
							pressedKeys.delete(trackKey);
						}
					}
					target.dispatchEvent(new KeyboardEvent(m.ev, init));
				}
			} else if (
				entry.isMain &&
				m.t === "storage-set" &&
				typeof m.k === "string" &&
				m.k.length <= 256 &&
				typeof m.v === "string" &&
				m.v.length <= MAX_STORAGE_VAL_LEN
			) {
				if (m.k in stored || Object.keys(stored).length < MAX_STORAGE_KEYS) {
					stored[m.k] = m.v;
					writeStoredMap(stored);
				}
			} else if (entry.isMain && m.t === "storage-del" && typeof m.k === "string" && m.k.length <= 256) {
				delete stored[m.k];
				writeStoredMap(stored);
			} else if (entry.isMain && m.t === "storage-clear") {
				for (const k of Object.keys(stored)) delete stored[k];
				writeStoredMap(stored);
			} else if (m.t === "log" && typeof m.s === "string") {
				onLog?.(`[beamng-ui] ${m.s.slice(0, 2048)}\n`);
			} else if (
				!entry.isMain &&
				m.t === "paint" &&
				Number.isInteger(m.w) &&
				Number.isInteger(m.h) &&
				m.w > 0 &&
				m.w <= 1024 &&
				m.h > 0 &&
				m.h <= 1024 &&
				typeof m.d === "string" &&
				m.d.length <= MAX_HOSTCALL_REPLY_BYTES
			) {
				enqueueInbound({ t: "paint", id: bid, w: m.w, h: m.h, d: m.d });
			}
		};
		entry.frame.contentWindow.postMessage(
			{ source: "beamng-cef-init", nonce, browserId: bid, storage: entry.isMain ? stored : {} },
			"*",
			[channel.port2],
		);
		while (entry.pending.length) entry.port.postMessage(entry.pending.shift());
	}

	function onBlurOrHide() {
		releasePressedKeys();
	}

	function onVisibilityChange() {
		if (document.hidden) releasePressedKeys();
	}

	function onPointerLockChange() {
		if (!document.pointerLockElement && interactive) releasePressedKeys();
	}

	window.addEventListener("message", onWindowMessage);
	window.addEventListener("blur", onBlurOrHide);
	document.addEventListener("visibilitychange", onVisibilityChange);
	document.addEventListener("pointerlockchange", onPointerLockChange);

	function hostCall(arg) {
		if (disposed) return [];
		const tx = Array.isArray(arg?.tx) ? arg.tx : [];
		for (const ev of tx) {
			if (!ev || typeof ev !== "object") continue;
			if (ev.t === "create") {
				ensureBrowser(ev.id, ev.u, ev.w, ev.h);
			} else if (ev.t === "url") {
				const urlStr = String(ev.u || "");
				let entry = Number.isInteger(ev.id) ? browsers.get(ev.id) : null;
				const wasPlate = Boolean(entry?.isPlate);
				if (!entry && (urlStr.includes("entrypoints/main") || isPlateBrowserUrl(urlStr))) {
					entry = ensureBrowser(ev.id, urlStr, 0, 0);
				} else if (entry) {
					entry = ensureBrowser(entry.id, urlStr, 0, 0);
				}
				if (!entry) continue;
				if (entry.isPlate) {
					if (entry.frame) {
						closePort(entry);
						entry.frame.remove();
						entry.frame = null;
					}
					if (wasPlate) {
						resetPlateState(entry);
						entry.readySent = enqueueInbound({ t: "ready", id: entry.id });
					}
					continue;
				}
				const nextSrc = resolveUiUrl(ev.u, entry.isMain);
				if (!nextSrc) {
					if (entry.frame) {
						closePort(entry);
						entry.frame.remove();
						entry.frame = null;
					}
					continue;
				}
				if (entry.frame && entry.url) {
					const curUrl = new URL(entry.frame.dataset.menuUrl || defaultMainUrl, location.href);
					const nextUrl = new URL(nextSrc, location.href);
					const docChanged =
						curUrl.origin !== nextUrl.origin ||
						curUrl.pathname !== nextUrl.pathname ||
						curUrl.search !== nextUrl.search;
					if (docChanged) {
						entry.awaitingHandshake = true;
						if (entry.isMain) releasePressedKeys();
						closePort(entry);
					}
					if (curUrl.href !== nextUrl.href) {
						if (docChanged) loadMenu(entry.frame, nextUrl);
						else {
							entry.frame.dataset.menuUrl = nextUrl.href;
							entry.frame.contentWindow.location.hash = nextUrl.hash;
						}
					}
				}
			} else if (ev.t === "close") {
				if (Number.isInteger(ev.id)) destroyBrowser(ev.id);
			} else if (ev.t === "eval" || ev.t === "eval-part" || ev.t === "vfs-res") {
				const target = ev.id === undefined ? browsers.get(mainBrowserId) : browsers.get(ev.id);
				if (target) {
					if (ev.t === "vfs-res" && ev.done && Number.isInteger(ev.reqId)) {
						target.inflightVfs.delete(ev.reqId);
					}
					if (target.isPlate) {
						handlePlateEvent(target, ev);
					} else {
						sendToBrowser(target, ev);
					}
				}
			} else if (ev.t === "pmsg" && ev.n === "ping") {
				enqueueInbound({ t: "msg", id: ev.id || mainBrowserId, n: "pong" });
			}
		}
		const out = [];
		let budget = MAX_HOSTCALL_REPLY_BYTES;
		/* Prioritize lifecycle messages ahead of queued paint strips to avoid head-of-line delay */
		while (inboundToGuest.length > 0 && out.length < 32) {
			const lifeIdx = inboundToGuest.findIndex((x) => isLifecycleInbound(x));
			const pickIdx = lifeIdx >= 0 ? lifeIdx : 0;
			const next = inboundToGuest[pickIdx];
			const est = UTF8_ENC.encode(JSON.stringify(next)).byteLength + 4;
			if (est > MAX_SINGLE_ITEM_BYTES) {
				inboundToGuest.splice(pickIdx, 1);
				onLog?.(`[beamng-ui] dropped oversized hostcall item (${est} bytes)\n`);
				continue;
			}
			if (out.length > 0 && est > budget) break;
			inboundToGuest.splice(pickIdx, 1);
			budget -= est;
			if (next._paintSeq !== undefined) {
				const { _paintSeq: _ignored, ...wire } = next;
				out.push(wire);
			} else {
				out.push(next);
			}
		}
		return out;
	}

	function dispose() {
		if (disposed) return;
		disposed = true;
		while (plateVfsQueue.length > 0) {
			const next = plateVfsQueue.shift();
			next();
		}
		plateVfsActive = 0;
		plateImageInflight.clear();
		releasePressedKeys();
		window.removeEventListener("message", onWindowMessage);
		window.removeEventListener("blur", onBlurOrHide);
		document.removeEventListener("visibilitychange", onVisibilityChange);
		document.removeEventListener("pointerlockchange", onPointerLockChange);
		for (const id of Array.from(browsers.keys())) {
			destroyBrowser(id);
		}
		for (const bmp of plateImageCache.values()) {
			try {
				bmp?.close?.();
			} catch {}
		}
		plateImageCache.clear();
		inboundToGuest.length = 0;
	}

	return { hostCall, dispose };
}
