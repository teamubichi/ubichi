const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const decodedParts=new Map();
let decodeQueue=Promise.resolve();
function decodePart(file) {
  if(decodedParts.has(file)) {
    const cached=decodedParts.get(file);
    decodedParts.delete(file);decodedParts.set(file,cached);
    return cached;
  }
  const task=decodeQueue.then(async()=>zlib.brotliDecompressSync(await fs.promises.readFile(file)));
  decodeQueue=task.then(()=>{},()=>{});
  decodedParts.set(file,task);
  task.catch(()=>decodedParts.delete(file));
  while(decodedParts.size>2) decodedParts.delete(decodedParts.keys().next().value);
  return task;
}
const root = __dirname;
const splitIndex = fs.existsSync(path.join(root,'parts-index.json')) ? JSON.parse(fs.readFileSync(path.join(root,'parts-index.json'))) : {};
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'webport.json')));
const routes = new Map(manifest.files.map(([name, size, hash]) => [name, `assets/${hash.slice(0,32)}.bin`]));
const lowerRoutes = new Map([...routes].map(([name,file])=>[name.toLowerCase(),file]));
const types = {'.webp':'image/webp','.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff':'font/woff','.woff2':'font/woff2'};
http.createServer((req,res) => {
  try {
    const url = new URL(req.url,'http://localhost');
    if(url.pathname==='/__beamng-render-diagnostic' && req.method==='POST') {
      let data='';
      req.on('data',chunk=>{data+=chunk;if(data.length>8192)req.destroy();});
      req.on('end',()=>{
        try {const diagnostic=JSON.parse(data);fs.appendFileSync(path.join(root,'render-diagnostics.jsonl'),JSON.stringify({time:new Date().toISOString(),...diagnostic})+'\n');res.writeHead(204);res.end();}
        catch{res.writeHead(400);res.end();}
      });
      return;
    }
    let name = decodeURIComponent(url.pathname).slice(1), logical = name;
    if (name.startsWith('math/beamng/')) name = name.slice('math/beamng/'.length);
    logical = name;
    if (['ubichi.html','app.html','index.html','favicon.ico','manifest.json'].includes(name) || /^(?:js|css|json|assets)\//.test(name) && !fs.existsSync(path.join(root,name)) && !splitIndex[name]) {
      const siteRoot=path.resolve(root,'../..');
      const siteFile=path.resolve(siteRoot,name);
      if (!siteFile.startsWith(siteRoot+path.sep)) { res.writeHead(403); return res.end(); }
      if (fs.existsSync(siteFile) && fs.statSync(siteFile).isFile()) {
        res.writeHead(200,{'Content-Type':types[path.extname(name)] || 'application/octet-stream','Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'});
        return fs.createReadStream(siteFile).pipe(res);
      }
    }
    if (!name || name === 'wasm/index.html') { res.writeHead(302,{Location:'/ubichi.html?game=beamng'}); return res.end(); }
    if (/^v\d+\/units\//.test(name)) name = name.replace(/^v\d+\//,'');
    let match = name.match(/^(?:v\d+\/)?beamng-ui\/(.*)$/);
    if (match) {
      const tail = match[1];
      logical = tail.startsWith('vfs/') ? tail.slice(4) : `ui/${tail}`;
      name = fs.existsSync(path.join(root,'beamng-ui',tail)) ? `beamng-ui/${tail}` : (lowerRoutes.get(logical.toLowerCase()) || name);
    } else if ((match = name.match(/^v\d+\/files\/(.*)$/))) { logical = match[1]; name = routes.get(logical) || lowerRoutes.get(logical.toLowerCase()) || name; }
    else if (lowerRoutes.has(name.toLowerCase())) name = lowerRoutes.get(name.toLowerCase());
    const file = path.resolve(root,name);
    if (!file.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
    const split = splitIndex[path.relative(root,file).split(path.sep).join('/')];
    const serve = (err,stat) => {
      if (err || !stat.isFile()) { console.log('404',url.pathname); res.writeHead(404); return res.end(); }
      let start = 0, end = stat.size-1, status = 200;
      const headers = {'Content-Type':types[path.extname(logical)] || 'application/octet-stream','Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp','Cross-Origin-Resource-Policy':'cross-origin','Access-Control-Allow-Origin':'*','Accept-Ranges':'bytes'};
      const range = url.searchParams.get('bytes') || (req.headers.range || '').replace(/^bytes=/,'');
      const parts = range.match(/^(\d+)-(\d*)$/);
      if (parts) {
        start = Number(parts[1]); end = parts[2] ? Math.min(end,Number(parts[2])) : end;
        if (start > end) { res.writeHead(416); return res.end(); }
        status = 206; headers['Content-Range'] = `bytes ${start}-${end}/${stat.size}`;
      }
      headers['Content-Length'] = end-start+1;
      res.writeHead(status,headers);
      if (req.method === 'HEAD' || !stat.size) return res.end();
      if (split) {
        let position=start;
        const next = () => {
          if (position>end || res.destroyed) return res.end();
          const partNumber=Math.floor(position/split.partSize);
          const partStart=position%split.partSize;
          const partEnd=Math.min(split.partSize-1,end-partNumber*split.partSize,split.size-1-partNumber*split.partSize);
          const part=split.parts[partNumber];
          if(split.encodings?.[part]==='br') {
            return decodePart(path.join(root,part)).then(raw=>{
                position=partNumber*split.partSize+partEnd+1;
                if(res.destroyed) return;
                if(res.write(raw.subarray(partStart,partEnd+1))) next();
                else res.once('drain',next);
            }).catch(error=>{console.error('Part read failed',part,error);res.destroy(error);});
          }
          const stream=fs.createReadStream(path.join(root,part),{start:partStart,end:partEnd,highWaterMark:65536});
          const cancel=()=>stream.destroy();
          res.once('close',cancel);
          stream.once('error',()=>res.destroy());
          stream.once('end',()=>{res.removeListener('close',cancel);position=partNumber*split.partSize+partEnd+1;next();});
          stream.pipe(res,{end:false});
        };
        return next();
      }
      const stream = fs.createReadStream(file,{start,end,highWaterMark:65536});
      stream.on('error',()=>res.destroy());
      res.on('close',()=>stream.destroy());
      stream.pipe(res);
    };
    if (split) serve(null,{size:split.size,isFile:()=>true}); else fs.stat(file,serve);
  } catch { res.writeHead(400); res.end(); }
}).listen(8088,'localhost',launch).on('error',async error=>{
  if(error.code==='EADDRINUSE' && process.argv.includes('--open')){
    const page=await fetch('http://localhost:8088/play.html').catch(()=>null);
    if(page?.ok && await page.text()===fs.readFileSync(path.join(__dirname,'play.html'),'utf8')) return launch();
  }
  throw error;
});
function launch(){
  const url='http://localhost:8088/ubichi.html?game=beamng';
  console.log(url);
  if(process.platform==='win32' && process.argv.includes('--open')){
    require('node:child_process').execFile('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true});
  }
}
