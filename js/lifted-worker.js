let pack,bases,screen,sound,paint,sent=0,clock=0,last=0,shown=false,creditText='';
const BLOCK=1<<21,blocks=new Map;
const input=new ArrayBuffer(4416),keys=new Uint8Array(input,0,256),ring=new Int32Array(input);
const mix=new ArrayBuffer(16+16384*8),head=new Int32Array(mix,0,4),samples=new Float32Array(mix,16);
head[2]=48000;head[3]=16384;
const tell=(type,data)=>self.postMessage({type,...data});
const stop=error=>tell('error',{text:error?.message||String(error)});
self.addEventListener('unhandledrejection',e=>stop(e.reason));
function part(n,from,to){
 let last;
 for(const base of bases)for(let tries=0;tries<2;tries++)try{
  const x=new XMLHttpRequest;x.open('GET',base+'parts/'+String(n).padStart(4,'0')+'.bin',false);x.responseType='arraybuffer';x.setRequestHeader('Range','bytes='+from+'-'+(to-1));x.send();
  const data=x.response&&new Uint8Array(x.response);
  if(x.status===206&&data.length===to-from)return data;
  if(x.status===200&&data.length>=to)return data.slice(from,to);
  last=Error('HTTP '+x.status);
 }catch(error){last=error}
 throw Error('A game file could not load. '+(last?.message||''));
}
function block(n){
 let data=blocks.get(n);
 if(data){blocks.delete(n);blocks.set(n,data);return data}
 const start=n*BLOCK,end=Math.min(pack.bytes,start+BLOCK);
 data=new Uint8Array(end-start);
 for(let at=start;at<end;){const p=Math.floor(at/pack.partSize),stop=Math.min(end,(p+1)*pack.partSize);data.set(part(p,at-p*pack.partSize,stop-p*pack.partSize),at-start);at=stop}
 blocks.set(n,data);
 while(blocks.size>20)blocks.delete(blocks.keys().next().value);
 return data;
}
function readInto(start,target,offset,length){
 for(let done=0;done<length;){const at=start+done,n=Math.floor(at/BLOCK),from=at-n*BLOCK,data=block(n),take=Math.min(length-done,data.length-from);target.set(data.subarray(from,from+take),offset+done);done+=take}
 return length;
}
function file(name){const [start,length]=pack.files[name],out=new Uint8Array(length);readInto(start,out,0,length);return out}
async function whole(n,signal){for(const base of bases)for(let tries=0;tries<2;tries++){const r=await fetch(base+'parts/'+String(n).padStart(4,'0')+'.bin',{signal}).catch(()=>null);if(r?.ok)return r}throw Error('A game file could not load.')}
function stream(name,progress){
 let [at,length]=pack.files[name],left=length,got=0;
 return new Response(new ReadableStream({async pull(control){try{
  if(!left)return control.close();
  const n=Math.floor(at/pack.partSize),from=at-n*pack.partSize,take=Math.min(left,pack.partSize-from,BLOCK);
  let data;
  for(const base of bases){const r=await fetch(base+'parts/'+String(n).padStart(4,'0')+'.bin',{headers:{Range:'bytes='+from+'-'+(from+take-1)}}).catch(()=>null);if(!r?.ok)continue;const b=new Uint8Array(await r.arrayBuffer());if(r.status===206&&b.length===take)data=b;else if(b.length>=from+take)data=b.slice(from,from+take);if(data)break}
  if(!data)throw Error('A game file could not load.');
  at+=take;left-=take;got+=take;progress?.(got/length);control.enqueue(data);
 }catch(error){control.error(error)}}},{highWaterMark:0}),{headers:{'Content-Type':'application/wasm'}});
}
async function warm(){for(let n=0;n*pack.partSize<pack.bytes;n++){const r=await whole(n);const reader=r.body.getReader();while(!(await reader.read()).done);}}
function pushSound(){
 const now=performance.now();if(!clock)clock=now;
 head[1]=Math.floor((now-clock)*48)|0;
 const w=head[0];
 if((w-sent|0)<0||(w-sent|0)>16384)sent=w;
 const count=w-sent|0;if(!count)return;
 const out=new Float32Array(count*2);
 for(let i=0;i<count;i++){const k=((sent+i)&16383)*2;out[i*2]=samples[k];out[i*2+1]=samples[k+1]}
 sent=w;sound.postMessage(out,[out.buffer]);
}
const frame=()=>new Promise(done=>self.requestAnimationFrame?requestAnimationFrame(done):setTimeout(done,16));
self.ubichiPresent=async(rgba,width,height)=>{
 if(rgba){
  if(screen.width!==width)screen.width=width;if(screen.height!==height)screen.height=height;
  paint||=screen.getContext('2d',{alpha:false});
  paint.putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer),width,height),0,0);
 }
 if(!shown){shown=true;tell('ready')}
 pushSound();
 const rect=[...ring.subarray(67,73)],text=rect.join();
 if(text!==creditText){creditText=text;tell('credit',{rect})}
 do await frame();while(performance.now()-last<14.5);
 last=performance.now();
 pushSound();
};
function bridge(names){
 const kinds={i:127,j:126,f:125,d:124},zero={i:[65,0],j:[66,0],f:[67,0,0,0,0],d:[68,0,0,0,0,0,0,0,0]};
 const leb=n=>{const out=[];do{let b=n&127;n>>>=7;if(n)b|=128;out.push(b)}while(n);return out};
 const text=s=>[s.length,...[...s].map(c=>c.charCodeAt(0))],list=a=>[...leb(a.length),...a.flat()],section=(id,a)=>{const b=list(a);return[id,...leb(b.length),...b]};
 const sigs=names.map(name=>name.slice(7)),type=(args,ret)=>[96,...list(args.map(k=>[kinds[k]])),...(ret==='v'?[0]:[1,kinds[ret]])];
 const outer=sigs.map(s=>type(['i',...s.slice(1)],s[0])),inner=sigs.map(s=>type([...s.slice(1)],s[0])),basic=[type([],'v'),type([],'i'),type(['i'],'v'),type(['i','i'],'v')];
 const count=sigs.length,types=section(1,[...outer,...inner,...basic]),magic=[0,97,115,109,1,0,0,0];
 const code=body=>[...leb(body.length),...body];
 const make=(bytes,imports)=>new WebAssembly.Instance(new WebAssembly.Module(new Uint8Array(bytes)),imports).exports;
 const tag=new WebAssembly.Tag({parameters:[]});
 const front=make([...magic,...types,...section(2,[[...text('m'),...text('t'),4,0,...leb(2*count)]]),...section(3,[...sigs.map((_,i)=>leb(i)),leb(2*count)]),
  ...section(4,[[112,0,...leb(count)]]),
  ...section(7,[...names.map((n,i)=>[...text(n),0,...leb(i)]),[...text('longjmp'),0,...leb(count)],[...text('table'),1,0]]),
  ...section(10,[...sigs.map((s,i)=>code([0,...[...s].flatMap((_,k)=>[32,k]),65,...leb(i),17,...leb(i),0,11])),code([0,8,0,11])])],{m:{t:tag}});
 return{front,connect(exports){
  make([...magic,...types,...section(2,[
    [...text('m'),...text('g'),0,...leb(2*count+1)],[...text('m'),...text('r'),0,...leb(2*count+2)],[...text('m'),...text('s'),0,...leb(2*count+3)],
    [...text('m'),...text('f'),1,112,0,0],[...text('m'),...text('b'),1,112,0,0],[...text('m'),...text('t'),4,0,...leb(2*count)]]),
   ...section(3,sigs.map((_,i)=>leb(i))),
   ...section(9,[[2,1,65,0,11,0,...list(sigs.map((_,i)=>leb(i+3)))]]),
   ...section(10,sigs.map((s,i)=>{const sp=s.length;return code([1,1,127,16,0,33,sp,6,s[0]==='v'?64:kinds[s[0]],...[...s].slice(1).flatMap((_,k)=>[32,k+1]),32,0,17,...leb(count+i),0,7,0,32,sp,16,1,65,1,65,0,16,2,...(s[0]==='v'?[]:zero[s[0]]),11,11])}))],
   {m:{g:exports.emscripten_stack_get_current,r:exports._emscripten_stack_restore,s:exports.setThrew,f:exports.__indirect_function_table,b:front.table,t:tag}});
 }};
}
const release={};
function event(e){const w=ring[64];if(w-ring[65]>=256)return;ring.set(e,80+((w&255)<<2));ring[64]=w+1}
self.onmessage=({data})=>{
 if(data.type==='input')event(data.e);
 else if(data.type==='key'){clearTimeout(release[data.code]);if(data.down)keys[data.code]=1;else release[data.code]=setTimeout(()=>{keys[data.code]=0},90)}
 else if(data.type==='blur')keys.fill(0);
 else if(data.type==='flush')self.yukiSaveFlush?.();
 else if(data.type==='start')start(data).catch(stop);
};
async function start(data){
 ({pack,bases,screen}=data);sound=data.audio;
 self.__yuki_in_i32=ring;self.__yuki_keys_sab=keys;self.__yuki_audio_sab=mix;self.__yukiSent=0;
 const {config}=data;
 tell('progress',{text:'Loading engine'});
 await new Promise((done,no)=>{
  self.Module={canvas:screen,print(){},printErr:text=>{if(config.debug)console.warn(text)},
   preRun:[()=>{for(const [k,v] of Object.entries(config.env))Module.ENV?Module.ENV[k]=v:ENV[k]=v}],
   instantiateWasm(imports,ready){
    const host=Object.values(imports).find(group=>group.emscripten_asm_const_int),names=Object.keys(host).filter(name=>name.startsWith('invoke_')),glue=bridge(names);
    host.emscripten_asm_const_int=new WebAssembly.Suspending(host.emscripten_asm_const_int);
    host._emscripten_throw_longjmp=glue.front.longjmp;
    for(const name of names)host[name]=glue.front[name];
    WebAssembly.instantiateStreaming(stream('engine.wasm',n=>tell('progress',{text:'Loading engine '+Math.round(n*100)+'%'})),imports).then(r=>{glue.connect(r.instance.exports);ready(r.instance,r.module)}).catch(no);
    return{};
   },onRuntimeInitialized:done,onAbort:reason=>no(Error('The game stopped: '+reason))};
  (0,eval)(data.engine);
 });
 const fs=Module.FS||FS;
 tell('progress',{text:'Preparing game files'});
 const exe=file('game.exe'),ptr=Module._malloc(exe.length);
 Module.HEAPU8.set(exe,ptr);
 const dirs=new Set;
 const folder=path=>{const dir=path.slice(0,path.lastIndexOf('/'));if(dir&&!dirs.has(dir)){fs.mkdirTree(dir);dirs.add(dir)}return dir||'/'};
 for(const name of config.modules)fs.writeFile('/'+name,file(name));
 await WebAssembly.promising(Module._yuki_load_image)(ptr,exe.length);
 const entry=Module._yuki_entry_va(ptr);
 for(const [name,text] of Object.entries(config.files)){folder('/'+name);fs.writeFile('/'+name,text)}
 for(const [name,[at,size]] of Object.entries(pack.files)){
  if(!name.includes('/')||config.files[name])continue;
  const dir=folder('/'+name),node=fs.createFile(dir,name.slice(name.lastIndexOf('/')+1),{},true,false);
  node.usedBytes=size;
  node.stream_ops={llseek(s,offset,whence){const pos=offset+(whence===1?s.position:whence===2?size:0);if(pos<0)throw new fs.ErrnoError(28);return pos},
   read(s,buffer,offset,length,position){const n=Math.min(length,size-position);if(n<=0)return 0;return readInto(at+position,buffer instanceof Uint8Array?buffer:new Uint8Array(buffer.buffer,buffer.byteOffset,buffer.byteLength),offset,n)}};
 }
 const root='/'+(config.env.YUKI_USERDATA||'userdata').replace(/^\/+|\/+$/g,''),saved={};
 fs.mkdirTree(root);
 for(const f of data.saves)try{folder(f.path);fs.writeFile(f.path,new Uint8Array(f.data));const s=fs.stat(f.path);saved[f.path]=s.size+':'+ +s.mtime}catch{}
 self.yukiSaveFlush=()=>{
  const files=[];
  const walk=dir=>{for(const n of fs.readdir(dir)){if(n==='.'||n==='..')continue;const p=dir+'/'+n,s=fs.stat(p);if(fs.isDir(s.mode))walk(p);else{const k=s.size+':'+ +s.mtime;if(saved[p]!==k){saved[p]=k;files.push({path:p,data:fs.readFile(p)})}}}};
  try{walk(root);if(files.length)tell('save',{files})}catch{}
 };
 tell('progress',{text:'Starting the game'});
 warm().catch(()=>{});
 await WebAssembly.promising(Module._yuki_boot)(entry);
}
