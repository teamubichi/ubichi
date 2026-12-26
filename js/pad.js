const slots = ['bottom face button','right face button','left face button','top face button','left bumper','right bumper','left trigger','right trigger','select button','start button','left stick click','right stick click','D-pad up','D-pad down','D-pad left','D-pad right','left stick right','left stick down','right stick right','right stick down'];
const defaults = slots.map((_, n) => n < 16 ? {b:n} : {a:n-16, s:1});
const focusable = 'a[href],button:not(:disabled),input:not(:disabled):not([type=hidden]),select:not(:disabled),textarea:not(:disabled),summary,[tabindex]';
const player = document.getElementById('player');
const page = {name:document.getElementById('pad-name'), hint:document.getElementById('pad-hint'), setup:document.getElementById('pad-setup'), reset:document.getElementById('pad-reset'), steps:document.getElementById('pad-steps')};
let maps = {};
try { maps = JSON.parse(localStorage.getItem('ubichi:controllers')) || {}; } catch {}
let game, setup, raf = 0, before = 0, pressed = [], quiet = false, owner = '', nativeAt = -1e4, label = '';
const hold = {};

function pads() {
  try { return [...(navigator.getGamepads?.() || [])].filter(pad => pad?.connected); }
  catch { return []; }
}
export function hasController() {
  return pads().length > 0;
}
const level = button => !button ? 0 : button.pressed ? Math.max(button.value, .5) : Math.min(button.value, .49);
function read(pad) {
  const map = maps[pad.id] || [];
  const values = [], axes = [];
  slots.forEach((_, n) => {
    const entry = map[n] || defaults[n];
    let value = 0;
    if ('b' in entry) value = level(pad.buttons[entry.b]);
    else if ('s' in entry) value = (pad.axes[entry.a] || 0) * entry.s;
    else {
      const x = pad.axes[entry.a] ?? entry.r;
      value = Math.abs(entry.r) > 1.05 ? +(Math.abs(x - entry.v) < .1) : Math.max(0, Math.min(1, (x - entry.r) / (entry.v - entry.r)));
    }
    if (n < 16) values.push(value); else axes.push(value);
  });
  values.push(level(pad.buttons[16]));
  if (!maps[pad.id] && pad.mapping !== 'standard' && pad.axes.length > 9 && Math.abs(pad.axes[9]) <= 1.01) {
    const hat = Math.round((pad.axes[9] + 1) * 3.5) % 8;
    [[7,0,1],[3,4,5],[5,6,7],[1,2,3]].forEach((set, i) => { if (set.includes(hat)) values[12 + i] = 1; });
  }
  return {values, axes};
}
function state() {
  const list = pads();
  if (!list.length) return null;
  const values = Array(17).fill(0), axes = [0,0,0,0];
  for (const pad of list) {
    const one = read(pad);
    one.values.forEach((v, i) => { values[i] = Math.max(values[i], v); });
    one.axes.forEach((v, i) => { if (Math.abs(v) > Math.abs(axes[i])) axes[i] = v; });
  }
  return {values, axes};
}
function standard(pad) {
  const {values, axes} = read(pad);
  return {id:pad.id, index:pad.index, connected:true, mapping:'standard', timestamp:pad.timestamp, axes,
    buttons:values.map(value => ({pressed:value >= .5, touched:value > 0, value})),
    vibrationActuator:pad.vibrationActuator, hapticActuators:pad.hapticActuators};
}
function hook(view) {
  try {
    const proto = view.Navigator.prototype, original = proto.getGamepads;
    if (original && !original.ubichi) {
      const patched = function () {
        const list = original.call(this);
        nativeAt = performance.now();
        return Array.from(list || [], pad => pad && maps[pad.id] ? standard(pad) : pad);
      };
      patched.ubichi = true;
      Object.defineProperty(proto, 'getGamepads', {value:patched, writable:true, configurable:true, enumerable:true});
    }
    for (let i = 0; i < view.frames.length; i++) hook(view.frames[i]);
  } catch {}
}
function short(pad) {
  return pad.id.replace(/\s*\(.*$/, '').replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '').trim() || 'Controller';
}
function describe() {
  const pad = pads()[0];
  if (page.name) page.name.textContent = pad ? short(pad) : 'No controller found';
  if (page.reset) page.reset.hidden = !pad || !maps[pad.id];
  if (page.hint) {
    page.hint.textContent = !pad ? 'Plug one in and press any button.' : maps[pad.id] ? 'Using your button setup.' : pad.mapping === 'standard' ? 'Ready to play.' : 'Not recognized. Set it up so games read every button.';
  }
  game?.describe(pad);
}
function save() {
  try { localStorage.setItem('ubichi:controllers', JSON.stringify(maps)); } catch {}
}

