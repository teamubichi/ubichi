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
  const verified=async part=>{
   const response=await fetcher(new URL(part.path,base),{signal:abort.signal,cache:'no-store'});if(!response.ok)throw Error(part.path+': HTTP '+response.status+'. Upload the missing part and retry.');if(!response.body)throw Error('Payload download has no readable stream');
   const bytes=partBuffer.subarray(0,part.bytes),reader=response.body.getReader();let offset=0;stats.partBufferBytes=bytes.length;stats.peakPartBytes=Math.max(stats.peakPartBytes,bytes.length);
   try{for(;;){const {done,value}=await reader.read();if(done)break;if(offset+value.byteLength>bytes.length)throw Error('Oversized payload part: '+part.path);bytes.set(value,offset);offset+=value.byteLength;stats.downloaded+=value.byteLength;paint();}if(offset!==bytes.length)throw Error('Incomplete payload part: '+part.path);if(await hash(bytes)!==part.sha256)throw Error('Checksum mismatch: '+part.path+'. Replace the damaged part and retry.');stats.verifiedParts++;paint();return bytes;}catch(e){await reader.cancel(e).catch(()=>{});throw e;}finally{reader.releaseLock();}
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
