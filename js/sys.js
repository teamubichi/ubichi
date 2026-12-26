const systems = {
  nes: ['NES', 'nes unf', 'rust', 'fceumm'],
  snes: ['Super Nintendo', 'sfc smc', 'fast', 'snes9x'],
  gb: ['Game Boy', 'gb gbc', 'rust', 'gambatte'],
  gba: ['Game Boy Advance', 'gba', 'rust', 'mgba'],
  n64: ['Nintendo 64', 'z64 n64 v64', 'fast', 'mupen64plus_next'],
  nds: ['Nintendo DS', 'nds', 'fast', 'melonds'],
  '3ds': ['Nintendo 3DS', '3ds cci zcci', 'azahar'],
  vb: ['Virtual Boy', 'vb vboy', 'fast', 'beetle_vb'],
  genesis: ['Genesis', 'md gen smd', 'rust', 'genesis_plus_gx'],
  sms: ['Master System', 'sms', 'rust', 'genesis_plus_gx'],
  gg: ['Game Gear', 'gg', 'rust', 'genesis_plus_gx'],
  '32x': ['Sega 32X', '32x', 'rust'],
  segacd: ['Sega CD', '', 'rust', 'genesis_plus_gx'],
  psx: ['PlayStation', 'pbp', 'fast', 'pcsx_rearmed'],
  pce: ['PC Engine', 'pce', 'rust'],
  atari2600: ['Atari 2600', 'a26', 'fast', 'stella2014'],
  atari7800: ['Atari 7800', 'a78', 'fast', 'prosystem'],
  lynx: ['Atari Lynx', 'lnx', 'fast', 'handy'],
  ngp: ['Neo Geo Pocket', 'ngp ngc', 'fast', 'mednafen_ngp'],
  ws: ['WonderSwan', 'ws wsc', 'fast', 'mednafen_wswan'],
};
const engineKey = 'ubichi:emulator-engine';
const root = document.getElementById('emulator-library');
const grid = document.getElementById('emulator-grid');
const empty = document.getElementById('emulator-empty');
const status = document.getElementById('emulator-status');
const engine = document.getElementById('emulator-engine');
const input = Object.assign(document.createElement('input'), { type: 'file', multiple: true });
const covers = new Map();
const included = Object.entries({
  'Super Nintendo': 'earthbound',
  'Nintendo 64': 'mario-kart-64 mario-party mario-party-2 mario-party-3 pokemon-stadium pokemon-stadium-2',
  'Game Boy': 'pokemon-red pokemon-blue pokemon-yellow pokemon-gold pokemon-silver pokemon-crystal',
  'Game Boy Advance': 'pokemon-emerald pokemon-firered',
  'Genesis': 'sonic sonic-2 sonic-3',
  'Sega CD': 'sonic-cd',
  'GameCube': 'mario-kart-double-dash',
  'Wii': 'mario-kart-wii',
  'Nintendo DS': 'mario-kart-ds',
  'Nintendo 3DS': 'mario-kart-7 animal-crossing-new-leaf',
}).map(([name, ids]) => [name, ids.split(' ')]);
const consoles = { dolphin: 'GameCube and Wii', azahar: 'Nintendo 3DS', cemu: 'Wii U', eden: 'Switch' };
const chips = document.getElementById('emulator-filter');
const apps = document.getElementById('emulator-apps');
let system = '', launch, change;
let roms, database, search = '';
function open() {
  return database ||= new Promise((resolve, reject) => {
    const request = indexedDB.open('ubichi-roms', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('games', { keyPath: 'id' });
      request.result.createObjectStore('files');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { database = undefined; reject(request.error); };
  });
}
async function table(names, mode, action) {
  const job = (await open()).transaction(names, mode);
  const request = action(job);
  return new Promise((resolve, reject) => {
    job.oncomplete = () => resolve(request?.result);
    job.onerror = job.onabort = () => reject(job.error?.name === 'QuotaExceededError' ? new Error('There is not enough space for this ROM.') : job.error);
  });
}
const icon = name => `<svg aria-hidden="true"><use href="assets/symbols.svg#${name}"></use></svg>`;
const extension = name => name.split('.').at(-1).toLowerCase();
const plain = name => name.replace(/\.[^.]+$/, '').replace(/\s*[([][^)\]]*[)\]]/g, '').replace(/_/g, ' ').trim() || name;
function say(text = '') { status.textContent = text; status.hidden = !text; }
async function unzip(file) {
  const tail = new DataView(await file.slice(-66000).arrayBuffer());
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('This ZIP could not be opened.');
  const start = tail.getUint32(end + 16, true);
  const list = new DataView(await file.slice(start, start + tail.getUint32(end + 12, true)).arrayBuffer());
  const found = [];
  for (let at = 0; at + 46 <= list.byteLength && list.getUint32(at, true) === 0x02014b50;) {
    const length = list.getUint16(at + 28, true);
    const name = new TextDecoder().decode(new Uint8Array(list.buffer, at + 46, length));
    found.push({ name, method: list.getUint16(at + 10, true), size: list.getUint32(at + 20, true), offset: list.getUint32(at + 42, true) });
    at += 46 + length + list.getUint16(at + 30, true) + list.getUint16(at + 32, true);
  }
  const entry = found.find(item => Object.values(systems).some(system => system[1].split(' ').includes(extension(item.name)))) || found.find(item => /\.(bin|chd|iso|img)$/i.test(item.name));
  if (!entry || ![0, 8].includes(entry.method)) throw new Error('No ROM found in this ZIP.');
  const head = new DataView(await file.slice(entry.offset, entry.offset + 30).arrayBuffer());
  const from = entry.offset + 30 + head.getUint16(26, true) + head.getUint16(28, true);
  const data = file.slice(from, from + entry.size);
  const bytes = entry.method ? await new Response(data.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob() : data;
  return new File([bytes], entry.name.split('/').at(-1));
}
const label = async (blob, at, size) => new TextDecoder('latin1').decode(await blob.slice(at, at + size).arrayBuffer());
async function discSystem(blob) {
  if ([await label(blob, 0, 32), await label(blob, 16, 32)].some(text => text.includes('SEGADISCSYSTEM'))) return 'segacd';
  if ([await label(blob, 32768, 64), await label(blob, 37632, 88)].some(text => text.includes('PLAYSTATION'))) return 'psx';
}
const bytes = async (file, at, size) => new DataView(await file.slice(at, at + size).arrayBuffer());
function paintIcon(size, pixel) {
  const small = new OffscreenCanvas(size, size), image = new ImageData(size, size), scale = Math.floor(512 / size);
  for (let i = 0; i < size * size; i++) image.data.set([...pixel(i % size, Math.floor(i / size)), 255], i * 4);
  small.getContext('2d').putImageData(image, 0, 0);
  const large = new OffscreenCanvas(size * scale, size * scale), draw = large.getContext('2d');
  draw.imageSmoothingEnabled = false; draw.drawImage(small, 0, 0, large.width, large.height);
  return large.convertToBlob();
}
async function icon3ds(file) {
  if (await label(file, 256, 4) !== 'NCSD') return;
  const start = (await bytes(file, 288, 4)).getUint32(0, true) * 512;
  const sections = start + (await bytes(file, start + 416, 4)).getUint32(0, true) * 512, list = await bytes(file, sections, 160);
  for (let at = 0; at < 160; at += 16) {
    if (await label(file, sections + at, 5) !== 'icon\0') continue;
    const found = sections + 512 + list.getUint32(at + 8, true);
    if (await label(file, found, 4) !== 'SMDH') return;
    const data = await bytes(file, found + 9408, 4608), order = (x, y) => [0, 1, 2].reduce((sum, bit) => sum | (x >> bit & 1) << bit * 2 | (y >> bit & 1) << bit * 2 + 1, 0);
    return paintIcon(48, (x, y) => {
      const color = data.getUint16(((y >> 3) * 6 + (x >> 3)) * 128 + order(x & 7, y & 7) * 2, true);
      return [(color >> 11) * 255 / 31, (color >> 5 & 63) * 255 / 63, (color & 31) * 255 / 31];
    });
  }
}
async function iconNds(file) {
  const at = (await bytes(file, 104, 4)).getUint32(0, true);
  if (!at || at + 576 > file.size) return;
  const data = await bytes(file, at, 576);
  return paintIcon(32, (x, y) => {
    const pair = data.getUint8(32 + ((y >> 3) * 4 + (x >> 3)) * 32 + (y & 7) * 4 + ((x & 7) >> 1)), index = x & 1 ? pair >> 4 : pair & 15;
    const color = data.getUint16(544 + index * 2, true);
    return index ? [color & 31, color >> 5 & 31, color >> 10 & 31].map(value => value * 255 / 31) : [255, 255, 255];
  });
}
async function iconPbp(file) {
  if (await label(file, 0, 4) !== '\0PBP') return;
  const head = await bytes(file, 12, 8), from = head.getUint32(0, true), to = head.getUint32(4, true);
  if (to <= from) return;
  const image = await createImageBitmap(file.slice(from, to)), canvas = new OffscreenCanvas(512, 512), draw = canvas.getContext('2d');
  const scale = 512 / Math.max(image.width, image.height), width = image.width * scale, height = image.height * scale;
  draw.fillRect(0, 0, 512, 512); draw.drawImage(image, (512 - width) / 2, (512 - height) / 2, width, height);
  return canvas.convertToBlob();
}
const iconReaders = { '3ds': icon3ds, nds: iconNds, psx: iconPbp };
const romIcon = async (file, system) => { try { return await iconReaders[system]?.(file); } catch {} };
window.ubichiRomIcon = romIcon;
let finding = false;
async function findIcons() {
  if (finding) return;
  finding = true;
  try {
    for (const { id, system } of roms.filter(rom => !rom.cover && !rom.checked && iconReaders[rom.system])) {
      const cover = await romIcon(await table('files', 'readonly', job => job.objectStore('files').get(id)), system);
      await table('games', 'readwrite', job => {
        const store = job.objectStore('games'), request = store.get(id);
        request.onsuccess = () => { if (request.result) store.put({ ...request.result, checked: true, cover: request.result.cover || cover }); };
      });
      if (cover) await refresh();
    }
  } finally { finding = false; }
}
function packDisc(tracks) {
  const head = new DataView(new ArrayBuffer(8 + tracks.length * 16));
  let at = head.byteLength;
  head.setUint32(0, 0x55424344); head.setUint32(4, tracks.length, true);
  tracks.forEach(({ kind, pause, data }, i) => {
    [kind, pause, at, data.size].forEach((value, n) => head.setUint32(8 + i * 16 + n * 4, value, true));
    at += data.size;
  });
  return new Blob([head, ...tracks.map(track => track.data)]);
}
async function readCue(cue, files) {
  const tracks = [];
  let source, type;
  for (const line of (await cue.text()).split(/\r?\n/)) {
    let match;
    if (match = line.match(/^\s*FILE\s+"?(.*?)"?\s+(\w+)\s*$/i)) {
      const name = match[1].split(/[\\/]/).at(-1); type = match[2].toUpperCase();
      source = files.find(file => file.name.toLowerCase() === name.toLowerCase());
      if (!source) throw new Error(`Choose ${name} together with ${cue.name}.`);
    } else if (match = line.match(/^\s*TRACK\s+\d+\s+(\S+)/i)) tracks.push({ source, type, mode: match[1].toUpperCase() });
    else if (match = line.match(/^\s*INDEX\s+(\d+)\s+(\d+):(\d+):(\d+)/i)) {
      const time = (+match[2] * 60 + +match[3]) * 75 + +match[4], track = tracks.at(-1);
      if (+match[1] < 2) track[+match[1] ? 'start' : 'gap'] = time;
    }
  }
  if (!tracks.length) throw new Error(`${cue.name} has no tracks.`);
  const system = await discSystem(tracks[0].source);
  if (system === 'psx') return [tracks[0].source, system];
  if (system !== 'segacd') throw new Error(`${cue.name} is not a Sega CD or PlayStation disc.`);
  let at = 0;
  return [packDisc(tracks.map((track, i) => {
    const { source, type, mode, start } = track, from = track.gap ?? start, next = tracks[i + 1];
    const size = mode === 'MODE1/2048' ? 2048 : 2352, header = type === 'WAVE' ? 44 : 0;
    if (tracks[i - 1]?.source !== source) at = header + from * size;
    const end = next?.source === source ? at + ((next.gap ?? next.start) - from) * size : source.size;
    const data = type === 'OGG' ? source : source.slice(at, end); at = end;
    return { kind: type === 'OGG' ? 3 : mode === 'AUDIO' ? 2 : size === 2048 ? 1 : 0, pause: start - from, data };
  })), system];
}
function choose(name, options) {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog'); dialog.className = 'lesson-import-dialog';
    dialog.innerHTML = '<h2>Choose a system</h2><p></p><div class="lesson-import-choices"></div><button type="button" class="button">Cancel</button>';
    dialog.querySelector('p').textContent = name;
    for (const id of options) {
      const button = document.createElement('button'); button.type = 'button'; button.textContent = systems[id][0];
      button.onclick = () => { resolve(id); dialog.close(); };
      dialog.querySelector('div').append(button);
    }
    dialog.lastElementChild.onclick = () => dialog.close();
    dialog.onclose = () => { resolve(); dialog.remove(); };
    document.body.append(dialog); dialog.showModal();
  });
}
async function check3ds(file) {
  const head = new DataView(await file.slice(0, 512).arrayBuffer()), magic = await label(file, 256, 4);
  if (extension(file.name) === 'zcci' && magic !== 'NCSD') return;
  if (magic !== 'NCSD') throw new Error(`${file.name} is not a 3DS game.`);
  const flags = new Uint8Array(await file.slice(head.getUint32(288, true) * 512 + 392, head.getUint32(288, true) * 512 + 400).arrayBuffer());
  if (!(flags[7] & 4)) throw new Error(`${file.name} is encrypted. Add a decrypted copy.`);
}
async function identify(file) {
  const type = extension(file.name);
  const known = Object.keys(systems).find(id => systems[id][1].split(' ').includes(type));
  if (known) return known;
  const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  const text = new TextDecoder('latin1').decode(head);
  if (type === 'bin' && file.size === 131072 && text.slice(256, 260) === 'SEGA' && text.includes('BOOT ROM')) return 'bios:segacd';
  if (type === 'bin' && file.size === 524288 && /^scph/i.test(file.name)) return 'bios:psx';
  if (type === 'bin' && text.slice(256, 260) === 'SEGA' && file.size < 1e7) return 'genesis';
  if (type === 'bin' && file.size <= 65536) return 'atari2600';
  const disc = type !== 'chd' && await discSystem(file);
  if (disc) return disc;
  if (['bin', 'chd', 'iso', 'img'].includes(type)) return choose(file.name, type === 'chd' ? ['psx', 'segacd'] : ['psx', 'genesis']);
  throw new Error(`${file.name} is not a supported ROM.`);
}
async function add(files) {
  const cues = files.filter(file => extension(file.name) === 'cue'), parts = new Set(cues);
  const discs = new Map();
  for (const cue of cues) {
    const [data, system] = await readCue(cue, files), text = (await cue.text()).toLowerCase();
    for (const file of files) if (text.includes(file.name.toLowerCase())) parts.add(file);
    discs.set(new File([data], cue.name.replace(/cue$/i, 'bin')), system);
  }
  for (let file of [...files.filter(file => !parts.has(file)), ...discs.keys()].sort((a, b) => (b.size === 131072) - (a.size === 131072))) {
    say(`Adding ${file.name}`);
    if (extension(file.name) === 'zip' || await label(file, 0, 4) === 'PK\x03\x04') file = await unzip(file);
    const system = discs.get(file) || await identify(file);
    if (!system) continue;
    if (system === '3ds') await check3ds(file);
    if (system.startsWith('bios:')) { await table('files', 'readwrite', job => job.objectStore('files').put(file, system)); continue; }
    if (system === 'segacd' && !await table('files', 'readonly', job => job.objectStore('files').get('bios:segacd')))
      throw new Error('Add your Sega CD BIOS file first.');
    const data = system === 'segacd' && !discs.has(file) && extension(file.name) !== 'chd' ? packDisc([{ kind: await label(file, 0, 14) === 'SEGADISCSYSTEM' ? 1 : 0, pause: 0, data: file }]) : file;
    const id = crypto.randomUUID(), cover = await romIcon(file, system);
    await table(['games', 'files'], 'readwrite', job => {
      job.objectStore('files').put(data, id);
      return job.objectStore('games').put({ id, name: plain(file.name), system, size: file.size, added: Date.now(), cover, checked: true });
    });
  }
  say(); navigator.storage?.persist?.(); await refresh();
}
const attempt = work => work.catch(error => { say(error.message || 'This ROM could not be added.'); refresh(); });
async function refresh() {
  roms = (await table('games', 'readonly', job => job.objectStore('games').getAll())).sort((a, b) => b.added - a.added);
  for (const [id, url] of covers) if (!roms.some(rom => rom.id === id && rom.cover)) { URL.revokeObjectURL(url); covers.delete(id); }
  draw();
  findIcons().catch(() => {});
}
function draw() {
  const shown = roms.filter(rom => rom.name.toLocaleLowerCase().includes(search) || systems[rom.system][0].toLowerCase().includes(search));
  empty.hidden = roms.length > 0; grid.hidden = !shown.length;
  grid.replaceChildren(...shown.map(rom => {
    const card = document.createElement('article'); card.className = 'lesson-card personal-lesson rom-card'; card.dataset.lessonId = `rom:${rom.id}`;
    card.innerHTML = `<button type="button" class="lesson-launch lesson-art"></button><div class="lesson-caption"><button type="button" class="lesson-launch lesson-name"><span class="game-title"></span></button><details class="personal-lesson-menu"><summary>${icon('more_vert')}</summary><div><button type="button">Rename</button><button type="button">Set cover</button><button type="button">Remove</button></div></details></div>`;
    const [art, name] = card.querySelectorAll('.lesson-launch');
    if (rom.cover) {
      if (!covers.has(rom.id)) covers.set(rom.id, URL.createObjectURL(rom.cover));
      art.append(Object.assign(new Image(512, 512), { src: covers.get(rom.id), alt: '', className: 'art-ready' }));
    } else art.innerHTML = `${icon('sports_esports')}<span>${systems[rom.system][0]}</span>`;
    name.firstElementChild.textContent = rom.name; name.title = rom.name; name.dataset.genre = systems[rom.system][0];
    for (const button of [art, name]) {
      button.setAttribute('aria-label', `Play ${rom.name}`);
      button.onclick = () => window.dispatchEvent(new CustomEvent('ubichi:navigate', { detail: { page: 'lesson', gameId: `rom:${rom.id}` } }));
    }
    const menu = card.querySelector('details'), [rename, cover, remove] = menu.querySelectorAll('div button');
    menu.firstElementChild.setAttribute('aria-label', `${rom.name} options`);
    const save = change => attempt(table('games', 'readwrite', job => job.objectStore('games').put({ ...rom, ...change })).then(refresh));
    rename.onclick = () => {
      menu.open = false;
      const field = Object.assign(document.createElement('input'), { value: rom.name, maxLength: 80, className: 'rom-name' });
      const finish = () => { field.onblur = null; const value = field.value.trim(); if (value && value !== rom.name) save({ name: value }); else draw(); };
      field.setAttribute('aria-label', 'ROM name');
      field.onkeydown = event => { event.stopPropagation(); if (event.key === 'Enter') finish(); if (event.key === 'Escape') { field.value = ''; finish(); } };
      field.onblur = finish; name.replaceWith(field); field.select();
    };
    cover.onclick = () => {
      menu.open = false;
      const pick = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' });
      pick.onchange = () => { if (pick.files[0]) { URL.revokeObjectURL(covers.get(rom.id)); covers.delete(rom.id); save({ cover: pick.files[0] }); } };
      pick.click();
    };
    remove.onclick = () => {
      if (remove.dataset.confirm !== 'true') { remove.dataset.confirm = 'true'; remove.textContent = 'Remove this ROM?'; return; }
      attempt(table(['games', 'files'], 'readwrite', job => { job.objectStore('files').delete(rom.id); return job.objectStore('games').delete(rom.id); }).then(refresh));
    };
    return card;
  }));
}
export function includedSystem(id) {
  const name = included.find(([, ids]) => ids.includes(id))?.[0];
  return search || !system || system === name ? name : undefined;
}
export async function listRoms() {
  return (await table('games', 'readonly', job => job.objectStore('games').getAll())).map(rom => {
    if (rom.cover && !covers.has(rom.id)) covers.set(rom.id, URL.createObjectURL(rom.cover));
    return { id: `rom:${rom.id}`, name: rom.name, cover: covers.get(rom.id), rom: true };
  });
}
export function setupEmulator(open, update) { launch = open; change = update; }
for (const name of ['', ...included.map(([name]) => name)]) {
  const chip = document.createElement('button');
  chip.type = 'button'; chip.textContent = name || 'All'; chip.setAttribute('aria-pressed', String(!name));
  chip.onclick = () => {
    system = name;
    for (const other of chips.children) other.setAttribute('aria-pressed', String(other === chip));
    change();
  };
  chips.append(chip);
}
function drawApps(lessons) {
  const row = apps.lastElementChild;
  if (row.childElementCount) return;
  row.append(...Object.keys(consoles).map(id => lessons.find(lesson => lesson.id === id)).filter(Boolean).map(app => {
    const button = document.createElement('button'), words = document.createElement('span'), name = document.createElement('strong'), about = document.createElement('small');
    button.type = 'button'; button.onclick = () => launch(app.id);
    name.textContent = app.name; name.translate = false; about.textContent = consoles[app.id];
    words.append(name, about);
    button.append(Object.assign(new Image(48, 48), { src: app.cover, alt: '', loading: 'lazy' }), words);
    return button;
  }));
}
export function setEmulatorFilter(shown, query, lessons) {
  chips.hidden = !shown || !!query;
  apps.hidden = chips.hidden || !lessons.length;
  root.hidden = !shown;
  document.getElementById('included-title').hidden = !shown;
  if (!shown) return;
  search = query;
  drawApps(lessons);
  if (roms) draw(); else attempt(refresh());
}
export async function romLesson(id) {
  const key = id.slice(4);
  const rom = await table('games', 'readonly', job => job.objectStore('games').get(key)).catch(() => null);
  if (!rom) return null;
  const [, , fastest, core] = systems[rom.system];
  const choice = engine.value === 'rust' && Object.keys(systems).includes(rom.system) && (fastest === 'rust' || rom.system === 'snes') ? 'rust' : engine.value === 'compatible' && core ? 'fast' : fastest;
  window.ubichiRom = async () => {
    const [file, bios] = await Promise.all([key, `bios:${rom.system}`].map(name => table('files', 'readonly', job => job.objectStore('files').get(name))));
    return { id, name: rom.name, system: rom.system, engine: choice, core, file, bios };
  };
  return { id, name: rom.name, cover: rom.cover ? URL.createObjectURL(rom.cover) : '', url: rom.system === '3ds' ? 'math/azhr/play.html' : 'math/sys/play.html', loader: true, packed: true, rom: true };
}
input.accept = '.zip,.cue,.ogg,.wav,.bin,.chd,.iso,.img,' + Object.values(systems).flatMap(system => system[1].split(' ')).filter(Boolean).map(type => '.' + type).join(',');
input.onchange = () => { attempt(add([...input.files])); input.value = ''; };
for (const button of root.querySelectorAll('[data-add-rom]')) button.onclick = () => input.click();
document.getElementById('emulator-systems').textContent = Object.values(systems).map(system => system[0]).join(', ');
try { engine.value = localStorage.getItem(engineKey) || 'auto'; } catch {}
if (!engine.value) engine.value = 'auto';
engine.addEventListener('change', () => { try { localStorage.setItem(engineKey, engine.value); } catch {} });
const page = document.getElementById('page-lessons');
page.addEventListener('dragover', event => { if (!root.hidden && event.dataTransfer?.types.includes('Files')) { event.preventDefault(); root.classList.add('is-dropping'); } });
page.addEventListener('dragleave', event => { if (!page.contains(event.relatedTarget)) root.classList.remove('is-dropping'); });
page.addEventListener('drop', event => {
  root.classList.remove('is-dropping');
  if (root.hidden || !event.dataTransfer?.files.length) return;
  event.preventDefault(); attempt(add([...event.dataTransfer.files]));
});
