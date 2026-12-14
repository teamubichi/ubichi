(()=>{
const sessionKey=Symbol.for('henry.collection.browser.session');
if(window[sessionKey])return;
const session=window[sessionKey]={player:null,preparePromise:null,navigating:false,rootClaimed:false,sceneOwner:null,lastScene:null,lastSceneAt:0,sceneInFlight:null,pendingScene:null,sceneGeneration:0};
const queued=JSON.parse(sessionStorage.getItem('henryNext')||'null');
const boot=queued;
sessionStorage.removeItem('henryNext');
const status=document.querySelector('#status'),loading=document.querySelector('#loading'),screen=document.querySelector('#game');
const progress=document.querySelector('#progress'),fill=document.querySelector('#fill'),details=document.querySelector('#details');
let texts={},ready=false,failed=false,build,assets={},loadPlan=[],received=new Map(),preparingSince=Date.now();
function updateProgress(preparing=false){
  if(failed)return;
  const total=loadPlan.reduce((n,name)=>n+(assets[name]?.size||0),0);
  const loaded=loadPlan.reduce((n,name)=>n+Math.min(received.get(name)||0,assets[name]?.size||0),0);
  const percent=total?Math.floor(loaded/total*100):0;
  loading.classList.toggle('preparing',preparing);
  status.textContent=preparing?'Preparing game…':'Loading… '+percent+'%';
  fill.style.width=percent+'%';
  progress.setAttribute('aria-valuemin','0');progress.setAttribute('aria-valuemax','100');progress.setAttribute('aria-valuenow',String(percent));
  progress.setAttribute('aria-valuetext',percent+'% of game files downloaded'+(preparing?'; preparing game':''));
  details.textContent=percent+'% downloaded'+(preparing?' · decoding original game files':'');
  preparingSince=Date.now();
}
function startProgress(names){loadPlan=names;received=new Map();updateProgress(false);}
setInterval(()=>{if(!loading.hidden&&!failed&&loading.classList.contains('preparing')&&loadPlan.length){
  const seconds=Math.floor((Date.now()-preparingSince)/1000);
  details.textContent=details.textContent.split(' · ')[0]+' · preparing '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}},1000);
window.henryIsMenuShell=()=>!(boot&&boot.game>=0&&boot.game<4);
window.henryBootGame=()=>boot&&Number.isInteger(boot.game)?boot.game:-1;
window.henryBootMenu=()=>boot&&Number.isInteger(boot.menu)?boot.menu:-1;
window.henryBootSkip=()=>Boolean(boot&&boot.skip);
function navigate(next){if(session.navigating)return;session.navigating=true;loading.hidden=false;status.textContent='Loading…';sessionStorage.setItem('henryNext',JSON.stringify(next));queueMicrotask(()=>{try{session.player?.ruffle().suspend();}finally{location.reload();}});}
window.henryOpenGame=(id,skip=false)=>{if(Number.isInteger(id)&&id>=0&&id<=5)navigate({game:id,skip});};
window.henryReturnToMenu=bg=>navigate({menu:bg});
window.henryClaimRoot=()=>{if(session.rootClaimed)return false;session.rootClaimed=true;return true;};
window.henrySceneTransition=(owner,scene)=>{
  const now=performance.now();
  if(session.navigating||!scene||(session.sceneOwner&&session.sceneOwner!==owner)||(session.lastScene===scene&&now-session.lastSceneAt<100)){return false;}
  if(session.sceneInFlight){session.pendingScene={owner,scene};return false;}
  session.sceneOwner=owner;session.lastScene=scene;session.lastSceneAt=now;session.sceneGeneration++;session.sceneInFlight={owner,scene};return true;
};
window.henrySceneCommitted=(owner,scene)=>{
  if(session.sceneInFlight?.owner!==owner)return;
  session.sceneInFlight=null;
  const pending=session.pendingScene,generation=session.sceneGeneration;session.pendingScene=null;
  if(pending)queueMicrotask(()=>{if(!session.navigating&&generation===session.sceneGeneration)session.player.ruffle().callExternalInterface('portScene',pending.scene);});
};
window.henryReadText=name=>texts[name]||'';
function showLoading(chapter){
  const names=chapter==='Completing the Mission'?['HenryCtM.swf','HenryCtM2.swf']:['HenryFtC.swf'];
  if(ready||loadPlan.join()!==names.join())startProgress(names);
  ready=false;loading.hidden=false;
}
function gameReady(){ready=true;loading.hidden=true;}
function fail(message){window.ubichiPortError(message);failed=true;loading.hidden=false;loading.classList.remove('preparing');progress.hidden=true;details.textContent='';status.textContent='Unable to load the game. Reload the page to retry.';}
window.henryGameReady=window.henryChapterReady=gameReady;
window.henryChapterLoading=showLoading;
window.henryLoadError=fail;
window.addEventListener('error',e=>{if(!ready)fail(e.error||e.message);});
window.addEventListener('unhandledrejection',e=>{if(!ready)fail(e.reason);});
navigator.serviceWorker?.addEventListener('message',e=>{
  if(e.data.type==='game-error')fail(e.data.message);
  if(e.data.type==='game-progress'){
    const {name,loaded,total}=e.data;
    if(loadPlan.includes(name)&&!ready){received.set(name,Math.max(received.get(name)||0,loaded));updateProgress(loaded===total);}
  }
});
async function controllerVersion(){
  const controller=navigator.serviceWorker.controller;if(!controller)return null;
  return new Promise(resolve=>{const channel=new MessageChannel();const timer=setTimeout(()=>resolve(null),1000);
    channel.port1.onmessage=e=>{clearTimeout(timer);resolve(e.data);};
    controller.postMessage({type:'build-version'},[channel.port2]);});
}
async function prepare(){
  if(!('serviceWorker'in navigator))throw Error('Service workers are required.');
  build=await(await fetch('build-info.json')).json();
  await navigator.serviceWorker.register('./sw.js');
  const deadline=Date.now()+30000;
  while(await controllerVersion()!==build.id){if(Date.now()>deadline)throw Error('The current game loader did not activate.');await new Promise(r=>setTimeout(r,100));}
  const manifest=await(await fetch('assets-manifest.json')).json();
  if(manifest.build!==build.id)throw Error('The game manifest changed. Reload the page to retry.');
  assets=manifest.assets;startProgress([window.henryIsMenuShell()?'HenryMenu.swf':'Henry.swf']);
  await Promise.all(['btb','etp','std','ita','ftc','ctm'].map(async n=>{const r=await fetch(n+'_english.txt');if(!r.ok)throw Error('Missing subtitles');texts[n+'_english.txt']=await r.text();}));
  const player=RufflePlayer.newest().createPlayer();screen.replaceChildren(player);window.player=session.player=player;
  await player.ruffle().load({url:window.henryIsMenuShell()?'HenryMenu.swf':'Henry.swf',playerRuntime:'air',autoplay:'on',
    quality:'high',preferredRenderer:'webgl',allowScriptAccess:true,logLevel:'warn',letterbox:'on',scale:'showAll',
    forceScale:true,splashScreen:false,contextMenu:'off',unmuteOverlay:'hidden'});
}
session.preparePromise=prepare().catch(fail);
window.addEventListener('pagehide',()=>session.player?.ruffle().suspend());
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
})();
