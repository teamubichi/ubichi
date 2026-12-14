let promptEvent;
addEventListener('beforeinstallprompt', event => { event.preventDefault(); promptEvent = event; });
window.ubichiInstallApp = async () => {
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return 'Already installed';
  if (promptEvent) {
    const event = promptEvent; promptEvent = null;
    await event.prompt(); await event.userChoice;
    return '';
  }
  return /iPhone|iPad|iPod/.test(navigator.userAgent) ? 'Use Share → Add to Home Screen.' : 'Open your browser menu and choose Install app or Add to Home Screen.';
};
