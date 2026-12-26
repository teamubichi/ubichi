export async function build({entry,root,raw=root,text,makeURL}){
 const base=new URL('./',entry).href,path=base.slice(root.length);
 const [html,files,status,audio,pack]=await Promise.all([base+'play.html',base+'files.js',root+'js/status.js',root+'js/audio.js',base+'pack.js'].map(text));
 const statusCode=status.replaceAll('document.currentScript.src',()=>JSON.stringify(root+'js/status.js')).replaceAll(', location.origin)',()=>', location.origin==="file://"||location.origin==="null"?"*":location.origin)');
 const audioCode=audio.replace('event.origin === location.origin',()=>"(event.origin===location.origin || (event.origin==='null' && location.origin==='file://'))");
 const setup=makeURL('window.portBases='+JSON.stringify([...new Set([base,new URL(path,raw).href])])+';');
 const swap=(page,from,to)=>page.replace(from,()=>to);
 let page=swap(html,'<head>','<head><base href="'+base+'"><script src="'+setup+'"></script>');
 for(const [name,code] of [['../../js/status.js',statusCode],['../../js/audio.js',audioCode],['pack.js',pack],['files.js',files]])page=swap(page,'src="'+name+'"','src="'+makeURL(code)+'"');
 return page;
}
