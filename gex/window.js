export function appWindow(windows, { desktop = false } = {}) {
  const visible = windows.filter(window => window.role === 1 &&
    (window.paints > 0 || (window.glShown && window.glFrame > 0 && window.glCanvas?.isConnected)) &&
    window.width > 1 && window.height > 1 && !window.closed && window.canvas?.isConnected &&
    !/^(?:Wine System Tray|WineAppBar|Shell_TrayWnd|Program Manager|explorer)$/i.test(window.title?.trim() || ''));
  const isDesktop = window => /^(?:Wine Desktop|(?:shell|ubichi) - Wine desktop|Desktop)$/i.test(window.title?.trim() || '');
  return visible.find(window => !isDesktop(window)) || (desktop ? visible.find(isDesktop) : undefined);
}
export function watchAppWindow({ windows, ready, waiting, interval = 250, desktop = false }) {
  let ticks = 0;
  const timer = setInterval(() => {
    const window = appWindow(windows(), { desktop });
    if (window) {
      clearInterval(timer);
      ready(window);
    } else if (++ticks === 120) waiting();
  }, interval);
  return () => clearInterval(timer);
}
