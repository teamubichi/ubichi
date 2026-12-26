window.openDiskFiles=async(id,pack,names,progress)=>{
 const base=new URL('.',document.baseURI).href,BLOCK=1<<16,blocks=new Map,urls=new Map,parts=new Map;
 const wanted=new Set;
 for(const name of names){const [at,length]=pack.files[name];for(let n=Math.floor(at/pack.partSize);n*pack.partSize<at+length;n++)wanted.add(n)}
 const ask=request=>new Promise((done,no)=>{request.onsuccess=()=>done(request.result);request.onerror=()=>no(request.error)});
 let db;
 try{
  const request=indexedDB.open('ubichi-files:'+id,1);
  request.onupgradeneeded=()=>request.result.createObjectStore('parts');
  db=await ask(request);
  const store=db.transaction('parts','readwrite').objectStore('parts');
  for(const key of await ask(store.getAllKeys()))if(!String(key).startsWith(pack.version+':'))store.delete(key);
 }catch{db=null}
 let folder;
 try{
  folder=await(await(await navigator.storage.getDirectory()).getDirectoryHandle('ubichi-files',{create:true})).getDirectoryHandle(id,{create:true});
  for await(const name of folder.keys())if(!name.startsWith(pack.version+'-'))await folder.removeEntry(name).catch(()=>{});
 }catch{folder=null}
 const readable=async(blob,size)=>{try{return blob?.size===size&&(await blob.slice(size-1).arrayBuffer()).byteLength===1}catch{return false}};
 const onDisk=async(n,bytes)=>{
  try{
   const file=await folder.getFileHandle(pack.version+'-'+n,{create:Boolean(bytes)});
   if(bytes){const out=await file.createWritable();await out.write(bytes);await out.close()}
   return await file.getFile();
  }catch{return null}
 };
 const table=mode=>db.transaction('parts',mode).objectStore('parts');
 const order=[...wanted];
 let next=0,ready=0;
 const sizeOf=n=>Math.min(pack.partSize,pack.bytes-n*pack.partSize);
 async function load(){
  while(next<order.length){
   const n=order[next++],key=pack.version+':'+n;
   let blob=db&&await ask(table('readonly').get(key)).catch(()=>null);
   if(!await readable(blob,sizeOf(n)))blob=folder&&await onDisk(n);
   if(!await readable(blob,sizeOf(n))){
    let bytes;
    for(let tries=0;;tries++)try{
     const response=await fetch(base+'parts/'+String(n).padStart(4,'0')+'.bin');
     if(!response.ok)throw Error('A game file could not load.');
     bytes=await response.arrayBuffer();
     if(bytes.byteLength!==sizeOf(n))throw Error('A game file did not finish loading.');
     break;
    }catch(error){if(tries===2)throw error}
    blob=new Blob([bytes]);
    if(db&&await readable(blob,sizeOf(n)))try{await ask(table('readwrite').put(blob,key));const kept=await ask(table('readonly').get(key));if(await readable(kept,sizeOf(n)))blob=kept}catch{}
    if(!await readable(blob,sizeOf(n))){
     if(db)await ask(table('readwrite').delete(key)).catch(()=>{});
     blob=folder&&await onDisk(n,bytes);
     if(!await readable(blob,sizeOf(n)))throw Error('There is not enough storage for this game. Close other tabs and retry.');
    }
   }
   parts.set(n,blob);
   progress?.(++ready/order.length);
  }
 }
 await Promise.all([load(),load()]);
 db?.close();
 const request=new XMLHttpRequest;
 let spent=0;
 const sweep=()=>{spent=0;for(let i=0;i<16;i++)window.diskFilesJunk=new Array(1<<20).fill(i);window.diskFilesJunk=null};
 function piece(n,from,to,data,at){
  let url=urls.get(n);
  if(!url)urls.set(n,url=URL.createObjectURL(parts.get(n)));
  request.open('GET',url,false);
  request.setRequestHeader('Range','bytes='+from+'-'+(to-1));
  request.overrideMimeType('text/plain; charset=x-user-defined');
  request.send();
  const text=request.responseText,length=to-from,start=text.length===length?0:text.length===parts.get(n).size?from:-1;
  if(start<0){
   request.abort();
   if(length<2)throw Error('A saved game file could not be read.');
   piece(n,from,from+1,data,at);piece(n,from+1,to,data,at+1);
   return;
  }
  for(let i=0;i<length;i++)data[at+i]=text.charCodeAt(start+i);
  request.abort();
  if((spent+=length)>=16<<20)sweep();
 }
 function block(key){
  let data=blocks.get(key);
  if(data){blocks.delete(key);blocks.set(key,data);return data}
  if(blocks.size<192)data=new Uint8Array(BLOCK);
  else{const [oldest]=blocks.keys();data=blocks.get(oldest);blocks.delete(oldest)}
  const start=key*BLOCK,end=Math.min(pack.bytes,start+BLOCK);
  for(let at=start;at<end;){const n=Math.floor(at/pack.partSize),stop=Math.min(end,(n+1)*pack.partSize);if(parts.has(n))piece(n,at-n*pack.partSize,stop-n*pack.partSize,data,at-start);at=stop}
  blocks.set(key,data);
  return data;
 }
 return{size:name=>pack.files[name][1],readInto(name,position,target,offset,length){
  const [start,size]=pack.files[name];
  length=Math.min(length,size-position);
  for(let done=0;done<length;){const at=start+position+done,key=Math.floor(at/BLOCK),from=at-key*BLOCK,data=block(key),count=Math.min(length-done,data.length-from);target.set(data.subarray(from,from+count),offset+done);done+=count}
  return Math.max(0,length);
 }};
};
