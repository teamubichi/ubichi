import { flushLessonSaves } from './persistence.js';
import { exportLessonSaves, validateLessonSaves } from './backup.js';

export function saveManager(panel, frame, restore) {
  const input = panel.querySelector('[data-file]');
  const status = panel.querySelector('[data-result]');
  const limit = 256 * 1024 * 1024;
  async function run(task) {
    const buttons = panel.querySelectorAll('[data-saves] button');
    buttons.forEach(button => button.disabled = true);
    status.textContent = 'Working…';
    try { status.textContent = await task(); }
    catch (error) { status.textContent = error.message; }
    finally { buttons.forEach(button => button.disabled = false); }
  }
  panel.querySelector('[data-export]').onclick = () => run(async () => {
    const target = frame()?.contentWindow;
    if (!target) throw Error('Open a game first.');
    await flushLessonSaves(target);
    const gameSaves = await exportLessonSaves();
    const file = new Blob([JSON.stringify({format:'ubichi-saves',version:1,gameSaves})],{type:'application/json'});
    if (file.size > limit) throw Error('Backup exceeds 256 MB.');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = 'ubichi-saves-'+new Date().toISOString().slice(0,10)+'.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    return 'Backup prepared.';
  });
  panel.querySelector('[data-import]').onclick = () => input.click();
  input.onchange = () => {
    const file = input.files[0], original = frame();
    input.value = '';
    if (!file) return;
    run(async () => {
      if (file.size > limit) throw Error('Backup exceeds 256 MB.');
      const data = JSON.parse(await file.text());
      if (!(data.format==='ubichi-saves' && data.version===1 || data.format==='ubichi-backup' && data.version===2))
        throw Error('Choose an Ubichi backup.');
      validateLessonSaves(data.gameSaves);
      if (!original || frame() !== original || !confirm('Import saves for all games? This replaces matching saves and restarts the current game.')) return '';
      await restore(data.gameSaves);
      return 'Saves restored.';
    });
  };
}

export function playerBar(player, stage, pad) {
  const bar = player.querySelector('.player-toolbar');
  const handle = document.createElement('button');
  handle.className = 'bar-handle';
  handle.type = 'button';
  handle.setAttribute('aria-label','Show game toolbar');
  handle.hidden = true;
  player.append(handle);
  let timer, auto = false, busy = false;
  function hide() {
    if (!auto || busy || !stage.classList.contains('is-ready') || player.classList.contains('portrait-game')) return;
    if (bar.querySelector(':focus-visible')) return;
    if (pad.querySelector('.pressed') || pad.querySelector('.pad-stick:active')) {
      timer = setTimeout(hide,800);
      return;
    }
    player.classList.add('bar-hidden');
    handle.hidden = false;
  }
  function reveal() {
    clearTimeout(timer);
    player.classList.remove('bar-hidden');
    handle.hidden = true;
    if (auto && !busy) timer = setTimeout(hide,3200);
  }
  handle.onclick = reveal;
  handle.onpointerenter = e => { if (e.pointerType==='mouse') reveal(); };
  bar.addEventListener('pointermove',reveal);
  bar.addEventListener('pointerdown',reveal);
  bar.addEventListener('focusin',reveal);
  bar.addEventListener('focusout',reveal);
  pad.addEventListener('pointerdown',e=>{ if (e.target.closest('.pad-layout')) reveal(); });
  return {
    update(config) {
      auto = !!config?.autoHide;
      player.classList.toggle('auto-bar',auto);
      player.classList.toggle('low-render',!!config?.performance);
      reveal();
    },
    busy(value) { busy=value; reveal(); },
    reveal
  };
}

export function controllerBridge(buttons, press, release, look, status) {
  let raf, enabled = false;
  const down = new Map();
  function clear() {
    for (const id of down.keys()) release(id);
    down.clear();
  }
  function read() {
    try { return Array.from(navigator.getGamepads?.() || []).find(pad=>pad?.connected); }
    catch { return null; }
  }
  function poll() {
    raf = 0;
    if (!enabled || document.hidden) return;
    const gamepad = read();
    if (!gamepad) { clear(); return; }
    const mapping = buttons();
    if (!mapping) clear();
    else {
      const {move,actions,layout} = mapping;
      const pushed = n => gamepad.buttons[n]?.pressed;
      const [x=0,y=0,rx=0,ry=0] = gamepad.axes;
      const keys = new Map();
      function add(name,on) {
        if (on && name && name !== 'Look') keys.set('controller-'+name,name);
      }
      const directions = [x<-.4||pushed(14),y<-.4||pushed(12),y>.4||pushed(13),x>.4||pushed(15)];
      if (layout === 'Drive') {
        add(move[0],directions[0]||pushed(6));
        add(actions[0],directions[3]||pushed(7)||pushed(0));
      } else {
        const arrows = layout==='Rhythm' ? [move[0],actions[0],move[1],actions[1]] : move;
        arrows.forEach((key,i)=>add(key,directions[i]));
        const face = layout==='Rhythm' ? [move[1],actions[1],move[0],actions[0]] : actions;
        face.forEach((key,i)=>add(key,pushed(i)));
        add('Enter',pushed(9));
        add('Escape',pushed(8));
        if (layout==='Shooter') {
          add('Mouse1',pushed(7)); add('Mouse2',pushed(6));
          if (Math.hypot(rx,ry)>.2) look(rx,ry);
        }
      }
      for (const id of down.keys()) if (!keys.has(id)) { release(id); down.delete(id); }
      for (const [id,key] of keys) if (!down.has(id) && press(id,key)) down.set(id,key);
    }
    raf = requestAnimationFrame(poll);
  }
  function sync() {
    cancelAnimationFrame(raf);
    clear();
    const pad = read();
    status.hidden = !pad && !enabled;
    status.textContent = pad ? pad.id.split(' (')[0] : 'Press a controller button to connect';
    if (enabled && pad && !document.hidden) raf = requestAnimationFrame(poll);
  }
  window.addEventListener('gamepadconnected',sync);
  window.addEventListener('gamepaddisconnected',sync);
  document.addEventListener('visibilitychange',sync);
  return value => { enabled=value; sync(); };
}
