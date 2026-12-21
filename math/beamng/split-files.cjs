const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = __dirname;
const partSize = 20000000;
const indexFile = path.join(root,'parts-index.json');
const index = fs.existsSync(indexFile) ? JSON.parse(fs.readFileSync(indexFile)) : {};
const archives = new Map(require('./webport.json').files.filter(([name])=>name.endsWith('.zip'))
  .map(([name,size,hash])=>['assets/'+hash.slice(0,32)+'.bin',hash]));
function walk(dir) {
  for (const item of fs.readdirSync(dir,{withFileTypes:true})) {
    const file = path.join(dir,item.name);
    if (item.isDirectory()) { if (!item.name.endsWith('.parts')) walk(file); continue; }
    const size = fs.statSync(file).size;
    const relative = path.relative(root,file).split(path.sep).join('/');
    if (size <= 100000000 && !(archives.has(relative) && size > partSize)) continue;
    if (index[relative]) throw Error('Already indexed: '+relative);
    const folder = file + '.parts';
    fs.mkdirSync(folder,{recursive:true});
    const source = fs.openSync(file,'r');
    const originalHash = crypto.createHash('sha256');
    const verifyHash = crypto.createHash('sha256');
    const parts = [];
    try {
      for (let offset=0,number=0; offset<size; number++) {
        const buffer = Buffer.allocUnsafe(Math.min(partSize,size-offset));
        let filled=0;
        while(filled<buffer.length) {
          const count=fs.readSync(source,buffer,filled,buffer.length-filled,offset+filled);
          if (!count) throw new Error('Unexpected end of '+relative);
          filled+=count;
        }
        originalHash.update(buffer);
        const part = relative+'.parts/'+String(number).padStart(5,'0')+'.bin';
        fs.writeFileSync(path.join(root,part),buffer);
        verifyHash.update(fs.readFileSync(path.join(root,part)));
        parts.push(part);
        offset+=buffer.length;
      }
    } finally { fs.closeSync(source); }
    const hash = originalHash.digest('hex');
    if (archives.has(relative) && hash!==archives.get(relative)) throw Error('Manifest mismatch: '+relative);
    if(hash!==verifyHash.digest('hex')) throw new Error('Part verification failed '+relative);
    index[relative]={size,partSize,parts,sha256:hash};
    fs.writeFileSync(indexFile+'.tmp',JSON.stringify(index,null,2));
    fs.renameSync(indexFile+'.tmp',indexFile);
    fs.unlinkSync(file);
    console.log(relative+' -> '+parts.length+' verified parts');
  }
}
walk(root);