function visible(el) {
  if (el.tabIndex < 0 && !el.matches('[role=tab],[role=option]')) return false;
  if (el.closest('[inert],[hidden],[aria-hidden=true]')) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 && (el.checkVisibility?.({visibilityProperty:true, opacityProperty:true}) ?? true);
}
function scope() {
  let modal;
  try { modal = document.querySelector('dialog:modal'); } catch {}
  return modal || [...document.querySelectorAll(':is(:popover-open)')].at(-1) || (player && !player.hidden && player) || document.body;
}
function fire(target, key) {
  target.dispatchEvent(new KeyboardEvent('keydown', {key, code:key, bubbles:true, cancelable:true}));
  target.dispatchEvent(new KeyboardEvent('keyup', {key, code:key, bubbles:true, cancelable:true}));
}
function reveal(el) {
  document.documentElement.classList.add('pad-focus');
  el.focus({preventScroll:true, focusVisible:true});
  el.scrollIntoView({block:'nearest', inline:'nearest'});
}
function step(dir) {
  const active = document.activeElement;
  const horizontal = dir === 0 || dir === 3;
  if (active?.matches('input[type=range],select') && horizontal) {
    nudge(active, dir === 3 ? 1 : -1);
    return;
  }
  const root = scope();
  const items = [...root.querySelectorAll(focusable)].filter(visible);
  if (!items.length) return;
  if (!items.includes(active)) {
    reveal(items.find(el => el.getBoundingClientRect().top >= 0) || items[0]);
    return;
  }
  const from = active.getBoundingClientRect();
  const fx = from.left + from.width / 2, fy = from.top + from.height / 2;
  let best, score = Infinity;
  for (const el of items) {
    if (el === active || el.contains(active)) continue;
    const r = el.getBoundingClientRect();
    const dx = r.left + r.width / 2 - fx, dy = r.top + r.height / 2 - fy;
    if ([-dx, -dy, dy, dx][dir] < 1) continue;
    const gap = Math.max(0, [from.left - r.right, from.top - r.bottom, r.top - from.bottom, r.left - from.right][dir]);
    const side = horizontal ? Math.max(0, r.top - from.bottom, from.top - r.bottom) : Math.max(0, r.left - from.right, from.left - r.right);
    const value = gap + side * 3 + Math.abs(horizontal ? dy : dx) * .1;
    if (value < score) { score = value; best = el; }
  }
  if (best) reveal(best);
}
function nudge(el, delta) {
  if (el.tagName === 'SELECT') {
    const count = el.options.length;
    if (!count) return;
    let index = el.selectedIndex;
    do index = (index + delta + count) % count; while (el.options[index].disabled && index !== el.selectedIndex);
    el.selectedIndex = index;
  } else delta > 0 ? el.stepUp() : el.stepDown();
  el.dispatchEvent(new Event('input', {bubbles:true}));
  el.dispatchEvent(new Event('change', {bubbles:true}));
}
function scroller(el) {
  for (; el && el !== document.body; el = el.parentElement) {
    const style = getComputedStyle(el);
    if (el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(style.overflowY)) return el;
  }
  return document.scrollingElement;
}
function confirm() {
  const active = document.activeElement;
  if (!active || active === document.body) { step(2); return; }
  document.documentElement.classList.add('pad-focus');
  if (active.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]),textarea')) return;
  if (active.tagName === 'SELECT') { nudge(active, 1); return; }
  active.click();
}
function back() {
  const active = document.activeElement || document.body;
  const popover = [...document.querySelectorAll(':is(:popover-open)')].at(-1);
  if (popover) { fire(popover.contains(active) ? active : popover, 'Escape'); if (popover.matches(':popover-open')) popover.hidePopover(); return; }
  let modal;
  try { modal = document.querySelector('dialog:modal'); } catch {}
  if (modal) {
    if (modal.dispatchEvent(new Event('cancel', {cancelable:true}))) modal.close();
    return;
  }
  if (game?.back()) return;
  fire(active, 'Escape');
}
function cycle(delta) {
  const tabs = [...document.querySelectorAll('.site-nav [data-page]')].filter(visible);
  const index = tabs.findIndex(tab => tab.getAttribute('aria-current') === 'page');
  const next = tabs[(index + delta + tabs.length) % tabs.length];
  next?.click();
  if (next) reveal(next);
}
function navigate(input, now, dt) {
  const v = input.values, [lx, ly, , ry] = input.axes;
  const edge = n => v[n] >= .5 && !(pressed[n] >= .5);
  const dirs = [lx < -.5 || v[14] >= .5, ly < -.5 || v[12] >= .5, ly > .5 || v[13] >= .5, lx > .5 || v[15] >= .5];
  dirs.forEach((on, dir) => {
    if (!on) { delete hold[dir]; return; }
    if (hold[dir] == null) { hold[dir] = now + 380; step(dir); }
    else if (now >= hold[dir]) { hold[dir] = now + 110; step(dir); }
  });
  if (edge(0)) confirm();
  if (edge(1)) back();
  if (scope() === document.body) {
    if (edge(4)) cycle(-1);
    if (edge(5)) cycle(1);
  }
  if (Math.abs(ry) > .2) scroller(document.activeElement)?.scrollBy(0, Math.sign(ry) * ((Math.abs(ry) - .2) / .8) ** 2 * 1600 * dt);
}

