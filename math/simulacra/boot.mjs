import {preparePayload,prepareCache} from './stream-payload.mjs';
const root=document.querySelector('#startup'),stage=document.querySelector('#startup-stage'),note=document.querySelector('#startup-note'),retry=document.querySelector('#startup-retry'),bootStarted=performance.now(),retryKey='simulacra-retry:'+new URL('.',import.meta.url).pathname;let failed=false;
const preferences='simulacra-browser:'+new URL('.',import.meta.url).pathname+':preferences';
const forgetLanguage=()=>{try{const saved=JSON.parse(localStorage.getItem(preferences));if(Array.isArray(saved)&&saved.some(([key,entry])=>key==='STATE_LANGUAGE'&&!String(entry?.value).startsWith('en')))localStorage.setItem(preferences,JSON.stringify(saved.filter(([key])=>key!=='STATE_LANGUAGE')));}catch{}};
const fail=error=>{if(failed)return;failed=true;if(String(error?.message??error).includes('Aborted'))forgetLanguage();root.hidden=false;root.dataset.state='error';stage.textContent='SIMULACRA could not finish loading.';note.textContent=error.message??String(error);retry.hidden=false;console.error(error);window.ubichiGameError?.(error.message??String(error));};
retry.onclick=()=>{sessionStorage.setItem(retryKey,'1');location.reload();};
addEventListener('error',event=>{if(event.error)fail(event.error);});addEventListener('unhandledrejection',event=>fail(event.reason??Error('Unhandled runtime failure')));
try{
 const scope=new URL('.',import.meta.url);
 // The engine is single-threaded. A scoped worker is an optional storage backend.
 let worker=false;
 if(location.protocol!=='about:' && location.origin===scope.origin && navigator.serviceWorker && navigator.storage?.getDirectory){
  stage.textContent='Preparing browser storage...';window.ubichiGameProgress?.('Preparing browser storage...');
  const sw=navigator.serviceWorker,script=new URL('payload-worker.js',scope);
  let timer,onChange;
  try{
   const control=new Promise(resolve=>{
    onChange=()=>{if(sw.controller?.scriptURL===script.href)resolve();};
    sw.addEventListener('controllerchange',onChange);
    onChange();
   });
   await Promise.race([
    Promise.all([sw.register(script,{type:'module',scope:scope.pathname}),control]),
    new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Storage worker unavailable')),8000);})
   ]);
   worker=true;
  }catch(error){console.warn('Using the browser cache for SIMULACRA',error);}
  finally{clearTimeout(timer);if(onChange)sw.removeEventListener('controllerchange',onChange);}
 }
 stage.textContent='Downloading game files...';window.ubichiGameProgress?.('Downloading game files...');
 let lastPaint=0;const options={force:sessionStorage.getItem(retryKey)==='1',onProgress:progress=>{if(performance.now()-lastPaint<80&&progress.written!==progress.totalWrite)return;lastPaint=performance.now();const bar=document.querySelector('#load-payload'),label=document.querySelector('#load-payload-text');bar.max=progress.totalDownload;bar.value=progress.cached?progress.totalDownload:progress.downloaded;const pct=progress.cached?100:Math.floor(progress.downloaded/progress.totalDownload*100);label.textContent=progress.cached?'Game files ready':(progress.downloaded/1e6).toFixed(1)+' / '+(progress.totalDownload/1e6).toFixed(1)+' MB';note.textContent=progress.cached?'Verified game files are ready. Starting SIMULACRA...':'Verified '+progress.verifiedParts+' parts; prepared '+(progress.written/1e6).toFixed(1)+' / '+(progress.totalWrite/1e6).toFixed(1)+' MB.';window.ubichiGameProgress?.(pct+'%');}};
 const manifest=new URL('payload-manifest.json',scope),prepared=worker?await preparePayload(manifest,options):await prepareCache(manifest,options);
 sessionStorage.removeItem(retryKey);
 root.dataset.preparedMilliseconds=String(performance.now()-bootStarted);root.dataset.payloadStats=JSON.stringify(prepared.stats);stage.textContent='Starting SIMULACRA...';window.ubichiGameProgress?.('Starting SIMULACRA...');
 const engine=new URL('engine/index.js',scope),source=worker?engine:await prepared.script(engine);
 await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=source;script.onload=resolve;script.onerror=()=>reject(Error('The runtime script could not load.'));document.head.append(script);});
 const {startGame}=await (worker?import('./game.mjs'):prepared.import(new URL('game.mjs',scope)));await startGame({stage:message=>{stage.textContent=message;window.ubichiGameProgress?.(message);},ready:()=>{if(!failed&&!root.hidden){root.dataset.firstFrameMilliseconds=String(performance.now()-bootStarted);root.hidden=true;document.querySelector('#canvas').focus({preventScroll:true});window.ubichiGameReady?.();}},fail});
}catch(error){fail(error);}
