const ubichiPack={"version":"12b3b6855047","partSize":20000000,"bytes":165862751,"files":{"index.pck":[0,113736432,113736432,0],"index.wasm":[113736432,52126319,52126319,0]},"hashes":{"index.pck":"ad7d0a4677b7225346e66e4a7b35de4ee59ce85aa650c2a6b47bfbc167c6c74b","index.wasm":"634b11f18243c1226cf05bf24d384b9427226a42d3d771ed71a13b20e6993c3c"},"streamOnly":true,"runtimeScripts":[]};const ubichiGzip={};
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
