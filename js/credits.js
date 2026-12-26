const projects = [
  { name: 'fflate', by: 'Arjun Barrett', use: 'Loading', url: 'https://github.com/101arrowz/fflate', license: 'assets/lic/fflate-MIT.txt' },
  { name: 'Excalidraw', by: 'Excalidraw contributors', use: 'Language', url: 'https://github.com/excalidraw/excalidraw', license: 'assets/lic/excalidraw-MIT.txt' },
  { name: 'draw.io', by: 'JGraph and contributors', use: 'Language', url: 'https://github.com/jgraph/drawio', license: 'assets/lic/drawio-LICENSE.txt' },
  { name: 'flag-icons', by: 'Panayiotis Lipiridis and contributors', use: 'Language flags', url: 'https://github.com/lipis/flag-icons', license: 'assets/flg/LICENSE' },
  { name: 'Paper.js Meta Balls', by: 'Jürg Lehni, Jonathan Puckey; original algorithm by SATO Hiroyuki', use: 'Navbar coalescence geometry', url: 'https://paperjs.org/examples/meta-balls/', license: 'assets/lic/paper.txt' },
  { name: 'M3 Svelte', by: 'KTibow', use: 'Components, CSS and motion', url: 'https://kendell.dev/m3-svelte/', license: 'assets/lic/m3-svelte.txt' },
  { name: 'Material Symbols', by: 'Google', use: 'Icons', url: 'https://fonts.google.com/icons', license: 'assets/lic/material-icons-LICENSE.txt' },
  { name: 'Google Sans Flex', by: 'Google Sans Flex Authors', use: 'Typeface', url: 'https://github.com/googlefonts/googlesans-flex', license: 'assets/lic/GoogleSansFlex-OFL.txt' },
  { name: 'Svelte', by: 'Svelte contributors', use: 'Component runtime', url: 'https://svelte.dev/', license: 'assets/lic/svelte.txt' },
  { name: 'Dreamland', by: 'Mercury Workshop', use: 'Application state', url: 'https://github.com/MercuryWorkshop/dreamlandjs' },
  { name: 'Material Web', by: 'Google', use: 'Loading indicator', url: 'https://github.com/material-components/material-web', license: 'js/vendor/material/LICENSE' },
  { name: 'stats-gl', by: 'Renaud Rohlinger', use: 'Performance stats', url: 'https://github.com/RenaudRohlinger/stats-gl', license: 'js/vendor/stats-gl/LICENSE' },
  { name: 'Browsing engine', by: 'Mercury Workshop', use: 'Web browsing engine', url: 'https://github.com/MercuryWorkshop/scramjet', license: 'science/vendor/LICENSE' },
  { name: 'uBlock Origin', by: 'Raymond Hill and contributors', use: 'Network filtering', url: 'https://github.com/gorhill/uBlock', license: 'science/vendor/ublock/LICENSE.txt' },
  { name: 'EasyList and EasyPrivacy', by: 'EasyList contributors', use: 'Filter lists', url: 'https://easylist.to/', license: 'science/vendor/ublock/NOTICE.txt' },
  { name: 'GEX and Wine', by: 'GEX and Wine contributors', use: 'Imported Windows programs', url: 'https://github.com/HeyPuter/gex', license: 'gex/NOTICE.txt' },
  { name: 'Wine Demo', by: 'Wine Demo contributors', use: 'Expanded-memory runtime', url: 'https://github.com/HeyPuter/wine-demo', license: 'gex/m64/credits.html' },
  { name: 'jgenesis', by: 'jsgroth', use: 'Rust emulator engine', url: 'https://github.com/jsgroth/jgenesis', license: 'rust/sys/LICENSE' },
  { name: 'Cult of GBA BIOS', by: 'DenSinH and fleroviux', use: 'Game Boy Advance startup', url: 'https://github.com/Cult-of-GBA/BIOS', license: 'rust/sys/GBA-BIOS-LICENSE' },
  { name: 'EmulatorJS', by: 'EmulatorJS and libretro contributors', use: 'Compatibility engine', url: 'https://github.com/EmulatorJS/EmulatorJS' },
  { name: 'Blender', by: 'Blender Foundation and Puter', use: 'Blender app, GPL-2.0', url: 'https://github.com/HeyPuter/blender-wasm' },
  { name: 'Dolphin', by: 'Dolphin Emulator Project', use: 'Dolphin app, GPL-2.0 or later', url: 'https://github.com/dolphin-emu/dolphin' },
  { name: 'Azahar', by: 'Azahar Emulator contributors', use: 'Azahar app, GPL-2.0', url: 'https://github.com/azahar-emu/azahar' },
  { name: 'Eden', by: 'Eden Emulator contributors', use: 'Eden app, GPL-3.0', url: 'https://git.eden-emu.dev/eden-emu/eden' },
  { name: 'Godot', by: 'Godot Engine contributors', use: 'Godot app, MIT', url: 'https://github.com/godotengine/godot' },
  { name: 'Ruffle', by: 'Ruffle contributors', use: 'Flash games', url: 'https://ruffle.rs/', license: 'js/vendor/ruffle/LICENSE_MIT' },
  { name: 'Liberation, Selawik and Noto', by: 'Their font authors', use: 'Program fonts', url: 'gex/fonts/NOTICE.txt', license: 'gex/fonts/LICENSE' },
];
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function link(text, path) {
  const url = new URL(path, new URL('../', import.meta.url));
  if (!['http:', 'https:'].includes(url.protocol)) return element('span', text);
  const node = element('a', text);
  node.href = url.href; node.target = '_blank'; node.rel = 'noopener noreferrer';
  return node;
}
async function data(name) {
  const response = await fetch(new URL(`../json/${name}.json`, import.meta.url));
  if (!response.ok) throw new Error('Credits could not load. Close and try again.');
  return response.json();
}
export async function showCredits() {
  if (document.getElementById('credits-dialog')) return;
  const dialog = element('dialog', '', 'credits-dialog');
  dialog.id = 'credits-dialog'; dialog.setAttribute('aria-labelledby', 'credits-title');
  const header = element('div', '', 'credits-heading');
  const title = element('h2', 'Credits'); title.id = 'credits-title';
  const close = element('button', '', 'icon-button'); close.type = 'button'; close.setAttribute('aria-label', 'Close');
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); icon.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(icon.namespaceURI, 'use'); use.setAttribute('href', new URL('../assets/symbols.svg#close', import.meta.url).href); icon.append(use); close.append(icon);
  close.addEventListener('click', () => dialog.close());
  header.append(title, close);
  const content = element('div', '', 'credits-content');
  content.setAttribute('aria-busy', 'true'); content.append(element('p', 'Loading credits…'));
  dialog.append(header, content); dialog.addEventListener('close', () => dialog.remove()); document.body.append(dialog); dialog.showModal();
  try {
    const [lessons, sources, artwork] = await Promise.all([data('math'), data('sources'), data('art')]);
    const projectList = element('ul', '', 'credits-list');
    for (const project of projects) {
      const row = element('li'); const name = element('div', '', 'credit-name');
      name.append(link(project.name, project.url), element('span', project.by));
      const details = element('div', '', 'credit-detail'); details.append(element('span', project.use));
      if (project.license) details.append(link('License', project.license));
      row.append(name, details); projectList.append(row);
    }
    const lessonList = element('ul', '', 'credits-list credits-games');
    for (const lesson of lessons) {
      const row = element('li'); row.append(element('span', lesson.name, 'credit-name'));
      const details = element('div', '', 'credit-detail');
      if (lesson.developer) details.append(element('span', lesson.developer));
      if (sources[lesson.id]) details.append(link('Game source', sources[lesson.id]));
      for (const image of artwork.filter(item => item.id === lesson.id)) {
        if (image.artist && image.page) details.append(link(`Artwork: ${image.artist}`, image.page));
        else if (image.credit) details.append(element('span', image.credit));
      }
      if (details.childNodes.length) row.append(details);
      lessonList.append(row);
    }
    content.replaceChildren(element('h3', 'Design and code'), projectList, element('h3', 'Games and artwork'), element('p', 'Games and artwork belong to their respective creators.', 'credits-note'), lessonList);
  } catch (error) { content.replaceChildren(element('p', error.message)); }
  finally { content.removeAttribute('aria-busy'); }
}
