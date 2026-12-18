function setupDialogFrame(dialog) {
  const heading = dialog.querySelector("h2");
  heading.onpointerdown = event => {
    if (document.documentElement.dataset.theme !== 'windows7' || event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    const rect = dialog.getBoundingClientRect();
    heading.setPointerCapture(event.pointerId);
    heading.onpointermove = move => {
      if (move.pointerId !== event.pointerId) return;
      const x = Math.max(0, Math.min(innerWidth - rect.width, rect.left + move.clientX - event.clientX));
      const y = Math.max(0, Math.min(innerHeight - rect.height, rect.top + move.clientY - event.clientY));
      dialog.style.margin = '0';
      dialog.style.inset = y + 'px auto auto ' + x + 'px';
    };
    heading.onlostpointercapture = () => { heading.onpointermove = null; };
  };
  dialog.addEventListener('close', () => {
    dialog.style.removeProperty('margin');
    dialog.style.removeProperty('inset');
  });
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'aero-close';
  close.setAttribute('aria-label', 'Close');
  close.textContent = '×';
  close.onclick = () => dialog.close();
  dialog.append(close);
}

export function setupToolbar(target, openPage) {
  const key = 'ubichi:science-bookmarks';
  const icons = '../assets/symbols.svg?v=bookmarks-4#';
  const bar = target.querySelector('.bookmark-bar');
  const strip = target.querySelector('.bookmark-strip');
  const back = target.querySelector('.folder-back');
  const trigger = target.querySelector('#science-bookmarks');
  const menu = target.querySelector('.bookmark-menu');
  const renameDialog = target.querySelector('dialog');
  const form = renameDialog.querySelector('form');
  const heading = form.querySelector('h2');
  document.querySelectorAll('dialog.bookmark-rename').forEach(setupDialogFrame);
  const fields = form.elements;
  const errorBox = form.querySelector('[role=alert]');
  const action = name => menu.querySelector('[data-action="' + name + '"]');
  let current = '', title = '', favicon = '', loadingIcon = '', selected = '', active = '', mode;
  let bookmarks = readBookmarks(), folder, gesture, holdTimer, frame, suppressClick = false;
  function webAddress(value) {
    try {
      const url = new URL(value);
      return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
    } catch { return ''; }
  }
  function setBookmarkPage(url, name, icon = '') {
    current = webAddress(url);
    title = name?.trim() || (current && new URL(current).host);
    favicon = icon;
    updateTrigger();
    if (current && icon && bookmarks.some(item => item.url === current)) cacheIcon(current, title, icon);
  }
  async function cacheIcon(url, name, src) {
    if (!src || loadingIcon === url) return;
    loadingIcon = url;
    try {
      const image = new Image();
      image.referrerPolicy = 'no-referrer';
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 32;
      canvas.getContext('2d').drawImage(image, 0, 0, 32, 32);
      const list = readBookmarks();
      const item = list.find(entry => entry.url === url);
      if (!item) return;
      item.icon = canvas.toDataURL();
      if (!item.renamed) item.title = name;
      localStorage.setItem(key, JSON.stringify(list));
      bookmarks = list;
      render();
    } catch {} finally {
      if (loadingIcon === url) loadingIcon = '';
    }
  }
  function readBookmarks() {
    try {
      const list = JSON.parse(localStorage.getItem(key) || '[]');
      return list.filter(item => typeof item?.title === 'string' && item.url &&
        (item.folder ? /^folder:[a-f0-9-]+$/.test(item.url) : webAddress(item.url) === item.url));
    } catch { return []; }
  }
  function toggle(url) {
    if (!url) return;
    const list = readBookmarks();
    const next = list.some(item => item.url === url)
      ? list.filter(item => item.url !== url)
      : [{ url, title, parent: folder?.url || '' }, ...list];
    if (save(next) && next.length > list.length) cacheIcon(url, title, favicon);
  }
  function save(next) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      bookmarks = next;
      render();
      return true;
    } catch { report('Could not save bookmarks on this device.');; }
  }

  function report(message) {
    if (!renameDialog.open) return window.ubichiPreferences.showNotice(message);
    errorBox.textContent = message;
    errorBox.hidden = false;
  }
  function updateTrigger() {
    const saved = bookmarks.some(item => item.url === current);
    trigger.querySelector('use').setAttribute('href', icons + (saved ? 'bookmark_added' : 'bookmark'));
    trigger.classList.toggle('saved', saved);
    trigger.title = trigger.ariaLabel = current ? (saved ? 'Edit bookmark' : 'Bookmark this page') : 'Bookmarks';
  }
  function render() {
    updateTrigger();
    folder = bookmarks.find(item => item.folder && item.url === active);
    if (!folder) active = '';
    back.hidden = !folder;
    back.querySelector('span').textContent = folder?.title || '';
    const rows = document.createDocumentFragment();
    for (const item of bookmarks) {
      if ((item.parent || '') !== active) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.title = item.folder ? item.title : item.title + '\n' + item.url;
      let icon;
      if (item.folder) icon = action('folder').querySelector('svg').cloneNode(true);
      else if (typeof item.icon === 'string' && item.icon.startsWith('data:image/png;base64,')) {
        icon = new Image();
        icon.src = item.icon;
        icon.alt = '';
        icon.draggable = false;
      } else {
        icon = document.createElement('span');
        icon.textContent = new URL(item.url).hostname.replace(/^www\./,'')[0].toUpperCase();
      }
      icon.classList.add('bookmark-icon');
      icon.setAttribute('aria-hidden','true');
      const label = document.createElement('span');
      label.className = 'bookmark-name';
      label.textContent = item.title || new URL(item.url).host;
      button.append(icon, label);
      button.oncontextmenu = event => { event.stopPropagation(); context(event, item); };
      button.onpointerdown = event => start(event, item);
      button.onpointermove = move;
      button.onpointerup = button.onpointercancel = button.onlostpointercapture = finish;
      button.onclick = event => {
        if (suppressClick && event.detail) return;
        if (!item.folder) return openPage(item.url);
        active = item.url;
        render();
        bar.scrollLeft = 0;
      };
      rows.append(button);
    }
    bar.replaceChildren(rows);
  }
  back.onclick = () => { active = ''; render(); };
  function showMenu(item, x, y) {
    selected = item?.url || '';
    menu.querySelector('.bookmark-edit').hidden = !item;
    action('move').hidden = !!item?.folder || !bookmarks.some(entry => entry.folder);
    action('folder').hidden = !!folder;
    action('current').hidden = !!item || !current;
    const saved = bookmarks.some(entry => entry.url === current);
    action('current').querySelector('span').textContent = saved ? 'Remove bookmark' : 'Bookmark this page';
    action('current').querySelector('use').setAttribute('href', icons + (saved ? 'bookmark_remove' : 'bookmark_add'));
    menu.showPopover();
    menu.style.left = Math.max(4, Math.min(x, innerWidth - menu.offsetWidth - 4)) + 'px';
    menu.style.top = Math.max(4, Math.min(y, innerHeight - menu.offsetHeight - 4)) + 'px';
  }
  function context(event, item) {
    event.preventDefault();
    if (gesture?.moved) return;
    const box = event.currentTarget.getBoundingClientRect();
    const keyboard = !event.clientX && !event.clientY;
    showMenu(item, keyboard ? box.left : event.clientX, keyboard ? box.bottom : event.clientY);
  }
  strip.oncontextmenu = trigger.oncontextmenu = event => context(event);
  let emptyHold;
  bar.addEventListener('pointerdown', event => {
    if (event.target !== bar || !event.isPrimary || event.pointerType === 'mouse') return;
    emptyHold = setTimeout(() => showMenu(null, event.clientX, event.clientY + 8), 450);
  });
  for (const type of ['pointerup', 'pointercancel', 'pointermove', 'contextmenu'])
    bar.addEventListener(type, () => clearTimeout(emptyHold));
  trigger.onclick = () => {
    const box = trigger.getBoundingClientRect();
    if (!current) return showMenu(null,box.left,box.bottom);
    const existing = bookmarks.find(item => item.url === current);
    if (!existing) return toggle(current);
    showMenu(existing,box.left,box.bottom);
  };
  menu.onclick = event => {
    const name = event.target.closest('button')?.dataset.action;
    if (!name) return;
    menu.hidePopover();
    if (name === 'current') return toggle(current);
    if (name === 'remove') return remove();
    mode = name;
    const item = bookmarks.find(entry => entry.url === selected);
    const folders = bookmarks.filter(entry => entry.folder);
    heading.textContent = {site:'Add bookmark',folder:'New folder',rename:'Rename',move:'Move bookmark'}[mode];
    fields.label.value = mode === 'rename' ? item.title : '';
    fields.label.required = mode === 'rename' || mode === 'folder';
    fields.label.parentElement.hidden = mode === 'move';
    fields.address.value = '';
    fields.address.required = mode === 'site';
    fields.address.parentElement.hidden = mode !== 'site';
    fields.destination.parentElement.hidden = mode !== 'move' && !(mode === 'site' && folders.length);
    fields.destination.replaceChildren(new Option('Bookmarks bar',''), ...folders.map(entry => new Option(entry.title,entry.url)));
    fields.destination.value = mode === 'move' ? item.parent || '' : active;
    errorBox.hidden = true;
    renameDialog.showModal();
    if (mode === 'move') fields.destination.focus();
    else fields.label.select();
  };
  form.querySelector('[type=button]').onclick = () => renameDialog.close();
  form.onsubmit = submit;
  function submit(event) {
    event.preventDefault();
    const next = readBookmarks();
    const name = fields.label.value.trim(), destination = fields.destination.value;
    if (mode === 'site') {
      const value = fields.address.value.trim();
      const url = webAddress(/^[a-z]+:\/\//i.test(value) ? value : 'https://' + value);
      if (!url) { return report('Enter a valid website address.'); }
      if (next.some(item => item.url === url)) { return report('This site is already bookmarked.'); }
      next.push({ url, title: name || new URL(url).host, renamed: !!name, parent: destination });
    } else if (mode === 'folder') {
      if (!name) return;
      next.push({ folder: true, url: 'folder:' + crypto.randomUUID(), title: name });
    } else {
      const item = next.find(entry => entry.url === selected);
      if (!item) return;
      if (mode === 'move') item.parent = destination;
      else if (name) { item.title = name; item.renamed = true; }
      else return;
    }
    if (save(next)) renameDialog.close();
  }
  function remove() {
    const next = readBookmarks().filter(item => item.url !== selected);
    for (const item of next) if (item.parent === selected) item.parent = '';
    save(next);
  }
  function start(event, item) {
    if (!event.isPrimary || gesture) return;
    suppressClick = false;
    if (event.button !== 0) return;
    const button = event.currentTarget;
    const touch = event.pointerType !== 'mouse';
    gesture = { button, item, touch, id: event.pointerId, start: event.clientX, x: event.clientX,
      y: event.clientY, scroll: bar.scrollLeft, ready: !touch };
    button.setPointerCapture(event.pointerId);
    if (touch) holdTimer = setTimeout(() => {
      gesture.ready = true;
      suppressClick = true;
      showMenu(item, gesture.x, gesture.y + 12);
    }, 450);
  }
  function paint() {
    frame = 0;
    const g = gesture;
    const bounds = bar.getBoundingClientRect();
    const speed = g.x < bounds.left + 24 ? -6 : g.x > bounds.right - 24 ? 6 : 0;
    const before = bar.scrollLeft;
    if (speed) bar.scrollLeft += speed;
    const delta = Math.max(bounds.left - g.start, Math.min(bounds.right - g.start, g.x - g.start)) + bar.scrollLeft - g.scroll;
    g.button.style.transform = 'translateX(' + delta + 'px)';
    const rtl = getComputedStyle(bar).direction === 'rtl';
    let index = 0;
    for (const button of bar.children) {
      if (button === g.button) continue;
      const rect = button.getBoundingClientRect();
      if (rtl ? g.x < rect.left + rect.width / 2 : g.x > rect.left + rect.width / 2) index++;
    }
    g.index = index;
    const other = [...bar.children].filter(node => node !== g.button);
    const marker = other[index] || other.at(-1);
    g.marker?.classList.remove('drop-before', 'drop-after');
    marker?.classList.add(other[index] ? 'drop-before' : 'drop-after');
    g.marker = marker;
    if (before !== bar.scrollLeft) frame = requestAnimationFrame(paint);
  }
  function move(event) {
    const g = gesture;
    if (g?.id !== event.pointerId) return;
    g.x = event.clientX;
    if (!g.moved && Math.abs(g.x - g.start) < 6) return;
    clearTimeout(holdTimer);
    suppressClick = true;
    if (!g.ready) {
      bar.scrollLeft = g.scroll + g.start - g.x;
      return;
    }
    if (!g.moved) {
      menu.hidePopover();
      g.moved = true;
      g.button.classList.add('bookmark-dragging');
    }
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function finish(event) {
    const g = gesture;
    if (!g || (event.pointerId != null && event.pointerId !== g.id)) return;
    if (g.moved && event.type === 'pointerup' && frame) {
      cancelAnimationFrame(frame);
      paint();
    }
    clearTimeout(holdTimer);
    cancelAnimationFrame(frame);
    frame = 0;
    gesture = undefined;
    if (!g.moved) return;
    g.button.style.removeProperty('transform');
    g.button.classList.remove('bookmark-dragging');
    g.marker?.classList.remove('drop-before', 'drop-after');
    if (event.type !== 'pointerup' || g.index == null) return;
    const next = readBookmarks();
    const from = next.findIndex(item => item.url === g.item.url);
    if (from < 0) return;
    const [moved] = next.splice(from, 1);
    const siblings = next.filter(item => (item.parent || '') === (moved.parent || ''));
    const before = siblings[g.index];
    next.splice(before ? next.indexOf(before) : next.length, 0, moved);
    save(next);
  }

  window.addEventListener('blur', finish);
  window.addEventListener('storage', event => {
    if (event.key && event.key !== key) return;
    finish(event);
    bookmarks = readBookmarks();
    render();
  });
  render();
  return { setBookmarkPage };
}
