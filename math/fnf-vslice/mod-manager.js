(() => {
"use strict";
const GAME = "Funkin.js";
const META = "_polymod_meta.json";
const ICON = "_polymod_icon.png";
const isIcon = f => f.path.toLowerCase() === ICON;
const IMAGE = /\.(png|jpe?g|gif|webp)$/i;
const JUNK = /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db|desktop\.ini)(\/|$)/i;
const API = "0.8.0";
const FOLDERS = /^(data|images|songs|music|sounds|scripts|shared|videos|fonts|shaders|_append|_merge|preload|tutorial|week\d+|weekend\d+)$/i;
function semver(value, fallback) {
  const m = /(\d+)(?:\.(\d+))?(?:\.(\d+))?/.exec(String(value ?? ""));
  return m ? [m[1], m[2] || 0, m[3] || 0].map(Number).join(".") : fallback;
}
function readMeta(text) {
  text = String(text || "").replace(/^﻿/, "").trim();
  for (const source of [text, text.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "").replace(/,\s*([}\]])/g, "$1")]) {
    try {
      const meta = JSON.parse(source);
      if (meta && typeof meta === "object" && !Array.isArray(meta)) return meta;
    } catch {}
  }
  return {};
}
function fixMeta(meta, title, installed) {
  const out = { ...meta, title: String(meta.title || meta.name || title) };
  for (const field of ["description", "homepage", "license"]) out[field] = String(meta[field] || "");
  const api = semver(meta.api_version, API);
  out.api_version = /^0\.8\./.test(api) ? api : API;
  out.mod_version = semver(meta.mod_version || meta.version, "1.0.0");
  out.contributors = Array.isArray(meta.contributors)
    ? meta.contributors.filter(c => c && typeof c === "object").map(c => ({ ...c, name: String(c.name || "") }))
    : meta.author ? [{ name: String(meta.author) }] : [];
  if (meta.metadata && typeof meta.metadata === "object" && !Array.isArray(meta.metadata)) {
    out.metadata = Object.fromEntries(Object.entries(meta.metadata).map(([k, v]) => [k, String(v)]));
  } else delete out.metadata;
  const required = {}, optional = {};
  for (const field of ["dependencies", "optionalDependencies"]) {
    const list = meta[field];
    if (!list || typeof list !== "object" || Array.isArray(list)) continue;
    for (const id of Object.keys(list)) (field === "dependencies" && (!installed || installed.has(id)) ? required : optional)[id] = "";
  }
  out.dependencies = required;
  out.optionalDependencies = optional;
  return out;
}
function guessRoots(entries) {
  const found = new Set();
  for (const { path } of entries) {
    const parts = path.split("/");
    const at = parts.findIndex((part, i) => i < parts.length - 1 && FOLDERS.test(part));
    if (at >= 0) found.add(at ? parts.slice(0, at).join("/") + "/" : "");
  }
  return [...found].filter(p => ![...found].some(q => q !== p && p.startsWith(q)));
}
const SPRITES = {
  menu: "assets/images/mainmenu/mods",
  panel: "assets/images/modmenu/panel",
  disc: "assets/images/modmenu/disc",
  ribbon: "assets/images/modmenu/ribbon",
  bf: "assets/images/icons/icon-bf"
};
const files = new Map();
const decoded = new Map();
const booted = new Map();
const inputs = {};
let db = null;
let jszip = null;
const api = window.VSliceMods = {
  audio:new Map(),players: [],records: [],
  icons: new Map(),
  imagePaths: new Map(),
  sprites: {},
  notices: [],
  rev: 0,
  busy: false,
  locked: false,
  message: "",
  mount(fs, bytes) {
    const paths=new Map(), exists=fs.exists.bind(fs),read=fs.getFileBytes.bind(fs);
    const lookup=p=>paths.get(p.toLowerCase())||p;
    fs.exists=p=>exists(lookup(p));
    fs.getFileBytes=p=>read(lookup(p));
    const metas = new Map();
    for (const mod of this.records) {
      const list = files.get(mod.id);
      const file = list && list.find(f => f.path === META);
      if (list) metas.set(mod, readMeta(file ? new TextDecoder().decode(file.data) : ""));
    }
    const installed = new Set([...metas].map(([mod, meta]) => String(meta.id || mod.dir)));
    for (const [mod, meta] of metas) {
      const list = files.get(mod.id).filter(f => f.path !== META);
      list.push({ path: META, data: asBuffer(new TextEncoder().encode(JSON.stringify(fixMeta(meta, mod.title, installed)))) });
      files.set(mod.id, list);
    }
    for (const mod of this.records) {
      const list = files.get(mod.id);
      if (!list) continue;
      const prefix = `mods/${mod.dir}/`;
      const own = new Set(list.map(f => f.path));
      const add = (path, file) => {
        paths.set((prefix+path).toLowerCase(),prefix+path);fs.addFileBytes(prefix + path, bytes(file.data));
        if(path.toLowerCase().endsWith(".mp3"))this.audio.set("assets/"+path.toLowerCase(),file);
        const image = decoded.get(file);
        if (image) this.imagePaths.set(prefix + path, image);
      };
      for (const file of list) {
        add(file.path, file);
        const flat = file.path.replace(/^((?:_merge|_append)\/)?preload\//, "$1");
        if (flat !== file.path && !own.has(flat)) add(flat, file);
        if (!/\.ogg$/i.test(file.path)) continue;
        for (const path of new Set([file.path, flat])) {
          const mp3 = path.slice(0, -4) + ".mp3";
          if (!own.has(mp3)) add(mp3, file);
        }
      }
    }
  },
  pick(zip) {
    if (this.locked || !db) {
      this.message = "This browser is blocking storage, so mods can't be saved here";
      return;
    }
    picker(zip).click();
  },
  async toggle(mod) {
    if (this.busy) return;
    mod.enabled = !mod.enabled;
    try {
      await write(tx => tx.objectStore("mods").put(mod));
      this.message = this.changed() ? "Apply and restart to load your changes" : "";
    } catch (e) {
      mod.enabled = !mod.enabled;
      this.message = "Couldn't save that: " + e.message;
    }
  },
  async remove(mod) {
    if (this.busy) return;
    this.busy = true;
    try {
      await write(tx => {
        tx.objectStore("mods").delete(mod.id);
        tx.objectStore("files").delete(mod.id);
      });
      this.records = this.records.filter(m => m !== mod);
      this.message = "Removed " + mod.title;
    } catch (e) {
      this.message = "Couldn't remove that: " + e.message;
    }
    this.busy = false;
    this.rev++;
  },
  restart() {
    location.reload();
  },
  // Address for the menu's ubichi button: whichever ubichi copy is running this game.
  home() {
    try {
      if (window.name === "ubichi-player" && top !== window) return top.location.href.split(/[?#]/)[0];
    } catch (e) {}
    try {
      const url = new URL("../../", document.baseURI);
      if (/^https?:$/.test(url.protocol)) return url.href;
    } catch (e) {}
    return "https://ubichi.xyz/";
  },
  changed() {
    return this.records.filter(m => m.enabled).length !== booted.size ||
      this.records.some(m => m.enabled && booted.get(m.id) !== m.updated);
  },
  failed(mod) {
    const dirs = this.loaded && this.loaded();
    return !!dirs && booted.has(mod.id) && !dirs.includes(mod.dir);
  },
  notify(title, text) {
    text = String(text == null ? "" : text).trim();
    this.notices.push({ title: String(title || "Notice"), text: text.length > 300 ? text.slice(0, 297) + "..." : text });
  }
};
function request(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function write(fill) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["mods", "files"], "readwrite");
    fill(tx);
    tx.oncomplete = resolve;
    tx.onerror = tx.onabort = () => reject(tx.error || Error("storage error"));
  });
}
function openLibrary() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("vslice-mod-library", 2);
    req.onupgradeneeded = e => {
      const base = req.result;
      const tx = req.transaction;
      const mods = base.objectStoreNames.contains("mods") ? tx.objectStore("mods") : base.createObjectStore("mods", { keyPath: "id" });
      const store = base.createObjectStore("files", { keyPath: "id" });
      if (e.oldVersion < 1) return;
      mods.openCursor().onsuccess = ev => {
        const cursor = ev.target.result;
        if (!cursor) return;
        const record = cursor.value;
        if (record.files) {
          store.put({ id: record.id, files: record.files });
          const icon = record.files.find(isIcon);
          record.key = record.key || record.dir;
          record.icon = icon ? icon.data : null;
          record.updated = record.updated || record.added;
          delete record.files;
          cursor.update(record);
        }
        cursor.continue();
      };
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(Error("the mod library is open in another tab"));
  });
}
async function pool(items, limit, work) {
  const out = new Array(items.length);
  let next = 0;
  const run = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await work(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return out;
}
async function decode(data) {
  const url = URL.createObjectURL(new Blob([data]));
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}
function decodeIcon(mod) {
  if (!mod.icon) return api.icons.delete(mod.id);
  decode(mod.icon).then(image => api.icons.set(mod.id, image), () => api.icons.delete(mod.id));
}
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = resolve;
    script.onerror = () => reject(Error("couldn't load " + src.split("?")[0]));
    document.head.append(script);
  });
}
// Match Credits' three drawings, timing and expanded selection silhouette.
function makeUbichiSprite() {
  const sheet = document.createElement("canvas");
  sheet.width = 504;
  sheet.height = 3 * (124 + 172);
  const ctx = sheet.getContext("2d");
  const dotI = "M1 13 C-2 -2 23 -4 25 9 C29 28 2 29 1 13 Z M4 31 Q12 29 23 31 Q29 45 25 66 Q17 69 3 68 Q0 56 4 31 Z";
  const letters = [
    [0, 3, -3, "M2 9 Q15 0 40 2 C37 25 34 63 46 61 Q56 60 51 6 Q72 2 87 10 C86 56 86 94 44 94 C1 95 -3 53 2 9 Z"],
    [91, 20, -9, "M0 6 C40 -8 82 9 52 35 C86 56 53 78 4 70 Q0 43 0 6 Z M25 19 L26 29 Q44 22 25 19 Z M26 44 L27 55 Q48 49 26 44 Z"],
    [169, 23, 3, dotI],
    [201, 16, -3, "M66 10 L57 39 Q28 33 35 43 Q39 53 61 44 L71 69 C36 89 -1 73 1 38 Q5 -15 66 10 Z"],
    [287, 14, 6, "M1 6 Q14 1 30 3 L29 27 L41 24 L42 0 Q58 -1 70 3 L66 70 L38 73 L40 48 L28 50 L27 72 L3 70 Z"],
    [363, 20, -5, dotI]
  ].map(([x,y,angle,d]) => ({ x,y,angle,d }));
  let xml = '<TextureAtlas imagePath="ubichi.png">';
  for (let row = 0; row < 6; row++) {
    const selected = row >= 3, pose = row % 3;
    // Redraw the contours between frames, keeping counters and baselines stable.
    const drawings = letters.map(({d}, i) => {
      let point = 0;
      return new Path2D(d.replace(/-?\d+/g, value => {
        const phase = ++point * 4.28 + i * 7.6 + pose * Math.PI * 2 / 3;
        return Number(value) + Math.sin(phase) * (selected ? .42 : .32);
      }));
    });
    const width = selected ? 504 : 422, height = selected ? 172 : 124;
    const y = selected ? 372 + pose * height : pose * height;
    ctx.save();
    ctx.translate(width / 2, y + height / 2);
    ctx.scale(selected ? 1.145 : .97, selected ? 1.14 : .94);
    ctx.translate(-197, -50);
    ctx.lineJoin = "round";
    for (const outline of [true, false]) {
      // Keep glyphs anchored and let the ink edge move with each pose.
      ctx.fillStyle = ctx.strokeStyle = outline === selected ? "black" : "white";
      letters.forEach(({x, y, angle}, i) => {
        const path = drawings[i];
        const edge = [0, 1, -1][(pose + i) % 3];
        ctx.save();
        ctx.lineWidth = outline ? (selected ? 42 : 33) + edge * 1.8 : 2;
        ctx.translate(x, y + (selected ? [0, 3, 6, 5, 3, 7][i] : 0));
        ctx.rotate(angle * Math.PI / 180);
        if (selected && (i === 2 || i === 5)) ctx.scale(.88, .84);
        if (selected && i === 0) ctx.scale(1, 1.045);
        if (selected && i === 3) ctx.scale(.96, .93);
        ctx.stroke(path);
        ctx.fill(path, "evenodd");
        ctx.restore();
      });
    }
    ctx.restore();
    const repeats = selected ? 1 : 3;
    for (let i = 1; i <= repeats; i++) {
      const name = (selected ? "selected" : "idle") + "000" + (pose * repeats + i);
      xml += '<SubTexture name="ubichi ' + name + '" x="0" y="' + y +
        '" width="' + width + '" height="' + height + '" />';
    }
  }
  const image = new Image();
  image.src = sheet.toDataURL();
  return image.decode().then(() => {
    api.sprites.ubichi = { image, xml: xml + "</TextureAtlas>" };
  });
}
function loadSprites() {
  return Promise.all(Object.entries(SPRITES).map(async ([name, path]) => {
    try {
      const image = new Image();
      image.src = path + ".png";
      const xml = name === "menu" ? fetch(path + ".xml").then(r => r.ok ? r.text() : null) : null;
      await image.decode();
      api.sprites[name] = { image, xml: await xml };
    } catch (e) {
      console.warn("Missing menu sprite", name);
    }
  }));
}
// Psych anchors the sprite at its top. V-Slice uses the bottom of the
// untrimmed frame, which can include a large transparent strip below the feet.
function alignPsychFeet(list) {
  const byPath=new Map(list.map(file=>[file.path,file]));
  const decoder=new TextDecoder();
  for (const file of list) {
    if (!/^data\/characters\/[^/]+\.json$/.test(file.path)) continue;
    const character=JSON.parse(decoder.decode(file.data));
    const atlas=byPath.get("images/"+character.assetPath+".xml");
    const idle=character.animations?.find(a=>a.name==="idle");
    if (!atlas || !idle?.prefix) continue;
    const xml=decoder.decode(atlas.data);
    const frames=Array.from(xml.matchAll(/<SubTexture\b[^>]*>/gi),m=>
      Object.fromEntries(Array.from(m[0].matchAll(/(\w+)\s*=\s*["']([^"']*)["']/g),a=>[a[1],a[2]])));
    const padding=frames.filter(f=>f.name?.startsWith(idle.prefix) && f.frameHeight && f.height)
      .map(f=>Number(f.frameHeight)-Number(f.height)+Number(f.frameY||0));
    if (!padding.length) continue;
    const gap=Math.min(...padding);
    if (!(gap>0)) continue;
    // Keep the same baseline for every pose, including jumps and crouches.
    atlas.data=new TextEncoder().encode(xml.replace(/frameHeight="(\d+)"/g,
      (attr,h)=>Number(h)>gap ? 'frameHeight="'+(Number(h)-gap)+'"' : attr)).buffer;
  }
}
async function prepare() {
  try {
    db = await openLibrary();
    api.records = (await request(db.transaction("mods").objectStore("mods").getAll())).sort((a, b) => a.added - b.added);
  } catch (e) {
    api.locked = true;
    api.message = "This browser is blocking storage, so mods can't be saved here";
    return;
  }
  api.records.forEach(decodeIcon);
  const enabled = api.records.filter(m => m.enabled);
  enabled.forEach(m => booted.set(m.id, m.updated));
  if (!enabled.length) return;
  const store = db.transaction("files").objectStore("files");
  const lists = await Promise.all(enabled.map(m => request(store.get(m.id))));
  for(const rec of lists)for(const file of rec?.files||[])if(file.data instanceof Blob)file.data=await file.data.arrayBuffer();
  const runtime = lists.flatMap((record,i)=>enabled[i].engine==="Psych" ? record?.files || [] : [])
    .filter(file=>/^psych-runtime\/[^/]+\.json$/.test(file.path));
  if (runtime.length) {
    try {
      if (!window.fengari) await loadScript("../smash-hit/vendor/fengari-web.js");
      for (const file of runtime) window.ubichiPsych.register(file.path.slice(14,-5),JSON.parse(new TextDecoder().decode(file.data)));
    } catch (error) { console.warn("Psych callbacks unavailable",error); }
  }
  const images = [];
  enabled.forEach((mod, i) => {
    const list = (lists[i] && lists[i].files) || [];
    if (mod.engine==="Psych") alignPsychFeet(list);
    files.set(mod.id, list);
    for(const f of list){
      const match=/^(?:preload\/)?data\/players\/([^/]+)\.json$/i.exec(f.path);
      if(!match)continue;
      try{
        const data=JSON.parse(new TextDecoder().decode(f.data));
        if(data.unlocked===true&&data.charSelect&&data.ownedChars?.length)api.players.unshift(match[1]);
      }catch{}
    }
    const icon = !mod.icon && list.find(isIcon);
    if (icon) {
      mod.icon = icon.data;
      decodeIcon(mod);
    }
    for (const file of list) if (IMAGE.test(file.path)) images.push(file);
  });
  let broken = 0;
  await pool(images, Math.min(16, (navigator.hardwareConcurrency || 4) * 2), async file => {
    try {
      decoded.set(file, await decode(file.data));
    } catch (e) {
      broken++;
    }
  });
  for (const list of files.values()) {
    const byPath=new Map(list.map(f=>[f.path,f]));
    for (const file of list) {
      if(!file.path.startsWith("psych-skins/") || !file.path.endsWith(".xml")) continue;
      const asset=file.path.slice(0,-4);
      const image=decoded.get(byPath.get(asset+".png"));
      if(image) api.sprites[asset]={image,xml:new TextDecoder().decode(file.data)};
    }
  }
  if (broken) api.notify("Mods", `${broken} image${broken === 1 ? "" : "s"} in your mods couldn't be read and will show up blank.`);
}
function safePath(path) {
  const p = String(path).replace(/\\/g, "/");
  if (!p || p.startsWith("/") || p.includes(":") || p.includes("\0") || p.split("/").some(s => s === "." || s === "..")) throw Error("the archive has an unsafe file name");
  return p;
}
function cleanDir(name) {
  const dir = String(name).replace(/[^a-zA-Z0-9_.-]/g, "_");
  return /^\.*$/.test(dir) ? "mod" : dir;
}
function makeId() {
  return crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
}
function asBuffer(bytes) {
  return bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength ? bytes.buffer : bytes.slice().buffer;
}
// Convert section-based Psych charts into ordinary V-Slice mod files.
// Run stage construction in a fresh Lua state. No JS, file or package bindings.
async function psychStage(source, pixel) {
  if (!window.fengari) await loadScript("../smash-hit/vendor/fengari-web.js");
  const {lua, lauxlib, lualib, to_luastring: str} = window.fengari;
  const L = lauxlib.luaL_newstate();
  const sprites = new Map(), layers = new Map();
  function create(name, asset, x=0, y=0) {
    sprites.set(name, {name, assetPath:asset, position:[x,y], scroll:[1,1], scale:[1,1],
      isPixel:pixel, animType:"sparrow", danceEvery:0, animations:[]});
  }
  function play(name, animation) {
    const sprite = sprites.get(name);
    if (sprite) sprite.startingAnimation = animation;
  }
  function scroll(name,x,y=x) {
    const sprite = sprites.get(name);
    if (sprite) sprite.scroll = [x,y];
  }
  const functions = {
    makeLuaSprite:create, makeAnimatedLuaSprite:create, setScrollFactor:scroll, setLuaSpriteScrollFactor:scroll,
    objectPlayAnimation:play, playAnim:play, luaSpritePlayAnimation:play,
    scaleObject(name,x,y=x) {
      const sprite = sprites.get(name);
      if (sprite) sprite.scale = [x,y];
    },
    addAnimationByPrefix(name,anim,prefix,frameRate=24,looped=true) {
      sprites.get(name)?.animations.push({name:anim,prefix,frameRate,looped});
    },
    addLuaSprite(name,front=false) {
      const sprite = sprites.get(name);
      if (sprite) {
        sprite.zIndex = (front ? 400 : 0) + layers.size;
        layers.set(name,sprite);
      }
    },
    removeLuaSprite(name) { layers.delete(name); },
    setObjectOrder(name,z) { if (sprites.has(name)) sprites.get(name).zIndex=z; },
    setProperty(path,value) {
      const [name,prop,axis] = String(path).split(".");
      const sprite = sprites.get(name);
      if (!sprite) return;
      if (prop==="x" || prop==="y") sprite.position[prop==="x"?0:1]=value;
      if (prop==="scale" || prop==="scrollFactor") sprite[prop==="scale"?"scale":"scroll"][axis==="x"?0:1]=value;
      if (prop==="antialiasing") sprite.isPixel=!value;
      if (prop==="alpha" || prop==="visible") sprite[prop]=value;
    },
    close(){}, debugPrint(){}
  };
  try {
    for (const lib of ["math","table"]) {
      lauxlib.luaL_requiref(L,str(lib),lualib["luaopen_"+lib],1);
      lua.lua_pop(L,1);
    }
    for (const [name,fn] of Object.entries(functions)) {
      lua.lua_pushjsfunction(L, state=>{
        const args=[];
        for (let i=1;i<=lua.lua_gettop(state);i++) {
          const type=lua.lua_type(state,i);
          args.push(type===lua.LUA_TNUMBER ? lua.lua_tonumber(state,i) :
            type===lua.LUA_TBOOLEAN ? lua.lua_toboolean(state,i) :
            type===lua.LUA_TSTRING ? lua.lua_tojsstring(state,i) : undefined);
        }
        fn(...args);
        return 0;
      });
      lua.lua_setglobal(L,str(name));
    }
    lua.lua_sethook(L, state=>lauxlib.luaL_error(state,str("Stage instruction limit")),lua.LUA_MASKCOUNT,100000);
    const bytes=str(source);
    function run() {
      if (lua.lua_pcall(L,0,0,0)!==lua.LUA_OK) throw Error(lua.lua_tojsstring(L,-1));
    }
    if (lauxlib.luaL_loadbufferx(L,bytes,bytes.length,str("stage"),str("t"))!==lua.LUA_OK)
      throw Error(lua.lua_tojsstring(L,-1));
    run();
    for (const callback of ["onCreate","onCreatePost"]) {
      lua.lua_getglobal(L,str(callback));
      if (lua.lua_isfunction(L,-1)) run();
      else lua.lua_pop(L,1);
    }
  } catch (error) {
    console.warn("Incomplete Psych stage",error);
  } finally { lua.lua_close(L); }
  return [...layers.values()].filter(p=>p.visible!==false && p.alpha!==0);
}

