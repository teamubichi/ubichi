import './prefs.js';
import './i18n.js';
import './panic.js';
import { prepareLessons } from './boot.js';
import { createLoader } from './loading.js';
if (window.name !== 'ubichi-player') {
  try {
    const response = await fetch(new URL('../json/math.json', import.meta.url));
    const lessons = await response.json();
    const id = location.pathname.split('/').at(-2);
    const lesson = lessons.find((entry) => entry.id === id || entry.url.split('/')[1] === id);
    if (lesson) {
      createLoader(document.body, {
        name: lesson.name,
        cover: new URL('../' + lesson.cover, import.meta.url).href,
      });
    }
  } catch {}
}
if (!(await prepareLessons())) {
  if (navigator.serviceWorker?.controller) {
    location.replace(new URL('play.html', location.href));
  } else {
    const status =
      document.getElementById('status') || document.querySelector('.loading-status');
    status.textContent = window.isSecureContext
      ? 'Game files could not start. Reload to retry.'
      : 'Open this game over HTTPS or localhost.';
  }
}
