const root=window.ubichiBase
const raw=root.replace(/^https:\/\/cdn\.jsdelivr\.net\/gh\/([^/]+)\/([^/@]+)@([^/]+)\//,'https://raw.githubusercontent.com/$1/$2/$3/')
const nativeFetch=window.fetch.bind(window)
const address=(path,base=root)=>new URL(path,base).href
async function load(path,options){
  const url=address(path)
  if(!url.startsWith(root))return nativeFetch(url,options)
  let r=await nativeFetch(url,options).catch(()=>null)
  if(!r?.ok&&!options?.signal?.aborted)r=await nativeFetch(raw+url.slice(root.length),options)
  if(r?.ok&&url===root+'json/math.json'){
    const games=await r.json()
    for(const game of games)for(const key of ['cover','card'])if(game[key])game[key]=address(game[key])
    return Response.json(games.filter(game=>!['rocket-league','hello-neighbor'].includes(game.id)))
  }
  return r
}
window.fetch=(path,options)=>typeof path==='string'||path instanceof URL?load(String(path),options):nativeFetch(path,options)
async function text(path){
  const r=await load(path)
  if(!r.ok)throw Error('Unable to download '+path)
  return r.text()
}
const blob=(data,type)=>URL.createObjectURL(new Blob([data],{type}))
const aliases={'js/unity-game.js':'js/unity.js','js/game-status.js':'js/status.js','js/game-audio.js':'js/audio.js','css/loading.css':'css/progress.css','css/game.css':'css/page.css'}
const mirrored=url=>raw+url.slice(root.length)
const sheet=(css,url)=>css.replace(/url\(\s*(['"]?)(?!data:|blob:|#|https?:)([^'")]+)\1\s*\)/g,(_,quote,path)=>'url("'+address(path,mirrored(url))+'")')
const spares=new Map()
function spare(url){
  if(!spares.has(url))spares.set(url,(async()=>{
    const code=(await text(url)).replaceAll('import.meta.url',JSON.stringify(url))
    const links=/((?:\bfrom\s*|\bimport\s*)['"])(\.\.?\/[^'"]+\.m?js)(['"])/g
    const files=new Map(await Promise.all([...new Set([...code.matchAll(links)].map(match=>match[2]))].map(async path=>[path,await spare(address(path,url))])))
    return blob(code.replace(links,(_,start,path,end)=>start+files.get(path)+end),'text/javascript')
  })())
  return spares.get(url)
}
window.ubichiSpare=spare
const guard=code=>code.replaceAll('import(new URL(','(url=>import(url).catch(async()=>import(await parent.ubichiSpare(url))))(new URL(')
window.ubichiModule=url=>import(url).catch(async()=>import(await spare(url)))
function mirror(element){
  const art=element instanceof SVGImageElement
  const url=art?element.href.baseVal:element.src||element.href||''
  if(raw===root||!url.startsWith?.(root))return false
  if(element instanceof HTMLLinkElement){
    if(element.rel!=='stylesheet')return false
    text(url).then(css=>{element.href=blob(sheet(css,url),'text/css')}).catch(console.error)
  }
  else if(art)element.setAttribute('href',mirrored(url))
  else if(element instanceof HTMLImageElement)element.src=mirrored(url)
  else return false
  return true
}
const recover=event=>{if(mirror(event.target))event.stopImmediatePropagation()}
const PlainImage=window.Image
window.Image=function(...size){
  const image=new PlainImage(...size),decode=image.decode
  image.addEventListener('error',recover)
  image.decode=()=>decode.call(image).catch(error=>{
    if(!mirror(image)&&(raw===root||!image.src.startsWith(raw)))throw error
    return decode.call(image)
  })
  return image
}
window.Image.prototype=PlainImage.prototype
const modules=new Map()
async function moduleFile(url){
  if(modules.has(url))return
  modules.set(url,null)
  if(url===root+'js/progs.js'){
    modules.set(url,blob("export function setYourLessonsFilter(filter){document.getElementById('your-lessons').hidden=filter!=='all'&&filter!=='your-lessons'}",'text/javascript'))
    return
  }
  let code=await text(url)
  if(url.endsWith('/loading.js'))code=code.replace("status.textContent = text === 'WebGL 2 unavailable'", "status.textContent = text === 'This game requires an isolated HTTPS page.' ? 'This build uses shared memory and cannot run from a local HTML file.' : text === 'WebGL 2 unavailable'")
  if(url.endsWith('/view.js')){
    code=code.replace('if (lesson.useFrameUrl) {','if (lesson.useFrameUrl && !lesson.singleFile) {')
    code=code.replace(/  if \(!lesson\.external && "serviceWorker"[\s\S]*?(?=  if \(lesson\.local && desktopFrame)/,'  if (lesson.threads && !globalThis.crossOriginIsolated && jspiMissing()) return unsupported();\n')
      .replace('frame.src = lesson.url;', 'if(lesson.local||(lesson.useFrameUrl&&!lesson.singleFile)) frame.src=lesson.url;else {try{const html=await window.gamePage(lesson);if(request!==launchId)return;if(html===null)frame.src=lesson.url;else launchedFrame.srcdoc=html}catch(e){console.error(e);loader.error(e.message,{skip:false,retry:!e.message.includes("isolated HTTPS")});return}}')
      .replace('gamepad; cross-origin-isolated','gamepad *; cross-origin-isolated')
      .replaceAll('event.origin !== location.origin ||', "event.origin !== location.origin && !(location.protocol==='file:' && event.origin==='null') ||")
      .replaceAll('location.origin,',"location.protocol==='file:'?'*':location.origin,")
      .replace('child.src =','child.removeAttribute("srcdoc");child.src =')
  }
  if(url.endsWith('/lsn.js'))code=code.replace('new URL(path, location.href)','new URL(path, "'+root+'")')
  if(url.endsWith('/text-map.js'))code=code.replace('}, location.origin);','}, "*");')
  if(url.endsWith('/pages.js'))code=code.replace("const aria = source.getAttribute('aria-hidden');","if(source.contains(document.activeElement))document.activeElement.blur();").replace("source.setAttribute('aria-hidden', 'true');",'').replace(/if \(aria === null\).*?;/g,'').replace("else source.setAttribute('aria-hidden', aria);",'')
  if(url.endsWith('/app.js'))code=code.replace('  location.pathname,','  location.href,')
    .replace('next.location.replace(location.pathname)','next.location.replace(location.href)')
    .replaceAll(/if \(!frame\.getAttribute\('src'\)\) frame\.src = (?:browseURL|'science\/');/g, "if (!frame.contentWindow.scienceOpenPage) frame.contentWindow.scienceOpenPage=()=>sessionStorage.removeItem('ubichi:science-search');")
    .replace("form.action = 'science/';","form.action = location.href;")
  code=code.replace(/new URL\('\.\.\/assets\/symbols\.svg#([\w-]+)', import\.meta\.url\)\.href/g,"'#$1'").replaceAll('assets/symbols.svg#','#');
  if(url.endsWith('/text-map.js'))code=code.replace('url("${new URL(config.font, base).href}")',match=>match+', url("'+raw+'${config.font}")')
  if(url.endsWith('/credits.js'))code=code.replace(/\b(license|url): '(?=(?:assets|js|gex|rust|science)\/)/g,"$1: '"+raw)
  code=code.replace(/(['"`(])assets\//g,'$1'+root+'assets/')
  if(url.endsWith('/glass.js')){
    const worker=blob(code.replaceAll('import.meta.url','self.location.href'),'text/javascript')
    code=code.replace('new Worker(import.meta.url,{type:"module"})','new Worker('+JSON.stringify(worker)+')')
  }
  code=code.replaceAll('import.meta.url',JSON.stringify(url))
  const deps=[]
  code=code.replace(/((?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"])(\.\.?\/[^'"]+\.m?js)(['"])/g,(_,start,path,end)=>{
    const full=address(path,url)
    if(full.startsWith(root+'js/')&&!full.includes('/vendor/'))deps.push(full)
    else start=start.replace(/\bimport\s*\(/,'window.ubichiModule(')
    return start+full+end
  })
  modules.set(url,blob(code,'text/javascript'))
  await Promise.all(deps.map(moduleFile))
}
async function boot(){

  const [html,icons,prefs]=await Promise.all(['app.html','assets/symbols.svg','js/prefs.js'].map(text))
  const doc=new DOMParser().parseFromString(html,'text/html')
  for(const link of doc.querySelectorAll('link[rel=stylesheet],link[rel=icon]')){
    const path=link.getAttribute('href')
    link.href=path==='css/art.css'?blob(await text(path),'text/css'):address(path)
    if(link.rel==='icon'){
      try{
        const response=await load(path)
        if(response.ok){
          const bytes=new Uint8Array(await response.arrayBuffer())
          if(bytes[0]===0&&bytes[1]===0&&bytes[2]===1&&bytes[3]===0){
            let binary=''
            for(const byte of bytes)binary+=String.fromCharCode(byte)
            link.href='data:image/x-icon;base64,'+btoa(binary)
          }
        }
      }catch{ /* Keep the original icon URL if unavailable. */ }
    }
    document.head.append(link)
  }
  document.body.dataset.page='home'
  document.body.innerHTML=icons.replace('<svg ','<svg id="ubichi-symbols" hidden style="display:none" ')+doc.body.innerHTML.replaceAll('assets/symbols.svg#','#').replaceAll('src="assets/','src="'+root+'assets/')
  const message=(element,subject)=>element.replaceChildren(subject+' doesnt seem to work on single file :c',document.createElement('br'),'try on a domain or self host to make this work!')
  const proxy=document.createElement('p')
  proxy.style.cssText='position:absolute;inset:0;top:50%;bottom:auto;transform:translateY(-50%);text-align:center;padding:24px;line-height:1.6;color:var(--muted)'
  message(proxy,'the proxy')
  const frame=document.getElementById('science-shell')
  frame.style.display='none'
  frame.after(proxy)
  const status=document.getElementById('your-lessons-status')
  status.style.cssText='white-space:pre-line;line-height:1.6'
  // A file URL cannot register the isolation worker used by the Windows runtime.
  status.textContent='this doesnt work in a single file :ccc play on a domain or self host to make this work!!'
  document.querySelector('.lesson-import-actions')?.remove()
  const entry=root+'js/app.js'
  const script=document.createElement('script')
  script.textContent=prefs.replaceAll('assets/symbols.svg#','#').replace('document.write(`<link rel="stylesheet" href="${file}"','document.head.insertAdjacentHTML("beforeend",`<link rel="stylesheet" href="${window.ubichiBase}${file}"')
  document.head.append(script)
  for(const inline of doc.querySelectorAll('script:not([src])')){
    const call=document.createElement('script')
    call.textContent=inline.textContent
    document.head.append(call)
  }
  await moduleFile(entry)
  const map=document.createElement('script')
  map.type='importmap'
  map.textContent=JSON.stringify({imports:Object.fromEntries(modules)})
  document.head.append(map)
  await import(entry)
}
document.addEventListener('error',recover,true)
function reader(base,pack){
  const cache=new Map()
  const pending=new Map()
  const streaming=pack?.streamOnly||!!pack?.blocks
  const partLimit=pack?.files['disc.rvz'] ? 11 : pack?.files['pikmin_boot.wasm'] ? 5 : pack?.blocks ? 4 : streaming ? 1 : 2
  const queue=[]
  let active=0
  const inflated=new Map()
  const nameOf=url=>pack&&url.startsWith(base)?decodeURIComponent(url.slice(base.length).split(/[?#]/)[0]):undefined
  function lookup(url){
    const name=nameOf(url)
    if(name!==undefined)return pack.files[name]
  }
  async function chunk(n){
    if(cache.has(n)){
      const data=cache.get(n)
      cache.delete(n)
      cache.set(n,data)
      return data
    }
    if(!pending.has(n)){
      const path=base.slice(root.length)+'parts/'+String(n).padStart(4,'0')+'.bin'
      const expected=pack.bins?.[n]??Math.min(pack.partSize,pack.bytes-pack.partSize*n)
      const job=(async()=>{
        if(streaming){
          if(active>=2)await new Promise(resolve=>queue.push(resolve))
          else active++
        }
        for(const origin of new Set([root,raw])){
          try{
            const r=await nativeFetch(origin+path)
            if(!r.ok)continue
            const bytes=new Uint8Array(await r.arrayBuffer())
            if(bytes.length===expected)return bytes
          }catch{}
        }
        throw Error('Incomplete game download')
      })().then(data=>{
        if(cache.size>=partLimit)cache.delete(cache.keys().next().value)
        cache.set(n,data)
        return data
      }).finally(()=>{
        pending.delete(n)
        if(streaming){
          if(queue.length)queue.shift()()
          else active--
        }
      })
      pending.set(n,job)
    }
    return pending.get(n)
  }
  async function piece(n,from,to){
    // PaRappa reads neighboring disc sectors concurrently. Share one part
    // download even when a mirror ignores Range and sends the entire part.
    if(pack.files['parappa2.iso']||cache.has(n)||pending.has(n))return (await chunk(n)).subarray(from,to)
    const path=base.slice(root.length)+'parts/'+String(n).padStart(4,'0')+'.bin'
    const expected=pack.bins?.[n]??Math.min(pack.partSize,pack.bytes-pack.partSize*n)
    for(const origin of new Set([root,raw])){
      try{
        const r=await nativeFetch(origin+path,{headers:{Range:'bytes='+from+'-'+(to-1)}})
        if(!r.ok)continue
        const bytes=new Uint8Array(await r.arrayBuffer())
        if(r.status===206&&bytes.length===to-from)return bytes
        if(r.status===200&&bytes.length===expected){
          if(cache.size>=partLimit)cache.delete(cache.keys().next().value)
          cache.set(n,bytes)
          return bytes.subarray(from,to)
        }
      }catch{}
    }
    throw Error('Incomplete game download')
  }
  async function prepareSync(){
    const names=Object.keys(pack.files).filter(name=>pack.files[name][3]&&/\.js$/i.test(name)&&pack.files[name][2]<33554432)
    await Promise.all(names.map(async name=>{
      const r=await read(base+name.split('/').map(encodeURIComponent).join('/'))
      inflated.set(name,new Uint8Array(await r.arrayBuffer()))
    }))
  }
  function partSync(n){
    if(cache.has(n)){
      const data=cache.get(n)
      cache.delete(n)
      cache.set(n,data)
      return data
    }
    const path=base.slice(root.length)+'parts/'+String(n).padStart(4,'0')+'.bin'
    const expected=pack.bins?.[n]??Math.min(pack.partSize,pack.bytes-pack.partSize*n)
    for(const origin of new Set([root,raw])){
      try{
        const x=new XMLHttpRequest()
        x.open('GET',origin+path,false)
        x.overrideMimeType('text/plain; charset=x-user-defined')
        x.send()
        const text=x.responseText
        if(x.status!==200||text.length!==expected)continue
        const data=new Uint8Array(expected)
        for(let i=0;i<expected;i++)data[i]=text.charCodeAt(i)
        if(cache.size>=partLimit)cache.delete(cache.keys().next().value)
        cache.set(n,data)
        return data
      }catch{}
    }
  }
  function unpack(data,block,at,end){
    const [,start,stored,size]=block
    const bytes=data.subarray(start,start+stored)
    const decoded=stored===size?bytes:window.ubichiInflateSync(bytes,size)
    const pos=at%pack.blockSize
    if(decoded.length!==size||pos>=size)throw Error('Incomplete game block')
    return decoded.subarray(pos,pos+end-at)
  }
  function readSync(url,position=0,count=Infinity){
    const entry=lookup(url)
    if(!entry)return
    if(entry[3]&&inflated.has(nameOf(url)))return inflated.get(nameOf(url))
    const offset=entry[0]+position,length=Math.min(count,entry[1]-position),out=new Uint8Array(length)
    for(let at=offset;at<offset+length;){
      if(pack.blocks){
        const block=pack.blocks[Math.floor(at/pack.blockSize)]
        const data=partSync(block[0])
        if(!data)return
        const bytes=unpack(data,block,at,offset+length)
        out.set(bytes,at-offset)
        at+=bytes.length
        continue
      }
      const data=partSync(Math.floor(at/pack.partSize))
      if(!data)return
      const start=at%pack.partSize,piece=data.subarray(start,start+offset+length-at)
      out.set(piece,at-offset)
      at+=piece.length
    }
    return entry[3]===8?window.ubichiInflateSync(out,entry[2]):out
  }
  async function read(url,options={}){
    const entry=lookup(url)
    if(!entry)return load(url,options)
    const [offset,length,size,method,patchAt,patch]=entry
    const range=new Headers(options.headers).get('range')?.match(/^bytes=(\d+)-(\d*)$/)
    const partial=pack.blocks&&range&&!method
    const first=partial?Number(range[1]):0,last=partial&&range[2]?Math.min(size-1,Number(range[2])):size-1
    if(partial&&first>last)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})
    let at=offset+first
    let stream=new ReadableStream({async pull(controller){
      if (!length) return controller.close()
      if(pack.blocks){
        const block=pack.blocks[Math.floor(at/pack.blockSize)]
        const end=offset+(partial?last+1:length)
        const bytes=unpack(await chunk(block[0]),block,at,end)
        controller.enqueue(bytes)
        at+=bytes.length
        if(at>=end)controller.close()
        return
      }
      // Subnautica requests many small bundles from different 20 MB parts.
      // On localhost read only the requested bytes instead of churning full parts.
      if (streaming && base.endsWith('/subnautica/') && length < 4000000 &&
          ['127.0.0.1','localhost','[::1]'].includes(new URL(base).hostname)) {
        const start=at%pack.partSize
        const count=Math.min(offset+length-at,pack.partSize-start)
        controller.enqueue(await piece(Math.floor(at/pack.partSize),start,start+count))
        at+=count
        if(at===offset+length)controller.close()
        return
      }
      const n=Math.floor(at/pack.partSize)
      const data=await chunk(n)
      const start=at%pack.partSize
      const slice=data.subarray(start,start+offset+length-at)
      at+=slice.length
      controller.enqueue(streaming && slice.length<data.length/2 ? slice.slice() : slice)
      if(at>=offset+length)controller.close()
    }},{highWaterMark:0})
    if(method===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'))
    if(patch&&!partial){
      let seen=0
      stream=stream.pipeThrough(new TransformStream({transform(chunk,controller){
        const from=seen
        seen+=chunk.length
        if(from<patchAt+patch.length&&seen>patchAt){
          chunk=chunk.slice()
          patch.forEach((byte,i)=>{const at=patchAt+i-from;if(at>=0&&at<chunk.length)chunk[at]=byte})
        }
        controller.enqueue(chunk)
      }}))
    }
    const ext=url.split(/[?#]/)[0].split('.').pop()
    const mime={js:'text/javascript',mjs:'text/javascript',wasm:'application/wasm',webm:'video/webm',mp4:'video/mp4',json:'application/json',png:'image/png',webp:'image/webp',jpg:'image/jpeg',ogg:'audio/ogg',mp3:'audio/mpeg',css:'text/css'}[ext]||'application/octet-stream'
    const headers={'Content-Type':mime,'Content-Length':String(size)}
    if(options.method==='HEAD')return new Response(null,{headers})
    if(partial)return new Response(stream,{status:206,headers:{...headers,'Content-Range':'bytes '+first+'-'+last+'/'+size,'Content-Length':String(last-first+1)}})
    if(range){
      const a=Number(range[1]),b=Math.min(size-1,range[2]?Number(range[2]):size-1)
      if(a>b)return new Response(null,{status:416})
      let body
      if(method)body=(await new Response(stream).blob()).slice(a,b+1)
      else{
        const pieces=[]
        for(let at=offset+a,end=offset+b+1;at<end;){
          const n=Math.floor(at/pack.partSize),start=at%pack.partSize,stop=Math.min(pack.partSize,start+end-at)
          pieces.push(piece(n,start,stop))
          at+=stop-start
        }
        body=new Blob(await Promise.all(pieces))
      }
      return new Response(body,{status:206,headers:{...headers,'Content-Range':'bytes '+a+'-'+b+'/'+size,'Content-Length':String(body.size)}})
    }
    if(url.endsWith('/mouthwashing/Build/game.framework.js')){
      const code=(await new Response(stream).text()).replaceAll('document.URL',JSON.stringify(base+'index.html')).replaceAll('window.location.pathname',JSON.stringify(new URL(base).pathname+'index.html'))
      return new Response(code,{headers:{...headers,'Content-Length':new Blob([code]).size}})
    }
    const response=new Response(stream,{headers})
    Object.defineProperty(response,'url',{value:url})
    return response
  }
  return {read,lookup,readSync,prepareSync,chunk}
}
function attach(){
  const {read,lookup,readSync,base,root}=parent.ubichiAssets
  if(parent.ubichiAssets.portScriptURLs)window.portScriptURLs=parent.ubichiAssets.portScriptURLs
  if(window.ServiceWorkerContainer){
    ServiceWorkerContainer.prototype.getRegistration=async()=>undefined
    ServiceWorkerContainer.prototype.getRegistrations=async()=>[]
  }
  if(/\/(rain-world|pikmin|pikmin-2)\/$/.test(base)){
    const assets=parent.ubichiAssets
    addEventListener('pagehide',()=>{
      if(parent.ubichiAssets===assets)parent.releaseGameFiles()
    },{once:true})
  }
  if(parent.ubichiAssets.portWorker)window.portWorker=parent.ubichiAssets.portWorker
  if(origin==='null')delete Navigator.prototype.serviceWorker
  if(base.match(/\/(chuchel|henry-stickmin-collection|1-on-1-soccer)\/$/)){
    const resume=AudioContext.prototype.resume
    AudioContext.prototype.resume=function(){
      return resume.call(this).catch(error=>{if(this.state!=='closed')throw error})
    }
  }
  if(base.includes('/class-of-09'))window.URL=class extends URL{
    constructor(url,from){super(url,/^https?:/.test(from)?from:base)}
  }
  const absolute=url=>new URL(url,base).href
  window.createGraphicsWorker=()=>{
    const files=parent.ubichiAssets.graphics
    const script=src=>'data:text/javascript;charset=utf-8,'+encodeURIComponent(src)
    const engine=script(files['engine_gfx.js'].replace('return locateFile("engine_gfx.wasm")','return '+JSON.stringify(files['engine_gfx.wasm'])))
    const shadow=script(files['shadow_store.js'])
    const gfx=script(files['gfx_worker.js'].replace('"engine_gfx.js"',JSON.stringify(engine)).replace('"shadow_store.js"',JSON.stringify(shadow)).replace('"programs.json"',JSON.stringify(files['programs.json'])))
    return new Worker(URL.createObjectURL(new Blob([files['player.js'].replace('"gfx_worker.js"',JSON.stringify(gfx))],{type:'text/javascript'})))
  }
  window.ubichiImport=async path=>{
    const url=new URL(path,document.baseURI).href
    const source=(await (await fetch(url)).text()).replaceAll('import.meta.url',JSON.stringify(url)).replaceAll('import(', 'window.ubichiImport(')
    const uri=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
    try{return await import(uri)}finally{URL.revokeObjectURL(uri)}
  }
  const original=window.fetch.bind(window)
  window.fetch=(input,options)=>{
    if(input==null)return Promise.resolve(new Response(null,{status:404}))
    const url=absolute(input.url||input).replace(/^.*\/Build\/(blob:null\/)/,"$1")
    if(url.startsWith('blob:')&&base.includes('/yandere-simulator/'))return original(url,options)
    if(!url.startsWith(root))return original(input,options)
    return read(url,options||{headers:input.headers}).then(r=>{
      const response=new Response(r.body,{status:r.status,statusText:r.statusText,headers:r.headers})
      Object.defineProperty(response,'url',{value:r.url||url})
      return response
    })
  }
  if(window.Worklet){
    const add=Worklet.prototype.addModule
    Worklet.prototype.addModule=async function(src,options){
      const url=absolute(src)
      if(!url.startsWith('blob:')&&!url.startsWith(root))return add.call(this,url,options)
      const response=await window.fetch(url)
      if(!response.ok)throw Error('Audio unavailable')
      const data=await response.text()
      return add.call(this,'data:text/javascript;charset=utf-8,'+encodeURIComponent(data),options)
    }
  }
  const {open,send,setRequestHeader}=XMLHttpRequest.prototype
  const jobs=new WeakMap()
  XMLHttpRequest.prototype.open=function(method,path,async=true,...args){
    const url=absolute(String(path).replace(/^.*\/Build\/(blob:null\/)/,"$1"))
    jobs.delete(this)
    if(!async&&parent.ubichiAssets.local?.has(url))return open.call(this,method,parent.ubichiAssets.local.get(url),false,...args)
    if(!async&&method==='GET'&&lookup(url))jobs.set(this,{url,headers:{},sync:true})
    if(async&&/^(GET|HEAD)$/i.test(method)&&(lookup(url)||url.startsWith(base)&&/\.(ogg|mp3|wav|txt)$/i.test(url)))jobs.set(this,{url,headers:{}})
    return open.call(this,method,url,async,...args)
  }
  XMLHttpRequest.prototype.setRequestHeader=function(k,v){
    const job=jobs.get(this)
    if(job)job.headers[k]=v
    return setRequestHeader.call(this,k,v)
  }
  XMLHttpRequest.prototype.send=function(...args){
    const job=jobs.get(this)
    if(!job)return send.apply(this,args)
    if(job.sync){
      jobs.delete(this)
      const data=readSync(job.url)
      if(!data)return send.apply(this,args)
      const url=URL.createObjectURL(new Blob([data]))
      try{open.call(this,'GET',url,false);return send.call(this)}finally{URL.revokeObjectURL(url)}
    }
    const type=this.responseType,timeout=this.timeout
    read(job.url,{headers:job.headers}).then(r=>r.blob()).then(file=>{
      if(jobs.get(this)!==job||this.readyState!==1)return
      const url=URL.createObjectURL(file)
      open.call(this,'GET',url,true)
      this.responseType=type
      this.timeout=timeout
      this.addEventListener('loadend',()=>URL.revokeObjectURL(url),{once:true})
      send.call(this)
    }).catch(()=>this.dispatchEvent(new ProgressEvent('error')))
  }
  const append=Node.prototype.appendChild
  Node.prototype.appendChild=function(node){
    if(node.tagName==='STYLE'&&node.textContent.includes('@font-face')){
      const links=[...node.textContent.matchAll(/url\\?\(['"]?([^'")]+)/g)].filter(m=>lookup(absolute(m[1])))
      if(links.length)Promise.all(links.map(async ([,path])=>{
        const data=await (await read(absolute(path))).blob()
        node.textContent=node.textContent.replaceAll(path,URL.createObjectURL(data))
      }))
    }
    return append.call(this,node)
  }
  const insert=CSSStyleSheet.prototype.insertRule
  CSSStyleSheet.prototype.insertRule=function(rule,index=0){
    const at=insert.call(this,rule,index)
    const link=String(rule).match(/url\(\s*['"]?([^'")]+)/)
    if(link&&lookup(absolute(link[1]))){
      const added=this.cssRules[at]
      read(absolute(link[1])).then(r=>r.blob()).then(data=>{
        const i=[...this.cssRules].indexOf(added)
        if(i<0)return
        this.deleteRule(i)
        insert.call(this,String(rule).replace(link[1],URL.createObjectURL(data)),i)
      })
    }
    return at
  }
  const Font=window.FontFace
  window.FontFace=class extends Font{
    constructor(name,src,opts){
      const link=typeof src==='string'&&src.match(/url\\?\(['"]?([^'")]+)/)
      if(!link||!lookup(absolute(link[1]))) {super(name,src,opts);return}
      super(name,src,opts)
      this.load=async()=>new Font(name,await (await read(absolute(link[1]))).arrayBuffer(),opts).load()
    }
  }
  for(const cls of [HTMLScriptElement,HTMLImageElement,HTMLMediaElement,HTMLSourceElement]){
    const proto=cls.prototype,prop=Object.getOwnPropertyDescriptor(proto,'src')
    const targets=new WeakMap()
    proto.setAttribute=function(name,value){if(String(name).toLowerCase()==='src'&&lookup(absolute(value)))this.src=value;else Element.prototype.setAttribute.call(this,name,value)}
    Object.defineProperty(proto,'src',{...prop,set(path){
      const url=absolute(path)
      targets.set(this,url)
      if(!lookup(url))return prop.set.call(this,path)
      read(url).then(async r=>{
        if(cls!==HTMLScriptElement)return r.blob()
        const code=(await r.text()).replaceAll('navigator.serviceWorker.getRegistration(', 'Promise.resolve(null,').replaceAll('document.URL','document.baseURI').replaceAll('document.location.href','document.baseURI').replaceAll('window.location.href','document.baseURI')
        if(url.endsWith('/ksp/Build/Build.framework.js')){
          const language=`Localization
{
  en-us
  {
    #autoLOC_1900240 = Start New
    #autoLOC_1900241 = Resume Saved
    #autoLOC_1900242 = Add-ons
    #autoLOC_1900244 = Community
    #autoLOC_1900247 = Start Game
    #autoLOC_1900249 = Credits
    #autoLOC_1900251 = Settings
    #autoLOC_1900252 = Quit
    #autoLOC_1900254 = Scenarios
    #autoLOC_1900255 = Back
    #autoLOC_1900256 = Training
    #autoLOC_190662 = Start New Game
    #autoLOC_190689 = Save name
    #autoLOC_190702 = Game mode
    #autoLOC_190706 = Sandbox
    #autoLOC_190714 = Science
    #autoLOC_190722 = Career
    #autoLOC_190734 = Flag
    #autoLOC_190742 = Sandbox
    #autoLOC_190743 = Build and fly freely without a budget or research requirements.
    #autoLOC_190750 = Science
    #autoLOC_190751 = Run experiments to unlock new parts.
    #autoLOC_190758 = Career
    #autoLOC_190759 = Manage funds, research and reputation.
    #autoLOC_190762 = Difficulty Options
    #autoLOC_190768 = Cancel
    #autoLOC_190772 = Start
    #autoLOC_360842 = Show on startup
    #autoLOC_418748 = Close
    #autoLOC_464934 = Description
    #autoLOC_464935 = Select a tutorial to see its description.
    #autoLOC_465209 = Cancel
    #autoLOC_505040 = Start
    #autoLOC_900531 = Search saves
    #autoLOC_900535 = Cancel
    #autoLOC_900536 = Delete
    #autoLOC_900539 = Load
    #autoLOC_900667 = Resume Saved
    #autoLOC_900672 = Delete
    #autoLOC_6002489 = Mission Builder
    #autoLOC_6005010 = More information
    #autoLOC_6005140 = Kerbal Space Program 1.12.5 • On Final Approach
    #autoLOC_7001035 = Training
    #autoLOC_7001234 = Default
    #autoLOC_8001030 = Play a Mission
    #autoLOC_8003187 = Community news
    #autoLOC_8003189 = Explore more from Kerbal Space Program.
    #autoLOC_8003190 = Learn more
    #autoLOC_8003300 = Missions
    #autoLOC_8003364 = Release information
    #autoLOC_8003365 = Learn more
  }
}`
          const seed='FS.mkdirTree("/ksp/GameData/Squad/Localization");FS.writeFile("/ksp/GameData/Squad/Localization/en-us.cfg",'+JSON.stringify(language)+');'
          return new Blob([code.replace('preMain();readyPromiseResolve(Module);','preMain();'+seed+'readyPromiseResolve(Module);')],{type:'text/javascript'})
        }
        return new Blob([code],{type:'text/javascript'})
      }).then(data=>{
        if(targets.get(this)===url)prop.set.call(this,URL.createObjectURL(data))
      }).catch(()=>this.dispatchEvent(new Event('error')))
    }})
  }
  const href=Object.getOwnPropertyDescriptor(HTMLLinkElement.prototype,'href')
  Object.defineProperty(HTMLLinkElement.prototype,'href',{...href,set(path){
    const url=absolute(path)
    if(!lookup(url))return href.set.call(this,path)
    read(url).then(r=>r.text()).then(async css=>{
      for(const [match,ref] of [...new Set(css.match(/url\(\s*['"]?(?!data:)[^'")]+/g))].map(m=>[m,m.replace(/^url\(\s*['"]?/,'')])){
        const file=new URL(ref,url).href
        css=css.replaceAll(match,'url("'+(lookup(file)?URL.createObjectURL(await (await read(file)).blob()):file))
      }
      href.set.call(this,URL.createObjectURL(new Blob([css],{type:'text/css'})))
    }).catch(()=>this.dispatchEvent(new Event('error')))
  }})
}
const gameURLs=[]
window.releaseGameFiles=()=>{
  for(const url of gameURLs)URL.revokeObjectURL(url)
  gameURLs.length=0
  window.ubichiAssets=null
}
window.gamePage=async lesson=>{
  window.releaseGameFiles()
  if(lesson.packed&&!lesson.singleFile&&isSecureContext&&location.protocol!=='file:'&&navigator.serviceWorker&&new URL(root).origin===location.origin){
    const {prepareLessons,preparePackedScope}=await import(address('js/boot.js'))
    if(await prepareLessons())return ''
    await preparePackedScope(lesson.url)
    return null
  }
  if(lesson.singleFile){
    const source=await text(address('single-file.js',lesson.url))
    const uri=blob(source,'text/javascript')
    gameURLs.push(uri)
    const {build}=await import(uri)
    return build({entry:lesson.url,root,raw,text:async path=>path.endsWith('js/status.js')?guard(await text(path)):text(path),makeURL(data,type='text/javascript'){
      const url=blob(data,type)
      gameURLs.push(url)
      return url
    }})
  }
  if(['pikmin','pikmin-2'].includes(lesson.id)){
    if(crossOriginIsolated&&new URL(root).origin===location.origin && navigator.serviceWorker){
      const {prepareLessons}=await import(root+'js/boot.js')
      if(await prepareLessons())return ''
      return null
    }
    if(!WebAssembly.Suspending||!WebAssembly.promising)throw Error('This game needs WebAssembly JSPI.')
  }
  if(!window.ubichiInflateSync)await window.ubichiModule(root+'js/vendor/inflate.js')
  const base=address('.',lesson.url)
  if(lesson.app&&!lesson.packed)return (await text(lesson.url)).replace('<meta ','<base href="'+base+'"><meta ').replaceAll('location.assign(location.pathname)','location.reload()')
  const retro=lesson.id.startsWith('retro-bowl')
  const simple=retro||['gilla','fnf-vslice','osu','simulacra','silksong','pikuniku','1v1-lol'].includes(lesson.id)
  let pack=null
  if(!simple){
    const path=base.slice(root.length)+'pack.json'
    for(const origin of new Set([root,raw])){
      try{
        const response=await nativeFetch(origin+path)
        if(!response.ok)continue
        const data=await response.json()
        if(!data.files||!data.partSize||!data.bytes)continue
        if((lesson.id==='ddlc'||lesson.id==='ddlc-plus')&&!data.files['game/images/bg/warning.png'])continue
        pack=data
        break
      }catch{}
    }
    if(!pack)throw Error('Game files unavailable. Please try again later.')
  }
  const scripts=new Map()
  async function bundle(url){
    if(scripts.has(url))return scripts.get(url)
    const build=(async()=>{
      let code=await text(url)
      const imports=[...code.matchAll(/\bfrom\s*['"](\.\/[\w.-]+\.js)['"]/g)]
      const deps=await Promise.all(imports.map(match=>bundle(address(match[1],url))))
      imports.forEach((match,i)=>{code=code.replaceAll(match[1],deps[i])})
      if(url.endsWith('/main.js')){
        const worker=await Promise.all(['runtime','pvrtc','graphics','engine'].map(async name=>{
          const src=await text(base+name+'.js')
          const names=Array.from(src.matchAll(/^export (?:async )?(?:const|function) (\w+)/gm),m=>m[1])
          return 'const {'+names+'}=(()=>{\n'+src.replace(/^import .*$/gm,'').replace(/^export /gm,'')+'\nreturn {'+names+'}})();'
        }))
        code=code.replace("new Worker(new URL('./engine.js',import.meta.url),{type:'module'})",()=>"new Worker(URL.createObjectURL(new Blob(["+JSON.stringify(worker.join('\n'))+"],{type:'text/javascript'})))")
      }
      const uri=blob(code,'text/javascript')
      gameURLs.push(uri)
      return uri
    })()
    scripts.set(url,build)
    return build
  }
  const assets=reader(base,pack)
  if(lesson.id==='oneshot-wme'){
    assets.local=new Map()
    const files=Object.keys(pack.files).filter(path=>path.startsWith('gamedata/'))
    for(let i=0;i<files.length;i+=24)await Promise.all(files.slice(i,i+24).map(async path=>{
      const url=new URL(path,base).href
      const uri=URL.createObjectURL(await (await assets.read(url)).blob())
      assets.local.set(url,uri)
      gameURLs.push(uri)
    }))
  }
  Object.assign(assets,{base,root})
  // Dynamically inserted scripts need blob URLs when running from a file.
  if(pack?.runtimeScripts){
    assets.portScriptURLs=Object.create(null)
    for(const path of pack.runtimeScripts){
      const url=address(path,base)
      if(!url.startsWith(base))throw Error('Invalid game script path')
      const source=await text(url)
      const uri=blob(source.replaceAll('document.URL','document.baseURI'),'text/javascript')
      gameURLs.push(uri)
      assets.portScriptURLs[path]=uri
    }
  }
  let html=await text(lesson.url)
  if(pack?.blocks&&pack.files['index.wasm.br']&&html.includes('ARECOMP_RELEASE_FILES')){
    if(!WebAssembly.Suspending||!WebAssembly.promising)throw Error('This game needs WebAssembly JSPI.')
    const makeURL=(data,type='text/javascript')=>{
      const url=blob(data,type)
      gameURLs.push(url)
      return url
    }
    const {build}=await import(makeURL(await text('js/cooperative-runtime.js')))
    window.ubichiAssets=assets
    return build({html,assets,pack,makeURL,helper:await text('js/android-threads.js')})
  }
  if(['pikmin','pikmin-2'].includes(lesson.id)){
    const filename=lesson.id==='pikmin'?'pikmin_boot.js':'pikmin2.js'
    if(pack.startupParts){
      for(let i=0;i<pack.startupParts.length;i+=2){
        await Promise.all(pack.startupParts.slice(i,i+2).map(assets.chunk))
      }
    }
    html=html.replace('<head>','<head><script src="../../js/gd-runtime.js"></script><script src="../../js/disc-runtime.js"></script>')
      .replace("if (!self.crossOriginIsolated) missing.push","if (!window.threadless) missing.push")
      .replace("script.src = 'pikmin_boot.js';",'script.textContent = window.portWorker;')
    const source=(await text(base+filename))
      .replace('!!globalThis.window','!globalThis.WorkerGlobalScope')
      .replace('globalThis.document?.currentScript?.src',JSON.stringify(base+filename))
      .replaceAll('navigator.storage.getDirectory()', 'globalThis.discRoot()')
      .replace('new WebAssembly.Instance(wasmModule,getWasmImports())','await WebAssembly.instantiate(wasmModule,getWasmImports())')
      .replace('WebAssembly.promising(getWasmTableEntry(ptr))(arg)','self.runPort(getWasmTableEntry(ptr))(arg)')
      .replace('var invokeEntryPoint=(ptr,arg)','var invokeEntryPoint=async(ptr,arg)')
      .replace('var result=getWasmTableEntry(ptr)(arg)','var result=await self.runPort(getWasmTableEntry(ptr))(arg)')
      .replace('try{_sadx_web_gpu_slice()}','try{self.runGpuSlice(_sadx_web_gpu_slice)}')
      .replace(';function handleMessage(e){try{',';async function handleMessage(e){try{')
      .replace('try{invokeEntryPoint(msgData','try{await invokeEntryPoint(msgData')
      .replace('wasmModule=msgData.wasmModule;createWasm();run()', 'wasmModule=msgData.wasmModule;await createWasm();run()')
      .replace('var maybeExit=()=>{','var maybeExit=()=>{if(ENVIRONMENT_IS_PTHREAD&&self.discRunning)return;')
      .replace(/var len=FileSystemFileHandle.prototype.createSyncAccessHandle[^]*?(?=accessID=wasmfsOPFSAccessHandles)/,'accessHandle=await globalThis.openDiscFile(fileHandle);')
    assets.portWorker=source
    const read=assets.read
    assets.read=async(url,...args)=>{
      if(url===base+filename)return new Response(source)
      const r=await read(url,...args)
      if(url===base+'pikmin2-page.js')return new Response((await r.text())
        .replace('if (!crossOriginIsolated)', 'if (!window.threadless)')
        .replace(/async function startAudio\(Module, ctx\) \{[^]*?\n\}/,'const startAudio = window.playDiscAudio;'))
      return r
    }
  }
  const cooperative=!crossOriginIsolated&&['nodebuster','dome-keeper','portal','parappa-2'].includes(lesson.id)
  if(cooperative){
    if(!WebAssembly.Suspending||!WebAssembly.promising)throw Error('This game needs a browser with WebAssembly JSPI.')
    html=html.replace('../../js/threadless.js','../../js/gd-runtime.js')
    if(lesson.id==='portal')html=html.replace(/if \(!window.crossOriginIsolated\) \{[^}]*\}/,'')
    const filename={'portal':'index.js','parappa-2':'parappa2.js','nodebuster':'Nodebuster.js','dome-keeper':'index.js'}[lesson.id]
    let source=await (await assets.read(base+filename)).text()
    if(lesson.id==='nodebuster'||lesson.id==='dome-keeper'){
      source=source.replace('var unexportedSymbols =', 'Module["FS"]=FS;var unexportedSymbols =')
        .replaceAll('navigator.hardwareConcurrency','2')
        .replace('navigator["hardwareConcurrency"]','2')
        .replace(/const path = GodotConfig.locate_file\("godot.audio.worklet.js"\);[^]*?GodotAudio.driver = GodotAudioWorklet;/, 'GodotAudioWorklet.channels=channels;GodotAudio.driver=GodotAudioWorklet;')
        .replace(/GodotAudioWorklet\.promise\.then\(function\(\) \{[^]*?(?=\n \},\n start_no_threads:)/, `
    const channels=GodotAudioWorklet.channels;
    const node=GodotAudio.ctx.createScriptProcessor(512,0,channels);
    let pos=0;
    node.onaudioprocess=({outputBuffer:buffer})=>{
      const frames=Math.min(buffer.length,Math.floor(Atomics.load(state,3)/channels));
      for(let c=0;c<channels;c++){
        const samples=buffer.getChannelData(c);
        for(let j=0;j<frames;j++)samples[j]=out_buf[(pos+j*channels+c)%out_buf.length];
      }
      pos=(pos+frames*channels)%out_buf.length;
      Atomics.sub(state,3,frames*channels);
      Atomics.add(state,1,1);
      Atomics.notify(state,1);
    };
    node.connect(GodotAudio.ctx.destination);
    GodotAudioWorklet.worklet=node;
    GodotAudioWorklet.promise=Promise.resolve();`).replace('var ret = entryFunction(argc, argv);','return threadless.start(argc,argv).catch(handleException);').replace("return window['crossOriginIsolated'] === true;",'return !!window.threadless;')
      await assets.prepareSync()
    }else{
      if(lesson.id==='portal')source=source.replace('get(stubs, prop) {','get(stubs, prop) { if(self.dynamicInvoke && /^invoke_[vijfpd]+$/.test(prop))return self.dynamicInvoke(prop,wasmTable);')
        .replace("navigator['hardwareConcurrency']","1")
        .replace("'-game', 'portal',","'-game','portal','-threads','1','+mat_queue_mode','0','+r_threaded_renderables','0','+cl_threaded_bone_setup','0','+snd_mix_async','0',")
        .replace('var iterFunc = getWasmTableEntry(func);','var iterFunc = self.portLoop ? self.portLoop(WebAssembly.Table.prototype.get.call(wasmTable,func)) : getWasmTableEntry(func);')
        .replace('err instanceof TypeError','err.name === "TypeError"')
        .replace('instance = new WebAssembly.Instance(binary, info);','instance = await WebAssembly.instantiate(binary, info);')
        .replace('// include: emscripten/post.js','if(!ENVIRONMENT_IS_PTHREAD){')
        .replace('// end include: emscripten/post.js','}')
        .replaceAll("if (typeof window !== 'undefined') {","if (typeof window !== 'undefined'&&!self.WorkerGlobalScope) {")
        .replace('wasmModuleReceived = (module) => {','wasmModuleReceived = async (module) => {')
        .replace('new WebAssembly.Instance(module, getWasmImports())','await WebAssembly.instantiate(module,getWasmImports())')
      else source=source.replace('WebAssembly.promising(getWasmTableEntry(ptr))','self.runPort(getWasmTableEntry(ptr))')
        .replace('new WebAssembly.Instance(wasmModule,getWasmImports())','await WebAssembly.instantiate(wasmModule,getWasmImports())')
      assets.portWorker=source
    }
    const read=assets.read
    assets.read=(url,...args)=>url===base+filename?Promise.resolve(new Response(source,{headers:{'Content-Type':'text/javascript'}})):read(url,...args)
  }
  if(pack&&html.includes('threadless.js'))await assets.prepareSync()
  if(!crossOriginIsolated&&/!crossOriginIsolated|!window\.crossOriginIsolated/.test(html))throw Error('This game requires an isolated HTTPS page.')
  if(lesson.id==='BATIM')html=html.replace('bendy.loader.js','bend.loader.js')
  if(lesson.id==='meccha-chameleon')html=html.replace(/document\.write\('<scr'.*gfx-boot.*$/m,"").replace(/document\.write\('<scr'.*rexcomp.*$/m,'<'+ '/script><script src="gfx-boot.js"><'+ '/script><script src="rexcomp.js"><'+ '/script><script>')
  if(lesson.id==='geometry-dash')html=html.replace('return window.__gdDataUrl;', "return 'gd_web.data';")
  if(lesson.id==='yandere-simulator')html=html.replace('document.querySelector("#loading-text").textContent', '(document.querySelector("#loading-text")||{}).textContent')
  const doc=new DOMParser().parseFromString(html,'text/html')
  if(lesson.id==='crossy-road')doc.querySelector('script[src="yt.js"]')?.remove()
  if(lesson.id==='moto-x3m'){
    if(!doc.getElementById('content'))doc.body.insertAdjacentHTML('afterbegin','<div id="content"></div>')
    if(!doc.getElementById('orientation'))doc.body.insertAdjacentHTML('afterbegin','<div id="orientation" aria-hidden="true"></div>')
  }
  doc.body.dataset.game ||= lesson.id
  doc.querySelectorAll('base,link[rel=manifest]').forEach(e=>e.remove())
  for(const rule of doc.querySelectorAll('meta[http-equiv=Content-Security-Policy]'))rule.content=rule.content.replaceAll("'self'","'self' "+[...new Set([root,raw])].join(' '))
  const tag=doc.createElement('base')
  tag.href=base
  const init=doc.createElement('script')
  init.textContent='('+attach.toString()+')()'
  if(lesson.id.startsWith('class-of-09-')){
    const parts=assets.lookup(base+'game.zip')?['game.zip']:['game.zip.part0','game.zip.part1']
    const uri=URL.createObjectURL(new Blob(await Promise.all(parts.map(async path=>(await assets.read(base+path)).blob()))))
    gameURLs.push(uri)
    init.textContent+=';window.gameZipURL='+JSON.stringify(uri)
  }
  doc.head.prepend(tag,init)
  for(const s of doc.querySelectorAll('script:not([src])')){
    if(lesson.id==='megabonk'&&s.textContent.includes('new Worker("player.js")')){
      const names=['player.js','gfx_worker.js','engine_gfx.js','shadow_store.js','engine_gfx.wasm','programs.json']
      const entries=await Promise.all(names.map(async name=>{
        const response=await assets.read(base+name)
        if(!response.ok)throw Error('Graphics files unavailable')
        if(name.endsWith('.js'))return [name,await response.text()]
        const uri=await new Promise((resolve,reject)=>{
          const reader=new FileReader()
          reader.onload=()=>resolve(reader.result)
          reader.onerror=reject
          response.arrayBuffer().then(bytes=>reader.readAsDataURL(new Blob([bytes],{type:name.endsWith('.wasm')?'application/wasm':'application/json'})),reject)
        })
        return [name,uri]
      }))
      assets.graphics=Object.fromEntries(entries)
      s.textContent=s.textContent.replace('new Worker("player.js")','window.createGraphicsWorker()').replace('catch(e){void 0}await startAudio','catch(e){status("Graphics unavailable");return}await startAudio')
    }
    if(s!==init&&s.textContent.includes("import('../../js/verified.js')")){
      const helper=blob(await text('js/verified.js'),'text/javascript')
      gameURLs.push(helper)
      s.textContent=s.textContent.replace("import('../../js/verified.js')","import('"+helper+"')")
    }
    if(s!==init)s.textContent=s.textContent.replaceAll('location.href','document.baseURI').replaceAll(', location.origin)',', location.origin==="file://"||location.origin==="null"?"*":location.origin)')
  }
  for(const style of doc.querySelectorAll('style'))for(const [match,,path] of [...style.textContent.matchAll(/url\((['"]?)(?!data:|blob:)([^)'"]+)\1\)/g)]){
    const file=address(path,base)
    if(!assets.lookup(file))continue
    const uri=blob(await (await assets.read(file)).blob(),'')
    gameURLs.push(uri)
    style.textContent=style.textContent.replaceAll(match,'url("'+uri+'")')
  }
  await Promise.all([...doc.querySelectorAll('script[src],link[rel=stylesheet]')].map(async el=>{
    const attr=el.tagName==='SCRIPT'?'src':'href'
    let url=address(el.getAttribute(attr),base)
    if(!url.startsWith(root))return
    url=root+(aliases[url.slice(root.length)]||url.slice(root.length))
    if(lesson.id==='shrek-kart'&&el.type==='module'){
      el.src=await bundle(url)
      return
    }
    const r=await assets.read(url)
    if(!r.ok){el.remove();return}
    let content=await r.text()
    if(url.endsWith('/unity.js')){
      const helper=blob(await text('js/download.js'),'text/javascript')
      gameURLs.push(helper)
      content=content.replace("import('./download.js')","import('"+helper+"')").replaceAll('location.href','document.baseURI')
    }
    if(url.endsWith('/Build/UnityLoader.js')&&lesson.id==='yandere-simulator')content=content.replace('"Build/" + e','(e.startsWith("blob:")?e:"Build/"+e)')
    if(lesson.id==='meccha-chameleon'&&url.endsWith('/gfx-boot.js')){
      const files={}
      for(const path of ['rexcomp_gfx.js','rexcomp_gfx.wasm','programs.json','shadow_store.js']){
        if(!assets.lookup(base+path))continue
        const data=await (await assets.read(base+path)).blob()
        files[path]=await new Promise((resolve,reject)=>{
          const file=new FileReader()
          file.onload=()=>resolve(file.result)
          file.onerror=reject
          file.readAsDataURL(data)
        })
      }
      content=content.replace('path => new URL(path, workerUrl()).href','path => ('+JSON.stringify(files)+')[path]||new URL(path,workerUrl()).href').replace("new URL(p, '" + '" + workerUrl().href + "' + "').href","'"+files['rexcomp_gfx.wasm']+"'")
    }
    if(lesson.id==='crossy-road'){
      for(const path of ['plain-audio/splashintro.mp4','sprites/tiled-bg.png']){
        if(!content.includes(path))continue
        const bytes=await (await assets.read(base+path)).arrayBuffer()
        const uri=blob(bytes,path.endsWith('.png')?'image/png':'audio/mp4')
        gameURLs.push(uri)
        content=content.replaceAll(path,uri)
      }
    }
    if(lesson.id==='terraria')content=content.replace('navigator.keyboard.lock()', 'navigator.keyboard.lock().catch(()=>{})')
    if(['celeste','oneshot-wme'].includes(lesson.id)&&/\/(game|start)\.js$/.test(url)){
      const path=base+'_framework/dotnet.js'
      const source=(await (await assets.read(path)).text()).replaceAll('import.meta.url',JSON.stringify(path)).replaceAll('import(', 'window.ubichiImport(')
      const uri=blob(source,'text/javascript')
      gameURLs.push(uri)
      content=content.replace("import('./_framework/dotnet.js')","import('"+uri+"')").replace('await import(url)',"await import('"+uri+"')")
    }
    if(attr==='src'){
      if(lesson.id!=='omori')content=content.replaceAll('document.currentScript.src',JSON.stringify(url)).replaceAll('document.URL','document.baseURI').replaceAll('window.location.href','document.baseURI').replaceAll('document.location.href','document.baseURI')
      if(['chuchel','henry-stickmin-collection','1-on-1-soccer'].includes(lesson.id)){
        content=content.replace(/url:\s*('ChuchelGPlay.swf'|"game.swf"|window.henryIsMenuShell\(\)\?'HenryMenu.swf':'Henry.swf')/g,'data:await (await fetch($1)).arrayBuffer(),base:document.baseURI')
      }
      if(lesson.id==='chuchel'&&url.endsWith('/app.js')){
        content=content.replace(/  if\(!navigator.serviceWorker\)[\s\S]*?(?=  await runtimeLoaded;)/,'')
        const runtime=base+'runtime/ruffle.timing-19b97344b0bb.js'
        const uri=blob((await text(runtime)).replaceAll('document.currentScript.src',JSON.stringify(runtime)),'text/javascript')
        gameURLs.push(uri)
        content=content.replace("'runtime/ruffle.timing-19b97344b0bb.js'",JSON.stringify(uri))
      }
      if(lesson.id==='henry-stickmin-collection'&&url.endsWith('/app.js')){
        content=content.replace(/  if\(!\('serviceWorker'in navigator\)\).*?;/,'').replace(/  await navigator.serviceWorker.register[\s\S]*?(?=  const manifest=)/,'')
      }
    }
    if(url.endsWith('/status.js'))content=guard(content)
    if(content.includes("import('../../js/verified.js')")){
      const helper=blob(await text('js/verified.js'),'text/javascript')
      gameURLs.push(helper)
      content=content.replace("import('../../js/verified.js')","import('"+helper+"')")
    }
    if(lesson.id==='wheres-my-water'&&url.endsWith('/payload-loader.js')){
      const entry=await assets.read(base+'index.js')
      if(!entry.ok)throw Error('Launcher unavailable')
      const uri=blob(await entry.arrayBuffer(),'text/javascript')
      gameURLs.push(uri)
      content=content.replace("script.src='index.js'","script.src='"+uri+"'")
    }
    if(lesson.id==='megabonk'&&url.endsWith('/engine.js'))content=content.replaceAll('location.href','document.baseURI')
    if(url.endsWith('/promos.js')){
      const saves=blob(await text('js/math/saves.js'),'text/javascript')
      gameURLs.push(saves)
      content=content.replace("'./saves.js'",JSON.stringify(saves))
      content=content.replace("new URL('../../assets/symbols.svg', import.meta.url).href","''")
      const icons=document.getElementById('ubichi-symbols')
      if(icons&&!doc.getElementById('ubichi-symbols'))doc.body.prepend(doc.importNode(icons,true))
    }
    if(url.endsWith('/audio.js'))content=content.replace('event.origin === location.origin',"(event.origin===location.origin || (event.origin==='null' && location.origin==='file://'))")
    if(lesson.id==='osu'&&url.endsWith('/main.js')){
      content=content.replace("import { dotnet } from './_framework/dotnet.js';","const { dotnet } = await window.ubichiImport("+JSON.stringify(base+'_framework/dotnet.js')+");").replace("import { installOsuWeb, runFrameLoop } from './osu-web.js';","const { installOsuWeb, runFrameLoop } = await window.ubichiImport("+JSON.stringify(base+'osu-web.js')+");")
    }
    if(lesson.id==='simulacra' && url.endsWith('/boot.mjs')){
      // Use the launcher's fallback host and a JavaScript MIME type for the helper too.
      const helper=blob(await text(base+'stream-payload.mjs'),'text/javascript')
      gameURLs.push(helper)
      content=content.replace("'./stream-payload.mjs'",JSON.stringify(helper))
    }
    if(el.type==='module'){
      content=content.replaceAll('import.meta.url',JSON.stringify(url)).replace(/((?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"])(\.\.?\/[^'"]+\.m?js)(['"])/g,(_,start,path,end)=>start+address(path,url)+end)
    }
    if(url.endsWith('/status.js'))content=content.replaceAll('document.currentScript.src',JSON.stringify(url)).replaceAll(', location.origin)',', location.origin==="file://"||location.origin==="null"?"*":location.origin)')
    if(attr==='href')for(const [match,,path] of new Map([...content.matchAll(/url\((['"]?)(?!data:)([^)'"]+)\1\)/g)].map(m=>[m[0],m])).values()){
      let file=address(path,url)
      if(assets.lookup(file)){
        file=blob(await (await assets.read(file)).blob(),'')
        gameURLs.push(file)
      }
      content=content.replaceAll(match,'url("'+file+'")')
    }
    const uri=blob(content,attr==='src'?'text/javascript':'text/css')
    gameURLs.push(uri)
    el.setAttribute(attr,uri)
  }))
  window.ubichiAssets=assets
  return '<!doctype html>'+doc.documentElement.outerHTML
}
await boot()
