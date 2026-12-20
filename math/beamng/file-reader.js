import init, {decompress} from './brotli/brotli_wasm.js';

export function createReader(base,network){
function local(path,options){
  const target=new URL(path,base);
  if(target.origin!==base.origin || !target.pathname.startsWith(base.pathname)) throw Error('Invalid BeamNG file path');
  return network(target,{...options,redirect:'error'});
}
const cache = new Map();
let catalogRoutes, catalog, decoder, queue = Promise.resolve();

async function readCatalog(){
  const [parts,manifest] = await Promise.all(['parts-index.json','webport.json'].map(async name=>{
    const res=await local(name,{cache:'no-store'});
    if(!res.ok) throw Error('Missing '+name);
    return res.json();
  }));
  const routes=new Map(),sizes=new Map();
  for(const [name,size,hash] of manifest.files){
    const path='assets/'+hash.slice(0,32)+'.bin';
    routes.set(name.toLowerCase(),path);
    sizes.set(path,size);
  }
  catalogRoutes=routes; return {parts,routes,sizes};
}
function block(path,compressed,size){
  if(cache.has(path)) return cache.get(path);
  const job=queue.then(async()=>{
    const res=await local(path,{cache:'no-store'});
    if(!res.ok) throw Error('Missing '+path);
    let data=new Uint8Array(await res.arrayBuffer());
    if(compressed){
      await (decoder ||= local('brotli/brotli_wasm_bg.wasm').then(r=>r.arrayBuffer()).then(bytes=>init(bytes)));
      data=decompress(data);
    }
    if(data.byteLength!==size) throw Error('Incorrect size for '+path);
    return data;
  });
  queue=job.catch(()=>{cache.delete(path)});
  cache.set(path,job);
  while(cache.size>2)cache.delete(cache.keys().next().value);
  return job;
}
const types={js:'text/javascript',css:'text/css',html:'text/html',json:'application/json',wasm:'application/wasm',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',woff:'font/woff',woff2:'font/woff2',ttf:'font/ttf',webp:'image/webp'};
async function serve(req,url,path){
  const {parts,routes,sizes}=await (catalog ||= readCatalog());
  path=path.replace(/^v\d+\/(?:files\/)?/,'');
  const extension=path.split('.').pop().toLowerCase();
  const headers=new Headers({'Cross-Origin-Embedder-Policy':'require-corp','Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Resource-Policy':'same-origin','Content-Type':types[extension]||'application/octet-stream'});
  const uiPath=path.replace(/^beamng-ui\//,'ui/');
  if(path.startsWith('beamng-ui/') && extension==='html'){
    headers.set('Content-Security-Policy', "sandbox allow-scripts allow-same-origin; default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' blob: data:; form-action 'none'");
  }
  const override=/^beamng-ui\/(?:vfs\/|entrypoints\/main\/index\.html$|beamng-ui-boot\.js$|modules\/mainmenu\/drive\/mainmenu\.html$)/.test(path);
  const file=override?path:routes.get(uiPath.toLowerCase())||path;
  const split=Object.hasOwn(parts,file)?parts[file]:null;
  const range=url.searchParams.get('bytes')||req.headers.get('range')?.replace(/^bytes=/,'');
  if(!split && (!range || !sizes.has(file))){
    const response=await local(file,{method:req.method,cache:override||file==='play.html'||file.startsWith('wasm/')?'no-cache':'default'});
    if(response.status===404 && path.startsWith('beamng-ui/vfs/')){
      const fallback=routes.get(path.slice('beamng-ui/vfs/'.length).toLowerCase());
      if(fallback)return serve(req,url,path.slice('beamng-ui/vfs/'.length));
    }
    const out=new Headers(response.headers);
    headers.forEach((v,k)=>{if(k!=='content-type'||types[extension])out.set(k,v)});
    return new Response(response.body,{status:response.status,headers:out});
  }
  const size=split?.size??sizes.get(file);
  const match=range?.match(/^(\d+)-(\d*)$/);
  const begin=match?Number(match[1]):0;
  const end=match?.[2]?Math.min(Number(match[2]),size-1):size-1;
  if((range&&!match)||begin>end) return new Response(null,{status:416});
  headers.set('Accept-Ranges','bytes');
  headers.set('Content-Length',String(end-begin+1));
  if(match)headers.set('Content-Range','bytes '+begin+'-'+end+'/'+size);
  let cursor=begin;
  const chunk=split?.partSize??size;
  const body=req.method==='HEAD'?null:new ReadableStream({
    async pull(controller){
      const index=Math.floor(cursor/chunk);
      const part=split?.parts[index]??file;
      const data=await block(part,split?.encodings?.[part]==='br',Math.min(chunk,size-index*chunk));
      const len=Math.min(data.length-cursor%chunk,end-cursor+1,1048576);
      controller.enqueue(data.slice(cursor%chunk,cursor%chunk+len));
      cursor+=len;
      if(cursor>end)controller.close();
    }
  });
  return new Response(body,{status:match?206:200,headers});
}
async function read(req){
  const url=new URL(req.url);
  const ui=url.pathname.startsWith('/ui/');
  if(!ui&&(!url.href.startsWith(base.href)))return network(req);
  return serve(req,url,decodeURIComponent(ui?'beamng-ui/'+url.pathname.slice(4):url.pathname.slice(base.pathname.length)));
}
read.uiAsset=resource=>{
  const url=new URL(resource,base);
  if(!catalogRoutes)return url.href;
  const localPath=url.pathname.startsWith('/ui/')?url.pathname.slice(1):url.pathname.slice(base.pathname.length).replace(/^beamng-ui\/(vfs\/)?/,(_,vfs)=>vfs?'':'ui/');
  if(localPath==='ui/modules/mainmenu/drive/mainmenu.html')return new URL('beamng-ui/'+localPath.slice(3),base).href;
  const file=catalogRoutes.get(localPath.toLowerCase());
  return file?new URL(file,base).href:url.href;
};
return read;
}
