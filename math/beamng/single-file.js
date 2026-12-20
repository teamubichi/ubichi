export async function build({entry,root,raw=root,text,makeURL}) {
  if(!WebAssembly.Suspending || !WebAssembly.promising || !Atomics.waitAsync)
    throw Error('BeamNG requires a browser with WebAssembly JSPI and Atomics.waitAsync.');
  const base=new URL('./',entry);
  const source=path=>text(new URL(path,base).href);
  const [html,helper,reader,decoder,host,...modules]=await Promise.all([
    source('play.html'),text(root+'js/threadless.js'),source('file-reader.js'),
    source('brotli/brotli_wasm.js'),source('wasm/beamng-wasm-host.js'),
    ...['wasm-worker','vfs-worker','audio-worklet','cef','webgpu'].map(name=>source('wasm/beamng-'+name+'.js'))
  ]);
  const readURL=makeURL(reader.replace('./brotli/brotli_wasm.js',makeURL(decoder)));
  const urls = new Map(['wasm-worker','vfs-worker','audio-worklet','cef','webgpu'].map((name,i)=>[name,makeURL(modules[i])]));
  const runtime=host.replace(/from "\.\/beamng-([\w-]+)\.js(?:\?[^"]+)?"/g,(_,name)=>{
    if(!urls.has(name))throw Error('Missing BeamNG module '+name);
    return 'from "'+urls.get(name)+'"';
  }).replaceAll('import.meta.url',JSON.stringify(new URL('wasm/beamng-wasm-host.js',base).href));
  const run=makeURL(runtime);
  const start=makeURL(`
    import {createReader} from "${readURL}";
    const base=new URL(${JSON.stringify(base.href)});
    const fallback=new URL(${JSON.stringify(new URL(base.href.slice(root.length),raw).href)});
    const native=window.fetch.bind(window);
    const read=createReader(base,async (input,opts)=>{
      const url=new URL(input.url||input,base);
      const response=await native(input,opts).catch(()=>null);
      if(response?.ok || fallback.href===base.href) {
        if(!response)throw Error('Could not fetch '+url.pathname);
        return response;
      }
      return native(new URL(url.href.slice(base.href.length),fallback),opts);
    });
    window.fetch=(input,init)=>{
      const req=new Request(input instanceof Request?input:new URL(input,document.baseURI),init);
      return req.url.startsWith(base.href)?read(req):native(req);
    };
    window.beamngBase=base.href; window.beamngAsset=read.uiAsset;
    import("${run}").catch(error=>{document.getElementById('stage').textContent=error.message;console.error(error)});
  `);
  return html.replace('<base href="./wasm/">','<base href="'+new URL('wasm/',base).href+'">')
    .replace(/<script data-cooperative64 src="[^"]*"><\/script>/,'')
    .replace(/<script type="module" src="\.\/beamng-wasm-host[^"]*"><\/script>/,
      '<script data-cooperative64 src="'+makeURL(helper)+'"></script><script type="module" src="'+start+'"></script>');
}
