let host = window;
for (let i = 0; i < 3 && !host.scienceBlocker && host !== host.parent; i++) host = host.parent;
const api = host.scienceBlocker;
const view = document.body.dataset.view;
const messages = await fetch('messages.json').then(response => response.json());
for (const element of document.querySelectorAll('[data-i18n]')) {
  const text = messages[element.dataset.i18n];
  if (!text) continue;
  const input = element.querySelector('input');
  const parts = text.split(/\{\{input\}\}/);
  const plain = value => value.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, '\u00a0');
  element.replaceChildren(document.createTextNode(plain(parts[0])), ...(input ? [input, document.createTextNode(plain(parts[1] || ''))] : []));
}
for (const element of document.querySelectorAll('[data-i18n-title]')) element.title = messages[element.dataset.i18nTitle] || '';

if (view === 'dashboard') {
  const tabs = [...document.querySelectorAll('.tabButton[data-pane]')];
  const frame = document.getElementById('iframe');
  const choose = () => {
    const name = location.hash.slice(1) || 'settings.html';
    const selected = tabs.find(tab => tab.dataset.pane === name) || tabs[0];
    for (const tab of tabs) {
      tab.classList.toggle('selected', tab === selected);
      tab.setAttribute('aria-selected', String(tab === selected));
    }
    frame.src = selected.dataset.pane;
    frame.title = selected.textContent;
  };
  for (const tab of tabs) tab.addEventListener('click', () => { location.hash = tab.dataset.pane; });
  addEventListener('hashchange', choose);
  choose();
}

if (view === 'settings') {
  for (const element of document.querySelectorAll('input, select, button')) {
    element.disabled = true;
    element.title = 'Requires the uBlock Origin browser extension';
    const row = element.closest('.li');
    if (row) row.title = element.title;
  }
  const enabled = document.getElementById('network-enabled');
  enabled.disabled = !api;
  enabled.title = 'Enable network filtering in Science';
  enabled.checked = api?.getState().enabled === true;
  enabled.addEventListener('change', () => api.setEnabled(enabled.checked));
  const theme = document.querySelector('[data-setting-name="uiTheme"]');
  theme.disabled = false; theme.title = 'Dashboard theme';
  theme.value = localStorage.getItem('science:ublock-theme') || 'auto';
  theme.addEventListener('change', () => {
    localStorage.setItem('science:ublock-theme', theme.value);
    const dark = theme.value === 'dark' || (theme.value === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', dark);
    if (parent.document.body.dataset.view === 'dashboard') parent.document.documentElement.classList.toggle('dark', dark);
  });
  for (const a of document.querySelectorAll('a[href="advanced-settings.html"]')) a.removeAttribute('href');
}

if (view === 'filters' || view === 'whitelist') {
  const filters = view === 'filters';
  const state = api?.getState();
  const container = document.getElementById(filters ? 'userFilters' : 'whitelist');
  const editor = CodeMirror(container, { value: filters ? state?.rules || '' : (state?.allowed || []).join('\n'), lineNumbers: true, lineWrapping: true, readOnly: !api });
  const apply = document.getElementById(filters ? 'userFiltersApply' : 'whitelistApply');
  const revert = document.getElementById(filters ? 'userFiltersRevert' : 'whitelistRevert');
  let saved = editor.getValue();
  const changed = () => { apply.disabled = !api || editor.getValue() === saved; revert.disabled = apply.disabled; };
  editor.on('change', changed);
  apply.addEventListener('click', async () => {
    apply.disabled = true;
    try {
      if (filters) await api.setRules(editor.getValue());
      else api.setTrusted(editor.getValue().split(/\s+/).filter(Boolean));
      saved = editor.getValue(); changed();
    } catch (error) { apply.disabled = false; alert(error.message); }
  });
  revert.addEventListener('click', () => editor.setValue(saved));
  const picker = document.getElementById('importFilePicker');
  document.getElementById(filters ? 'importUserFiltersFromFile' : 'importWhitelistFromFile').addEventListener('click', () => picker.click());
  picker.addEventListener('change', async () => { if (picker.files[0]) editor.setValue(await picker.files[0].text()); picker.value = ''; });
  document.getElementById(filters ? 'exportUserFiltersToFile' : 'exportWhitelistToFile').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([editor.getValue()], { type: 'text/plain' }));
    const link = document.createElement('a'); link.href = url; link.download = filters ? 'my-filters.txt' : 'trusted-sites.txt'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  if (filters) {
    for (const id of ['enableMyFilters', 'trustMyFilters']) {
      const row = document.getElementById(id).closest('.li');
      const checkbox = row.querySelector('input'); checkbox.disabled = true; checkbox.checked = id === 'enableMyFilters';
      row.title = id === 'enableMyFilters' ? 'Custom network filters are enabled' : 'Scriptlets require the browser extension';
    }
  }
}

if (view === 'lists') {
  for (const name of ['EasyList', 'EasyPrivacy']) {
    const row = document.createElement('div'); row.className = 'li';
    const label = document.createElement('label');
    const span = document.createElement('span'); span.className = 'input checkbox';
    const checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.checked = true; checkbox.disabled = true;
    span.append(checkbox);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 24 24');
    const path = document.createElementNS(svg.namespaceURI, 'path'); path.setAttribute('d', 'M1.73,12.91 8.1,19.28 22.79,4.59'); svg.append(path); span.append(svg);
    label.append(span, document.createTextNode(name)); row.append(label); document.getElementById('lists').append(row);
  }
}

if (view === 'log') {
  const render = () => {
    const rows = api?.getState().log || [];
    document.getElementById('requests').replaceChildren(...rows.map(text => { const item = document.createElement('li'); item.textContent = text; return item; }));
    document.getElementById('status').textContent = rows.length ? `${rows.length} recent blocked requests` : 'No requests blocked on this page.';
  };
  render(); setInterval(render, 1000);
}
