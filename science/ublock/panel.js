const api = () => parent.scienceBlocker;
const power = document.getElementById('switch');
power.setAttribute('aria-label', 'Enable blocking on this site');
function update() {
  const state = api()?.getState();
  if (!state) return;
  document.querySelector('#hostname span').textContent = state.host || 'No page open';
  document.body.classList.toggle('off', !state.enabled || !state.siteEnabled);
  power.setAttribute('aria-pressed', String(state.enabled && state.siteEnabled));
  document.getElementById('blocked').textContent = state.blocked.toLocaleString();
}
function toggle() {
  if (!api()) return;
  const state = api().getState();
  if (!state.enabled) api().setEnabled(true);
  else if (state.host) api().toggleSite();
  update();
}
power.addEventListener('click', toggle);
power.addEventListener('keydown', event => {
  if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggle(); }
});
document.getElementById('refresh').addEventListener('click', () => api()?.reload());
document.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link?.getAttribute('href')?.startsWith('ublock://')) return;
  event.preventDefault();
  parent.scienceOpenPage(link.getAttribute('href'));
});
update();
setInterval(update, 500);

const panes = document.getElementById('panes');
function sizePanel() {
  const height = Math.ceil(panes.getBoundingClientRect().height);
  const frame = parent.document.getElementById('ublock-popup');
  if (height && frame) frame.style.height = `${height}px`;
}
new ResizeObserver(sizePanel).observe(panes);
document.fonts.ready.then(sizePanel);
