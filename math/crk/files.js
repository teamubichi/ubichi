(()=>{
 const pack=ubichiPack,home=new URL('.',document.baseURI).href,bases=window.portBases||[home],realFetch=window.fetch.bind(window),Real=window.XMLHttpRequest,HOLE=262144,starts=new Map;
 const nameOf=url=>{
  let link;try{link=new URL(url,home)}catch{return null}
  const path=decodeURIComponent(link.href.split(/[?#]/)[0]),root=decodeURIComponent(home);
  const name=path.startsWith(root)?path.slice(root.length):link.pathname.startsWith('/cdn/')?decodeURIComponent(link.pathname.slice(1)):/^blob:|^data:/.test(path)?null:'';
  return name&&/^(cdn\/|index\.data\.part|code\.bin\.part)/.test(name)?name:null;
 };
 const sizeOf=name=>pack.sparse[name]?.[0]??pack.files[name]?.[1]??-1;
 function pieces(name,from,to){
  const list=[],[start]=pack.files[name],holes=pack.sparse[name];
  const add=(at,end)=>{while(at<end){const n=Math.floor(at/pack.partSize),stop=Math.min(end,(n+1)*pack.partSize);list.push([n,at-n*pack.partSize,stop-n*pack.partSize]);at=stop}};
  if(!holes){add(start+from,start+to);return list}
  let index=starts.get(name);
  if(!index){index=[];let at=0;for(let i=0;i<holes[1].length;i++){index.push(holes[1][i]==='1'?at:-1);if(holes[1][i]==='1')at+=Math.min(HOLE,holes[0]-i*HOLE)}starts.set(name,index)}
  for(let at=from;at<to;){const i=Math.floor(at/HOLE),stop=Math.min(to,(i+1)*HOLE);if(index[i]<0)return null;add(start+index[i]+at-i*HOLE,start+index[i]+stop-i*HOLE);at=stop}
  return list;
 }
 let loaded=0;
 const sweep=size=>{loaded+=size;if(loaded<50331648)return;loaded=0;setTimeout(()=>{for(let i=0;i<16;i++)new Array(1048576).fill(i)},0)};
 const missing=new Set,lost=name=>{if(!missing.has(name)){missing.add(name);console.warn('Not included in this port: '+name)}};
 const link=(n,base=bases[0])=>base+'parts/'+String(n).padStart(4,'0')+'.bin';
 async function part([n,from,to],signal){
  let last;
  for(let tries=0;tries<5;tries++)try{
   if(tries)await new Promise(done=>setTimeout(done,200<<tries));
   const response=await realFetch(link(n,bases[tries%bases.length]),{headers:{Range:'bytes='+from+'-'+(to-1)},signal});
   if(!response.ok)throw Error('HTTP '+response.status);
   let data=new Uint8Array(await response.arrayBuffer());
   if(response.status===200)data=data.slice(from,to);
   if(data.length!==to-from)throw Error('A game file did not finish loading.');
   sweep(to-from);
   return data;
  }catch(error){last=error}
  throw last;
 }
 const span=(range,size)=>{const m=/^bytes=(\d+)-(\d*)$/i.exec(range||'');return m?[+m[1],Math.min(size,m[2]?+m[2]+1:size)]:[0,size]};
 window.fetch=async(input,init)=>{
  const url=input instanceof Request?input.url:String(input),name=nameOf(url);
  if(!name)return realFetch(input,init);
  const size=sizeOf(name),range=new Headers(init?.headers).get('Range');
  if(size<0){lost(name);return new Response(null,{status:404})}
  const [from,to]=span(range,size);
  if(from>=to&&size)return new Response(null,{status:416});
  const list=pieces(name,from,to);
  if(!list){lost(name);return new Response(null,{status:404})}
  const small=[];
  for(const [n,a,b] of list)for(let at=a;at<b;at+=2097152)small.push([n,at,Math.min(b,at+2097152)]);
  const stop=new AbortController;let next=0;
  const body=small.length===1?await part(small[0]):new ReadableStream({async pull(out){if(next===small.length)return out.close();out.enqueue(await part(small[next++],stop.signal))},cancel(){stop.abort()}},{highWaterMark:1});
  return new Response(body,{status:range?206:200,headers:{'Content-Length':String(to-from),...(range&&{'Content-Range':'bytes '+from+'-'+(to-1)+'/'+size})}});
 };
 const request=new Real;
 function text([n,from,to]){
  for(let tries=0;tries<5;tries++)try{
   request.open('GET',link(n,bases[tries%bases.length]),false);
   request.overrideMimeType('text/plain; charset=x-user-defined');
   request.setRequestHeader('Range','bytes='+from+'-'+(to-1));
   request.send();
   if(request.status!==206&&request.status!==200)continue;
   let out=request.responseText;const whole=request.status===200;request.abort();
   if(whole&&out.length!==to-from)out=out.slice(from,to);
   if(out.length===to-from)return out;
   if(to-from>1)return text([n,from,from+1])+text([n,from+1,to]);
  }catch{}
  return null;
 }
 window.XMLHttpRequest=class XMLHttpRequest extends Real{
  open(method,url,async=true,...rest){this.pack=async===false?nameOf(url):null;this.packMethod=method;this.packRange=null;this.packStatus=0;this.packText='';if(!this.pack)super.open(method,url,async,...rest)}
  setRequestHeader(name,value){if(!this.pack)return super.setRequestHeader(name,value);if(/^range$/i.test(name))this.packRange=value}
  overrideMimeType(type){if(!this.pack)super.overrideMimeType(type)}
  send(body){
   if(!this.pack)return super.send(body);
   const size=sizeOf(this.pack);
   if(size<0){lost(this.pack);this.packStatus=404;return}
   const [from,to]=span(this.packRange,size);this.packSize=to-from;
   if(from>=to&&size){this.packStatus=416;return}
   if(this.packMethod==='HEAD'){this.packStatus=200;return}
   const list=pieces(this.pack,from,to);
   if(!list){lost(this.pack);this.packStatus=404;return}
   let out='';for(const one of list){const data=text(one);if(data===null){this.packStatus=503;return}out+=data}
   this.packText=out;this.packStatus=this.packRange?206:200;
  }
  get status(){return this.pack?this.packStatus:super.status}
  get responseText(){return this.pack?this.packText:super.responseText}
  get response(){return this.pack?this.packText:super.response}
  getResponseHeader(name){return!this.pack?super.getResponseHeader(name):/^content-length$/i.test(name)&&this.packStatus<300?String(this.packSize):null}
 };
 let ready=false;
 addEventListener('DOMContentLoaded',()=>{if(!ready){ready=true;window.ubichiGameReady?.()}});
 addEventListener('game-load-error',event=>window.ubichiGameError?.(event.detail));
})();
