export function createTask(self) {
/**
 * Engine & Thread WebWorker for BeamNG.drive Zero-Gexbox Native Wasm64 Runtime.
 *
 * Runs both the main Torque3D engine thread (`tid = 0`, `role = "main"`) and
 * spawned guest threads / Vista ThreadPool Workers (`tid = 1..63`, `role = "thread" | "threadpool"`).
 *
 * Enforces all Revision 5 architectural invariants:
 * - Fixed `0x2_0150_0000` (`131,408` Wasm pages) shared `memory64` ceiling (zero `memory.grow`)
 * - Strict import allowlist validation before instantiating every static and JIT Wasm module
 * - Pure-Wasm `table64` thunk trampoline module so guest -> Win64 thunk calls execute as
 *   direct Wasm tail-calls without crossing JS
 * - Re-entrant `host_enter_guest` with `UWOP_PUSH_MACHFRAME` return pads, `depth + 256`
 *   re-entry depth charge, and landing-vs-rethrow `GuestUnwind` state restoration
 * - Lazy per-page `bridge` stamping and lock-free shared + transient tier-1 slab replay
 */

const MEM64_FIXED_BYTES = 0x201500000;
const BNG_CTX_BASE = 0x00001000;
const BNG_CTX_STRIDE = 0x00001000;
const GEX_CTX_RAX = 0;
const GEX_CTX_RSP = 32;
const GEX_CTX_PC = 256;
const GEX_CTX_LAST_TARGET = 352;
const GEX_CTX_SAFEPOINT_COUNTER = 332;

const BNG_CORE_STACK_BASE = 0x00400000;
const BNG_CORE_STACK_STRIDE = 0x00040000;
const BNG_CORE_TLS_BASE = 0x01400000;
const BNG_CORE_TLS_STRIDE = 0x00004000;

const BNG_JIT_STACK_BASE = 0x02000000;
const BNG_JIT_STACK_STRIDE = 0x00100000;
const BNG_JIT_TLS_BASE = 0x06000000;
const BNG_JIT_TLS_STRIDE = 0x00004000;

const BNG_KERNEL_FATAL_FLAG = 0x0a000008;
const BNG_KERNEL_EXIT_FLAG = 0x0a00000c;
const BNG_KERNEL_ENTER_DEPTH_ARR = 0x0a000200;
const BNG_KERNEL_INVAL_EPOCH = 0x0a000400; // +0: publishedEpoch (u32), +4: reserveSeq (u32)
const BNG_KERNEL_INVAL_RING_BASE = 0x0a000410; // 64 x { firstPage: u32, pageCount: u32 }
const BNG_KERNEL_INVAL_RING_CAP = 64;
const BNG_KERNEL_WORKER_INVAL_EP = 0x0a000810; // u32[64], per-Worker synced code inval epoch
const BNG_HOST_IPC_MAILBOX_BASE = 0x0a008000; // 64 bytes x 64 tids = 0x1000 bytes [0x0a00_8000, 0x0a00_9000)
const BNG_HOST_IPC_STRIDE = 64;
const BNG_VFS_RING_VA = 0x0a200000;
const BNG_PE_BOOT_SCRATCH_BASE = 0x1f8000000; // 127.9 MiB dedicated PE/bridge scratch outside High Arena
const BNG_DISPATCH_DIR64 = 0x200000000;

const DISPATCH_MISS_REDISPATCH = -1;
const GEX_FTAB_FALLBACK = 1;
const GEX_FTAB_LUA_IFUNCF_PHYS = 2;
const GEX_FTAB_LUA_IFUNCF_EXE = 3;
const GEX_FTAB_LUA_FREEPROTO_PHYS = 4;
const GEX_FTAB_LUA_FREEPROTO_EXE = 5;
const GEX_FTAB_SIMD_INTEGRATE_NODES = 6;
const GEX_FTAB_RESERVED = 16;
const LUA_JIT_MAX_SLOTS = 2048;

const ALLOWED_IMPORTS = {
	env: new Set([
		"memory",
		"__indirect_function_table",
		"__memory_base",
		"__table_base",
		"bng_invoke_thunk",
		"lua_tbl",
		"m_sin",
		"m_cos",
		"m_tan",
		"m_asin",
		"m_acos",
		"m_atan",
		"m_exp",
		"m_log",
		"m_log10",
		"m_atan2",
		"m_pow",
		"m_fmod",
		"bng_lj_tab_get_mm",
		"bng_lj_tab_set_any",
		"bng_lj_tab_len",
		"bng_lj_tab_next",
		"bng_lj_next_kv",
		"bng_lj_ff_call",
		"bng_lj_tget_non_tab",
		"bng_lj_tset_non_tab",
		"bng_lj_vm_call_c",
		"bng_lj_vm_tnew_tdup",
		"bng_lj_vm_tget_meta",
		"bng_lj_vm_tset_meta",
		"bng_lj_vm_arith_meta",
		"bng_lj_str_cmp",
		"bng_lj_vm_cdata_eq",
		"bng_lj_vm_fnew",
		"bng_lj_vm_uclo",
		"bng_lj_vm_cat",
		"bng_lj_vm_tsetm",
		"bng_lj_vm_retm",
		"bng_luajit_ifuncf",
		"bng_luajit_freeproto",
	]),
	beamng_env: new Set([
		"host_log",
		"host_now_ns",
		"host_epoch_100ns",
		"host_now_ms_f64",
		"host_epoch_ms_f64",
		"host_safepoint_sync",
		"host_random",
		"host_enter_guest",
		"host_unwind_to_rsp",
		"host_spawn_worker",
		"host_invalidate_code_pages",
		"host_gex_device_ipc",
		"host_vfs_stat",
		"host_vfs_read",
		"host_vfs_list_dir",
		"host_user_fs_op",
		"host_exit_process",
		"host_lua_jit_compile",
		"host_lua_jit_call",
		"host_lua_jit_clear_slot",
	]),
	beamng_jit_host: new Set([
		"host_page_prot",
		"host_is_static_ftab_entry",
		"host_consume_transient_slab",
		"host_now_ns",
	]),
	gex: new Set([
		"memory",
		"ftab",
		"dispatch",
		"dispatch1",
		"dispatch2",
		"dispatch3",
		"dispatch4",
		"dispatch5",
		"dispatch6",
		"dispatch7",
		"lookup",
		"safepoint",
		"cache_op",
		"dispatch_miss",
		"syscall",
		"illegal",
		"breakpoint",
		"sysreg_read",
		"sysreg_write",
		"fma",
		"x87",
		"mx",
		"icall_note",
	]),
};

function validateModuleImports(mod, label) {
	const imps = WebAssembly.Module.imports(mod);
	for (let i = 0; i < imps.length; i++) {
		const imp = imps[i];
		const allowed = ALLOWED_IMPORTS[imp.module];
		if (!allowed || !allowed.has(imp.name)) {
			throw new Error(`[beamng-worker] Disallowed Wasm import in ${label}: ${imp.module}.${imp.name}`);
		}
	}
}

class GuestReturn {
	constructor(rax) {
		this.rax = rax;
	}
}

class GuestUnwind {
	constructor(targetRsp) {
		this.targetRsp = targetRsp;
	}
}

class GuestProcessExit {
	constructor(code) {
		this.code = code;
	}
}

/**
 * Generates a compact pure-Wasm trampoline module exporting `f0 .. f<count-1>`
 * of signature `(i32, i32, i32, i64) -> i32`, where `f<id>` tail-calls
 * `env.bng_invoke_thunk(id, ctx, depth, need, ret)`.
 */
function buildThunkTrampolineModule(count) {
	const out = [];
	const pushByte = (b) => out.push(b & 0xff);
	const pushUleb = (val) => {
		let v = val >>> 0;
		do {
			let b = v & 0x7f;
			v >>>= 7;
			if (v !== 0) b |= 0x80;
			out.push(b);
		} while (v !== 0);
	};
	const pushSleb = (val) => {
		let v = val | 0;
		let more = true;
		while (more) {
			let b = v & 0x7f;
			v >>= 7;
			if ((v === 0 && (b & 0x40) === 0) || (v === -1 && (b & 0x40) !== 0)) {
				more = false;
			} else {
				b |= 0x80;
			}
			out.push(b);
		}
	};
	const pushStr = (s) => {
		pushUleb(s.length);
		for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i) & 0x7f);
	};
	const pushSection = (id, bodyFn) => {
		const saved = out.length;
		const sec = [];
		const origPush = out.push.bind(out);
		out.push = (...args) => sec.push(...args);
		bodyFn();
		out.push = origPush;
		out.length = saved;
		pushByte(id);
		pushUleb(sec.length);
		for (let i = 0; i < sec.length; i++) out.push(sec[i]);
	};

	// Wasm header
	out.push(0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00);

	// Section 1: Types
	// Type 0: (i32, i32, i32, i32, i64) -> i32 (bng_invoke_thunk)
	// Type 1: (i32, i32, i32, i64) -> i32      (F_body)
	pushSection(1, () => {
		pushUleb(2);
		pushByte(0x60);
		pushUleb(5);
		out.push(0x7f, 0x7f, 0x7f, 0x7f, 0x7e);
		pushUleb(1);
		pushByte(0x7f);

		pushByte(0x60);
		pushUleb(4);
		out.push(0x7f, 0x7f, 0x7f, 0x7e);
		pushUleb(1);
		pushByte(0x7f);
	});

	// Section 2: Imports — env.bng_invoke_thunk : func(type 0)
	pushSection(2, () => {
		pushUleb(1);
		pushStr("env");
		pushStr("bng_invoke_thunk");
		pushByte(0x00);
		pushUleb(0);
	});

	// Section 3: Functions (count functions, all type 1)
	pushSection(3, () => {
		pushUleb(count);
		for (let i = 0; i < count; i++) pushUleb(1);
	});

	// Section 7: Exports (`f0` .. `f<count-1>`, func index `1 + i`)
	pushSection(7, () => {
		pushUleb(count);
		for (let i = 0; i < count; i++) {
			pushStr(`f${i}`);
			pushByte(0x00);
			pushUleb(1 + i);
		}
	});

	// Section 10: Code
	pushSection(10, () => {
		pushUleb(count);
		for (let i = 0; i < count; i++) {
			const body = [];
			body.push(0x00); // 0 locals
			body.push(0x41); // i32.const <id>
			// signed LEB128 for i
			let v = i | 0;
			let more = true;
			while (more) {
				let b = v & 0x7f;
				v >>= 7;
				if ((v === 0 && (b & 0x40) === 0) || (v === -1 && (b & 0x40) !== 0)) more = false;
				else b |= 0x80;
				body.push(b);
			}
			body.push(0x20, 0x00); // local.get 0 (ctx)
			body.push(0x20, 0x01); // local.get 1 (depth)
			body.push(0x20, 0x02); // local.get 2 (need)
			body.push(0x20, 0x03); // local.get 3 (ret)
			body.push(0x12, 0x00); // return_call 0 (bng_invoke_thunk)
			body.push(0x0b); // end
			pushUleb(body.length);
			for (let k = 0; k < body.length; k++) out.push(body[k]);
		}
	});

	void pushSleb;
	return new WebAssembly.Module(new Uint8Array(out));
}

