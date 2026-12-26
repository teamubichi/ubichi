export function controlEditor(pad, icon, getConfig, save, finish) {
  const tools = document.createElement('section');
  tools.className = 'edit-tools';
  tools.hidden = true;
  tools.innerHTML = `<select aria-label="Assigned key"></select>
    <input type="range" min="85" max="150" step="5" aria-label="Button size">
    <button type="button" aria-label="Reset layout">${icon('refresh')}</button>
    <button type="button" aria-label="Finish editing">${icon('check')}</button>`;
  pad.append(tools);
  const [select,size,reset,done] = tools.children;
  const keys = ['ArrowLeft','ArrowUp','ArrowDown','ArrowRight','Space','Enter','Shift','Control','Escape','Tab','Mouse1','Mouse2','Mouse3','Look',...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'];
  select.replaceChildren(...keys.map(key=>new Option(key,key)));
  let selected, drag;
  function positions() {
    const config = getConfig();
    return config.edits[config.layout] ||= {};
  }
  function bind(button) {
    const item = positions()[button.dataset.binding];
    const key = keys.includes(item?.key) ? item.key : button.dataset.binding;
    button.dataset.key = key;
    button.setAttribute('aria-label',button.dataset.action+' ('+key+')');
  }
  function place(button, rect) {
    const item = positions()[button.dataset.binding];
    const scale = Math.max(44/button.offsetWidth,44/button.offsetHeight,(item?.size||100)/100);
    button.style.transform = '';
    const base = button.getBoundingClientRect();
    const hw = base.width*scale/2, hh = base.height*scale/2;
    const bx = base.left-rect.left+base.width/2, by = base.top-rect.top+base.height/2;
    const x = Math.max(hw,Math.min(rect.width-hw,item?.x == null ? bx : item.x*rect.width));
    const y = Math.max(hh,Math.min(rect.height-hh,item?.y == null ? by : item.y*rect.height));
    button.style.transform = `translate(${x-bx}px,${y-by}px) scale(${scale})`;
  }
  function restore() {
    if (!pad.isConnected) return;
    const rect = pad.getBoundingClientRect();
    for (const button of pad.querySelectorAll('[data-binding]')) {
      bind(button);
      if (!button.offsetWidth) continue;
      if (positions()[button.dataset.binding]) place(button,rect);
      else button.style.transform = '';
    }
  }
  function choose(button) {
    selected?.classList.remove('chosen');
    selected = button;
    selected.classList.add('chosen');
    select.value = selected.dataset.key;
    size.value = positions()[selected.dataset.binding]?.size || 100;
  }
  function change(patch) {
    const id = selected.dataset.binding;
    positions()[id] = {...positions()[id],...patch};
    bind(selected);
    place(selected,pad.getBoundingClientRect());
  }
  select.onchange = () => { change({key:select.value}); save(); };
  size.oninput = () => change({size:size.valueAsNumber});
  size.onchange = save;
  reset.onclick = () => { getConfig().edits[getConfig().layout]={}; restore(); choose(selected); save(); };
  function close() {
    if (tools.hidden) return;
    selected?.classList.remove('chosen');
    selected = drag = null;
    tools.hidden = true;
    pad.classList.remove('editing');
    save();
  }
  done.onclick = () => { close(); finish(); };
  pad.addEventListener('pointerdown',event=>{
    if (tools.hidden) return;
    const button = event.target.closest('[data-binding]');
    if (!button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (drag) return;
    choose(button);
    const rect = button.getBoundingClientRect();
    drag = {id:event.pointerId,dx:rect.left+rect.width/2-event.clientX,dy:rect.top+rect.height/2-event.clientY};
    button.setPointerCapture(event.pointerId);
  },true);
  pad.addEventListener('pointermove',event=>{
    if (drag?.id !== event.pointerId) return;
    const r = pad.getBoundingClientRect();
    const minY = tools.getBoundingClientRect().bottom-r.top+selected.offsetHeight/2+6;
    change({x:Math.max(0,Math.min(1,(event.clientX+drag.dx-r.left)/r.width)),
      y:Math.min(1,Math.max(minY,event.clientY+drag.dy-r.top)/r.height)});
  });
  pad.addEventListener('lostpointercapture',event=>{
    if (drag?.id === event.pointerId) { drag=null; save(); }
  });
  new ResizeObserver(restore).observe(pad);
  return {
    restore,close,
    open() {
      tools.hidden = false;
      pad.classList.add('editing');
      restore();
      choose(pad.querySelector('[data-binding]'));
    }
  };
}
