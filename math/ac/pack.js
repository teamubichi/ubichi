const ubichiPack={"version":"da45c76d6ae1","partSize":20000000,"bytes":36735049,"files":{"game.iso":[0,27574272,27574272,0],"index.data":[27574272,15560,15560,0],"index.wasm":[27589832,9145217,9145217,0]},"hashes":{"game.iso":"a08ad2654831ab298071bdcdf727945efcfdd50d2b0e3512a3d361ee7b18296d","index.data":"da4916f903fa6350c142dc509ce2ae2a3e1afe8a3e28f43ff9c6d1f68e501351","index.wasm":"9a1981545b2d1b3712f22a1b31cab86d747b03115482306f2dd170a54802d515"},"streamOnly":true,"runtimeScripts":[]};const ubichiGzip={};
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