/**
 * Generates a pure-Wasm bridge module importing per-Worker `env.lua_tbl` (32-bit funcref table)
 * and exporting `call(slot: i32, base_ptr: i64, l_va: i64, slab_va: i64, depth: i32) -> i32`
 * via `return_call_indirect`, so `beamng_wasm_core.wasm` invokes compiled Lua Wasm64 functions
 * without crossing JS.
 */
function buildLuaCallBridgeModule(maxSlots) {
	const out = [];
	const pushByte = (b) => out.push(b & 0xff);
	const pushUleb = (val) => {
		let v = val >>> 0;
		do {
			let b = v & 0x7f;
			v >>>= 7;
			if (v !== 0) b |= 0x80;
			out.push(b);
		} while (v !== 0);
	};
	const pushStr = (s) => {
		pushUleb(s.length);
		for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i) & 0x7f);
	};
	const pushSection = (id, bodyFn) => {
		const saved = out.length;
		const sec = [];
		const origPush = out.push.bind(out);
		out.push = (...args) => sec.push(...args);
		bodyFn();
		out.push = origPush;
		out.length = saved;
		pushByte(id);
		pushUleb(sec.length);
		for (let i = 0; i < sec.length; i++) out.push(sec[i]);
	};

	out.push(0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00);

	// Type 0: (i64, i64, i64, i32) -> i32 (compiled Lua proto: base, l_va, slab_va, depth)
	// Type 1: (i32, i64, i64, i64, i32) -> i32 (call(slot, base, l_va, slab_va, depth))
	pushSection(1, () => {
		pushUleb(2);
		pushByte(0x60);
		pushUleb(4);
		out.push(0x7e, 0x7e, 0x7e, 0x7f);
		pushUleb(1);
		pushByte(0x7f);

		pushByte(0x60);
		pushUleb(5);
		out.push(0x7f, 0x7e, 0x7e, 0x7e, 0x7f);
		pushUleb(1);
		pushByte(0x7f);
	});

	// Import env.lua_tbl : funcref table (32-bit, initial=maxSlots)
	pushSection(2, () => {
		pushUleb(1);
		pushStr("env");
		pushStr("lua_tbl");
		pushByte(0x01); // table import
		pushByte(0x70); // funcref
		pushByte(0x00); // 32-bit limits, no max
		pushUleb(maxSlots);
	});

	// Function 0: type 1
	pushSection(3, () => {
		pushUleb(1);
		pushUleb(1);
	});

	// Export "call" -> func 0
	pushSection(7, () => {
		pushUleb(1);
		pushStr("call");
		pushByte(0x00);
		pushUleb(0);
	});

	// Code: local.get 1 (base), local.get 2 (l_va), local.get 3 (slab_va), local.get 4 (depth), local.get 0 (slot), return_call_indirect type=0 table=0
	pushSection(10, () => {
		pushUleb(1);
		const body = [0x00, 0x20, 0x01, 0x20, 0x02, 0x20, 0x03, 0x20, 0x04, 0x20, 0x00, 0x13, 0x00, 0x00, 0x0b];
		pushUleb(body.length);
		for (let i = 0; i < body.length; i++) out.push(body[i]);
	});

	return new WebAssembly.Module(new Uint8Array(out));
}

/**
 * Generates a pure-Wasm64 trampoline module for `ftab[2..5]` (`BC_IFUNCF` and
 * `lj_func_freeproto` in both `libbeamng.x64.dll` and `BeamNG.drive.x64.exe`).
 * Each export has `F_body` signature `(ctx: i32, depth: i32, need: i32, ret: i64) -> i32`,
 * invokes the C hook `(ctx, vm_id) -> ftab_idx`, and tail-calls `gex.ftab[idx]`
 * directly with `(ctx, depth, need, ret)` unchanged (matching `gex` `GEX_MUSTTAIL`
 * convention) when `idx > 1`, otherwise returns `0` (`GEX_RET_LEFT`).
 */
function buildLuaHookTrampolineModule() {
	const out = [];
	const pushByte = (b) => out.push(b & 0xff);
	const pushUleb = (val) => {
		let v = val >>> 0;
		do {
			let b = v & 0x7f;
			v >>>= 7;
			if (v !== 0) b |= 0x80;
			out.push(b);
		} while (v !== 0);
	};
	const pushStr = (s) => {
		pushUleb(s.length);
		for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i) & 0x7f);
	};
	const pushSection = (id, bodyFn) => {
		const saved = out.length;
		const sec = [];
		const origPush = out.push.bind(out);
		out.push = (...args) => sec.push(...args);
		bodyFn();
		out.push = origPush;
		out.length = saved;
		pushByte(id);
		pushUleb(sec.length);
		for (let i = 0; i < sec.length; i++) out.push(sec[i]);
	};

	out.push(0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00);

	// Type 0: (i32, i32) -> i32           (bng_luajit_ifuncf / bng_luajit_freeproto)
	// Type 1: (i32, i32, i32, i64) -> i32 (F_body)
	pushSection(1, () => {
		pushUleb(2);
		pushByte(0x60);
		pushUleb(2);
		out.push(0x7f, 0x7f);
		pushUleb(1);
		pushByte(0x7f);

		pushByte(0x60);
		pushUleb(4);
		out.push(0x7f, 0x7f, 0x7f, 0x7e);
		pushUleb(1);
		pushByte(0x7f);
	});

	// Imports:
	//   table 0: gex.ftab (table64 funcref, flags=0x04, initial=0)
	//   func 0:  env.bng_luajit_ifuncf    (type 0)
	//   func 1:  env.bng_luajit_freeproto (type 0)
	pushSection(2, () => {
		pushUleb(3);
		pushStr("gex");
		pushStr("ftab");
		pushByte(0x01); // table import
		pushByte(0x70); // funcref
		pushByte(0x04); // table64 limits, no max
		pushUleb(0);

		pushStr("env");
		pushStr("bng_luajit_ifuncf");
		pushByte(0x00);
		pushUleb(0);

		pushStr("env");
		pushStr("bng_luajit_freeproto");
		pushByte(0x00);
		pushUleb(0);
	});

	const entries = [
		{ name: "ifuncf_phys", hookFnIdx: 0, vmId: 0 },
		{ name: "ifuncf_exe", hookFnIdx: 0, vmId: 1 },
		{ name: "freeproto_phys", hookFnIdx: 1, vmId: 0 },
		{ name: "freeproto_exe", hookFnIdx: 1, vmId: 1 },
	];

	// Functions 2..5: all type 1
	pushSection(3, () => {
		pushUleb(entries.length);
		for (let i = 0; i < entries.length; i++) pushUleb(1);
	});

	// Exports
	pushSection(7, () => {
		pushUleb(entries.length);
		for (let i = 0; i < entries.length; i++) {
			pushStr(entries[i].name);
			pushByte(0x00);
			pushUleb(2 + i);
		}
	});

	// Code
	pushSection(10, () => {
		pushUleb(entries.length);
		for (let i = 0; i < entries.length; i++) {
			const { hookFnIdx, vmId } = entries[i];
			const body = [
				0x01, 0x01, 0x7f, // 1 local: $idx (local 4) : i32
				0x20, 0x00, // local.get 0 (ctx)
				0x41, vmId & 0x7f, // i32.const vmId
				0x10, hookFnIdx & 0x7f, // call hookFnIdx -> idx
				0x22, 0x04, // local.tee 4 ($idx)
				0x41, 0x01, // i32.const 1
				0x4b, // i32.gt_u ($idx > 1u)
				0x04, 0x40, // if (void)
				0x20, 0x00, // local.get 0 (ctx)
				0x20, 0x01, // local.get 1 (depth, unchanged on GEX_MUSTTAIL)
				0x20, 0x02, // local.get 2 (need)
				0x20, 0x03, // local.get 3 (ret)
				0x20, 0x04, // local.get 4 ($idx)
				0xad, // i64.extend_i32_u
				0x13, 0x01, 0x00, // return_call_indirect type=1 (F_body) table=0 (ftab)
				0x0b, // end if
				0x41, 0x00, // i32.const 0 (GEX_RET_LEFT)
				0x0b, // end func
			];
			pushUleb(body.length);
			for (let k = 0; k < body.length; k++) out.push(body[k]);
		}
	});

	return new WebAssembly.Module(new Uint8Array(out));
}

