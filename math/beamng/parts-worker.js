import {createReader} from './file-reader.js';
const base=new URL(self.registration.scope);
const read=createReader(base,self.fetch.bind(self));
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(url.origin!==base.origin||!['GET','HEAD'].includes(req.method))return;
  // The bundled Angular templates include absolute /ui/ references.
  const ui=url.pathname.startsWith('/ui/');
  if(!ui&&!url.pathname.startsWith(base.pathname))return;
  event.respondWith(read(req).catch(error=>{
    console.error('BeamNG file reader',error);
    return new Response(error.message,{status:502});
  }));
});
