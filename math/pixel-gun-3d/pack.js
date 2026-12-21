const ubichiPack={"version":"ports1","partSize":20000000,"bytes":551912952,"files":{"Build/WebGL.data.unityweb":[0,541428709,541428709,0],"Build/WebGL.framework.js.unityweb":[541428709,88824,88824,0],"Build/WebGL.wasm.unityweb":[541517533,10394327,10394327,0],"StreamingAssets/UnityServicesProjectConfiguration.json":[551911860,1092,1092,0]},"hashes":{"Build/WebGL.data.unityweb":"0d8dc518945fc1f719f3e777ab97840976375f07d8249ae7cb742b7cd0275800","Build/WebGL.framework.js.unityweb":"36f2dc35c04ff52a8dd6b37bcac83b1598cff287c1ade4d3ecba15e5478ddab5","Build/WebGL.wasm.unityweb":"4d3f9049c90937a5906a981a5652ab16a1487a26a4ac98437a06d1f44dc7eb57","StreamingAssets/UnityServicesProjectConfiguration.json":"b7608aba6ea6a8f709b80e94a2ef8733c6bb253b55830f3663f243f1730f5a01"},"streamOnly":true,"runtimeScripts":["Build/WebGL.loader.js"]};const ubichiGzip={"Build/WebGL.data.unityweb":648316329,"Build/WebGL.framework.js.unityweb":437708,"Build/WebGL.wasm.unityweb":35854615};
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
