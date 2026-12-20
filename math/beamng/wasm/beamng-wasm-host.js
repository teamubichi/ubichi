import {createTask as createEngine} from "./beamng-wasm-worker.js";
import {createTask as createFiles} from "./beamng-vfs-worker.js";
import {connectAudio} from "./beamng-audio-worklet.js";
const cooperative = window.threadless?.rewrite ? window.threadless : null;
/**
 * Browser Host Page Orchestrator for BeamNG.drive Zero-Gexbox Native Wasm64 Runtime.
 *
 * Allocates the fixed 131,408-page (`0x2_0150_0000`) shared `memory64` address space,
 * hydrates and persists writable user settings/saves in OPFS, mounts `beamng-webgpu.js`
 * (native WebGPU BGPU v2 executor) and `beamng-cef.js` (sandboxed AngularJS/Vue3 UI
 * iframe bridge), connects the lock-free 48 kHz WASAPI `AudioWorklet` SPSC ring, feeds
 * DirectInput8, Win32 `WndProc` messages, Pointer Lock, and XInput gamepads into
 * `BNG_INPUT_SHARED_VA`, and coordinates the dedicated VFS block reader Worker plus up
 * to 64 guest engine/thread WebWorkers without any `gexbox`, Wine, or Linux runtime.
 */

import { createBeamngCefBridge } from "./beamng-cef.js?static=2";
import { createBeamngWebGpuHost } from "./beamng-webgpu.js";

const MEM64_INITIAL_PAGES = 131408n;
const MEM64_MAX_PAGES = MEM64_INITIAL_PAGES;
const MEM64_FIXED_BYTES = 0x201500000;
const CLOCK_ORIGIN_MS = performance.timeOrigin + performance.now();

function detectMemoryTier() {
	try {
		const q = new URLSearchParams(window.location.search).get("st_mem");
		if (q === "critical" || q === "constrained" || q === "standard") return q;
	} catch {}
	const ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "";
	const isCrOS = /CrOS/i.test(ua);
	const mem = typeof navigator !== "undefined" && typeof navigator.deviceMemory === "number" ? navigator.deviceMemory : undefined;
	const cores = typeof navigator !== "undefined" && typeof navigator.hardwareConcurrency === "number" ? navigator.hardwareConcurrency : 4;
	if ((mem !== undefined && mem <= 2) || (isCrOS && mem !== undefined && mem <= 4 && cores <= 2)) return "critical";
	if ((mem !== undefined && mem <= 4) || (isCrOS && mem === undefined)) return "constrained";
	return mem === undefined ? "unknown" : "standard";
}
const MEM_TIER = "critical";
const LOW_RAM = MEM_TIER === "critical" || MEM_TIER === "constrained";

const BNG_KERNEL_FATAL_FLAG = 0x0a000008;
const BNG_KERNEL_USER_FILE_COUNT = 0x0a000010;
const BNG_KERNEL_LOW_RAM_FLAG = 0x0a000014;
const BNG_KERNEL_WORKER_ALIVE = 0x0a000610;
const BNG_HOST_IPC_MAILBOX_BASE = 0x0a008000;
const BNG_HOST_IPC_STRIDE = 64;
const BNG_USER_OVERLAY_BLOOM_VA = 0x0a00d000;

const BNG_INPUT_SHARED_VA = 0x0a090000;
const BNG_INP_WIDTH_VA = BNG_INPUT_SHARED_VA + 0x0000;
const BNG_INP_HEIGHT_VA = BNG_INPUT_SHARED_VA + 0x0004;
const BNG_INP_CURSOR_X_VA = BNG_INPUT_SHARED_VA + 0x0008;
const BNG_INP_CURSOR_Y_VA = BNG_INPUT_SHARED_VA + 0x000c;
const BNG_INP_REL_DX_VA = BNG_INPUT_SHARED_VA + 0x0010;
const BNG_INP_REL_DY_VA = BNG_INPUT_SHARED_VA + 0x0014;
const BNG_INP_REL_DZ_VA = BNG_INPUT_SHARED_VA + 0x0018;
const BNG_INP_FOCUS_VA = BNG_INPUT_SHARED_VA + 0x001c;
const BNG_INP_TOUCH_VA = BNG_INPUT_SHARED_VA + 0x0020;
const BNG_INP_DIK_VA = BNG_INPUT_SHARED_VA + 0x0100;
const BNG_INP_VK_VA = BNG_INPUT_SHARED_VA + 0x0200;
const BNG_INP_MBTN_VA = BNG_INPUT_SHARED_VA + 0x0300;
const BNG_INP_XINPUT_VA = BNG_INPUT_SHARED_VA + 0x0400;
const BNG_INP_MSG_HEAD_VA = BNG_INPUT_SHARED_VA + 0x1000;
const BNG_INP_MSG_TAIL_VA = BNG_INPUT_SHARED_VA + 0x1004;
const BNG_INP_MSG_RING_VA = BNG_INPUT_SHARED_VA + 0x1020;
const BNG_INP_MSG_CAP = 256;

const BNG_AUDIO_RING_VA = 0x0a0a0000;
const BNG_LUA_JIT_SHARED_VA = 0x0aa00000;
const BNG_BGPU_MAILBOX_VA = 0x0afa0000;
const BNG_BGPU_SLOT_STRIDE = 128;
const BNG_BGPU_SEAL_READY = 1;
const BNG_BGPU_SEAL_SPILLED = 2;

const BNG_EXE_BASE = 0x0b000000;
const BNG_PHYS_BASE = 0x0d1b0000;
const BNG_TORQUE_GFX_BASE = 0x0e000000;
const BNG_CEF_DLL_BASE = 0x0e200000;

const WM_SIZE = 0x0005;
const WM_SETFOCUS = 0x0007;
const WM_KILLFOCUS = 0x0008;
const WM_ACTIVATEAPP = 0x001c;
const WM_KEYDOWN = 0x0100;
const WM_KEYUP = 0x0101;
const WM_MOUSEMOVE = 0x0200;
const WM_LBUTTONDOWN = 0x0201;
const WM_LBUTTONUP = 0x0202;
const WM_RBUTTONDOWN = 0x0204;
const WM_RBUTTONUP = 0x0205;
const WM_MBUTTONDOWN = 0x0207;
const WM_MBUTTONUP = 0x0208;
const WM_MOUSEWHEEL = 0x020a;

const BNG_USER_FS_STAT = 1;
const BNG_USER_FS_READ = 2;
const BNG_USER_FS_WRITE = 3;
const BNG_USER_FS_TRUNCATE = 4;
const BNG_USER_FS_MKDIR = 5;
const BNG_USER_FS_DELETE = 6;
const BNG_USER_FS_RENAME = 7;
const BNG_USER_FS_LIST = 8;

const DEFAULT_UNIT_KEYS = [
	"05b3249c913c65d23df9038bd61f9c5826a8b820a2793663ae341c2fabd4d4ba",
	"regions/05b3249c913c65d23df9038bd61f9c5826a8b820a2793663ae341c2fabd4d4ba",
	"9d6598467e465214e897f32772df421d0911e99123c6985fdf9fd11dc544cf50",
	"regions/9d6598467e465214e897f32772df421d0911e99123c6985fdf9fd11dc544cf50",
	"e3ed1dd5131c5d53add6f508c793e8de79a6e8d947870b4d7fed9d8e9a1650c4",
	"69e7148d2d447805f4f1533dd4b31500b2b86bb280b9701bfbe1f5284ab3918f",
	"dd32cb8c3636ab1f905ab4791d9df920704796afae542d1ccd63ad92c2d426a2",
	"f1d30784260308a5bac3cb49e482311076e85b41688789b2043f40e74f70c112",
];

const PE_IMAGE_SPECS = [
	{
		relPath: "Bin64/BeamNG.drive.x64.exe",
		name: "BeamNG.drive.x64.exe",
		winPath: "G:\\Bin64\\BeamNG.drive.x64.exe",
		base: BNG_EXE_BASE,
	},
	{
		relPath: "Bin64/libbeamng.x64.dll",
		name: "libbeamng.x64.dll",
		winPath: "G:\\Bin64\\libbeamng.x64.dll",
		base: BNG_PHYS_BASE,
	},
	{
		relPath: "Bin64/beamng_torque.dll",
		name: "beamng_torque.dll",
		winPath: "G:\\Bin64\\beamng_torque.dll",
		base: BNG_TORQUE_GFX_BASE,
	},
	{
		relPath: "Bin64/libcef.dll",
		name: "libcef.dll",
		winPath: "G:\\Bin64\\libcef.dll",
		base: BNG_CEF_DLL_BASE,
	},
];

// KeyboardEvent.code -> [DIK scancode, Win32 VK]
const CODE_TO_DIK_VK = {
	Escape: [0x01, 0x1b],
	Digit1: [0x02, 0x31],
	Digit2: [0x03, 0x32],
	Digit3: [0x04, 0x33],
	Digit4: [0x05, 0x34],
	Digit5: [0x06, 0x35],
	Digit6: [0x07, 0x36],
	Digit7: [0x08, 0x37],
	Digit8: [0x09, 0x38],
	Digit9: [0x0a, 0x39],
	Digit0: [0x0b, 0x30],
	Minus: [0x0c, 0xbd],
	Equal: [0x0d, 0xbb],
	Backspace: [0x0e, 0x08],
	Tab: [0x0f, 0x09],
	KeyQ: [0x10, 0x51],
	KeyW: [0x11, 0x57],
	KeyE: [0x12, 0x45],
	KeyR: [0x13, 0x52],
	KeyT: [0x14, 0x54],
	KeyY: [0x15, 0x59],
	KeyU: [0x16, 0x55],
	KeyI: [0x17, 0x49],
	KeyO: [0x18, 0x4f],
	KeyP: [0x19, 0x50],
	BracketLeft: [0x1a, 0xdb],
	BracketRight: [0x1b, 0xdd],
	Enter: [0x1c, 0x0d],
	ControlLeft: [0x1d, 0xa2],
	KeyA: [0x1e, 0x41],
	KeyS: [0x1f, 0x53],
	KeyD: [0x20, 0x44],
	KeyF: [0x21, 0x46],
	KeyG: [0x22, 0x47],
	KeyH: [0x23, 0x48],
	KeyJ: [0x24, 0x4a],
	KeyK: [0x25, 0x4b],
	KeyL: [0x26, 0x4c],
	Semicolon: [0x27, 0xba],
	Quote: [0x28, 0xde],
	Backquote: [0x29, 0xc0],
	ShiftLeft: [0x2a, 0xa0],
	Backslash: [0x2b, 0xdc],
	KeyZ: [0x2c, 0x5a],
	KeyX: [0x2d, 0x58],
	KeyC: [0x2e, 0x43],
	KeyV: [0x2f, 0x56],
	KeyB: [0x30, 0x42],
	KeyN: [0x31, 0x4e],
	KeyM: [0x32, 0x4d],
	Comma: [0x33, 0xbc],
	Period: [0x34, 0xbe],
	Slash: [0x35, 0xbf],
	ShiftRight: [0x36, 0xa1],
	NumpadMultiply: [0x37, 0x6a],
	AltLeft: [0x38, 0xa4],
	Space: [0x39, 0x20],
	CapsLock: [0x3a, 0x14],
	F1: [0x3b, 0x70],
	F2: [0x3c, 0x71],
	F3: [0x3d, 0x72],
	F4: [0x3e, 0x73],
	F5: [0x3f, 0x74],
	F6: [0x40, 0x75],
	F7: [0x41, 0x76],
	F8: [0x42, 0x77],
	F9: [0x43, 0x78],
	F10: [0x44, 0x79],
	NumLock: [0x45, 0x90],
	ScrollLock: [0x46, 0x91],
	Numpad7: [0x47, 0x67],
	Numpad8: [0x48, 0x68],
	Numpad9: [0x49, 0x69],
	NumpadSubtract: [0x4a, 0x6d],
	Numpad4: [0x4b, 0x64],
	Numpad5: [0x4c, 0x65],
	Numpad6: [0x4d, 0x66],
	NumpadAdd: [0x4e, 0x6b],
	Numpad1: [0x4f, 0x61],
	Numpad2: [0x50, 0x62],
	Numpad3: [0x51, 0x63],
	Numpad0: [0x52, 0x60],
	NumpadDecimal: [0x53, 0x6e],
	F11: [0x57, 0x7a],
	F12: [0x58, 0x7b],
	NumpadEnter: [0x9c, 0x0d],
	ControlRight: [0x9d, 0xa3],
	NumpadDivide: [0xb5, 0x6f],
	AltRight: [0xb8, 0xa5],
	Home: [0xc7, 0x24],
	ArrowUp: [0xc8, 0x26],
	PageUp: [0xc9, 0x21],
	ArrowLeft: [0xcb, 0x25],
	ArrowRight: [0xcd, 0x27],
	End: [0xcf, 0x23],
	ArrowDown: [0xd0, 0x28],
	PageDown: [0xd1, 0x22],
	Insert: [0xd2, 0x2d],
	Delete: [0xd3, 0x2e],
};

