const phone = matchMedia('(pointer: coarse), (hover: none) and (max-width: 1024px)');
const root = document.documentElement;
const surfaces = '.site-nav,.search-field,.lesson-filters,.settings-panel > .settings-block,.settings-pair > .settings-block,.compact-track .lesson-card,#collections-grid .collection-card';
let stop;

function mount() {
  const layers = new Map();
  const visible = new Set();
  const cards = new Set();
  const source = document.createElement('canvas');
  const ctx = source.getContext('2d');
  if (!ctx) return;
  const events = new AbortController();
  const signal = events.signal;
  let frame = 0;
  function schedule() {
    if (!frame && !document.hidden && root.dataset.page !== 'lesson') frame = requestAnimationFrame(paint);
  }
  const observer = new IntersectionObserver(entries => {
    for (const {target,isIntersecting} of entries) {
      const set = layers.has(target) ? visible : cards;
      if (isIntersecting) set.add(target);
      else {
        set.delete(target);
        const canvas = layers.get(target);
        if (canvas) canvas.width = canvas.height = 0;
      }
    }
    schedule();
  });
  const resize = new ResizeObserver(schedule);
  function collect(node) {
    if (!(node instanceof Element)) return;
    if (node.matches('.lesson-art img')) observer.observe(node);
    for (const img of node.querySelectorAll('.lesson-art img')) observer.observe(img);
    for (const el of node.querySelectorAll(surfaces)) attach(el);
    if (node.matches(surfaces)) attach(node);
  }
  function attach(el) {
    if (layers.has(el)) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'phone-lens';
    canvas.setAttribute('aria-hidden','true');
    layers.set(el,canvas);
    el.append(canvas);
    observer.observe(el);
    resize.observe(el);
  }
  function remove(el) {
    visible.delete(el);
    resize.unobserve(el);
    observer.unobserve(el);
    layers.get(el)?.remove();
    layers.delete(el);
  }
  const changes = new MutationObserver(records => {
    if (!records.some(record => [...record.addedNodes,...record.removedNodes].some(node=>node.nodeType === 1))) return;
    for (const record of records) {
      for (const node of record.addedNodes) collect(node);
    }
    for (const el of layers.keys()) if (!el.isConnected) remove(el);
    for (const img of cards) if (!img.isConnected) cards.delete(img);
    schedule();
  });
  const page = new MutationObserver(schedule);
  function paint() {
    frame = 0;
    if (document.hidden || root.dataset.page === 'lesson') return;
    const theme = getComputedStyle(root);
    const ink = theme.getPropertyValue('--text').trim();
    const dots = !root.classList.contains('no-dots');
    const images = [];
    for (const img of cards) {
      if (!img.naturalWidth || img.hidden) continue;
      const rect = img.getBoundingClientRect();
      if (rect.bottom < innerHeight - 130) continue;
      images.push({img,rect});
    }
    const bounds = [...visible].map(el=>[el,el.getBoundingClientRect(),parseFloat(getComputedStyle(el).borderTopLeftRadius)]);
    for (const [el,rect,radius] of bounds) {
      const canvas = layers.get(el);
      const w = Math.round(rect.width), h = Math.round(rect.height);
      if (!canvas || !w || !h) continue;
      const nav = el.classList.contains('site-nav');
      const scale = Math.min(devicePixelRatio,nav ? 2 : 1.5,Math.sqrt(420000/(w*h)));
      const width = Math.round(w*scale), height = Math.round(h*scale);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const out = canvas.getContext('2d');
      out.setTransform(width/w,0,0,height/h,0,0);
      out.clearRect(0,0,w,h);
      const radiusPx = Math.min(w/2,h/2,radius || 0);
      if (dots) drawDots(out,rect,radiusPx,ink);
      if (!nav || !images.length) continue;
      if (source.width !== w || source.height !== h) {
        source.width = w;
        source.height = h;
      }
      ctx.clearRect(0,0,w,h);
      let painted = false;
      for (const {img,rect:box} of images) {
        if (box.bottom <= rect.top || box.top >= rect.bottom || !box.width) continue;
        const x = box.left-rect.left, y = box.top-rect.top;
        const zoom = Math.max(box.width/img.naturalWidth,box.height/img.naturalHeight);
        const iw = img.naturalWidth*zoom, ih = img.naturalHeight*zoom;
        ctx.save();
        rounded(ctx,x,y,box.width,box.height,20);
        ctx.clip();
        ctx.drawImage(img,x+(box.width-iw)/2,y+(box.height-ih)/2,iw,ih);
        ctx.restore();
        painted = true;
      }
      if (!painted) continue;
      // Nested lens sections bend the image more sharply near the rim.
      for (let edge=0;edge<=12;edge+=1.5) {
        const bend = (1-edge/12)**2;
        const dx = 3+17*bend, dy = 1+12*bend;
        out.save();
        rounded(out,edge,edge,w-2*edge,h-2*edge,radiusPx-edge);
        out.clip();
        out.clearRect(0,0,w,h);
        out.globalAlpha = .32 + .18*bend;
        out.drawImage(source,-dx,-dy,w+2*dx,h+2*dy);
        out.restore();
      }
    }
  }
  collect(document.body);
  changes.observe(document.body,{childList:true,subtree:true});
  page.observe(root,{attributes:true,attributeFilter:['data-page','class','data-theme']});
  document.addEventListener('scroll',schedule,{capture:true,passive:true,signal});
  document.addEventListener('load',schedule,{capture:true,signal});
  document.addEventListener('visibilitychange',schedule,{signal});
  document.addEventListener('transitionend',schedule,{signal});
  window.addEventListener('resize',schedule,{signal});
  window.addEventListener('ubichi:settings-change',schedule,{signal});
  return () => {
    events.abort();
    cancelAnimationFrame(frame);
    changes.disconnect();
    page.disconnect();
    resize.disconnect();
    observer.disconnect();
    for (const canvas of layers.values()) canvas.remove();
  };
}

function rounded(ctx,x,y,w,h,r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x,y,w,h,Math.max(0,r));
  else ctx.rect(x,y,w,h);
}
function drawDots(ctx,rect,r,ink) {
  const {width:w,height:h,left,top} = rect;
  ctx.fillStyle = ink;
  ctx.globalAlpha = .15;
  for (let y=14-top%28-28;y<h+8;y+=28) {
    for (let x=14-left%28-28;x<w+8;x+=28) {
      const dx = x-Math.max(r,Math.min(w-r,x));
      const dy = y-Math.max(r,Math.min(h-r,y));
      const distance = Math.hypot(dx,dy);
      const depth = r-distance;
      if (depth < 0) continue;
      const bend = distance ? Math.min(1,Math.max(0,1-depth/16))**2 : 0;
      const shift = Math.min(depth*.78,10*bend)/(distance||1);
      ctx.beginPath();
      ctx.ellipse(x+dx*shift,y+dy*shift,1+1.9*bend,1,Math.atan2(dy,dx),0,Math.PI*2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function sync() {
  if (phone.matches && root.classList.contains('liquid-glass') && root.dataset.theme !== 'windows7') {
    stop ||= mount();
  } else {
    stop?.();
    stop = null;
  }
}
phone.addEventListener('change',sync);
window.addEventListener('ubichi:settings-change',sync);
sync();
