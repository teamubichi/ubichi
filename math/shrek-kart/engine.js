import {machine,fromF} from './runtime.js'
import {encoder} from './graphics.js'
const RUN=0x242640
let game,graphics,frame=0,lastMask=0,events=[],playing=new Set(),loaded=new Set(),sounds
function java(name,params,{files}){
 const id=params[0]
 if(name==='getWidth')return 854
 if(name==='Get_PhoneManufacturer')return 1
 if(name==='isMediaPlaying')return +playing.has(id)
 if(name.startsWith('isSoundLoaded'))return loaded.has(id)?0:-1
 if(name.startsWith('loadSound')||name.startsWith('playSound')){
  if(files.has('sounds/'+sounds[id]))loaded.add(id)
 }
 if(name==='playSoundBig'||name==='resumeSoundBig')playing.add(id)
 if(['stopSoundBig','pauseSoundBig','unloadSoundBig'].includes(name))playing.delete(id)
 if(name==='stopAllBig'||name==='stopAllSounds')playing.clear()
 if(name.startsWith('unloadSound'))loaded.delete(id)
 events.push([name,params])
 return +(name==='loadMovie')
}
function current(){
 const {get}=game.api,p=get(0x247d2c)
 if(!p)return 0
 const i=get(p+0x4dc)
 return i<10?get(get(p+0x4b4+i*4)):0
}
export async function boot({program,mod,image,assets,manifest,saves}){
 const {instance}=await WebAssembly.instantiate(program)
 graphics=encoder()
 sounds=manifest.sounds.map(s=>s.toLowerCase().replace('chiken','chicken').replace('powerup_activate','ability_activate'))
 const storage={...saves}
 Object.defineProperties(storage,{
  getItem:{value:k=>storage[k]},
  setItem:{value:(k,v)=>{storage[k]=v;events.push(['save',[k,v]])}}
 })
 game=machine(instance,mod,image,assets,manifest,{gl:graphics.dispatch,java,storage})
 game.start()
}
export function step({inputs=[],mask=0,dir=0,keyboard=false,ended=[],lifecycle}={}){
 graphics.begin()
 for(const id of ended)playing.delete(id)
 if(lifecycle)game.invoke('Shrekart.native'+lifecycle,1)
 for(const e of inputs)game.invoke(...e)
 const {get,put,mem}=game.api
 const state=current()
 if(state!==RUN){mask=0;keyboard=false}
 if(mask||lastMask){
  const pad=get(get(get(0x247d2c)+0x390)+4)
  if(pad){
   put(pad+16,get(pad+16)|mask)
   put(pad+20,get(pad+20)|(lastMask&~mask))
  }
  lastMask=mask
 }
 const mode=mem[0x247f1c]
 if(keyboard)mem[0x247f1c]=1
 const angle=(keyboard?0:dir)*35*Math.PI/180,pitch=40*Math.PI/180,g=9.80665
 game.invoke('Shrekart.nativeAccelerometer',...[g*Math.cos(angle)*Math.cos(pitch),-g*Math.sin(angle),g*Math.cos(angle)*Math.sin(pitch)].map(fromF))
 for(const pc of game.render()){}
 if(keyboard&&mem[0x247f1c]===1)mem[0x247f1c]=mode
 const result=graphics.finish()
 Object.assign(result.packet,{state:current(),events,frame:++frame})
 events=[]
 return result
}
if(typeof WorkerGlobalScope!=='undefined'){
 self.onmessage=async({data})=>{
  try{
   if(data.program){await boot(data);postMessage({ready:true});return}
   if(data.lifecycle){game.invoke('Shrekart.native'+data.lifecycle,1);return}
   const {packet,transfer}=step(data)
   postMessage(packet,transfer)
  }catch(e){postMessage({error:e.stack||String(e)})}
 }
}
