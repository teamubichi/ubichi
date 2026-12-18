const plainText = element => window.ubichiTextMap?.text(element) ?? element.textContent;
const labelText = label => [...(label?.childNodes || [])].filter(node => node.nodeType === 3 || node.classList?.contains('mapped-text')).map(node => node.nodeType === 3 ? window.ubichiTextMap?.read(node) ?? node.textContent : plainText(node)).join(' ').trim();
function setupSelect(select) {
  if (!('showPopover' in HTMLElement.prototype)) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'select-trigger';
  const selectedText = document.createElement('span');
  selectedText.className = 'select-value';
  const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  arrow.setAttribute('viewBox', '0 0 24 24');
  arrow.setAttribute('aria-hidden', 'true');
  arrow.classList.add('select-arrow');
  const shape = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  shape.setAttribute('href', new URL('../assets/symbols.svg#keyboard_arrow_down', import.meta.url).href);
  arrow.append(shape);
  button.append(selectedText, arrow);
  button.setAttribute('aria-haspopup', 'listbox');
  button.setAttribute('aria-expanded', 'false');
  const label = document.querySelector(`label[for="${select.id}"]`);
  button.setAttribute('aria-label', labelText(label) || 'Choose an option');
  const popup = document.createElement('div');
  popup.id = `${select.id}-options`;
  popup.className = 'select-menu';
  popup.setAttribute('popover', 'auto');
  popup.setAttribute('role', 'listbox');
  popup.setAttribute('aria-label', button.getAttribute('aria-label'));
  button.setAttribute('aria-controls', popup.id);
  select.classList.add('enhanced-select');
  select.tabIndex = -1;
  select.setAttribute('aria-hidden', 'true');
  select.after(button);
  document.body.append(popup);
  let typed = '';
  let lastTyped = 0;
  function optionContents(target, option) {
    target.replaceChildren();
    if (option?.dataset.flag && /^[a-z]{2}$/.test(option.dataset.flag)) {
      const flag = document.createElement('img');
      flag.className = 'language-flag'; flag.alt = ''; flag.width = 24; flag.height = 18;
      flag.src = new URL(`../assets/flags/${option.dataset.flag}.svg`, import.meta.url).href;
      target.append(flag);
    }
    const text = document.createElement('span');
    text.textContent = (option && plainText(option)) || select.value;
    if (select.id === 'site-language') { target.translate = false; text.lang = option?.lang || 'en'; text.dir = 'auto'; }
    target.append(text);
  }
  function sync() {
    optionContents(selectedText, select.selectedOptions[0]);
    button.disabled = select.disabled;
    const text = labelText(label);
    if (text) { button.setAttribute('aria-label', text); popup.setAttribute('aria-label', text); }
  }
  function close() {
    button.setAttribute('aria-expanded', 'false');
    popup.hidePopover();
    button.focus();
  }
  function open() {
    sync();
    popup.replaceChildren();
    for (const option of select.options) {
      const item = document.createElement('button');
      item.type = 'button';
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', String(option.selected));
      optionContents(item, option);
      item.disabled = option.disabled;
      item.addEventListener('click', () => {
        select.value = option.value;
        select.dispatchEvent(new Event('input', { bubbles: true }));
        select.dispatchEvent(new Event('change', { bubbles: true }));
        sync();
        close();
      });
      popup.append(item);
    }
    button.setAttribute('aria-expanded', 'true');
    popup.showPopover();
    positionMenu();
    const selected = popup.querySelector('[aria-selected="true"]:not(:disabled)') || popup.querySelector('button:not(:disabled)');
    selected?.focus();
    requestAnimationFrame(() => {
      if (popup.matches(':popover-open') && document.activeElement === button) selected?.focus();
    });
  }
  function positionMenu(event) {
    if (event?.target === popup || !popup.matches(':popover-open')) return;
    const rect = button.getBoundingClientRect();
    if (rect.bottom <= 0 || rect.top >= innerHeight || !rect.width) {
      popup.hidePopover();
      return;
    }
    const aero = document.documentElement.dataset.theme === 'windows7';
    const gap = aero ? 0 : 4;
    const width = Math.min(aero ? rect.width : Math.max(rect.width, 192), innerWidth - 24);
    popup.style.width = `${width}px`;
    popup.style.left = `${Math.max(12, Math.min(rect.right - width, innerWidth - width - 12))}px`;
    const below = innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    const height = Math.min(popup.scrollHeight + (aero ? 2 : 0), Math.max(above, below), 320);
    popup.style.transformOrigin = below >= height ? 'top right' : 'bottom right';
    popup.style.maxHeight = `${height}px`;
    popup.style.top = `${below >= height ? rect.bottom + gap : Math.max(12, rect.top - height - gap)}px`;
  }
  button.addEventListener('click', () => popup.matches(':popover-open') ? close() : open());
  button.addEventListener('keydown', event => {
    if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      if (popup.matches(':popover-open')) {
        const items = [...popup.querySelectorAll('button:not(:disabled)')];
        const index = items.findIndex(item => item.getAttribute('aria-selected') === 'true');
        const delta = event.key === 'ArrowDown' ? 1 : -1;
        items[(index + delta + items.length) % items.length]?.focus();
        return;
      }
      open();
    }
  });
  popup.addEventListener('toggle', event => {
    button.setAttribute('aria-expanded', String(event.newState === 'open'));
    if (event.newState === 'open') {
      window.addEventListener('scroll', positionMenu, { capture: true, passive: true });
      positionMenu();
    } else {
      window.removeEventListener('scroll', positionMenu, true);
    }
  });
  popup.addEventListener('keydown', event => {
    const items = [...popup.querySelectorAll('button:not(:disabled)')];
    const index = items.indexOf(document.activeElement);
    let next;
    if (event.key === 'ArrowDown') next = items[(index + 1) % items.length];
    if (event.key === 'ArrowUp') next = items[(index + items.length - 1) % items.length];
    if (event.key === 'Home') next = items[0];
    if (event.key === 'End') next = items.at(-1);
    if (event.key === 'Escape') { event.preventDefault(); close(); }
    if (event.key === 'Tab') popup.hidePopover();
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && event.key !== ' ') {
      typed = Date.now() - lastTyped > 700 ? event.key : typed + event.key;
      lastTyped = Date.now();
      next = items.find(item => plainText(item).toLowerCase().startsWith(typed.toLowerCase()));
    }
    if (next) { event.preventDefault(); next.focus(); }
  });
  select.addEventListener('change', sync);
  select.addEventListener('ubichi:sync', sync);
  window.addEventListener('ubichi:language-change', () => {
    if (popup.matches(':popover-open')) popup.hidePopover();
    sync();
  });
  window.addEventListener('ubichi:settings-change', () => queueMicrotask(sync));
  window.addEventListener('resize', () => {
    if (popup.matches(':popover-open')) popup.hidePopover();
  });
  label?.addEventListener('click', event => { event.preventDefault(); button.focus(); });
  sync();
}
for (const select of document.querySelectorAll('select')) setupSelect(select);
for (const form of document.querySelectorAll('.search-field')) {
  const input = form.querySelector('input[type="search"]');
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.className = 'search-clear';
  clear.setAttribute('aria-label', 'Clear search');
  clear.innerHTML = `<svg aria-hidden="true"><use href="${new URL('../assets/symbols.svg#close', import.meta.url).href}"></use></svg>`;
  const sync = () => { clear.hidden = !input.value; };
  clear.addEventListener('click', () => {
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
  });
  input.addEventListener('input', sync);
  input.addEventListener('search', sync);
  form.append(clear);
  sync();
}