function capture() {
  const list = pads();
  if (!setup.rest) {
    setup.rest = new Map(list.map(pad => [pad.index, {axes:[...pad.axes], buttons:pad.buttons.map(b => b.pressed)}]));
    return;
  }
  const calm = pad => {
    const rest = setup.rest.get(pad.index);
    return !rest || pad.buttons.every((b, i) => !b.pressed || rest.buttons[i]) && pad.axes.every((x, i) => Math.abs(x - rest.axes[i]) < .3);
  };
  if (setup.wait) { if (list.every(calm)) setup.wait = false; return; }
  const stick = setup.step >= 16;
  for (const pad of list) {
    const rest = setup.rest.get(pad.index);
    if (!rest) { setup.rest.set(pad.index, {axes:[...pad.axes], buttons:pad.buttons.map(b => b.pressed)}); continue; }
    if (setup.pad && setup.pad !== pad.id) continue;
    let entry;
    const b = stick ? -1 : pad.buttons.findIndex((button, i) => button.pressed && !rest.buttons[i]);
    if (b >= 0) entry = {b};
    else {
      const a = pad.axes.findIndex((x, i) => Math.abs(x - rest.axes[i]) > .5);
      if (a >= 0) {
        const round = x => Math.round(x * 1000) / 1000;
        entry = stick ? {a, s:Math.sign(pad.axes[a] - rest.axes[a])} : {a, v:round(pad.axes[a]), r:round(rest.axes[a])};
      }
    }
    if (entry) {
      setup.pad = pad.id;
      setup.map[setup.step] = entry;
      advance();
      return;
    }
  }
}
function advance() {
  setup.step++;
  setup.wait = true;
  if (setup.step >= slots.length) {
    if (setup.pad) { maps[setup.pad] = setup.map; save(); }
    finish();
    return;
  }
  show();
}
function show() {
  if (!page.steps) return;
  const name = slots[setup.step];
  page.steps.hidden = false;
  page.steps.querySelector('strong').textContent = setup.step < 16 ? 'Press the ' + name : 'Push the ' + name;
  page.steps.querySelector('span').textContent = setup.step + 1 + ' of ' + slots.length;
}
function finish() {
  setup = null;
  if (page.steps) page.steps.hidden = true;
  if (page.setup) page.setup.disabled = false;
  quiet = true;
  describe();
}
page.setup?.addEventListener('click', () => {
  setup = {step:0, map:[], wait:true, rest:null, pad:null};
  page.setup.disabled = true;
  show();
  start();
});
page.steps?.querySelector('[data-skip]')?.addEventListener('click', () => { if (setup) { setup.map[setup.step] = null; advance(); if (setup) setup.wait = false; } });
page.steps?.querySelector('[data-stop]')?.addEventListener('click', () => setup && finish());
page.reset?.addEventListener('click', () => {
  for (const pad of pads()) delete maps[pad.id];
  save();
  describe();
});

