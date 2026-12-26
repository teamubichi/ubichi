export async function build({entry,root,raw=root,text,makeURL}){
 const base=new URL('./',entry).href,path=base.slice(root.length);
 const [html,page,worker,engine,status,audio,pack]=await Promise.all([base+'play.html',root+'js/lifted.js',root+'js/lifted-worker.js',base+'engine.js',root+'js/status.js',root+'js/audio.js',base+'pack.js'].map(text));
 const statusCode=status.replaceAll('document.currentScript.src',JSON.stringify(root+'js/status.js')).replaceAll(', location.origin)',', location.origin==="file://"||location.origin==="null"?"*":location.origin)');
 const audioCode=audio.replace('event.origin === location.origin',"(event.origin===location.origin || (event.origin==='null' && location.origin==='file://'))");
 const urls={'lifted-worker.js':makeURL(worker),'engine.js':makeURL(engine)};
 const setup=makeURL('window.portScriptURLs='+JSON.stringify(urls)+';window.liftedBases='+JSON.stringify([new URL(path,raw).href]));
 return html.replace('<head>','<head><base href="'+base+'"><script src="'+setup+'"></script>')
  .replace('src="../../js/status.js"','src="'+makeURL(statusCode)+'"').replace('src="../../js/audio.js"','src="'+makeURL(audioCode)+'"').replace('src="pack.js"','src="'+makeURL(pack)+'"').replace('src="../../js/lifted.js"','src="'+makeURL(page)+'"');
}
