let pending;
export function loadSites() {
  return pending ||= fetch(new URL('../json/sites.json', import.meta.url)).then(response => {
    if (!response.ok) throw new Error('Site list could not load');
    return response.json();
  }).then(sites => sites.filter(site => /^[a-z][a-z0-9-]{0,40}$/.test(site.id) && /^https:\/\//.test(site.url)));
}