function psychEvents(rows, timing) {
  const events = timing.events;
  for (const row of rows) {
    if (!Array.isArray(row) || !Number.isFinite(row[0]) || !Array.isArray(row[1])) continue;
    const t = row[0];
    for (const command of row[1]) {
      if (!Array.isArray(command)) continue;
      const [name, first, second] = command;
      switch (String(name).trim().toLowerCase()) {
        case "play animation": {
          const who = String(second).trim().toLowerCase();
          const target = ["bf","boyfriend","1"].includes(who) ? "boyfriend" :
            ["gf","girlfriend","2"].includes(who) ? "girlfriend" : "dad";
          if (first) events.push({t,e:"PlayAnimation",v:{target,anim:String(first),force:true}});
          break;
        }
        case "change scroll speed": {
          const tempo = timing.timeChanges.filter(change=>change.t<=t).at(-1);
          if (Number(first)>0 && tempo) events.push({t,e:"ScrollSpeed",v:{
            scroll:Number(first),absolute:false,strumline:"both",ease:"linear",
            duration:Math.max(0,Number(second)||0)*tempo.bpm/15
          }});
          break;
        }
        case "camera follow pos":
          if (String(first??"").trim() || String(second??"").trim()) {
            events.push({t,e:"FocusCamera",v:{char:-1,x:Number(first)||0,y:Number(second)||0,duration:0,ease:"INSTANT"}});
          }
          break;
      }
    }
  }
  events.sort((a,b)=>a.t-b.t);
}

