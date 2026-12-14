(() => {
  let theme = 'auto';
  try { theme = localStorage.getItem('science:ublock-theme') || theme; } catch {}
  document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches));
})();
