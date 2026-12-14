import { validateProgramFiles } from '../gex/files.js';
import { exeIcon } from './exeicon.js';
import { library } from './library.js';
const status = document.getElementById("your-lessons-status");
const grid = document.getElementById("your-lessons-grid");
const catalog = document.getElementById("lesson-grid");
let activeFilter = 'all', search = '';
export function setYourLessonsFilter(filter, query) {
  activeFilter = filter; search = query.trim().toLocaleLowerCase();
  document.getElementById("your-lessons").hidden = filter !== 'all';
  let matches = 0;
  for (const card of grid.children) {
    card.hidden = !card.dataset.lessonName.includes(search);
    if (!card.hidden) matches++;
  }
  status.hidden = matches > 0;
  status.textContent = grid.children.length && search ? 'No local programs found.' : 'Add an EXE or program folder.';
}
function matchCatalogSize() {
  if (!catalog.getBoundingClientRect().width) { grid.style.gridTemplateColumns = ''; return; }
  const columns = getComputedStyle(catalog).gridTemplateColumns;
  if (columns !== 'none' && grid.style.gridTemplateColumns !== columns)
    grid.style.gridTemplateColumns = columns;
}
new ResizeObserver(matchCatalogSize).observe(catalog);
window.addEventListener('ubichi:settings-change', matchCatalogSize);
const artwork = [];
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', `assets/symbols.svg#${name}`);
  svg.setAttribute('aria-hidden', 'true'); svg.append(use); return svg;
}
function report(error) {
  if (error.name !== 'AbortError') { status.hidden = false; status.textContent = error.message || 'Could not import this program.'; }
}
async function access(lesson) {
  const handle = lesson.folder || lesson.handle;
  if (await handle.requestPermission({ mode: 'read' }) !== 'granted') throw new Error('Allow access to the program files to open it.');
}
async function attachFolder(lesson) {
  const folder = await showDirectoryPicker({ mode: 'read' });
  let path = await folder.resolve(lesson.handle);
  let handle = lesson.handle;
  if (!path) {
    for await (const [name, entry] of folder.entries()) {
      if (entry.kind === 'file' && name.toLowerCase() === lesson.handle.name.toLowerCase()) {
        handle = entry; path = [name]; break;
      }
    }
  }
  if (!path) throw new Error('Choose the folder containing this EXE.');
  const next = { ...lesson, handle, folder, path: path.join('/') };
  await validateProgramFiles(next);
  await library('readwrite', table => table.put(next));
  await render();
  return next;
}
function missingFolder(lesson, error) {
  const dialog = document.createElement('dialog'); dialog.className = "lesson-import-dialog";
  const heading = document.createElement('h2'); heading.textContent = 'Choose the program folder';
  const message = document.createElement('p'); message.textContent = error.message;
  const choose = document.createElement('button'); choose.className = 'button'; choose.textContent = 'Choose folder';
  choose.onclick = async () => {
    try {
      await attachFolder(lesson); dialog.close();
      window.dispatchEvent(new CustomEvent('ubichi:navigate', { detail: { page: "lesson", gameId: `local:${lesson.id}` } }));
    } catch (error) { if (error.name !== 'AbortError') message.textContent = error.message; }
  };
  const cancel = document.createElement('button'); cancel.className = 'button'; cancel.textContent = 'Cancel'; cancel.onclick = () => dialog.close();
  dialog.append(heading, message, choose, cancel); dialog.onclose = () => dialog.remove(); document.body.append(dialog); dialog.showModal();
}
async function render() {
  const lessons = await library('readonly', table => table.getAll());
  artwork.splice(0).forEach(url => URL.revokeObjectURL(url));
  const cards = lessons.map(lesson => {
    const card = document.createElement('article'); card.className = "lesson-card personal-lesson";
    card.dataset.lessonName = lesson.name.toLocaleLowerCase();
    card.dataset.lessonId = `local:${lesson.id}`;
    const play = document.createElement('button'); play.type = 'button'; play.className = "lesson-launch lesson-art"; play.setAttribute('aria-label', `Open ${lesson.name}`); play.title = lesson.name;
    if (lesson.icon) {
      const image = new Image(320, 320); image.loading = 'lazy'; image.decoding = 'async'; image.src = URL.createObjectURL(lesson.icon); image.alt = ''; image.className = 'art-ready'; artwork.push(image.src); play.append(image);
    } else { const placeholder = icon('sports_esports'); placeholder.classList.add('cover-placeholder'); play.append(placeholder); }
    const launch = async () => {
      try {
        const latest = await library('readonly', table => table.get(lesson.id));
        await access(latest);
        await validateProgramFiles(latest);
        window.dispatchEvent(new CustomEvent('ubichi:navigate', { detail: { page: "lesson", gameId: `local:${lesson.id}` } }));
      } catch (error) {
        if (error.code === 'MISSING_PROGRAM_FILES') missingFolder(lesson, error);
        else report(error);
      }
    };
    play.addEventListener('click', launch);
    const caption = document.createElement('div'); caption.className = "lesson-caption";
    const name = document.createElement('button'); name.type = 'button'; name.className = "lesson-launch lesson-name"; name.textContent = lesson.name; name.addEventListener('click', launch);
    caption.append(name);
    const menu = document.createElement('details'); menu.className = "personal-lesson-menu";
    const summary = document.createElement('summary'); summary.setAttribute('aria-label', `${lesson.name} options`); summary.append(icon('settings'));
    const actions = document.createElement('div');
    const folder = document.createElement('button'); folder.type = 'button'; folder.textContent = 'Program folder'; folder.onclick = () => attachFolder(lesson).catch(report);
    const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Remove';
    remove.onclick = async () => { await library('readwrite', table => table.delete(lesson.id)); await render(); };
    actions.append(folder, remove); menu.append(summary, actions); caption.append(menu); card.append(play, caption); return card;
  });
  grid.replaceChildren(...cards);
  setYourLessonsFilter(activeFilter, search);
  matchCatalogSize();
}
async function add(handle, folder, path) {
  const file = await handle.getFile();
  const lesson = { id: crypto.randomUUID(), name: file.name.replace(/\.exe$/i, ''), handle, icon: await exeIcon(file), ...(folder ? { folder, path } : {}) };
  await library('readwrite', table => table.put(lesson));
  await render();
  try { await validateProgramFiles(lesson); }
  catch (error) {
    if (error.code === 'MISSING_PROGRAM_FILES') missingFolder(lesson, error);
    else throw error;
  }
}
async function chooseExecutable(entries) {
  if (entries.length === 1) return entries[0];
  return new Promise(resolve => {
    const dialog = document.createElement('dialog'); dialog.className = "lesson-import-dialog";
    const heading = document.createElement('h2'); heading.textContent = 'Choose a program';
    const choices = document.createElement('div'); choices.className = "lesson-import-choices";
    for (const entry of entries) {
      const button = document.createElement('button'); button.type = 'button'; button.textContent = entry.handle.name;
      button.addEventListener('click', () => { resolve(entry); dialog.close(); }); choices.append(button);
    }
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.textContent = 'Cancel'; cancel.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => { resolve(null); dialog.remove(); });
    dialog.append(heading, choices, cancel); document.body.append(dialog); dialog.showModal();
  });
}
document.getElementById("import-your-lesson")?.addEventListener('click', async () => {
  try {
    if (!window.showOpenFilePicker) throw new Error('Use a browser with local file access, such as Chromium.');
    const [handle] = await showOpenFilePicker({ multiple: false, types: [{ description: 'Windows program', accept: { 'application/octet-stream': ['.exe'] } }] });
    await add(handle);
  } catch (error) { report(error); }
});
document.getElementById("import-lesson-folder")?.addEventListener('click', async () => {
  try {
    if (!window.showDirectoryPicker) throw new Error('Folder import needs Chromium or another supported browser.');
    const folder = await showDirectoryPicker({ mode: 'read' });
    const entries = [];
    async function scan(directory, prefix = '') {
      for await (const [name, handle] of directory.entries()) {
        if (handle.kind === 'directory') await scan(handle, prefix + name + '/');
        else if (/\.exe$/i.test(name)) entries.push({ handle, path: prefix + name });
      }
    }
    await scan(folder);
    if (!entries.length) throw new Error('No EXE found in this folder.');
    entries.sort((a, b) => a.path.localeCompare(b.path));
    const selected = await chooseExecutable(entries);
    if (selected) await add(selected.handle, folder, selected.path);
  } catch (error) { report(error); }
});
render().catch(report);

export { setYourLessonsFilter as "setYour\u0047amesFilter" };
