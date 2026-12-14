const zoomKey = 'ubichi:page-zoom';
const zoomSteps = [75, 90, 100, 110, 125, 150];
function webURL(value) {
  if (typeof value !== 'string' || value.length > 4096) return '';
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}
export function normalizeZoom(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).slice(-100).filter(([site, zoom]) => {
    const url = webURL(site);
    return url && new URL(url).origin === site && zoomSteps.includes(zoom);
  }));
}
export function setupStudyTools({ frame }) {
  const { readStorage, saveStorage } = window.ubichiPreferences;
  const toolsButton = document.getElementById('science-tools');
  const panel = document.getElementById('science-tools-panel');
  const notice = document.getElementById('science-tools-notice');
  const findButton = document.getElementById('science-find');
  const findForm = document.getElementById('science-find-form');
  const findInput = document.getElementById('science-find-word');
  const pauseButton = document.getElementById('science-pause-videos');
  const zoomOut = document.getElementById('science-zoom-out');
  const zoomIn = document.getElementById('science-zoom-in');
  const zoomReset = document.getElementById('science-zoom-reset');
  let currentURL = '', panelOpen = false, noticeTimer;
  const originals = new WeakMap();
  const sizes = () => normalizeZoom(readStorage(zoomKey, {}));
  const site = () => currentURL ? new URL(currentURL).origin : '';
  const pageZoom = () => sizes()[site()] || 100;
  if (!panel.showPopover) panel.hidden = true;
  function message(text) {
    clearTimeout(noticeTimer);
    notice.textContent = text;
    notice.hidden = false;
    noticeTimer = setTimeout(() => { notice.hidden = true; }, 2400);
  }
  function close() {
    if (panel.hidePopover && panelOpen) panel.hidePopover();
    else if (!panel.hidePopover) panel.hidden = true;
    panelOpen = false;
    toolsButton.setAttribute('aria-expanded', 'false');
  }
  function open() {
    if (panel.showPopover) panel.showPopover(); else panel.hidden = false;
    panelOpen = true;
    toolsButton.setAttribute('aria-expanded', 'true');
    panel.querySelector('button:not(:disabled)')?.focus();
  }
  function update() {
    findButton.disabled = pauseButton.disabled = !currentURL;
    zoomOut.disabled = !currentURL || pageZoom() === zoomSteps[0];
    zoomIn.disabled = !currentURL || pageZoom() === zoomSteps.at(-1);
    zoomReset.disabled = !currentURL;
    zoomReset.textContent = `${pageZoom()}%`;
  }
  function applyZoom() {
    if (!currentURL) return;
    try {
      const root = frame.contentDocument?.documentElement;
      if (!root) return;
      if (!originals.has(root)) originals.set(root, root.style.getPropertyValue('zoom'));
      const zoom = pageZoom();
      if (zoom === 100) {
        const original = originals.get(root);
        if (original) root.style.setProperty('zoom', original); else root.style.removeProperty('zoom');
      } else root.style.setProperty('zoom', String(zoom / 100));
    } catch { message('Zoom is not available on this page'); }
  }
  function setZoom(value) {
    if (!currentURL || !zoomSteps.includes(value)) return;
    const next = sizes();
    if (value === 100) delete next[site()]; else next[site()] = value;
    if (saveStorage(zoomKey, Object.fromEntries(Object.entries(next).slice(-100))) === false) { message('Could not save zoom'); return; }
    applyZoom(); update();
  }
  function find(backwards = false) {
    const word = findInput.value.trim();
    if (!currentURL || !word) return;
    try {
      const page = frame.contentWindow;
      if (typeof page?.find !== 'function') throw new Error();
      if (!page.find(word, false, backwards, true, false, false, false)) message('No matches on this page');
      findInput.focus();
    } catch { message('Finding words is not available on this page'); }
  }
  toolsButton.addEventListener('click', () => panelOpen ? close() : open());
  panel.addEventListener('toggle', event => {
    panelOpen = event.newState === 'open';
    toolsButton.setAttribute('aria-expanded', String(panelOpen));
  });
  findButton.addEventListener('click', () => {
    findForm.hidden = !findForm.hidden;
    findButton.setAttribute('aria-expanded', String(!findForm.hidden));
    if (!findForm.hidden) findInput.focus();
  });
  findForm.addEventListener('submit', event => { event.preventDefault(); find(); });
  document.getElementById('science-find-previous').addEventListener('click', () => find(true));
  findInput.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.shiftKey) { event.preventDefault(); find(true); }
  });
  pauseButton.addEventListener('click', () => {
    let paused = 0;
    const visited = new Set();
    function pause(page) {
      if (!page || visited.has(page)) return;
      visited.add(page);
      try {
        for (const media of page.document.querySelectorAll('video, audio')) {
          if (!media.paused) { media.pause(); paused++; }
        }
        for (let i = 0; i < page.frames.length; i++) pause(page.frames[i]);
      } catch {}
    }
    pause(frame.contentWindow);
    message(paused ? 'Paused' : 'No videos or music playing');
    close();
  });
  zoomOut.addEventListener('click', () => setZoom(zoomSteps[zoomSteps.indexOf(pageZoom()) - 1]));
  zoomIn.addEventListener('click', () => setZoom(zoomSteps[zoomSteps.indexOf(pageZoom()) + 1]));
  zoomReset.addEventListener('click', () => setZoom(100));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && panelOpen) { close(); toolsButton.focus(); }
  });
  document.addEventListener('pointerdown', event => {
    if (panelOpen && !panel.contains(event.target) && !toolsButton.contains(event.target)) close();
  });
  window.addEventListener('storage', event => {
    if ([zoomKey, null].includes(event.key)) { update(); applyZoom(); }
  });
  update();
  return {
    setPage(url) {
      const next = webURL(url);
      if (currentURL !== next) {
        findInput.value = '';
        findForm.hidden = true;
        findButton.setAttribute('aria-expanded', 'false');
      }
      currentURL = next;
      update(); applyZoom();
    },
    close,
  };
}