const UTF8_DEC = new TextDecoder();
const UTF8_ENC = new TextEncoder();

// Per-Worker runtime state
let myTid = 0;
let myGen = 0;
let myRole = "main";
let clockOriginMs = 0;
let memory = null;
let memDv = null;
let fatalI32 = null;
let exitI32 = null;
let invalHdrU32 = null;
let workerInvalU32 = null;
let depthSlotI32 = null;
let hostIpcI32 = null;
let hostIpcDv = null;
let vfsIpcI32 = null;
let vfsIpcDv = null;
let vfsPort = null;
let gfxPort = null;
const GFX_CHANNEL_PREFIX = UTF8_ENC.encode("stellite-beamng-gfx\0");
let coreInst = null;
let jitInst = null;
let seedInst = null;
let runtimeInst = null;
let ftab = null;
let dispatchTables = [];
let defaultDispatchMissFn = null;
let gexImports = null;

// Manifest read-only VFS lookup tables (local O(1) inside each Worker)
let vfsPathToId = new Map(); // lowerRelPath -> { id, size }
let vfsDirs = new Set(); // lowerDirPath
let vfsDirListings = new Map(); // lowerDirPath -> Uint8Array("<D|F>\t<size>\t<name>\n")

// Local tier-1 synchronization state for this Worker
let localSlabCursor = 0;
let localInvalEpoch = 0;
let lastMissPc = -1n;
let lastMissRsp = -1n;
let sameMissStreak = 0;
const bridgedPages = new Set();
const transientPages = new Set();
const pageDirEntries = new Map(); // page -> dirEntry
const bridgeScratchOffset = () => BNG_PE_BOOT_SCRATCH_BASE + myTid * 16384; // 16 KiB per tid (up to 2,048 entries)

// Active `host_enter_guest` frames on this Worker's JS call stack
const frameStack = [];

function checkFatalFlag() {
	if (Atomics.load(fatalI32, 0) !== 0) {
		throw new GuestProcessExit(0xc0000005);
	}
}

function assertMemoryFixed() {
	if (memory.buffer.byteLength !== MEM64_FIXED_BYTES) {
		console.error(
			`[beamng-worker tid=${myTid}] memory64 grew unexpectedly from ${MEM64_FIXED_BYTES} to ${memory.buffer.byteLength}`,
		);
		Atomics.store(new Int32Array(memory.buffer, BNG_KERNEL_FATAL_FLAG, 1), 0, 1);
		Atomics.store(new Int32Array(memory.buffer, BNG_KERNEL_EXIT_FLAG, 1), 0, 1);
		self.postMessage({
			type: "fatal",
			tid: myTid,
			gen: myGen,
			reason: "Unexpected 64-bit WebAssembly memory growth",
		});
		throw new GuestProcessExit(0xc0000005);
	}
}

function nowMonotonicMs() {
	const elapsedMs = performance.timeOrigin + performance.now() - clockOriginMs;
	return elapsedMs > 0 ? elapsedMs : 0;
}

function nowMonotonicNs() {
	return BigInt(Math.round(nowMonotonicMs() * 1e6));
}

function resetLocalPageDispatch(page) {
	const p = page >>> 0;
	bridgedPages.delete(p);
	transientPages.delete(p);
	const oldDir = pageDirEntries.get(p);
	if (oldDir !== undefined) {
		pageDirEntries.delete(p);
		const tableIdx = (oldDir >>> 24) & 7;
		const baseSlot = oldDir & 0x00ffffff;
		const tbl = dispatchTables[tableIdx];
		if (tbl && defaultDispatchMissFn) {
			const end = Math.min(tbl.length, baseSlot + 1024);
			for (let s = baseSlot; s < end; s++) {
				tbl.set(s, defaultDispatchMissFn);
			}
		}
	}
}

function publishSharedInvalidation(firstPage, pageCount) {
	const fp = firstPage >>> 0;
	const pc = pageCount >>> 0;
	if (pc === 0) return;
	const seq = Atomics.add(invalHdrU32, 1, 1) >>> 0;
	const ringOff = BNG_KERNEL_INVAL_RING_BASE + (seq % BNG_KERNEL_INVAL_RING_CAP) * 8;
	memDv.setUint32(ringOff, fp, true);
	memDv.setUint32(ringOff + 4, pc, true);
	while (Atomics.compareExchange(invalHdrU32, 0, seq, (seq + 1) >>> 0) !== seq) {
		// Wait briefly for any predecessor slot writer to publish in order
	}
}

function resetAllLocalDispatch() {
	for (const p of Array.from(pageDirEntries.keys())) {
		resetLocalPageDispatch(p);
	}
	bridgedPages.clear();
	transientPages.clear();
	/* Rewind shared-slab replay cursor so still-live shared slabs can be reinstalled (`B1`) */
	localSlabCursor = 0;
}

function syncCodeInvalidations() {
	if (!invalHdrU32) return;
	const pub = Atomics.load(invalHdrU32, 0) >>> 0;
	if (pub === localInvalEpoch) return;
	const behind = (pub - localInvalEpoch) >>> 0;
	if (behind > BNG_KERNEL_INVAL_RING_CAP) {
		resetAllLocalDispatch();
	} else {
		const snapStart = localInvalEpoch;
		const ranges = [];
		for (let e = snapStart; e !== pub; e = (e + 1) >>> 0) {
			const ringOff = BNG_KERNEL_INVAL_RING_BASE + (e % BNG_KERNEL_INVAL_RING_CAP) * 8;
			const fp = memDv.getUint32(ringOff + 0, true);
			const pc = memDv.getUint32(ringOff + 4, true);
			ranges.push(fp, pc);
		}
		/* Validate that writers did not wrap over the ring slots we just read */
		const reserveAfter = Atomics.load(invalHdrU32, 1) >>> 0;
		if (((reserveAfter - snapStart) >>> 0) > BNG_KERNEL_INVAL_RING_CAP) {
			resetAllLocalDispatch();
		} else {
			for (let i = 0; i < ranges.length; i += 2) {
				const fp = ranges[i];
				const pc = ranges[i + 1];
				for (let p = fp; p < fp + pc; p++) {
					resetLocalPageDispatch(p);
				}
			}
		}
	}
	localInvalEpoch = pub;
	if (workerInvalU32) Atomics.store(workerInvalU32, 0, pub);
}

function readU64(byteOff) {
	return memDv.getBigUint64(byteOff, true);
}

function writeU64(byteOff, val) {
	memDv.setBigUint64(byteOff, val, true);
}

function writeU32(byteOff, val) {
	memDv.setUint32(byteOff, val >>> 0, true);
}

function readPc(ctx) {
	return readU64((ctx >>> 0) + GEX_CTX_PC);
}

function writePc(ctx, val) {
	writeU64((ctx >>> 0) + GEX_CTX_PC, val);
}

function writeLastTarget(ctx, val) {
	writeU64((ctx >>> 0) + GEX_CTX_LAST_TARGET, val);
}

function readRsp(ctx) {
	return readU64((ctx >>> 0) + GEX_CTX_RSP);
}

function readRax(ctx) {
	return readU64((ctx >>> 0) + GEX_CTX_RAX);
}

function readGuestUtf8(ptrBig, len) {
	if (!len) return "";
	const sub = new Uint8Array(memory.buffer, Number(ptrBig), len);
	// Copy out of SharedArrayBuffer before TextDecoder.decode
	const copy = new Uint8Array(len);
	copy.set(sub);
	return UTF8_DEC.decode(copy);
}

function buildLocalManifestIndex(manifestFiles) {
	vfsPathToId = new Map();
	vfsDirs = new Set([""]);
	const dirMap = new Map(); // lowerDir -> Map<lowerName, { isDir, size, name }>
	dirMap.set("", new Map());

	const ensureDir = (lowerDir) => {
		if (!dirMap.has(lowerDir)) {
			dirMap.set(lowerDir, new Map());
			vfsDirs.add(lowerDir);
		}
	};

	for (let id = 0; id < manifestFiles.length; id++) {
		const row = manifestFiles[id];
		const rawPath = String(row[0] || "").replace(/\\/g, "/").replace(/^\/+/, "");
		const size = Number(row[1] || 0);
		const lower = rawPath.toLowerCase();
		vfsPathToId.set(lower, { id, size, path: rawPath });

		const parts = rawPath.split("/");
		let parentLower = "";
		ensureDir("");
		for (let p = 0; p < parts.length - 1; p++) {
			const seg = parts[p];
			const segLower = seg.toLowerCase();
			const nextLower = parentLower ? `${parentLower}/${segLower}` : segLower;
			const pEntries = dirMap.get(parentLower);
			if (!pEntries.has(segLower)) {
				pEntries.set(segLower, { isDir: true, size: 0, name: seg });
			}
			ensureDir(nextLower);
			parentLower = nextLower;
		}
		const leaf = parts[parts.length - 1];
		dirMap.get(parentLower).set(leaf.toLowerCase(), { isDir: false, size, name: leaf });
	}

	vfsDirListings = new Map();
	for (const [dirLower, entries] of dirMap.entries()) {
		let lines = "";
		for (const item of entries.values()) {
			lines += `${item.isDir ? "D" : "F"}\t${item.size}\t${item.name}\n`;
		}
		vfsDirListings.set(dirLower, UTF8_ENC.encode(lines));
	}
}

