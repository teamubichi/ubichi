const ubichiPack={"version":"ports1","partSize":20000000,"bytes":190028194,"files":{"game.love":[0,185281059,185281059,0],"love.wasm":[185281059,4747135,4747135,0]},"hashes":{"game.love":"4e17bf939233373f54dd18a50773ccc8ef3b6e034383d933fdef746043062014","love.wasm":"37e08d1b095833967ee24db9bb2c30751a422fe45b18976852ecc2e1f1bae3b8"},"streamOnly":true,"runtimeScripts":["love.js"]};const ubichiGzip={};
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
