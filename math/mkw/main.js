(function () {
  'use strict';
  const DEFAULT_GLUE_SCRIPT = 'WiiCompiled.js';
  const PRODUCTS_FILE = 'products.json';
  const LAST_PRODUCT_KEY = 'wiicompiled.product';
  let glueScript = DEFAULT_GLUE_SCRIPT;
  let wasmFile = wasmNameFor(glueScript);
  let wasmUrl = wasmFile;
  let wasmHashed = false;
  let wasmSizes = { raw: 0, gz: 0, br: 0 };
  function wasmNameFor(glue) { return glue.replace(/\.js$/i, '') + '.wasm'; }
  const MODULE_FACTORY = null;
  const LOG_LINES = 200;
  const MAX_FIRST_ERRORS = 100;
  const MAX_ERROR_TEXT = 1500;
  const logLines = [];
  const t0 = Date.now();
  function formatArg(a) {
    if (typeof a === 'string') return a;
    if (a instanceof Error) return a.stack || (a.name + ': ' + a.message);
    if (a === undefined) return 'undefined';
    try {
      const s = JSON.stringify(a);
      return s === undefined ? String(a) : s;
    } catch (_) {
      return String(a);
    }
  }
  const firstErrors = new Map();
  let droppedErrorKinds = 0;
  const ERROR_LIKE = /\b(error|errors|exception|fatal|abort(ed)?|trap|unreachable|panic|assert(ion)?|uncaught|failed|failure|cannot|can't|could not|unable|out of memory|oom|corrupt|invalid)\b/i;
  function errorKey(text) {
    return String(text).split('\n', 1)[0].replace(/0x[0-9a-f]+/gi, '#').replace(/\d+(\.\d+)?/g, '#').trim().slice(0, 300);
  }
  function noteError(stamp, level, text) {
    const key = errorKey(text);
    const hit = firstErrors.get(key);
    if (hit) { hit.count++; return; }
    if (firstErrors.size >= MAX_FIRST_ERRORS) { droppedErrorKinds++; return; }
    const trimmed = text.length > MAX_ERROR_TEXT ? text.slice(0, MAX_ERROR_TEXT) + ' …(truncated)' : text;
    firstErrors.set(key, { stamp, level: level.trim(), text: trimmed, count: 1 });
  }
  function pushLog(level, args) {
    const secs = ((Date.now() - t0) / 1000).toFixed(2).padStart(8, ' ');
    const text = Array.prototype.map.call(args, formatArg).join(' ');
    for (const line of text.split('\n')) logLines.push('[' + secs + '] ' + level + ' ' + line);
    if (logLines.length > LOG_LINES) logLines.splice(0, logLines.length - LOG_LINES);
    if (level.trim() === 'ERROR' || ERROR_LIKE.test(text.split('\n', 1)[0])) noteError(secs, level, text);
  }
  for (const level of ['log', 'info', 'warn', 'error', 'debug']) {
    const original = console[level] ? console[level].bind(console) : function () {};
    console[level] = function () {
      pushLog(level.toUpperCase().padEnd(5, ' '), arguments);
      original.apply(null, arguments);
    };
  }
  const PHONE_RENDER_CAP = 540;
  function setupRenderSize() {
    const params = new URLSearchParams(location.search);
    const phone = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches &&
      !window.matchMedia('(any-pointer: fine)').matches);
    const resParam = params.get('res');
    const cap = resParam !== null && /^\d+$/.test(resParam) ? Number(resParam) : (phone ? PHONE_RENDER_CAP : 0);
    const aspect = params.get('aspect') || '16:9';
    if (aspect === '16:9') document.getElementById('stage').classList.add('fixed-aspect');
    if (!(cap > 0)) return;
    const own = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio') ||
      Object.getOwnPropertyDescriptor(Window.prototype, 'devicePixelRatio');
    if (!own || !own.get) return;
    const realRatio = () => own.get.call(window) || 1;
    try {
      Object.defineProperty(window, 'devicePixelRatio', {
        configurable: true,
        get() {
          const cssHeight = canvas.getBoundingClientRect().height;
          if (!(cssHeight > 0)) return realRatio();
          return Math.max(0.25, Math.min(realRatio(), cap / cssHeight));
        },
      });
    } catch (e) {
      console.warn('render size cap unavailable:', e);
    }
  }
  const $ = (id) => document.getElementById(id);
  const canvas = $('canvas');
  setupRenderSize();
  const el = {
    stage: $('stage'),
    loader: $('loader'),
    checks: $('checks'),
    compatError: $('compat-error'),
    progressArea: $('progress-area'),
    progress: $('progress'),
    status: $('status'),
    productArea: $('product-area'),
    productList: $('product-list'),
    changeProduct: $('btn-change-product'),
    toolbar: $('toolbar'),
    help: $('help'),
    helpOpen: $('btn-help'),
    helpClose: $('btn-help-close'),
    gamepadStatus: $('gamepad-status'),
    error: $('error'),
    errorSummary: $('error-summary'),
    errorDetails: $('error-details'),
    copy: $('btn-copy'),
    copyResult: $('copy-result'),
    reload: $('btn-reload'),
    dismiss: $('btn-dismiss'),
  };
  let phase = 'checking';
  function setPhase(p) {
    phase = p;
    document.documentElement.dataset.phase = p;
  }
  setPhase('checking');
  function setStatus(text) {
    el.status.textContent = text;
    const percent = el.progress.getAttribute('aria-valuenow');
    window.ubichiGameProgress?.(percent && phase === 'downloading' ? `${text} ${percent}%` : text);
  }
  function setProgress(fraction) {
    if (fraction == null || !isFinite(fraction)) {
      el.progress.classList.add('indeterminate');
      el.progress.removeAttribute('aria-valuenow');
    } else {
      const pct = Math.max(0, Math.min(1, fraction)) * 100;
      el.progress.classList.remove('indeterminate');
      el.progress.setAttribute('aria-valuenow', String(Math.round(pct)));
    }
  }
  function showLoader(on) {
    el.loader.hidden = !on;
  }
  const errorRecords = [];
  const shownErrorKeys = new Set();
  let gpuInfoText = 'not queried';
  function buildReport() {
    const out = [];
    out.push('WebCompiled error report');
    out.push('time:       ' + new Date().toISOString());
    out.push('page:       ' + location.href);
    out.push('phase:      ' + phase);
    out.push('userAgent:  ' + navigator.userAgent);
    out.push('secure ctx: ' + window.isSecureContext);
    out.push('gpu:        ' + gpuInfoText);
    out.push('jspi:       ' + (typeof WebAssembly !== 'undefined' && typeof WebAssembly.Suspending === 'function'));
    out.push('screen:     ' + innerWidth + 'x' + innerHeight + ' @' + (window.devicePixelRatio || 1) + 'x');
    out.push('');
    out.push('--- errors ---');
    for (const rec of errorRecords) {
      out.push('[' + rec.kind + '] ' + rec.message);
      if (rec.stack) out.push(rec.stack);
      out.push('');
    }
    let total = droppedErrorKinds;
    for (const e of firstErrors.values()) total += e.count;
    out.push('--- first occurrence of each distinct error-like console line (' + firstErrors.size +
      ' kinds, ' + total + ' lines' + (droppedErrorKinds ? ', ' + droppedErrorKinds + ' more kinds not kept' : '') + ') ---');
    for (const e of firstErrors.values()) {
      const lines = e.text.split('\n');
      out.push('[' + e.stamp + '] ' + e.level.padEnd(5, ' ') + ' ' + lines[0] + (e.count > 1 ? '   (x' + e.count + ')' : ''));
      for (let i = 1; i < lines.length; i++) out.push('    ' + lines[i]);
    }
    out.push('');
    out.push('--- last ' + logLines.length + ' console lines ---');
    for (const line of logLines) out.push(line);
    return out.join('\n');
  }
  function showError(kind, message, stack) {
    message = String(message == null ? 'Unknown error' : message);
    console.error('[' + kind + '] ' + message + (stack ? '\n' + stack : ''));
    errorRecords.push({ kind, message, stack: stack ? String(stack) : '' });
    if (phase !== 'error') setPhase('error');
    window.ubichiGameError?.(message);
    const key = kind + '|' + message;
    el.errorSummary.textContent = errorRecords[0].message;
    el.errorDetails.value = buildReport();
    if (el.error.hidden && !shownErrorKeys.has(key)) {
      el.error.hidden = false;
      el.copy.focus();
    }
    shownErrorKeys.add(key);
  }
  function isBenign(message) {
    return /ResizeObserver loop/.test(message) || message === 'unwind';
  }
  window.addEventListener('error', function (ev) {
    const message = ev.message || (ev.error && ev.error.message) || 'Script error';
    if (isBenign(message)) return;
    const where = ev.filename ? '\n    at ' + ev.filename + ':' + ev.lineno + ':' + ev.colno : '';
    showError('window.onerror', message, ((ev.error && ev.error.stack) || '') + (ev.error && ev.error.stack ? '' : where));
  });
  window.addEventListener('unhandledrejection', function (ev) {
    const r = ev.reason;
    if (r === 'unwind' || (r && r.name === 'ExitStatus' && r.status === 0)) return;
    const message = r instanceof Error ? r.name + ': ' + r.message : formatArg(r);
    if (isBenign(message)) return;
    showError('unhandledrejection', message, r && r.stack);
  });
  el.copy.addEventListener('click', async function () {
    const text = el.errorDetails.value;
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch (_) {
      try {
        el.errorDetails.focus();
        el.errorDetails.select();
        ok = document.execCommand('copy');
      } catch (_) {                    }
    }
    el.copyResult.textContent = ok ? 'Copied to the clipboard.' : 'Copy failed; select the text above and copy it manually.';
  });
  el.reload.addEventListener('click', () => location.reload());
  el.dismiss.addEventListener('click', function () {
    el.error.hidden = true;
    if (phase === 'error' && wasRunning) setPhase('running');
    canvas.focus();
  });
  let helpReturnFocus = null;
  function setHelp(open) {
    if (open === !el.help.hidden) return;
    el.help.hidden = !open;
    if (open) {
      helpReturnFocus = document.activeElement;
      renderControls();
      el.helpClose.focus();
    } else {
      const usable = helpReturnFocus && document.contains(helpReturnFocus) && helpReturnFocus !== document.body &&
        !el.toolbar.contains(helpReturnFocus);
      const target = usable ? helpReturnFocus : canvas;
      if (target && target.focus) target.focus();
    }
  }
  el.helpOpen.addEventListener('click', () => setHelp(true));
  el.helpClose.addEventListener('click', () => setHelp(false));
  el.help.addEventListener('click', (ev) => { if (ev.target === el.help) setHelp(false); });
  window.addEventListener('keydown', function (ev) {
    if (!el.error.hidden) return;
    const tag = ev.target && ev.target.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA';
    const plain = !ev.ctrlKey && !ev.metaKey && !ev.altKey;
    const toggleKey = plain && (ev.key === '?' || ev.key === 'h' || ev.key === 'H');
    if (!typing && toggleKey && !ev.repeat) {
      setHelp(el.help.hidden);
      ev.preventDefault();
      ev.stopImmediatePropagation();
      return;
    }
    if (!el.help.hidden) {
      if (ev.key === 'Escape') {
        setHelp(false);
        ev.preventDefault();
      }
      if (ev.key !== 'Tab') ev.stopImmediatePropagation();
    }
  }, true);
  window.addEventListener('keyup', function (ev) {
    if (!el.help.hidden) ev.stopImmediatePropagation();
  }, true);
  const KEYBOARD_LAYOUT =                          [
    {"control":"Stick right","code":"ArrowRight","key":"→","sdlName":"Right","action":"Steer / menus"},
    {"control":"Stick left","code":"ArrowLeft","key":"←","sdlName":"Left","action":"Steer / menus"},
    {"control":"Stick up","code":"ArrowUp","key":"↑","sdlName":"Up","action":"Menus"},
    {"control":"Stick down","code":"ArrowDown","key":"↓","sdlName":"Down","action":"Menus"},
    {"control":"A","code":"KeyX","key":"X","sdlName":"X","action":"Accelerate / confirm"},
    {"control":"B","code":"KeyZ","key":"Z","sdlName":"Z","action":"Brake, reverse / back"},
    {"control":"R","code":"ShiftLeft","key":"Shift","sdlName":"Left Shift","action":"Drift / hop"},
    {"control":"R analog","code":"ShiftLeft","key":"Shift","sdlName":"Left Shift","action":"Drift / hop"},
    {"control":"L","code":"Space","key":"Space","sdlName":"Space","action":"Use item"},
    {"control":"L analog","code":"Space","key":"Space","sdlName":"Space","action":"Use item"},
    {"control":"Start","code":"Enter","key":"Enter","sdlName":"Return","action":"Pause"},
    {"control":"X","code":"KeyC","key":"C","sdlName":"C","action":""},
    {"control":"Y","code":"KeyV","key":"V","sdlName":"V","action":""},
    {"control":"Z","code":"KeyQ","key":"Q","sdlName":"Q","action":""},
    {"control":"C-stick up","code":"KeyI","key":"I","sdlName":"I","action":""},
    {"control":"C-stick left","code":"KeyJ","key":"J","sdlName":"J","action":""},
    {"control":"C-stick down","code":"KeyK","key":"K","sdlName":"K","action":""},
    {"control":"C-stick right","code":"KeyL","key":"L","sdlName":"L","action":""},
    {"control":"D-pad up","code":"KeyW","key":"W","sdlName":"W","action":"Tricks / wheelie"},
    {"control":"D-pad left","code":"KeyA","key":"A","sdlName":"A","action":"Tricks / wheelie"},
    {"control":"D-pad down","code":"KeyS","key":"S","sdlName":"S","action":"Tricks / wheelie"},
    {"control":"D-pad right","code":"KeyD","key":"D","sdlName":"D","action":"Tricks / wheelie"}
  ]                       ;
  const PAD_LAYOUTS =                      [
    {"control":"A","xbox":"A","playstation":"Cross","switch":"B"},
    {"control":"B","xbox":"B","playstation":"Circle","switch":"A"},
    {"control":"X","xbox":"X","playstation":"Square","switch":"Y"},
    {"control":"Y","xbox":"Y","playstation":"Triangle","switch":"X"},
    {"control":"Start","xbox":"Menu","playstation":"Options","switch":"+"},
    {"control":"Z","xbox":"RB","playstation":"R1","switch":"R"},
    {"control":"L","xbox":"LT","playstation":"L2","switch":"ZL"},
    {"control":"R","xbox":"RT","playstation":"R2","switch":"ZR"},
    {"control":"D-pad Up","xbox":"D-pad up","playstation":"D-pad up","switch":"D-pad up"},
    {"control":"D-pad Down","xbox":"D-pad down","playstation":"D-pad down","switch":"D-pad down"},
    {"control":"D-pad Left","xbox":"D-pad left","playstation":"D-pad left","switch":"D-pad left"},
    {"control":"D-pad Right","xbox":"D-pad right","playstation":"D-pad right","switch":"D-pad right"}
  ]                   ;
  const FAMILY_NAMES = { xbox: 'Xbox', playstation: 'PlayStation', switch: 'Switch', gamecube: 'GameCube' };
  const DEBUG_KEY = 'wiicompiled.inputDebug';
  const input = {
    keyboardRows: $('keyboard-rows'),
    keyboardSource: $('keyboard-source'),
    padList: $('pad-list'),
    padLayoutRows: $('pad-layout-rows'),
    debugToggle: $('input-debug-toggle'),
    debug: $('input-debug'),
    debugClose: $('btn-debug-close'),
    debugRaw: $('debug-raw'),
    debugGame: $('debug-game'),
    settings: $('btn-settings'),
  };
  let inputDesc = null;
  function gameInput() {
    const m = window.Module;
    return m && m.mkwInput ? m.mkwInput : null;
  }
  function currentDesc() {
    const api = gameInput();
    return inputDesc || (api && api.description()) || null;
  }
  function browserPads() {
    try {
      return (navigator.getGamepads ? Array.from(navigator.getGamepads()) : []).filter(Boolean);
    } catch (_) {
      return [];
    }
  }
  function kbd(text) {
    const k = document.createElement('kbd');
    k.textContent = text;
    return k;
  }
  function cell(row, content) {
    const td = document.createElement('td');
    if (Array.isArray(content)) {
      content.forEach((node, i) => { if (i) td.append(' '); td.append(node); });
    } else {
      td.textContent = content;
    }
    row.append(td);
  }
  function keyboardGroups(liveKeys) {
    const groups = new Map();
    for (const entry of KEYBOARD_LAYOUT) {
      const c = entry.control;
      const label = c.startsWith('Stick ') ? 'Control stick' : c.startsWith('C-stick ') ? 'C-stick'
        : c.startsWith('D-pad ') ? 'D-pad' : c.replace(/ analog$/, '');
      if (!groups.has(label)) groups.set(label, { label: label, keys: [], action: entry.action, changed: false });
      const g = groups.get(label);
      let key = entry.key;
      if (liveKeys) {
        const live = liveKeys.get(c);
        if (live !== undefined && live !== entry.sdlName) {
          key = live || 'unbound';
          g.changed = true;
        }
      }
      if (!g.keys.includes(key)) g.keys.push(key);
    }
    return Array.from(groups.values());
  }
  function renderKeyboard() {
    const desc = currentDesc();
    const port1 = desc && desc.ports && desc.ports[0];
    const liveKeys = port1 && port1.keyboard ? new Map(port1.keys.map((k) => [k.control, k.key])) : null;
    input.keyboardRows.textContent = '';
    for (const g of keyboardGroups(liveKeys)) {
      const tr = document.createElement('tr');
      if (g.changed) tr.className = 'changed';
      cell(tr, g.keys.map(kbd));
      cell(tr, g.label);
      cell(tr, g.action || '—');
      input.keyboardRows.append(tr);
    }
    if (!port1) {
      input.keyboardSource.textContent = 'Default layout. Rebind it with F10 once the game runs; changes are saved in this browser.';
    } else if (!port1.keyboard) {
      input.keyboardSource.textContent = 'The keyboard is turned off for player 1 (F10 › Controller › Keyboard and mouse).';
    } else {
      input.keyboardSource.textContent = 'Current bindings, read from the game' +
        (liveKeys && keyboardGroups(liveKeys).some((g) => g.changed) ? ' (changed rows were rebound with F10).' : '.');
    }
  }
  function renderPadLayouts() {
    input.padLayoutRows.textContent = '';
    const rows = PAD_LAYOUTS.filter((r) => !r.control.startsWith('D-pad'));
    rows.push({ control: 'D-pad', xbox: 'D-pad', playstation: 'D-pad', switch: 'D-pad' });
    rows.unshift({ control: 'Control stick', xbox: 'Left stick', playstation: 'Left stick', switch: 'Left stick' },
      { control: 'C-stick', xbox: 'Right stick', playstation: 'Right stick', switch: 'Right stick' });
    for (const r of rows) {
      const tr = document.createElement('tr');
      cell(tr, r.control);
      cell(tr, r.xbox);
      cell(tr, r.playstation);
      cell(tr, r.switch);
      input.padLayoutRows.append(tr);
    }
  }
  function padSummary(pad) {
    const parts = (pad.buttons || [])
      .filter((b) => b.input && !/^D-pad/.test(b.control))
      .map((b) => b.control + '=' + b.input);
    return parts.join(', ');
  }
  function renderPads() {
    const raw = browserPads();
    const desc = currentDesc();
    input.padList.textContent = '';
    const add = (text, cls, id) => {
      const li = document.createElement('li');
      li.textContent = text;
      if (cls) li.className = cls;
      if (id) li.id = id;
      input.padList.append(li);
    };
    const assigned = desc && desc.ports ? desc.ports.filter((p) => p.pad) : [];
    if (assigned.length) {
      for (const p of assigned) {
        const family = FAMILY_NAMES[p.pad.family] || p.pad.family;
        add('Player ' + p.port + ': ' + (p.pad.name || 'Gamepad') + ' — ' + family + ' layout (' + padSummary(p.pad) + ')' +
          (p.port === 1 && p.keyboard ? ', together with the keyboard' : ''), 'pad', null);
      }
    } else if (raw.length) {
      raw.forEach((pad, i) => add(pad.id + ' — will be player ' + Math.min(i + 1, 4), 'pad', null));
    }
    for (const pad of raw) {
      if (pad.mapping !== 'standard') {
        add(pad.id + ': this browser has no standard mapping for it, so buttons may be mixed up. Remap them with F10.', 'hint', null);
      }
    }
    const count = raw.length;
    add(count ? count + ' gamepad' + (count > 1 ? 's' : '') + ' detected by the browser.' : 'No gamepad detected.', 'hint', 'gamepad-status');
    el.gamepadStatus = $('gamepad-status');
  }
  function renderControls() {
    renderKeyboard();
    renderPads();
  }
  const MOTOR_NAMES = ['stop', 'rumble', 'stop (hard)'];
  const fmtAxis = (v) => (v >= 0 ? '+' : '') + v.toFixed(2);
  const pad3 = (v) => String(v).padStart(4, ' ');
  function rawText() {
    const pads = browserPads();
    if (!pads.length) return 'No gamepad. Press a button on the pad.';
    return pads.map((p) => {
      const pressed = (p.buttons || []).map((b, i) => {
        const value = typeof b === 'object' ? b.value : b;
        const down = typeof b === 'object' ? b.pressed : b > 0.5;
        return down || value > 0.05 ? i + (value > 0 && value < 1 ? '=' + value.toFixed(2) : '') : null;
      }).filter((x) => x !== null);
      return '#' + p.index + ' ' + p.id + '\n' +
        '  mapping: ' + (p.mapping || '(none)') + (p.vibrationActuator ? '  vibration: yes' : '') + '\n' +
        '  axes:    ' + Array.from(p.axes || []).map(fmtAxis).join(' ') + '\n' +
        '  pressed: ' + (pressed.length ? pressed.join(' ') : '-');
    }).join('\n');
  }
  function gameText() {
    const api = gameInput();
    const ports = api && api.ports();
    if (!ports) return 'The game has not read input yet.';
    return 'PADRead calls: ' + api.reads() + '\n' + ports.map((p) => {
      const sources = [p.keyboard ? 'keyboard' : null, p.controller ? 'gamepad' : null, p.touch ? 'touch' : null].filter(Boolean).join(' + ');
      if (!p.connected) return 'P' + p.port + '  not connected';
      return 'P' + p.port + '  ' + (sources || '?') + (p.merged ? ' (merged)' : '') + '\n' +
        '  buttons: ' + (p.buttons.length ? p.buttons.join(' ') : '-') + '\n' +
        '  stick ' + pad3(p.stickX) + pad3(p.stickY) + '   C ' + pad3(p.substickX) + pad3(p.substickY) +
        '   L ' + pad3(p.triggerL) + '  R ' + pad3(p.triggerR) +
        (p.motor !== null ? '   motor: ' + (MOTOR_NAMES[p.motor] || p.motor) : '');
    }).join('\n');
  }
  let debugFrame = 0;
  function debugTick() {
    debugFrame = 0;
    if (input.debug.hidden) return;
    input.debugRaw.textContent = rawText();
    input.debugGame.textContent = gameText();
    debugFrame = requestAnimationFrame(debugTick);
  }
  function setInputDebug(on) {
    input.debug.hidden = !on;
    input.debugToggle.checked = on;
    storageSet(DEBUG_KEY, on ? '1' : '0');
    if (on && !debugFrame) debugTick();
  }
  input.debugToggle.addEventListener('change', () => setInputDebug(input.debugToggle.checked));
  input.debugClose.addEventListener('click', () => { setInputDebug(false); canvas.focus(); });
  input.settings.addEventListener('click', function () {
    canvas.focus();
    for (const type of ['keydown', 'keyup']) {
      window.dispatchEvent(new KeyboardEvent(type, { key: 'F10', code: 'F10', keyCode: 121, which: 121, bubbles: true, cancelable: true }));
    }
  });
  window.addEventListener('gamepadconnected', renderPads);
  window.addEventListener('gamepaddisconnected', renderPads);
  function attachInputPanel(module) {
    if (window.WiiCompiledTouch) window.WiiCompiledTouch.attach(module);
    module.onMkwInputChanged = function (desc) {
      inputDesc = desc;
      renderControls();
    };
  }
  window.WiiCompiledInput = { KEYBOARD_LAYOUT, PAD_LAYOUTS, keyboardGroups, refresh: renderControls, setDebug: setInputDebug };
  renderControls();
  renderPadLayouts();
  if (new URLSearchParams(location.search).get('inputdebug') === '1' || storageGet(DEBUG_KEY) === '1') {
    setInputDebug(true);
  }
  const TOOLBAR_IDLE_MS = 3000;
  let toolbarTimer = 0;
  function hideToolbarWhenIdle() {
    if (el.toolbar.matches(':hover, :focus-within')) {
      toolbarTimer = setTimeout(hideToolbarWhenIdle, TOOLBAR_IDLE_MS);
      return;
    }
    el.toolbar.classList.add('idle');
  }
  function showToolbar() {
    el.toolbar.classList.remove('idle');
    clearTimeout(toolbarTimer);
    toolbarTimer = setTimeout(hideToolbarWhenIdle, TOOLBAR_IDLE_MS);
  }
  for (const type of ['mousemove', 'pointerdown', 'touchstart']) {
    el.stage.addEventListener(type, showToolbar, { passive: true });
  }
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Tab') showToolbar(); });
  function addCheck(ok, label, detail) {
    const li = document.createElement('li');
    li.className = ok ? 'ok' : 'fail';
    const mark = document.createElement('span');
    mark.className = 'mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = ok ? '✓' : '✗';
    const body = document.createElement('span');
    body.append(label + (ok ? '' : ' is not available'));
    if (detail) {
      const d = document.createElement('div');
      d.className = 'detail';
      d.textContent = detail;
      body.append(d);
    }
    li.append(mark, body);
    el.checks.append(li);
    return ok;
  }
  async function withTimeout(promise, ms) {
    let timer;
    const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timed out')), ms); });
    try { return await Promise.race([promise, timeout]); } finally { clearTimeout(timer); }
  }
  async function checkCompatibility() {
    const problems = [];
    el.checks.hidden = false;
    el.checks.textContent = '';
    const wasmOk = typeof WebAssembly === 'object';
    const jspiOk = wasmOk && typeof WebAssembly.Suspending === 'function';
    if (!addCheck(jspiOk, 'WebAssembly JSPI (JavaScript Promise Integration)',
      jspiOk ? '' : (wasmOk ? 'WebAssembly.Suspending is missing.' : 'WebAssembly is disabled.'))) {
      problems.push('WebAssembly JSPI');
    }
    let adapter = null;
    let gpuDetail = '';
    let gpuOk = false;
    if (!navigator.gpu) {
      gpuDetail = window.isSecureContext
        ? 'navigator.gpu is missing.'
        : 'navigator.gpu is missing because this page is not a secure context. Use https:// or http://localhost.';
    } else {
      try {
        adapter = await withTimeout(navigator.gpu.requestAdapter(), 10000);
        if (!adapter) {
          gpuDetail = 'requestAdapter() returned no adapter (no usable GPU or WebGPU is blocked).';
        } else {
          gpuOk = true;
          let info = adapter.info || null;
          if (!info && typeof adapter.requestAdapterInfo === 'function') {
            try { info = await adapter.requestAdapterInfo(); } catch (_) {}
          }
          if (info) {
            gpuInfoText = [info.vendor, info.architecture, info.device, info.description].filter(Boolean).join(' / ') || 'adapter present';
            gpuDetail = gpuInfoText;
          } else {
            gpuInfoText = 'adapter present';
          }
        }
      } catch (e) {
        gpuDetail = 'requestAdapter() failed: ' + (e && e.message || e);
      }
    }
    if (!addCheck(gpuOk, 'WebGPU', gpuDetail)) problems.push('WebGPU');
    if (!gpuOk) gpuInfoText = 'unavailable: ' + gpuDetail;
    return problems;
  }
  function showIncompatible(problems) {
    setPhase('incompatible');
    window.ubichiGameUnsupported?.('This game needs ' + problems.join(' and ') + '. Use Chrome or Edge on a computer.');
    el.progressArea.hidden = true;
    el.checks.hidden = true;
    el.compatError.hidden = false;
    el.compatError.textContent = '';
    const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const strong = document.createElement('strong');
    strong.textContent = apple && problems.includes('WebAssembly JSPI')
      ? "mario kart wii doesn't work on iphone or ipad yet. "
      : "this browser can't run mario kart wii. ";
    el.compatError.append(strong, apple
      ? 'every browser on ios uses safari underneath, and safari is missing a feature the game needs. play it on a computer in chrome or edge.'
      : 'it needs ' + problems.join(' and ').toLowerCase().replace('webassembly ', '') + ', so use chrome or edge on a computer.');
  }
  const SAFE_PATH = /^(?![\/.])(?!.*(?:^|\/)\.\.?(?:\/|$))[A-Za-z0-9_.\-\/]+$/;
  function storageGet(key) {
    try { return window.localStorage.getItem(key); } catch (_) { return null; }
  }
  function storageSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (_) {                                       }
  }
  function normalizeProduct(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const id = typeof raw.id === 'string' ? raw.id : '';
    const glue = typeof raw.glue === 'string' ? raw.glue : '';
    if (!id || !/\.js$/i.test(glue) || !SAFE_PATH.test(glue)) return null;
    let modRoot = null;
    if (typeof raw.modRoot === 'string' && raw.modRoot) {
      const trimmed = raw.modRoot.replace(/\/+$/, '');
      if (!SAFE_PATH.test(trimmed)) return null;
      modRoot = trimmed;
    }
    const wasm = typeof raw.wasm === 'string' && /\.wasm$/i.test(raw.wasm) && SAFE_PATH.test(raw.wasm) ? raw.wasm : null;
    const size = (v) => (Number.isSafeInteger(v) && v > 0 ? v : 0);
    return {
      id: id,
      title: typeof raw.title === 'string' && raw.title ? raw.title : id,
      glue: glue,
      wasm: wasm,
      wasmSizes: wasm ? { raw: size(raw.wasmSize), gz: size(raw.wasmGzSize), br: size(raw.wasmBrSize) } : { raw: 0, gz: 0, br: 0 },
      modRoot: modRoot,
      modManifest: modRoot ? modRoot + '-manifest.json' : null,
    };
  }
  async function loadProducts() {
    const fallback = [{ id: 'WiiCompiled', title: 'Mario Kart Wii', glue: DEFAULT_GLUE_SCRIPT, wasm: null,
      wasmSizes: { raw: 0, gz: 0, br: 0 }, modRoot: null, modManifest: null }];
    try {
      const resp = await fetch(PRODUCTS_FILE, { cache: 'no-cache' });
      if (!resp.ok) return fallback;
      const list = await resp.json();
      const products = (Array.isArray(list) ? list : []).map(normalizeProduct).filter(Boolean);
      const seen = new Set();
      const unique = products.filter((p) => !seen.has(p.id) && seen.add(p.id));
      return unique.length ? unique : fallback;
    } catch (e) {
      console.warn('ignoring ' + PRODUCTS_FILE + ': ' + (e && e.message || e));
      return fallback;
    }
  }
  function applyProduct(product) {
    glueScript = product.glue;
    wasmFile = wasmNameFor(glueScript);
    wasmUrl = product.wasm || wasmFile;
    wasmHashed = !!product.wasm;
    wasmSizes = product.wasmSizes;
    Module.mkwProduct = { id: product.id, modRoot: product.modRoot, modManifest: product.modManifest };
    document.documentElement.dataset.product = product.id;
  }
  function chooseProduct(products) {
    if (products.length === 1) return Promise.resolve(products[0]);
    const wanted = new URLSearchParams(location.search).get('product');
    if (wanted) {
      const hit = products.find((p) => p.id.toLowerCase() === wanted.toLowerCase());
      if (hit) return Promise.resolve(hit);
      console.warn('unknown ?product=' + wanted + '; showing the product list');
    }
    const last = storageGet(LAST_PRODUCT_KEY);
    if (!new URLSearchParams(location.search).has('choose') && !wanted) {
      return Promise.resolve(products.find((p) => p.id === last) || products[0]);
    }
    return new Promise(function (resolve) {
      setPhase('choosing');
      el.progressArea.hidden = true;
      el.productList.textContent = '';
      let preferred = null;
      for (const product of products) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'product';
        b.dataset.product = product.id;
        const name = document.createElement('span');
        name.className = 'product-title';
        name.textContent = product.title;
        b.append(name);
        if (product.modRoot) {
          const tag = document.createElement('span');
          tag.className = 'product-tag';
          tag.textContent = 'mod';
          b.append(tag);
        }
        if (product.id === last) { b.classList.add('last'); preferred = b; }
        b.addEventListener('click', function () {
          storageSet(LAST_PRODUCT_KEY, product.id);
          el.productArea.hidden = true;
          el.progressArea.hidden = false;
          resolve(product);
        });
        el.productList.append(b);
      }
      el.productArea.hidden = false;
      (preferred || el.productList.firstElementChild).focus();
    });
  }
  el.changeProduct.addEventListener('click', function () {
    const url = new URL(location.href);
    url.searchParams.delete('product');
    url.searchParams.set('choose', '1');
    location.href = url.pathname + (url.search || '');
  });
  async function fetchWasm() {
    setStatus('Loading game…');
    setProgress(0);
    const resp = await fetch(wasmUrl, { cache: wasmHashed ? 'default' : 'no-cache' });
    if (!resp.ok) throw new Error('Could not download ' + wasmUrl + ' (HTTP ' + resp.status + ' ' + resp.statusText + ')');
    const encoding = (resp.headers.get('Content-Encoding') || '').trim().toLowerCase();
    const length = parseInt(resp.headers.get('Content-Length') || '0', 10) || 0;
    let total = wasmSizes.raw || (encoding ? 0 : length);
    if (!resp.body || !resp.body.getReader) {
      setProgress(null);
      return await resp.arrayBuffer();
    }
    const reader = resp.body.getReader();
    const chunks = [];
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.length;
      if (total && received > total) total = 0;
      if (total) {
        setProgress(received / total);
        setStatus('Loading game…');
      } else {
        setProgress(null);
        setStatus('Loading game…');
      }
    }
    const bytes = new Uint8Array(received);
    let offset = 0;
    for (const c of chunks) { bytes.set(c, offset); offset += c.length; }
    setProgress(1);
    return bytes.buffer;
  }
  let wasmBinary = null;
  let wasRunning = false;
  let maxDependencies = 0;
  let emStatus = '';
  const Module = {
    canvas: canvas,
    print: function () { console.log.apply(console, arguments); },
    printErr: function () { console.error.apply(console, arguments); },
    locateFile: function (path, prefix) {
      if (path === wasmFile) return wasmUrl;
      return (prefix || '') + path;
    },
    setStatus: function (text) {
      emStatus = text || '';
      if (phase !== 'starting') return;
      if (!text) return;
      const m = /^(.*?)\s*\((\d+(?:\.\d+)?)\/(\d+)\)\s*$/.exec(text);
      if (m && Number(m[3]) > 0) {
        setProgress(Number(m[2]) / Number(m[3]));
        setStatus('Preparing game…');
      } else {
        setStatus('Preparing game…');
      }
    },
    totalDependencies: 0,
    monitorRunDependencies: function (left) {
      this.totalDependencies = Math.max(this.totalDependencies, left);
      maxDependencies = this.totalDependencies;
      if (phase !== 'starting') return;
      if (left > 0) {
        if (!emStatus) {
          setProgress(1 - left / maxDependencies);
          setStatus('Preparing game…');
        }
      } else if (!emStatus) {
        setProgress(null);
        setStatus('Starting…');
      }
    },
    onRuntimeInitialized: function () {
      console.log('runtime initialized');
      wasRunning = true;
      setPhase('running');
      showLoader(false);
      window.ubichiGameReady?.();
      el.toolbar.hidden = false;
      showToolbar();
      canvas.focus();
      if (window.WiiCompiledTouch) window.WiiCompiledTouch.gameStarted();
    },
    onAbort: function (what) {
      showError('Module.onAbort', 'Aborted: ' + (what == null ? '(no reason)' : formatArg(what)), new Error().stack);
    },
    onMkwStorageReadOnly: function (message) {
      showSaveBanner(message);
    },
    onMkwFatal: function (message) {
      showError('guest-fatal', message);
    },
    onExit: function (code) {
      console.log('Module.onExit: ' + code);
      if (code !== 0) showError('Module.onExit', 'The game exited with status ' + code);
    },
  };
  window.Module = Module;
  attachInputPanel(Module);
  function showSaveBanner(message) {
    if (document.getElementById('save-banner')) return;
    const style = document.createElement('style');
    style.textContent =
      '#save-banner{position:fixed;left:0;right:0;top:0;z-index:50;display:flex;flex-wrap:wrap;gap:8px 12px;' +
      'align-items:center;justify-content:center;padding:8px max(16px,env(safe-area-inset-left));' +
      'background:#3a2a0a;color:#ffe9b8;border-bottom:1px solid var(--warn,#f0b14a);font-size:.9rem;text-align:center}' +
      '#save-banner[hidden]{display:none}' +
      '#save-banner button{font:inherit;padding:3px 10px;border-radius:999px;border:1px solid var(--warn,#f0b14a);' +
      'background:transparent;color:inherit;cursor:pointer}';
    const bar = document.createElement('div');
    bar.id = 'save-banner';
    bar.setAttribute('role', 'status');
    const text = document.createElement('span');
    text.textContent = message || "This game is open in another tab; progress here won't be saved.";
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = 'Reload';
    retry.title = 'Try again (works once the other tab is closed)';
    retry.addEventListener('click', () => location.reload());
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Dismiss';
    close.addEventListener('click', () => { bar.hidden = true; });
    bar.append(text, retry, close);
    document.head.append(style);
    document.body.append(bar);
  }
  window.WiiCompiledUI = {
    showLoading: function (text, fraction) { showLoader(true); setStatus(text || 'Loading game…'); setProgress(fraction); },
    hideLoading: function () { showLoader(false); },
    showError: function (message, detail) { showError('runtime', message, detail); },
    showToolbar: function () { showToolbar(); },
  };
  function loadGlue() {
    return new Promise(function (resolve, reject) {
      const s = document.createElement('script');
      s.src = glueScript;
      s.async = true;
      s.onload = resolve;
      s.onerror = function () { reject(new Error('Could not load ' + glueScript)); };
      document.body.appendChild(s);
    });
  }
  async function start() {
    if (phase === 'starting' || wasRunning) return;
    el.progressArea.hidden = false;
    setPhase('starting');
    setProgress(null);
    setStatus('Starting…');
    Module.wasmBinary = wasmBinary;
    try {
      await loadGlue();
      if (MODULE_FACTORY) {
        const factory = window[MODULE_FACTORY];
        if (typeof factory !== 'function') throw new Error(glueScript + ' did not define ' + MODULE_FACTORY + '()');
        await factory(Module);
      }
    } catch (e) {
      showError('startup', e && e.message || e, e && e.stack);
    }
  }
  async function boot() {
    setStatus('Loading game…');
    setProgress(null);
    const problems = await checkCompatibility();
    if (problems.length) {
      showIncompatible(problems);
      return;
    }
    const products = await loadProducts();
    const product = await chooseProduct(products);
    applyProduct(product);
    el.changeProduct.hidden = products.length < 2;
    setPhase('downloading');
    try {
      wasmBinary = await fetchWasm();
    } catch (e) {
      showError('download', e && e.message || e, e && e.stack);
      setStatus('Download failed.');
      return;
    }
    await start();
  }
  boot().catch((e) => showError('boot', e && e.message || e, e && e.stack));
})();
