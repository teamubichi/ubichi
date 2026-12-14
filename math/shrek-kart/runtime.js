const bits=new DataView(new ArrayBuffer(8)),enc=new TextEncoder(),dec=new TextDecoder();
export const toF=x=>(bits.setUint32(0,x,true),bits.getFloat32(0,true));
export const fromF=x=>(bits.setFloat32(0,x,true),bits.getUint32(0,true));
const toD=(a,b)=>(bits.setUint32(0,a,true),bits.setUint32(4,b,true),bits.getFloat64(0,true));
const hex=x=>(x>>>0).toString(16);
export function machine(wasm,mod,image,assets,manifest,service){
 const W=wasm.exports;W.reset();if(W.attach_memory)W.attach_memory(1048576,W.memory.buffer.byteLength-1048576);
 const mem=new Uint8Array(W.memory.buffer,W.guest_memory(),W.memory_size()),view=new DataView(mem.buffer,mem.byteOffset,mem.length);
 const ctx=new Uint32Array(W.memory.buffer,W.context(),84),r=ctx.subarray(0,16);
 const get=p=>view.getUint32(p,true),put=(p,x)=>view.setUint32(p,x,true);
 const str=p=>{if(!p)return '';let end=mem.indexOf(0,p);return dec.decode(mem.subarray(p,end<0?p+4096:end))};
 const store=(p,s,n=0x7fffffff)=>{let b=enc.encode(s);if(n){let l=Math.min(n-1,b.length);mem.set(b.subarray(0,l),p);mem[p+l]=0}return b.length};
 W.map(4096,mem.length-4096,3);mem.set(image,mod.bias);
 let top=0x400000;const sizes=new Map(),holes=new Map();
 function alloc(n){n=Math.max(16,Math.ceil(n/16)*16);let p=holes.get(n)?.pop();if(!p){p=top;top+=n;if(top>mem.length-8388608)throw Error('Guest heap full, request '+n)}sizes.set(p,n);return p}
 function free(p){if(!p)return;const n=sizes.get(p);if(!n)throw Error('Invalid free '+hex(p));sizes.delete(p);if(!holes.has(n))holes.set(n,[]);holes.get(n).push(p)}
 const string=s=>{const p=alloc(enc.encode(s).length+1);store(p,s);return p};
 const env=0x20000;put(env,env+16);for(let i=0;i<240;i++)put(env+16+i*4,0xe0000000+i*4);
 const methods=new Map(),byName=new Map();
 const classes=new Map(Object.keys(mod.jni).map(k=>k.split('.')[0]).map((v,i)=>[v,0x30000+i*4]));
 put(mod.objects.__stack_chk_guard,0x53754d00);
 for(let i=0;i<256;i++){let c=String.fromCharCode(i);mem[mod.objects._ctype_+1+i]=(/[A-Z]/.test(c)?1:/[a-z]/.test(c)?2:/[0-9]/.test(c)?4:i<32||i===127?32:i>32&&i<127?16:0)|(/\s/.test(c)?8:0)|(/[a-fA-F]/.test(c)?64:0)|(i===32?128:0)}
 const localStorage=service.storage,files=new Map(),fd=new Map(),key='save-'+manifest.apkSHA256.slice(0,12)+'-';
 const norm=s=>s.replaceAll('\\','/').replace(/\/+|^\.\//g,'/').replace(/^.*?shrekkarting\//i,'').replace(/^\/+/, '').toLowerCase();
 for(const [n,[p,l]] of Object.entries(manifest.assets.files))files.set(norm(n),assets.subarray(p,p+l));
 for(const k of Object.keys(localStorage))if(k.startsWith(key)){const s=localStorage.getItem(k);files.set(k.slice(key.length),s==='-'?null:Uint8Array.from(atob(s),c=>c.charCodeAt(0)))}
 function persist(n){const data=files.get(n);let s='';if(data)for(let i=0;i<data.length;i+=16384)s+=String.fromCharCode(...data.subarray(i,i+16384));localStorage.setItem(key+n,data?btoa(s):'-')}
 function flush(f){if(f?.dirty){files.set(f.name,f.data.subarray(0,f.len));persist(f.name);f.dirty=false}}
 function write(f,p,l){if(!f.write)throw Error('Read-only '+f.name);if(f.pos+l>f.data.length){let b=new Uint8Array(Math.max(f.data.length*2,1024,f.pos+l));b.set(f.data);f.data=b}f.data.set(mem.subarray(p,p+l),f.pos);f.pos+=l;f.len=Math.max(f.len,f.pos);f.dirty=true}
 let tok=0;let seed=0x1234abcd330en;const log=[],seen=new Set();
 const arg=i=>i<4?r[i]:get(r[13]+4*(i-4));
 function fmt(s,i,va){
  function next(){if(va){let v=get(va);va+=4;return v}return arg(i++)}
  return s.replace(/%([-+0 #]*)(\d*)(?:\.(\d+))?[lhz]*([%cdiuspxXfg])/g,(_,flags,width,prec,t)=>{
   if(t==='%')return '%';let val;
   if('fg'.includes(t)){if(va)va=(va+7)&~7;else i+=i&1;let x=toD(next(),next());val=t==='f'?x.toFixed(+(prec??6)):String(x)}
   else{let v=next();val=t==='s'?str(v).slice(0,prec===undefined?undefined:+prec):t==='c'?String.fromCharCode(v):'xXp'.includes(t)?hex(v):String(t==='u'?v:v|0);if(t==='X')val=val.toUpperCase()}
   return flags.includes('-')?val.padEnd(+width):val.padStart(+width,flags.includes('0')?'0':' ')
  })
 }
 const api={mem,get,put,alloc,free,str,string,arg,files,norm,r,view,ctx};
 function jni(i){
  const [,b,c,d]=r;
  switch(i){
   case 6:return classes.get(str(b).split('/').pop())||0;
   case 21:case 25:case 23:case 167:case 169:return b;
   case 22:case 24:case 170:case 17:case 228:return 0;
   case 33:case 113:{const name=str(c),sig=str(d),k=name+sig;if(!byName.has(k)){const id=0x40000+4*methods.size;methods.set(id,{name,sig});byName.set(k,id)}return byName.get(k)}
   case 168:return str(b).length;
  }
  if(i>=114&&i<=143&&methods.has(c)){
   const {name,sig}=methods.get(c);let n=3;const params=[];
   for(const type of sig.slice(1,sig.indexOf(')')).replace(/L[^;]*;/g,'L')){
    if(type==='F'||type==='D'||type==='J'){n+=n&1;params.push(type==='J'?arg(n):toD(arg(n),arg(n+1)));n+=2}
    else{const x=arg(n++);params.push(type==='L'?str(x):x|0)}
   }
   return service.java(name,params,api)
  }
  throw Error('JNI table slot '+i+' method '+hex(c))
 }
 function host(name){
  const [a,b,c,d]=r;
  if(name.startsWith('gl'))return service.gl(name,api);
  switch(name){
   case '__aeabi_atexit':return 0;
   case '__cxa_guard_acquire':return +!mem[a];
   case '__cxa_guard_release':mem[a]=1;return 0;
   case 'pthread_mutex_init':case 'pthread_mutexattr_init':case 'pthread_mutexattr_settype':case 'pthread_mutex_lock':case 'pthread_mutex_unlock':return 0;
   case '__errno':return 0x18000;
   case 'malloc':return alloc(a);
   case 'calloc':{let p=alloc(a*b);mem.fill(0,p,p+a*b);return p}
   case 'free':free(a);return 0;
   case 'realloc':{if(a&&sizes.get(a)>=b)return a;let p=alloc(b);if(a){mem.copyWithin(p,a,a+Math.min(sizes.get(a),b));free(a)}return p}
   case 'memset':mem.fill(b,a,a+c);return a;
   case 'memmove':case 'memcpy':mem.copyWithin(a,b,b+c);return a;
   case 'memcmp':for(let i=0;i<c;i++)if(mem[a+i]!==mem[b+i])return mem[a+i]-mem[b+i];return 0;
   case 'strtok':{
    let p=a||tok;if(!p)return 0;let sep=str(b)
    const isDelim=q=>sep.includes(String.fromCharCode(mem[q]))
    while(mem[p]&&isDelim(p))p++
    if(!mem[p]){tok=0;return 0}tok=p
    while(mem[tok]&&!isDelim(tok))tok++
    if(mem[tok])mem[tok++]=0;else tok=0
    return p}
   case 'sscanf':{
    let input=str(a),fmt=str(b),n=0
    for(const part of fmt.match(/%\d*[duisxfc]|\s+|./g)||[]){
     if(/^\s/.test(part)){input=input.trimStart();continue}
     if(part[0]!=='%'){if(!input.startsWith(part))break;input=input.slice(1);continue}
     let t=part.at(-1),p=arg(2+n);if(t!=='c')input=input.trimStart()
     let result=input.match(t==='s'?/^\S+/:t==='c'?/^./:t==='f'?/^[+-]?[\d.]+/:t==='x'?/^(?:0x)?[a-f0-9]+/i:/^[+-]?\d+/)
     if(!result)break;let text=result[0].slice(0,parseInt(part.slice(1))||undefined)
     if(t==='s')store(p,text);else if(t==='c')mem[p]=text.charCodeAt(0);else put(p,t==='f'?fromF(+text):parseInt(text,t==='x'?16:10))
     n++;input=input.slice(text.length)
    }return n}
   case 'strlen':return mem.indexOf(0,a)-a;
   case 'strdup':return string(str(a));
   case 'strncpy':{const len=Math.min(c,mem.indexOf(0,b)-b);mem.copyWithin(a,b,b+len);mem.fill(0,a+len,a+c);return a}
   case 'strcpy':store(a,str(b));return a;
   case 'strcat':store(mem.indexOf(0,a),str(b));return a;
   case 'strchr':case 'strstr':{let i=name==='strchr'&&!b?mem.indexOf(0,a)-a:str(a).indexOf(name==='strchr'?String.fromCharCode(b):str(b));return i<0?0:a+i}
   case 'strcmp':case 'strcasecmp':case 'strncmp':case 'strncasecmp':{
    let n=name.startsWith('strn')?c:mem.length;
    for(let i=0;i<n;i++){let x=mem[a+i],y=mem[b+i];if(name.includes('case')){if(x>=65&&x<=90)x+=32;if(y>=65&&y<=90)y+=32}if(x!==y||!x)return x-y}return 0}
   case 'atoi':return parseInt(str(a),10)||0;
   case 'strtoul':{let s=str(a).match(/^\s*[+-]?(?:0x)?[0-9a-f]+/i)?.[0]||'';if(b)put(b,a+s.length);return parseInt(s,c)||0}
   case 'snprintf':return store(a,fmt(str(c),3),b);
   case 'sprintf':return store(a,fmt(str(b),2));
   case 'vsprintf':return store(a,fmt(str(b),2,c));
   case 'printf':case 'puts':case 'fprintf':case 'vfprintf':{let s=name==='puts'?str(a):name==='printf'?fmt(str(a),1):fmt(str(b),2,name==='vfprintf'?c:0);return s.length}
   case '__android_log_write':return 1;
   case 'gettimeofday':{let t=Date.now();put(a,Math.floor(t/1000));put(a+4,t%1000*1000);return 0}
   case 'srand48':seed=(BigInt(a)<<16n)|0x330en;return 0;
   case 'lrand48':seed=(seed*25214903917n+11n)&0xffffffffffffn;return Number(seed>>17n);
   case '__aeabi_idiv':case '__aeabi_idivmod':case '__aeabi_uidiv':case '__aeabi_uidivmod':{
    const signed=name.startsWith('__aeabi_i'),x=signed?a|0:a,y=signed?b|0:b;
    if(name.endsWith('mod'))r[1]=x%y;return x/y|0}
   case '__aeabi_ldivmod':case '__aeabi_d2lz':{
    let x=BigInt.asIntN(64,BigInt(b)<<32n|BigInt(a)),y=BigInt.asIntN(64,BigInt(d)<<32n|BigInt(c));
    if(name.endsWith('mod')){let m=x%y;r[2]=Number(BigInt.asUintN(32,m));r[3]=Number(m>>32n);x/=y}else x=BigInt(Math.trunc(toD(a,b)));
    r[1]=Number(x>>32n);return Number(BigInt.asUintN(32,x))}
   case 'sinf':case 'cosf':case 'tanf':case 'atanf':case 'atan2f':case 'sqrtf':case 'expf':case 'logf':case 'acosf':return fromF(Math[name.slice(0,-1)](toF(a),toF(b)));
   case 'sin':case 'cos':case 'pow':case '__aeabi_l2d':case 'strtod':{
    let v=name==='__aeabi_l2d'?(b|0)*4294967296+a:name==='strtod'?parseFloat(str(a)):Math[name](toD(a,b),toD(c,d));
    bits.setFloat64(0,v,true);r[1]=bits.getUint32(4,true);return bits.getUint32(0,true)}
   case 'fopen':{
    let name=norm(str(a)),mode=str(b),data=files.get(name),rw=/[wa+]/.test(mode);
    if(!data&&mode.startsWith('r')){put(0x18000,2);return 0}
    if(!data||mode.startsWith('w'))data=new Uint8Array();else if(rw)data=data.slice();
    const h=alloc(96);fd.set(h,{name,data,len:data.length,pos:mode.startsWith('a')?data.length:0,write:rw,dirty:mode.startsWith('w')});return h}
   case 'fclose':flush(fd.get(a));fd.delete(a);free(a);return 0;
   case 'fflush':if(a)flush(fd.get(a));else fd.forEach(flush);return 0;
   case 'ftell':return fd.get(a).pos;
   case 'fseek':{let f=fd.get(a),pos=(b|0)+(c===2?f.len:c===1?f.pos:0);if(pos<0)return -1;f.pos=pos;return 0}
   case 'fread':{let f=fd.get(d),n=Math.max(0,Math.min(f.len-f.pos,b*c));mem.set(f.data.subarray(f.pos,f.pos+n),a);f.pos+=n;return b?Math.floor(n/b):0}
   case 'fwrite':write(fd.get(d),a,b*c);return c;
   case 'fgetc':{let f=fd.get(a);return f.pos>=f.len?-1:f.data[f.pos++]}
   case 'fputc':mem[0x19000]=a;write(fd.get(b),0x19000,1);return a&255;
   case 'remove':case 'rename':{let n=norm(str(a));if(!files.get(n))return -1;if(name==='rename'){const t=norm(str(b));files.set(t,files.get(n));persist(t)}files.set(n,null);persist(n);return 0}
   case 'qsort':{
    const save=ctx.slice(),copy=mem.slice(a,a+b*c),ids=Array.from({length:b},(_,i)=>i);
    ids.sort((i,j)=>{const val=call(d,[a+i*c,a+j*c],save[13]-256)|0;ctx.set(save);return val});
    ids.forEach((id,i)=>mem.set(copy.subarray(id*c,id*c+c),a+i*c));return 0}
   default:throw Error('Unbound Android import '+name)
  }
 }
 function* execute(pc,args=[],sp=mem.length-4096,sliced=false){
  if(!pc)throw Error('Missing entry');r[13]=sp;r[14]=0xfffffff0;
  for(let i=0;i<args.length;i++)if(i<4)r[i]=args[i];else put(sp+4*(i-4),args[i]);
  let budget=4000000000,when=performance.now(),slice=1500000;
  try{
   for(;;){
    const status=W.run(pc,Math.min(slice,budget));budget-=ctx[19];slice-=ctx[19];pc=r[15];
    if(slice<=0)slice=1500000;
    if(sliced&&status===1&&performance.now()-when>55){yield pc;when=performance.now()}
    if(status===4&&budget>0){
     if(sliced&&performance.now()-when>45){yield pc;when=performance.now()}
     continue
    }
    if(!status)return r[0];
    if(status!==1||budget<=0)throw Error('The game could not continue.');
    const name=mod.hosts[pc],j=pc>=0xe0000000&&pc<0xe0000400;
    if(!name&&!j)throw Error('Unmapped ARM address 0x'+hex(pc));
    const result=j?jni((pc-0xe0000000)/4):host(name);
    r[0]=result??0;pc=r[14]
   }
  }catch(e){throw e}
 }
 function call(...args){return execute(...args).next().value}
 function* render(){
  yield* execute(mod.jni['GameRenderer.nativeRender'],[env,classes.get('GameRenderer')],mem.length-4096,false)
 }
 function invoke(name,...args){return call(mod.jni[name],[env,classes.get(name.split('.')[0]),...args])}
 function start(){
  for(const pc of mod.ctors)call(pc,[]);
  invoke('Shrekart.nativeSetPhone',854);
  invoke('Shrekart.nativeGetInfo',...['US','000000000000000','Browser','WebAssembly'].map(string));
  invoke('GameRenderer.nativeGameRenderer');invoke('GameRenderer.nativeConfig');invoke('GameRenderer.nativeGetJNIEnv');
  invoke('GLMediaPlayer.nativeInit',0);invoke('GLMediaPlayer.nativeGetTotalSounds');invoke('GLMediaPlayer.nativeGetTotalSoundsOfSameInstance');
  invoke('Shrekart.nativeInit',1);invoke('GameRenderer.nativeInit',1);invoke('GameRenderer.nativeOnSurfaceChanged',854,480);
 }
 return {start,invoke,render,api,get heap(){return top}}
}
