const {createHash}=require('node:crypto');
const maps=require('./webport.json').files.filter(([name])=>/^content\/levels\/.*\.zip$/i.test(name));
async function check(){
  if (!maps.length) throw Error('No maps in manifest');
  for(const [name,size,sha] of maps){
    const url='http://localhost:8088/v1797645426/files/'+name;
    const hash=createHash('sha256');
    let bytes=0;
    for(let start=0;start<size;start+=4000000){
      const end=Math.min(start+3999999,size-1);
      const response=await fetch(url+'?bytes='+start+'-'+end);
      if(response.status!==206)throw Error(name+' HTTP '+response.status);
      for await(const chunk of response.body){hash.update(chunk);bytes+=chunk.length;}
      if(bytes!==end+1)throw Error(name+' incomplete range');
    }
    if(hash.digest('hex')!==sha)throw Error(name+' digest mismatch');
    console.log(name,bytes,'verified');
  }
  console.log('Verified all',maps.length,'level archives over localhost');
}
check().catch(error=>{console.error(error);process.exitCode=1;});
