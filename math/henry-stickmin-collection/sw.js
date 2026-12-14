importScripts('../../worker.js');
self.addEventListener('message', event => { if (event.data?.type === 'build-version') event.ports[0]?.postMessage("2b6b0751482aedaa3748-packed1"); });
