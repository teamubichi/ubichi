const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const hash=async bytes=>hex(await crypto.subtle.digest('SHA-256',bytes));
const integer=x=>Number.isSafeInteger(x)&&x>=0;
export function validateManifest(m){
 if(m.format!=='simulacra-browser-stream-v1'||m.compression!=='gzip'||!integer(m.part_limit_bytes)||!m.part_limit_bytes||m.part_limit_bytes>20000000||!Array.isArray(m.parts)||!m.parts.length||!Array.isArray(m.files)||!m.files.length||!/^[a-f0-9]{64}$/.test(m.id)||!/^[a-f0-9]{64}$/.test(m.sha256))throw Error('Unsupported or invalid payload manifest');
 let compressed=0,unpacked=0;const paths=new Set();
 for(const [i,p] of m.parts.entries()){if(p.order!==i+1||p.path!==`payloads/archive.gz.part${String(i+1).padStart(4,'0')}`||!integer(p.bytes)||!p.bytes||p.bytes>m.part_limit_bytes||!/^[a-f0-9]{64}$/.test(p.sha256))throw Error('Invalid numbered payload part');compressed+=p.bytes;}
 for(const [i,f] of m.files.entries()){if(f.order!==i+1||typeof f.path!=='string'||f.path==='.complete'||f.path.split('/').some(p=>!p||p==='.'||p==='..')||/[\\:?#\u0000-\u001f]/.test(f.path)||paths.has(f.path)||!integer(f.bytes)||!/^[a-f0-9]{64}$/.test(f.sha256)||typeof f.mime!=='string'||/[\r\n]/.test(f.mime))throw Error('Invalid file entry');paths.add(f.path);unpacked+=f.bytes;}
 if(!integer(m.bytes)||unpacked!==m.bytes||!integer(m.compressed_bytes)||compressed!==m.compressed_bytes)throw Error('Payload sizes do not match the manifest');return m;
}
export async function loadManifest(url,fetcher=fetch){const response=await fetcher(url,{cache:'no-store'});if(!response.ok)throw Error('Payload manifest: HTTP '+response.status);const manifest=validateManifest(await response.json());if(await hash(new TextEncoder().encode(JSON.stringify(manifest.files)))!==manifest.id)throw Error('Payload file list checksum mismatch');return manifest;}
export const directoryName=m=>'simulacra-indexed-'+m.id;
export async function isPrepared(directory,manifest){
 try{
  const marker=await(await directory.getFileHandle('.complete')).getFile();
  return await marker.text()===manifest.id &&
   (await(await directory.getFileHandle('payload.bin')).getFile()).size===manifest.bytes;
 }catch(e){if(e.name==='NotFoundError')return false;throw e;}
}
// A broken connection should only cost one part, not the entire archive.
async function readPart(part,base,fetcher,bytes,stats,paint,signal){
 const start=stats.downloaded;
 for(let attempt=0;attempt<3;attempt++){
  signal?.throwIfAborted();
  const url=new URL(part.path,base);
  if(attempt)url.searchParams.set('retry',attempt);
  try{
   const response=await fetcher(url,{signal,cache:'no-store'});
   if(!response.ok||!response.body)throw Error(part.path+': HTTP '+response.status);
   const reader=response.body.getReader();
   let offset=0;
   try{
    for(;;){
     const {done,value}=await reader.read();
     if(done)break;
     if(offset+value.byteLength>bytes.length)throw Error('Oversized payload part: '+part.path);
     bytes.set(value,offset);
     offset+=value.byteLength;
     stats.downloaded=start+offset;paint();
    }
   }catch(e){await reader.cancel(e).catch(()=>{});throw e;}
   finally{reader.releaseLock();}
   if(offset!==bytes.length||await hash(bytes)!==part.sha256)throw Error('Incomplete or damaged part: '+part.path);
   stats.verifiedParts++;paint();
   return bytes;
  }catch(e){
   stats.downloaded=start;paint();
   if(signal?.aborted||attempt===2)throw e;
   await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)));
  }
 }
}
export async function preparePayload(manifestURL,{fetcher=fetch,onProgress=()=>{},force=false,storageRoot}={}){
 if(!crypto?.subtle||typeof DecompressionStream==='undefined'||!navigator.storage?.getDirectory)throw Error('This browser needs HTTPS, streaming gzip and origin private file storage');
 const base=new URL('.',manifestURL);if(!/^https?:$/.test(base.protocol))throw Error('Open the hosted HTTP(S) game URL; local-file loading is unsupported');const manifest=await loadManifest(manifestURL,fetcher),root=storageRoot??await navigator.storage.getDirectory(),directory=await root.getDirectoryHandle(directoryName(manifest),{create:true});
 const stats={downloaded:0,verifiedParts:0,written:0,files:0,peakPartBytes:0,partBufferBytes:0,cached:false};
 const paint=()=>onProgress({...stats,totalDownload:manifest.compressed_bytes,totalWrite:manifest.bytes});
 const install=async()=>{
  if(!force&&await isPrepared(directory,manifest)){stats.cached=true;stats.written=manifest.bytes;stats.files=manifest.files.length;paint();return;}
  try{await directory.removeEntry('.complete');}catch(e){if(e.name!=='NotFoundError')throw e;}
  const partBuffer=new Uint8Array(Math.max(...manifest.parts.map(p=>p.bytes)));
  const abort=new AbortController();let partIndex=0,partBytes=null,partOffset=0;
  const verified=part=>{
   stats.partBufferBytes=part.bytes;stats.peakPartBytes=Math.max(stats.peakPartBytes,part.bytes);
   return readPart(part,base,fetcher,partBuffer.subarray(0,part.bytes),stats,paint,abort.signal);
  };
  const compressed=new ReadableStream({async pull(controller){try{if(!partBytes){if(partIndex===manifest.parts.length){controller.close();return;}partBytes=await verified(manifest.parts[partIndex++]);partOffset=0;}const end=Math.min(partOffset+262144,partBytes.length);controller.enqueue(partBytes.slice(partOffset,end));partOffset=end;if(end===partBytes.length){partBytes=null;stats.partBufferBytes=0;}}catch(e){partBytes=null;stats.partBufferBytes=0;controller.error(e);}},cancel(reason){abort.abort(reason);partBytes=null;stats.partBufferBytes=0;}},{highWaterMark:0});
  const reader=compressed.pipeThrough(new DecompressionStream('gzip')).getReader();let currentWriter;
  try{
   const batch=new Uint8Array(1024*1024);
   currentWriter=await(await directory.getFileHandle('payload.bin',{create:true})).createWritable({keepExistingData:false});
   let filled=0,extent=0;
   const flush=async()=>{
    await currentWriter.write(batch.subarray(0,filled));
    stats.written+=filled;filled=0;
    while(stats.files<manifest.files.length && extent+manifest.files[stats.files].bytes<=stats.written)
     extent+=manifest.files[stats.files++].bytes;
    paint();
   };
   for(;;){
    const {done,value}=await reader.read();if(done)break;
    if(stats.written+filled+value.length>manifest.bytes)throw Error('Unexpected trailing payload bytes');
    let offset=0;
    while(offset<value.length){
     const n=Math.min(value.length-offset,batch.length-filled);
     batch.set(value.subarray(offset,offset+n),filled);filled+=n;offset+=n;
     if(filled===batch.length)await flush();
    }
   }
   if(filled||!manifest.bytes)await flush();
   if(stats.written!==manifest.bytes||stats.verifiedParts!==manifest.parts.length)throw Error('Incomplete verified payload reconstruction');
   await currentWriter.close();currentWriter=null;
   const marker=await(await directory.getFileHandle('.complete',{create:true})).createWritable();await marker.write(manifest.id);await marker.close();paint();
  }catch(e){await currentWriter?.abort(e).catch(()=>{});await reader.cancel(e).catch(()=>{});abort.abort(e);if(e.name==='QuotaExceededError')throw Error('Browser storage is full. Free space and retry.',{cause:e});throw e;}finally{reader.releaseLock();partBytes=null;stats.partBufferBytes=0;}
 };
 if(navigator.locks)await navigator.locks.request(directoryName(manifest),install);else await install();
 return{manifest,directory,stats};
}
export async function prepareCache(manifestURL,{fetcher=fetch,onProgress=()=>{},force=false}={}){
 if(!crypto?.subtle||typeof DecompressionStream==='undefined'||!globalThis.caches)throw Error('This browser needs streaming gzip and cache storage');
 const base=new URL('.',manifestURL),manifest=await loadManifest(manifestURL,fetcher),name=directoryName(manifest),key=path=>new URL(path,base).href;
 for(const old of await caches.keys())if(old.startsWith('simulacra-indexed-')&&old!==name)await caches.delete(old);
 if(force)await caches.delete(name);
 const cache=await caches.open(name),stats={downloaded:0,verifiedParts:0,written:0,files:0,cached:false},paint=()=>onProgress({...stats,totalDownload:manifest.compressed_bytes,totalWrite:manifest.bytes});
 // A new launcher commit changes the CDN URL even when the payload is identical.
 // Reuse a complete set of files from the cache named by the manifest hash.
 const keys=new Set((await cache.keys()).map(request=>request.url));
 let storedBase=base,complete=false;
 for(const marker of keys){
  if(!marker.endsWith('/.complete'))continue;
  const previous=new URL('.',marker);
  if(manifest.files.every(file=>keys.has(new URL(file.path,previous).href)) &&
     await(await cache.match(marker))?.text()===manifest.id){
   storedBase=previous;complete=true;break;
  }
 }
 if(complete){stats.cached=true;stats.written=manifest.bytes;stats.files=manifest.files.length;paint();}
 else try{
  let part=0,chunks=[],need=manifest.files[0].bytes;
  const compressed=new ReadableStream({async pull(controller){
   if(part===manifest.parts.length){controller.close();return;}
   const info=manifest.parts[part++];
   controller.enqueue(await readPart(info,base,fetcher,new Uint8Array(info.bytes),stats,paint));
  }},{highWaterMark:0});
  const reader=compressed.pipeThrough(new DecompressionStream('gzip')).getReader();
  const store=async()=>{while(stats.files<manifest.files.length&&need===0){const file=manifest.files[stats.files];await cache.put(key(file.path),new Response(new Blob(chunks,{type:file.mime}),{headers:{'Content-Type':file.mime}}));stats.written+=file.bytes;stats.files++;chunks=[];need=manifest.files[stats.files]?.bytes;paint();}};
  await store();
  for(;;){const {done,value}=await reader.read();if(done)break;for(let at=0;at<value.length;){const n=Math.min(need??0,value.length-at);if(!n)throw Error('Unexpected trailing payload bytes');chunks.push(value.slice(at,at+n));at+=n;need-=n;await store();}}
  if(stats.files!==manifest.files.length)throw Error('Incomplete verified payload reconstruction');
  await cache.put(key('.complete'),new Response(manifest.id));
 }catch(e){if(e.name==='QuotaExceededError')throw Error('Browser storage is full. Free space and retry.',{cause:e});throw e;}
 const files=new Map(manifest.files.map(file=>[key(file.path),file]));
 const open=async(input,init)=>{
  const url=new URL(input?.url??input,document.baseURI).href.split(/[?#]/)[0],file=files.get(url);if(!file)return;
  const response=await cache.match(new URL(file.path,storedBase).href);if(!response)throw Error('Payload is not ready. Retry loading.');
  const range=/^bytes=(\d*)-(\d*)$/.exec(new Headers(init?.headers??input?.headers).get('Range')??'');if(!range||range[1]===''&&range[2]==='')return response;
  const blob=await response.blob(),size=blob.size,first=range[1]===''?Math.max(0,size-Number(range[2])):Number(range[1]),last=range[1]===''||range[2]===''?size-1:Math.min(Number(range[2]),size-1);
  if(first>last)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
  return new Response(blob.slice(first,last+1),{status:206,headers:{'Content-Type':file.mime,'Content-Range':`bytes ${first}-${last}/${size}`,'Content-Length':String(last-first+1)}});
 };
 const native=globalThis.fetch;globalThis.fetch=async(input,init)=>await open(input,init)??native(input,init);
 const media=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'src'),sources=new WeakMap();
 Object.defineProperty(HTMLMediaElement.prototype,'src',{...media,set(value){const url=new URL(value,document.baseURI).href;sources.set(this,url);if(!files.has(url.split(/[?#]/)[0]))return media.set.call(this,value);open(url).then(r=>r.blob()).then(blob=>{if(sources.get(this)!==url)return;URL.revokeObjectURL(media.get.call(this));media.set.call(this,URL.createObjectURL(blob));}).catch(()=>this.dispatchEvent(new Event('error')));}});
 const modules=new Map(),pattern=/(\bfrom\s*|\bimport\s*\(?\s*)(['"])(\.\.?\/[^'"]+)\2/g;
 const moduleURL=url=>{if(!modules.has(url))modules.set(url,(async()=>{let code=await(await open(url)).text();const deps=new Map();for(const m of code.matchAll(pattern))deps.set(m[3],null);for(const path of deps.keys())deps.set(path,await moduleURL(new URL(path,url).href));code=code.replace(pattern,(_,start,quote,path)=>start+quote+deps.get(path)+quote).replaceAll('import.meta.url',JSON.stringify(url));return URL.createObjectURL(new Blob([code],{type:'text/javascript'}));})());return modules.get(url);};
 return{manifest,stats,script:async url=>URL.createObjectURL(await(await open(String(url))).blob()),import:async url=>import(await moduleURL(String(url)))};
}
