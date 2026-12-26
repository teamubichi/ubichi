let active = null;

function average(list) {
  return list.length ? list.reduce((sum, value) => sum + value, 0) / list.length : 0;
}

function themeColor(name, fallback) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

const looks = {
  windows7: {
    chip: { padding: '3px 8px', border: '1px solid #767676', borderRadius: '3px', background: 'linear-gradient(#fff, #e4e5f0)', boxShadow: '2px 2px 3px #0006', color: '#575757', font: "12px/16px 'Segoe UI', sans-serif" },
    value: 'font-weight: 400; color: #000',
  },
  coverflow: {
    chip: { padding: '7px 12px', borderRadius: '8px', background: '#000000a6', color: '#ffffffb3', font: "bold 13px/16px 'Helvetica Neue', Helvetica, Arial, sans-serif" },
    value: 'font-weight: bold; color: #fff',
  },
};

function readout(doc, gpu) {
  const look = looks[document.documentElement.dataset.theme];
  const chip = doc.createElement('div');
  Object.assign(chip.style, {
    position: 'fixed',
    top: '12px',
    left: '12px',
    zIndex: '2147483647',
    display: 'flex',
    gap: '12px',
    padding: '6px 14px',
    borderRadius: '999px',
    background: themeColor('--surface', '#2b212b'),
    color: themeColor('--muted', '#c4b4bf'),
    font: "500 12px/16px 'Google Sans Flex Rounded', system-ui, sans-serif",
    pointerEvents: 'none',
    userSelect: 'none',
  }, look?.chip, { fontVariantNumeric: 'tabular-nums' });
  const values = {};
  for (const [key, unit] of [['fps', 'fps'], ['cpu', 'ms cpu'], ...(gpu ? [['gpu', 'ms gpu']] : [])]) {
    const item = doc.createElement('span');
    const value = doc.createElement('b');
    value.style.cssText = look?.value || `font-weight: 600; color: ${themeColor('--text', '#f5ebf1')}`;
    value.textContent = '0';
    item.append(value, ' ' + unit);
    chip.append(item);
    values[key] = value;
  }
  doc.body.append(chip);
  return { chip, values };
}

export async function showStats(frame) {
  hideStats();
  const view = frame?.contentWindow;
  if (!view || !window.ubichiPreferences.getSettings().perfStats) return;
  let StatsCore, canvas;
  try {
    ({ StatsCore } = await import('./vendor/stats-gl/core.js'));
    canvas = [...view.document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0];
  } catch {
    return;
  }
  if (frame.contentWindow !== view || !window.ubichiPreferences.getSettings().perfStats) return;
  let context = null;
  try { context = canvas?.getContext('webgl2'); } catch {}
  const stats = new StatsCore({ samplesLog: 30 });
  if (context?.getExtension('EXT_disjoint_timer_query_webgl2')) {
    stats.gl = context;
    stats.initializeGPUTracking();
  }
  const { chip, values } = readout(view.document, Boolean(stats.ext));
  const request = view.requestAnimationFrame;
  view.requestAnimationFrame = callback => request.call(view, time => {
    stats.begin();
    try { callback(time); } finally { stats.end(); }
  });
  const session = { view, request, stats, chip };
  let shown = 0;
  const tick = now => {
    if (active !== session) return;
    stats.endProfiling();
    stats.processGpuQueries();
    stats.updateAverages();
    stats.addToAverage(stats.calculateFps(), stats.averageFps);
    stats.resetCounters();
    if (now - shown > 250) {
      shown = now;
      values.fps.textContent = Math.round(average(stats.averageFps.logs));
      values.cpu.textContent = average(stats.averageCpu.logs).toFixed(1);
      if (values.gpu) values.gpu.textContent = average(stats.averageGpu.logs).toFixed(1);
    }
    request.call(view, tick);
  };
  active = session;
  request.call(view, tick);
}

export function hideStats() {
  if (!active) return;
  const { view, request, stats, chip } = active;
  active = null;
  try {
    view.requestAnimationFrame = request;
    stats.dispose();
    chip.remove();
  } catch {}
}