const UTF8_DEC = new TextDecoder();
const UTF8_ENC = new TextEncoder();

const stageEl = document.getElementById("stage");
const canvasEl = document.getElementById("game-canvas");

let memory = null;
let vfsWorker = null;
let gfxWorker = null;
let gfxResizeObserver = null;
let gfxResizeTimer = null;
let gfxStatsSab = null;
let gfxStatsU32 = null;
let gfxStatsF64 = null;
let beamngGfx = null;
let beamngCef = null;
let audioCtx = null;
let audioNode = null;

let readyReported = false;
let fatalReported = false;
let currentScreen = "boot";
let xinputPacketCounter = 1;

// Active engine & guest thread Workers (`tid -> { worker, gen }`)
const engineWorkers = new Map();
const pendingWorkerSpawns = [];
let ftabLayout = null; // { thunkCount, totalFtabSlots, unitTableBases: Map<key, tableBase> }

// Pre-compiled Wasm modules shared with every spawned guest thread Worker
let compiledCoreMod = null;
let compiledJitMod = null;
let compiledUnitMods = []; // [{ key, mod, entriesAb }]
let rawManifestFiles = [];
let workerScriptUrl = "./beamng-wasm-worker.js";

const BUILTIN_USER_DIRS = new Set([
	"",
	"tmp",
	"temp",
	"user",
	"user/temp",
	"user/settings",
	"user/vehicles",
	"user/replays",
	"settings",
]);

// Writable user overlay (`lowerRelPath -> { path, data: Uint8Array }`) + serialized/debounced OPFS persistence
const userFiles = new Map();
const userDirs = new Set(BUILTIN_USER_DIRS);
let opfsUserRoot = null;
const dirtyOpfsOps = new Map(); // lower -> { kind: "write" | "delete", path: string }
let opfsDebounceTimer = null;
let opfsFlushChain = Promise.resolve();

function reportParent(stage, extra = {}) {
	if (window.parent && window.parent !== window) {
		try {
			window.parent.postMessage({ type: "stellite:webport", stage, ...extra }, window.location.origin);
		} catch {}
	}
}

/**
 * A page the game asks to open, sent as {"url": "https://example.com/"}: the player hosting this page asks how to open it, in
 * another tab, through the same host call a game page makes with `stelliteControls.game.open`. Only an http(s)
 * address goes up, and the player checks it again
 */