/**
 * Synchronous RPC from this Worker (`myTid`) to `beamng-wasm-host.js` on the main UI thread,
 * using per-tid 64-byte mailbox at `BNG_HOST_IPC_MAILBOX_BASE + myTid * 64`:
 *   +0 (i32): state (0=idle, 1=pending, 2=done, 3=claimed)
 *   +4 (i32): kind (1=gex_device_ipc, 2=user_fs_op)
 *   +8 (i32): op / flags
 *   +12(i32): result (written by host)
 *   +16(u64): a0 (req_ptr or path_ptr)
 *   +24(u64): a1 (reply_ptr or buf_ptr)
 *   +32(u64): a2 ((reply_cap << 32) | req_len or offset)
 *   +40(u64): a3 ((buf_len << 32) | path_len)
 *   +48(u64): a4 (out_u64_ptr for host_user_fs_op)
 */
function isGfxIpcRequest(reqPtr, reqLen) {
	if (!gfxPort || !reqPtr || reqLen < GFX_CHANNEL_PREFIX.byteLength) return false;
	const head = new Uint8Array(memory.buffer, Number(reqPtr), GFX_CHANNEL_PREFIX.byteLength);
	for (let i = 0; i < GFX_CHANNEL_PREFIX.byteLength; i++) {
		if (head[i] !== GFX_CHANNEL_PREFIX[i]) return false;
	}
	return true;
}

const coop = self.cooperative;
const promises = new WeakMap();
function invoke(fn, ...args) {
  if (!coop) return fn(...args);
  if (!promises.has(fn)) promises.set(fn, WebAssembly.promising(fn));
  return promises.get(fn)(...args);
}
function instantiate(module, imports) {
  if (!coop) return new WebAssembly.Instance(module, imports);
  const env=imports.beamng_env;
  if (env) {
    for (const key of ['host_enter_guest','host_vfs_read','host_gex_device_ipc','host_user_fs_op','host_safepoint_sync']) {
      env[key]=new WebAssembly.Suspending(env[key]);
    }
  }
  return coop.attach(new WebAssembly.Instance(module, imports),memory);
}
function waitMailbox(words, status, finish) {
  checkFatalFlag();
  const current=Atomics.load(words,0);
  if (current===status) return finish();
  const wait=Atomics.waitAsync(words,0,current,250);
  return Promise.resolve(wait.value).then(()=>waitMailbox(words,status,finish));
}

function callMainHostSync(kind, op, a0, a1, a2, a3, a4 = 0n, targetPort = null) {
	hostIpcDv.setInt32(4, kind | 0, true);
	hostIpcDv.setInt32(8, op | 0, true);
	hostIpcDv.setInt32(12, 0, true);
	hostIpcDv.setBigUint64(16, BigInt(a0), true);
	hostIpcDv.setBigUint64(24, BigInt(a1), true);
	hostIpcDv.setBigUint64(32, BigInt(a2), true);
	hostIpcDv.setBigUint64(40, BigInt(a3), true);
	hostIpcDv.setBigUint64(48, BigInt(a4), true);

	Atomics.store(hostIpcI32, 0, 1);
	if (targetPort) {
		targetPort.postMessage(myTid);
	} else {
		self.postMessage({ type: "host-ipc", tid: myTid });
	}

	if (coop) return waitMailbox(hostIpcI32,2,()=>{
        const res=hostIpcDv.getInt32(12,true);
        Atomics.store(hostIpcI32,0,0);
        return res;
    });
    for (;;) {
        const st = Atomics.load(hostIpcI32, 0);
		if (st === 2) break;
		checkFatalFlag();
		Atomics.wait(hostIpcI32, 0, st, 250);
	}
	const res = hostIpcDv.getInt32(12, true);
	Atomics.store(hostIpcI32, 0, 0);
	return res;
}

/**
 * Synchronous VFS byte-range read via `beamng-vfs-worker.js` using per-tid 64-byte mailbox
 * at `BNG_VFS_RING_VA + myTid * 64`.
 */
function vfsReadSync(fileId, offsetBig, dstPtrBig, len) {
	if (len === 0) return 0;
	vfsIpcDv.setInt32(4, fileId | 0, true);
	vfsIpcDv.setBigUint64(8, BigInt(offsetBig), true);
	vfsIpcDv.setBigUint64(16, BigInt(dstPtrBig), true);
	vfsIpcDv.setUint32(24, len >>> 0, true);
	vfsIpcDv.setInt32(28, -1, true);

	Atomics.store(vfsIpcI32, 0, 1);
	vfsPort.postMessage(myTid);
    if (coop) return waitMailbox(vfsIpcI32,2,()=>{
        const got=vfsIpcDv.getInt32(28,true);
        Atomics.store(vfsIpcI32,0,0);
        return got;
    });

	while (Atomics.load(vfsIpcI32, 0) === 1) {
		checkFatalFlag();
		Atomics.wait(vfsIpcI32, 0, 1, 250);
	}
	const got = vfsIpcDv.getInt32(28, true);
	Atomics.store(vfsIpcI32, 0, 0);
	return got;
}

function ensureDispatchTableCapacity(dirEntry) {
	const tableIdx = (dirEntry >>> 24) & 7;
	const baseSlot = dirEntry & 0x00ffffff;
	const tbl = dispatchTables[tableIdx];
	const need = baseSlot + 1024;
	if (tbl.length < need) {
		tbl.grow(need - tbl.length, defaultDispatchMissFn);
	}
	return { tbl, baseSlot };
}

/**
 * Stamp `runtimeInst.exports.bridge` into this Worker's local `dispatch` table
 * for every unpatched static `ftab` entry on 4 KiB `page` whose 4-byte bucket is
 * still at `defaultDispatchMissFn` (preserving any tier-1 byte-exact bucket dispatcher).
 */
function stampPageBridges(page, dirEntry) {
	if (!dirEntry) return;
	const p = page >>> 0;
	const { tbl, baseSlot } = ensureDispatchTableCapacity(dirEntry);
	pageDirEntries.set(p, dirEntry >>> 0);
	const scratch = bridgeScratchOffset();
	const cap = 1024;
	const count = coreInst.exports.bng_page_static_entries(p, BigInt(scratch), cap) >>> 0;
	if (count === 0) {
		bridgedPages.add(p);
		return;
	}
	const bridgeFn = runtimeInst.exports.bridge;
	const limit = count < cap ? count : cap;
	for (let i = 0; i < limit; i++) {
		const addr = Number(memDv.getBigUint64(scratch + i * 8, true));
		const slot = baseSlot + ((addr & 0xfff) >>> 2);
		if (tbl.get(slot) === defaultDispatchMissFn) {
			tbl.set(slot, bridgeFn);
		}
	}
	bridgedPages.add(p);
}

function hasLocalDispatchHandler(pcBig) {
	syncCodeInvalidations();
	const pc = BigInt.asUintN(64, pcBig);
	if (pc >= 0x200000000n) return false;
	const page = Number(pc >> 12n) >>> 0;
	const dirEntry = memDv.getUint32(BNG_DISPATCH_DIR64 + page * 4, true);
	if (!dirEntry) return false;
	const tableIdx = (dirEntry >>> 24) & 7;
	const slot = (dirEntry & 0x00ffffff) + ((Number(pc) & 0xfff) >>> 2);
	const tbl = dispatchTables[tableIdx];
	return Boolean(tbl && slot < tbl.length && tbl.get(slot) !== defaultDispatchMissFn);
}

function installTier1Slab(wasmBytes, pagePairsU32, isTransient) {
	const mod = new WebAssembly.Module(wasmBytes);
	validateModuleImports(mod, isTransient ? "tier1-transient-slab" : "tier1-shared-slab");
	const pairsCount = pagePairsU32.length >>> 1;
	for (let i = 0; i < pairsCount; i++) {
		const page = pagePairsU32[i * 2] >>> 0;
		const dirEntry = pagePairsU32[i * 2 + 1] >>> 0;
		ensureDispatchTableCapacity(dirEntry);
		pageDirEntries.set(page, dirEntry);
	}
	new WebAssembly.Instance(mod, { gex: gexImports });
	// Re-stamp `bridge` over any unpatched static ftab entries on covered pages
	for (let i = 0; i < pairsCount; i++) {
		const page = pagePairsU32[i * 2] >>> 0;
		const dirEntry = pagePairsU32[i * 2 + 1] >>> 0;
		stampPageBridges(page, dirEntry);
		if (isTransient) transientPages.add(page);
	}
}

