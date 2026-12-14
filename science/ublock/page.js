const api = parent.scienceBlocker;
const view = document.body.dataset.view;
const state = api?.getState();
if (view === 'settings' && state) {
  const enabled = document.getElementById('enabled');
  const rules = document.getElementById('rules');
  enabled.checked = state.enabled;
  rules.value = state.rules;
  enabled.addEventListener('change', () => api.setEnabled(enabled.checked));
  document.getElementById('save').addEventListener('click', () => { api.setRules(rules.value); document.getElementById('status').textContent = 'Filters applied'; });
}
if (view === 'log') {
  const list = document.getElementById('requests');
  for (const text of state?.log || []) { const item = document.createElement('li'); item.textContent = text; list.append(item); }
  if (!list.children.length) document.getElementById('status').textContent = 'No requests blocked on this page.';
}
