(() => {
  if (location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return;
  if (document.querySelector('script[data-analytics][src*="googletagmanager.com/gtm.js?id=GTM-KW8QC5RQ"]')) return;
  window.dataLayer ||= [];
  window.gtag ||= function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
  const script = document.createElement('script');
  script.async = true;
  script.dataset.analytics = 'true';
  script.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-KW8QC5RQ';
  document.head.append(script);
})();
