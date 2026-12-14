window.__profile={samples:[],started:performance.now(),readyAt:null};
let failed=false,player=null,ready=false;
function loadingStatus(percent=null){
 document.querySelector('#status').textContent=percent===null?'Loading…':'Loading… '+percent+'%';
 const progress=document.querySelector('#progress');progress.hidden=percent===null;
 if(percent!==null){document.querySelector('#fill').style.width=percent+'%';progress.setAttribute('aria-valuemin','0');progress.setAttribute('aria-valuemax','100');progress.setAttribute('aria-valuenow',String(percent));}
}
window.chuchelLoadError=message=>{window.ubichiPortError(message);
 if(failed)return;failed=true;
 document.querySelector('#boot').hidden=false;document.body.classList.add('loading');
 document.querySelector('#status').textContent='Couldn’t load CHUCHEL.';
 document.querySelector('#progress').hidden=true;
 document.querySelector('#detail').textContent='Try reloading the game.';
 document.querySelector('#retry').hidden=false;
};
window.addEventListener('DOMContentLoaded',async()=>{
 try{
  if(!window.isSecureContext)throw Error('Open this game over HTTPS or localhost.');
  let adapter;
  try { adapter = await navigator.gpu?.requestAdapter(); } catch {}
  let preferredRenderer = 'webgpu';
  if (!adapter) {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) throw Error('WebGL 2 unavailable');
    preferredRenderer = 'wgpu-webgl';
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  const runtimeLoaded=new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src='runtime/ruffle.timing-19b97344b0bb.js';
   script.onload=resolve;script.onerror=()=>reject(Error('The game runtime could not be downloaded.'));document.head.append(script);
  });
  const response=await fetch('parts-manifest.json');
  if(!response.ok)throw Error('The game manifest could not be downloaded.');
  const manifest=await response.json();
  if(!navigator.serviceWorker)throw Error('The game loader is unavailable in this browser.');
  navigator.serviceWorker.addEventListener('message',event=>{
   const data=event.data;
   if(data.type==='asset-error')window.chuchelLoadError(data.message);
   if(data.type==='asset-progress'&&!ready&&!failed)loadingStatus(Math.floor(data.loaded/data.total*100));
  });
  await navigator.serviceWorker.register('./sw.js');
  async function version(){
   if(!navigator.serviceWorker.controller)return null;
   return new Promise(resolve=>{
    const channel=new MessageChannel(),timer=setTimeout(()=>{channel.port1.close();resolve(null);},1000);
    channel.port1.onmessage=event=>{clearTimeout(timer);channel.port1.close();resolve(event.data);};
    navigator.serviceWorker.controller.postMessage({type:'build-version'},[channel.port2]);
   });
  }
  const deadline=Date.now()+30000;
  while(await version()!==manifest.build){if(Date.now()>deadline)throw Error('The game loader did not activate. Tap Retry.');await new Promise(resolve=>setTimeout(resolve,100));}
  await runtimeLoaded;
  player=RufflePlayer.newest().createPlayer();window.player=player;
  document.querySelector('#game').append(player);
  await player.ruffle().load({url:'ChuchelGPlay.swf',playerRuntime:'air',autoplay:'on',quality:'high',preferredRenderer,allowScriptAccess:true,logLevel:'warn',letterbox:'on',scale:'showAll',forceScale:true,splashScreen:false,contextMenu:'off'});
  const observer=setInterval(()=>{
   try{
    if(failed){clearInterval(observer);return;}
    if(!player.ruffle().metadata)return;
    const state=player.ruffle().callExternalInterface('portState');
    if(!state)return;
    window.__gameState=state;
    if(new URL(location.href).searchParams.has('debug')){window.__profile.samples.push({time:performance.now(),...state});if(window.__profile.samples.length>600)window.__profile.samples.shift();}
    if(state.level>0&&state.playing&&!state.loading&&!state.decoding){ready=true;document.querySelector('#boot').hidden=true;document.body.classList.remove('loading');if(!window.__profile.readyAt)window.__profile.readyAt=performance.now();}
    else if(state.decoding)loadingStatus();
   }catch(error){console.warn('CHUCHEL',error);}
  },1000);
 }catch(error){window.chuchelLoadError(error.message);}
});
window.addEventListener('pagehide',()=>player?.ruffle().suspend());
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
