let promptEvent;
addEventListener('beforeinstallprompt', event => { promptEvent = event; });
addEventListener('appinstalled', () => { promptEvent = null; });
window.ubichiInstallApp = async () => {
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return 'Already installed';
  if (promptEvent) {
    const event = promptEvent; promptEvent = null;
    try { await event.prompt(); await event.userChoice; return ''; }
    catch {}
  }
  return /iPhone|iPad|iPod/.test(navigator.userAgent) ? 'Use Share → Add to Home Screen.' : 'Open your browser menu and choose Install app or Add to Home Screen.';
};
