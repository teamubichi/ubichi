const fs=require('node:fs');
const path=require('node:path');
const zlib=require('node:zlib');
const crypto=require('node:crypto');
const root=__dirname;
const indexPath=path.join(root,'parts-index.json');
const index=JSON.parse(fs.readFileSync(indexPath));
let before=0,after=0;
for(const entry of Object.values(index)) {
  entry.encodings ||= {};
  for(let i=0;i<entry.parts.length;i++) {
    const relative=entry.parts[i];
    if(entry.encodings[relative]) continue;
    const file=path.join(root,relative);
    const raw=fs.readFileSync(file);
    const compressed=zlib.brotliCompressSync(raw,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:4}});
    before+=raw.length;
    if(compressed.length>=raw.length*0.98) {after+=raw.length;continue;}
    const output=relative+'.br';
    fs.writeFileSync(path.join(root,output),compressed);
    const restored=zlib.brotliDecompressSync(fs.readFileSync(path.join(root,output)));
    if(!crypto.timingSafeEqual(crypto.createHash('sha256').update(raw).digest(),crypto.createHash('sha256').update(restored).digest())) throw Error('Verification failed '+relative);
    entry.parts[i]=output;
    entry.encodings[output]='br';
    fs.writeFileSync(indexPath+'.tmp',JSON.stringify(index,null,2));
    for(let retry=0;;retry++) {
      try {fs.renameSync(indexPath+'.tmp',indexPath);break;}
      catch(error) {if(retry>=20) throw error;Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,100);}
    }
    fs.unlinkSync(file);
    after+=compressed.length;
  }
  console.log('Compressed '+entry.parts.length+' parts');
}
console.log(JSON.stringify({before,after,saved:before-after}));