function replayNewSharedSlabs() {
	const total = jitInst.exports.jit_slab_count() >>> 0;
	while (localSlabCursor < total) {
		const idx = localSlabCursor;
		const ptr = Number(jitInst.exports.jit_slab_ptr(idx));
		const len = jitInst.exports.jit_slab_len(idx) >>> 0;
		const pPtr = Number(jitInst.exports.jit_slab_pages_ptr(idx));
		const pCnt = jitInst.exports.jit_slab_pages_count(idx) >>> 0;
		if (ptr && len) {
			const wasmCopy = new Uint8Array(len);
			wasmCopy.set(new Uint8Array(memory.buffer, ptr, len));
			const pairsCopy = new Uint32Array(pCnt * 2);
			pairsCopy.set(new Uint32Array(memory.buffer, pPtr, pCnt * 2));
			installTier1Slab(wasmCopy, pairsCopy, false);
		}
		localSlabCursor = idx + 1;
	}
}

function handleDispatchMiss(ctx, pcBig) {
	checkFatalFlag();
	syncCodeInvalidations();
	const pc = BigInt.asUintN(64, pcBig);
	const curRsp = BigInt.asUintN(64, readRsp(ctx));

	// 1. Check if guest returned to the active callback frame's UWOP_PUSH_MACHFRAME return pad (`M10`)
	if (frameStack.length > 0) {
		const top = frameStack[frameStack.length - 1];
		if (pc === top.returnPad && curRsp === top.padRsp) {
			sameMissStreak = 0;
			throw new GuestReturn(readRax(ctx));
		}
	}

	// Guard against repeated non-progressing dispatch misses at the exact same `(pc, rsp)` (`M9`)
	if (pc === lastMissPc && curRsp === lastMissRsp) {
		sameMissStreak++;
		if (sameMissStreak > 4) {
			console.error(
				`[beamng-worker tid=${myTid}] Repeated non-progressing dispatch miss at PC=0x${pc.toString(16)} RSP=0x${curRsp.toString(16)}`,
			);
			Atomics.store(new Int32Array(memory.buffer, BNG_KERNEL_FATAL_FLAG, 1), 0, 1);
			self.postMessage({
				type: "fatal",
				tid: myTid,
				gen: myGen,
				reason: "Unrecoverable guest code dispatch fault",
			});
			throw new GuestProcessExit(0xc0000005);
		}
	} else {
		lastMissPc = pc;
		lastMissRsp = curRsp;
		sameMissStreak = 1;
	}

	// 2. Replay any shared tier-1 slabs translated by sibling Workers since our last miss
	replayNewSharedSlabs();
	if (hasLocalDispatchHandler(pc)) {
		return DISPATCH_MISS_REDISPATCH;
	}

	if (pc === 0n || pc >= 0x200000000n) {
		console.error(
			`[beamng-worker tid=${myTid}] Null or out-of-range guest branch PC=0x${pc.toString(16)} RSP=0x${curRsp.toString(16)}`,
		);
		Atomics.store(new Int32Array(memory.buffer, BNG_KERNEL_FATAL_FLAG, 1), 0, 1);
		self.postMessage({
			type: "fatal",
			tid: myTid,
			gen: myGen,
			reason: "The native engine encountered an invalid memory branch",
		});
		throw new GuestProcessExit(0xc0000005);
	}

	const page = Number(pc >> 12n) >>> 0;
	const dirOff = BNG_DISPATCH_DIR64 + page * 4;
	let dirEntry = new DataView(memory.buffer).getUint32(dirOff, true);

	// 3. If target is an unpatched static AOT/thunk entry, stamp `bridge` for its page and exact slot (`M9`)
	if (coreInst.exports.bng_is_unpatched_static_entry(pc) !== 0) {
		if (!dirEntry) {
			dirEntry = jitInst.exports.jit_ensure_page_base(page) >>> 0;
		}
		if (!bridgedPages.has(page)) {
			stampPageBridges(page, dirEntry);
		}
		const { tbl, baseSlot } = ensureDispatchTableCapacity(dirEntry);
		pageDirEntries.set(page, dirEntry);
		const exactSlot = baseSlot + ((Number(pc) & 0xfff) >>> 2);
		if (tbl.get(exactSlot) === defaultDispatchMissFn) {
			tbl.set(exactSlot, runtimeInst.exports.bridge);
			return DISPATCH_MISS_REDISPATCH;
		}
		if (tbl.get(exactSlot) === runtimeInst.exports.bridge) {
			return DISPATCH_MISS_REDISPATCH;
		}
		// Bucket shares a 4-byte slot with a tier-1 byte-exact dispatcher; fall through so tier-1 includes `pc`!
	}

	// 4. Demand-translate tier-1 basic blocks via `beamng_x64_jit.wasm`
	let rc = 0;
	try {
		rc = jitInst.exports.jit_tier1_translate(pc);
	} catch (err) {
		console.error(`[beamng-worker tid=${myTid}] JIT sidecar trapped at PC=0x${pc.toString(16)}:`, err);
		Atomics.store(new Int32Array(memory.buffer, BNG_KERNEL_FATAL_FLAG, 1), 0, 1);
		self.postMessage({
			type: "fatal",
			tid: myTid,
			gen: myGen,
			reason: "The native x86-64 JIT compiler encountered an unrecoverable error",
		});
		throw err;
	}
	assertMemoryFixed();

	if (rc === 1 || rc === 3) {
		syncCodeInvalidations();
		replayNewSharedSlabs();
		if (rc === 3 && !hasLocalDispatchHandler(pc)) {
			localSlabCursor = 0;
			replayNewSharedSlabs();
		}
		return DISPATCH_MISS_REDISPATCH;
	}
	if (rc === 2) {
		// Already installed locally via `host_consume_transient_slab`
		return DISPATCH_MISS_REDISPATCH;
	}

	// Non-executable / wild branch
	console.error(
		`[beamng-worker tid=${myTid}] Wild guest branch to non-executable PC=0x${pc.toString(16)} RSP=0x${curRsp.toString(16)}`,
	);
	Atomics.store(new Int32Array(memory.buffer, BNG_KERNEL_FATAL_FLAG, 1), 0, 1);
	self.postMessage({
		type: "fatal",
		tid: myTid,
		gen: myGen,
		reason: "The native engine encountered an invalid instruction pointer",
	});
	throw new GuestProcessExit(0xc0000005);
}

function restoreCallerFrameState(frame, depthSlotI32) {
	coreInst.exports.__stack_pointer.value = frame.savedCoreSp;
	jitInst.exports.__stack_pointer.value = frame.savedJitSp;
	coreInst.exports.bng_set_tls_ctx(frame.savedTlsCtx);
	coreInst.exports.bng_set_tls_thunk_entry_rsp(frame.savedTlsEntryRsp);
	depthSlotI32[0] = frame.savedSlotDepth;
	coreInst.exports.bng_set_tls_guest_depth(frame.savedTlsDepth);
}

function restoreLandingFrameState(frame, depthSlotI32) {
	coreInst.exports.__stack_pointer.value = frame.savedCoreSp;
	jitInst.exports.__stack_pointer.value = frame.savedJitSp;
	coreInst.exports.bng_set_tls_ctx(frame.ctx);
	coreInst.exports.bng_set_tls_thunk_entry_rsp(frame.savedTlsEntryRsp);
	depthSlotI32[0] = frame.enterDepth;
	coreInst.exports.bng_set_tls_guest_depth(frame.enterDepth);
}

/**
 * Re-entrant guest call loop with full Wasm C/JIT shadow-stack and TLS restoration (`C1`).
 */
function* guestLoop(ctx, fnVaBig, returnPadBig, padRspBig, entryRspBig, enterDepth) {
	const fnVa = BigInt.asUintN(64, fnVaBig);
	const returnPad = BigInt.asUintN(64, returnPadBig);
	const padRsp = BigInt.asUintN(64, padRspBig);
	const entryRsp = BigInt.asUintN(64, entryRspBig);

	const savedSlotDepth = depthSlotI32[0];
	const savedCoreSp = coreInst.exports.__stack_pointer.value;
	const savedJitSp = jitInst.exports.__stack_pointer.value;
	const savedTlsCtx = coreInst.exports.bng_get_tls_ctx();
	const savedTlsDepth = coreInst.exports.bng_get_tls_guest_depth();
	const savedTlsEntryRsp = coreInst.exports.bng_get_tls_thunk_entry_rsp();

	const frame = {
		ctx,
		returnPad,
		padRsp,
		entryRsp,
		enterDepth: enterDepth | 0,
		savedSlotDepth,
		savedCoreSp,
		savedJitSp,
		savedTlsCtx,
		savedTlsDepth,
		savedTlsEntryRsp,
	};

	depthSlotI32[0] = frame.enterDepth;
	coreInst.exports.bng_set_tls_ctx(ctx);
	coreInst.exports.bng_set_tls_guest_depth(frame.enterDepth);
	writePc(ctx, fnVa);
	writeLastTarget(ctx, fnVa);
	frameStack.push(frame);

	try {
		for (;;) {
			checkFatalFlag();
			syncCodeInvalidations();
			const pc = BigInt.asUintN(64, readPc(ctx));
			const rsp = BigInt.asUintN(64, readRsp(ctx));
			if (pc === frame.returnPad && rsp === frame.padRsp) {
				const rax = BigInt.asUintN(64, readRax(ctx));
				frameStack.pop();
				restoreCallerFrameState(frame, depthSlotI32);
				return rax;
			}

			try {
				writeLastTarget(ctx, pc);
				// Replenish safepoint counter before step
				memDv.setInt32((ctx >>> 0) + GEX_CTX_SAFEPOINT_COUNTER, 8192, true);

				const idx = coreInst.exports.gex_lookup(ctx, pc) >>> 0;
				if (idx !== GEX_FTAB_FALLBACK) {
					sameMissStreak = 0;
					const fn = ftab.get(BigInt(idx));
					if (coop) yield invoke(fn, ctx, frame.enterDepth, -1, -1n);
					else fn(ctx, frame.enterDepth, -1, -1n);
				} else {
					if (!hasLocalDispatchHandler(pc)) {
						handleDispatchMiss(ctx, pc);
					}
					sameMissStreak = 0;
					if (coop) yield invoke(seedInst.exports.enter, ctx, pc);
					else seedInst.exports.enter(ctx, pc);
				}
			} catch (err) {
				if (err instanceof GuestReturn) {
					frameStack.pop();
					restoreCallerFrameState(frame, depthSlotI32);
					return BigInt.asUintN(64, err.rax);
				}
				if (err instanceof GuestUnwind) {
					const targetRsp = BigInt.asUintN(64, err.targetRsp);
					if (targetRsp > frame.entryRsp) {
						// Rethrow: unwind target is strictly above this callback's entry RSP
						frameStack.pop();
						restoreCallerFrameState(frame, depthSlotI32);
						throw err;
					}
					// Landing inside (or at return pad of) this frame: rewind C/JIT stacks & restore frame TLS!
					restoreLandingFrameState(frame, depthSlotI32);
					continue;
				}
				throw err;
			}
		}
	} catch (outerErr) {
		if (frameStack[frameStack.length - 1] === frame) {
			frameStack.pop();
			restoreCallerFrameState(frame, depthSlotI32);
		}
		throw outerErr;
	}
}

