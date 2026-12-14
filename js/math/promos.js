import { applyPromo, normalizeCode } from './saves.js';

const college = document.body.dataset.game === 'retro-bowl-college';
const prefix = college ? 'RetroBowlCollege.' : 'RetroBowl.';
const icons = new URL('../../assets/symbols.svg', import.meta.url).href;
const button = document.createElement('button');
button.className = 'promo-button';
button.textContent = 'Promo';
button.setAttribute('aria-haspopup', 'dialog');
document.body.append(button);

const dialog = document.createElement('dialog');
dialog.className = 'promo-dialog';
dialog.innerHTML = `
  <form class="promo-form">
    <div class="promo-heading">
      <h2>Codes</h2>
      <button type="button" class="promo-close" aria-label="Close">
        <svg aria-hidden="true"><use href="${icons}#close"></use></svg>
      </button>
    </div>
    <label for="promo-save">Save</label>
    <select id="promo-save" required></select>
    <label for="promo-code">Code</label>
    <input id="promo-code" type="text" inputmode="text" autocomplete="off" autocorrect="off" autocapitalize="characters" enterkeyhint="go" spellcheck="false" placeholder="Enter code" required />
    <p class="promo-status" role="status"></p>
    <button class="promo-redeem" type="submit">Redeem</button>
  </form>`;
document.body.append(dialog);

const form = dialog.querySelector('form');
const slots = dialog.querySelector('select');
const code = dialog.querySelector('input');
const status = dialog.querySelector('.promo-status');
const redeem = dialog.querySelector('.promo-redeem');
let catalog;

async function openPromos() {
  if (dialog.open) {
    code.focus();
    return;
  }
  slots.replaceChildren();
  status.textContent = '';
  code.value = '';
  redeem.disabled = true;
  document.body.classList.add('promo-open');
  dialog.showModal();
  window.dispatchEvent(new Event('blur'));
  code.focus();
  try {
    for (const key of Object.keys(localStorage).sort()) {
      if (!key.startsWith(prefix) || !/savedata\d?\.ini$/.test(key)) continue;
      if (!localStorage.getItem(key)?.includes('[savegame]')) continue;
      const option = document.createElement('option');
      option.value = key;
      option.textContent = `Save ${key.match(/savedata(\d?)\.ini$/)[1] || '1'}`;
      slots.append(option);
    }
    status.textContent = slots.length
      ? 'Uses your last saved game'
      : 'Start and save a career first';
    if (!catalog) {
      const response = await fetch(new URL('../../json/promos.json', import.meta.url));
      if (!response.ok) throw new Error('Codes could not load');
      const entries = await response.json();
      if (
        !Array.isArray(entries) ||
        entries.some((entry) => typeof entry?.code !== 'string')
      ) {
        throw new Error('Codes could not load');
      }
      catalog = entries;
    }
    redeem.disabled = !slots.length;
  } catch (error) {
    status.textContent = error.message;
  }
}

function closePromos() {
  dialog.close();
}

dialog.addEventListener('close', () => {
  if (dialog.open) return;
  document.body.classList.remove('promo-open');
  window.dispatchEvent(new Event('focus'));
  document.getElementById('canvas')?.focus();
});

for (const surface of [dialog, button]) {
  for (const type of [
    'keydown',
    'keyup',
    'keypress',
    'beforeinput',
    'input',
    'paste',
    'copy',
    'cut',
    'contextmenu',
    'pointerdown',
    'pointerup',
    'pointermove',
    'mousedown',
    'mouseup',
    'click',
    'dblclick',
    'touchstart',
    'touchmove',
    'touchend',
    'touchcancel',
  ]) {
    surface.addEventListener(type, (event) => event.stopPropagation());
  }
}

button.addEventListener('click', openPromos);
dialog.querySelector('.promo-close').addEventListener('click', closePromos);
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) closePromos();
});
document.addEventListener('keydown', (event) => {
  if (
    event.ctrlKey &&
    (event.code === 'Digit1' || (event.altKey && event.code === 'KeyP'))
  ) {
    event.preventDefault();
    event.stopPropagation();
    openPromos();
  }
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const promo = catalog?.find(
    (entry) => normalizeCode(entry.code) === normalizeCode(code.value),
  );
  if (!promo) {
    status.textContent = 'That code does not work';
    return;
  }
  try {
    const key = slots.value;
    if (!key.startsWith(prefix)) throw new Error('Choose a save');
    const original = localStorage.getItem(key) || '';
    const result = applyPromo(original, promo, college);
    localStorage.setItem(`ubichi:promo-backup:${key}`, original);
    localStorage.setItem(key, result.text);
    location.reload();
  } catch (error) {
    status.textContent = error.message;
  }
});
