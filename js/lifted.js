(() => {
const config=JSON.parse(document.currentScript.dataset.config);
const base=new URL('.',document.baseURI).href;
const bases=[...new Set([base,...(window.liftedBases||[])])];
const fail=error=>{console.error(error);window.ubichiGameError?.(error?.message||String(error))};
if(!WebAssembly.Suspending||!WebAssembly.promising)return window.ubichiGameUnsupported?.('This game needs Chrome or Edge 137 or newer. Update your browser to play it.');
const canvas=document.getElementById('canvas');
const [width,height]=config.size;
canvas.width=width;canvas.height=height;
const fit=()=>{const w=Math.min(innerWidth,innerHeight*width/height);canvas.style.width=w+'px';canvas.style.height=w*height/width+'px'};
addEventListener('resize',fit);fit();
const database=()=>new Promise((done,no)=>{const q=indexedDB.open('ubichi-lifted:'+config.id,1);q.onupgradeneeded=()=>q.result.createObjectStore('files');q.onsuccess=()=>done(q.result);q.onerror=()=>no(q.error)});
const readSaves=async()=>{const db=await database();return new Promise((done,no)=>{const out=[];const q=db.transaction('files').objectStore('files').openCursor();q.onsuccess=()=>{const c=q.result;if(c){out.push({path:c.key,data:c.value});c.continue()}else{db.close();done(out)}};q.onerror=()=>no(q.error)})};
const writeSaves=async files=>{const db=await database();const tx=db.transaction('files','readwrite');for(const f of files)tx.objectStore('files').put(f.data,f.path);await new Promise((done,no)=>{tx.oncomplete=done;tx.onerror=()=>no(tx.error)});db.close()};
const worker=new Worker(window.portScriptURLs?.['lifted-worker.js']||new URL('../../js/lifted-worker.js',base).href);
const pipe=new MessageChannel();
let audio;
const speaker=`registerProcessor('ubichi-lifted',class extends AudioWorkletProcessor{constructor(o){super();this.q=[];this.at=0;this.have=0;this.on=false;this.port.onmessage=e=>{e.data.port.onmessage=m=>{this.q.push(m.data);this.have+=m.data.length/2;while(this.have>14400){const d=this.q.shift();this.have-=d.length/2-this.at;this.at=0}}}}process(_,[out]){const [L,R]=out,n=L.length;if(!this.on){if(this.have<1800)return true;this.on=true}for(let i=0;i<n;i++){const d=this.q[0];if(!d){this.on=false;break}L[i]=d[this.at*2];if(R)R[i]=d[this.at*2+1];this.have--;if(++this.at*2>=d.length){this.q.shift();this.at=0}}return true}})`;
async function sound(){
 if(audio){if(audio.state!=='running')audio.resume().catch(()=>{});return}
 audio=new AudioContext({sampleRate:48000,latencyHint:'interactive'});
 try{await audio.audioWorklet.addModule('data:text/javascript,'+encodeURIComponent(speaker));const node=new AudioWorkletNode(audio,'ubichi-lifted',{numberOfInputs:0,outputChannelCount:[2]});node.port.postMessage({port:pipe.port2},[pipe.port2]);node.connect(audio.destination);await audio.resume()}catch(error){console.warn('Sound could not start:',error)}
}
for(const type of ['pointerdown','keydown'])addEventListener(type,sound,{capture:true});
let credit;
const send=(...e)=>worker.postMessage({type:'input',e});
const place=e=>{const r=canvas.getBoundingClientRect();const f=(v,a,s)=>Math.max(0,Math.min(65535,Math.round((v-a)/s*65536-.5)));return[f(e.clientX,r.left,r.width),f(e.clientY,r.top,r.height)]};
const inCredit=e=>{if(!credit||!config.credit)return false;const [x,y]=place(e),[cx,cy,cw,ch,fw,fh]=credit,px=x/65536*fw,py=y/65536*fh;return cw>0&&fw>0&&px>=cx-2&&px<=cx+cw+2&&py>=cy-2&&py<=cy+ch+2};
let onCredit=false;
canvas.addEventListener('pointermove',e=>{if(!e.isPrimary)return;const over=e.pointerType==='mouse'&&inCredit(e);canvas.style.cursor=over?'pointer':'none';send(9,...place(e),0)});
canvas.addEventListener('pointerdown',e=>{if(!e.isPrimary)return;e.preventDefault();canvas.focus();if(inCredit(e)){onCredit=true;return}canvas.setPointerCapture(e.pointerId);send(9,...place(e),0);send(5,e.button===2?1:e.button===1?2:0,0,0)});
canvas.addEventListener('pointerup',e=>{if(!e.isPrimary)return;if(onCredit){onCredit=false;if(inCredit(e))open(config.credit,'_blank','noopener,noreferrer');return}send(9,...place(e),0);send(6,e.button===2?1:e.button===1?2:0,0,0)});
canvas.addEventListener('pointercancel',e=>{if(e.isPrimary)send(6,0,0,0)});
canvas.addEventListener('wheel',e=>{e.preventDefault();send(7,e.deltaY<0?120:-120,0,0)},{passive:false});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('keydown',e=>{if(!e.repeat)worker.postMessage({type:'key',code:e.keyCode,down:true});send(1,e.keyCode,0,0);if(e.key?.length===1&&!e.ctrlKey&&!e.metaKey)send(3,e.key.charCodeAt(0),0,0);if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','Tab','Backspace'].includes(e.key))e.preventDefault()});
addEventListener('keyup',e=>{worker.postMessage({type:'key',code:e.keyCode,down:false});send(2,e.keyCode,0,0)});
addEventListener('blur',()=>worker.postMessage({type:'blur'}));
document.addEventListener('visibilitychange',()=>{if(document.hidden)audio?.suspend();else if(audio)sound()});
let writing=Promise.resolve();
worker.onmessage=({data})=>{
 if(data.type==='ready')window.ubichiGameReady?.();
 else if(data.type==='progress')window.ubichiGameProgress?.(data.text);
 else if(data.type==='credit')credit=data.rect;
 else if(data.type==='save')writing=writing.then(()=>writeSaves(data.files)).catch(error=>console.warn('Saving failed:',error));
 else if(data.type==='error')fail(Error(data.text));
};
worker.onerror=e=>fail(Error(e.message||'The game engine could not start.'));
window.ubichiDisposeGame=async()=>{worker.postMessage({type:'flush'});await new Promise(done=>setTimeout(done,150));await writing;worker.terminate();audio?.close()};
(async()=>{
 const engineURL=window.portScriptURLs?.['engine.js']||new URL('engine.js',base).href;
 const [saves,engine]=await Promise.all([readSaves().catch(()=>[]),fetch(engineURL).then(r=>{if(!r.ok)throw Error('The game engine could not load.');return r.text()})]);
 const screen=canvas.transferControlToOffscreen();
 worker.postMessage({type:'start',pack:window.ubichiPack||ubichiPack,bases,config,saves,screen,audio:pipe.port1,engine},[screen,pipe.port1]);
})().catch(fail);
})();