function psychChart(song) {
  const notes = [], events = [], timeChanges = [], sections = [], types = Object.create(null);
  let beat = 0, time = 0, bpm = Number(song.bpm), focus;
  for (const section of song.notes) {
    const tempo = section.changeBPM && Number(section.bpm) > 0 ? Number(section.bpm) : bpm;
    if (!(tempo > 0)) throw Error("Invalid tempo in " + song.song);
    if (!beat || tempo !== bpm) timeChanges.push({ t:time, b:beat, bpm:tempo, bt:[4,4,4,4] });
    bpm = tempo;
    sections.push([beat*4, !!section.mustHitSection, bpm]);
    const side = section.gfSection ? 2 : section.mustHitSection ? 0 : 1;
    if (side !== focus) events.push({t:time, e:"FocusCamera", v:side});
    focus = side;
    for (const [t, lane, length, kind] of section.sectionNotes || []) {
      if (!Number.isFinite(t) || !Number.isInteger(lane) || lane < 0 || lane >= 8) continue;
      const note = {t, d:section.mustHitSection ? lane : lane ^ 4, l:Math.max(0, Number(length)||0)};
      if (String(kind).toLowerCase() === "no animation") note.k = "noanim";
      types[t+":"+(note.d%4)+":"+(note.d>>2)]=[notes.length,typeof kind==="string"?kind:""];
      notes.push(note);
    }
    const beats = Number(section.sectionBeats) || Number(section.lengthInSteps)/4 || 4;
    beat += beats;
    time += beats * 60000 / bpm;
  }
  return {notes:notes.sort((a,b)=>a.t-b.t), events, timeChanges, sections, types};
}

