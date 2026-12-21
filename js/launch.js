const t = text => window.ubichiI18n?.t(text) || text;
const safe = value => JSON.stringify(value).replaceAll('<', '\\u003c');
const markup = value => String(value).replace(/[&<>"]/g, character => `&#${character.charCodeAt(0)};`);

function metered() {
  const link = navigator.connection;
  return Boolean(link && (link.saveData || link.type === 'cellular' || /2g/.test(link.effectiveType || '')));
}

function amount(bytes) {
  return bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.round(bytes / 1e6)} MB`;
}

async function downloadSize(lesson) {
  try {
    const response = await fetch(lesson.url.replace(/[^/]*$/, '') + 'pack.json');
    if (!response.ok) return 0;
    return (await response.json()).bytes || 0;
  } catch {
    return 0;
  }
}

function confirmDownload(lesson, bytes) {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'download-dialog';
    dialog.innerHTML = `<form method="dialog">
      <svg aria-hidden="true"><use href="assets/symbols.svg#download"></use></svg>
      <h2></h2>
      <p></p>
      <div class="dialog-actions">
        <button class="text-button" value="cancel"></button>
        <button class="button" value="play"></button>
      </div>
    </form>`;
    dialog.querySelector('h2').textContent = t('Large download');
    dialog.querySelector('p').textContent = `${lesson.name} can use up to ${amount(bytes)} of mobile data.`;
    dialog.querySelector('[value="cancel"]').textContent = t('Cancel');
    dialog.querySelector('[value="play"]').textContent = t('Play');
    dialog.addEventListener('close', () => {
      resolve(dialog.returnValue === 'play');
      dialog.remove();
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}

export function checkDownload(lesson) {
  if (lesson.local || !window.ubichiPreferences.getSettings().warnDownloads || !metered()) return true;
  return downloadSize(lesson).then(bytes => bytes < 5e7 || confirmDownload(lesson, bytes));
}

export function inGameTab() {
  try {
    return top.name.startsWith('ubichi-game-');
  } catch {
    return false;
  }
}

export function openInTab(lesson) {
  let shell, page;
  try {
    shell = top;
    page = new URL(shell.location.href);
  } catch {
    return false;
  }
  page.search = '';
  page.hash = 'games';
  const home = page.href;
  page.hash = '';
  page.searchParams.set('game', lesson.id);
  const name = 'ubichi-game-' + Date.now().toString(36);
  if (page.protocol === 'file:') return Boolean(open(page.href, name));
  const icon = shell.document.querySelector('link[rel~="icon"]')?.href || '';
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${markup(shell.document.title)}</title><link rel="icon" href="${markup(icon)}">
<style>html,body{margin:0;height:100%;overflow:hidden;background:#000}iframe{display:block;width:100%;height:100%;height:100dvh;border:0}</style>
<iframe src="${markup(page.href)}" allow="autoplay; fullscreen; gamepad; clipboard-read; clipboard-write; screen-wake-lock; cross-origin-isolated" allowfullscreen></iframe>
<script>
const home = ${safe(home)};
const game = ${safe(page.href)};
window.ubichiLeave = () => {
  if (opener && !opener.closed) close();
  setTimeout(() => { name = ''; location.replace(home); }, 150);
};
window.ubichiDirect = () => location.replace(game);
history.pushState(null, '');
addEventListener('popstate', () => ubichiLeave());
</script>`;
  return Boolean(open(URL.createObjectURL(new Blob([html], { type: 'text/html' })), name));
}

export function leaveGameTab() {
  const shell = top;
  if (shell.ubichiLeave) return shell.ubichiLeave();
  const home = new URL(shell.location.href);
  home.search = '';
  home.hash = 'games';
  if (shell.opener && !shell.opener.closed) shell.close();
  setTimeout(() => {
    shell.name = '';
    shell.location.replace(home.href);
  }, 150);
}
