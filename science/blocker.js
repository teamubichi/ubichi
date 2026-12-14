export function setupBlocker(reload) {
  const panel = document.getElementById('science-blocker-panel');
  const button = document.getElementById('science-blocker');
  const enabled = document.getElementById('blocker-enabled');
  const site = document.getElementById('blocker-site');
  const rules = document.getElementById('blocker-rules');
  const info = document.getElementById('blocker-status');
  const log = document.getElementById('blocker-log');
  const count = document.getElementById('blocker-count');
  let settings;
  try { settings = JSON.parse(localStorage.getItem('science:blocker')) || {}; } catch { settings = {}; }
  settings = { enabled: settings.enabled !== false, allowed: Array.isArray(settings.allowed) ? settings.allowed : [], rules: typeof settings.rules === 'string' ? settings.rules : '' };
  let page = '', blocked = 0, engine, lists, ready;
  function save() {
    try { localStorage.setItem('science:blocker', JSON.stringify(settings)); } catch { info.textContent = 'Storage is full; this change applies only until reload.'; }
  }
  function update() {
    enabled.checked = settings.enabled;
    site.checked = !settings.allowed.includes(page ? new URL(page).hostname : '');
    site.disabled = !page;
    button.setAttribute('aria-pressed', String(settings.enabled && site.checked));
    count.textContent = String(blocked);
  }
  async function loadLists() {
    return Promise.all(['easylist', 'easyprivacy'].map(async name => {
      const response = await fetch(new URL(`./vendor/ublock/${name}.txt`, import.meta.url));
      if (!response.ok) throw new Error('Filter lists could not load');
      return { name, raw: await response.text() };
    }));
  }
  async function configure(value) {
    if (!value && typeof DecompressionStream === 'function') {
      try {
        const response = await fetch(new URL('./vendor/study-filters.bin', import.meta.url));
        if (!response.ok || !response.body) throw new Error('Filters could not load');
        const data = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).text();
        if (await engine.deserialize(data) === true) return;
      } catch {}
    }
    lists ||= await loadLists();
    await engine.useLists([...lists, { name: 'My filters', raw: value }]);
  }
  async function load() {
    if (!engine) {
      const { StaticNetFilteringEngine } = await import('./vendor/ublock-engine.js');
      engine = await StaticNetFilteringEngine.create();
    }
    await configure(settings.rules);
    info.textContent = 'uBlock Origin network filtering · EasyList + EasyPrivacy';
  }
  button.addEventListener('click', () => {
    const popup = document.getElementById('ublock-popup');
    if (!popup.getAttribute('src')) popup.src = 'ublock/popup.html';
    panel.togglePopover();
  });
  panel.addEventListener('toggle', event => button.setAttribute('aria-expanded', String(event.newState === 'open')));
  enabled.addEventListener('change', () => { settings.enabled = enabled.checked; save(); update(); reload(); });
  site.addEventListener('change', () => {
    if (!page) return;
    const host = new URL(page).hostname;
    settings.allowed = settings.allowed.filter(value => value !== host);
    if (!site.checked) settings.allowed.push(host);
    save(); update(); reload();
  });
  rules.value = settings.rules;
  async function setRules(value) {
    ready ||= load().catch(error => { ready = undefined; throw error; });
    await ready;
    if (!engine) throw new Error('Filtering engine unavailable');
    await configure(value);
    settings.rules = value;
    rules.value = value;
    save();
    info.textContent = 'Filters saved';
    reload();
  }
  document.getElementById('blocker-save').addEventListener('click', async () => {
    try {
      await setRules(rules.value);
    } catch (error) { info.textContent = error.message; }
  });
  update();
  return {
    getState() {
      return { enabled: settings.enabled, siteEnabled: site.checked, host: page ? new URL(page).hostname : '', blocked, rules: settings.rules, allowed: [...settings.allowed], log: [...log.children].map(item => item.textContent) };
    },
    toggleSite() { site.checked = !site.checked; site.dispatchEvent(new Event('change')); },
    setEnabled(value) { enabled.checked = value; enabled.dispatchEvent(new Event('change')); },
    setRules,
    setTrusted(hosts) {
      const names = hosts.filter(value => !value.startsWith('#')).map(value => {
        try { return new URL(value.includes('://') ? value : `https://${value}`).hostname; }
        catch { throw new Error(`Invalid trusted site: ${value}`); }
      });
      settings.allowed = [...new Set(names)]; save(); update(); reload();
    },
    reload,
    setPage(url, reset = true) {
      page = url;
      if (reset) { blocked = 0; log.replaceChildren(); }
      update();
    },
    prepare() {
      ready ||= load().catch(error => { info.textContent = `Blocking unavailable: ${error.message}`; ready = undefined; throw error; });
      return ready;
    },
    async attach(frame) {
      await this.prepare();
      window.$science.Tap.tap(frame.hooks.fetch.request, ({ request, parsed }, draft) => {
        if (!engine || !settings.enabled || !page || settings.allowed.includes(new URL(page).hostname)) return;
        const url = draft.url.href;
        if (url === page) return;
        const destination = parsed.destination || request.destination || '';
        const types = { '': 'xmlhttprequest', document: 'sub_frame', iframe: 'sub_frame', style: 'stylesheet', audio: 'media', video: 'media', worker: 'script' };
        const result = engine.matchRequest({ url, originURL: parsed.clientUrl?.href || parsed.referrer || page, type: types[destination] || destination });
        if (result !== 1) return;
        blocked++;
        update();
        const item = document.createElement('li');
        item.textContent = url;
        log.prepend(item);
        while (log.children.length > 30) log.lastChild.remove();
        draft.earlyResponse = new Response(null, { status: 204 });
      });
    },
  };
}
