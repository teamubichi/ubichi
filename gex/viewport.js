import { desktopSize } from './desktop.js';
export function desktopLayout(width, height, quality = 'balanced') {
  const size = desktopSize(width, height, quality);
  return { ...size, scaleX: width / size.w, scaleY: height / size.h };
}
export function observeDesktopViewport(display, { getSession, getDesktop, wineDesktop = false, getQuality = () => 'balanced',
  ResizeObserver: Observer = globalThis.ResizeObserver, target = globalThis,
  requestFrame = requestAnimationFrame, cancelFrame = cancelAnimationFrame } = {}) {
  let frame = null, disposed = false, lastSize = '', lastDesktop, lastSession;
  function update() {
    frame = null;
    if (disposed || display.clientWidth <= 0 || display.clientHeight <= 0) return;
    const surface = display.querySelector('.gex-desktop');
    if (!surface) return;
    const { w, h, scaleX, scaleY } = desktopLayout(display.clientWidth, display.clientHeight, getQuality());
    const size = `${w}x${h}`, session = getSession?.(), desktop = getDesktop?.();
    if (size !== lastSize || desktop !== lastDesktop || session !== lastSession) {
      session?.resize({ w, h });
      desktop?.resizeOutput?.(w, h);
      lastSize = size; lastDesktop = desktop; lastSession = session;
    }
    Object.assign(surface.style, { position: 'absolute', left: '0px', top: '0px',
      width: `${w}px`, height: `${h}px`, transformOrigin: '0 0', transform: `scale(${scaleX}, ${scaleY})` });
    if (wineDesktop) for (const window of desktop?.windows?.() || []) {
      if (window.role === 1 && !window.closed &&
          /^(?:Wine Desktop|(?:shell|ubichi) - Wine desktop|Desktop)$/i.test(window.title?.trim() || '') &&
          (window.width !== w || window.height !== h)) window.resize(w, h);
    }
  }
  function refresh() { if (!disposed && frame === null) frame = requestFrame(update); }
  const observer = Observer ? new Observer(refresh) : null;
  observer?.observe(display);
  target.addEventListener('resize', refresh);
  target.addEventListener('fullscreenchange', refresh);
  refresh();
  return {
    refresh,
    dispose() {
      disposed = true; observer?.disconnect();
      if (frame !== null) cancelFrame(frame);
      target.removeEventListener('resize', refresh);
      target.removeEventListener('fullscreenchange', refresh);
    },
  };
}
