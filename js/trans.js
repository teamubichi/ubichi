let loading;
export const defaultRelay = 'wss://truffled.cfd/wisp/';
let relay = defaultRelay;

export function pingRelay(server, signal) {
  return new Promise((resolve, reject) => {
    const start = performance.now();
    const socket = new WebSocket(server);
    socket.binaryType = 'arraybuffer';
    const timeout = setTimeout(() => finish('Server timed out.'), 8000);
    const cancel = () => finish('Canceled');
    function finish(error) {
      const ms = Math.round(performance.now() - start);
      clearTimeout(timeout);
      signal.removeEventListener('abort', cancel);
      socket.onclose = socket.onerror = socket.onmessage = null;
      socket.close();
      if (error) reject(new Error(error));
      else resolve(ms);
    }
    signal.addEventListener('abort', cancel, { once: true });
    socket.onclose = socket.onerror = () => finish('Could not reach this server.');
    socket.onmessage = ({ data }) => {
      if (!(data instanceof ArrayBuffer) || data.byteLength < 9) return finish('Invalid Wisp response.');
      const packet = new DataView(data);
      if (packet.getUint8(0) !== 3 || packet.getUint32(1, true) !== 0) return finish('Invalid Wisp response.');
      finish();
    };
  });
}

export function normalizeRelay(value) {
  try {
    const url = new URL(value.trim());
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.protocol !== 'wss:' && !(local && url.protocol === 'ws:')) return '';
    if (url.username || url.password || url.href.includes('#')) return '';
    return url.href;
  } catch { return ''; }
}

export function configureBrowseRelay() {
  try {
    relay = normalizeRelay(localStorage.getItem('ubichi:wisp-server') || '') || defaultRelay;
  } catch { relay = defaultRelay; }
  return relay;
}

export function getScienceTransport() {
  loading ||= import('../science/vendor/transport.mjs').then(async ({ default: Transport }) => {
    const transport = new Transport({ wisp: relay });
    await transport.init();
    return transport;
  }).catch(error => { loading = undefined; throw error; });
  return loading;
}
