const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const zlib=require('node:zlib');
const root=__dirname;
const index=JSON.parse(fs.readFileSync(path.join(root,'parts-index.json')));
(async()=>{
  let checked=0;
  for(const [name,entry] of Object.entries(index)) {
    console.log('Checking '+name);
    const readPart=p=>{const bytes=fs.readFileSync(path.join(root,p));return entry.encodings?.[p]==='br'?zlib.brotliDecompressSync(bytes):bytes;};
    assert.equal(entry.parts.reduce((n,p)=>n+readPart(p).length,0),entry.size);
    for(const part of entry.parts) assert.ok(fs.statSync(path.join(root,part)).size<=20000000);
    for(const [start,end] of [[entry.partSize-16,entry.partSize+15],[entry.size-16,entry.size-1]]) {
      const response=await fetch('http://localhost:8088/'+name+'?bytes='+start+'-'+end,{headers:{Connection:'close'}});
      assert.equal(response.status,206,name);
      const actual=Buffer.from(await response.arrayBuffer());
      const expected=[];
      for(let offset=start;offset<=end;) {
        const number=Math.floor(offset/entry.partSize);
        const count=Math.min(end-offset+1,entry.partSize-offset%entry.partSize);
        const bytes=readPart(entry.parts[number]).subarray(offset%entry.partSize,offset%entry.partSize+count);
        expected.push(bytes);offset+=count;
      }
      assert.deepEqual(actual,Buffer.concat(expected),name);
    }
    checked++;
  }
  console.log('Verified boundary and final-byte HTTP ranges for '+checked+' split files');
})().catch(error=>{console.error(error);process.exitCode=1;});
