export async function build({html,assets,pack,makeURL,helper}){
  const {base,read}=assets
  const sources=new Map(),workers={}
  const urlOf=name=>new URL(name,base).href
  const source=async name=>(await read(urlOf(name))).text()
  async function bundle(name,worker=false){
    if(sources.has(name))return sources.get(name)
    let code=await source(name)
    for(const match of [...code.matchAll(/\bfrom\s*["'](\.[^"']+)["']/g)]){
      const target=new URL(match[1],urlOf(name)).href.slice(base.length)
      code=code.replaceAll(match[1],await bundle(target))
    }
    for(const match of [...code.matchAll(/new URL\("([^"]+\.wasm)",import.meta.url\)/g)]){
      const uri=urlOf(match[1])
      code=code.replace(match[0],'new URL('+JSON.stringify(uri)+')')
    }
    if(worker)code='('+workerFetch.toString()+')();'+code.replaceAll('self.location.href',JSON.stringify(urlOf(name)))
    const uri=worker?code:"data:text/javascript;charset=utf-8,"+encodeURIComponent(code)
    sources.set(name,uri)
    return uri
  }
  for(const name of Object.keys(pack.files).filter(x=>/worker\.m?js$/.test(x)&&!x.includes('fetch-worker')))workers[name]=await bundle(name,true)
  let engine=await source('index.js')
  engine=engine.slice(engine.indexOf('var Module=void 0!==Module'))
    .replace('!!globalThis.window','!globalThis.WorkerGlobalScope')
    .replace('var r=!ENVIRONMENT_IS_WEB;try{','var r=!0;try{')
    .replaceAll('self.location.href','document.baseURI')
    .replace(/function arecompColdBytes\(e\)\{.*?(?=function arecompColdLoad)/,'function arecompColdBytes(e){return readPacked(e)}')
    .replace(/function ovl_xhr\(e,r,t\)\{.*?(?=function assignWasmExports)/,'async function ovl_xhr(e,r,t){try{const n=await fetch(UTF8ToString(Number(e))),i=new Uint8Array(await n.arrayBuffer());return n.ok&&i.length===t?(new Uint8Array(wasmMemory.buffer).set(i,Number(r)),0):-1}catch(e){return-1}}')
    .replace('ovl_xhr:ovl_xhr','ovl_xhr:new WebAssembly.Suspending(ovl_xhr)')
    .replace(/proxyToMainThread=\(e,r,t,\.\.\.n\)=>withStackSave\(.*?\);function exitOnMainThread/,'proxyToMainThread=(e,r,t,...n)=>mainProxy(e,r,n);function exitOnMainThread')
    .replace('invokeEntryPoint=(e,r)=>','invokeEntryPoint=async(e,r)=>')
    .replace('getWasmTableEntry(e).call(null,BigInt(t))','await WebAssembly.promising(getWasmTableEntry(e))(BigInt(t)).finally(()=>{noExitRuntime=0})')
    .replace('runtimeKeepaliveCounter=0,noExitRuntime=0','runtimeKeepaliveCounter=0,noExitRuntime=1')
    .replace('function handleMessage(e){try{','async function handleMessage(e){try{')
    .replace('try{invokeEntryPoint(r.start_routine','try{await invokeEntryPoint(r.start_routine')
    .replace('new WebAssembly.Instance(wasmModule,getWasmImports())','await linkGuest(wasmModule,getWasmImports())')
    .replace('function callMain(){var e=_main;try{var r=e(0,BigInt(0))','async function callMain(){var e=WebAssembly.promising(rawEntry);try{var r=await e(0,0n,0n)')

    .replace('createWasm(),run(),startWorker()', 'await createWasm(),run(),startWorker()')
  assets.engine=engine
  assets.workers=workers
  const doc=new DOMParser().parseFromString(html,'text/html')
  const entry=[...doc.scripts].find(s=>s.textContent.includes('ARECOMP_RELEASE_FILES'))
  const boot=entry.textContent
  const from=boot.indexOf('for(const e of[')+14,to=boot.indexOf(']){const t=',from)
  if(from<14||to<0||!engine)throw Error('Unsupported threaded runtime')
  const scripts=JSON.parse(boot.slice(from,to+1))
  const esc=s=>s.replaceAll('</script','<\\/script')
  const tag=doc.createElement('base')
  tag.href=base
  doc.head.prepend(tag)
  for(const s of doc.querySelectorAll('script[src]'))s.remove()
  const runtime=doc.createElement('script')
  runtime.setAttribute('data-cooperative64','')
  runtime.textContent=esc(helper)
  entry.before(runtime)
  entry.textContent='('+install.toString()+')();'
  for(let code of scripts){
    code=code.replace(/function _afInit\(\).*?(?=function arecompSyncFetch)/,'function arecompFetchBytes(e,t,n){return readPacked(e,Math.max(n||0,0),t)}')
      .replace(/addRunDependency\("fetchworker"\).*?(?=addRunDependency\("saveseed"\))/,'')
      .replace(/var t=URL\.createObjectURL\(new Blob\(\['class R[^]*?audio worklet failed: "\+e\)\}\)/,'playRing(audioCtx,Number(Module._arecomp_audio_ring(0)),Module._arecomp_audio_ring(1))')
      .replaceAll('self.location.href','document.baseURI').replaceAll('},location.origin)','},"*")')
    const el=doc.createElement('script')
    el.textContent=esc(code)
    doc.body.append(el)
  }
  const start=doc.createElement('script')
  start.textContent='startGuest()'
  doc.body.append(start)
  return '<!doctype html>'+doc.documentElement.outerHTML
}
function workerFetch(){
  const native=fetch
  self.fetch=(input,options)=>{
    const url=String(input.url||input)
    if(url.startsWith('blob:'))return native(input,options)
    const ch=new MessageChannel()
    return new Promise((resolve,reject)=>{
      ch.port1.onmessage=({data})=>{
        ch.port1.close()
        if(data.error)reject(Error(data.error))
        else resolve(new Response(data.stream,data.init))
      }
      self.postMessage({asset:url,range:new Headers(options?.headers).get('Range'),port:ch.port2},[ch.port2])
    })
  }
}
function install(){
  const assets=parent.ubichiAssets,{base,read,readSync,engine,workers}=assets
  window.gameStatus=(type,text)=>parent.postMessage({source:'ubichi-game',type,text},'*')
  const abs=url=>new URL(url,base).href
  window.readPacked=(url,at=0,len)=>readSync(abs(url),at,len)
  const nativeFetch=window.fetch.bind(window)
  window.fetch=(input,options)=>{
    if(!input)return Promise.resolve(new Response(null,{status:404}));const url=abs(input.url||input)
    return url.startsWith(base)?read(url,options):nativeFetch(input,options)
  }
  const Native=Worker
  function launch(win){
    const el=win.document.createElement('script')
    el.textContent=engine
    win.document.head.append(el)
    el.remove()
  }
  window.linkGuest=async(module,imports)=>{
    const instance=await WebAssembly.instantiate(module,imports)
    return threadless.attach(instance,imports.env.memory)
  }
  class Thread {
    constructor(){
      const frame=this.frame=document.createElement('iframe')
      frame.hidden=true
      frame.name='em-pthread'
      document.body.append(frame)
      const win=this.win=frame.contentWindow
      const tag=win.document.createElement('base')
      tag.href=base
      win.document.head.append(tag)
      win.WorkerGlobalScope=function(){}
      win.SharedArrayBuffer=window.SharedArrayBuffer
      win.readPacked=readPacked
      win.linkGuest=linkGuest
      win.arecompSyncFetch=arecompSyncFetch
      win.fetch=window.fetch
      win.mainProxy=(index,asm,args)=>{
        const prev=PThread.currentProxiedOperationCallerThread
        PThread.currentProxiedOperationCallerThread=win._pthread_self()
        try{return (asm?ASM_CONSTS[asm]:proxiedFunctionTable[index])(...args)}
        finally{PThread.currentProxiedOperationCallerThread=prev}
      }
      win.postMessage=data=>queueMicrotask(()=>this.onmessage?.({data,target:this}))
      win.addEventListener('error',e=>this.onerror?.(e))
      launch(win)
    }
    postMessage(data){queueMicrotask(()=>this.win.onmessage?.({data}))}
    terminate(){this.frame.remove()}
  }
  window.Worker=function(url,options){
    if(options?.name==='em-pthread')return new Thread()
    const path=abs(url).slice(base.length).split('?')[0]
    if(!workers[path])return new Native(url,options)
    const moduleURL='data:text/javascript;charset=utf-8,'+encodeURIComponent(workers[path])
    const wrapper='const queue=[];onmessage=e=>queue.push(e);import('+JSON.stringify(moduleURL)+').then(()=>{for(const event of queue)onmessage(event);queue.length=0}).catch(e=>{throw e})'
    const uri=URL.createObjectURL(new Blob([wrapper],{type:'text/javascript'}))
    const worker=new Native(uri)
    URL.revokeObjectURL(uri)
    worker.addEventListener('message',async e=>{
      const {port,asset,range}=e.data||{}
      if(!port||!asset)return
      e.stopImmediatePropagation()
      try{
        const res=await read(asset,{headers:range?{Range:range}:{}})
        port.postMessage({stream:res.body,init:{status:res.status,headers:[...res.headers]}},[res.body])
      }catch(err){port.postMessage({error:err.message})}
    })
    return worker
  }
  window.playRing=(ctx,ptr,size)=>{
    const rate=ctx.sampleRate
    let next=0
    setInterval(()=>{
      if(ctx.state!=='running')return
      const mem=wasmMemory.buffer,head=new Uint32Array(mem,ptr,4),pcm=new Int16Array(mem,ptr+16,size*2)
      const end=Atomics.load(head,0),now=ctx.currentTime
      let pos=Atomics.load(head,1)
      if(((end-pos)>>>0)>rate/4)pos=(end-Math.round(rate*.06))>>>0
      if(next<now)next=now+.03
      while(next<now+.1){
        const n=Math.min((end-pos)>>>0,1024)
        if(n<128)break
        const buf=ctx.createBuffer(2,n,rate),left=buf.getChannelData(0),right=buf.getChannelData(1)
        for(let i=0;i<n;i++){
          const k=((pos+i)&(size-1))*2
          left[i]=pcm[k]/32768
          right[i]=pcm[k+1]/32768
        }
        const node=ctx.createBufferSource()
        node.buffer=buf
        node.connect(ctx.destination)
        node.start(next)
        next+=n/rate
        pos=(pos+n)>>>0
      }
      Atomics.store(head,1,pos)
    },10)
  }
  window.startGuest=()=>{
    Module.locateFile=name=>abs(name)
    Module.instantiateWasm=(imports,receive)=>{
      fetch('index.wasm').then(r=>r.arrayBuffer()).then(b=>threadless.rewrite(new Uint8Array(b))).then(async module=>{
        const instance=await linkGuest(module,imports)
        window.rawEntry=instance.exports.main
        receive(instance,module)
      }).catch(e=>{console.error(e);gameStatus('error',e.message)})
      return {}
    }
    launch(window)
  }
}
