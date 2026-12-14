importScripts('../../worker.js');
self.addEventListener('message', event => { if (event.data?.type === 'build-version') event.ports[0]?.postMessage("chuchel-browser-1-packed1"); });
