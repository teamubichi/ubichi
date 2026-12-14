(async function(){
 var complete=0,total=0,progress=document.getElementById('progress'),status=document.getElementById('status');
 function update(){progress.value=total?complete/total:0;status.textContent='Loading… '+Math.floor(100*complete/total)+'%';}
 function hex(b){return Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');}
 try{
  if(!crypto.subtle)throw Error('Open the game through localhost or HTTPS to verify its files.');
  var response=await fetch('payload-manifest.json');
  if(!response.ok)throw Error('The game manifest is missing (HTTP '+response.status+').');
  var manifest=await response.json();
  if(manifest.format!==1||manifest.part_limit!==20000000||manifest.payloads.length!==2)throw Error('The game manifest is invalid.');
  total=manifest.payloads.reduce((n,p)=>n+p.bytes,0);var payloads=new Map();
  const { streamWasm } = await import('../../js/verified.js');
  for(var payload of manifest.payloads){
   if(payload.name==='index.wasm'){Module.instantiateWasm=streamWasm(payload,(loaded,size)=>{progress.value=loaded/size;status.textContent='Loading… '+Math.floor(loaded/size*100)+'%';},fail);continue;}
   if(!['index.data','index.wasm'].includes(payload.name)||payloads.has(payload.name)||!Number.isSafeInteger(payload.bytes)||payload.bytes<=0||payload.bytes>1e9)throw Error('Invalid game payload.');
   var dest=new Uint8Array(payload.bytes),offset=0;
   for(var i=0;i<payload.parts.length;i++){
    var part=payload.parts[i];
    if(part.order!==i+1||!Number.isInteger(part.bytes)||part.bytes<=0||part.bytes>20000000||!/^[\w.-]+$/.test(part.file)||offset+part.bytes>dest.length||!/^([0-9a-f]{64})$/.test(part.sha256))throw Error('Invalid game file list.');
    update();var error;
    for(var attempt=0;attempt<3;attempt++){
     try{
      var r=await fetch(part.file);
      if(!r.ok)throw Error('HTTP '+r.status);
      var bytes=new Uint8Array(await r.arrayBuffer());
      if(bytes.byteLength!==part.bytes)throw Error('Incomplete download');
      if(hex(await crypto.subtle.digest('SHA-256',bytes))!==part.sha256)throw Error('Checksum mismatch');
      dest.set(bytes,offset);bytes=null;error=null;break;
     }catch(e){error=e;status.textContent='Retrying download…';}
    }
    if(error)throw Error('Could not verify '+part.file+' ('+error.message+'). Check that every numbered part is present, then try again.');
    offset+=part.bytes;complete+=part.bytes;update();
   }
   if(offset!==dest.length)throw Error('The game files are incomplete.');
   payloads.set(payload.name,dest);dest=null;
  }
  Module.getPreloadedPackage=function(name,size){var data=payloads.get('index.data');if(!data||data.byteLength!==size)throw Error('The game data has the wrong size.');payloads.delete('index.data');return data.buffer;};
  var initialized=Module.onRuntimeInitialized;
  Module.onRuntimeInitialized=function(){delete Module.wasmBinary;if(typeof wasmBinary!=='undefined')wasmBinary=undefined;if(initialized)initialized();};
  status.textContent='Starting…';
  var script=document.createElement('script');script.src='index.js';script.integrity='sha256-'+btoa(manifest.entry.sha256.match(/../g).map(x=>String.fromCharCode(parseInt(x,16))).join('')); script.onerror=function(){fail(Error('The game launcher is missing. Restore index.js and try again.'));};document.body.appendChild(script);
 }catch(e){fail(e);}
 function fail(e){window.ubichiPortError(e);document.getElementById('loading').hidden=false;document.getElementById('loading').classList.add('error');status.textContent='Could not load the game. Try again.';document.getElementById('retry').hidden=false;}
})();
