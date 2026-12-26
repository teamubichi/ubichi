const ubichiPack={"version":"79f751b2587f","partSize":20000000,"bytes":520891023,"files":{"index.wasm":[0,9555407,9555407,0],"index.pck":[9555407,511335616,511335616,0]},"hashes":{"index.wasm":"fff95f1c90140e1a90dd3ab5d8d4ed46016e331bb4292f3c0642e846335f936d","index.pck":"40373b09297e26e85c429a781f1d05256bf0f0769085e3f3dc6f7fd089314b87"},"streamOnly":true,"runtimeScripts":["index.js","index.worker.js","index.audio.worklet.js"]};const ubichiGzip={"index.wasm":49282035};
(()=>{
const base=new URL('.',document.baseURI).href;
if(!window.portScriptURLs)installBinFiles(base,ubichiPack);
const network=window.fetch.bind(window);
window.fetch=async function(input,options){
 const url=new URL(typeof input==='string'?input:input.url||String(input),base);
 const name=url.href.startsWith(base)?decodeURIComponent(url.href.slice(base.length).split('?')[0]):'';
 const response=await network(input,options);
 if(!ubichiPack.files[name]||!response.ok||!response.body)return response;
 let body=response.body;
 let loaded=0,last=0;
 const total=ubichiPack.files[name][2];
 body=body.pipeThrough(new TransformStream({transform(bytes,controller){loaded+=bytes.length;const now=performance.now();if(now-last>100){last=now;window.ubichiGameProgress?.('Loading files '+Math.min(100,Math.round(loaded/total*100))+'%')}controller.enqueue(bytes)}}));
 const headers=new Headers(response.headers);
 if(ubichiGzip[name]){
  if(!window.DecompressionStream)throw Error('This browser needs gzip decompression support.');
  body=body.pipeThrough(new DecompressionStream('gzip'));
  headers.set('Content-Length',String(ubichiGzip[name]));
  headers.delete('Content-Encoding');
  headers.set('Content-Type',name.includes('.wasm')?'application/wasm':name.includes('.js')?'text/javascript':'application/octet-stream');
 }
 const result=new Response(body,{status:response.status,statusText:response.statusText,headers});
 Object.defineProperty(result,'url',{value:url.href});
 return result;
};
})();