function hostEnterGuest(...args) {
    return guestLoop(...args).next().value;
}

async function enterCooperativeGuest(...args) {
    const loop = guestLoop(...args);
    let step = loop.next();
    while (!step.done) {
        try { await step.value; }
        catch (error) { step = loop.throw(error); continue; }
        step = loop.next();
    }
    return step.value;
}

async function initAndRunWorker(cfg) {
	myTid = cfg.tid >>> 0;
	myGen = (cfg.gen >>> 0) || 0;
	myRole = cfg.role;
	clockOriginMs = Number.isFinite(cfg.clockOriginMs) ? Number(cfg.clockOriginMs) : performance.timeOrigin;
	memory = cfg.memory;
	vfsPort = cfg.vfsPort;
	if (coop) self.dispose = () => vfsPort?.close();
	gfxPort = cfg.gfxPort || null;
	assertMemoryFixed();
	memDv = new DataView(memory.buffer);
	fatalI32 = new Int32Array(memory.buffer, BNG_KERNEL_FATAL_FLAG, 1);
	exitI32 = new Int32Array(memory.buffer, BNG_KERNEL_EXIT_FLAG, 1);
	invalHdrU32 = new Uint32Array(memory.buffer, BNG_KERNEL_INVAL_EPOCH, 2);
	workerInvalU32 = new Uint32Array(memory.buffer, BNG_KERNEL_WORKER_INVAL_EP + myTid * 4, 1);
	depthSlotI32 = new Int32Array(memory.buffer, BNG_KERNEL_ENTER_DEPTH_ARR + myTid * 4, 1);
	const hostBoxOff = BNG_HOST_IPC_MAILBOX_BASE + myTid * BNG_HOST_IPC_STRIDE;
	hostIpcI32 = new Int32Array(memory.buffer, hostBoxOff, 4);
	hostIpcDv = new DataView(memory.buffer, hostBoxOff, BNG_HOST_IPC_STRIDE);
	const vfsSlotOff = BNG_VFS_RING_VA + myTid * 64;
	vfsIpcI32 = new Int32Array(memory.buffer, vfsSlotOff, 16);
	vfsIpcDv = new DataView(memory.buffer, vfsSlotOff, 64);
	localInvalEpoch = Atomics.load(invalHdrU32, 0) >>> 0;
	Atomics.store(workerInvalU32, 0, localInvalEpoch);

	buildLocalManifestIndex(cfg.manifestFiles || []);

	const {
		coreMod,
		jitMod,
		unitMods, // [{ key, mod, entriesAb, tableBase }]
	} = cfg;

	validateModuleImports(coreMod, "beamng_wasm_core.wasm");
	validateModuleImports(jitMod, "beamng_x64_jit.wasm");

	// Per-Worker Lua-to-Wasm64 JIT function table + pure-Wasm call bridge (zero JS boundary on hot calls)
	const luaJitTable = new WebAssembly.Table({
		element: "anyfunc",
		initial: LUA_JIT_MAX_SLOTS,
	});
	const luaJitImports = {
		env: {
			memory,
			lua_tbl: luaJitTable,
			m_sin: Math.sin,
			m_cos: Math.cos,
			m_tan: Math.tan,
			m_asin: Math.asin,
			m_acos: Math.acos,
			m_atan: Math.atan,
			m_exp: Math.exp,
			m_log: Math.log,
			m_log10: Math.log10,
			m_atan2: Math.atan2,
			m_pow: (x, y) => (x === 1 || (x === -1 && !Number.isFinite(y)) ? 1 : Math.pow(x, y)),
			m_fmod: (x, y) => x % y,
		},
	};
	const luaCallBridgeMod = buildLuaCallBridgeModule(LUA_JIT_MAX_SLOTS);
	validateModuleImports(luaCallBridgeMod, "lua_call_bridge");
	const luaCallBridgeInst = new WebAssembly.Instance(luaCallBridgeMod, {
		env: { lua_tbl: luaJitTable },
	});

	// 1. Instantiate `beamng_wasm_core.wasm`
	coreInst = instantiate(coreMod, {
		env: { memory },
		beamng_env: {
			host_log: (ptr, len) => {
				const text = readGuestUtf8(ptr, len >>> 0);
				self.postMessage({ type: "log", tid: myTid, gen: myGen, text });
			},
			host_now_ns: () => nowMonotonicNs(),
			host_epoch_100ns: () => BigInt(Date.now()) * 10000n + 116444736000000000n,
			host_now_ms_f64: () => nowMonotonicMs(),
			host_epoch_ms_f64: () => Date.now(),
			host_safepoint_sync: () => {
				checkFatalFlag();
				syncCodeInvalidations();
                if (coop) return coop.yieldIfNeeded();
			},
			host_random: (ptr, len) => {
				const n = len >>> 0;
				const tmp = new Uint8Array(n);
				for (let off = 0; off < n; off += 65536) {
					crypto.getRandomValues(tmp.subarray(off, Math.min(n, off + 65536)));
				}
				new Uint8Array(memory.buffer, Number(ptr), n).set(tmp);
			},
			host_enter_guest: (ctx, fnVa, returnPad, padRsp, entryRsp, enterDepth) =>
				(coop ? enterCooperativeGuest : hostEnterGuest)(ctx, fnVa, returnPad, padRsp, entryRsp, enterDepth),
			host_unwind_to_rsp: (_ctx, targetRsp) => {
				throw new GuestUnwind(BigInt.asUintN(64, targetRsp));
			},
			host_spawn_worker: (tid, gen, startFn, param, stackTop) => {
				self.postMessage({
					type: "spawn-worker",
					tid: tid >>> 0,
					gen: gen >>> 0,
					startFn: BigInt.asUintN(64, startFn),
					param: BigInt.asUintN(64, param),
					stackTop: BigInt.asUintN(64, stackTop),
				});
				return 1;
			},
			host_invalidate_code_pages: (firstPage, pageCount, loVa, hiVa, isVolatile) => {
				const fp = firstPage >>> 0;
				const pc = pageCount >>> 0;
				jitInst?.exports.jit_set_volatile_range(
					BigInt.asUintN(64, loVa),
					BigInt.asUintN(64, hiVa),
					isVolatile ? 1 : 0,
				);
				jitInst?.exports.jit_invalidate_pages(fp, pc);
				publishSharedInvalidation(fp, pc);
				syncCodeInvalidations();
			},
			host_gex_device_ipc: (reqPtr, reqLen, replyPtr, replyCap) => {
				const packedLens = (BigInt(replyCap >>> 0) << 32n) | BigInt(reqLen >>> 0);
				const port = isGfxIpcRequest(reqPtr, reqLen >>> 0) ? gfxPort : null;
				return callMainHostSync(1, 0, reqPtr, replyPtr, packedLens, 0n, 0n, port);
			},
			host_vfs_stat: (pathPtr, pathLen, outSizePtr, outFlagsPtr) => {
				const rel = readGuestUtf8(pathPtr, pathLen >>> 0)
					.replace(/\\/g, "/")
					.replace(/^\/+|\/+$/g, "")
					.toLowerCase();
				if (rel === "" || vfsDirs.has(rel)) {
					if (outSizePtr) memDv.setBigUint64(Number(outSizePtr), 0n, true);
					if (outFlagsPtr) memDv.setUint32(Number(outFlagsPtr), 1, true);
					return 0;
				}
				const hit = vfsPathToId.get(rel);
				if (!hit) {
					if (outFlagsPtr) memDv.setUint32(Number(outFlagsPtr), 0, true);
					return -1;
				}
				if (outSizePtr) memDv.setBigUint64(Number(outSizePtr), BigInt(hit.size), true);
				if (outFlagsPtr) memDv.setUint32(Number(outFlagsPtr), 2, true);
				return hit.id;
			},
			host_vfs_read: (fileId, offset, dstPtr, len) => vfsReadSync(fileId, offset, dstPtr, len >>> 0),
			host_vfs_list_dir: (dirPtr, dirLen, outBufPtr, outBufCap) => {
				const dir = readGuestUtf8(dirPtr, dirLen >>> 0)
					.replace(/\\/g, "/")
					.replace(/^\/+|\/+$/g, "")
					.toLowerCase();
				const bytes = vfsDirListings.get(dir);
				if (!bytes || bytes.byteLength === 0) return 0;
				const cap = outBufCap >>> 0;
				const take = Math.min(cap, bytes.byteLength);
				new Uint8Array(memory.buffer, Number(outBufPtr), take).set(bytes.subarray(0, take));
				return take;
			},
			host_user_fs_op: (op, pathPtr, pathLen, bufPtr, bufLen, offset, outU64Ptr) => {
				const packedLens = (BigInt(bufLen >>> 0) << 32n) | BigInt(pathLen >>> 0);
				return callMainHostSync(2, op | 0, pathPtr, bufPtr, offset, packedLens, outU64Ptr);
			},
			host_exit_process: (code) => {
				const ucode = code >>> 0;
				Atomics.store(exitI32, 0, 1);
				if (ucode !== 0) {
					Atomics.store(fatalI32, 0, 1);
				}
				self.postMessage({ type: "exit", tid: myTid, gen: myGen, code: ucode });
				throw new GuestProcessExit(ucode);
			},
			host_lua_jit_compile: (slot, wasmPtr, wasmLen) => {
				try {
					const s = slot >>> 0;
					const len = wasmLen >>> 0;
					if (s === 0 || s >= LUA_JIT_MAX_SLOTS || len === 0) return 0;
					const bytes = new Uint8Array(len);
					bytes.set(new Uint8Array(memory.buffer, Number(wasmPtr), len));
					const mod = new WebAssembly.Module(bytes);
					validateModuleImports(mod, "lua-jit-proto");
					const inst = new WebAssembly.Instance(mod, luaJitImports);
					if (typeof inst.exports.run !== "function") return 0;
					luaJitTable.set(s, inst.exports.run);
					return 1;
				} catch (err) {
					const msg = `[beamng-worker tid=${myTid}] lua-jit compile failed (slot=${slot >>> 0}): ${err?.message || err}`;
					console.warn(msg);
					try {
						self.postMessage({ type: "log", text: `${msg}\n` });
					} catch {}
					return 0;
				}
			},
			host_lua_jit_call: luaCallBridgeInst.exports.call,
			host_lua_jit_clear_slot: (slot) => {
				const s = slot >>> 0;
				if (s > 0 && s < LUA_JIT_MAX_SLOTS) {
					luaJitTable.set(s, null);
				}
			},
		},
	});

	// Configure per-Worker C stack & TLS for `beamng_wasm_core.wasm`
	coreInst.exports.__stack_pointer.value = BigInt(BNG_CORE_STACK_BASE + (myTid + 1) * BNG_CORE_STACK_STRIDE);
	coreInst.exports.__wasm_init_tls(BigInt(BNG_CORE_TLS_BASE + myTid * BNG_CORE_TLS_STRIDE));

	// Bind pure-leaf Wasm64 LuaJIT table helpers directly into compiled Lua module imports (zero JS crossing)
	luaJitImports.env.bng_lj_tab_get_mm = coreInst.exports.bng_lj_tab_get_mm;
	luaJitImports.env.bng_lj_tab_set_any = coreInst.exports.bng_lj_tab_set_any;
	luaJitImports.env.bng_lj_tab_len = coreInst.exports.bng_lj_tab_len;
	luaJitImports.env.bng_lj_tab_next = coreInst.exports.bng_lj_tab_next;
	luaJitImports.env.bng_lj_next_kv = coreInst.exports.bng_lj_next_kv;
	luaJitImports.env.bng_lj_ff_call = coreInst.exports.bng_lj_ff_call;
	luaJitImports.env.bng_lj_tget_non_tab = coreInst.exports.bng_lj_tget_non_tab;
	luaJitImports.env.bng_lj_tset_non_tab = coreInst.exports.bng_lj_tset_non_tab;
	luaJitImports.env.bng_lj_vm_call_c = coreInst.exports.bng_lj_vm_call_c;
	luaJitImports.env.bng_lj_vm_tnew_tdup = coreInst.exports.bng_lj_vm_tnew_tdup;
	luaJitImports.env.bng_lj_vm_tget_meta = coreInst.exports.bng_lj_vm_tget_meta;
	luaJitImports.env.bng_lj_vm_tset_meta = coreInst.exports.bng_lj_vm_tset_meta;
	luaJitImports.env.bng_lj_vm_arith_meta = coreInst.exports.bng_lj_vm_arith_meta;
	luaJitImports.env.bng_lj_str_cmp = coreInst.exports.bng_lj_str_cmp;
	luaJitImports.env.bng_lj_vm_cdata_eq = coreInst.exports.bng_lj_vm_cdata_eq;
	luaJitImports.env.bng_lj_vm_fnew = coreInst.exports.bng_lj_vm_fnew;
	luaJitImports.env.bng_lj_vm_uclo = coreInst.exports.bng_lj_vm_uclo;
	luaJitImports.env.bng_lj_vm_cat = coreInst.exports.bng_lj_vm_cat;
	luaJitImports.env.bng_lj_vm_tsetm = coreInst.exports.bng_lj_vm_tsetm;
	luaJitImports.env.bng_lj_vm_retm = coreInst.exports.bng_lj_vm_retm;

	// 2. Instantiate `beamng_x64_jit.wasm` (direct Wasm bindings for page-prot & static-entry predicates)
	jitInst = instantiate(jitMod, {
		env: { memory },
		beamng_jit_host: {
			host_page_prot: coreInst.exports.bng_page_prot,
			host_is_static_ftab_entry: coreInst.exports.bng_is_unpatched_static_entry,
			host_now_ns: () => nowMonotonicNs(),
			host_consume_transient_slab: (wPtr, wLen, pPtr, pCnt) => {
				const wasmCopy = new Uint8Array(wLen >>> 0);
				wasmCopy.set(new Uint8Array(memory.buffer, Number(wPtr), wLen >>> 0));
				const pairsCopy = new Uint32Array((pCnt >>> 0) * 2);
				pairsCopy.set(new Uint32Array(memory.buffer, Number(pPtr), (pCnt >>> 0) * 2));
				installTier1Slab(wasmCopy, pairsCopy, true);
			},
		},
	});

	jitInst.exports.__stack_pointer.value = BigInt(BNG_JIT_STACK_BASE + (myTid + 1) * BNG_JIT_STACK_STRIDE);
	jitInst.exports.__wasm_init_tls(BigInt(BNG_JIT_TLS_BASE + myTid * BNG_JIT_TLS_STRIDE));

	if (myTid === 0) {
		jitInst.exports.jit_init();
	}
	assertMemoryFixed();

	// 3. On `tid == 0`, initialize core thunks, map all 4 PE64 binaries, bind IATs, and register unit entries!
	let thunkCount = cfg.thunkCount >>> 0;
	let totalFtabSlots = cfg.totalFtabSlots >>> 0;

	if (myTid === 0) {
		coreInst.exports.bng_core_init_runtime();

		// Map the 4 PE64 images from their pre-fetched ArrayBuffers using dedicated boot scratch (`0x1_f800_0000`)
		const scratchVa = BNG_PE_BOOT_SCRATCH_BASE;
		const metaScratchVa = scratchVa + 0x06000000;
		for (const img of cfg.peImages) {
			const rawU8 = new Uint8Array(img.bytes);
			new Uint8Array(memory.buffer, scratchVa, rawU8.byteLength).set(rawU8);
			const nameU8 = UTF8_ENC.encode(`${img.name}\0`);
			const pathU8 = UTF8_ENC.encode(`${img.winPath}\0`);
			const nameVa = metaScratchVa;
			const pathVa = metaScratchVa + 0x1000;
			new Uint8Array(memory.buffer, nameVa, nameU8.byteLength).set(nameU8);
			new Uint8Array(memory.buffer, pathVa, pathU8.byteLength).set(pathU8);

			const ok = coreInst.exports.bng_map_pe_image(
				BigInt(scratchVa),
				rawU8.byteLength,
				BigInt(img.base),
				BigInt(nameVa),
				BigInt(pathVa),
			);
			if (!ok) {
				throw new Error(`Failed to map PE64 image ${img.name} at 0x${img.base.toString(16)}`);
			}
			new Uint8Array(memory.buffer, scratchVa, rawU8.byteLength).fill(0);
			new Uint8Array(memory.buffer, nameVa, 0x2000).fill(0);
			img.bytes = null;
		}
		cfg.peImages = null;

		// Create synthetic DLLs, bind IATs, and register every core thunk FIRST in static ftab (`H5`)
		thunkCount = coreInst.exports.bng_core_create_synth_dlls_and_bind(GEX_FTAB_RESERVED) >>> 0;
		if (thunkCount > 1024) {
			throw new Error(`thunkCount ${thunkCount} exceeded reserved 1024 ftab slots`);
		}

		// Register all 8 AOT units' `c.entries` into static ftab after core thunks, then finalize
		const UNIT_TABLE_START = GEX_FTAB_RESERVED + 1024;
		let cursor = UNIT_TABLE_START;
		for (const u of unitMods) {
			u.tableBase = cursor;
			const entriesU8 = new Uint8Array(u.entriesAb);
			const count = entriesU8.byteLength >>> 3;
			new Uint8Array(memory.buffer, scratchVa, entriesU8.byteLength).set(entriesU8);
			coreInst.exports.bng_register_unit_entries(BigInt(scratchVa), count, cursor);
			new Uint8Array(memory.buffer, scratchVa, entriesU8.byteLength).fill(0);
			cursor += count;
		}
		coreInst.exports.bng_core_finalize_startup((cfg.luaJitModeMask ?? 3) >>> 0);
		totalFtabSlots = cursor + 64;

		// Report computed ftab layout back to host so spawned thread Workers receive identical tableBase values
		self.postMessage({
			type: "ftab-layout",
			thunkCount,
			totalFtabSlots,
			unitTableBases: unitMods.map((u) => ({ key: u.key, tableBase: u.tableBase })),
		});
	}

	// 4. Build local `ftab` (`table64`), `seedInst`, `runtimeInst`, thunk trampolines, and all 8 AOT units!
	ftab = new WebAssembly.Table({
		element: "anyfunc",
		address: "i64",
		initial: BigInt(totalFtabSlots),
	});

	gexImports = {
		memory,
		ftab,
		lookup: coreInst.exports.gex_lookup,
		safepoint: coreInst.exports.gex_safepoint,
		cache_op: coreInst.exports.gex_cache_op,
		dispatch_miss: (ctx, pc) => handleDispatchMiss(ctx, pc),
		syscall: coreInst.exports.gex_syscall,
		illegal: coreInst.exports.gex_illegal,
		breakpoint: coreInst.exports.gex_breakpoint,
		icall_note: coreInst.exports.gex_icall_note,
		sysreg_read: jitInst.exports.gex_sysreg_read,
		sysreg_write: jitInst.exports.gex_sysreg_write,
		fma: jitInst.exports.gex_fma,
		x87: jitInst.exports.gex_x87,
		mx: jitInst.exports.gex_mx,
	};

	const sdPtr = Number(jitInst.exports.jit_seed_wasm_ptr());
	const sdLen = jitInst.exports.jit_seed_wasm_len() >>> 0;
	const rtPtr = Number(jitInst.exports.jit_runtime_wasm_ptr());
	const rtLen = jitInst.exports.jit_runtime_wasm_len() >>> 0;

	const sdCopy = new Uint8Array(sdLen);
	sdCopy.set(new Uint8Array(memory.buffer, sdPtr, sdLen));
	const rtCopy = new Uint8Array(rtLen);
	rtCopy.set(new Uint8Array(memory.buffer, rtPtr, rtLen));

	const seedMod = new WebAssembly.Module(sdCopy);
	const runtimeMod = new WebAssembly.Module(rtCopy);
	validateModuleImports(seedMod, "seed_module");
	validateModuleImports(runtimeMod, "runtime_module");

	seedInst = new WebAssembly.Instance(seedMod, { gex: gexImports });
	defaultDispatchMissFn = seedInst.exports.dispatch.get(0);
	dispatchTables = [
		seedInst.exports.dispatch,
		seedInst.exports.dispatch1,
		seedInst.exports.dispatch2,
		seedInst.exports.dispatch3,
		seedInst.exports.dispatch4,
		seedInst.exports.dispatch5,
		seedInst.exports.dispatch6,
		seedInst.exports.dispatch7,
	];
	Object.assign(gexImports, {
		dispatch: dispatchTables[0],
		dispatch1: dispatchTables[1],
		dispatch2: dispatchTables[2],
		dispatch3: dispatchTables[3],
		dispatch4: dispatchTables[4],
		dispatch5: dispatchTables[5],
		dispatch6: dispatchTables[6],
		dispatch7: dispatchTables[7],
	});

	runtimeInst = new WebAssembly.Instance(runtimeMod, { gex: gexImports });

	// Default every slot in `ftab` to `resolve`, slot 1 to `gex_ftab_fallback`,
	// and slots 2..5 to pure-Wasm64 LuaJIT `BC_IFUNCF` / `lj_func_freeproto` trampolines
	const resolveFn = runtimeInst.exports.resolve;
	for (let s = 0; s < totalFtabSlots; s++) {
		ftab.set(BigInt(s), resolveFn);
	}
	ftab.set(1n, coreInst.exports.gex_ftab_fallback);

	const luaHookMod = buildLuaHookTrampolineModule();
	validateModuleImports(luaHookMod, "lua_hook_trampolines");
	const luaHookInst = new WebAssembly.Instance(luaHookMod, {
		gex: { ftab },
		env: {
			bng_luajit_ifuncf: coreInst.exports.bng_luajit_ifuncf,
			bng_luajit_freeproto: coreInst.exports.bng_luajit_freeproto,
		},
	});
	ftab.set(BigInt(GEX_FTAB_LUA_IFUNCF_PHYS), luaHookInst.exports.ifuncf_phys);
	ftab.set(BigInt(GEX_FTAB_LUA_IFUNCF_EXE), luaHookInst.exports.ifuncf_exe);
	ftab.set(BigInt(GEX_FTAB_LUA_FREEPROTO_PHYS), luaHookInst.exports.freeproto_phys);
	ftab.set(BigInt(GEX_FTAB_LUA_FREEPROTO_EXE), luaHookInst.exports.freeproto_exe);
	if (typeof coreInst.exports.bng_simd_integrate_nodes === "function") {
		ftab.set(BigInt(GEX_FTAB_SIMD_INTEGRATE_NODES), coreInst.exports.bng_simd_integrate_nodes);
	}

	// Populate `ftab[16 .. 16 + thunkCount)` with pure-Wasm F_body trampolines
	const trampMod = buildThunkTrampolineModule(thunkCount);
	validateModuleImports(trampMod, "thunk_trampolines");
	const trampInst = new WebAssembly.Instance(trampMod, {
		env: { bng_invoke_thunk: coreInst.exports.bng_invoke_thunk },
	});
	for (let id = 0; id < thunkCount; id++) {
		ftab.set(BigInt(GEX_FTAB_RESERVED + id), trampInst.exports[`f${id}`]);
	}

	// Instantiate all AOT `dylink.0` units (each fills `ftab[tableBase ..]` via its active element segment!)
	const memBaseGlobal = new WebAssembly.Global({ value: "i64", mutable: false }, 0n);
	for (const u of unitMods) {
		validateModuleImports(u.mod, `unit:${u.key}`);
		const tblBaseGlobal = new WebAssembly.Global({ value: "i64", mutable: false }, BigInt(u.tableBase));
		await WebAssembly.instantiate(u.mod, {
			env: {
				memory,
				__indirect_function_table: ftab,
				__memory_base: memBaseGlobal,
				__table_base: tblBaseGlobal,
			},
			gex: gexImports,
		});
	}

	assertMemoryFixed();

	// 5. Execute thread entry!
	try {
		if (myRole === "main") {
			self.postMessage({ type: "booting-guest", tid: 0, gen: myGen });
			const rc = await invoke(coreInst.exports.bng_boot_main_thread);
			self.postMessage({ type: "exit", tid: 0, gen: myGen, code: rc >>> 0 });
		} else if (myRole === "threadpool") {
			await invoke(coreInst.exports.bng_run_threadpool_worker,myTid);
		} else if (myRole === "thread") {
			const rc = await invoke(coreInst.exports.bng_run_guest_thread,myTid, BigInt(cfg.startFn), BigInt(cfg.param));
			coreInst.exports.bng_mark_thread_exited(myTid, rc >>> 0);
			self.postMessage({ type: "thread-exited", tid: myTid, gen: myGen, code: rc >>> 0 });
		}
	} catch (err) {
		// Clean `ExitThread` / `FreeLibraryAndExitThread` unwind (`C2`: `targetRsp === ~0ULL`)
		if (err instanceof GuestUnwind && BigInt.asUintN(64, err.targetRsp) === 0xffffffffffffffffn) {
			if (myRole === "main") {
				self.postMessage({ type: "exit", tid: 0, gen: myGen, code: 0 });
			} else {
				self.postMessage({ type: "thread-exited", tid: myTid, gen: myGen, code: 0 });
			}
			return;
		}
		if (err instanceof GuestProcessExit) {
			if (err.code === 0 && myRole === "thread") {
				coreInst.exports.bng_mark_thread_exited(myTid, 0);
				self.postMessage({ type: "thread-exited", tid: myTid, gen: myGen, code: 0 });
			}
			return;
		}
		console.error(`[beamng-worker tid=${myTid}] Unhandled runtime trap:`, err);
		Atomics.store(new Int32Array(memory.buffer, BNG_KERNEL_FATAL_FLAG, 1), 0, 1);
		self.postMessage({
			type: "fatal",
			tid: myTid,
			gen: myGen,
			reason: "The native WebAssembly engine encountered an unhandled runtime trap",
			detail: err && err.stack ? String(err.stack) : String(err),
		});
	}
}

self.onmessage = (ev) => {
	const msg = ev.data;
	if (!msg || typeof msg !== "object") return;
	if (msg.type === "init") {
		return initAndRunWorker(msg);
	}
};

}
if (typeof document === "undefined") createTask(globalThis);