function loop(now) {
  raf = 0;
  if (document.hidden) { release(); return; }
  const dt = Math.min(.05, before ? (now - before) / 1000 : 0);
  before = now;
  game?.watch();
  if (setup) { capture(); pressed = []; }
  else {
    const input = state();
    if (!input) release();
    else {
      const v = input.values;
      const busy = v.some(x => x >= .5) || input.axes.some(x => Math.abs(x) > .3);
      const combo = v[8] >= .5 && v[9] >= .5 && !(pressed[8] >= .5 && pressed[9] >= .5);
      if (combo && game?.menu()) { quiet = true; document.documentElement.classList.add('pad-focus'); }
      const next = game?.wants() ? 'game' : window.ubichiPreferences?.getSettings().gamepadNav === false && !(player && !player.hidden) ? '' : 'site';
      if (next !== owner) { release(); owner = next; quiet = true; }
      if (quiet && !busy) quiet = false;
      if (!quiet) {
        if (owner === 'game') game.drive(input, now, dt);
        else if (owner === 'site') navigate(input, now, dt);
      }
      pressed = v;
    }
  }
  if (setup || pads().length) raf = requestAnimationFrame(loop);
  else before = 0;
}
function release() {
  game?.release();
  for (const key in hold) delete hold[key];
}
function start() {
  if (!raf && !document.hidden) { before = 0; raf = requestAnimationFrame(loop); }
}
function changed() {
  describe();
  start();
}
window.addEventListener('gamepadconnected', changed);
window.addEventListener('gamepaddisconnected', changed);
document.addEventListener('visibilitychange', start);
for (const type of ['pointerdown','mousemove','keydown']) {
  window.addEventListener(type, event => { if (event.isTrusted) document.documentElement.classList.remove('pad-focus'); }, {capture:true, passive:true});
}
describe();
start();

