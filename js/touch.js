import { controlLayout, isMobileDevice, nativeTouch } from './inp.js';
import { playerBar, saveManager } from './v-tools.js';
import { controllerBridge } from './pad.js';
import { controlEditor } from './ctl-ed.js';

const arrows = 'ArrowLeft ArrowUp ArrowDown ArrowRight';
const layouts = {
  Arrows: [arrows, 'Space:jump Enter:confirm Z:action X:back'],
  WASD: ['A W S D', 'Space:jump E:use Shift:run Escape:pause'],
  Classic: [arrows, 'Z:confirm X:back C:menu Enter:start'],
  Drive: ['ArrowLeft:left', 'ArrowRight:right'],
  Race: [arrows, 'Space:start R:restart P:pause'],
  Rhythm: ['ArrowLeft:left ArrowDown:down', 'ArrowUp:up ArrowRight:right Enter:start Escape:back'],
  Jump: ['', 'Space:jump Escape:pause'],
  Celeste: [arrows, 'C:jump X:dash Z:grab Escape:pause'],
  Knight: [arrows, 'Z:jump X:attack C:dash A:spell S:cast Escape:pause'],
  Cuphead: [arrows, 'Z:jump X:fire C:lock Shift:dash Control:swap V:spell'],
  Shooter: ['A W S D', 'Mouse1:fire Mouse2:alternate Look:aim Space:jump E:use Escape:pause'],
  Isaac: ['A W S D', 'ArrowLeft:left ArrowUp:up ArrowDown:down ArrowRight:right Space:use E:bomb'],
  Move: ['A W S D', 'Space:jump E:use Escape:pause'],
  Duo: ['A:left W:up D:right', 'ArrowLeft:left ArrowUp:up ArrowRight:right'],
  Runner: [arrows, 'Space:jump R:restart P:pause'],
  Brawl: [arrows, 'A:attack S:kick Space:jump P:pause'],
  Bullet: [arrows, 'Z:fire X:bomb Shift:focus Escape:pause'],
  Pizza: [arrows, 'Z:jump X:grab Shift:dash C:taunt Escape:pause'],
  Slugcat: [arrows, 'Z:jump X:throw Shift:grab Space:map Escape:pause'],
  Mania: [arrows, 'A:jump S:action D:alternate Enter:start Escape:back'],
  Robo: ['A W S D', 'Space:jump Shift:dash Look:aim Enter:confirm Escape:pause'],
  Kart: ['A W S D', 'Space:run J:brake E:drift Q:item Enter:start'],
  Pikmin: ['A W S D', 'Space:throw J:call I:menu L:swap E:lock Enter:start'],
  Quake: ['A W S D', 'Mouse1:fire Look:aim Mouse3:jump Q:swap Enter:confirm Escape:pause'],
  Ultra: ['A W S D', 'Mouse1:fire Mouse2:alternate Look:aim Space:jump Shift:dash Control:crouch F:attack Escape:pause'],
  Aim: ['A W S D', 'Mouse1:fire Mouse2:throw Look:aim Space:jump R:restart Escape:pause'],
  Survive: ['A W S D', 'Mouse1:action Mouse2:alternate Look:aim Space:jump Shift:run E:use Tab:bag Escape:pause'],
  Blocks: ['A W S D', 'Mouse1:attack Mouse2:use Look:aim Space:jump Shift:crouch E:bag Escape:pause'],
  Loot: ['A W S D', 'Mouse1:action E:grab Look:aim Space:jump Shift:run Control:crouch G:drop Escape:pause'],
  Baldi: ['A W S D', 'Mouse1:use Mouse2:item Look:aim Space:behind Shift:run Escape:pause'],
  Slide: ['A W S D', 'Space:jump Shift:dash Look:aim E:use Tab:map Escape:pause'],
  Dome: ['A W S D', 'Space:use Q:drop F:action R:alternate Escape:pause'],
  Volley: ['A W S D', 'Space:jump E:use Mouse1:attack Look:aim R:start Escape:pause'],
  Run: ['A W S D', 'Space:jump Shift:run C:crouch E:use Q:grab Escape:pause'],
  Stealth: ['A W S D', 'E:use C:crouch F:drop R:hide Space:action Escape:pause'],
  Crew: ['A W S D', 'E:use R:report Q:attack Tab:map'],
  Tap: ['', 'Z:tap X:action Escape:pause'],
  Confirm: ['', 'Space:advance Enter:confirm Escape:back'],
  Pointer: ['', 'Mouse1:click Mouse2:alternate'],
};
const icons = {
  left:'keyboard_arrow_left', right:'keyboard_arrow_right', up:'keyboard_arrow_up', down:'keyboard_arrow_down',
  jump:'arrow_upward', confirm:'check', back:'arrow_back', menu:'menu', start:'keyboard_return',
  action:'bolt', attack:'swords', grab:'back_hand', dash:'keyboard_double_arrow_right',
  pause:'pause', use:'touch_app', run:'sprint', restart:'refresh', spell:'auto_fix_high',
  cast:'flare', fire:'target', lock:'lock', swap:'swap_horiz', crouch:'arrow_downward',
  bomb:'flare', drop:'front_hand', hide:'visibility_off', report:'chat_bubble', map:'grid_view',
  kick:'directions_run', focus:'gps_fixed', taunt:'star', throw:'arrow_outward', bag:'inventory_2',
  item:'inventory_2', behind:'refresh', brake:'arrow_downward', drift:'keyboard_double_arrow_right', call:'chat_bubble',
  tap:'touch_app', click:'touch_app', advance:'keyboard_arrow_right', alternate:'gps_fixed', aim:'open_with'
};
const directions = ['left','up','down','right'];
const codes = {ArrowLeft:37, ArrowUp:38, ArrowRight:39, ArrowDown:40, Enter:13, Space:32, Shift:16, Escape:27, Tab:9, Control:17};
const icon = name => `<svg aria-hidden="true"><use href="assets/symbols.svg#${name}"></use></svg>`;
function send(target, name, type, shift, buttons) {
  const view = target.ownerDocument.defaultView;
  if (!view || name === 'Look') return;
  if (name.startsWith('Mouse')) {
    const button = {Mouse1:0, Mouse2:2, Mouse3:1}[name];
    const event = type === 'keydown' ? 'mousedown' : 'mouseup';
    target.dispatchEvent(new view.MouseEvent(event, {
      view, button, buttons, clientX:view.innerWidth/2, clientY:view.innerHeight/2, bubbles:true, cancelable:true
    }));
    return;
  }
  const keyCode = codes[name] || name.charCodeAt(0);
  const key = name === 'Space' ? ' ' : name.length === 1 && !shift ? name.toLowerCase() : name;
  const code = ['Shift','Control'].includes(name) ? name+'Left' : /^\d$/.test(name) ? 'Digit'+name : name.length === 1 ? 'Key'+name : name;
  const event = new view.KeyboardEvent(type, {key, code, keyCode, which:keyCode, shiftKey:shift, bubbles:true, cancelable:true});
  if (!event.keyCode) Object.defineProperties(event, {keyCode:{value:keyCode}, which:{value:keyCode}});
  target.dispatchEvent(event);
}
export function setupTouchPlayer(player, stage, frame, restoreSaves) {
  const mobile = isMobileDevice();
  const portrait = matchMedia(mobile ? '(orientation: portrait)' : 'not all');
  const gate = document.createElement('div');
  gate.className = 'turn-phone';
  gate.setAttribute('role','status');
  gate.innerHTML = '<svg aria-hidden="true"><use href="assets/symbols.svg#rotate_90_degrees_cw"></use></svg><strong>Rotate to play</strong>';
  const pad = document.createElement('div');
  pad.className = 'touch-pad';
  pad.innerHTML = '<button type="button" class="pad-toggle" aria-label="Toggle touch controls"><svg aria-hidden="true"><use href="assets/symbols.svg#sports_esports"></use></svg></button><button type="button" class="pad-layout"></button><div class="pad-move"></div><div class="pad-actions"></div>';
  const [toggle, picker, move, actions] = pad.children;
  const toolbar = player.querySelector('.player-actions');
  for (const button of [toggle,picker]) {
    button.classList.add('icon-button');
    button.hidden = true;
  }
  toolbar.prepend(toggle,picker);
  const stick = document.createElement('section');
  stick.className = 'pad-stick';
  stick.innerHTML = '<i class="back"></i><i class="front"></i>';
  const knob = stick.lastChild;
  stick.hidden = true;
  const panel = document.createElement('section');
  panel.className = 'pad-settings';
  panel.hidden = true;
  panel.id = 'touch-settings';
  panel.setAttribute('aria-label','Game controls');
  panel.innerHTML = `
    <header><strong>Player</strong>
      <button type="button" aria-label="Reset game controls" data-reset>${icon('refresh')}</button>
      <button type="button" aria-label="Close settings" data-close>${icon('close')}</button>
    </header>
    <label>Auto-hide toolbar<input type="checkbox" data-option="autoHide"></label>
    <label>Lower resolution<input type="checkbox" data-option="performance"></label>
    <details><summary>Controls</summary>
    <label>Layout<select name="layout"></select></label>
    <label>Controller<select name="controller"><option value="auto">Automatic</option><option value="keys">Keys and mouse</option><option value="off">Game only</option></select></label>
    <label>Cursor speed<input name="cursor" type="range" min="40" max="200" step="10"></label>
    <small data-controller></small>
    <label>Movement<select name="movement"><option value="buttons">Buttons</option><option value="stick">Joystick</option></select></label>
    <label>Dead zone<input name="dead" type="range" min="10" max="55" step="5"></label>
    <label>Size<input name="size" type="range" min="80" max="125" step="5"></label>
    <label>Opacity<input name="opacity" type="range" min="30" max="100" step="5"></label>
    <small role="status" hidden></small>
    <button type="button" data-edit aria-label="Edit buttons">${icon('edit')}</button>
    </details>
    <details data-saves><summary>Game saves</summary>
      <small>All games in this browser</small>
      <div><button type="button" data-export aria-label="Export saves">${icon('download')}</button>
      <button type="button" data-import aria-label="Import saves">${icon('upload_file')}</button></div>
      <input hidden type="file" data-file accept=".json,application/json">
      <small role="status" data-result></small>
    </details>`;
  const look = document.createElement('div');
  look.className = 'pad-look';
  look.dataset.key = 'Look';
  look.hidden = true;
  pad.prepend(look);
  pad.append(stick,panel);
  const fields = Object.fromEntries([...panel.querySelectorAll('[name]')].map(el=>[el.name,el]));
  const notice = panel.querySelector('small[role=status]');
  picker.innerHTML = icon('tune');
  picker.setAttribute('aria-label','Player settings');
  picker.setAttribute('aria-controls',panel.id);
  picker.setAttribute('aria-expanded','false');
  const held = new Map();
  const fill = field => { field.setAttribute('aria-valuetext',field.value+'%'); field.style.setProperty('--at',(field.value-field.min)/(field.max-field.min)*100+'%'); };
  let layout, active = false, resume, storageKey, defaults, config, stickKeys;
  let stickPointer = null;
  const bar = playerBar(player,stage,pad);
  const options = panel.querySelectorAll('[data-option]');
  saveManager(panel,frame,restoreSaves);
  const editor = controlEditor(pad,icon,()=>config,save,()=>{
    show(config.visible);
    bar.busy(false);
    frame()?.focus();
  });
  panel.querySelector('[data-edit]').onclick = () => {
    if (!mobile) return;
    settings(false);
    bar.busy(true);
    config.visible = true;
    toggle.setAttribute('aria-pressed','true');
    stopStick();
    stick.hidden = look.hidden = true;
    actions.hidden = move.hidden = false;
    editor.open();
  };
  let padOnly = false, app = false;
  const controller = controllerBridge({
    stage, frame, target:gameTarget, release, status:panel.querySelector('[data-controller]'),
    mapping() {
      if (!(active || padOnly) || !stage.classList.contains('is-ready') || portrait.matches || !panel.hidden || pad.classList.contains('editing')) return null;
      return {layout,move:[...move.children].map(b=>b.dataset.key),actions:[...actions.children].map(b=>b.dataset.key)};
    },
    press(id,name) {
      const target = gameTarget();
      if (!target) return false;
      held.set(id,{name,target});
      send(target,name,'keydown',shiftHeld(),mouseButtons());
      return true;
    },
    menu() {
      if (!active || portrait.matches || pad.classList.contains('editing') || !stage.classList.contains('is-ready')) return false;
      settings(panel.hidden);
      if (!panel.hidden) panel.querySelector('details summary')?.focus({focusVisible:true});
      return true;
    },
    back() {
      if (panel.hidden) return false;
      settings(false);
      return true;
    }
  });
  function tools() {
    for (const option of options) option.checked = config[option.dataset.option];
    controller.mode(config.controller);
    controller.speed(config.cursor);
    bar.update(config);
  }
  panel.addEventListener('toggle',event=>{
    if (!event.target.open) return;
    for (const section of panel.querySelectorAll('details')) if(section!==event.target) section.open=false;
    panel.scrollTop = event.target.offsetTop - panel.querySelector('header').offsetHeight;
  },true);
  function save() {
    try { localStorage.setItem(storageKey,JSON.stringify(config)); } catch {}
  }
  function settings(open) {
    reset();
    panel.hidden = !open;
    bar.busy(open);
    if (open) {
      if (!panel.querySelector('details[open]')) panel.scrollTop = 0;
    }
    picker.setAttribute('aria-expanded',String(open));
    if (!open && active && !portrait.matches) frame()?.focus();
  }
  picker.onclick = () => settings(panel.hidden);
  panel.querySelector('[data-close]').onclick = () => settings(false);
  panel.querySelector('[data-reset]').onclick = () => {
    config = {...defaults, edits:{}};
    apply();
    save();
  };
  function updateStyle() {
    pad.style.setProperty('--pad-size',config.size / 100);
    pad.style.setProperty('--pad-opacity',config.opacity / 100);
  }
  panel.oninput = event => {
    const field = event.target;
    if (!field.name || field.type !== 'range') return;
    config[field.name] = field.valueAsNumber;
    controller.speed(config.cursor);
    updateStyle();
    fill(field);
  };
  panel.onchange = event => {
    const field = event.target;
    if (field.dataset.option) {
      config[field.dataset.option] = field.checked;
      tools();
    }
    if (field.tagName === 'SELECT') {
      config[field.name] = field.value;
      if (mobile && field.name !== 'controller') config.visible = true;
      apply();
    }
    save();
  };
  function apply() {
    for (const [key,field] of Object.entries(fields)) {
      field.value = config[key];
      if (field.type === 'range') fill(field);
    }
    updateStyle();
    tools();
    render(config.layout);
    editor.restore();
    show(config.visible);
  }
  function stopStick() {
    stickPointer = null;
    stick.classList.remove('pressed');
    knob.style.transform = '';
  }
  function steer(x,y) {
    const target = gameTarget();
    const force = Math.hypot(x,y);
    const strengths = [-x,y,-y,x];
    stickKeys.forEach((name,index)=>{
      if (!name) return;
      const id = 'stick-'+index, slack = held.has(id) ? 0.75 : 1;
      if (!target || force < config.dead/100*slack || strengths[index] < force*(stickKeys[1] ? 0.42 : 0.2)*slack) {
        release(id);
      } else if (!held.has(id)) {
        held.set(id,{target,name});
        send(target,name,'keydown',shiftHeld(),mouseButtons());
      }
    });
  }
  function moveStick(event) {
    const rect = stick.getBoundingClientRect(), radius = rect.width/2;
    if (!radius) return;
    let x = event.clientX-rect.left-radius, y = event.clientY-rect.top-radius;
    const reach = Math.min(1,radius/(Math.hypot(x,y)||1));
    x *= reach;
    y *= reach;
    knob.style.transform = `translate(${x}px,${y}px)`;
    steer(x/radius,-y/radius);
  }
  stick.onpointerdown = event => {
    event.preventDefault();
    stickPointer = event.pointerId;
    stick.setPointerCapture(event.pointerId);
    stick.classList.add('pressed');
    moveStick(event);
  };
  stick.onpointermove = event => { if (event.pointerId === stickPointer) moveStick(event); };
  stick.onpointerup = stick.onpointercancel = stick.onlostpointercapture = event => {
    if (event.pointerId !== stickPointer) return;
    stopStick();
    steer(0,0);
  };
  function release(id) {
    const press = held.get(id);
    if (!press) return;
    held.delete(id);
    press.button?.classList.remove('pressed');
    for (const other of held.values()) if (other.name === press.name && other.target === press.target) return;
    send(press.target,press.name,'keyup',shiftHeld(),mouseButtons());
  }
  function mouseButtons() {
    let buttons = 0;
    for (const {name} of held.values()) {
      if (name === 'Mouse1') buttons |= 1;
      if (name === 'Mouse2') buttons |= 2;
      if (name === 'Mouse3') buttons |= 4;
    }
    return buttons;
  }
  function shiftHeld() {
    return [...held.values()].some(press=>press.name==='Shift');
  }
  function reset() {
    for (const id of held.keys()) release(id);
  }
  function show(visible) {
    reset();
    visible = mobile && visible;
    toggle.setAttribute('aria-pressed',String(visible));
    stopStick();
    const compatible = move.childElementCount === 4 || layout === 'Drive';
    const useStick = compatible && config.movement === 'stick';
    fields.movement.disabled = !compatible;
    fields.movement.value = useStick ? 'stick' : 'buttons';
    fields.dead.parentElement.hidden = !mobile || !useStick;
    notice.hidden = !mobile || compatible;
    notice.textContent = compatible ? '' : 'No joystick for this layout.';
    move.hidden = !visible || useStick;
    actions.hidden = !visible || (useStick && layout === 'Drive');
    stick.hidden = !visible || !useStick;
    const aim = actions.querySelector('[data-binding=Look]');
    look.hidden = !visible || !aim;
    if (aim) aim.hidden = true;
    editor.restore();
    if (!stick.hidden) {
      stickKeys = layout === 'Drive' ? [move.firstChild.dataset.key,null,null,actions.firstChild.dataset.key] : [...move.children].map(b=>b.dataset.key);
    }
  }
  function render(name) {
    reset();
    layout = name;
    pad.dataset.layout = name;
    layouts[name].forEach((keys,index)=>{
      const group = index ? actions : move;
      group.replaceChildren();
      for (const binding of keys.split(' ').filter(Boolean)) {
        const [key, action = directions[group.childElementCount]] = binding.split(':');
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.binding = key;
        button.dataset.key = key;
        button.innerHTML = icon(icons[action]);
        button.dataset.action = action;
        button.setAttribute('aria-label',action+' ('+key+')');
        group.append(button);
      }
    });
    move.classList.toggle('direction-pad',move.childElementCount===4);
    actions.classList.toggle('wide',actions.childElementCount>4);
  }
  toggle.onclick = () => {
    if (!mobile) return;
    settings(false);
    config.visible = !config.visible;
    show(config.visible);
    save();
  };
  function gameTarget() {
    let doc = frame()?.contentDocument;
    while (doc) {
      const child = doc.activeElement?.contentDocument || doc.querySelector('iframe:not([hidden]):only-of-type')?.contentDocument;
      if (!child) break;
      doc = child;
    }
    if (!doc?.body) return;
    return doc.activeElement === doc.body ? doc.querySelector('canvas') || doc.body : doc.activeElement;
  }
  pad.onpointerdown = event => {
    const button = event.target.closest('[data-key]');
    if (!button || button.classList.contains('pressed')) return;
    event.preventDefault();
    const target = gameTarget();
    if (!target) return;
    const name = button.dataset.key;
    button.setPointerCapture(event.pointerId);
    held.set(event.pointerId,{button,target,name,x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY,time:event.timeStamp});
    button.classList.add('pressed');
    send(target,name,'keydown',shiftHeld(),mouseButtons());
  };
  pad.onpointermove = event => {
    const press = held.get(event.pointerId);
    if (press?.name !== 'Look') return;
    const view = press.target.ownerDocument.defaultView;
    if (!view) return;
    press.target.dispatchEvent(new view.MouseEvent('mousemove', {
      view, bubbles:true, buttons:mouseButtons(),
      clientX:view.innerWidth/2, clientY:view.innerHeight/2,
      movementX:Math.round((event.clientX-press.x)*2), movementY:Math.round((event.clientY-press.y)*2)
    }));
    press.x = event.clientX;
    press.y = event.clientY;
  };
  function tap(press) {
    let {startX:x,startY:y} = press, view = press.target.ownerDocument.defaultView;
    const chain = [];
    for (let at = view; at?.frameElement; at = at.parent) chain.unshift(at.frameElement);
    for (const element of chain) {
      const rect = element.getBoundingClientRect(), scale = rect.width/(element.offsetWidth||1);
      x = (x-rect.left)/scale;
      y = (y-rect.top)/scale;
    }
    const at = view.document.elementFromPoint(x,y) || press.target;
    for (const [type,buttons] of [['mousemove',0],['mousedown',1],['mouseup',0],['click',0]])
      setTimeout(()=>at.dispatchEvent(new view.MouseEvent(type,{view,button:0,buttons,clientX:x,clientY:y,bubbles:true,cancelable:true})),type==='mouseup'||type==='click' ? 50 : 0);
  }
  pad.onpointerup = event => {
    const press = held.get(event.pointerId);
    release(event.pointerId);
    if (press?.button === look && event.timeStamp-press.time < 260 && Math.hypot(event.clientX-press.startX,event.clientY-press.startY) < 8) tap(press);
  };
  pad.onpointercancel = pad.onlostpointercapture = e => release(e.pointerId);
  pad.oncontextmenu = e => e.preventDefault();
  const typing = 'input,select,textarea,[contenteditable]';
  pad.addEventListener('touchstart',event=>{
    if (!event.target.closest('.pad-settings,.edit-tools')) event.preventDefault();
  },{passive:false});
  player.addEventListener('selectstart',event=>{
    if (!event.target.closest?.(typing)) event.preventDefault();
  });
  function quiet(view) {
    try {
      const doc = view.document;
      if (!doc.getElementById('ubichi-quiet')) {
        const style = doc.createElement('style');
        style.id = 'ubichi-quiet';
        style.textContent = `:root,:root *{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}:is(${typing}){-webkit-user-select:text!important;user-select:text!important}`;
        doc.head.append(style);
        doc.addEventListener('contextmenu',event=>{ if (!event.target.closest?.(typing)) event.preventDefault(); });
      }
      for (let i = 0; i < view.frames.length; i++) quiet(view.frames[i]);
    } catch {}
  }
  function orient() {
    if (!active) return;
    reset();
    player.classList.toggle('portrait-game',portrait.matches);
    gate.hidden = !portrait.matches;
    pad.hidden = portrait.matches;
    picker.hidden = portrait.matches || !stage.classList.contains('is-ready');
    toggle.hidden = !mobile || picker.hidden;
    if (portrait.matches) {
      editor.close();
      settings(false);
      stopStick();
      frame()?.blur();
    }
    else {
      bar.reveal();
      if (config.visible) show(true);
      resume?.();
      resume = null;
      frame()?.focus();
    }
  }
  portrait.addEventListener('change',orient);
  document.addEventListener('visibilitychange',reset);
  window.addEventListener('blur',reset);
  return {
    ready() {
      if (active) {
        picker.hidden = portrait.matches;
        toggle.hidden = !mobile || portrait.matches;
        editor.restore();
        if (!stick.hidden) show(config.visible);
        if (mobile && !app) quiet(frame()?.contentWindow);
        bar.reveal();
      }
    },
    open(lesson) {
      if (lesson.local) {
        padOnly = true;
        config = {controller:'auto',cursor:100};
        render('Arrows');
        tools();
        controller.enable(true);
        return;
      }
      panel.querySelector('[data-edit]').hidden = !mobile;
      for (const field of [fields.movement,fields.size,fields.opacity]) field.parentElement.hidden = !mobile;
      for (const section of panel.querySelectorAll('details')) section.open = false;
      panel.querySelector('[data-result]').textContent = '';
      active = true;
      app = lesson.app === true;
      player.prepend(gate);
      stage.append(pad);
      const preferred = controlLayout(lesson.id);
      storageKey = 'ubichi:controls:'+lesson.id;
      defaults = {layout:preferred || 'Arrows',movement:['Drive','Race','Rhythm'].includes(preferred) ? 'buttons' : 'stick',autoHide:true,performance:false,controller:'auto',cursor:100,visible:mobile && !!preferred && !nativeTouch.has(lesson.id),size:100,opacity:95,dead:25};
      config = {...defaults, edits:{}};
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey));
        if (saved && Object.hasOwn(layouts,saved.layout)) {
          config.layout = saved.layout;
          if (['stick','buttons'].includes(saved.movement)) config.movement = saved.movement;
          if (typeof saved.visible === 'boolean') config.visible = mobile && saved.visible;
          for (const key of ['performance','autoHide']) if (typeof saved[key] === 'boolean') config[key]=saved[key];
          if (['auto','keys','off'].includes(saved.controller)) config.controller = saved.controller;
          else if (saved.controller === true) config.controller = 'keys';
          if (saved.edits && typeof saved.edits==='object' && !Array.isArray(saved.edits)) config.edits = saved.edits;
          for (const key of ['size','opacity','dead','cursor']) {
            if (Number.isFinite(saved[key])) {
              fields[key].value = saved[key];
              config[key] = fields[key].valueAsNumber;
            }
          }
        }
      } catch {}
      fields.layout.replaceChildren(...Object.keys(layouts).map(name=>new Option(name===defaults.layout ? name+' (default)' : name,name)));
      apply();
      controller.enable(true);
      orient();
      if (portrait.matches) return new Promise(resolve=>{resume=resolve});
    },
    close() {
      active = padOnly = false;
      toggle.hidden = picker.hidden = true;
      editor.close();
      controller.enable(false);
      bar.update(null);
      settings(false);
      stopStick();
      resume?.();
      resume = null;
      player.classList.remove('portrait-game');
      pad.remove();
      gate.remove();
    }
  };
}
