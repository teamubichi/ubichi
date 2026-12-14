export function startupStatus(state, { name, opening = false } = {}) {
  if (opening) return `Opening ${name}`;
  const labels = { download: 'Loading Wine files', compile: 'Preparing Wine', boot: 'Starting Wine', 'first-frame': 'Starting Wine', ready: 'Starting Wine' };
  const downloading = state?.phase === 'download' && state.download?.total > 0;
  const percent = downloading ? Math.min(100, Math.floor(state.download.done / state.download.total * 100)) : null;
  return (labels[state?.phase] || 'Starting Wine') + (percent === null ? '' : ` ${percent}%`);
}
