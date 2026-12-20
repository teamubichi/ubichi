/* Bootstrap injected before comms.js inside BeamNG's sandboxed UI iframe */
(() => {
	"use strict";
	const UI_BASE =
		window.__BEAMNG_UI_BASE__ ||
		(window.__BEAMNG_ORIGIN__ || "") + (window.__BEAMNG_UI_PREFIX__ || "/beamng-ui");
	const STATIC_VFS = new Set(Array.isArray(window.__BEAMNG_STATIC_VFS__) ? window.__BEAMNG_STATIC_VFS__ : []);
	const UI_CASE_MAP = new Map();
	if (Array.isArray(window.__BEAMNG_UI_CASE__)) {
		for (const p of window.__BEAMNG_UI_CASE__) {
			if (typeof p === "string" && p) UI_CASE_MAP.set(p.toLowerCase(), p);
		}
	}

	/* 1. Opaque-origin localStorage and sessionStorage shim synced to parent host */
	let hostPort = null;
	const pendingOut = [];
	function sendToHost(msg) {
		if (hostPort) hostPort.postMessage(msg);
		else if (pendingOut.length < 512) pendingOut.push(msg);
	}

	function makeStorage(initial, persist) {
		const map = new Map(Object.entries(initial || {}));
		const store = {
			get length() {
				return map.size;
			},
			key(i) {
				return Array.from(map.keys())[i] ?? null;
			},
			getItem(k) {
				const key = String(k);
				return map.has(key) ? map.get(key) : null;
			},
			setItem(k, v) {
				const key = String(k);
				const val = String(v);
				map.set(key, val);
				if (persist) sendToHost({ t: "storage-set", k: key, v: val });
			},
			removeItem(k) {
				const key = String(k);
				map.delete(key);
				if (persist) sendToHost({ t: "storage-del", k: key });
			},
			clear() {
				map.clear();
				if (persist) sendToHost({ t: "storage-clear" });
			},
		};
		return new Proxy(store, {
			get(target, prop) {
				if (prop in target) {
					const val = target[prop];
					return typeof val === "function" ? val.bind(target) : val;
				}
				return map.has(String(prop)) ? map.get(String(prop)) : undefined;
			},
			set(_target, prop, val) {
				store.setItem(prop, val);
				return true;
			},
		});
	}

	const lsShim = makeStorage({}, true);
	const ssShim = makeStorage({}, false);
	try {
		Object.defineProperty(window, "localStorage", { configurable: true, get: () => lsShim });
	} catch {}
	try {
		Object.defineProperty(window, "sessionStorage", { configurable: true, get: () => ssShim });
	} catch {}
	/* Opaque-origin sandboxed iframe throws SecurityError on document.cookie, which AngularJS $http reads for XSRF */
	try {
		let cookieJar = "";
		Object.defineProperty(document, "cookie", {
			configurable: true,
			get: () => cookieJar,
			set: (v) => {
				cookieJar = String(v ?? "");
			},
		});
	} catch {}

	/* 2. window.beamng native extension bridge installed before comms.js loads */
	function sendMsg(name, arg) {
		if ((name === "__sge" || name === "__sel") && typeof arg === "string" && /^\s*(?:quit|shutdown)\s*\(/i.test(arg)) return;
		if (arg === undefined) sendToHost({ t: "msg", n: name });
		else if (typeof arg === "number" && Number.isInteger(arg)) sendToHost({ t: "msg", n: name, i: arg });
		else sendToHost({ t: "msg", n: name, s: String(arg) });
	}

	window.beamng = {
		shipping: true,
		product: "drive",
		buildtype: "RELEASE",
		version: "0.23.5.2.12939",
		versionshort: "0.23.5.2",
		buildinfo: "buildbot build 12939 on winbuildbot3 - 30/08/2021 - 15:26:17",
		clientId: 0,
		language: "en-US",
		ingame: true,
		sendGameEngine: (str) => sendMsg("__sge", str),
		sendActiveObjectLua: (str) => sendMsg("__sol", str),
		queueAllObjectLua: (str) => sendMsg("__bol", str),
		sendEngineLua: (str) => sendMsg("__sel", str),
		requestSteamInfo: () => sendMsg("__gsi"),
		uiUpdate: () => sendMsg("__ui_u"),
		uiDestroy: () => sendMsg("__ui_d"),
		loadURL: (str) => sendMsg("__loadURL", str),
		subscribeToEvents: (str) => sendMsg("__subsc", str),
		uiFrameCallback: () => sendMsg("__fdone"),
	};

	/* 3. Stellite game-state hook invoked from lua/ge/extensions/util/stelliteBridge.lua */
	let latestGameState = { screen: "menu" };
	function reportUiState() {
		const route = location.hash.replace(/^#/, "").split("?")[0];
		const menuOpen = route.startsWith("/menu/") || route === "/loading" || route === "/photo-mode";
		sendToHost({ t: "state", state: { ...latestGameState, screen: menuOpen ? "menu" : latestGameState.screen } });
	}
	window.__stelliteState = (state) => {
		if (state && typeof state === "object") { latestGameState = state; reportUiState(); }
	};
	window.addEventListener("hashchange", reportUiState);

	/* 4. Static VFS fast-path plus guest CefSchemeHandler fallback */
	const VFS_CACHE_MAX_ENTRIES = 128;
	const VFS_CACHE_MAX_BYTES = 24 * 1024 * 1024;
	const VFS_MAX_ITEM_BYTES = 16 * 1024 * 1024;
	const vfsBlobCache = new Map();
	const vfsInFlight = new Map();
	let vfsCacheBytes = 0;
	const vfsPending = new Map();
	const randSeed = new Uint32Array(1);
	crypto.getRandomValues(randSeed);
	let nextVfsId = ((randSeed[0] & 0x7fff) + 1) * 10000;

	function evictVfsCache() {
		while (vfsBlobCache.size > VFS_CACHE_MAX_ENTRIES || vfsCacheBytes > VFS_CACHE_MAX_BYTES) {
			const oldestKey = vfsBlobCache.keys().next().value;
			if (oldestKey === undefined) break;
			const old = vfsBlobCache.get(oldestKey);
			vfsBlobCache.delete(oldestKey);
			if (old) {
				vfsCacheBytes = Math.max(0, vfsCacheBytes - (old.size || 0));
				try {
					URL.revokeObjectURL(old.url);
				} catch {}
			}
		}
	}

	function getCachedVfs(vfsUrl) {
		const hit = vfsBlobCache.get(vfsUrl);
		if (!hit) return null;
		vfsBlobCache.delete(vfsUrl);
		vfsBlobCache.set(vfsUrl, hit);
		return hit;
	}

	window.addEventListener("pagehide", (event) => {
		releaseForwardedKeys();
		if (event.persisted) return;
		if (hostPort) {
			try {
				hostPort.postMessage({ t: "bye" });
				hostPort.close();
			} catch {}
			hostPort = null;
		}
		for (const entry of vfsBlobCache.values()) {
			try {
				URL.revokeObjectURL(entry.url);
			} catch {}
		}
		vfsBlobCache.clear();
		vfsInFlight.clear();
		vfsCacheBytes = 0;
	});

	function normalizeVfsRel(raw) {
		if (typeof raw !== "string" || !raw) return null;
		let s = raw.trim();
		if (s.startsWith("local://local/")) s = s.slice("local://local/".length);
		else if (s.startsWith("/")) s = s.slice(1);
		const q = s.indexOf("?");
		if (q >= 0) s = s.slice(0, q);
		const h = s.indexOf("#");
		if (h >= 0) s = s.slice(0, h);
		return s;
	}

	function resolveUiRelCase(relWithSuffix) {
		let cut = relWithSuffix.length;
		const q = relWithSuffix.indexOf("?");
		if (q >= 0 && q < cut) cut = q;
		const h = relWithSuffix.indexOf("#");
		if (h >= 0 && h < cut) cut = h;
		const clean = relWithSuffix.slice(0, cut);
		const suffix = relWithSuffix.slice(cut);
		if (UI_CASE_MAP.size === 0) return clean + suffix;
		if (!clean.includes("%")) {
			const low = clean.toLowerCase();
			return (UI_CASE_MAP.get(low) || low) + suffix;
		}
		let decoded = clean;
		try {
			decoded = decodeURIComponent(clean);
		} catch {
			const lowRaw = clean.toLowerCase();
			return (UI_CASE_MAP.get(lowRaw) || lowRaw) + suffix;
		}
		const low = decoded.toLowerCase();
		const target = UI_CASE_MAP.get(low) || low;
		return target.split("/").map(encodeURIComponent).join("/") + suffix;
	}

	function rewriteStaticUrl(raw) {
        const result=staticPath(raw);
        if(typeof result!=="string"||!window.parent.beamngAsset)return result;
        return window.parent.beamngAsset(new URL(result,document.baseURI));
    }
    function staticPath(raw) {
		if (typeof raw !== "string" || !raw) return raw;
		const s = raw.trim();
		if (s.startsWith("local://local/ui/")) return UI_BASE + "/" + resolveUiRelCase(s.slice("local://local/ui/".length));
		if (s.startsWith("/ui/")) return UI_BASE + "/" + resolveUiRelCase(s.slice(4));
		if (s.startsWith("ui/")) return UI_BASE + "/" + resolveUiRelCase(s.slice(3));
		const rel = normalizeVfsRel(s);
		if (rel && STATIC_VFS.has(rel.toLowerCase())) {
			return UI_BASE + "/vfs/" + rel;
		}
		return raw;
	}

	function vfsUrlFor(raw) {
		if (typeof raw !== "string" || !raw) return null;
		const s = raw.trim();
		if (s.startsWith("blob:") || s.startsWith("data:") || s.startsWith("http://") || s.startsWith("https://")) return null;
		const rel = normalizeVfsRel(s);
		if (rel && STATIC_VFS.has(rel.toLowerCase())) return null;
		if (s.startsWith("local://local/")) {
			if (s.startsWith("local://local/ui/")) return null;
			return s;
		}
		if (/^\/?(levels|vehicles|art|gameplay|temp|mods|settings|locales)\//i.test(s)) {
			const clean = s.startsWith("/") ? s.slice(1) : s;
			return "local://local/" + clean;
		}
		return null;
	}

	function requestVfsBlob(vfsUrl) {
		const cached = getCachedVfs(vfsUrl);
		if (cached) return Promise.resolve(cached);
		const existing = vfsInFlight.get(vfsUrl);
		if (existing) return existing;
		const reqId = nextVfsId++;
		const promise = new Promise((resolve) => {
			const finish = (val) => {
				if (vfsInFlight.get(vfsUrl) === promise) vfsInFlight.delete(vfsUrl);
				resolve(val);
			};
			const timer = setTimeout(() => {
				if (vfsPending.delete(reqId)) {
					sendToHost({ t: "vfs-cancel", reqId });
					finish(null);
				}
			}, 12000);
			vfsPending.set(reqId, {
				url: vfsUrl,
				chunks: [],
				bytes: 0,
				mime: "application/octet-stream",
				status: 200,
				timer,
				resolve: finish,
			});
			sendToHost({ t: "vfs", reqId, u: vfsUrl });
		});
		vfsInFlight.set(vfsUrl, promise);
		return promise;
	}

	function handleVfsRes(msg) {
		const entry = vfsPending.get(msg.reqId);
		if (!entry) return;
		if (msg.mime) entry.mime = msg.mime;
		if (typeof msg.status === "number") entry.status = msg.status;
		if (msg.d) {
			let bin = "";
			try {
				bin = atob(msg.d);
			} catch {
				clearTimeout(entry.timer);
				vfsPending.delete(msg.reqId);
				sendToHost({ t: "vfs-cancel", reqId: msg.reqId });
				entry.resolve(null);
				return;
			}
			if (entry.bytes + bin.length > VFS_MAX_ITEM_BYTES) {
				clearTimeout(entry.timer);
				vfsPending.delete(msg.reqId);
				sendToHost({ t: "vfs-cancel", reqId: msg.reqId });
				entry.resolve(null);
				return;
			}
			const arr = new Uint8Array(bin.length);
			for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
			entry.chunks.push(arr);
			entry.bytes += arr.length;
		}
		if (msg.done) {
			clearTimeout(entry.timer);
			vfsPending.delete(msg.reqId);
			if (entry.status >= 400 || entry.chunks.length === 0) {
				entry.resolve(null);
				return;
			}
			const existing = getCachedVfs(entry.url);
			if (existing) {
				entry.resolve(existing);
				return;
			}
			const blob = new Blob(entry.chunks, { type: entry.mime });
			const objUrl = URL.createObjectURL(blob);
			const record = { blob, url: objUrl, mime: entry.mime, size: entry.bytes };
			vfsBlobCache.set(entry.url, record);
			vfsCacheBytes += entry.bytes;
			evictVfsCache();
			entry.resolve(record);
		}
	}

	/* Patch fetch and XMLHttpRequest for /ui/ and VFS URLs */
	const origFetch = window.fetch.bind(window);
	window.fetch = async (input, init) => {
		const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input?.url || "";
		const vfs = vfsUrlFor(raw);
		if (vfs) {
			const res = await requestVfsBlob(vfs);
			if (!res) return new Response(null, { status: 404 });
			return new Response(res.blob, { status: 200, headers: { "content-type": res.mime } });
		}
		const rw = rewriteStaticUrl(raw);
		if (rw !== raw) return origFetch(rw, init);
		return origFetch(input, init);
	};

	const origXhrOpen = XMLHttpRequest.prototype.open;
	XMLHttpRequest.prototype.open = function (method, url, ...rest) {
		this.__beamngVfsGen = (this.__beamngVfsGen || 0) + 1;
		delete this.__beamngVfs;
		const raw = typeof url === "string" ? url : String(url);
		const vfs = vfsUrlFor(raw);
		if (vfs) {
			const cached = getCachedVfs(vfs);
			if (cached) return origXhrOpen.call(this, method, cached.url, ...rest);
			this.__beamngVfs = { method, vfs, rest, gen: this.__beamngVfsGen };
			return origXhrOpen.call(this, method, UI_BASE + "/__vfs_pending__", ...rest);
		}
		return origXhrOpen.call(this, method, rewriteStaticUrl(raw), ...rest);
	};

	const origXhrAbort = XMLHttpRequest.prototype.abort;
	XMLHttpRequest.prototype.abort = function () {
		this.__beamngVfsGen = (this.__beamngVfsGen || 0) + 1;
		delete this.__beamngVfs;
		return origXhrAbort.call(this);
	};

	const origXhrSend = XMLHttpRequest.prototype.send;
	XMLHttpRequest.prototype.send = function (body) {
		if (this.__beamngVfs) {
			const info = this.__beamngVfs;
			delete this.__beamngVfs;
			requestVfsBlob(info.vfs).then((res) => {
				if (this.__beamngVfsGen !== info.gen) return;
				if (!res) {
					origXhrOpen.call(this, info.method, UI_BASE + "/__vfs_missing__", ...info.rest);
					origXhrSend.call(this, body);
					return;
				}
				origXhrOpen.call(this, info.method, res.url, ...info.rest);
				origXhrSend.call(this, body);
			});
			return;
		}
		return origXhrSend.call(this, body);
	};

	/* Patch img.src, setAttribute, and CSS backgroundImage */
	const imgSrcDesc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
	if (imgSrcDesc?.set) {
		Object.defineProperty(HTMLImageElement.prototype, "src", {
			configurable: true,
			get: imgSrcDesc.get,
			set(val) {
				const gen = (this.__beamngImgGen = (this.__beamngImgGen || 0) + 1);
				const raw = String(val ?? "");
				const vfs = vfsUrlFor(raw);
				if (vfs) {
					requestVfsBlob(vfs).then((res) => {
						if (res && this.__beamngImgGen === gen) imgSrcDesc.set.call(this, res.url);
					});
					return;
				}
				imgSrcDesc.set.call(this, rewriteStaticUrl(raw));
			},
		});
	}

	function rewriteCssValue(val, applyLater) {
		const s = String(val ?? "");
		const m = /url\(\s*['"]?([^'")]+)['"]?\s*\)/.exec(s);
		if (!m) return { handled: false, value: s };
		const raw = m[1];
		const vfs = vfsUrlFor(raw);
		if (vfs) {
			requestVfsBlob(vfs).then((res) => {
				if (res) applyLater(s.replace(m[0], `url("${res.url}")`));
			});
			return { handled: true, value: s };
		}
		const rw = rewriteStaticUrl(raw);
		if (rw !== raw) return { handled: false, value: s.replace(raw, rw) };
		return { handled: false, value: s };
	}

	const origSetAttr = Element.prototype.setAttribute;
	const origRemoveAttr = Element.prototype.removeAttribute;

	/* Inline SVG hydrator for sandboxed <object type="image/svg+xml"> HUD apps */
	const SVG_TEXT_CACHE_MAX = 32;
	const SVG_MAX_BYTES = 2 * 1024 * 1024;
	const svgTextCache = new Map();
	const svgTextInFlight = new Map();
	let nextSvgUid = 0;

	const origObjContentDoc = Object.getOwnPropertyDescriptor(HTMLObjectElement.prototype, "contentDocument");
	if (origObjContentDoc?.get) {
		Object.defineProperty(HTMLObjectElement.prototype, "contentDocument", {
			configurable: true,
			get() {
				if (this.__bngSvgDoc) return this.__bngSvgDoc;
				return origObjContentDoc.get.call(this);
			},
		});
	}
	const origObjContentWin = Object.getOwnPropertyDescriptor(HTMLObjectElement.prototype, "contentWindow");
	if (origObjContentWin?.get) {
		Object.defineProperty(HTMLObjectElement.prototype, "contentWindow", {
			configurable: true,
			get() {
				if (this.__bngSvgDoc) return window;
				return origObjContentWin.get.call(this);
			},
		});
	}
	const origGetSvgDoc = HTMLObjectElement.prototype.getSVGDocument;
	HTMLObjectElement.prototype.getSVGDocument = function () {
		if (this.__bngSvgDoc) return this.__bngSvgDoc;
		return typeof origGetSvgDoc === "function" ? origGetSvgDoc.call(this) : null;
	};

	function isSvgUrl(raw) {
		if (typeof raw !== "string" || !raw) return false;
		const clean = raw.trim().split(/[?#]/, 1)[0];
		return /\.svg$/i.test(clean);
	}

	function isSvgObjectCandidate(el) {
		if (!(el instanceof HTMLObjectElement)) return false;
		if (el.__bngSvgManaged) return true;
		const t = (el.getAttribute("type") || "").toLowerCase();
		const d = el.getAttribute("data") || "";
		return t.includes("image/svg+xml") || isSvgUrl(d);
	}

	/* Suppress premature trusted load and error events on managed <object> nodes at Document capture */
	for (const evName of ["load", "error"]) {
		document.addEventListener(
			evName,
			(e) => {
				if (e.isTrusted && e.target instanceof HTMLObjectElement && e.target.__bngSvgManaged) {
					e.stopImmediatePropagation();
				}
			},
			true,
		);
	}

	let uiBaseParsed = null;
	try {
		uiBaseParsed = new URL(UI_BASE.endsWith("/") ? UI_BASE : UI_BASE + "/", location.href);
	} catch {}

	function isAllowedSvgTarget(raw) {
		if (typeof raw !== "string" || !raw) return false;
		if (vfsUrlFor(raw)) return true;
		const rw = staticPath(raw);
		if (typeof rw !== "string" || !uiBaseParsed) return false;
		try {
			const resolved = new URL(rw, document.baseURI || uiBaseParsed.href);
			return resolved.origin === uiBaseParsed.origin && resolved.pathname.startsWith(uiBaseParsed.pathname);
		} catch {
			return false;
		}
	}

	function fetchSvgTextCached(rawUrl) {
		const key = rawUrl.trim();
		const hit = svgTextCache.get(key);
		if (typeof hit === "string") {
			svgTextCache.delete(key);
			svgTextCache.set(key, hit);
			return Promise.resolve(hit);
		}
		const inflight = svgTextInFlight.get(key);
		if (inflight) return inflight;
		const p = (async () => {
			try {
				const resp = await window.fetch(key);
				if (!resp.ok) return null;
				const cl = Number(resp.headers.get("content-length") || 0);
				if (cl > SVG_MAX_BYTES) return null;
				const text = await resp.text();
				if (!text || text.length > SVG_MAX_BYTES) return null;
				svgTextCache.set(key, text);
				while (svgTextCache.size > SVG_TEXT_CACHE_MAX) {
					const oldest = svgTextCache.keys().next().value;
					if (oldest === undefined) break;
					svgTextCache.delete(oldest);
				}
				return text;
			} finally {
				if (svgTextInFlight.get(key) === p) svgTextInFlight.delete(key);
			}
		})();
		svgTextInFlight.set(key, p);
		return p;
	}

	function rewriteCssUrlsAll(cssText, baseDirUrl) {
		return String(cssText || "").replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (full, q, rawTarget) => {
			const trimmed = rawTarget.trim();
			if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("data:") || trimmed.startsWith("blob:")) {
				return full;
			}
			const rw = rewriteStaticUrl(trimmed);
			if (rw !== trimmed) return `url("${rw}")`;
			if (baseDirUrl && !/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !trimmed.startsWith("/")) {
				try {
					return `url("${new URL(trimmed, baseDirUrl).href}")`;
				} catch {}
			}
			return full;
		});
	}

	function scopeSvgCss(cssText, uid, baseDirUrl) {
		const rewritten = rewriteCssUrlsAll(cssText, baseDirUrl);
		const hoisted = [];
		let rest = "";
		let i = 0;
		while (i < rewritten.length) {
			const atIdx = rewritten.indexOf("@", i);
			if (atIdx < 0) {
				rest += rewritten.slice(i);
				break;
			}
			rest += rewritten.slice(i, atIdx);
			const headMatch = /^@(?:-[a-z]+-)?(?:font-face|keyframes)\b/i.exec(rewritten.slice(atIdx));
			if (!headMatch) {
				rest += "@";
				i = atIdx + 1;
				continue;
			}
			const braceStart = rewritten.indexOf("{", atIdx);
			if (braceStart < 0) {
				rest += rewritten.slice(atIdx);
				break;
			}
			let depth = 1;
			let j = braceStart + 1;
			while (j < rewritten.length && depth > 0) {
				const ch = rewritten[j];
				if (ch === "{") depth++;
				else if (ch === "}") depth--;
				j++;
			}
			hoisted.push(rewritten.slice(atIdx, j));
			i = j;
		}
		const trimmedRest = rest.trim();
		const scopedPart = trimmedRest ? `@scope ([data-bngsvg="${uid}"]) {\n${trimmedRest}\n}` : "";
		return hoisted.concat(scopedPart ? [scopedPart] : []).join("\n");
	}

	function collectSvgRefIds(rootEl) {
		const refs = new Set();
		const addUrlRefs = (str) => {
			if (!str || !str.includes("#")) return;
			const re = /url\(\s*['"]?#([^'")\s]+)['"]?\s*\)/gi;
			let m;
			while ((m = re.exec(str)) !== null) {
				if (m[1]) refs.add(m[1]);
			}
		};
		const walk = (node) => {
			if (node.nodeType !== 1) return;
			if (node.tagName.toLowerCase() === "style") {
				addUrlRefs(node.textContent || "");
			}
			const attrs = node.attributes;
			for (let i = 0; i < attrs.length; i++) {
				const a = attrs[i];
				const ln = a.localName || a.name;
				const v = a.value;
				if ((ln === "href" || a.name === "xlink:href") && v.startsWith("#") && v.length > 1) {
					refs.add(v.slice(1));
				} else if (v.includes("url(")) {
					addUrlRefs(v);
				}
			}
			const children = node.children;
			for (let i = 0; i < children.length; i++) walk(children[i]);
		};
		walk(rootEl);
		return refs;
	}

	function rewriteSvgRefIds(rootEl, renameMap) {
		if (renameMap.size === 0) return;
		const replaceUrls = (str) =>
			str.replace(/url\(\s*(['"]?)#([^'")\s]+)\1\s*\)/gi, (full, q, id) => {
				const mapped = renameMap.get(id);
				return mapped ? `url(${q}#${mapped}${q})` : full;
			});
		const walk = (node) => {
			if (node.nodeType !== 1) return;
			if (node.tagName.toLowerCase() === "style" && node.textContent && node.textContent.includes("#")) {
				node.textContent = replaceUrls(node.textContent);
			}
			const attrs = node.attributes;
			for (let i = 0; i < attrs.length; i++) {
				const a = attrs[i];
				const ln = a.localName || a.name;
				const v = a.value;
				if ((ln === "href" || a.name === "xlink:href") && v.startsWith("#") && v.length > 1) {
					const mapped = renameMap.get(v.slice(1));
					if (mapped) a.value = "#" + mapped;
				} else if (v.includes("url(")) {
					const next = replaceUrls(v);
					if (next !== v) a.value = next;
				}
			}
			const children = node.children;
			for (let i = 0; i < children.length; i++) walk(children[i]);
		};
		walk(rootEl);
	}

	function findByIdInSubtree(rootEl, id) {
		const stack = [rootEl];
		while (stack.length > 0) {
			const cur = stack.pop();
			if (cur.id === id) return cur;
			const ch = cur.children;
			for (let i = ch.length - 1; i >= 0; i--) stack.push(ch[i]);
		}
		return null;
	}

	function rewriteSvgImageElement(imgNode, baseDirUrl) {
		const raw = imgNode.getAttribute("href") || imgNode.getAttribute("xlink:href") || "";
		if (!raw || raw.startsWith("#") || raw.startsWith("data:") || raw.startsWith("blob:")) return;
		const gen = (imgNode.__beamngImgGen = (imgNode.__beamngImgGen || 0) + 1);
		const applyHref = (val) => {
			if (imgNode.__beamngImgGen !== gen) return;
			if (imgNode.hasAttribute("href")) origSetAttr.call(imgNode, "href", val);
			if (imgNode.hasAttribute("xlink:href")) imgNode.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", val);
			if (!imgNode.hasAttribute("href") && !imgNode.hasAttribute("xlink:href")) origSetAttr.call(imgNode, "href", val);
		};
		const vfs = vfsUrlFor(raw);
		if (vfs) {
			requestVfsBlob(vfs).then((res) => {
				if (res) applyHref(res.url);
			});
			return;
		}
		const logical = new URL(staticPath(raw), baseDirUrl || document.baseURI);
		if (window.parent.beamngAsset && isSvgUrl(logical.href) && isAllowedSvgTarget(logical.href)) {
			fetchSvgTextCached(logical.href).then(text=>{
				if (!text || imgNode.__beamngImgGen !== gen) return;
				applyHref("data:image/svg+xml;charset=utf-8,"+encodeURIComponent(text));
			});
			return;
		}
		const rw = rewriteStaticUrl(raw);
		if (rw !== raw) {
			applyHref(rw);
			return;
		}
		if (baseDirUrl && !/^[a-z][a-z0-9+.-]*:/i.test(raw) && !raw.startsWith("/")) {
			try {
				applyHref(new URL(raw, baseDirUrl).href);
			} catch {}
		}
	}

	const PX_LEN_RE = /^\s*(\d+(?:\.\d+)?)(?:px)?\s*$/i;

	function syncSvgFromObj(objEl, svgEl) {
		if (!objEl || !svgEl) return;
		svgEl.style.width = objEl.style.width || "100%";
		svgEl.style.height = objEl.style.height || "100%";
		svgEl.style.boxSizing = objEl.style.boxSizing || "border-box";
		svgEl.style.pointerEvents = objEl.style.pointerEvents || "auto";
		if (objEl.style.transition) svgEl.style.transition = objEl.style.transition;
		if (objEl.style.opacity !== "") svgEl.style.opacity = objEl.style.opacity;
		if (objEl.style.visibility !== "") svgEl.style.visibility = objEl.style.visibility;
		const isNgHidden = objEl.classList && objEl.classList.contains("ng-hide");
		svgEl.style.display = isNgHidden ? "none" : "block";
	}

	function resetManagedSvgObject(objEl) {
		objEl.__bngSvgGen = (objEl.__bngSvgGen || 0) + 1;
		if (objEl.__bngSvgDoc && objEl.__bngSvgDoc.parentNode) {
			objEl.__bngSvgDoc.parentNode.removeChild(objEl.__bngSvgDoc);
		}
		if (objEl.style.display === "none") objEl.style.display = "";
		objEl.__bngSvgManaged = false;
		objEl.__bngSvgInFlight = false;
		objEl.__bngSvgPendingInsert = false;
		objEl.__bngSvgSrc = "";
		objEl.__bngSvgDoc = null;
	}

	function upgradeSvgObject(objEl, explicitRawUrl) {
		if (!(objEl instanceof HTMLObjectElement)) return false;
		const rawUrl = String(explicitRawUrl ?? objEl.getAttribute("data") ?? "").trim();
		if (!rawUrl || !isSvgUrl(rawUrl) || !isAllowedSvgTarget(rawUrl)) return false;
		if (objEl.__bngSvgSrc === rawUrl && objEl.__bngSvgManaged && (objEl.__bngSvgInFlight || objEl.__bngSvgDoc)) return true;

		const gen = (objEl.__bngSvgGen = (objEl.__bngSvgGen || 0) + 1);
		if (objEl.__bngSvgDoc && objEl.__bngSvgDoc.parentNode) {
			objEl.__bngSvgDoc.parentNode.removeChild(objEl.__bngSvgDoc);
		}
		objEl.__bngSvgManaged = true;
		objEl.__bngSvgInFlight = true;
		objEl.__bngSvgPendingInsert = false;
		objEl.__bngSvgSrc = rawUrl;
		objEl.__bngSvgDoc = null;

		origRemoveAttr.call(objEl, "data");
		origRemoveAttr.call(objEl, "type");

		const resolvedStatic = staticPath(rawUrl);
		let baseDirUrl = null;
		if (resolvedStatic.startsWith("http://") || resolvedStatic.startsWith("https://")) {
			const slash = resolvedStatic.lastIndexOf("/");
			if (slash > 8) baseDirUrl = resolvedStatic.slice(0, slash + 1);
		}

		fetchSvgTextCached(rawUrl)
			.then((svgText) => {
				if (objEl.__bngSvgGen !== gen) return;
				objEl.__bngSvgInFlight = false;
				if (!svgText) {
					objEl.__bngSvgSrc = "";
					sendToHost({ t: "log", s: `svg fetch failed (${rawUrl})` });
					objEl.dispatchEvent(new Event("error"));
					return;
				}
				const parsed = new DOMParser().parseFromString(svgText, "image/svg+xml");
				const parsedRoot = parsed?.documentElement;
				if (!parsedRoot || parsedRoot.tagName.toLowerCase() !== "svg" || parsed.querySelector("parsererror")) {
					objEl.__bngSvgSrc = "";
					sendToHost({ t: "log", s: `svg parse failed (${rawUrl})` });
					objEl.dispatchEvent(new Event("error"));
					return;
				}

				const uid = "bngsvg" + ++nextSvgUid;
				parsedRoot.setAttribute("data-bngsvg", uid);

				if (!parsedRoot.hasAttribute("viewBox")) {
					const wm = PX_LEN_RE.exec(parsedRoot.getAttribute("width") || "");
					const hm = PX_LEN_RE.exec(parsedRoot.getAttribute("height") || "");
					if (wm && hm) {
						const wNum = parseFloat(wm[1]);
						const hNum = parseFloat(hm[1]);
						if (wNum > 0 && hNum > 0) {
							parsedRoot.setAttribute("viewBox", `0 0 ${wNum} ${hNum}`);
						}
					}
				}

				/* Capture root onload, extract <script> blocks in order, and strip all inline on* attributes */
				const rootOnload = parsedRoot.getAttribute("onload") || "";
				const scriptBodies = [];
				const scripts = Array.from(parsedRoot.querySelectorAll("script"));
				for (const sc of scripts) {
					if (sc.textContent) scriptBodies.push(sc.textContent);
					sc.remove();
				}
				const stripOnAttrs = (el) => {
					const attrs = Array.from(el.attributes);
					for (const a of attrs) {
						if (/^on/i.test(a.name)) el.removeAttribute(a.name);
					}
					const ch = el.children;
					for (let i = 0; i < ch.length; i++) stripOnAttrs(ch[i]);
				};
				stripOnAttrs(parsedRoot);
				if (rootOnload) scriptBodies.push(rootOnload);

				/* Reference-driven ID uniquification for internal paint, clipPath, filter, and href targets */
				const refIds = collectSvgRefIds(parsedRoot);
				const renameMap = new Map();
				if (refIds.size > 0) {
					const walkRename = (el) => {
						if (el.id && refIds.has(el.id)) {
							const origId = el.id;
							const nextId = `${uid}_${origId}`;
							renameMap.set(origId, nextId);
							el.id = nextId;
						}
						const ch = el.children;
						for (let i = 0; i < ch.length; i++) walkRename(ch[i]);
					};
					walkRename(parsedRoot);
					rewriteSvgRefIds(parsedRoot, renameMap);
				}

				/* Scope inline <style> blocks and hoist @font-face / @keyframes rules */
				const styles = Array.from(parsedRoot.querySelectorAll("style"));
				for (const st of styles) {
					st.textContent = scopeSvgCss(st.textContent || "", uid, baseDirUrl);
				}

				const svgEl = document.importNode(parsedRoot, true);
				svgEl.style.width = "100%";
				svgEl.style.height = "100%";
				svgEl.style.display = "block";

				const svgImgs = svgEl.querySelectorAll("image");
				for (let i = 0; i < svgImgs.length; i++) rewriteSvgImageElement(svgImgs[i], baseDirUrl);

				/* Attach Document-compatible facade directly onto svgEl for both angular.element(svg) and direct svg.* callers */
				const nativeGetById = typeof svgEl.getElementById === "function" ? svgEl.getElementById.bind(svgEl) : null;
				svgEl.documentElement = svgEl;
				svgEl.rootElement = svgEl;
				svgEl.defaultView = window;
				svgEl.createElementNS = document.createElementNS.bind(document);
				svgEl.createElement = document.createElement.bind(document);
				svgEl.createTextNode = document.createTextNode.bind(document);
				svgEl.createDocumentFragment = document.createDocumentFragment.bind(document);
				svgEl.getElementById = (id) => {
					const key = String(id);
					let found = (nativeGetById ? nativeGetById(key) : null) || findByIdInSubtree(svgEl, key);
					if (!found && renameMap.has(key)) {
						const mapped = renameMap.get(key);
						found = (nativeGetById ? nativeGetById(mapped) : null) || findByIdInSubtree(svgEl, mapped);
					}
					return found || null;
				};

				/* Chromium Blink uses LayoutEmbeddedObject on <object>, which suppresses layout/paint of child <svg>.
				 * Mount svgEl as an adjacent sibling while keeping hidden objEl alive for AngularJS load/contentDocument bindings. */
				syncSvgFromObj(objEl, svgEl);
				objEl.style.display = "none";
				objEl.__bngSvgDoc = svgEl;
				if (objEl.parentNode) {
					objEl.parentNode.insertBefore(svgEl, objEl.nextSibling);
					objEl.__bngSvgPendingInsert = false;
				} else {
					objEl.__bngSvgPendingInsert = true;
				}

				if (scriptBodies.length > 0) {
					const combined = scriptBodies.join("\n;\n");
					const synthEvt = { type: "load", target: svgEl, currentTarget: svgEl };
					try {
						const fn = new Function("document", "window", "evt", "event", combined);
						fn.call(window, svgEl, window, synthEvt, synthEvt);
					} catch (err) {
						sendToHost({ t: "log", s: `svg script error (${rawUrl}): ${String(err?.message ?? err)}` });
					}
				}

				setTimeout(() => {
					if (objEl.__bngSvgGen !== gen) return;
					objEl.dispatchEvent(new Event("load"));
				}, 0);
			})
			.catch((err) => {
				if (objEl.__bngSvgGen !== gen) return;
				objEl.__bngSvgInFlight = false;
				objEl.__bngSvgSrc = "";
				sendToHost({ t: "log", s: `svg load error (${rawUrl}): ${String(err?.message ?? err)}` });
				objEl.dispatchEvent(new Event("error"));
			});
		return true;
	}

	const objDataDesc = Object.getOwnPropertyDescriptor(HTMLObjectElement.prototype, "data");
	if (objDataDesc?.set) {
		Object.defineProperty(HTMLObjectElement.prototype, "data", {
			configurable: true,
			get() {
				return this.__bngSvgManaged ? this.__bngSvgSrc || "" : objDataDesc.get.call(this);
			},
			set(val) {
				const raw = String(val ?? "");
				if (upgradeSvgObject(this, raw)) return;
				resetManagedSvgObject(this);
				objDataDesc.set.call(this, rewriteStaticUrl(raw));
			},
		});
	}

	const linkHrefDesc = Object.getOwnPropertyDescriptor(HTMLLinkElement.prototype, "href");
	if (linkHrefDesc?.set) {
		Object.defineProperty(HTMLLinkElement.prototype, "href", {
			configurable: true,
			get: linkHrefDesc.get,
			set(val) {
				linkHrefDesc.set.call(this, rewriteStaticUrl(String(val ?? "")));
			},
		});
	}

	const scriptSrcDesc = Object.getOwnPropertyDescriptor(HTMLScriptElement.prototype, "src");
	const scriptLoads = new WeakMap();
	function setMenuScript(el, value) {
		const url = new URL(staticPath(value), document.baseURI);
		if (!window.parent.beamngAsset || !url.href.startsWith(UI_BASE + "/") || !url.pathname.endsWith(".js")) {
			scriptLoads.delete(el);
			scriptSrcDesc.set.call(el, rewriteStaticUrl(value));
			return;
		}
		// Lazy HUD directives live in hashed binary assets. Supply the browser
		// with a JavaScript blob, just like the initial menu scripts.
		scriptLoads.set(el, url);
		window.parent.fetch(url.href).then(async response => {
			if (!response.ok) throw Error("Menu script HTTP " + response.status);
			const script = new Blob([await response.arrayBuffer()], {type:"text/javascript"});
			if (scriptLoads.get(el) !== url) return;
			const src = URL.createObjectURL(script);
			const release = () => URL.revokeObjectURL(src);
			el.addEventListener("load", release, {once:true});
			el.addEventListener("error", release, {once:true});
			scriptSrcDesc.set.call(el, src);
		}).catch(error => {
			console.error("BeamNG menu script", url.pathname, error);
			el.dispatchEvent(new Event("error"));
		});
	}
	if (scriptSrcDesc?.set) {
		Object.defineProperty(HTMLScriptElement.prototype, "src", {
			configurable: true,
			get: scriptSrcDesc.get,
			set(val) {
				setMenuScript(this, String(val ?? ""));
			},
		});
	}

	function inspectSingleElement(el) {
		if (el.nodeType !== 1) return;
		const tag = el.tagName;
		if (tag === "OBJECT") {
			if (el.__bngSvgManaged && el.__bngSvgDoc && el.parentNode) {
				if (el.__bngSvgPendingInsert || el.__bngSvgDoc.parentNode !== el.parentNode || el.__bngSvgDoc.previousSibling !== el) {
					syncSvgFromObj(el, el.__bngSvgDoc);
					el.parentNode.insertBefore(el.__bngSvgDoc, el.nextSibling);
					el.__bngSvgPendingInsert = false;
				}
			}
			if (isSvgObjectCandidate(el)) upgradeSvgObject(el);
		} else if (tag === "LINK") {
			const raw = el.getAttribute("href");
			if (raw) {
				const rw = rewriteStaticUrl(raw);
				if (rw !== raw) origSetAttr.call(el, "href", rw);
			}
		} else if (tag === "IMG") {
			const raw = el.getAttribute("src");
			if (raw) {
				const vfs = vfsUrlFor(raw);
				if (vfs) {
					const gen = (el.__beamngImgGen = (el.__beamngImgGen || 0) + 1);
					requestVfsBlob(vfs).then((res) => {
						if (res && el.__beamngImgGen === gen) origSetAttr.call(el, "src", res.url);
					});
				} else {
					const rw = rewriteStaticUrl(raw);
					if (rw !== raw) origSetAttr.call(el, "src", rw);
				}
			}
		} else if (tag === "image" || tag === "IMAGE") {
			rewriteSvgImageElement(el, null);
		}
	}

	function inspectAddedElement(el) {
		if (el.nodeType !== 1) return;
		inspectSingleElement(el);
		if (el.children && el.children.length > 0) {
			const nodes = el.querySelectorAll("object, link[href], img[src], image");
			for (let i = 0; i < nodes.length; i++) inspectSingleElement(nodes[i]);
		}
	}

	const domObserver = new MutationObserver((records) => {
		for (let r = 0; r < records.length; r++) {
			const rec = records[r];
			if (rec.type === "childList") {
				const removed = rec.removedNodes;
				for (let i = 0; i < removed.length; i++) {
					const rn = removed[i];
					/* Only detach when the <object> itself is removed directly; ancestor moves carry sibling <svg> automatically */
					if (rn.nodeType === 1 && rn.tagName === "OBJECT" && rn.__bngSvgManaged && rn.__bngSvgDoc) {
						if (rn.__bngSvgDoc.parentNode) {
							rn.__bngSvgDoc.parentNode.removeChild(rn.__bngSvgDoc);
						}
						rn.__bngSvgPendingInsert = true;
					}
				}
				const added = rec.addedNodes;
				for (let i = 0; i < added.length; i++) {
					if (added[i].nodeType === 1) inspectAddedElement(added[i]);
				}
			} else if (rec.type === "attributes" && rec.target?.nodeType === 1) {
				if (rec.attributeName === "style" || rec.attributeName === "class") {
					if (rec.target instanceof HTMLObjectElement && rec.target.__bngSvgDoc) {
						syncSvgFromObj(rec.target, rec.target.__bngSvgDoc);
					}
				} else {
					inspectSingleElement(rec.target);
				}
			}
		}
	});
	if (document.documentElement) {
		domObserver.observe(document.documentElement, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ["data", "src", "href", "style", "class"],
		});
	}

	Element.prototype.setAttribute = function (name, val) {
		const lname = String(name).toLowerCase();
		if (lname === "src" && this instanceof HTMLScriptElement && scriptSrcDesc?.set) {
			return setMenuScript(this, String(val ?? ""));
		}
		if (lname === "data" && this instanceof HTMLObjectElement) {
			const raw = String(val ?? "");
			if (upgradeSvgObject(this, raw)) return;
			resetManagedSvgObject(this);
			return origSetAttr.call(this, name, rewriteStaticUrl(raw));
		}
		if (lname === "src" || lname === "href" || lname === "xlink:href") {
			const raw = String(val ?? "");
			const vfs = vfsUrlFor(raw);
			if (this.tagName === "IMG" && lname === "src") {
				const gen = (this.__beamngImgGen = (this.__beamngImgGen || 0) + 1);
				if (vfs) {
					requestVfsBlob(vfs).then((res) => {
						if (res && this.__beamngImgGen === gen) origSetAttr.call(this, name, res.url);
					});
					return;
				}
			}
			if ((this.tagName === "image" || this.tagName === "IMAGE") && vfs) {
				const gen = (this.__beamngImgGen = (this.__beamngImgGen || 0) + 1);
				requestVfsBlob(vfs).then((res) => {
					if (res && this.__beamngImgGen === gen) origSetAttr.call(this, name, res.url);
				});
				return;
			}
			return origSetAttr.call(this, name, rewriteStaticUrl(raw));
		}
		if (lname === "style") {
			const res = rewriteCssValue(val, (next) => origSetAttr.call(this, name, next));
			if (res.handled) return;
			return origSetAttr.call(this, name, res.value);
		}
		return origSetAttr.call(this, name, val);
	};

	const bgDesc = Object.getOwnPropertyDescriptor(CSSStyleDeclaration.prototype, "backgroundImage");
	if (bgDesc?.set) {
		Object.defineProperty(CSSStyleDeclaration.prototype, "backgroundImage", {
			configurable: true,
			get: bgDesc.get,
			set(val) {
				const res = rewriteCssValue(val, (next) => bgDesc.set.call(this, next));
				if (!res.handled) bgDesc.set.call(this, res.value);
			},
		});
	}

	const bgShortDesc = Object.getOwnPropertyDescriptor(CSSStyleDeclaration.prototype, "background");
	if (bgShortDesc?.set) {
		Object.defineProperty(CSSStyleDeclaration.prototype, "background", {
			configurable: true,
			get: bgShortDesc.get,
			set(val) {
				const res = rewriteCssValue(val, (next) => bgShortDesc.set.call(this, next));
				if (!res.handled) bgShortDesc.set.call(this, res.value);
			},
		});
	}

	const origSetProp = CSSStyleDeclaration.prototype.setProperty;
	CSSStyleDeclaration.prototype.setProperty = function (prop, val, priority) {
		if (typeof prop === "string" && (prop === "background-image" || prop === "background")) {
			const res = rewriteCssValue(val, (next) => origSetProp.call(this, prop, next, priority));
			if (res.handled) return;
			return origSetProp.call(this, prop, res.value, priority);
		}
		return origSetProp.call(this, prop, val, priority);
	};

	/* 5. Indirect eval queue (buffers early game calls until AngularJS/HookManager loads) */
	const earlyEvals = [];
	let domReady = false;
	const evalParts = new Map();

	function runEval(code) {
		if (!domReady && (code.includes("HookManager") || code.includes("multihookUpdate") || code.includes("streamUpdate"))) {
			if (earlyEvals.length < 256) earlyEvals.push(code);
			return;
		}
		try {
			(0, eval)(code);
		} catch (err) {
			sendToHost({ t: "log", s: "eval error: " + String(err?.message ?? err) });
		}
	}

	let fdoneScheduled = false;
	function scheduleFdone() {
		if (fdoneScheduled) return;
		fdoneScheduled = true;
		requestAnimationFrame(() => {
			fdoneScheduled = false;
			sendMsg("__fdone");
		});
	}

	function onHostMessage(msg) {
		if (!msg || typeof msg !== "object") return;
		if (msg.t === "eval" && typeof msg.c === "string") {
			runEval(msg.c);
			scheduleFdone();
		} else if (
			msg.t === "eval-part" &&
			Number.isInteger(msg.eid) &&
			Number.isInteger(msg.seq) &&
			msg.seq >= 0 &&
			msg.seq < 256 &&
			typeof msg.c === "string"
		) {
			const now = Date.now();
			for (const [k, v] of evalParts) {
				if (now - v.ts > 15000) evalParts.delete(k);
			}
			let entry = evalParts.get(msg.eid);
			if (!entry) {
				if (evalParts.size >= 32) {
					const oldest = evalParts.keys().next().value;
					if (oldest !== undefined) evalParts.delete(oldest);
				}
				entry = { parts: [], ts: now, lastSeq: -1 };
				evalParts.set(msg.eid, entry);
			}
			entry.parts[msg.seq] = msg.c;
			entry.ts = now;
			if (msg.last) entry.lastSeq = msg.seq;
			if (entry.lastSeq >= 0) {
				let complete = true;
				for (let i = 0; i <= entry.lastSeq; i++) {
					if (typeof entry.parts[i] !== "string") {
						complete = false;
						break;
					}
				}
				if (complete) {
					evalParts.delete(msg.eid);
					runEval(entry.parts.slice(0, entry.lastSeq + 1).join(""));
					scheduleFdone();
				}
			}
		} else if (msg.t === "vfs-res") {
			handleVfsRes(msg);
		} else if (msg.t === "storage-init" && msg.data && typeof msg.data === "object") {
			for (const [k, v] of Object.entries(msg.data)) lsShim.setItem(k, v);
		}
	}

	/* 6. Capture-phase key forwarding (avoids duplicate nav handling in AngularJS) */
	const NAV_CODES = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab", "Escape"]);
	const forwardedKeys = new Map();
	function isTypingElement(el) {
		if (!el) return false;
		const tag = el.tagName;
		return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
	}
	function releaseForwardedKeys() {
		if (forwardedKeys.size === 0) return;
		for (const payload of forwardedKeys.values()) {
			sendToHost({ ...payload, ev: "keyup" });
		}
		forwardedKeys.clear();
	}
	window.addEventListener("blur", releaseForwardedKeys);
	for (const evType of ["keydown", "keyup"]) {
		window.addEventListener(
			evType,
			(e) => {
				const typing = isTypingElement(document.activeElement);
				const trackKey = e.code || (e.keyCode ? `k${e.keyCode}` : e.key);
				if (typing && !(evType === "keyup" && trackKey && forwardedKeys.has(trackKey))) return;
				const payload = {
					t: "key",
					ev: evType,
					code: e.code,
					key: e.key,
					keyCode: e.keyCode,
					shiftKey: e.shiftKey,
					ctrlKey: e.ctrlKey,
					altKey: e.altKey,
					metaKey: e.metaKey,
				};
				if (trackKey) {
					if (evType === "keydown") forwardedKeys.set(trackKey, payload);
					else forwardedKeys.delete(trackKey);
				}
				sendToHost(payload);
				if (!typing && NAV_CODES.has(e.code)) {
					e.preventDefault();
					e.stopImmediatePropagation();
				}
			},
			true,
		);
	}

	/* 7. Document-bound one-time MessageChannel handshake with parent host */
	function makeNonce() {
		if (typeof crypto?.randomUUID === "function") return crypto.randomUUID();
		const bytes = new Uint8Array(16);
		crypto.getRandomValues(bytes);
		return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
	}
	const docNonce = makeNonce();
	const expectedOrigin = window.parent.beamngAsset ? window.parent.origin : typeof window.__BEAMNG_ORIGIN__ === "string" && window.__BEAMNG_ORIGIN__ ? window.__BEAMNG_ORIGIN__ : null;
	window.addEventListener(
		"message",
		(event) => {
			if (hostPort || event.source !== window.parent) return;
			if (expectedOrigin && event.origin !== expectedOrigin) return;
			const data = event.data;
			if (!data || data.source !== "beamng-cef-init" || data.nonce !== docNonce || !event.ports?.[0]) return;
			event.stopImmediatePropagation();
			hostPort = event.ports[0];
			hostPort.onmessage = (ev) => onHostMessage(ev.data);
			if (data.storage && typeof data.storage === "object") {
				for (const [k, v] of Object.entries(data.storage)) lsShim.setItem(k, v);
			}
			while (pendingOut.length) hostPort.postMessage(pendingOut.shift());
		},
		true,
	);

	window.addEventListener("DOMContentLoaded", () => {
		domReady = true;
		if (document.documentElement) inspectAddedElement(document.documentElement);
		const style = document.createElement("style");
		style.textContent = "html, body { background: transparent !important; color-scheme: dark; }";
		document.head.appendChild(style);
		setTimeout(() => {
			while (earlyEvals.length) runEval(earlyEvals.shift());
			sendToHost({ t: "ready" });
			if (new URL(document.baseURI).pathname.includes("/entrypoints/main/")) {
				// Wait for the engine settings system, then apply Low once per launch.
				const applyLow = () => {
					if (!location.hash.startsWith("#/menu/mainmenu")) return;
					window.removeEventListener("hashchange", applyLow);
					window.beamng.sendEngineLua("settings.setState({GraphicOverallQuality=2,GraphicMeshQuality=1,GraphicTextureQuality=1,GraphicLightingQuality=1,GraphicShaderQuality=1,GraphicPostfxQuality=1,GraphicAnisotropic=4,GraphicAntialias=4,GraphicAntialiasType='fxaa',GraphicDynReflectionEnabled=false,GraphicGrassDensity=0,GraphicMaxDecalCount=500},true)");
					// Reduce source texture and mesh detail before the level loader allocates them.
					window.beamng.sendEngineLua("TorqueScript.setVar('$pref::Video::textureReductionLevel',2); TorqueScript.setVar('$pref::TS::detailAdjust',0.5); TorqueScript.setVar('$pref::Terrain::lodScale',2)");
				};
				window.addEventListener("hashchange", applyLow);
				applyLow();
			}
			scheduleFdone();
		}, 150);
	});

	window.parent.postMessage({ source: "beamng-cef-boot", nonce: docNonce }, expectedOrigin && expectedOrigin!=="null" ? expectedOrigin : "*");
})();
