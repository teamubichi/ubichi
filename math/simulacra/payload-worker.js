import {loadManifest,directoryName} from './stream-payload.mjs';
let configuration;
const configured=()=>configuration??=(async()=>{const manifest=await loadManifest(new URL('payload-manifest.json',self.registration.scope)),root=await navigator.storage.getDirectory(),directory=await root.getDirectoryHandle(directoryName(manifest),{create:true});let offset=0;
 const files=new Map();
 for(const entry of manifest.files){files.set(entry.path,{...entry,offset});offset+=entry.bytes;}
 return{manifest,directory,files};})();
const isolated=response=>{if(response.type==='opaque')return response;const headers=new Headers(response.headers);headers.set('Cross-Origin-Opener-Policy','same-origin');headers.set('Cross-Origin-Embedder-Policy','require-corp');headers.set('Cross-Origin-Resource-Policy','same-origin');return new Response(response.body,{status:response.status,statusText:response.statusText,headers});};
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url),base=new URL(self.registration.scope);if(url.origin!==base.origin||!url.pathname.startsWith(base.pathname))return;
 event.respondWith((async()=>{
  let path;try{path=decodeURIComponent(url.pathname.slice(base.pathname.length));}catch{return isolated(new Response('Invalid path',{status:400}));}
  const config=await configured(),entry=config.files.get(path);
  if(!entry)return isolated(await fetch(event.request));
  if(!config.ready){try{const marker=await(await config.directory.getFileHandle('.complete')).getFile();if(await marker.text()!==config.manifest.id)throw Error('marker');config.ready=true;}catch{return isolated(new Response('Payload is not verified. Retry loading.',{status:503}));}}
  if(!['GET','HEAD'].includes(event.request.method))return isolated(new Response('Method not allowed',{status:405,headers:{Allow:'GET, HEAD'}}));
  let file;try{const archive=await(await config.directory.getFileHandle('payload.bin')).getFile();
   if(archive.size!==config.manifest.bytes)throw Error('size');
   file=archive.slice(entry.offset,entry.offset+entry.bytes,entry.mime);}catch{return isolated(new Response('Payload is not ready. Retry loading.',{status:503}));}
  const headers=new Headers({'Content-Type':entry.mime,'Content-Length':String(file.size),'Accept-Ranges':'bytes','Cache-Control':'no-store'}),range=event.request.headers.get('Range');
  let first=0,last=file.size-1,status=200;
  if(range&&!event.request.headers.has('If-Range')){
   const match=/^bytes=(\d*)-(\d*)$/.exec(range);let valid=!!match&&(match[1]!==''||match[2]!=='');
   if(valid){if(match[1]!==''){first=Number(match[1]);last=match[2]===''?last:Math.min(Number(match[2]),last);}else{const suffix=Number(match[2]);first=Math.max(0,file.size-suffix);valid=suffix>0;}valid=valid&&Number.isSafeInteger(first)&&Number.isSafeInteger(last)&&first>=0&&first<=last&&first<file.size;}
   if(!valid){headers.set('Content-Range','bytes */'+file.size);headers.set('Content-Length','0');return isolated(new Response(null,{status:416,headers}));}status=206;headers.set('Content-Range',`bytes ${first}-${last}/${file.size}`);headers.set('Content-Length',String(last-first+1));
  }
  const body=event.request.method==='HEAD'?null:status===206?file.slice(first,last+1).stream():file.stream();return isolated(new Response(body,{status,headers}));
 })().catch(error=>isolated(new Response('Payload service error: '+error.message,{status:503}))));
});