export function controllerBridge({stage, frame, mapping, target, press, release: lift, menu, back: close, status}) {
  const dot = document.createElement('div');
  dot.className = 'pad-cursor';
  dot.hidden = true;
  let mode = 'auto', speed = 100, enabled = false, x = 0, y = 0, moved = -1e4, clicks = [false, false];
  const down = new Map();
  function locked() {
    let doc;
    try { doc = frame()?.contentDocument; } catch { return null; }
    while (doc) {
      if (doc.pointerLockElement) return doc.pointerLockElement;
      try { doc = doc.activeElement?.contentDocument; } catch { doc = null; }
    }
    return null;
  }
  function locate() {
    let el = frame();
    if (!el) return null;
    const box = stage.getBoundingClientRect();
    let cx = box.left + x, cy = box.top + y, view, hit;
    try {
      while (el?.tagName === 'IFRAME') {
        const doc = el.contentDocument;
        if (!doc) return null;
        const r = el.getBoundingClientRect(), scale = r.width / el.offsetWidth || 1;
        cx = (cx - r.left) / scale - el.clientLeft;
        cy = (cy - r.top) / scale - el.clientTop;
        view = doc.defaultView;
        hit = doc.elementFromPoint(cx, cy) || doc.body;
        while (hit.shadowRoot) {
          const inner = hit.shadowRoot.elementFromPoint(cx, cy);
          if (!inner || inner === hit) break;
          hit = inner;
        }
        el = hit;
      }
    } catch { return null; }
    return hit && {view, target:hit, x:cx, y:cy};
  }
  function mouse(type, at, button, buttons, extra) {
    const {view, target: el, x: clientX, y: clientY} = at;
    const init = {view, bubbles:true, cancelable:true, composed:true, clientX, clientY, screenX:clientX, screenY:clientY, button, buttons, ...extra};
    if (type.startsWith('pointer')) el.dispatchEvent(new view.PointerEvent(type, {...init, pointerId:1, pointerType:'mouse', isPrimary:true}));
    else el.dispatchEvent(new view.MouseEvent(type, init));
  }
  function center(el) {
    const view = el?.ownerDocument.defaultView;
    return view && {view, target:el, x:view.innerWidth / 2, y:view.innerHeight / 2};
  }
  function mask() {
    return (clicks[0] ? 1 : 0) | (clicks[1] ? 2 : 0);
  }
  function aim(ax, ay, look, now, dt) {
    const size = Math.hypot(ax, ay);
    if (now - moved > 2200) dot.hidden = true;
    if (size < .2) return;
    const gain = ((size - .2) / .8) ** 2 / size * speed / 100;
    const lock = locked();
    if (lock || look) {
      const at = center(lock || target());
      if (at) mouse('mousemove', at, 0, mask(), {movementX:Math.round(ax * gain * 22), movementY:Math.round(ay * gain * 22)});
      dot.hidden = true;
      return;
    }
    const box = stage.getBoundingClientRect();
    if (dot.hidden && now - moved > 2200) { x = Math.min(x || box.width / 2, box.width); y = Math.min(y || box.height / 2, box.height); }
    const dx = ax * gain * 1100 * dt, dy = ay * gain * 1100 * dt;
    x = Math.max(0, Math.min(box.width - 1, x + dx));
    y = Math.max(0, Math.min(box.height - 1, y + dy));
    moved = now;
    if (!dot.isConnected) stage.append(dot);
    dot.hidden = false;
    dot.style.translate = `${x}px ${y}px`;
    const at = locate();
    if (at) {
      const extra = {movementX:Math.round(dx), movementY:Math.round(dy)};
      mouse('pointermove', at, -1, mask(), extra);
      mouse('mousemove', at, 0, mask(), extra);
    }
  }
  function click(index, on, look) {
    if (clicks[index] === on) return;
    clicks[index] = on;
    const lock = locked();
    const at = lock || look || dot.hidden ? center(lock || target()) : locate();
    if (!at) return;
    const button = index ? 2 : 0;
    if (on) { mouse('pointerdown', at, button, mask()); mouse('mousedown', at, button, mask()); }
    else {
      mouse('pointerup', at, button, mask());
      mouse('mouseup', at, button, mask());
      mouse(index ? 'contextmenu' : 'click', at, button, mask());
    }
  }
  function letGo() {
    for (const id of down.keys()) lift(id);
    down.clear();
    clicks.forEach((on, i) => { if (on) click(i, false); });
  }
  function native() {
    return mode === 'off' || mode === 'auto' && performance.now() - nativeAt < 1500;
  }
  function describeStatus(pad) {
    if (!status) return;
    const text = !pad ? 'Press a controller button to connect' : short(pad) + ' · ' + (mode === 'off' ? 'Game only' : native() ? 'Game reads it directly' : 'Keys and mouse');
    if (text !== label) { label = text; status.textContent = text; }
  }
  game = {
    watch() {
      const el = frame();
      if (enabled && el) { try { hook(el.contentWindow); } catch {} }
      if (status && enabled) describeStatus(pads()[0]);
    },
    wants() { return enabled && !!mapping(); },
    menu() { return enabled && menu(); },
    back() { return enabled && close(); },
    describe: describeStatus,
    release: letGo,
    drive(input, now, dt) {
      const map = mapping();
      if (!map || native()) { letGo(); dot.hidden = true; return; }
      const v = input.values, [lx, ly, rx, ry] = input.axes;
      const on = n => v[n] >= .5 && !(n > 7 && n < 10 && v[8] >= .5 && v[9] >= .5);
      const keys = new Map();
      const add = (name, active) => { if (active && name && !/^(Mouse|Look)/.test(name)) keys.set('pad-' + name, name); };
      const {layout, move, actions} = map;
      const stick = [lx < -.45, ly < -.45, ly > .45, lx > .45];
      const dpad = [on(14), on(12), on(13), on(15)];
      const arrows = ['ArrowLeft','ArrowUp','ArrowDown','ArrowRight'];
      const pointer = layout === 'Pointer' || move.length < 4;
      const look = actions.includes('Look');
      if (layout === 'Drive') {
        add(move[0], stick[0] || dpad[0] || on(6));
        add(actions[0], stick[3] || dpad[3] || on(7) || on(0));
      } else {
        let face = actions.filter(key => !/^(Mouse|Look)/.test(key));
        if (layout === 'Rhythm') {
          [move[0], actions[0], move[1], actions[1]].forEach((key, i) => add(key, stick[i] || dpad[i]));
          face = [move[1], actions[1], move[0], actions[0]];
        } else if (move.length === 4) move.forEach((key, i) => add(key, stick[i] || dpad[i]));
        else arrows.forEach((key, i) => add(key, dpad[i]));
        if (layout === 'Isaac') {
          [rx < -.45, ry < -.45, ry > .45, rx > .45].forEach((active, i) => add(actions[i], active));
          face = [actions[2], actions[3], actions[0], actions[1], actions[4], actions[5]];
        }
        face.slice(0, 6).forEach((key, i) => add(key, on(i)));
        add('Enter', on(9));
        add('Escape', on(8));
        if (layout !== 'Isaac') {
          const big = pointer && Math.hypot(lx, ly) > Math.hypot(rx, ry);
          aim(big ? lx : rx, big ? ly : ry, look, now, dt);
        }
        click(0, on(7) || on(10) || layout === 'Pointer' && on(0), look);
        click(1, on(6) || layout === 'Pointer' && on(1), look);
      }
      for (const id of down.keys()) if (!keys.has(id)) { lift(id); down.delete(id); }
      for (const [id, name] of keys) if (!down.has(id) && press(id, name)) down.set(id, name);
    }
  };
  return {
    mode(value) {
      mode = value;
      label = '';
      describe();
    },
    speed(value) { speed = value; },
    enable(value) {
      enabled = value;
      if (!value) { letGo(); dot.hidden = true; dot.remove(); x = y = 0; }
      label = '';
      describe();
      start();
    }
  };
}