// Match Psych's case-insensitive paths without changing V-Slice metadata or files.
function psychPath(path) {
  return path.normalize("NFC").toLowerCase().replace(/\s+/g,"-");
}
function psychId(value) {
  return Array.from(psychPath(value), c => /[a-z0-9-]/.test(c) ? c : "_"+c.codePointAt(0).toString(16)+"_").join("");
}
async function psychEntries(entries, fallback) {
  const roots = new Map(), result = [], index = new Map();
  for (const entry of entries) {
    const path = psychPath(entry.path);
    index.set(path,entry);
    const match = /^(.*\/)?data\/([^/]+)\/([^/]+)\.json$/.exec(path);
    if (!match) continue;
    const [,prefix="",folder,name] = match;
    if (name !== folder && !name.startsWith(folder + "-")) continue;
    if (!roots.has(prefix)) roots.set(prefix, new Map());
    const songs = roots.get(prefix);
    if (!songs.has(folder)) songs.set(folder, []);
    songs.get(folder).push({entry, difficulty:name.slice(folder.length+1)||"normal"});
  }
  for (const [prefix,songs] of roots) {
    if (index.has(prefix+META)) continue;
    const files = new Map();
    // Only inherit from the same installation. Never search sibling mods.
    const install = /^(.*\/)?mods\/(?:[^/]+\/)?$/.exec(prefix);
    const base = install ? install[1] || "" : prefix.replace(/assets\/(?:preload\/|shared\/)?$/, "");
    const layers = [base+"assets/shared/",base+"assets/preload/",base+"assets/"];
    if (install && base+"mods/" !== prefix) layers.push(base+"mods/");
    layers.push(prefix);
    for (const layer of layers) {
      for (const [path,entry] of index) {
        if (!path.startsWith(layer)) continue;
        const local = path.slice(layer.length);
        if (layer !== prefix && !/^(songs|images|characters|sounds|stages)\//.test(local)) continue;
        files.set(local,entry);
      }
    }
    if (![...songs.keys()].some(id=>files.has("songs/"+id+"/inst.ogg") || files.has("songs/"+id+"/inst.mp3"))) continue;
    const json = async e=>JSON.parse(new TextDecoder().decode(await e.read()).replace(/^\uFEFF/,"").trim().replace(/\0+$/,""));
    const pack = files.has("pack.json") ? await json(files.get("pack.json")).catch(()=>({})) : {};
    const original = songs.values().next().value[0].entry.path.split("/").slice(0,-3).join("/") + "/";
    const title = pack.name || original.replace(/(?:mods|assets)\/$/i,"").split("/").filter(Boolean).pop() || fallback || "Psych";
    const identity = pack.id || title;
    const source = prefix.match(/(?:^|\/)(assets(?:\/shared|\/preload)?|mods\/[^/]+)\/$/);
    const key = "psych-" + psychId(String(identity)) + (source ? "-"+psychId(source[1]) : "");
    const output = [], ids = [], characters = new Map();
    const add = (path,entry)=>output.push({path:key+"/"+path, read:entry.read});
    const emit = (path,value)=>add(path,{read:()=>new TextEncoder().encode(JSON.stringify(value))});
    for(const [path,entry] of files) {
      const match=/^(sounds|music)\/([^/]+\.(?:ogg|mp3))$/.exec(path);
      if (match && psychPath(entry.path).startsWith(prefix)) add(match[1]+"/"+key+"/"+match[2],entry);
    }
    // Import note atlases once per pack, including nested skin directories.
    const skins = Object.create(null);
    for (const [path,entry] of files) {
      if (!path.startsWith("images/") || !path.endsWith(".xml")) continue;
      const image=files.get(path.slice(0,-4)+".png");
      if(!image) continue;
      const xml=new TextDecoder().decode(await entry.read());
      if(!/name=["'](?:arrowLEFT|note splash purple |purple0)/i.test(xml)) continue;
      const name=path.slice(7,-4);
      const asset="psych-skins/"+key+"/"+name;
      skins[name]=asset;
      add(asset+".png",image);
      add(asset+".xml",entry);
    }
    const stages = new Map(), images = new Set();
    async function stageFor(name) {
      if (!name) return "mainStage";
      const ref = psychPath(String(name));
      if (stages.has(ref)) return stages.get(ref);
      const script = files.get("stages/"+ref+".lua");
      if (!script) return "mainStage";
      const config = files.get("stages/"+ref+".json");
      const data = config ? await json(config).catch(()=>({})) : {};
      const layers = await psychStage(new TextDecoder().decode(await script.read()),!!data.isPixelStage);
      const props = [];
      for (const layer of layers) {
        if (!layer.assetPath) continue;
        const asset = "images/"+psychPath(layer.assetPath);
        const png = files.get(asset+".png"), xml = files.get(asset+".xml");
        if (!png || (layer.animations.length && !xml)) continue;
        layer.assetPath = "stages/"+key+"/"+psychId(asset);
        if (!images.has(asset)) {
          images.add(asset);
          add("images/"+layer.assetPath+".png",png);
          if (xml) add("images/"+layer.assetPath+".xml",xml);
        }
        delete layer.visible;
        props.push(layer);
      }
      if (!props.length) return "mainStage";
      const id = key+"-"+psychId(ref);
      // Translate deltas from Psych's stage origin to V-Slice's foot anchors.
      function anchor(role,origin,position,cameraOffsets,zIndex) {
        const point = data[role] || origin;
        return {position:position.map((v,i)=>v+(point[i]-origin[i])),zIndex,
          cameraOffsets:data["camera_"+role]||cameraOffsets};
      }
      emit("data/stages/"+id+".json",{version:"1.0.0",name:String(name),props,
        cameraZoom:Number(data.defaultZoom)||1,characters:{
          bf:anchor("boyfriend",[770,100],[989.5,885],[-100,-100],300),
          dad:anchor("opponent",[100,100],[335,885],[150,-100],200),
          gf:anchor("girlfriend",[400,130],[751.5,787],[0,0],100)
        }});
      stages.set(ref,id);
      return id;
    }
    const character = async (name,base)=>{
      if (!name) return base;
      const ref = psychPath(String(name));
      if (characters.has(ref)) return characters.get(ref);
      const entry = files.get("characters/"+ref+".json");
      if (!entry) return base;
      const c = await json(entry);
      const asset = "images/"+psychPath(String(c.image));
      if (!files.has(asset+".png") || !files.has(asset+".xml") || !c.animations?.length) return base;
      const id = key+"-"+psychId(ref);
      for (const ext of [".png",".xml"]) add("images/characters/"+id+ext,files.get(asset+ext));
      emit("data/characters/"+id+".json",{
        version:"1.0.0",name,assetPath:"characters/"+id,renderType:"sparrow",
        healthIcon:{id:base},scale:c.scale||1,flipX:!!c.flip_x,singTime:c.sing_duration||4,
        // V-Slice anchors characters at their feet. Psych positions use the original stage origin.
        offsets:[0,0],cameraOffsets:[0,0],
        animations:c.animations.map(a=>({name:a.anim,prefix:a.name,frameRate:a.fps||24,
          looped:!!a.loop,offsets:a.offsets||[0,0],frameIndices:a.indices?.length?a.indices:undefined}))
      });
      characters.set(ref,id);
      return id;
    };
    // Preserve the pack's track order before listing loose songs.
    const order = new Set(), weeks = [];
    for (const [path, entry] of files) {
      if (!/^weeks\/[^/]+\.json$/.test(path)) continue;
      const week = await json(entry).catch(()=>null);
      const tracks = [];
      for (const row of week?.songs || []) {
        const folder = psychPath(String(Array.isArray(row) ? row[0] : row));
        if (songs.has(folder)) { order.add(folder); tracks.push(key+"-"+psychId(folder)); }
      }
      if (tracks.length) weeks.push({name:week.weekName || week.storyName || title, tracks});
    }
    for (const folder of new Set([...order,...songs.keys()])) {
      const charts = songs.get(folder);
      const audio = stem=>["ogg","mp3"].map(ext=>files.get("songs/"+folder+"/"+stem+"."+ext)).find(Boolean);
      const inst = audio("inst");
      if (!inst) continue;
      const id = key+"-"+psychId(folder), notes=Object.create(null), scrollSpeed=Object.create(null), ratings=Object.create(null);
      const runtimeCharts = Object.create(null);
      let song, timing;
      for (const {entry,difficulty} of charts) {
        const parsed = await json(entry);
        const data = Array.isArray(parsed?.notes) ? parsed : parsed?.song;
        if (!Array.isArray(data?.notes)) continue;
        const converted = psychChart(data);
        if (!song || difficulty==="normal") { song=data; timing=converted; }
        runtimeCharts[difficulty]={
          sections:converted.sections, types:converted.types,
          texture:data.arrowSkin || data.skin || "",
          noteSplashTexture:data.splashSkin || data.noteSplashSkin || "",
          events:Array.isArray(data.events)?data.events:[]
        };
        notes[difficulty]=converted.notes;
        scrollSpeed[difficulty]=Number(data.speed)||1;
        ratings[difficulty]=1;
      }
      if (!song) continue;
      const sidecar = files.get("data/"+folder+"/events.json");
      const external = sidecar ? await json(sidecar).catch(()=>null) : null;
      psychEvents([...(song.events || []), ...(external?.song?.events || external?.events || [])],timing);
      // Preserve per-difficulty timelines for gameplay callbacks.
      const scripts = Object.create(null);
      const eventNames = new Set();
      const noteKinds = new Set();
      for (const chart of Object.values(runtimeCharts)) {
        const rows = [...chart.events,...(external?.song?.events || external?.events || [])];
        chart.events = rows.filter(row=>Array.isArray(row) && Number.isFinite(row[0]) && Array.isArray(row[1]))
          .map(([t,commands])=>[t,commands.filter(cmd=>Array.isArray(cmd)&&typeof cmd[0]==="string")])
          .sort((a,b)=>a[0]-b[0]);
        for(const [,commands] of chart.events) for(const [name] of commands) eventNames.add(psychPath(name));
        for(const [,kind] of Object.values(chart.types)) if(kind) noteKinds.add(psychPath(kind));
      }
      for (const [path, entry] of files) {
        if (!path.endsWith(".lua")) continue;
        const [dir,file] = path.split("/");
        if (/^scripts\/[^/]+\.lua$/.test(path) || path.startsWith("data/"+folder+"/") ||
            (dir==="custom_events" && eventNames.has(file.slice(0,-4))) ||
            (dir==="custom_notetypes" && noteKinds.has(file.slice(0,-4))))
          scripts[path] = new TextDecoder().decode(await entry.read());
      }
      if (Object.keys(scripts).length || Object.values(runtimeCharts).some(c=>c.texture || c.noteSplashTexture)) emit("psych-runtime/"+id+".json",{name:song.song||folder,scripts,audioPrefix:key,skins,charts:runtimeCharts});
      const player = await character(song.player1,"bf");
      const opponent = await character(song.player2,"dad");
      const girlfriend = await character(song.gfVersion||song.player3,"gf");
      const track = (file,stem)=>add("songs/"+id+"/"+stem+file.path.slice(-4).toLowerCase(),file);
      track(inst,"Inst");
      const vocals = audio("voices-player") || audio("voices-"+psychPath(song.player1||"bf")) || audio("voices") || audio("vocals");
      const rival = audio("voices-opponent") || audio("voices-"+psychPath(song.player2||"dad"));
      if (vocals && song.needsVoices !== false) track(vocals,"Voices-"+player);
      if (rival && song.needsVoices !== false) track(rival,"Voices-"+opponent);
      const path="data/songs/"+id+"/"+id;
      emit(path+"-metadata.json",{version:"2.2.4",generatedBy:"Ubichi",songName:song.song||folder,artist:title,
        charter:song.charter||title,offsets:{},timeChanges:timing.timeChanges,
        playData:{songVariations:[],difficulties:Object.keys(notes),ratings,stage:await stageFor(song.stage),
          noteStyle:"funkin",characters:{player,opponent,girlfriend,playerVocals:vocals && song.needsVoices !== false?[player]:[],opponentVocals:rival && song.needsVoices !== false?[opponent]:[]}}});
      emit(path+"-chart.json",{version:"2.0.0",generatedBy:"Ubichi",notes,scrollSpeed,events:timing.events});
      ids.push(id);
    }
    if (!ids.length) continue;
    const assigned = new Set(weeks.flatMap(week=>week.tracks));
    const loose = ids.filter(id=>!assigned.has(id));
    if (loose.length) weeks.push({name:title,tracks:loose});
    weeks.forEach(({name,tracks},index)=>{
      const songs = tracks.filter(id=>ids.includes(id));
      if (songs.length) emit("data/levels/"+key+"-"+index+".json",{
        version:"1.0.0",name,titleAsset:"storymenu/titles/week1",props:[],background:"#F9CF51",songs
      });
    });
    emit(META,{id:key,title, engine:"Psych",api_version:"0.8.0",mod_version:"1.0.0",description:pack.description||title,contributors:[],license:pack.license||"Unspecified"});
    if(files.has("pack.png")) add(ICON,files.get("pack.png"));
    result.push(...output);
  }
  return result;
}

async function importEntries(entries, fallback) {
  entries = entries.filter(e => !JUNK.test(e.path));
  const converted = await psychEntries(entries, fallback);
  entries = entries.concat(converted);
  const roots = entries.filter(e => e.path.split("/").pop() === META).map(entry => ({ entry, prefix: entry.path.slice(0, -META.length) }));
  for (const entry of entries.filter(e => /(^|\/)meta\.json$/i.test(e.path))) {
    const prefix = entry.path.slice(0, -9);
    if (roots.some(root => prefix.startsWith(root.prefix))) continue;
    try {
      const meta = readMeta(new TextDecoder().decode(await entry.read()));
      if (meta.api_version || meta.mod_version) roots.push({ entry, prefix });
    } catch {}
  }
  if (!roots.length && entries.some(e => /(^|\/)PsychEngine\.exe$/i.test(e.path) || /\.lua$/i.test(e.path)))
    throw Error("Psych mods need a data folder with charts and matching songs with Inst audio.");
  if (!roots.length) for (const prefix of guessRoots(entries)) roots.push({ entry: null, prefix });
  if (!roots.length) throw Error("No V-Slice mod found. A mod needs _polymod_meta.json or data, images or songs folders.");
  const found = [], failed = [];
  let skipped = 0;
  for (const root of roots) {
    try {
      let meta = {};
      if (root.entry) {
        try { meta = readMeta(new TextDecoder().decode(await root.entry.read())); } catch {}
      }
      const folder = root.prefix.split("/").filter(Boolean).pop();
      const key = cleanDir(meta.id || folder || fallback || meta.title || "mod");
      const title = String(meta.title || meta.name || folder || fallback || key);
      const nested = roots.filter(r => r !== root && r.prefix.length > root.prefix.length && r.prefix.startsWith(root.prefix)).map(r => r.prefix);
      const own = entries.filter(e => e.path.startsWith(root.prefix) && e.path !== root.prefix + META && e.path.length > root.prefix.length && !nested.some(p => e.path.startsWith(p)));
      let done = 0;
      const list = (await pool(own, 8, async entry => {
        try {
          return { path: entry.path.slice(root.prefix.length), data: asBuffer(await entry.read()) };
        } catch (e) {
          skipped++;
          return null;
        } finally {
          if (++done % 20 === 0) api.message = `Importing ${title}  ${Math.round(done / own.length * 100)}%`;
        }
      })).filter(Boolean);
      if (!list.length) throw Error("no files could be read");
      const fixed = fixMeta(meta, title);
      list.push({ path: META, data: asBuffer(new TextEncoder().encode(JSON.stringify(fixed, null, 2))) });
      found.push({ meta: fixed, api: meta.api_version, key, title, list });
    } catch (e) {
      failed.push(`${root.prefix || fallback || "a mod"} (${e.message})`);
    }
  }
  if (!found.length) throw Error(failed[0] || "nothing could be imported");
  if (failed.length) api.notify("Mods", "Skipped " + failed.join(", "));
  if (skipped) api.notify("Mods", `${skipped} file${skipped === 1 ? "" : "s"} couldn't be read and ${skipped === 1 ? "was" : "were"} left out.`);
  const taken = new Set(api.records.map(m => m.dir));
  const now = Date.now();
  let added = 0;
  let updated = 0;
  const out = found.map(({ meta, api: apiVersion, key, title, list }, i) => {
    const old = api.records.find(m => m.key === key);
    let dir = old ? old.dir : key;
    for (let n = 2; !old && taken.has(dir); n++) dir = `${key}-${n}`;
    taken.add(dir);
    old ? updated++ : added++;
    const icon = list.find(isIcon);
    const record = {
      id: old ? old.id : makeId(),
      key,
      dir,
      title,
      version: String(meta.mod_version || "1.0.0"),
      engine: meta.engine === "Psych" ? "Psych" : "V-Slice",
      api: String(apiVersion || meta.api_version),
      enabled: old ? old.enabled : true,
      added: old ? old.added : now + i,
      updated: now + i,
      icon: icon ? icon.data : null,
      count: list.length
    };
    return { record, list, old };
  });
  await write(tx => {
    for (const { record, list } of out) {
      tx.objectStore("mods").put(record);
      tx.objectStore("files").put({ id: record.id, files: list.map(f=>({path:f.path,data:new Blob([f.data])})) });
    }
  });
  for (const { record, old } of out) {
    if (old) Object.assign(old, record);
    else api.records.push(record);
    decodeIcon(record);
  }
  if (converted.length) api.notify("Psych import", "Charts and audio imported. Stage setup is supported. Gameplay scripts and special effects may differ.");
  return { added, updated };
}
async function zipEntries(file) {
  const archive = await window.JSZip.loadAsync(file);
  const entries = [];
  archive.forEach((path, entry) => {
    if (entry.dir || JUNK.test(path)) return;
    safePath(entry.unsafeOriginalName || path);
    entries.push({ path: safePath(path), read: () => entry.async("uint8array") });
  });
  return entries;
}
async function importFiles(list, zip) {
  if (api.busy || !db) return "";
  api.busy = true;
  api.message = "Importing...";
  let added = 0;
  let updated = 0;
  const count = result => {
    added += result.added;
    updated += result.updated;
  };
  try {
    if (zip) {
      jszip = jszip || loadScript("vendor/jszip.min.js");
      await jszip;
      for (const file of list) count(await importEntries(await zipEntries(file), file.name.replace(/\.zip$/i, "")));
    } else {
      count(await importEntries(list.map(f => ({ path: safePath(f.webkitRelativePath || f.name), read: async () => new Uint8Array(await f.arrayBuffer()) })), ""));
    }
    const parts = [];
    if (added) parts.push(`Added ${added} mod${added === 1 ? "" : "s"}`);
    if (updated) parts.push(`${added ? "updated" : "Updated"} ${updated}`);
    api.message = parts.join(", ") + ". Apply and restart to load them.";
  } catch (e) {
    api.message = (added || updated ? "Some mods were added, then it failed: " : "Couldn't import: ") + e.message;
  }
  api.busy = false;
  api.rev++;
  return api.message;
}
function picker(zip) {
  const key = zip ? "zip" : "folder";
  if (inputs[key]) return inputs[key];
  const input = document.createElement("input");
  input.type = "file";
  input.hidden = true;
  input.multiple = true;
  if (zip) input.accept = ".zip,application/zip";
  else input.webkitdirectory = true;
  input.onchange = () => {
    const list = [...input.files];
    input.value = "";
    if (list.length) importFiles(list, zip);
  };
  document.body.append(input);
  return inputs[key] = input;
}
addEventListener("dragover", e => {
  if (e.dataTransfer && [...e.dataTransfer.types].includes("Files")) e.preventDefault();
});
addEventListener("drop", e => {
  const list = [...((e.dataTransfer && e.dataTransfer.files) || [])].filter(f => /\.zip$/i.test(f.name));
  if (!list.length) return;
  e.preventDefault();
  importFiles(list, true).then(text => text && api.notify("Mods", text));
});
api.ready = Promise.all([prepare().catch(e => api.notify("Mods", e.message)), loadSprites()]);
makeUbichiSprite().catch(console.error).then(() => loadScript(GAME)).then(() => {
  lime.embed("Funkin", "openfl-content", 1280, 720, { parameters: {} });
  const root = document.getElementById("openfl-content");
  const observer = new MutationObserver(checkCanvas);
  function checkCanvas() {
    if (!root.querySelector("canvas")) return;
    observer.disconnect();
    window.ubichiGameReady?.();
  }
  observer.observe(root, { childList: true, subtree: true });
  checkCanvas();
}).catch(error => {
  console.error(error);
  window.ubichiGameError?.(error.message);
});
})();
