import { startPlaytime, stopPlaytime } from "./time.js";
import { finishLessonSaving } from './save.js';
import { createLoader } from "./loading.js";
import { setupTouchPlayer } from "./touch.js";
import { importLessonSaves } from "./backup.js";
import { prepareLessons, preparePackedScope } from "./boot.js";
import { showStats, hideStats } from './perf.js';
import { openInTab, inGameTab } from './launch.js';
import { unlockTheme, countClicks } from './secrets.js';
import { jspiMissing, needsComputer } from './inp.js';
const player = document.getElementById("player");
const stage = document.getElementById("player-stage");
const loading = document.getElementById("lesson-loading");
const muteButton = document.getElementById("mute-lesson");
let currentLesson = null;
let loader;
let frame;
const touchPlayer = setupTouchPlayer(player, stage, () => frame, restoreSaves);
async function restoreSaves(data) {
  const lesson = currentLesson;
  const saved = document.getElementById('favorite-lesson')?.getAttribute('aria-pressed') === 'true';
  closeLesson();
  const request = launchId;
  const task = releasing.then(()=>importLessonSaves(data));
  releasing = task.catch(()=>{});
  try { await task; }
  catch (error) { window.alert('Restore failed: '+error.message); }
  finally { if (request === launchId) await openLesson(lesson,saved); }
}
let desktopFrame, desktopLesson;
let addFilesButton;
let launchId = 0;
let closeTimer = 0;
let muted = false;
let releasing = Promise.resolve();
const retiring = new WeakSet();
let screenLock = null;
async function holdScreen() {
  if (!currentLesson || screenLock || document.hidden || !window.ubichiPreferences.getSettings().keepAwake) return;
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (!currentLesson || screenLock) return lock.release();
    screenLock = lock;
    lock.addEventListener('release', () => { if (screenLock === lock) screenLock = null; });
  } catch {}
}
function releaseScreen() {
  screenLock?.release().catch(() => {});
  screenLock = null;
}
document.addEventListener('visibilitychange', holdScreen);
window.addEventListener('ubichi:settings-change', () => {
  const settings = window.ubichiPreferences.getSettings();
  if (settings.keepAwake) holdScreen();
  else releaseScreen();
  if (!settings.perfStats) hideStats();
  else if (currentLesson && stage.classList.contains('is-ready')) showStats(frame);
});
try {
  muted = localStorage.getItem("ubichi:muted") === "true";
} catch {}
function motionTime(duration) {
  return player.closest(".reduce-motion") ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
    ? 0
    : duration;
}
function updateMuteButton() {
  if (!muteButton) return;
  const label = muted ? "Unmute" : "Mute";
  muteButton.setAttribute("aria-pressed", String(muted));
  muteButton.setAttribute("aria-label", label);
  muteButton.title = label;
  muteButton
    .querySelector("use")
    .setAttribute(
      "href",
      `assets/symbols.svg#${muted ? "volume_off" : "volume_up"}`,
    );
}
function sendToLesson(type, data = {}) {
  frame?.contentWindow?.postMessage(
    { source: "ubichi-player", type, ...data },
    location.origin,
  );
}
function applyMute(target = frame) {
  try {
    target?.contentWindow?.ubichiSetMuted?.(muted);
  } catch {}
  if (target === frame) sendToLesson("mute", { muted });
}
function setMuted(value) {
  muted = value;
  try {
    localStorage.setItem("ubichi:muted", String(muted));
  } catch {}
  updateMuteButton();
  applyMute();
}
function finishLoading() {
  if (currentLesson?.local && addFilesButton) addFilesButton.hidden = false;
  loader?.hide();
  const firstReady = !stage.classList.contains('is-ready');
  stage.classList.add("is-ready");
  touchPlayer.ready();
  if (firstReady && window.ubichiPreferences.getSettings().gameAutoFullscreen) setImmersive(true);
  if (firstReady) showStats(frame);
  if (firstReady && currentLesson && !currentLesson.local) startPlaytime(currentLesson.id);
  frame?.focus();
}
export function setPlayerFavorite(saved) {
  const button = document.getElementById("favorite-lesson");
  const label = saved ? "Unfavorite game" : "Favorite game";
  if (!button) return;
  button.setAttribute("aria-pressed", String(saved));
  button.setAttribute("aria-label", label);
  button.title = label;
}
function unsupported() {
  loader.error(
    needsComputer()
      ? "This one can't run on iPhone or iPad yet. Try it on a computer."
      : "This game needs Chrome or Edge 137 or newer. Update your browser to play it.",
    { retry: false, skip: false, exact: true },
  );
}
export async function openLesson(lesson, saved = false) {
  closeLesson();
  const request = launchId;
  currentLesson = lesson;
  holdScreen();
  if (window.ubichiPreferences.getSettings().startMuted) setMuted(true);
  player.hidden = false;
  loading.hidden = false;
  document.getElementById("player-title").textContent = lesson.name;
  const reloadButton = document.getElementById("reload-lesson");
  if (reloadButton) reloadButton.hidden = lesson.local === true;
  if (lesson.local === true && lesson.id?.startsWith('local:')) {
    const anchor = document.getElementById("favorite-lesson");
    if (anchor) anchor.after(addFilesButton);
    else document.querySelector('.player-actions')?.append(addFilesButton);
    addFilesButton.hidden = true;
  } else addFilesButton?.remove();
  if (muteButton) muteButton.hidden = lesson.app === true;
  setPlayerFavorite(saved);
  await touchPlayer.open(lesson);
  if (request !== launchId) return;
  loader = createLoader(loading, lesson, {
    skip: lesson.local ? undefined : finishLoading,
    skipId: "skip-loading",
    retry: () =>
      openLesson(
        lesson,
        document
          .getElementById("favorite-lesson")
          ?.getAttribute("aria-pressed") === "true",
      ),
  });
  await releasing;
  if (request !== launchId) return;
  if (lesson.useFrameUrl) {
    try {
      const entry = new URL(lesson.url, location.href);
      if (entry.origin !== location.origin || location.protocol === 'file:') {
        throw Error("This build needs shared memory. Open Ubichi with its game files on localhost or HTTPS.");
      }
      const { prepareGame } = await import(new URL('prepare.js', entry).href);
      if (await prepareGame(entry.href, lesson.id)) return;
    } catch (error) {
      if (request === launchId) loader.error(error.message, { skip: false });
      return;
    }
    if (request !== launchId) return;
  }
  if (lesson.jspi && jspiMissing()) return unsupported();
  if (!lesson.external && "serviceWorker" in navigator) {
    try {
      if (await prepareLessons({ reload: false })) return;
    } catch (error) {
      if (inGameTab() && top.ubichiDirect) return top.ubichiDirect();
      if (request === launchId) loader.error(error.message, { skip: false });
      return;
    }
    if (request !== launchId) return;
    if (!navigator.serviceWorker.controller) {
      loader.error(
        "Game files could not start. Open this site over HTTPS or localhost.",
      );
      return;
    }
  }
  if (lesson.threads && !globalThis.crossOriginIsolated && jspiMissing()) return unsupported();
  if (new URL(lesson.url, location.href).origin !== location.origin) {
    loader.error("This game needs local files before it can be played.", {
      retry: false,
      skip: false,
    });
    return;
  }
  if (lesson.packed) {
    try { await preparePackedScope(lesson.url); } catch (error) {
      if (request === launchId) loader.error(error.message, { skip: false });
      return;
    }
    if (request !== launchId) return;
  }
  if (lesson.local && desktopFrame?.contentWindow?.ubichiDesktopAlive?.()) {
    frame = desktopFrame; frame.hidden = false;
    applyMute();
    finishLoading();
    try {
      await frame.contentWindow.ubichiOpenGame(lesson.id);
      if (request === launchId) finishLoading();
    } catch (error) { console.error('Opening desktop app:', error); finishLoading(); }
    return;
  }
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  if (request !== launchId) return;
  frame = document.createElement("iframe");
  const launchedFrame = frame;
  frame.name = "ubichi-player";
  frame.title = lesson.name;
  frame.src = lesson.url;
  frame.allow = "autoplay; fullscreen; gamepad; cross-origin-isolated" + (lesson.app ? "; microphone *; midi *" : lesson.microphone ? "; microphone *" : "");
  frame.addEventListener("error", () => {
    if (frame === launchedFrame)
      loader.error("The game could not load. Retry.");
  });
  if (lesson.external) frame.credentialless = true;
  frame.addEventListener("load", () => {
    if (frame !== launchedFrame) return;
    applyMute();
    if (!lesson.loader) finishLoading();
  });
  if (lesson.local) {
    desktopFrame = frame; desktopLesson = lesson;
  }
  stage.append(frame);
}
function hidePlayer() {
  clearTimeout(closeTimer);
  player.classList.remove("closing");
  setImmersive(false);
  const jobs = [];
  for (const child of [...stage.children]) {
    if (child === desktopFrame && child.contentWindow?.ubichiDesktopAlive?.()) {
      child.hidden = true;
      try { child.contentWindow?.ubichiSetMuted?.(true); } catch {}
    } else {
      if (retiring.has(child)) continue;
      retiring.add(child);
      child.hidden = true;
      const target = child.contentWindow;
      jobs.push((async () => {
        try {
          target?.ubichiSetMuted?.(true);
          await finishLessonSaving(target);
          let timer;
          try {
            const quit = target?.unityInstance?.Quit?.() || target?.ubichiDisposeGame?.();
            await Promise.race([Promise.resolve(quit), new Promise(resolve => { timer = setTimeout(resolve, 1500); })]);
          } finally { clearTimeout(timer); }
        } catch {} finally {
          try { child.src = 'about:blank'; } catch {}
          child.remove();
        }
      })());
      if (child === desktopFrame) desktopFrame = desktopLesson = null;
    }
  }
  releasing = Promise.allSettled([releasing, ...jobs]);
  stage.classList.remove("is-ready");
  player.hidden = true;
}
export function closeLesson({ animate = false } = {}) {
  launchId++;
  stopPlaytime();
  touchPlayer.close();
  addFilesButton?.remove();
  loader?.dispose();
  loading.hidden = true;
  const duration = motionTime(120);
  if (
    animate &&
    duration &&
    !player.hidden &&
    !player.classList.contains("closing")
  ) {
    sendToLesson("mute", { muted: true });
    try {
      frame?.contentWindow?.ubichiSetMuted?.(true);
    } catch {}
    player.classList.add("closing");
    closeTimer = setTimeout(hidePlayer, duration);
  } else if (!animate || !player.classList.contains("closing")) {
    hidePlayer();
  }
  currentLesson = null;
  releaseScreen();
  hideStats();
  frame = null;
  if (fullscreenElement()) exitFullscreen();
}
function fullscreenElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}
function exitFullscreen() {
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  try {
    Promise.resolve(exit?.call(document)).catch(() => {});
  } catch {}
}
function updateFullscreenButton() {
  const active =
    Boolean(fullscreenElement()) || player.classList.contains("immersive");
  const button = document.getElementById("fullscreen-lesson");
  if (!button) return;
  const label = active ? "Exit full screen" : "Full screen";
  button.setAttribute("aria-label", label);
  button.title = label;
  button
    .querySelector("use")
    .setAttribute(
      "href",
      `assets/symbols.svg#${active ? "fullscreen_exit" : "fullscreen"}`,
    );
}
function setImmersive(active) {
  player.classList.toggle("immersive", active);
  const exit = document.getElementById("exit-immersive");
  if (exit) exit.hidden = !active;
  updateFullscreenButton();
  if (active) frame?.focus();
}
async function fullscreenLesson() {
  if (fullscreenElement()) {
    exitFullscreen();
    return;
  }
  if (player.classList.contains("immersive")) {
    setImmersive(false);
    return;
  }
  const target = player;
  const request = target.requestFullscreen || target.webkitRequestFullscreen;
  if (
    (document.fullscreenEnabled || document.webkitFullscreenEnabled) &&
    request
  ) {
    try {
      await request.call(target);
      return;
    } catch {}
  }
  setImmersive(true);
}
export function setupPlayer({ onClose, onFavorite }) {
  const addFiles = document.createElement('button');
  addFilesButton = addFiles;
  addFiles.id = "add-lesson-files"; addFiles.type = 'button'; addFiles.hidden = true;
  addFiles.className = 'icon-button';
  addFiles.setAttribute('aria-label', 'Add files to game'); addFiles.title = 'Add files to game';
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('aria-hidden', 'true');
  const symbol = document.createElementNS(icon.namespaceURI, 'use');
  symbol.setAttribute('href', 'assets/symbols.svg#file_upload'); icon.append(symbol); addFiles.append(icon);
  const picker = document.createElement('input'); picker.type = 'file'; picker.multiple = true; picker.hidden = true;
  player.append(picker);
  function sendFiles(files, point) {
    if (!currentLesson?.local || !frame || !files.length) return;
    sendToLesson('files', { files, point });
  }
  addFiles.addEventListener('click', () => picker.click());
  picker.addEventListener('change', () => { sendFiles(Array.from(picker.files)); picker.value = ''; });
  const hasFiles = event => Array.from(event.dataTransfer?.types || []).includes('Files');
  window.addEventListener('dragover', event => {
    if (!player.hidden && currentLesson?.local && hasFiles(event)) {
      event.preventDefault(); event.dataTransfer.dropEffect = 'copy';
    }
  });
  window.addEventListener('drop', event => {
    if (player.hidden || !currentLesson?.local || !hasFiles(event)) return;
    event.preventDefault();
    const box = frame?.getBoundingClientRect();
    const inside = box && event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    sendFiles(Array.from(event.dataTransfer.files), inside ? { x: event.clientX - box.left, y: event.clientY - box.top } : undefined);
  });
  for (const button of document.querySelectorAll(".player-toolbar button")) {
    button.title = button.getAttribute("aria-label");
  }
  const barClick = countClicks(7, () => unlockTheme('windows7'));
  document.querySelector('.player-toolbar')?.addEventListener('click', event => {
    if (!event.target.closest('button, a, input')) barClick();
  });
  updateMuteButton();
  muteButton?.addEventListener("click", () => setMuted(!muted));
  window.addEventListener("storage", (event) => {
    if (event.key !== "ubichi:muted") return;
    muted = event.newValue === "true";
    updateMuteButton();
    applyMute();
  });
  document.getElementById("close-lesson")?.addEventListener("click", () => {
    if (window.ubichiPreferences.getSettings().confirmExit && !window.confirm(window.ubichiI18n?.t('Close this game?') || 'Close this game?')) return;
    onClose();
  });
  document
    .getElementById("favorite-lesson")
    ?.addEventListener("click", onFavorite);
  document.getElementById("reload-lesson")?.addEventListener("click", () => {
    if (currentLesson)
      openLesson(
        currentLesson,
        document
          .getElementById("favorite-lesson")
          ?.getAttribute("aria-pressed") === "true",
      );
  });
  document
    .getElementById("fullscreen-lesson")
    ?.addEventListener("click", fullscreenLesson);
  document.getElementById("new-tab")?.addEventListener("click", () => {
    if (currentLesson && openInTab(currentLesson)) onClose();
  });
  window.addEventListener("message", (event) => {
    if (
      event.origin !== location.origin ||
      event.source !== frame?.contentWindow ||
      event.data?.source !== "ubichi-game"
    )
      return;
    if (event.data.type === 'prepare') {
      const source = event.source;
      prepareLessons({ reload: false }).then(reloading => {
        if (!reloading && source === frame?.contentWindow) {
          const url = frame.src;
          frame.src = url;
        }
      }).catch(error => {
        if (source === frame?.contentWindow) loader?.error(error.message, { skip: false });
      });
    }
    if (event.data.type === "ready") finishLoading();
    if (event.data.type === "loading") applyMute();
    if (event.data.type === "progress") loader?.status(event.data.text);
    if (event.data.type === "error") loader?.error(event.data.text, { skip: !currentLesson?.local });
    if (event.data.type === "unsupported") {
      if (jspiMissing()) unsupported();
      else loader?.error(event.data.text, { retry: false, skip: false, exact: true });
    }
  });
  document
    .getElementById("exit-immersive")
    ?.addEventListener("click", () => setImmersive(false));
  document.addEventListener("fullscreenchange", updateFullscreenButton);
  document.addEventListener("webkitfullscreenchange", updateFullscreenButton);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && player.classList.contains("immersive"))
      setImmersive(false);
  });
}

export { openLesson as "open\u0047ame", closeLesson as "close\u0047ame" };