function askOpen(arg) {
	const raw = typeof arg === "string" ? arg : arg && typeof arg === "object" ? arg.url : null;
	const url = typeof raw === "string" ? raw.trim() : "";
	if (!url || url.length > 2048 || !/^https?:\/\//i.test(url)) return false;
	if (!window.parent || window.parent === window) return false;
	try {
		window.parent.postMessage({ type: "stellite-game-host", call: "open", url }, window.location.origin);
	} catch {
		return false;
	}
	return true;
}

function markReady() {
	document.getElementById("boot-status")?.remove();
	if (readyReported || fatalReported) return;
	readyReported = true;
	reportParent("ready");
}

function sanitizeUiErrorText(raw) {
	const firstTwo = String(raw || "The native engine stopped unexpectedly")
		.split(/\r?\n/)
		.map((l) => l.trim().replace(/\.+$/, ""))
		.filter((l) => l && !l.startsWith("at "));
	return firstTwo.slice(0, 2).join("\n") || "The native engine stopped unexpectedly";
}

function terminateAllWorkers() {
	if (cooperative) {
		if (memory) Atomics.store(new Int32Array(memory.buffer, BNG_KERNEL_FATAL_FLAG, 1), 0, 1);
		cooperative.stop();
	}
	for (const entry of engineWorkers.values()) {
		try {
			entry.worker.terminate();
		} catch {}
	}
	engineWorkers.clear();
	try {
		vfsWorker?.terminate();
	} catch {}
	vfsWorker = null;
	if (gfxResizeTimer !== null) {
		clearTimeout(gfxResizeTimer);
		gfxResizeTimer = null;
	}
	try {
		gfxResizeObserver?.disconnect();
	} catch {}
	gfxResizeObserver = null;
	try {
		gfxWorker?.terminate();
	} catch {}
	gfxWorker = null;
}

window.addEventListener("pagehide", () => {
	// Release the shared heap's worker and audio references before another launch.
	fatalReported = true;
	pendingWorkerSpawns.length = 0;
	try { audioNode?.disconnect(); audioNode?.port?.close(); } catch {}
	audioCtx?.close().catch(() => {});
	try { beamngCef?.dispose?.(); } catch {}
	try { beamngGfx?.dispose?.(); } catch {}
	terminateAllWorkers();
	hostMemDv = compiledCoreMod = compiledJitMod = null;
	compiledUnitMods.length = 0;
	audioNode = audioCtx = beamngCef = beamngGfx = memory = null;
}, {once:true});
window.addEventListener("pageshow", event => {
	if (event.persisted) location.reload();
});

function failFatal(message, detail = null) {
	document.getElementById("boot-status")?.remove();
	if (fatalReported) return;
	fatalReported = true;
	const cleanMsg = sanitizeUiErrorText(message);
	console.error("[beamng-wasm-host]", cleanMsg, detail || "");
	const notice = document.createElement("div");
	notice.style.cssText = "position:fixed;inset:20%;padding:24px;background:#171a24;color:white;white-space:pre-wrap;z-index:99999;border-radius:12px";
	notice.textContent = cleanMsg + "\n\n" + String(detail?.message || detail || "");
	document.body.appendChild(notice);
	if (memory) {
		try {
			Atomics.store(new Int32Array(memory.buffer, BNG_KERNEL_FATAL_FLAG, 1), 0, 1);
		} catch {}
	}
	terminateAllWorkers();
	reportParent("error", { message: cleanMsg });
}

function appendLog(text) {
	if (!text) return;
	const status=document.getElementById("boot-status");
	if (status) {
		if (text.includes("WinMainCRTStartup")) status.textContent="Reading game archives…";
		if (text.includes("Game Engine Lua VM started")) status.textContent="Starting game scripts…";
		if (text.includes("see if ui is loaded")) status.textContent="Preparing the main menu…";
	}
	const trimmed = String(text).replace(/\n+$/, "");
	if (trimmed) console.log(trimmed);
}

function normalizeRelPath(raw) {
	return String(raw || "")
		.replace(/\\/g, "/")
		.replace(/^\/+|\/+$/g, "");
}

function isTransientTmpPath(lowerRel) {
	return (
		lowerRel === "tmp" ||
		lowerRel.startsWith("tmp/") ||
		lowerRel === "temp" ||
		lowerRel.startsWith("temp/") ||
		lowerRel === "user/temp" ||
		lowerRel.startsWith("user/temp/") ||
		lowerRel.includes("/temp/")
	);
}

const BLOOM_SEEDS = [0x811c9dc5, 0x9e3779b9, 0x85ebca6b];

function registerOverlayBloomPath(relPath) {
	if (!memory || !relPath) return;
	const bytes = UTF8_ENC.encode(relPath);
	const words = new Uint32Array(memory.buffer, BNG_USER_OVERLAY_BLOOM_VA, 2048);
	for (let k = 0; k < 3; k++) {
		let h = BLOOM_SEEDS[k] >>> 0;
		for (let i = 0; i < bytes.byteLength; i++) {
			let c = bytes[i];
			if (c >= 65 && c <= 90) c += 32;
			if (c === 92) c = 47;
			h = Math.imul((h ^ c) >>> 0, 0x01000193) >>> 0;
		}
		const bit = h & 0xffff;
		Atomics.or(words, bit >>> 5, 1 << (bit & 31));
	}
	const countArr = new Uint32Array(memory.buffer, BNG_KERNEL_USER_FILE_COUNT, 1);
	Atomics.add(countArr, 0, 1);
}

function ensureUserDirChain(relPath) {
	const parts = normalizeRelPath(relPath).split("/").filter(Boolean);
	let curLower = "";
	let curRaw = "";
	for (let i = 0; i < parts.length; i++) {
		curLower = curLower ? `${curLower}/${parts[i].toLowerCase()}` : parts[i].toLowerCase();
		curRaw = curRaw ? `${curRaw}/${parts[i]}` : parts[i];
		if (!userDirs.has(curLower)) {
			userDirs.add(curLower);
			if (!BUILTIN_USER_DIRS.has(curLower)) registerOverlayBloomPath(curRaw);
		}
	}
}

async function initOpfsUserStore() {
	if (!navigator.storage || typeof navigator.storage.getDirectory !== "function") return;
	try {
		const root = await navigator.storage.getDirectory();
		let dir = root;
		for (const seg of ["stellite", "beamng-wasm", "user-vfs"]) {
			dir = await dir.getDirectoryHandle(seg, { create: true });
		}
		opfsUserRoot = dir;

		async function hydrateWalk(handle, prefix) {
			for await (const [name, entry] of handle.entries()) {
				const rel = prefix ? `${prefix}/${name}` : name;
				const lower = rel.toLowerCase();
				if (isTransientTmpPath(lower)) continue;
				if (entry.kind === "directory") {
					if (!userDirs.has(lower)) {
						userDirs.add(lower);
						if (!BUILTIN_USER_DIRS.has(lower)) registerOverlayBloomPath(rel);
					}
					await hydrateWalk(entry, rel);
				} else {
					const file = await entry.getFile();
					const bytes = new Uint8Array(await file.arrayBuffer());
					const slash = rel.lastIndexOf("/");
					if (slash > 0) ensureUserDirChain(rel.slice(0, slash));
					userFiles.set(lower, { path: rel, buf: bytes, len: bytes.byteLength });
					registerOverlayBloomPath(rel);
				}
			}
		}
		await hydrateWalk(opfsUserRoot, "");
	} catch (err) {
		console.warn("[beamng-wasm-host] OPFS user overlay unavailable, running in-memory:", err);
		opfsUserRoot = null;
	}
}

function enqueueDirtyOpfsFlush() {
	if (!opfsUserRoot || dirtyOpfsOps.size === 0) return opfsFlushChain;
	if (opfsDebounceTimer !== null) {
		clearTimeout(opfsDebounceTimer);
		opfsDebounceTimer = null;
	}
	const batch = Array.from(dirtyOpfsOps.entries());
	dirtyOpfsOps.clear();

	opfsFlushChain = opfsFlushChain.then(async () => {
		if (!opfsUserRoot) return;
		for (const [lower, item] of batch) {
			try {
				const parts = item.path.split("/").filter(Boolean);
				if (parts.length === 0) continue;
				if (item.kind === "write") {
					const live = userFiles.get(lower);
					if (!live) continue;
					const snapshot = live.buf.slice(0, live.len);
					let dir = opfsUserRoot;
					for (let i = 0; i < parts.length - 1; i++) {
						dir = await dir.getDirectoryHandle(parts[i], { create: true });
					}
					const fh = await dir.getFileHandle(parts[parts.length - 1], { create: true });
					const writable = await fh.createWritable();
					await writable.write(snapshot);
					await writable.close();
				} else {
					let dir = opfsUserRoot;
					for (let i = 0; i < parts.length - 1; i++) {
						dir = await dir.getDirectoryHandle(parts[i], { create: false });
					}
					await dir.removeEntry(parts[parts.length - 1], { recursive: true });
				}
			} catch {}
		}
	});
	return opfsFlushChain;
}

let opfsNextFlushAt = 0;

function scheduleOpfsFlushSoon(delayMs = 150) {
	if (!opfsUserRoot) return;
	const deadline = performance.now() + delayMs;
	if (opfsDebounceTimer !== null) {
		if (deadline >= opfsNextFlushAt) return;
		clearTimeout(opfsDebounceTimer);
		opfsDebounceTimer = null;
	}
	opfsNextFlushAt = deadline;
	opfsDebounceTimer = setTimeout(() => {
		opfsDebounceTimer = null;
		opfsNextFlushAt = 0;
		void enqueueDirtyOpfsFlush();
	}, delayMs);
}

function scheduleOpfsWrite(relPath) {
	const lower = relPath.toLowerCase();
	if (!opfsUserRoot || isTransientTmpPath(lower)) return;
	dirtyOpfsOps.set(lower, { kind: "write", path: relPath });
	const isLog = lower.endsWith(".log");
	scheduleOpfsFlushSoon(isLog ? 2000 : 150);
}

function scheduleOpfsDelete(relPath) {
	const lower = relPath.toLowerCase();
	if (!opfsUserRoot || isTransientTmpPath(lower)) return;
	dirtyOpfsOps.set(lower, { kind: "delete", path: relPath });
	scheduleOpfsFlushSoon();
}

async function flushPendingOpfsWrites() {
	await enqueueDirtyOpfsFlush();
}

let hostMemDv = null;
const BGPU_MAX_RETAINED_CAP = 24 * 1024 * 1024;
const USER_FILE_MAX_RETAINED_CAP = 1024 * 1024;

function readGuestBytesCopy(ptr, len) {
	if (!len) return new Uint8Array(0);
	const out = new Uint8Array(len);
	out.set(new Uint8Array(memory.buffer, ptr, len));
	return out;
}

function isBgpuTmpFile(lower) {
	return lower.startsWith("tmp/bgpu-") && lower.endsWith(".bin");
}

function handleUserFsOp(op, pathPtr, pathLen, bufPtr, bufLen, offsetBig, outU64Ptr) {
	const rawRel = normalizeRelPath(UTF8_DEC.decode(readGuestBytesCopy(pathPtr, pathLen)));
	const lower = rawRel.toLowerCase();
	const dv = hostMemDv || new DataView(memory.buffer);

	switch (op) {
		case BNG_USER_FS_STAT: {
			if (userFiles.has(lower)) {
				const entry = userFiles.get(lower);
				if (outU64Ptr) {
					dv.setBigUint64(outU64Ptr, BigInt(entry.len), true);
					dv.setBigUint64(outU64Ptr + 8, 2n, true);
				}
				return 0;
			}
			if (userDirs.has(lower)) {
				if (outU64Ptr) {
					dv.setBigUint64(outU64Ptr, 0n, true);
					dv.setBigUint64(outU64Ptr + 8, 1n, true);
				}
				return 0;
			}
			if (outU64Ptr) {
				dv.setBigUint64(outU64Ptr, 0n, true);
				dv.setBigUint64(outU64Ptr + 8, 0n, true);
			}
			return -1;
		}
		case BNG_USER_FS_READ: {
			const entry = userFiles.get(lower);
			if (!entry) return -1;
			const off = Number(offsetBig);
			if (!Number.isSafeInteger(off) || off < 0 || off >= entry.len || bufLen === 0) return 0;
			const take = Math.min(bufLen, entry.len - off);
			new Uint8Array(memory.buffer, bufPtr, take).set(entry.buf.subarray(off, off + take));
			return take;
		}
		case BNG_USER_FS_WRITE: {
			const off = Number(offsetBig);
			if (!Number.isSafeInteger(off) || off < 0) return -1;
			let entry = userFiles.get(lower);
			const slash = rawRel.lastIndexOf("/");
			if (slash > 0) ensureUserDirChain(rawRel.slice(0, slash));
			const needed = off + bufLen;
			const bgpu = isBgpuTmpFile(lower);
			if (!entry) {
				const cap = Math.max(needed, bgpu ? 262144 : 4096);
				const buf = new Uint8Array(cap);
				if (bufLen > 0) {
					buf.set(new Uint8Array(memory.buffer, bufPtr, bufLen), off);
				}
				entry = { path: rawRel, buf, len: needed };
				userFiles.set(lower, entry);
				registerOverlayBloomPath(rawRel);
			} else {
				if (needed > entry.buf.byteLength) {
					const cap = Math.max(needed, entry.buf.byteLength * 2, bgpu ? 262144 : 4096);
					const grown = new Uint8Array(cap);
					if (entry.len > 0) {
						grown.set(entry.buf.subarray(0, entry.len), 0);
					}
					entry.buf = grown;
				} else if (off > entry.len) {
					entry.buf.fill(0, entry.len, off);
				}
				if (bufLen > 0) {
					entry.buf.set(new Uint8Array(memory.buffer, bufPtr, bufLen), off);
				}
				if (needed > entry.len) {
					entry.len = needed;
				}
			}
			if (outU64Ptr) {
				dv.setBigUint64(outU64Ptr, BigInt(entry.len), true);
			}
			scheduleOpfsWrite(entry.path);
			return bufLen;
		}
		case BNG_USER_FS_TRUNCATE: {
			const targetLen = Number(offsetBig);
			if (!Number.isSafeInteger(targetLen) || targetLen < 0) return -1;
			const slash = rawRel.lastIndexOf("/");
			if (slash > 0) ensureUserDirChain(rawRel.slice(0, slash));
			const bgpu = isBgpuTmpFile(lower);
			const maxRetain = bgpu ? BGPU_MAX_RETAINED_CAP : USER_FILE_MAX_RETAINED_CAP;
			let entry = userFiles.get(lower);
			if (!entry) {
				const cap = Math.max(targetLen, bgpu ? 262144 : 0);
				entry = { path: rawRel, buf: new Uint8Array(cap), len: targetLen };
				userFiles.set(lower, entry);
				registerOverlayBloomPath(rawRel);
			} else if (targetLen > entry.buf.byteLength) {
				const cap = Math.max(targetLen, entry.buf.byteLength * 2, bgpu ? 262144 : 4096);
				const grown = new Uint8Array(cap);
				if (entry.len > 0) {
					grown.set(entry.buf.subarray(0, entry.len), 0);
				}
				entry.buf = grown;
				entry.len = targetLen;
			} else if (targetLen === 0 && entry.buf.byteLength > maxRetain) {
				entry.buf = new Uint8Array(maxRetain);
				entry.len = 0;
			} else {
				if (targetLen > entry.len) {
					entry.buf.fill(0, entry.len, targetLen);
				}
				entry.len = targetLen;
			}
			if (outU64Ptr) {
				dv.setBigUint64(outU64Ptr, BigInt(entry.len), true);
			}
			scheduleOpfsWrite(entry.path);
			return 0;
		}
		case BNG_USER_FS_MKDIR: {
			if (rawRel) ensureUserDirChain(rawRel);
			return 0;
		}
		case BNG_USER_FS_DELETE: {
			if (userFiles.has(lower)) {
				const old = userFiles.get(lower);
				userFiles.delete(lower);
				scheduleOpfsDelete(old.path);
				return 0;
			}
			if (lower && userDirs.has(lower)) {
				userDirs.delete(lower);
				scheduleOpfsDelete(rawRel);
				return 0;
			}
			return 0;
		}
		case BNG_USER_FS_RENAME: {
			const dstRel = normalizeRelPath(UTF8_DEC.decode(readGuestBytesCopy(bufPtr, bufLen)));
			const dstLower = dstRel.toLowerCase();
			const entry = userFiles.get(lower);
			if (!entry || !dstRel) return -1;
			userFiles.delete(lower);
			scheduleOpfsDelete(entry.path);
			const slash = dstRel.lastIndexOf("/");
			if (slash > 0) ensureUserDirChain(dstRel.slice(0, slash));
			const moved = { path: dstRel, buf: entry.buf, len: entry.len };
			userFiles.set(dstLower, moved);
			registerOverlayBloomPath(dstRel);
			scheduleOpfsWrite(moved.path);
			return 0;
		}
		case BNG_USER_FS_LIST: {
			const prefix = lower ? `${lower}/` : "";
			const seen = new Map(); // childLower -> { isDir, size, name }

			for (const dirLower of userDirs) {
				if (!dirLower || !dirLower.startsWith(prefix)) continue;
				const rest = dirLower.slice(prefix.length);
				if (!rest || rest.includes("/")) continue;
				if (!seen.has(rest)) {
					seen.set(rest, { isDir: true, size: 0, name: rest });
				}
			}
			for (const [fileLower, entry] of userFiles.entries()) {
				if (!fileLower.startsWith(prefix)) continue;
				const rest = fileLower.slice(prefix.length);
				const slash = rest.indexOf("/");
				if (slash < 0) {
					const origLeaf = entry.path.slice(entry.path.lastIndexOf("/") + 1);
					seen.set(rest, { isDir: false, size: entry.len, name: origLeaf });
				} else {
					const childDirLower = rest.slice(0, slash);
					if (!seen.has(childDirLower)) {
						const origAfter = entry.path.slice(prefix.length);
						const origDir = origAfter.slice(0, origAfter.indexOf("/"));
						seen.set(childDirLower, { isDir: true, size: 0, name: origDir || childDirLower });
					}
				}
			}

			let out = "";
			for (const item of seen.values()) {
				out += `${item.isDir ? "D" : "F"}\t${item.size}\t${item.name}\n`;
			}
			const encoded = UTF8_ENC.encode(out);
			const take = Math.min(bufLen, encoded.byteLength);
			if (take > 0 && bufPtr) {
				new Uint8Array(memory.buffer, bufPtr, take).set(encoded.subarray(0, take));
			}
			return take;
		}
		default:
			return -1;
	}
}

async function serveHostIpc(tid) {
	if (!memory || fatalReported || !Number.isInteger(tid) || tid < 0 || tid >= 64) return;
	const boxOff = BNG_HOST_IPC_MAILBOX_BASE + tid * BNG_HOST_IPC_STRIDE;
	const i32 = new Int32Array(memory.buffer, boxOff, 4);
	if (Atomics.compareExchange(i32, 0, 1, 3) !== 1) return;

	const dv = new DataView(memory.buffer, boxOff, BNG_HOST_IPC_STRIDE);
	const kind = dv.getInt32(4, true);
	const op = dv.getInt32(8, true);
	const a0 = dv.getBigUint64(16, true);
	const a1 = dv.getBigUint64(24, true);
	const a2 = dv.getBigUint64(32, true);
	const a3 = dv.getBigUint64(40, true);
	const a4 = dv.getBigUint64(48, true);

	let result = -1;
	try {
		if (kind === 1) {
			// host_gex_device_ipc(reqPtr, reqLen, replyPtr, replyCap)
			const reqPtr = Number(a0);
			const replyPtr = Number(a1);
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

			let replyObj = null;
			if (channel === "stellite-beamng-gfx" && beamngGfx) {
				replyObj = await beamngGfx.hostCall(parsed);
			} else if (channel === "stellite-beamng-cef" && beamngCef) {
				replyObj = await beamngCef.hostCall(parsed);
			} else if (channel === "stellite-state") {
				handleGameState(parsed);
				replyObj = true;
			} else if (channel === "stellite-open") {
				replyObj = askOpen(parsed);
			} else {
				replyObj = { ok: false };
			}

			const jsonBytes = UTF8_ENC.encode(JSON.stringify(replyObj ?? null));
			const replyBytes = new Uint8Array(1 + jsonBytes.byteLength);
			replyBytes[0] = 0; // Leading status byte 0x00 per /dev/gex-host wire protocol
			replyBytes.set(jsonBytes, 1);
			const writeLen = Math.min(replyCap, replyBytes.byteLength);
			if (writeLen > 0 && replyPtr) {
				new Uint8Array(memory.buffer, replyPtr, writeLen).set(replyBytes.subarray(0, writeLen));
			}
			result = writeLen;
		} else if (kind === 2) {
			// host_user_fs_op(op, pathPtr, pathLen, bufPtr, bufLen, offset, outU64Ptr)
			const pathPtr = Number(a0);
			const bufPtr = Number(a1);
			const offsetBig = a2;
			const pathLen = Number(a3 & 0xffffffffn) >>> 0;
			const bufLen = Number((a3 >> 32n) & 0xffffffffn) >>> 0;
			const outU64Ptr = Number(a4);
			result = handleUserFsOp(op, pathPtr, pathLen, bufPtr, bufLen, offsetBig, outU64Ptr);
		}
	} catch (err) {
		console.error(`[beamng-wasm-host] host-ipc error (kind=${kind} op=${op} tid=${tid}):`, err);
		result = -1;
	}

	dv.setInt32(12, result | 0, true);
	Atomics.store(i32, 0, 2);
	Atomics.notify(i32, 0, 1);
}

function handleGameState(state) {
	if (!state || typeof state !== "object") return;
	if (typeof state.screen === "string") {
		currentScreen = state.screen;
	}
}

function pushWin32Message(msg, wpBig, lpBig) {
	if (!memory) return;
	const headArr = new Uint32Array(memory.buffer, BNG_INP_MSG_HEAD_VA, 1);
	const tailArr = new Uint32Array(memory.buffer, BNG_INP_MSG_TAIL_VA, 1);
	for (;;) {
		const head = Atomics.load(headArr, 0) >>> 0;
		const tail = Atomics.load(tailArr, 0) >>> 0;
		if (((tail - head) >>> 0) >= BNG_INP_MSG_CAP) return;
		const slotOff = BNG_INP_MSG_RING_VA + (tail % BNG_INP_MSG_CAP) * 32;
		const readyArr = new Uint32Array(memory.buffer, slotOff + 12, 1);
		if (Atomics.load(readyArr, 0) !== 0) return;
		if (Atomics.compareExchange(tailArr, 0, tail, (tail + 1) >>> 0) === tail) {
			const dv = new DataView(memory.buffer, slotOff, 32);
			dv.setBigUint64(0, 0n, true); // 0 -> main HWND in torque_user_audio_steam_wasm.c
			dv.setUint32(8, msg >>> 0, true);
			dv.setBigUint64(16, BigInt.asUintN(64, BigInt(wpBig)), true);
			dv.setBigUint64(24, BigInt.asUintN(64, BigInt(lpBig)), true);
			Atomics.store(readyArr, 0, 1);
			return;
		}
	}
}

function ensureAudioUnlocked() {
	if (!audioCtx && typeof AudioContext === "function") {
		try {
			const ctx = new AudioContext({ sampleRate: 48000, latencyHint: "interactive" });
			audioCtx = ctx;
			if (cooperative) audioNode=connectAudio(ctx,memory,BNG_AUDIO_RING_VA);
			else ctx.audioWorklet
				.addModule("./beamng-audio-worklet.js")
				.then(() => {
					if (fatalReported) return;
					const node = new AudioWorkletNode(ctx, "beamng-wasapi-processor", {
						numberOfInputs: 0,
						numberOfOutputs: 1,
						outputChannelCount: [2],
					});
					node.port.postMessage({ type: "init", memory, ringOffset: BNG_AUDIO_RING_VA });
					node.connect(ctx.destination);
					audioNode = node;
				})
				.catch((err) => {
					console.warn("[beamng-wasm-host] AudioWorklet init warning:", err);
				});
		} catch {}
	}
	if (audioCtx && audioCtx.state === "suspended") {
		audioCtx.resume().catch(() => {});
	}
}

function installInputHandlers() {
	const dikArr = new Uint8Array(memory.buffer, BNG_INP_DIK_VA, 256);
	const vkArr = new Uint8Array(memory.buffer, BNG_INP_VK_VA, 256);
	const mbtnArr = new Uint8Array(memory.buffer, BNG_INP_MBTN_VA, 8);
	const relI32 = new Int32Array(memory.buffer, BNG_INP_REL_DX_VA, 3);
	const dvInp = new DataView(memory.buffer, BNG_INPUT_SHARED_VA, 64);

	dvInp.setUint32(0, 1280, true);
	dvInp.setUint32(4, 720, true);
	dvInp.setUint32(0x1c, 1, true);
	dvInp.setUint32(0x20, matchMedia?.("(pointer: coarse)")?.matches ? 1 : 0, true);

	const clearHeldInput = () => {
		dikArr.fill(0);
		vkArr.fill(0);
		mbtnArr.fill(0);
	};

	const onKey = (ev, isDown) => {
		ensureAudioUnlocked();
		const pair = CODE_TO_DIK_VK[ev.code];
		const dik = pair ? pair[0] : 0;
		const vk = pair ? pair[1] : (ev.keyCode & 0xff);
		if (dik) dikArr[dik] = isDown ? 0x80 : 0;
		if (vk) {
			const wasDown = vkArr[vk] !== 0;
			vkArr[vk] = isDown ? 0x80 : 0;
			const lparam =
				1n |
				(BigInt(dik & 0xff) << 16n) |
				(dik >= 0x80 ? 1n << 24n : 0n) |
				(wasDown && isDown ? 1n << 30n : 0n) |
				(!isDown ? 3n << 30n : 0n);
			pushWin32Message(isDown ? WM_KEYDOWN : WM_KEYUP, BigInt(vk), lparam);
		}
		if (currentScreen === "driving" || currentScreen === "walking") {
			ev.preventDefault();
		}
	};

	window.addEventListener("keydown", (ev) => onKey(ev, true), true);
	window.addEventListener("keyup", (ev) => onKey(ev, false), true);

	const mapClientToGuest = (clientX, clientY) => {
		const canvas = beamngGfx?.getCanvas?.() || stageEl;
		const rect = canvas.getBoundingClientRect();
		const gw = dvInp.getUint32(0, true) || 1280;
		const gh = dvInp.getUint32(4, true) || 720;
		if (!rect.width || !rect.height) return [gw >> 1, gh >> 1];
		const x = Math.max(0, Math.min(gw - 1, Math.round(((clientX - rect.left) / rect.width) * gw)));
		const y = Math.max(0, Math.min(gh - 1, Math.round(((clientY - rect.top) / rect.height) * gh)));
		return [x, y];
	};

	let lastClientX = null;
	let lastClientY = null;

	window.addEventListener("pointermove", (ev) => {
		const [gx, gy] = mapClientToGuest(ev.clientX, ev.clientY);
		dvInp.setInt32(8, gx, true);
		dvInp.setInt32(12, gy, true);

		let dx = Number.isFinite(ev.movementX) ? Math.round(ev.movementX) : 0;
		let dy = Number.isFinite(ev.movementY) ? Math.round(ev.movementY) : 0;
		if (!document.pointerLockElement && lastClientX !== null && lastClientY !== null && dx === 0 && dy === 0) {
			dx = Math.round(ev.clientX - lastClientX);
			dy = Math.round(ev.clientY - lastClientY);
		}
		lastClientX = ev.clientX;
		lastClientY = ev.clientY;

		if (dx !== 0) Atomics.add(relI32, 0, dx);
		if (dy !== 0) Atomics.add(relI32, 1, dy);
		pushWin32Message(WM_MOUSEMOVE, 0n, BigInt(((gy & 0xffff) << 16) | (gx & 0xffff)));
	});

	const domButtonToDirectInput = (btn) => {
		if (btn === 1) return 2; // middle -> DIMOUSESTATE button 2
		if (btn === 2) return 1; // right  -> DIMOUSESTATE button 1
		return btn;
	};

	window.addEventListener("pointerdown", (ev) => {
		ensureAudioUnlocked();
		lastClientX = ev.clientX;
		lastClientY = ev.clientY;
		const [gx, gy] = mapClientToGuest(ev.clientX, ev.clientY);
		dvInp.setInt32(8, gx, true);
		dvInp.setInt32(12, gy, true);

		const btn = ev.button;
		const diBtn = domButtonToDirectInput(btn);
		if (diBtn >= 0 && diBtn < 8) mbtnArr[diBtn] = 0x80;
		const lp = BigInt(((gy & 0xffff) << 16) | (gx & 0xffff));
		if (btn === 0) pushWin32Message(WM_LBUTTONDOWN, 1n, lp);
		else if (btn === 2) pushWin32Message(WM_RBUTTONDOWN, 2n, lp);
		else if (btn === 1) pushWin32Message(WM_MBUTTONDOWN, 0x10n, lp);

		const canvas = beamngGfx?.getCanvas?.();
		if (
			ev.pointerType === "mouse" &&
			btn === 0 &&
			canvas &&
			ev.target === canvas &&
			!document.pointerLockElement &&
			(currentScreen === "driving" || currentScreen === "walking")
		) {
			try {
				Promise.resolve(canvas.requestPointerLock()).catch(() => {});
			} catch {}
		}
	});

	window.addEventListener("pointerup", (ev) => {
		ensureAudioUnlocked();
		const [gx, gy] = mapClientToGuest(ev.clientX, ev.clientY);
		const btn = ev.button;
		const diBtn = domButtonToDirectInput(btn);
		if (diBtn >= 0 && diBtn < 8) mbtnArr[diBtn] = 0;
		const lp = BigInt(((gy & 0xffff) << 16) | (gx & 0xffff));
		if (btn === 0) pushWin32Message(WM_LBUTTONUP, 0n, lp);
		else if (btn === 2) pushWin32Message(WM_RBUTTONUP, 0n, lp);
		else if (btn === 1) pushWin32Message(WM_MBUTTONUP, 0n, lp);
	});

	window.addEventListener(
		"wheel",
		(ev) => {
			const steps = Math.round(-ev.deltaY);
			if (steps !== 0) {
				Atomics.add(relI32, 2, steps);
				const wheelDelta = Math.max(-32768, Math.min(32767, steps * 3)) & 0xffff;
				pushWin32Message(WM_MOUSEWHEEL, BigInt(wheelDelta << 16), 0n);
			}
		},
		{ passive: true },
	);

	window.addEventListener("contextmenu", (ev) => ev.preventDefault());

	window.addEventListener("focus", () => {
		dvInp.setUint32(0x1c, 1, true);
		pushWin32Message(WM_ACTIVATEAPP, 1n, 0n);
		pushWin32Message(WM_SETFOCUS, 0n, 0n);
	});

	window.addEventListener("blur", () => {
		clearHeldInput();
		dvInp.setUint32(0x1c, 0, true);
		pushWin32Message(WM_KILLFOCUS, 0n, 0n);
	});

	document.addEventListener("visibilitychange", () => {
		if (document.hidden) clearHeldInput();
	});

	window.addEventListener("resize", () => {
		// The renderer uses a fixed backbuffer on Low. CSS scales it inside Ubichi.
		if (LOW_RAM) return;
		const canvas = beamngGfx?.getCanvas?.() || stageEl;
		const rect = canvas?.getBoundingClientRect?.();
		if (!rect || rect.width <= 0 || rect.height <= 0) return;
		const w = Math.max(320, Math.min(3840, Math.round(rect.width)));
		const h = Math.max(240, Math.min(2160, Math.round(rect.height)));
		if (dvInp.getUint32(0, true) !== w || dvInp.getUint32(4, true) !== h) {
			dvInp.setUint32(0, w, true);
			dvInp.setUint32(4, h, true);
			pushWin32Message(WM_SIZE, 0n, BigInt(((h & 0xffff) << 16) | (w & 0xffff)));
		}
	});

	// Poll standard HTML5 Gamepads at 60 Hz when connected, or 2 Hz when idle to avoid constant getGamepads() overhead
	let connectedGamepadCount = 0;
	let lastIdleGamepadPoll = 0;
	let xinputWasConnected = false;
	const onGamepadEvent = () => {
		try {
			const pads = navigator.getGamepads?.() || [];
			let cnt = 0;
			for (let i = 0; i < 4; i++) {
				if (pads[i]?.connected) cnt++;
			}
			connectedGamepadCount = cnt;
		} catch {}
	};
	window.addEventListener("gamepadconnected", onGamepadEvent);
	window.addEventListener("gamepaddisconnected", onGamepadEvent);

	const pollGamepads = () => {
		if (!fatalReported && memory && typeof navigator.getGamepads === "function") {
			const now = performance.now();
			const shouldPoll = connectedGamepadCount > 0 || xinputWasConnected || now - lastIdleGamepadPoll >= 500;
			if (shouldPoll) {
				if (connectedGamepadCount === 0) lastIdleGamepadPoll = now;
				let pads = [];
				try {
					pads = navigator.getGamepads() || [];
				} catch {}
				let liveCount = 0;
				const xDv = new DataView(memory.buffer, BNG_INP_XINPUT_VA, 128);
				for (let slot = 0; slot < 4; slot++) {
					const pad = pads[slot];
					const off = slot * 32;
					if (!pad || !pad.connected) {
						if (xinputWasConnected) xDv.setUint32(off + 0, 0, true);
						continue;
					}
					liveCount++;
					const b = pad.buttons || [];
					const ax = pad.axes || [];
					const pressed = (i) => Boolean(b[i]?.pressed || Number(b[i]?.value) >= 0.5);
					let wButtons = 0;
					if (pressed(12)) wButtons |= 0x0001; // DPAD_UP
					if (pressed(13)) wButtons |= 0x0002; // DPAD_DOWN
					if (pressed(14)) wButtons |= 0x0004; // DPAD_LEFT
					if (pressed(15)) wButtons |= 0x0008; // DPAD_RIGHT
					if (pressed(9)) wButtons |= 0x0010; // START
					if (pressed(8)) wButtons |= 0x0020; // BACK
					if (pressed(10)) wButtons |= 0x0040; // LEFT_THUMB
					if (pressed(11)) wButtons |= 0x0080; // RIGHT_THUMB
					if (pressed(4)) wButtons |= 0x0100; // LEFT_SHOULDER
					if (pressed(5)) wButtons |= 0x0200; // RIGHT_SHOULDER
					if (pressed(0)) wButtons |= 0x1000; // A
					if (pressed(1)) wButtons |= 0x2000; // B
					if (pressed(2)) wButtons |= 0x4000; // X
					if (pressed(3)) wButtons |= 0x8000; // Y

					const lt = Math.max(0, Math.min(255, Math.round((Number(b[6]?.value) || 0) * 255)));
					const rt = Math.max(0, Math.min(255, Math.round((Number(b[7]?.value) || 0) * 255)));
					const toThumb = (v, invert) => {
						const f = Math.max(-1, Math.min(1, (Number(v) || 0) * (invert ? -1 : 1)));
						return Math.max(-32768, Math.min(32767, Math.round(f * 32767)));
					};
					const lx = toThumb(ax[0], false);
					const ly = toThumb(ax[1], true);
					const rx = toThumb(ax[2], false);
					const ry = toThumb(ax[3], true);

					xinputPacketCounter = (xinputPacketCounter + 1) >>> 0;
					xDv.setUint32(off + 0, 1, true);
					xDv.setUint32(off + 4, xinputPacketCounter, true);
					xDv.setUint16(off + 8, wButtons, true);
					xDv.setUint8(off + 10, lt);
					xDv.setUint8(off + 11, rt);
					xDv.setInt16(off + 12, lx, true);
					xDv.setInt16(off + 14, ly, true);
					xDv.setInt16(off + 16, rx, true);
					xDv.setInt16(off + 18, ry, true);
				}
				connectedGamepadCount = liveCount;
				xinputWasConnected = liveCount > 0;
			}
		}
		if (!fatalReported) requestAnimationFrame(pollGamepads);
	};
	requestAnimationFrame(pollGamepads);
}

function spawnEngineWorker({ tid, gen = 0, role, startFn = 0n, param = 0n, stackTop = 0n, peImages = null }) {
	if (fatalReported) return;
	const channel = new MessageChannel();
	vfsWorker.postMessage({ type: "connect", port: channel.port1 }, [channel.port1]);
	let gfxPortForWorker = null;
	const transferList = [channel.port2];
	// Only the main engine worker maps these images, once at boot.
	if (peImages) for (const image of peImages) transferList.push(image.bytes);
	if (gfxWorker) {
		const gfxCh = new MessageChannel();
		gfxWorker.postMessage({ type: "connect", portKey: `${tid}:${gen >>> 0}`, port: gfxCh.port1 }, [gfxCh.port1]);
		gfxPortForWorker = gfxCh.port2;
		transferList.push(gfxCh.port2);
	}

	const worker = cooperative ? cooperative.task(createEngine) : new Worker(workerScriptUrl, {
		type: "module",
		name: `beamng-${role}-${tid}-${gen}`,
	});
	engineWorkers.set(tid, { worker, gen: gen >>> 0 });

	worker.onmessage = (ev) => {
		const msg = ev.data;
		if (!msg || typeof msg !== "object") return;
		switch (msg.type) {
			case "log":
				appendLog(msg.text);
				break;
			case "ftab-layout": {
				const baseMap = new Map();
				for (const item of msg.unitTableBases || []) {
					baseMap.set(item.key, item.tableBase);
				}
				ftabLayout = {
					thunkCount: msg.thunkCount >>> 0,
					totalFtabSlots: msg.totalFtabSlots >>> 0,
					unitTableBases: baseMap,
				};
				while (pendingWorkerSpawns.length > 0) {
					spawnEngineWorker(pendingWorkerSpawns.shift());
				}
				break;
			}
			case "spawn-worker": {
				const childCfg = {
					tid: msg.tid >>> 0,
					gen: msg.gen >>> 0,
					role: msg.startFn === 0n ? "threadpool" : "thread",
					startFn: msg.startFn,
					param: msg.param,
					stackTop: msg.stackTop,
				};
				if (!ftabLayout) {
					pendingWorkerSpawns.push(childCfg);
				} else {
					spawnEngineWorker(childCfg);
				}
				break;
			}
			case "host-ipc":
				if (Number.isInteger(msg.tid)) {
					void serveHostIpc(msg.tid);
				}
				break;
			case "thread-exited": {
				const exitedTid = msg.tid >>> 0;
				const exitedGen = msg.gen >>> 0;
				gfxWorker?.postMessage({ type: "disconnect", portKey: `${exitedTid}:${exitedGen}` });
				const active = engineWorkers.get(exitedTid);
				if (active && active.gen === exitedGen) {
					try {
						active.worker.terminate();
					} catch {}
					engineWorkers.delete(exitedTid);
					if (memory && exitedTid > 0 && exitedTid < 64) {
						Atomics.store(new Uint32Array(memory.buffer, BNG_KERNEL_WORKER_ALIVE, 64), exitedTid, 0);
					}
				} else {
					try {
						worker.terminate();
					} catch {}
				}
				break;
			}
			case "fatal": {
				const r = typeof msg.reason === "string" ? msg.reason : "Unhandled runtime fault";
				failFatal(`The native engine stopped unexpectedly\n${r}`, msg.detail || msg.reason);
				break;
			}
			case "exit": {
				const code = msg.code >>> 0;
				if (code !== 0) {
					failFatal(`BeamNG.drive stopped with exit code 0x${code.toString(16)}`, `tid=${tid} exit 0x${code.toString(16)}`);
				} else if (tid === 0) {
					terminateAllWorkers();
				}
				break;
			}
			default:
				break;
		}
	};

	worker.onerror = (ev) => {
		failFatal(`Engine worker ${tid} encountered an unexpected error`, ev?.message);
	};

	const unitModsForWorker = compiledUnitMods.map((u) => ({
		key: u.key,
		mod: u.mod,
		entriesAb: tid === 0 ? u.entriesAb : null,
		tableBase: ftabLayout ? (ftabLayout.unitTableBases.get(u.key) >>> 0) : 0,
	}));

	const searchParams = new URLSearchParams(window.location.search);
	const luaJitParam = searchParams.get("luajit");
	const luaJitVmMask =
		luaJitParam === "off" || luaJitParam === "0"
			? 0
			: luaJitParam === "phys" || luaJitParam === "1"
				? 1
				: luaJitParam === "exe" || luaJitParam === "2"
					? 2
					: 3;
	const luaJitDiagFlags =
		(searchParams.get("luajit_diag") === "1" ? 1 : 0) |
		(searchParams.get("luajit_cfg") === "0" ? 2 : 0) |
		(searchParams.get("luajit_ic") === "0" ? 4 : 0);
	const luaJitThreshRaw = Number.parseInt(searchParams.get("luajit_thresh") || "0", 10);
	const luaJitThresh =
		Number.isFinite(luaJitThreshRaw) && luaJitThreshRaw >= 1 && luaJitThreshRaw <= 255 ? luaJitThreshRaw : 0;
	const luaJitModeMask = (luaJitVmMask | (luaJitDiagFlags << 8) | (luaJitThresh << 16)) >>> 0;

	worker.postMessage(
		{
			type: "init",
			tid,
			gen: gen >>> 0,
			role,
			clockOriginMs: CLOCK_ORIGIN_MS,
			luaJitModeMask,
			memory,
			vfsPort: channel.port2,
			gfxPort: gfxPortForWorker,
			manifestFiles: rawManifestFiles,
			coreMod: compiledCoreMod,
			jitMod: compiledJitMod,
			unitMods: unitModsForWorker,
			thunkCount: ftabLayout ? ftabLayout.thunkCount : 0,
			totalFtabSlots: ftabLayout ? ftabLayout.totalFtabSlots : 0,
			startFn,
			param,
			stackTop,
			peImages,
		},
		transferList,
	);
}

async function fetchBytesWithProgress(url, onDeltaBytes) {
	let lastErr = null;
	for (let attempt = 0; attempt < 3; attempt++) {
		let attemptBytes = 0;
		try {
			const res = await fetch(url, { credentials: "same-origin" });
			if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
			if (!res.body || typeof res.body.getReader !== "function") {
				const ab = await res.arrayBuffer();
				onDeltaBytes?.(ab.byteLength);
				return ab;
			}
			const reader = res.body.getReader();
			const chunks = [];
			let received = 0;
			for (;;) {
				const { done, value } = await reader.read();
				if (done) break;
				if (value && value.byteLength > 0) {
					chunks.push(value);
					received += value.byteLength;
					attemptBytes += value.byteLength;
					onDeltaBytes?.(value.byteLength);
				}
			}
			const out = new Uint8Array(received);
			let off = 0;
			for (const c of chunks) {
				out.set(c, off);
				off += c.byteLength;
			}
			return out.buffer;
		} catch (err) {
			lastErr = err;
			if (attemptBytes > 0) onDeltaBytes?.(-attemptBytes);
			if (attempt < 2) {
				await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
			}
		}
	}
	throw lastErr || new Error(`Failed to fetch ${url}`);
}

async function compileWasmWithProgress(url, onDeltaBytes) {
	const response = await fetch(url, { credentials: "same-origin" });
	if (!response.ok) throw new Error(`HTTP ${response.status} fetching ${url}`);
	const sites = url === "./beamng_wasm_core.wasm" ? 96 : url === "./beamng_x64_jit.wasm" ? 5 : 0;
    const module = cooperative && sites ? await cooperative.rewrite(new Uint8Array(await response.arrayBuffer()),sites) : await WebAssembly.compileStreaming(response);
	onDeltaBytes?.(Number(response.headers.get("content-length")) || 0);
	return module;
}

async function fetchManifestFileWhole(entry, portBaseUrl, versionedBaseUrl, onDeltaBytes) {
	const CHUNK = 4 * 1024 * 1024;
	const assetBase =
		entry.sha256 && entry.sha256.length >= 32
			? `${portBaseUrl}assets/${entry.sha256.slice(0, 32)}.bin`
			: `${versionedBaseUrl}files/${entry.path.split("/").map(encodeURIComponent).join("/")}`;

	if (entry.size <= CHUNK) {
		const ab = await fetchBytesWithProgress(`${assetBase}?bytes=0-${Math.max(0, entry.size - 1)}`, onDeltaBytes);
		return ab.byteLength === entry.size ? ab : ab.slice(0, entry.size);
	}

	const out = new Uint8Array(entry.size);
	for (let start = 0; start < entry.size; start += CHUNK) {
		const end = Math.min(entry.size - 1, start + CHUNK - 1);
		const expected = end - start + 1;
		const ab = await fetchBytesWithProgress(`${assetBase}?bytes=${start}-${end}`, onDeltaBytes);
		const u8 = new Uint8Array(ab);
		out.set(u8.byteLength > expected ? u8.subarray(0, expected) : u8, start);
	}
	return out.buffer;
}

window.addEventListener("message", (ev) => {
	if (ev.origin !== window.location.origin) return;
	if (!window.parent || window.parent === window || ev.source !== window.parent) return;
	if (ev.data?.type === "unity-sync" && typeof ev.data.id === "string") {
		const id = ev.data.id;
		void flushPendingOpfsWrites().finally(() => {
			try {
				window.parent.postMessage({ type: "stellite-unity-synced", id }, window.location.origin);
			} catch {}
		});
	}
});

async function boot() {
	reportParent("boot");

	if (typeof SharedArrayBuffer !== "function") {
		failFatal("This browser blocked shared memory\nReload the page or try another browser");
		return;
	}
	if (!("gpu" in navigator)) {
		failFatal("This browser has no WebGPU support\nBeamNG.drive requires WebGPU");
		return;
	}

	try {
		memory = new WebAssembly.Memory({
			address: "i64",
			initial: MEM64_INITIAL_PAGES,
			maximum: MEM64_MAX_PAGES,
			shared: true,
		});
		hostMemDv = new DataView(memory.buffer);
	} catch {
		failFatal(
			LOW_RAM
				? "This device does not have enough memory for BeamNG.drive\nClose other tabs or try on a desktop browser"
				: "This browser could not allocate 64-bit WebAssembly memory",
		);
		return;
	}

	if (memory.buffer.byteLength !== MEM64_FIXED_BYTES) {
		failFatal("Unexpected 64-bit WebAssembly memory size");
		return;
	}

	if (new URLSearchParams(window.location.search).has("debug")) {
		window.__bngInspect = (tid = 0) => {
			if (!memory || !Number.isInteger(tid) || tid < 0 || tid >= 64) return null;
			const dv = new DataView(memory.buffer);
			const hex = (v) => `0x${BigInt.asUintN(64, v).toString(16)}`;
			const ctx = 0x1000 + tid * 0x1000;
			const rsp = Number(dv.getBigUint64(ctx + 32, true));
			const stackWords = [];
			if (rsp >= 0x1000 && rsp + 64 <= MEM64_FIXED_BYTES) {
				for (let k = 0; k < 8; k++) {
					stackWords.push(hex(dv.getBigUint64(rsp + k * 8, true)));
				}
			}
			return {
				tid,
				workers: Array.from(engineWorkers.keys()),
				pc: hex(dv.getBigUint64(ctx + 256, true)),
				lastTarget: hex(dv.getBigUint64(ctx + 352, true)),
				rsp: hex(BigInt(rsp)),
				rax: hex(dv.getBigUint64(ctx + 0, true)),
				rcx: hex(dv.getBigUint64(ctx + 8, true)),
				rdx: hex(dv.getBigUint64(ctx + 16, true)),
				rbx: hex(dv.getBigUint64(ctx + 24, true)),
				rbp: hex(dv.getBigUint64(ctx + 40, true)),
				rsi: hex(dv.getBigUint64(ctx + 48, true)),
				rdi: hex(dv.getBigUint64(ctx + 56, true)),
				r8: hex(dv.getBigUint64(ctx + 64, true)),
				r9: hex(dv.getBigUint64(ctx + 72, true)),
				safepoint: dv.getInt32(ctx + 332, true),
				enterDepth: dv.getInt32(0x0a000200 + tid * 4, true),
				ipcState: dv.getInt32(BNG_HOST_IPC_MAILBOX_BASE + tid * BNG_HOST_IPC_STRIDE, true),
				ipcKind: dv.getInt32(BNG_HOST_IPC_MAILBOX_BASE + tid * BNG_HOST_IPC_STRIDE + 4, true),
				ipcOp: dv.getInt32(BNG_HOST_IPC_MAILBOX_BASE + tid * BNG_HOST_IPC_STRIDE + 8, true),
				vfsState: dv.getInt32(0x0a200000 + tid * 64, true),
				fatal: dv.getInt32(BNG_KERNEL_FATAL_FLAG, true),
				stackWords,
			};
		};
	}

	// Resolve portBaseUrl and versionedBaseUrl cleanly across direct, versioned, and aliased link-domain URLs
	const wasmDirUrl = new URL("./", import.meta.url);
	const parentUrl = new URL("../", wasmDirUrl);
	const vMatch = /\/v(\d+)\/$/.exec(parentUrl.pathname);
	const portBaseUrl = vMatch ? new URL("../", parentUrl).href : parentUrl.href;

	const manifestRes = await fetch(`${portBaseUrl}webport.json`, { cache: "no-cache", credentials: "same-origin" });
	if (!manifestRes.ok) {
		failFatal(`Could not load webport manifest (${manifestRes.status})`);
		return;
	}
	const manifest = await manifestRes.json();
	rawManifestFiles = Array.isArray(manifest.files) ? manifest.files : [];
	const manifestVersion = vMatch ? Number(vMatch[1]) : (Math.floor(Date.parse(manifest.exportedAt) / 1000) || 0);
	const versionedBaseUrl = `${portBaseUrl}v${manifestVersion}/`;

	const vfsFiles = rawManifestFiles.map((row) => ({
		path: String(row[0] || ""),
		size: Number(row[1] || 0),
		sha256: typeof row[2] === "string" ? row[2] : "",
	}));
	const fileByLower = new Map();
	for (const f of vfsFiles) {
		fileByLower.set(f.path.replace(/\\/g, "/").toLowerCase(), f);
	}

	// Hydrate persisted OPFS user files in parallel with starting WebGPU + CEF + VFS Worker
	const opfsPromise = initOpfsUserStore();

	let bgpuCoalesceBuf = new Uint8Array(0);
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
			// Zero-copy fast path: segments match cmdBuf and uploadBuf directly (0 copies!)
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
			// Multi-segment coalesce fallback into a single reusable non-shared buffer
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
			const hit = userFiles.get(`tmp/bgpu-${s}.bin`);
			if (!hit) throw new Error(`Missing spilled BGPU buffer tmp/bgpu-${s}.bin`);
			const raw = hit.buf.subarray(0, hit.len);
			if (expectedEpoch > 0 && raw.byteLength >= 12) {
				const dv = new DataView(raw.buffer, raw.byteOffset, 12);
				const hdrEpoch = dv.getUint32(8, true);
				if (hdrEpoch !== expectedEpoch) {
					throw new Error(`Stale spilled BGPU slot ${s} epoch ${hdrEpoch} != ${expectedEpoch}`);
				}
			}
			return raw;
		}
		throw new Error(`BGPU slot ${s} not sealed (state=${sealed})`);
	}

	gfxStatsSab = new SharedArrayBuffer(128);
	gfxStatsU32 = new Uint32Array(gfxStatsSab, 0, 16);
	gfxStatsF64 = new Float64Array(gfxStatsSab, 64, 8);
	const readSharedGfxStats = () => ({
		workerMode: Boolean(gfxWorker),
		frames: Atomics.load(gfxStatsU32, 0) >>> 0,
		draws: gfxStatsU32[1] >>> 0,
		flushes: gfxStatsU32[2] >>> 0,
		validationErrors: gfxStatsU32[3] >>> 0,
		wbCalls: gfxStatsU32[4] >>> 0,
		wbStagingKB: gfxStatsU32[5] >>> 0,
		wbUniformKB: gfxStatsU32[6] >>> 0,
		wbUnalignedKB: gfxStatsU32[7] >>> 0,
		wbOtherKB: gfxStatsU32[8] >>> 0,
		wbStagingOverflows: gfxStatsU32[9] >>> 0,
		wbStagingSpans: gfxStatsU32[10] >>> 0,
		wbStagingCalls: gfxStatsU32[11] >>> 0,
		lastPresentMs: gfxStatsF64[0],
		lastFrameDtMs: gfxStatsF64[1],
		wbBytes: gfxStatsF64[2],
		wbStagingBytes: gfxStatsF64[3],
		wbUniformBytes: gfxStatsF64[4],
		wbUnalignedBytes: gfxStatsF64[5],
		wbOtherBytes: gfxStatsF64[6],
		avgExecUs: Math.round(gfxStatsF64[7]),
	});

	Atomics.store(new Uint32Array(memory.buffer, BNG_KERNEL_LOW_RAM_FLAG, 1), 0, LOW_RAM ? 1 : 0);

	const searchParamsBoot = new URLSearchParams(window.location.search);
	if (searchParamsBoot.get("icall_prof") === "1") {
		Atomics.store(new Uint32Array(memory.buffer, 0x0afb0000, 1), 0, 1);
		window.__beamngDumpIcalls = () => {
			const dv = new DataView(memory.buffer, 0x0afb0040, 8192 * 24);
			const lines = [];
			for (let i = 0; i < 8192; i++) {
				const off = i * 24;
				const r = dv.getBigUint64(off, true);
				if (r <= 1n) continue;
				const t = dv.getBigUint64(off + 8, true);
				const c = dv.getBigUint64(off + 16, true);
				if (c > 0n) lines.push(`icall 0x${r.toString(16)} 0x${t.toString(16)} ${c.toString()}`);
			}
			return lines;
		};
	}
	const wantGfxWorker =
		!cooperative && searchParamsBoot.get("gfx_worker") === "1" && typeof canvasEl.transferControlToOffscreen === "function";
	let gfxWorkerReady = false;
	let canvasTransferred = false;
	if (wantGfxWorker) {
		let candidate = null;
		let probeOk = false;
		try {
			candidate = new Worker("./beamng-webgpu-worker.js", {
				type: "module",
				name: "beamng-webgpu",
			});
			probeOk = await new Promise((resolve) => {
				const timer = setTimeout(() => resolve(false), 5000);
				candidate.onmessage = (ev) => {
					if (ev.data?.type === "probe-result") {
						clearTimeout(timer);
						resolve(Boolean(ev.data.ok));
					}
				};
				candidate.onerror = () => {
					clearTimeout(timer);
					resolve(false);
				};
				candidate.postMessage({ type: "probe" });
			});
		} catch (err) {
			appendLog(`[beamng-wasm-host] OffscreenCanvas worker probe failed, using main-thread WebGPU (${err?.message ?? err})\n`);
			probeOk = false;
		}
		if (probeOk && candidate) {
			gfxWorker = candidate;
			const pendingHostCalls = new Map();
			let nextHostCallId = 1;
			let offscreen = null;
			try {
				offscreen = canvasEl.transferControlToOffscreen();
				canvasTransferred = true;
			} catch (err) {
				appendLog(`[beamng-wasm-host] transferControlToOffscreen failed, using main-thread WebGPU (${err?.message ?? err})\n`);
				try {
					candidate.terminate();
				} catch {}
				gfxWorker = null;
			}
			if (canvasTransferred && offscreen) {
				try {
				await new Promise((resolve, reject) => {
					const timer = setTimeout(() => {
						gfxWorker?.removeEventListener("message", onInitMsg);
						reject(new Error("Timed out waiting for WebGPU render worker initialization"));
					}, 10000);
					const onInitMsg = (ev) => {
						const msg = ev.data;
						if (msg?.type === "log") {
							appendLog(msg.text);
						} else if (msg?.type === "ready") {
							clearTimeout(timer);
							gfxWorker.removeEventListener("message", onInitMsg);
							resolve();
						} else if (msg?.type === "init-failed") {
							clearTimeout(timer);
							gfxWorker.removeEventListener("message", onInitMsg);
							reject(new Error(msg.error || "WebGPU render worker init failed"));
						}
					};
					gfxWorker.onmessage = null;
					gfxWorker.addEventListener("message", onInitMsg);
					gfxWorker.onerror = (ev) => {
						clearTimeout(timer);
						reject(new Error(ev?.message || "WebGPU render worker failed"));
					};
					gfxWorker.postMessage(
						{
							type: "init",
							canvas: offscreen,
							memory,
							statsSab: gfxStatsSab,
							debugScopes: searchParamsBoot.get("bgpu_debug") === "1",
							lowRam: LOW_RAM,
						},
						[offscreen],
					);
				});
			} catch (err) {
				// Canvas control was irreversibly transferred; report fatal instead of broken fallback
				failFatal("The WebGPU render worker failed to initialize", err?.message ?? String(err));
				return;
			}
			gfxWorker.onmessage = (ev) => {
				const msg = ev.data;
				if (!msg || typeof msg !== "object") return;
				if (msg.type === "first-frame") {
					markReady();
				} else if (msg.type === "log") {
					appendLog(msg.text);
				} else if (msg.type === "host-call-result") {
					const p = pendingHostCalls.get(msg.id);
					if (p) {
						pendingHostCalls.delete(msg.id);
						p.resolve(msg.reply);
					}
				} else if (msg.type === "read-file") {
					try {
						const lower = normalizeRelPath(msg.path).toLowerCase();
						const hit = userFiles.get(lower);
						if (!hit) {
							gfxWorker?.postMessage({ type: "read-file-result", id: msg.id, error: `Missing host buffer ${msg.path}` });
						} else {
							const copy = new Uint8Array(hit.len);
							copy.set(hit.buf.subarray(0, hit.len));
							gfxWorker?.postMessage(
								{
									type: "read-file-result",
									id: msg.id,
									buffer: copy.buffer,
									byteOffset: 0,
									byteLength: copy.byteLength,
								},
								[copy.buffer],
							);
						}
					} catch (err) {
						gfxWorker?.postMessage({
							type: "read-file-result",
							id: msg.id,
							error: String(err?.message ?? err),
						});
					}
				}
			};
			gfxWorker.onerror = (ev) => {
				failFatal("The WebGPU render worker stopped unexpectedly", ev?.message);
			};

			const maxDpr = LOW_RAM ? 1 : 2;
			const sendObservedCanvasSize = (entry) => {
				const dpBox = entry?.devicePixelContentBoxSize?.[0];
				const cssRect = entry?.contentRect ?? canvasEl.getBoundingClientRect?.();
				let w = 0;
				let h = 0;
				if (dpBox && dpBox.inlineSize >= 64 && dpBox.blockSize >= 64) {
					w = dpBox.inlineSize;
					h = dpBox.blockSize;
					if (cssRect && cssRect.width >= 64 && cssRect.height >= 64) {
						w = Math.min(w, cssRect.width * maxDpr);
						h = Math.min(h, cssRect.height * maxDpr);
					}
				} else if (cssRect && cssRect.width >= 64 && cssRect.height >= 64) {
					const dpr = Math.min(maxDpr, Number(window.devicePixelRatio) || 1);
					w = cssRect.width * dpr;
					h = cssRect.height * dpr;
				}
				if (w >= 64 && h >= 64) {
					gfxWorker?.postMessage({ type: "observed-size", width: Math.round(w), height: Math.round(h) });
				}
			};
			sendObservedCanvasSize(null);
			if (typeof ResizeObserver === "function") {
				gfxResizeObserver = new ResizeObserver((entries) => {
					const entry = entries[entries.length - 1] ?? null;
					if (gfxResizeTimer !== null) clearTimeout(gfxResizeTimer);
					gfxResizeTimer = setTimeout(() => {
						gfxResizeTimer = null;
						if (!fatalReported && gfxWorker) sendObservedCanvasSize(entry);
					}, 100);
				});
				try {
					gfxResizeObserver.observe(canvasEl, { box: "device-pixel-content-box" });
				} catch {
					try {
						gfxResizeObserver.observe(canvasEl);
					} catch {}
				}
			}

			beamngGfx = {
				getCanvas: () => canvasEl,
				getStats: readSharedGfxStats,
				hostCall: (arg) =>
					new Promise((resolve) => {
						if (!gfxWorker) {
							resolve({ ok: false });
							return;
						}
						const id = nextHostCallId++;
						pendingHostCalls.set(id, { resolve });
						gfxWorker.postMessage({ type: "host-call", id, arg });
					}),
				dispose: () => {
					try {
						gfxWorker?.postMessage({ type: "dispose" });
					} catch {}
				},
			};
			gfxWorkerReady = true;
			appendLog("[beamng-wasm-host] OffscreenCanvas WebGPU render worker active\n");
			}
		} else if (candidate) {
			appendLog("[beamng-wasm-host] OffscreenCanvas WebGPU probe returned unavailable, using main-thread WebGPU\n");
			try {
				candidate.terminate();
			} catch {}
		}
	}

	if (!gfxWorkerReady && !canvasTransferred) {
		beamngGfx = createBeamngWebGpuHost({
			onFirstFrame: () => markReady(),
			onLog: appendLog,
			statsSab: gfxStatsSab,
			lowRam: LOW_RAM,
		});
		beamngGfx.setHostContext({
			canvas: canvasEl,
			container: stageEl,
			fs: {
				readBgpuPacket,
				readFile: async (p) => {
					const lower = normalizeRelPath(p).toLowerCase();
					const hit = userFiles.get(lower);
					if (!hit) throw new Error(`Missing host buffer ${p}`);
					return hit.buf.subarray(0, hit.len);
				},
			},
		});
	}
	window.__beamngWebGpuStats = readSharedGfxStats;

	// `src/server/gex-webports.ts:327-331` serves `<port>/ui-web/*` at `/gex-webports/<port>/v<ver>/beamng-ui/*`
	// with frame-embeddable COEP/CORP headers on both official and sealed link domains (`M3`).
	beamngCef = createBeamngCefBridge({
		uiBase: `${portBaseUrl}beamng-ui/`,
		getCanvas: () => beamngGfx?.getCanvas?.() ?? null,
		onState: handleGameState,
		onReady: () => markReady(),
		onLog: appendLog,
		// The UI's own requests, such as the title screen watermark's invite, go the way the game's do
		onOpenUrl: (url) => askOpen(url),
	});

	installInputHandlers();

	// Spawn dedicated asynchronous VFS block reader Worker
	vfsWorker = cooperative ? cooperative.task(createFiles) : new Worker("./beamng-vfs-worker.js", { type: "module", name: "beamng-vfs" });
	await new Promise((resolve, reject) => {
		vfsWorker.onmessage = (ev) => {
			if (ev.data?.type === "ready") resolve();
		};
		vfsWorker.onerror = (ev) => reject(new Error(ev?.message || "VFS Worker failed to start"));
		vfsWorker.postMessage({
			type: "init",
			memory,
			portBaseUrl,
			manifestVersion,
			files: vfsFiles,
			tier: MEM_TIER,
			lowRam: LOW_RAM,
		});
	});

	// Track aggregate download progress (~221 MB uncompressed / ~60 MB compressed)
	const ESTIMATED_TOTAL_BYTES = 221 * 1024 * 1024;
	let downloadedBytes = 0;
	let lastProgressSent = 0;
	const addProgress = (delta) => {
		downloadedBytes += delta;
		const frac = Math.min(0.96, downloadedBytes / ESTIMATED_TOTAL_BYTES);
		if (frac - lastProgressSent >= 0.015) {
			lastProgressSent = frac;
			reportParent("progress", { progress: frac });
			const status=document.getElementById("boot-status");
			if(status)status.textContent="Loading engine · "+Math.floor(downloadedBytes/1048576)+" MiB";
		}
	};

	const fetchUnitBinary = async (relUnitPath, asModule) => {
		const primaryUrl = `${versionedBaseUrl}units/${relUnitPath}`;
		try {
			return asModule
				? await compileWasmWithProgress(primaryUrl, addProgress)
				: await fetchBytesWithProgress(primaryUrl, addProgress);
		} catch {
			const fallbackUrl = `${portBaseUrl}units/${relUnitPath}`;
			return asModule
				? await compileWasmWithProgress(fallbackUrl, addProgress)
				: await fetchBytesWithProgress(fallbackUrl, addProgress);
		}
	};

	let unitKeys = DEFAULT_UNIT_KEYS;
	try {
		const uRes = await fetch("./units-manifest.json", { credentials: "same-origin" });
		if (uRes.ok) {
			const uJson = await uRes.json();
			if (Array.isArray(uJson?.units) && uJson.units.length > 0) {
				unitKeys = uJson.units.map(String);
			}
		}
	} catch {}

	const [coreMod, jitMod, unitResults, peImages, workerSrcText] = await Promise.all([
		compileWasmWithProgress("./beamng_wasm_core.wasm", addProgress),
		compileWasmWithProgress("./beamng_x64_jit.wasm", addProgress),
		Promise.all(
			unitKeys.map(async (key) => {
				const [mod, entriesAb] = await Promise.all([
					fetchUnitBinary(`${key}/c.wasm`, true),
					fetchUnitBinary(`${key}/c.entries`, false),
				]);
				return { key, mod, entriesAb };
			}),
		),
		Promise.all(
			PE_IMAGE_SPECS.map(async (spec) => {
				const meta = fileByLower.get(spec.relPath.toLowerCase());
				if (!meta) throw new Error(`Required executable ${spec.relPath} missing from webport.json`);
				const bytes = await fetchManifestFileWhole(meta, portBaseUrl, versionedBaseUrl, addProgress);
				return {
					name: spec.name,
					winPath: spec.winPath,
					base: spec.base,
					bytes,
				};
			}),
		),
		cooperative ? null : fetch("./beamng-wasm-worker.js", { credentials: "same-origin" })
			.then((r) => (r.ok ? r.text() : null))
			.catch(() => null),
		opfsPromise,
	]);

	if (workerSrcText) {
		try {
			workerScriptUrl = URL.createObjectURL(new Blob([workerSrcText], { type: "text/javascript" }));
		} catch {}
	}

	// Verify EXE LuaJIT AOT unit hook-isolation invariants regardless of vm_mask:
	// exe_lj_handlers must exclude BC_IFUNCF (0x0b002b3a) and lj_func_freeproto (0x0bafa7c0)
	// so intra-unit direct calls never bypass ftab overrides, and exe_lj_ifuncf must contain only 0x0b002b3a
	const EXE_LJ_HANDLERS_KEY = "dd32cb8c3636ab1f905ab4791d9df920704796afae542d1ccd63ad92c2d426a2";
	const EXE_LJ_IFUNCF_KEY = "f1d30784260308a5bac3cb49e482311076e85b41688789b2043f40e74f70c112";
	const EXE_BC_IFUNCF_VA = 0x0b002b3an;
	const EXE_FREEPROTO_VA = 0x0bafa7c0n;
	for (const u of unitResults) {
		if (u.key === EXE_LJ_HANDLERS_KEY) {
			const dv = new DataView(u.entriesAb);
			const n = (u.entriesAb.byteLength / 8) | 0;
			for (let i = 0; i < n; i++) {
				const va = dv.getBigUint64(i * 8, true);
				if (va === EXE_BC_IFUNCF_VA || va === EXE_FREEPROTO_VA) {
					failFatal(`EXE LuaJIT handlers unit unexpectedly contains hooked VA 0x${va.toString(16)}`);
					return;
				}
			}
		} else if (u.key === EXE_LJ_IFUNCF_KEY) {
			const dv = new DataView(u.entriesAb);
			if (u.entriesAb.byteLength !== 8 || dv.getBigUint64(0, true) !== EXE_BC_IFUNCF_VA) {
				failFatal("EXE LuaJIT BC_IFUNCF unit entries invariant violated");
				return;
			}
		}
	}

	compiledCoreMod = coreMod;
	compiledJitMod = jitMod;
	compiledUnitMods = unitResults;
	reportParent("progress", { progress: 0.98 });
	const bootStatus=document.getElementById("boot-status");
	if(bootStatus)bootStatus.textContent="Starting the engine…";

	window.__beamngLuaJitStats = () => {
		if (!memory) return null;
		const dv = new DataView(memory.buffer, BNG_LUA_JIT_SHARED_VA, 0x4200);
		const splitDv = new DataView(memory.buffer, BNG_LUA_JIT_SHARED_VA + 0x14200, 64 * 64);
		const out = {
			modeMask: dv.getUint32(0, true),
			hookedMask: dv.getUint32(4, true),
			compileThreshold: dv.getUint32(8, true),
			diagFlags: dv.getUint32(12, true),
			physBridgeOk: dv.getUint32(20, true),
			exeBridgeOk: dv.getUint32(24, true),
			invalEpoch: Number(dv.getBigUint64(0x88, true)),
			ifuncfHitsPhys: 0,
			ifuncfHitsExe: 0,
			jitCallsPhys: 0,
			jitCallsExe: 0,
			jitReturnsPhys: 0,
			jitReturnsExe: 0,
			jitDeoptsPhys: 0,
			jitDeoptsExe: 0,
			compiledProtosPhys: 0,
			compiledProtosExe: 0,
			freeprotoHitsPhys: 0,
			freeprotoHitsExe: 0,
			compiledProtos: 0,
			jitCalls: 0,
			jitReturns: 0,
			jitDeopts: 0,
			jitRejected: 0,
			jitRetired: 0,
			jitInvalidations: 0,
			jitCompileFails: 0,
			jitHookBypasses: 0,
			jitL1Hits: 0,
			jitSlabDenials: 0,
			jitNestedDeopts: 0,
			lateWorkDeopts: 0,
			mmIndexSlabs: 0,
			diagJumpDeopts: 0,
			diagCfgProtos: 0,
			diagProbeHops: [0, 0, 0, 0],
			diagTgetSub: [0, 0, 0, 0],
			diagIcHits: 0,
			diagIcMisses: 0,
			diagTgetDetail: [0, 0, 0, 0],
			diagTgetRescues: 0,
			diagRejCalls: 0,
			diagRejReasons: [0, 0, 0, 0, 0, 0, 0, 0],
			diagRejOps: {},
			deoptBuckets: {
				call: 0,
				calltm: 0,
				tget: 0,
				tset: 0,
				alloc: 0,
				iter: 0,
				loopJmp: 0,
				other: 0,
			},
			deoptDetail: {
				callFfidC: 0,
				callFfidFf: 0,
				callLuaCold: 0,
				callLuaRej: 0,
				callOther: 0,
				tgetCdata: 0,
				tgetOther: 0,
			},
			topFfids: {},
			otherOps: {},
		};
		for (let t = 0; t < 64; t++) {
			const off = 0x200 + t * 256;
			out.ifuncfHitsPhys += Number(dv.getBigUint64(off + 0, true));
			out.ifuncfHitsExe += Number(dv.getBigUint64(off + 8, true));
			out.freeprotoHitsPhys += Number(dv.getBigUint64(off + 16, true));
			out.freeprotoHitsExe += Number(dv.getBigUint64(off + 24, true));
			out.compiledProtos += Number(dv.getBigUint64(off + 32, true));
			out.jitCalls += Number(dv.getBigUint64(off + 40, true));
			out.jitReturns += Number(dv.getBigUint64(off + 48, true));
			out.jitDeopts += Number(dv.getBigUint64(off + 56, true));
			out.jitRejected += Number(dv.getBigUint64(off + 64, true));
			out.jitRetired += Number(dv.getBigUint64(off + 72, true));
			out.jitInvalidations += Number(dv.getBigUint64(off + 80, true));
			out.jitCompileFails += Number(dv.getBigUint64(off + 88, true));
			out.jitHookBypasses += Number(dv.getBigUint64(off + 96, true));
			out.jitL1Hits += Number(dv.getBigUint64(off + 104, true));
			out.jitSlabDenials += Number(dv.getBigUint64(off + 112, true));
			out.jitNestedDeopts += Number(dv.getBigUint64(off + 120, true));
			out.deoptBuckets.call += Number(dv.getBigUint64(off + 128, true));
			out.deoptBuckets.calltm += Number(dv.getBigUint64(off + 136, true));
			out.deoptBuckets.tget += Number(dv.getBigUint64(off + 144, true));
			out.deoptBuckets.tset += Number(dv.getBigUint64(off + 152, true));
			out.deoptBuckets.alloc += Number(dv.getBigUint64(off + 160, true));
			out.deoptBuckets.iter += Number(dv.getBigUint64(off + 168, true));
			out.deoptBuckets.loopJmp += Number(dv.getBigUint64(off + 176, true));
			out.deoptBuckets.other += Number(dv.getBigUint64(off + 184, true));
			out.deoptDetail.callFfidC += Number(dv.getBigUint64(off + 192, true));
			out.deoptDetail.callFfidFf += Number(dv.getBigUint64(off + 200, true));
			out.deoptDetail.callLuaCold += Number(dv.getBigUint64(off + 208, true));
			out.deoptDetail.callLuaRej += Number(dv.getBigUint64(off + 216, true));
			out.deoptDetail.callOther += Number(dv.getBigUint64(off + 224, true));
			out.deoptDetail.tgetCdata += Number(dv.getBigUint64(off + 232, true));
			out.deoptDetail.tgetOther += Number(dv.getBigUint64(off + 240, true));
			out.lateWorkDeopts += Number(dv.getBigUint64(off + 248, true));
			const soff = t * 64;
			out.jitCallsPhys += Number(splitDv.getBigUint64(soff + 0, true));
			out.jitCallsExe += Number(splitDv.getBigUint64(soff + 8, true));
			out.jitReturnsPhys += Number(splitDv.getBigUint64(soff + 16, true));
			out.jitReturnsExe += Number(splitDv.getBigUint64(soff + 24, true));
			out.jitDeoptsPhys += Number(splitDv.getBigUint64(soff + 32, true));
			out.jitDeoptsExe += Number(splitDv.getBigUint64(soff + 40, true));
			out.compiledProtosPhys += Number(splitDv.getBigUint64(soff + 48, true));
			out.compiledProtosExe += Number(splitDv.getBigUint64(soff + 56, true));
		}
		const SLABS_VA = BNG_LUA_JIT_SHARED_VA + 0x20000;
		const SLAB_STRIDE = 0xb0000;
		for (let s = 0; s < 8; s++) {
			const sdv = new DataView(memory.buffer, SLABS_VA + s * SLAB_STRIDE, 0x100);
			if (sdv.getBigUint64(0x40, true) !== 0n) out.mmIndexSlabs++;
			for (let f = 2; f < 80; f++) {
				const cnt = sdv.getUint16(0x50 + f * 2, true);
				if (cnt > 0) out.topFfids[f] = (out.topFfids[f] || 0) + cnt;
			}
			for (let oi = 0; oi < 4; oi++) {
				const cnt = sdv.getUint16(0xf8 + oi * 2, true);
				if (cnt > 0) {
					const op = sdv.getUint16(0xf0 + oi * 2, true);
					out.otherOps[op] = (out.otherOps[op] || 0) + cnt;
				}
			}
			const ddv = new DataView(memory.buffer, SLABS_VA + s * SLAB_STRIDE + 0x84100, 128);
			out.diagJumpDeopts += Number(ddv.getBigUint64(0, true));
			out.diagCfgProtos += Number(ddv.getBigUint64(8, true));
			for (let hi = 0; hi < 4; hi++) {
				out.diagProbeHops[hi] += Number(ddv.getBigUint64(16 + hi * 8, true));
				out.diagTgetSub[hi] += Number(ddv.getBigUint64(48 + hi * 8, true));
			}
			out.diagIcHits += Number(ddv.getBigUint64(80, true));
			out.diagIcMisses += Number(ddv.getBigUint64(88, true));
			const rdv = new DataView(memory.buffer, SLABS_VA + s * SLAB_STRIDE + 0x90980, 0x130);
			for (let k = 0; k < 4; k++) {
				out.diagTgetDetail[k] += Number(rdv.getBigUint64(k * 8, true));
			}
			out.diagTgetRescues += Number(rdv.getBigUint64(0x20, true));
			out.diagRejCalls += Number(rdv.getBigUint64(0x28, true));
			for (let k = 0; k < 8; k++) {
				out.diagRejReasons[k] += Number(rdv.getBigUint64(0x30 + k * 8, true));
			}
			for (let k = 0; k < 16; k++) {
				const hits = Number(rdv.getBigUint64(0x70 + k * 8, true));
				if (hits > 0) {
					const code = rdv.getUint32(0xf0 + k * 4, true);
					const key = code >= 0x200 ? `retire_op_${code & 0xff}` : code >= 0x100 ? `reason_${code & 0xff}` : `op_${code}`;
					out.diagRejOps[key] = (out.diagRejOps[key] || 0) + hits;
				}
			}
		}
		return out;
	};

	window.__beamngLuaJitRejected = () => {
		if (!memory) return [];
		const SLABS_VA = BNG_LUA_JIT_SHARED_VA + 0x20000;
		const SLAB_STRIDE = 0x000b0000;
		const res = [];
		const td = new TextDecoder();
		for (let s = 0; s < 8; s++) {
			const sbase = SLABS_VA + s * SLAB_STRIDE;
			const sdv = new DataView(memory.buffer, sbase, 256);
			if (sdv.getUint32(0, true) === 0xffffffff) continue;
			const cdv = new DataView(memory.buffer, sbase + 0x4100, 2048 * 64);
			const rejDv = new DataView(memory.buffer, sbase + 0x90ab0, 2048 * 2);
			for (let i = 0; i < 2048; i++) {
				const off = i * 64;
				const state = cdv.getUint8(off + 60);
				if (state !== 3) continue;
				const ptVa = Number(cdv.getBigUint64(off, true));
				const cnVa = Number(cdv.getBigUint64(off + 16, true));
				const sizebc = cdv.getUint32(off + 40, true);
				const firstline = cdv.getUint32(off + 44, true);
				const totalRuns = cdv.getUint32(off + 52, true);
				const zeroDeopts = cdv.getUint16(off + 56, true);
				const vmId = cdv.getUint8(off + 63);
				const rejOp = rejDv.getUint16(i * 2, true);
				let chunk = "";
				if (cnVa >= 0x10000 && cnVa + 32 < memory.buffer.byteLength) {
					const len = Math.min(120, new DataView(memory.buffer, cnVa + 20, 4).getUint32(0, true));
					if (cnVa + 24 + len < memory.buffer.byteLength) {
						chunk = td.decode(new Uint8Array(memory.buffer, cnVa + 24, len).slice());
					}
				}
				const bcs = [];
				if (ptVa >= 0x10000 && ptVa + 104 + Math.min(sizebc, 24) * 4 < memory.buffer.byteLength) {
					const bdv = new DataView(memory.buffer, ptVa + 104, Math.min(sizebc, 24) * 4);
					for (let k = 0; k < Math.min(sizebc, 24); k++) {
						const ins = bdv.getUint32(k * 4, true);
						bcs.push(`${ins & 0xff}:${(ins >>> 8) & 0xff}:${ins >>> 16}`);
					}
				}
				res.push({ slab: s, vmId, chunk, firstline, sizebc, totalRuns, zeroDeopts, rejOp: `0x${rejOp.toString(16)}`, bcs });
			}
		}
		return res;
	};

	// Boot main guest thread (`tid = 0`)
	spawnEngineWorker({
		tid: 0,
		gen: 0,
		role: "main",
		peImages,
	});
}

boot().catch((err) => {
	failFatal("BeamNG.drive could not start\nReload the page and try again", err);
});

