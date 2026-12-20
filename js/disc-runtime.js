(() => {
  const {base,readSync,lookup}=parent.ubichiAssets
  const second=base.endsWith('/pikmin-2/')
  const name=second?'pikmin2.rvz':'Pikmin (USA) (Rev 1).rvz'
  const url=new URL(second?'disc.rvz':name,base).href
  const size=lookup(url)[2]
  const disc={
    name,size,
    read(target,{at}) {
      if(at>=size)return 0
      const bytes=readSync(url,Number(at),target.length)
      target.set(bytes)
      return bytes.length
    },
    slice(start,end) {
      return {arrayBuffer:async()=>readSync(url,start,end-start).buffer}
    }
  }
  const db=new Promise((resolve,reject)=>{
    const req=indexedDB.open('ubichi-disc-'+(second?2:1),1)
    req.onupgradeneeded=()=>req.result.createObjectStore('files')
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
  })
  const root=directory('')
  function directory(path){
    const children=new Map()
    const find=async(name,kind,{create=false}={})=>{
      if(!children.has(name)&&create)children.set(name,kind==='file'?file(name,new Blob()):directory(path+name+'/'))
      const child=children.get(name)
      if(!child)throw new DOMException(name,'NotFoundError')
      if(child.kind!==kind)throw new DOMException(name,'TypeMismatchError')
      return child
    }
    function file(name,value){
      return {
        kind:'file',name,getFile:async()=>value,
        async createWritable(){
          if(value===disc)throw Error('Disc is read-only')
          const handle=this
          const chunks=[]
          const stream=new WritableStream({
            write:chunk=>chunks.push(chunk),
            async close(){
              value=new Blob(chunks)
              await store(path+handle.name,value)
            }
          })
          stream.write=async chunk=>{chunks.push(chunk)}
          return stream
        },
        async move(dir,next){
          await dir.put(next,value)
          await store(path+name,null)
          children.delete(name)
        }
      }
    }
    return {
      kind:'directory',
      getFileHandle:(n,o)=>find(n,'file',o),
      getDirectoryHandle:(n,o)=>find(n,'directory',o),
      async *entries(){yield* children.entries()},
      async *keys(){yield* children.keys()},
      async put(n,v,save=true){
        children.set(n,file(n,v))
        if(save)await store(path+n,v)
      },
      async removeEntry(n){
        const child=children.get(n)
        if(child?.kind==='directory')for await(const k of child.keys())await child.removeEntry(k)
        else await store(path+n,null)
        children.delete(n)
      }
    }
  }
  async function store(path,value){
    const tx=(await db).transaction('files','readwrite')
    const files=tx.objectStore('files')
    if(value)files.put(value,path)
    else files.delete(path)
    return new Promise((resolve,reject)=>{
      tx.oncomplete=resolve
      tx.onabort=()=>reject(tx.error)
    })
  }
  const ready=(async()=>{
    const files=(await db).transaction('files').objectStore('files')
    const list=await new Promise((resolve,reject)=>{
      const all=[],req=files.openCursor()
      req.onerror=()=>reject(req.error)
      req.onsuccess=()=>{
        const c=req.result
        if(!c)return resolve(all)
        all.push([c.key,c.value])
        c.continue()
      }
    })
    for(const [key,value] of list){
      const parts=key.split('/'),n=parts.pop()
      let dir=root
      for(const p of parts)dir=await dir.getDirectoryHandle(p,{create:true})
      await dir.put(n,value,false)
    }
    let dir=root
    if(!second)for(const p of ['ubichi-pikmin','disc'])dir=await dir.getDirectoryHandle(p,{create:true})
    await dir.put(name,disc,false)
    return root
  })()
  window.discRoot=()=>ready
  Object.defineProperty(navigator.storage,'getDirectory',{value:window.discRoot})
})()

window.openDiscFile = async handle => {
  const file = await handle.getFile()
  if(file.read)return {read:file.read,getSize:()=>file.size,flush(){},close(){}}
  let data = new Uint8Array(await file.arrayBuffer())
  let size = data.length, dirty = false
  function resize(length) {
    if(length > data.length){
      const next = new Uint8Array(Math.max(length, data.length*2, 4096))
      next.set(data.subarray(0,size))
      data = next
    } else if(length > size) data.fill(0,size,length)
    size = length
    dirty = true
  }
  const flush = async () => {
    if(!dirty)return
    const writer = await handle.createWritable()
    await writer.write(data.slice(0,size))
    await writer.close()
    dirty = false
  }
  return {
    getSize:()=>size,
    read(target,{at}){
      const bytes = data.subarray(at,Math.min(size,at+target.length))
      target.set(bytes)
      return bytes.length
    },
    write(source,{at}){
      resize(Math.max(size,at+source.length))
      data.set(source,at)
      return source.length
    },
    truncate:resize,
    flush,
    close:flush
  }
}

window.playDiscAudio = async (module, ctx) => {
  const offset = module._sadx_web_audio_ring() >>> 0
  const header = new Uint32Array(module.HEAPU8.buffer, offset, 3)
  const samples = new Int16Array(header.buffer, offset + 12, header[0]*2)
  const node = ctx.createScriptProcessor(2048, 0, 2)
  node.onaudioprocess = ({outputBuffer}) => {
    let read = Atomics.load(header, 1)
    const end = Atomics.load(header, 2)
    if (((end-read)>>>0)>14400) read = (end-4800)>>>0
    const n = Math.min(outputBuffer.length, (end-read)>>>0)
    for (let ch=0; ch<2; ch++) {
      const out = outputBuffer.getChannelData(ch)
      out.fill(0)
      for (let i=0; i<n; i++) out[i] = samples[2*((read+i)%header[0])+ch]/32768
    }
    Atomics.store(header,1,read+n)
  }
  node.connect(ctx.destination)
}
