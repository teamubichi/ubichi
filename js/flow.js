import { bundles, categories } from './dsc.js';
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const still = () => reduced.matches || root.classList.contains('reduce-motion');
const angle = 62, spacing = .25, gap = .47, depth = 2.4, sink = -.5, mirror = .36, kept = 56;
export function setupCoverFlow(launch, findGame) {
  const stage = document.createElement('section');
  stage.id = 'cover-flow';
  stage.hidden = true;
  stage.setAttribute('aria-label', 'Cover Flow');
  stage.innerHTML = `<div class="cover-deck" aria-hidden="true"></div>
    <div class="covers" dir="ltr" tabindex="0" role="group" aria-roledescription="carousel" aria-label="Games"><div class="cover-rail"></div></div>
    <div class="cover-caption" aria-live="polite"><strong></strong><span></span></div>
    <button class="cover-play" aria-label="Play"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 2.5v19L21.5 12z"/></svg></button>
    <button class="cover-info" aria-label="Similar games" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm0 1.8a9.2 9.2 0 1 1 0 18.4 9.2 9.2 0 0 1 0-18.4zM12.6 5.6a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2zM9.4 10.2v1l1.3.3v5.6l-1.3.3v1h5.2v-1l-1.3-.3v-6.9z"/></svg></button>
    <div class="cover-back" hidden><header><strong></strong><span></span></header><ol></ol></div>`;
  document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
    <linearGradient id="ios-tab" x2="0" y2="1"><stop stop-color="#9d9d9d"/><stop offset="1" stop-color="#595959"/></linearGradient>
    <linearGradient id="ios-tab-on" x2="0" y2="1"><stop stop-color="#cfdcef"/><stop offset=".47" stop-color="#6cb1ec"/><stop offset=".49" stop-color="#009ffb"/><stop offset="1" stop-color="#17d7ff"/></linearGradient></svg>`);
  const covers = stage.querySelector('.covers');
  const rail = stage.querySelector('.cover-rail');
  const deck = stage.querySelector('.cover-deck');
  const [title, subtitle] = [...stage.querySelectorAll('.cover-caption > *')].map(line => line.appendChild(new Text(' ')));
  const info = stage.querySelector('.cover-info');
  const back = stage.querySelector('.cover-back');
  const prints = new Map(), failed = new Set();
  let slots = [], games = [], key = '', current = 0, aim, drag, dragged = false, turning, loading = 0;
  let size = 0, unit = 1, reach = 0, sharp = 0, left = '', right = '';
  const clamp = index => Math.max(0, Math.min(games.length - 1, index));
  function draw(canvas, art) {
    const context = canvas.getContext('2d', { alpha: false }), fold = canvas.width, end = canvas.height;
    context.fillStyle = '#000';
    context.fillRect(0, 0, fold, end);
    const paint = () => {
      if (!art) {
        const shade = context.createLinearGradient(0, 0, 0, fold);
        shade.addColorStop(0, '#4a4a4a');
        shade.addColorStop(1, '#1c1c1c');
        context.fillStyle = shade;
        return context.fillRect(0, 0, fold, fold);
      }
      const side = Math.min(art.naturalWidth, art.naturalHeight);
      context.imageSmoothingQuality = 'medium';
      context.drawImage(art, (art.naturalWidth - side) / 2, (art.naturalHeight - side) / 2, side, side, 0, 0, fold, fold);
    };
    paint();
    context.setTransform(1, 0, 0, -1, 0, fold * 2 + 1);
    paint();
    context.setTransform(1, 0, 0, 1, 0, 0);
    const fade = context.createLinearGradient(0, fold, 0, end);
    fade.addColorStop(0, '#0000009e');
    fade.addColorStop(1, '#000');
    context.fillStyle = fade;
    context.fillRect(0, fold, fold, end - fold);
  }
  function show(slot) {
    const print = prints.get(slot.game.id);
    slot.ready = Boolean(print);
    if (print) slot.getContext('2d', { alpha: false }).drawImage(print, 0, 0);
    else draw(slot);
  }
  function load() {
    while (loading < 2) {
      let next, near = Infinity;
      for (const slot of slots) {
        const away = Math.abs(slot.index - current);
        if (slot.game?.cover && !slot.ready && !failed.has(slot.game.id) && away < near) { near = away; next = slot.game; }
      }
      if (!next) return;
      const { id, cover } = next, art = new Image(), print = document.createElement('canvas');
      print.width = sharp;
      print.height = Math.round(sharp * (1 + mirror));
      failed.add(id);
      loading++;
      art.src = cover;
      art.decode().then(() => {
        if (print.width === sharp) {
          draw(print, art);
          prints.set(id, print);
          for (const slot of slots) if (slot.game?.id === id) show(slot);
          for (const old of prints.keys()) {
            if (prints.size <= kept) break;
            if (!slots.some(slot => slot.game?.id === old)) prints.delete(old);
          }
        }
        failed.delete(id);
      }, () => {}).then(() => { loading--; load(); });
    }
  }
  function pose() {
    if (!size || !games.length) return;
    const position = covers.scrollLeft / unit, middle = clamp(Math.round(position));
    let fresh = false;
    for (let step = -reach; step <= reach; step++) {
      const index = middle + step, slot = slots[(index + slots.length) % slots.length], game = games[index];
      if (slot.game !== game) {
        if (!game !== !slot.game) slot.style.visibility = game ? '' : 'hidden';
        slot.game = game;
        if (game) { show(slot); fresh = true; }
      }
      slot.index = index;
      if (!game) continue;
      const offset = index - position, turn = Math.max(-1, Math.min(1, offset)), x = (offset * unit + turn * gap * size).toFixed(1);
      slot.style.transform = `translate3d(${x}px,0,0) ${turn === -1 ? left : turn === 1 ? right : tilt(turn)}`;
      const order = step < 0 ? index : step ? games.length - index : games.length + 1;
      if (slot.order !== order) slot.style.zIndex = slot.order = order;
    }
    if (fresh) load();
  }
  const tilt = turn => `perspective(${depth * size}px) translateZ(${(sink * size * Math.abs(turn)).toFixed(1)}px) rotateY(${(-angle * turn).toFixed(2)}deg)`;
  function describe() {
    const game = games[current];
    if (!game) return;
    title.data = game.name;
    subtitle.data = categories(game.id).slice(0, 2).join(', ') || ' ';
  }
  function go(index, smooth = true) {
    aim = clamp(index);
    covers.scrollTo({ left: aim * unit, behavior: smooth && !still() ? 'smooth' : 'instant' });
  }
  function build() {
    slots = Array.from({ length: reach * 2 + 1 }, () => {
      const slot = document.createElement('canvas');
      slot.width = sharp;
      slot.height = Math.round(sharp * (1 + mirror));
      slot.style.visibility = 'hidden';
      return slot;
    });
    deck.replaceChildren(...slots);
  }
  function settle() {
    if (!covers.clientWidth || !games.length) return;
    const wide = deck.offsetWidth, detail = Math.min(512, Math.round(wide * Math.min(devicePixelRatio, 1.5)));
    size = wide;
    unit = Math.round(size * spacing);
    const span = Math.ceil((covers.clientWidth / 2 - size * .2) / unit);
    if (detail !== sharp) { prints.clear(); failed.clear(); }
    if (detail !== sharp || span !== reach) {
      sharp = detail;
      reach = span;
      build();
    }
    left = tilt(-1);
    right = tilt(1);
    rail.style.setProperty('--step', unit + 'px');
    covers.scrollTo({ left: current * unit, behavior: 'instant' });
    pose();
  }
  function related(game) {
    const group = bundles.find(bundle => bundle.games.includes(game.id));
    const genre = categories(game.id)[0];
    const list = group ? group.games.map(findGame).filter(Boolean) : games.filter(other => categories(other.id).includes(genre));
    return { name: group?.name || genre || '', list: [game, ...list.filter(other => other.id !== game.id)].slice(0, 20) };
  }
  function flip(open) {
    if (open === !back.hidden || turning) return;
    const cover = slots.find(slot => slot.index === current && slot.game);
    info.setAttribute('aria-expanded', String(open));
    stage.classList.toggle('is-flipped', open);
    if (open) {
      const { name, list } = related(games[current]);
      back.querySelector('strong').textContent = games[current].name;
      back.querySelector('header span').textContent = name;
      back.querySelector('ol').replaceChildren(...list.map(game => {
        const row = document.createElement('li'), button = document.createElement('button');
        button.textContent = game.name;
        button.onclick = () => launch(game);
        row.append(button);
        return row;
      }));
      back.hidden = false;
      back.querySelector('ol').scrollTop = 0;
    }
    const done = () => {
      turning = undefined;
      cover?.classList.toggle('is-turned', open);
      if (!open) back.hidden = true;
      else back.querySelector('button').focus({ preventScroll: true });
    };
    if (still() || !cover) return done();
    cover.classList.remove('is-turned');
    const options = { duration: 400, easing: 'cubic-bezier(.4, 0, .3, 1)', direction: open ? 'normal' : 'reverse', fill: 'both' };
    const scale = size / back.offsetWidth;
    const front = cover.animate([{ transform: 'perspective(900px) rotateY(0) scale(1)' }, { transform: `perspective(900px) rotateY(180deg) scale(${1 / scale})` }], options);
    turning = back.animate([{ transform: `perspective(900px) rotateY(-180deg) scale(${scale})` }, { transform: 'perspective(900px) rotateY(0) scale(1)' }], options);
    turning.finished.then(() => { front.cancel(); turning.cancel(); done(); }, done);
  }
  covers.addEventListener('scroll', () => {
    if (!covers.clientWidth || !size) return;
    pose();
    const next = clamp(Math.round(covers.scrollLeft / unit));
    if (next === current) return;
    current = next;
    describe();
  }, { passive: true });
  covers.addEventListener('scrollend', () => {
    aim = undefined;
    if (!drag) covers.classList.remove('is-dragging');
  });
  covers.addEventListener('click', event => {
    if (dragged) return;
    if (!back.hidden) return flip(false);
    const hit = document.elementsFromPoint(event.clientX, event.clientY).find(element => element.parentElement === deck);
    if (hit) hit.index === current ? launch(games[current]) : go(hit.index);
  });
  covers.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey || !back.hidden) return;
    const from = aim ?? current;
    const target = { ArrowLeft: from - 1, ArrowRight: from + 1, PageUp: from - 8, PageDown: from + 8, Home: 0, End: games.length - 1 }[event.key];
    if (target !== undefined) { event.preventDefault(); go(target); }
    else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); launch(games[current]); }
  });
  covers.addEventListener('pointerdown', event => {
    dragged = false;
    if (!back.hidden || event.pointerType !== 'mouse' || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, left: covers.scrollLeft, last: event.clientX, time: event.timeStamp, speed: 0 };
  });
  covers.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    if (!dragged) {
      if (Math.abs(event.clientX - drag.x) < 5) return;
      dragged = true;
      covers.classList.add('is-dragging');
      covers.setPointerCapture(event.pointerId);
    }
    const elapsed = Math.max(1, event.timeStamp - drag.time);
    drag.speed = drag.speed * .6 + (event.clientX - drag.last) / elapsed * .4;
    drag.last = event.clientX;
    drag.time = event.timeStamp;
    covers.scrollLeft = drag.left - (event.clientX - drag.x);
  });
  for (const type of ['pointerup', 'pointercancel']) covers.addEventListener(type, event => {
    if (event.pointerId !== drag?.id) return;
    const speed = event.timeStamp - drag.time > 80 ? 0 : drag.speed;
    drag = undefined;
    if (!dragged) return;
    const target = clamp(Math.round((covers.scrollLeft - speed * 260) / unit));
    if (Math.abs(target * unit - covers.scrollLeft) < 1) covers.classList.remove('is-dragging');
    go(target);
  });
  stage.querySelector('.cover-play').onclick = () => launch(games[current]);
  info.onclick = () => flip(back.hidden);
  stage.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || back.hidden) return;
    event.preventDefault();
    flip(false);
    info.focus({ preventScroll: true });
  });
  new ResizeObserver(settle).observe(covers);
  return {
    stage,
    render(list, recent) {
      const active = root.dataset.theme === 'coverflow' && list.length > 0;
      stage.hidden = !active;
      const next = active ? list.map(game => game.id).join(' ') : '';
      if (next === key) return;
      const playing = games[current]?.id || [...recent].sort((a, b) => b[1] - a[1])[0]?.[0];
      key = next;
      games = active ? list : [];
      back.hidden = true;
      stage.classList.remove('is-flipped');
      info.setAttribute('aria-expanded', 'false');
      for (const slot of slots) slot.classList.remove('is-turned');
      if (!active) {
        prints.clear();
        deck.replaceChildren();
        slots = [];
        reach = 0;
      }
      rail.innerHTML = '<i></i>'.repeat(games.length);
      const found = games.findIndex(game => game.id === playing);
      current = found < 0 ? Math.min(6, Math.floor(games.length / 2)) : found;
      aim = undefined;
      describe();
      settle();
    },
  };
}
