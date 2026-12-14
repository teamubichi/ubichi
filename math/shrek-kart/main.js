import {renderer} from './motion.js'
import {presentation} from './presentation.js'
const canvas=document.querySelector('canvas'),video=document.createElement('video')
video.playsInline=true
video.hidden=true
let game,graphics,paused=false,failed=false,frame=0,media,ended=false,screen,intro,loadedBytes=0,total=1,unlocked=false
function fail(e){
 if(failed)return
 window.ubichiPortError('Shrek Kart could not start.')
 failed=true;video.pause();media?.silence(true)
 document.body.textContent='Unable to continue. Reload to retry.'
}
canvas.addEventListener('webglcontextlost',()=>fail(Error('Graphics context lost')))
const loading=document.getElementById('loading')
const progress=loading.querySelector('progress')
function unlock(){
 unlocked=true
 if(!video.hidden)video.muted=false
 else if(!paused)media?.silence(false)
}
function finish(){
 if(video.hidden)return
 video.hidden=true;video.pause();video.removeAttribute('src');video.load()
 media.silence(paused);canvas.focus();schedule()
}
async function playMovie(){
 try{await video.play()}catch(e){
  if(video.hidden||paused)return
  if(e.name!=='NotAllowedError')throw e
  video.muted=true;await video.play()
 }
}
video.onended=finish
video.onerror=()=>fail(Error('Cannot decode the intro. Use a browser with WebM VP9 and Opus support.'))
window.addEventListener('error',e=>fail(e.error||Error(e.message)))
window.addEventListener('unhandledrejection',e=>fail(e.reason))
async function read(file){const r=await fetch(file);if(!r.ok)throw Error(file+' returned HTTP '+r.status);return r}
async function payload(desc,label){
 const parts=label==='Intro'?[]:null
 const out=parts?null:new Uint8Array(desc.bytes);let p=0
 for(const part of desc.parts){
  const data=new Uint8Array(await (await read(part.file)).arrayBuffer())
  if(data.length!==part.bytes||Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('')!==part.sha256)throw Error('Damaged part '+part.file+'. Restore it from the package.')
  if(parts)parts.push(new Blob([data]))
  else out.set(data,p)
  p+=data.length;loadedBytes+=data.length;progress.value=loadedBytes/total
 }
 if(p!==desc.bytes)throw Error('Incomplete '+label)
 return parts?new Blob(parts,{type:'video/webm'}):out
}
function audioBridge(manifest){
 const pitch=new Map(),sounds=new Map(),loaded=new Set(),urls=new Map(),active=new Set()
 const url=(key,file,mime)=>{if(!urls.has(key))urls.set(key,URL.createObjectURL(new Blob([file],{type:mime})));return urls.get(key)}
 const stop=k=>{const s=sounds.get(k);if(s){s.pause();s.removeAttribute('src');s.load();sounds.delete(k);active.delete(s)}}
 const play=s=>s.play().catch(e=>{if(e.name==='NotAllowedError'&&[...sounds.values()].includes(s))active.add(s)})
 const silence=on=>{if(on){for(const s of sounds.values())if(!s.paused){active.add(s);s.pause()}}else{for(const s of active)play(s);active.clear()}}
 const volume=v=>Number.isFinite(v)?Math.min(1,Math.max(0,v/100)):1
 function java(name,params,{files,norm}){
  let [id,n,v]=params;const big=name.endsWith('Big'),key=big?id+':music':id+':'+(n??0)
  const data=()=>files.get('sounds/'+manifest.sounds[id]?.toLowerCase().replace('chiken','chicken').replace('powerup_activate','ability_activate'))
  switch(name){
   case 'getWidth':return 854
   case 'Get_PhoneManufacturer':return 1
   case 'Get_PhoneLanguage':case 'detectPhoneLang':return 0
   case 'isWifiAlive':case 'VZIsInProgress':case 'VZIsMobileNetworkReady':return 0
   case 'loadMovie':
    video.muted=!unlocked;video.src=intro;video.hidden=false;videoDirty=true;video.requestVideoFrameCallback?.(videoFrame);silence(true);playMovie().catch(fail);return 1
   case 'isMediaPlaying':return +!!(sounds.get(id+':music')&&!sounds.get(id+':music').paused)
   case 'isSoundLoaded':case 'isSoundLoadedBig':return loaded.has(id)?0:-1
   case 'loadSound':case 'loadSoundBig':if(data())loaded.add(id);break
   case 'playSound':case 'playSoundBig':{
    let file=data();if(!file)break
    stop(key);loaded.add(id);let s=new Audio(url(id,file,'audio/ogg'));sounds.set(key,s);s.playbackRate=pitch.get(key)??1;s.volume=volume(big?n:v);s.loop=big?v===1:manifest.sounds[id].includes('_loop')
    s.onended=()=>{if(sounds.get(key)===s){if(big)finished.push(id);stop(key)}}
    play(s);break}
   case 'pauseSound':case 'pauseSoundBig':sounds.get(key)?.pause();break
   case 'resumeSound':case 'resumeSoundBig':if(sounds.has(key))play(sounds.get(key));break
   case 'stopSound':case 'stopSoundBig':case 'resetSound':stop(key);break
   case 'unloadSound':case 'unloadSoundBig':for(const k of sounds.keys())if(k.startsWith(id+':'))stop(k);loaded.delete(id)
    if(urls.has(id)){URL.revokeObjectURL(urls.get(id));urls.delete(id)}
    break
   case 'setPitch':{
    const speed=Math.max(.25,Math.min(4,v??n));pitch.set(key,speed)
    if(sounds.has(key))sounds.get(key).playbackRate=speed
    break}
   case 'setVolume':case 'setVolumeBig':
    for(const [k,s] of sounds)if(k.startsWith(id+':'))s.volume=volume(v??n)
    break
   case 'stopAllSounds':case 'stopAllBig':case 'stopAllPool':case 'destroySoundPool':
    for(const k of sounds.keys())if(name==='stopAllSounds'||k.endsWith(':music')===(name==='stopAllBig'))stop(k);break
   case 'initSoundPoolArray':break
   case 'sendAppToBackground':queueMicrotask(()=>pause(true));break
   case 'Exit':ended=true;document.body.textContent='Game closed. Reload to restart.';silence(true);break
   default:throw Error('Unbound Android method '+name)
  }
  return 0
 }
 return {java,silence}
}
window.addEventListener('blur',()=>{keys.clear();pulses.clear()})
const keys=new Set(),pointers=new Map(),queue=[]
function pause(on){
 if(!ready)return
 if(!game||failed||on===paused||ended)return
 paused=on;keys.clear();pulses.clear();next=0;prior=0;report=0;updates=submitted=intermediate=0
 if(on){
  for(const id of pointers.values())queue.push(['GameGLSurfaceView.nativeOnTouch',0,0,0,0,id,0,0,0])
  pointers.clear()
 }
 game.postMessage({lifecycle:on?'Pause':'Resume'})
 if(!on)schedule()
 if(!video.hidden){if(on)video.pause();else playMovie().catch(fail)}
 media.silence(on||!video.hidden)
}
let hiddenPause=false
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){hiddenPause=!!game&&!paused;if(hiddenPause)pause(true)}
 else if(hiddenPause){hiddenPause=false;pause(false)}
})
function touch(e){
 e.preventDefault()
 if(e.type==='pointerdown'){
  const muted=video.muted
  unlock()
  if(paused){pause(false);return}
  if(!video.hidden){if(!muted)finish();return}
 }
 if(!video.hidden)return
 if(!game||paused||failed||ended)return
 const action={pointerdown:1,pointerup:0,pointercancel:0,pointermove:2}[e.type]
 if(action===1){if(pointers.size>=5)return;canvas.setPointerCapture(e.pointerId);canvas.focus();pointers.set(e.pointerId,[0,1,2,3,4].find(x=>![...pointers.values()].includes(x)))}
 if(!pointers.has(e.pointerId))return
 const rect=canvas.getBoundingClientRect(),x=Math.max(0,Math.min(853,Math.floor((e.clientX-rect.left)*854/rect.width))),y=Math.max(0,Math.min(479,Math.floor((e.clientY-rect.top)*480/rect.height)))
 const id=pointers.get(e.pointerId)
 const last=queue.at(-1)
 if(action===2&&last?.[1]===2&&last[5]===id)queue.pop()
 queue.push(['GameGLSurfaceView.nativeOnTouch',action,x,y,0,id,0,0,0])
 if(!action)pointers.delete(e.pointerId)
}
for(const t of ['pointerdown','pointerup','pointermove','pointercancel'])canvas.addEventListener(t,touch)
let state=0
const RUN=0x242640,TITLE=0x2428a0
const tap=(x,y)=>{
 const id=[0,1,2,3,4].find(n=>![...pointers.values()].includes(n))
 if(id!==undefined)for(const a of [1,0])queue.push(['GameGLSurfaceView.nativeOnTouch',a,x,y,0,id,0,0,0])
}
const pulses=new Set()
let pauseRequested=false
function racePause(){
 keys.clear();pulses.clear();pauseRequested=true
}
document.addEventListener('fullscreenchange',()=>{
 if(!document.fullscreenElement&&state===RUN&&!paused)racePause()
})
window.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey)return
 const k=e.code
 if(!/^(Arrow.*|Key[WASDQEPFXZ]|Space|Enter|Escape|ShiftLeft|ShiftRight|Pause)$/.test(k))return
 e.preventDefault()
 if(e.repeat)return
 unlock()
 if(k==='KeyF'){(document.fullscreenElement?document.exitFullscreen():canvas.requestFullscreen()).catch(()=>{});return}
 if(!game||failed)return
 if((k==='Escape'||k==='KeyP'||k==='Pause')&&state===RUN&&!paused){
  racePause();return
 }
 if((k==='KeyP'||k==='Pause')&&state!==0x243e08){pause(!paused);return}
 if(paused){pause(false);return}
 if(!video.hidden){if(['Space','Escape','Enter'].includes(k))finish();return}
 if(k==='Escape'||k==='KeyP'||k==='Pause'){for(const a of ['Down','Up'])queue.push(['Shrekart.nativeKey'+a,4]);return}
 if(k==='Enter'||(state!==RUN&&k==='Space')){
  if(state===0x243ed0)tap(365,130)
  else tap(427,240)
  return
 }
 if(state===RUN){keys.add(k);pulses.add(k)}
})
function drive(){
 const held=(...names)=>names.some(n=>keys.has(n)||pulses.has(n))
 const axis=state===RUN?navigator.getGamepads?.()[0]?.axes[0]||0:0
 const keyboard=held("KeyA","KeyD","ArrowLeft","ArrowRight")
 const dir=state!==RUN?0:keyboard?Number(held('ArrowRight','KeyD'))-Number(held('ArrowLeft','KeyA')):Math.abs(axis)>.15?axis:0
 let mask=0
 if(state===RUN){
  if(held('ArrowDown','KeyS','ShiftLeft','ShiftRight'))mask|=4
  else if(held('ArrowUp','KeyW'))mask|=8
  if(held('Space','KeyZ'))mask|=32
  if(held('KeyE','KeyX','KeyQ'))mask|=64
  mask|=dir<0?1:dir>0?2:0
 }
 pulses.clear()
 return {dir,keyboard:state===RUN&&keyboard,mask}
}
const interval=40,displayInterval=1000/60
const query=new URLSearchParams(location.search)
const smooth=query.get('fps')!=='25'
let next=0,ready=false,busy=false,videoDirty=true,timer=0,sent=0
let due=0,origin=0,span=interval,prior=0,moving=0,lastPhase=1,submitted=0,intermediate=0,updates=0,report=0
const files=new Map(),finished=[],frames=[]
function videoFrame(){videoDirty=true;if(!video.hidden)video.requestVideoFrameCallback(videoFrame)}
function schedule(){
 clearTimeout(timer)
 if(!ready||paused||!video.hidden||failed||ended||busy||frames.length>=2)return
 timer=setTimeout(update,Math.max(0,Math.ceil(next-performance.now())))
}
function update(){
 if(paused||!video.hidden||failed||ended||busy||frames.length>=2)return
 if(pauseRequested){
  if(state===RUN)tap(31,31)
  pauseRequested=false
 }
 const pressed=new Set(),inputs=[]
 while(queue.length){
  const evt=queue[0],touch=evt[0]==='GameGLSurfaceView.nativeOnTouch'
  const id=touch?'touch'+evt[5]:'key'+evt[1]
  const down=touch?evt[1]===1:evt[0].endsWith('Down')
  const up=touch?evt[1]===0:evt[0].endsWith('Up')
  if(up&&pressed.has(id))break
  if(down)pressed.add(id)
  inputs.push(queue.shift())
 }
 const now=performance.now()
 sent=now
 next=next>0&&now-next<interval?next+interval:now+interval
 busy=true
 game.postMessage({...drive(),inputs,ended:finished.splice(0)})
}
function receive({data}){
 if(data.error){fail(Error(data.error));return}
 if(data.ready){ready=true;schedule();return}
 busy=false
 for(const [name,params] of data.events){
  if(name==='save')localStorage.setItem(...params)
  else media.java(name,params,{files})
 }
 data.arrival=performance.now()
 data.started=sent
 frames.push(data)
 schedule()
}
function commit(now){
 const fresh=frames.shift()
 frame=fresh.frame
 if(state!==fresh.state){
  keys.clear();pulses.clear();state=fresh.state;prior=0;origin=0;span=interval;due=0
 }
 const animated=smooth&&state!==TITLE
 const result=graphics.submit(fresh,animated)
 moving=result.moving
 if(animated&&prior){
  const gap=Math.min(250,Math.max(interval,fresh.started-prior))
  span+=.35*(gap-span)
  origin=Math.max(now-span*.4,Math.min(now,origin+span))
 }else origin=Math.min(now,fresh.arrival)
 prior=fresh.started
 lastPhase=moving?Math.max(0,Math.min(1,(now-origin)/span)):1
 graphics.present(lastPhase)
 if(result.drawn&&!loading.hidden)loading.hidden=true
 if(state===TITLE&&result.drawn)screen.title()
 updates++;if(result.drawn)submitted++
 if(next<=performance.now()){clearTimeout(timer);update()}else schedule()
}
function display(t){
 if(failed||ended)return
 if(!paused){
  if(!video.hidden){
   if(video.readyState>=2&&(videoDirty||!video.requestVideoFrameCallback)){
    videoDirty=false;screen.movie(video);if(!loading.hidden)loading.hidden=true
   }
  }else if(t>=due-.5){
   due=t-due>displayInterval?t+displayInterval:due+displayInterval
   if(frames.length)commit(t)
   else if(smooth&&moving&&lastPhase<1){
    const phase=Math.max(lastPhase,Math.min(1,(t-origin)/span))
    if(phase>lastPhase+.001){graphics.present(phase);lastPhase=phase;submitted++;intermediate++}
   }

  }
 }
 requestAnimationFrame(display)
}
async function start(){
 if(!crypto.subtle)throw Error('Open this site over HTTPS.')
 graphics=renderer(canvas);screen=presentation(canvas)
 const manifest=await (await read('manifest.json')).json(),mod=await (await read('module.json')).json()
 total=manifest.program.bytes+manifest.assets.bytes+manifest.image.bytes+manifest.intro.bytes
 intro=URL.createObjectURL(await payload(manifest.intro,'Intro'))
 const program=await payload(manifest.program,'Compiling game')
 const assets=await payload(manifest.assets,'Loading game files'),image=await payload(manifest.image,'Loading ARM image')
 media=audioBridge(manifest)

 for(const [name,[pos,len]] of Object.entries(manifest.assets.files)){
  const key=name.toLowerCase().replace(/^shrekkarting\//,'')
  if(key.startsWith('sounds/'))files.set(key,assets.slice(pos,pos+len))
 }
 const id=manifest.apkSHA256.slice(0,12),prefix='save-'+id+'-'
 for(const key of Object.keys(localStorage)){
  const marker='-'+id+'-',at=key.indexOf(marker)
  if(at>0&&!key.startsWith(prefix)){
   const target=prefix+key.slice(at+marker.length)
   if(localStorage.getItem(target)===null)localStorage.setItem(target,localStorage.getItem(key))
  }
 }
 const saves=Object.fromEntries(Object.keys(localStorage).filter(k=>k.startsWith(prefix)).map(k=>[k,localStorage.getItem(k)]))
 game=new Worker(new URL('./engine.js',import.meta.url),{type:'module'})
 game.onmessage=receive
 game.onerror=e=>fail(Error(e.message||'Unable to start game worker'))
 game.postMessage({program,mod,assets,image,manifest,saves},[program.buffer,assets.buffer,image.buffer])
 canvas.focus();requestAnimationFrame(display)
}
start().catch(fail)
