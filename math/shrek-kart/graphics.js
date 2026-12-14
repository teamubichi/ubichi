import {pvrtc} from './pvrtc.js'
import {toF} from './runtime.js'
const identity=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])
function product(a,b){
 const m=new Float32Array(16)
 for(let j=0;j<16;j+=4)for(let i=0;i<4;i++)m[i+j]=a[i]*b[j]+a[i+4]*b[j+1]+a[i+8]*b[j+2]+a[i+12]*b[j+3]
 return m
}
export function encoder(){
 const g=stream(),prog=null
 const loc={},last={},attributes=[],boneNames=Array.from({length:32},(_,k)=>"bones["+k+"]");let scratch=new Float32Array(4096);const u=n=>loc[n]??=g.getUniformLocation(prog,n),one=(n,x)=>{if(last[n]!==x){last[n]=x;g.uniform1i(u(n),x)}},val=(n,x)=>{if(last[n]!==x){last[n]=x;g.uniform1f(u(n),x)}},vec=(n,x)=>g.uniform4fv(u(n),x),mat=(n,x)=>{if(last[n]!==x){last[n]=x;g.uniformMatrix4fv(u(n),false,x)}}
 one('image',0);one('image2',1);val('farFog',1);val('density',1);vec('ambient',[.2,.2,.2,1]);vec('diffuse',[.8,.8,.8,1]);vec('lightPos',[0,0,1,0]);vec('lightColor',[1,1,1,1])
 let unit=0,client=0,mode=0x1700,palette=0,alpha=519,draws=0,serial=1,clearCount=0,align=4;
 const textureIds=[]
 const decoded=new Map();let decodedBytes=0
 const stacks={},caps=new Set(),enabled=new Set(),arrays={},buffers=new Map(),textures=new Map(),bindings={},texOn=[],env=[],seen=new Set(),strings={}
 const key=()=>mode===0x1702?mode+unit:mode===0x8840?mode+palette:mode
 const stack=(k=key())=>stacks[k]??=[identity()],matrix=k=>stack(k).at(-1)
 const load=m=>{let s=stack();s[s.length-1]=m},mul=m=>load(product(matrix(),m))
 const slot=x=>({32884:0,32886:1,32888:client?4:2,32885:3,34477:5,34884:6})[x]
 const tmp=Array.from({length:8},()=>g.createBuffer())
 const width=t=>t===5120||t===5121?1:t===5122||t===5123?2:4
 g.vertexAttrib4f(1,1,1,1,1);g.vertexAttrib3f(3,0,0,1)
 function dispatch(name,{mem,arg:A,get,put,str,string,view}){
  let a=A(0),b=A(1),c=A(2),d=A(3),e=A(4),f=A(5),h=A(6),i=A(7),j=A(8)
  const F=k=>toF(A(k)),floats=(p,n)=>new Float32Array(mem.buffer,mem.byteOffset+p,n)
  const pointer=(s,n,t,stride,p)=>{
   const old=arrays[s],id=bindings[34962]||0
   if(!old||old.n!==n||old.t!==t||old.stride!==stride||old.p!==p||old.id!==id)arrays[s]={n,t,stride,p,id}
  }
  switch(name){
   case 'glEnable':case 'glDisable':{
    let on=name==='glEnable'
    if(a===3553){texOn[unit]=on;break}
    if(on)caps.add(a);else caps.delete(a)
    if([2884,2929,2960,3024,3042,3089,32823,32926,32928].includes(a))on?g.enable(a):g.disable(a)
    break}
   case 'glIsEnabled':return +(a===3553?!!texOn[unit]:caps.has(a))
   case 'glGetError':return 0
   case 'glGetString':return strings[a]??=string(({7936:'WebGL',7937:'WebGL 2',7938:'OpenGL ES-CM 1.1',7939:'GL_IMG_texture_compression_pvrtc GL_OES_matrix_palette GL_OES_vertex_buffer_object GL_OES_texture_npot'})[a]||'')
   case 'glGetIntegerv':{
    let x=({0x8862:32,0x86a2:0,0x84e2:2,0x8842:32,0x0d31:8,0x0d32:6})[a]??0
    if(ArrayBuffer.isView(x))x.forEach((v,k)=>put(b+4*k,v));else put(b,x||0);break}
   case 'glGetFloatv':if(a>=0xba6&&a<=0xba8)floats(b,16).set(matrix(a-0xba6+0x1700));else throw Error('glGetFloatv '+a);break
   case 'glViewport':g.viewport(a|0,b|0,c,d);break
   case 'glScissor':g.scissor(a|0,b|0,c,d);break
   case 'glClearColor':g.clearColor(F(0),F(1),F(2),F(3));break
   case 'glClearDepthf':g.clearDepth(F(0));break
   case 'glClear':g.clear(a);clearCount++;break
   case 'glDepthMask':g.depthMask(!!a);break
   case 'glColorMask':g.colorMask(!!a,!!b,!!c,!!d);break
   case 'glDepthFunc':g.depthFunc(a);break
   case 'glAlphaFunc':alpha=a;val('ref',F(1));break
   case 'glBlendFunc':g.blendFunc(a,b);break
   case 'glFrontFace':g.frontFace(a);break
   case 'glCullFace':g.cullFace(a);break
   case 'glColor4ub':g.vertexAttrib4f(1,a/255,b/255,c/255,d/255);break
   case 'glColor4f':g.vertexAttrib4f(1,F(0),F(1),F(2),F(3));break
   case 'glMatrixMode':mode=a;break
   case 'glCurrentPaletteMatrixOES':palette=a;break
   case 'glLoadIdentity':load(identity());break
   case 'glLoadMatrixf':load(floats(a,16).slice());break
   case 'glPushMatrix':stack().push(matrix().slice());break
   case 'glPopMatrix':if(stack().length>1)stack().pop();break
   case 'glTranslatef':{let m=identity();m.set([F(0),F(1),F(2)],12);mul(m);break}
   case 'glScalef':{let m=identity();m[0]=F(0);m[5]=F(1);m[10]=F(2);mul(m);break}
   case 'glRotatef':{
    let angle=F(0)*Math.PI/180,x=F(1),y=F(2),z=F(3),len=Math.hypot(x,y,z);if(!len)break
    x/=len;y/=len;z/=len;let s=Math.sin(angle),c=Math.cos(angle),t=1-c
    mul([x*x*t+c,y*x*t+z*s,z*x*t-y*s,0,x*y*t-z*s,y*y*t+c,z*y*t+x*s,0,x*z*t+y*s,y*z*t-x*s,z*z*t+c,0,0,0,0,1]);break}
   case 'glOrthox':case 'glFrustumf':{
    const ortho=name==='glOrthox',[l,r,b,t,n,f]=Array.from({length:6},(_,k)=>ortho?(A(k)|0)/65536:F(k)),x=r-l,y=t-b,z=f-n
    mul(ortho?[2/x,0,0,0,0,2/y,0,0,0,0,-2/z,0,-(r+l)/x,-(t+b)/y,-(f+n)/z,1]:
     [2*n/x,0,0,0,0,2*n/y,0,0,(r+l)/x,(t+b)/y,-(f+n)/z,-1,0,0,-2*f*n/z,0]);break}
   case 'glFogfv':if(a===2918)vec('fogColor',floats(b,4));break
   case 'glFogf':if(a===2917)one('fogMode',F(1));else if(a>=2914&&a<=2916)val(['density','nearFog','farFog'][a-2914],F(1));break
   case 'glLightfv':if(a===16384&&[4609,4611].includes(b))vec(b===4611?'lightPos':'lightColor',floats(c,4));break
   case 'glLightModelfv':if(a===2899)vec('ambient',floats(b,4));break
   case 'glMaterialfv':if(b===4609||b===5634)vec('diffuse',floats(c,4));break
   case 'glMaterialf':case 'glLightf':break
   case 'glGenTextures':case 'glGenBuffers':{
    for(let k=0;k<a;k++){let id=serial++;put(b+4*k,id);if(name==='glGenTextures')textures.set(id,g.createTexture());else buffers.set(id,{gpu:g.createBuffer()})}break}
   case 'glDeleteTextures':case 'glDeleteBuffers':{
    for(let k=0;k<a;k++){let id=get(b+4*k);if(name==='glDeleteTextures'){g.deleteTexture(textures.get(id));textures.delete(id)}else {const record=buffers.get(id);if(record?.converted)for(const cached of record.converted.values())g.deleteBuffer(cached.converted);g.deleteBuffer(record?.gpu);buffers.delete(id)}}break}
   case 'glActiveTexture':unit=a-33984;g.activeTexture(a);break
   case 'glClientActiveTexture':client=a-33984;break
   case 'glBindTexture':textureIds[unit]=b;if(!textures.has(b))textures.set(b,g.createTexture());g.bindTexture(a,textures.get(b));break
   case 'glTexParameteri':case 'glTexParameterx':case 'glTexParameterf':if([10240,10241,10242,10243].includes(b))g.texParameteri(a,b,name==='glTexParameterf'?F(2):c);break
   case 'glPixelStorei':if(a===3317)align=b;g.pixelStorei(a,b);break
   case 'glTexImage2D':case 'glTexSubImage2D':{
    const sub=name==='glTexSubImage2D',w=sub?e:d,ht=sub?f:e,bytes=i===5121?({6406:1,6407:3,6408:4,6409:1,6410:2})[h]:2
    if(!bytes)throw Error('Texture format '+h)
    let size=(ht-1)*Math.ceil(w*bytes/align)*align+w*bytes
    let data=j?(i===5121?mem.subarray(j,j+size):new Uint16Array(mem.buffer,mem.byteOffset+j,size/2)):null
    if(sub)g.texSubImage2D(a,b,c,d,w,ht,h,i,data);else g.texImage2D(a,b,h,w,ht,0,h,i,data)
    break}
   case 'glCompressedTexImage2D':
    if(c>=0x8c00&&c<=0x8c03){
     const source=mem.subarray(i,i+h)
     let hash=2166136261
     for(let k=0;k<source.length;k++)hash=Math.imul(hash^source[k],16777619)
     const key=[d,e,c,h,hash>>>0].join('/')
     let cached=decoded.get(key)
     if(cached&&(cached.source.length!==source.length||!cached.source.every((v,k)=>v===source[k])))cached=null
     if(!cached){
      const pixels=pvrtc(view,i,d,e,c)
      const cost=pixels.byteLength+source.byteLength
      if(cost<=33554432){
       while(decodedBytes+cost>33554432&&decoded.size){
        const oldest=decoded.keys().next().value,entry=decoded.get(oldest)
        decodedBytes-=entry.cost;decoded.delete(oldest)
       }
       cached={source:source.slice(),pixels,cost};decoded.set(key,cached);decodedBytes+=cost
      }else cached={pixels}
     }else{decoded.delete(key);decoded.set(key,cached)}
     g.texImage2D(a,b,g.RGBA,d,e,0,g.RGBA,g.UNSIGNED_BYTE,cached.pixels);break
    }
    throw Error('Compressed GL texture format 0x'+c.toString(16))
   case 'glTexEnvi':case 'glTexEnvf':if(b===8704)env[unit]=name.endsWith('f')?F(2):c;break
   case 'glTexEnvfv':if(b===8705)vec('constantColor',floats(c,4));break
   case 'glGetTexEnviv':put(c,env[unit]||8448);break
   case 'glBindBuffer':bindings[a]=b;break
   case 'glBufferData':{const buf=buffers.get(bindings[a]);g.bindBuffer(a,buf.gpu);buf.version=(buf.version||0)+1;buf.data=mem.slice(c,c+b);buf.ranges=new Map();buf.view=null;g.bufferData(a,buf.data,d);break}
   case 'glVertexPointer':pointer(0,a,b,c,d);break
   case 'glColorPointer':pointer(1,a,b,c,d);break
   case 'glTexCoordPointer':pointer(client?4:2,a,b,c,d);break
   case 'glNormalPointer':pointer(3,3,a,b,c);break
   case 'glWeightPointerOES':pointer(5,a,b,c,d);break
   case 'glMatrixIndexPointerOES':pointer(6,a,b,c,d);break
   case 'glEnableClientState':if(slot(a)!=null)enabled.add(slot(a));break
   case 'glDisableClientState':enabled.delete(slot(a));break
   case 'glDrawArrays':case 'glDrawElements':{
    const els=name==='glDrawElements';let count=els?b:c;if(!count)break
    let end=b+c,offset=0;
    if(els){
     const buf=buffers.get(bindings[34963]),data=buf?.data||mem
     const range=d+':'+b+':'+c
     end=buf?.ranges.get(range)
     g.bindBuffer(34963,buf?.gpu||tmp[7])
     if(end===undefined){
      const indices=new (c===5123?Uint16Array:c===5125?Uint32Array:Uint8Array)(data.buffer,data.byteOffset+d,b)
      end=0
      for(let k=0;k<b;k++)if(indices[k]>=end)end=indices[k]+1
      if(buf){
       if(buf.ranges.size<512)buf.ranges.set(range,end)
      }else g.bufferData(34963,indices,g.STREAM_DRAW)
     }
     if(buf)offset=d
    }
    for(let k=0;k<7;k++){
     const ar=arrays[k]
     if(!enabled.has(k)||!ar){if(attributes[k]){g.disableVertexAttribArray(k);attributes[k]=null}continue}
     let {n,t,stride,p,id}=ar;const buf=buffers.get(id),data=buf?.data||mem
     let bytes=n*width(t),step=stride||bytes,off=0
     if(t===5132){
      const conversionKey=[n,t,stride,p].join('/')
      if(buf){
       buf.converted??=new Map()
       const cached=buf.converted.get(conversionKey)
       if(cached)Object.assign(ar,cached)
      }
      if(buf&&ar.converted&&ar.version===buf.version&&ar.capacity>=end){
       g.bindBuffer(34962,ar.converted)
       g.vertexAttribPointer(k,4,5126,k===1||k===3,0,0)
       if(!attributes[k])g.enableVertexAttribArray(k)
       attributes[k]=ar
       continue
      }
      if(end*4>scratch.length)scratch=new Float32Array(2**Math.ceil(Math.log2(end*4)))
      const arr=scratch,v=buf?(buf.view??=new DataView(data.buffer,data.byteOffset)):view
      if(n<4){
       arr.fill(0,0,end*4)
       if(k===0||k===1||k===2||k===4)for(let x=0;x<end;x++)arr[x*4+3]=1
      }
      for(let x=0;x<end;x++)for(let l=0;l<n;l++){const q=p+x*step+l*width(t);arr[x*4+l]=t===5132?v.getInt32(q,true)/65536:t===5126?v.getFloat32(q,true):data[q]}
      if(buf){
       ar.converted??=g.createBuffer()
       ar.version=buf.version;ar.capacity=end
       buf.converted.set(conversionKey,{converted:ar.converted,version:ar.version,capacity:end})
       g.bindBuffer(34962,ar.converted);g.bufferData(34962,arr,35044,0,end*4)
      }else{
       g.bindBuffer(34962,tmp[k]);g.bufferData(34962,arr,g.STREAM_DRAW,0,end*4)
      }
      n=4;t=5126;stride=0
     }else if(buf){if(attributes[k]===ar&&ar.gpu===buf.gpu)continue;ar.gpu=buf.gpu;g.bindBuffer(34962,buf.gpu);off=p}
     else{g.bindBuffer(34962,tmp[k]);g.bufferData(34962,mem,g.STREAM_DRAW,p,(end-1)*step+bytes)}
     g.vertexAttribPointer(k,n,t,k===1||k===3,stride,off);if(!attributes[k])g.enableVertexAttribArray(k);attributes[k]=ar
    }
    const transform=matrix(5888),projection=matrix(5889)
    const pos=arrays[0]
    const skin=caps.has(34880)&&enabled.has(5)
    const tag=[pos?.id||0,pos?.id?pos.p:count,textureIds[0],a,+skin,skin?count:0,skin?d:0,skin?arrays[6]?.p:0].join('/')
    g.object(tag,transform,projection,skin?boneNames.map((_,k)=>matrix(34880+k)):null)
    mat('projection',projection);mat('texMat',matrix(5890));mat('texMat2',matrix(5891))
    one('skin',+skin)

    one('useTex',+!!texOn[0]);one('useTex2',+!!texOn[1]);one('env',env[0]||8448);one('env2',env[1]||8448)
    one('alphaFunc',caps.has(3008)?alpha:519);one('lighting',+caps.has(2896));one('fog',+caps.has(2912))
    if(els)g.drawElements(a,b,c,offset);else g.drawArrays(a,b,c)
    draws++
    break}
   case 'glFinish':break
   default:throw Error('Unsupported graphics call '+name)
  }
  return 0
 }
 function begin(){
  g.begin()
  for(let i=0;i<7;i++){
   g.disableVertexAttribArray(i)
   attributes[i]=null
  }
  last.model=null
 }
 return {dispatch,begin,finish:g.finish,get draws(){return draws},get clears(){return clearCount}}
}
function stream(){
 let id=0,unit=33984,ops=[],init=[],transfer=[],removed=[]
 const state=new Map(),bound=new Map()
 for(const cap of [2884,2929,2960,3024,3042,3089,32823,32926,32928])state.set('c'+cap,[cap===3024?'enable':'disable',cap])
 const g={STREAM_DRAW:35040,RGBA:6408,UNSIGNED_BYTE:5121,
  getUniformLocation:(_,key)=>key,
  begin(){
   init=[...state.values()]
   for(const [slot,tex] of bound)init.push(['activeTexture',slot],tex)
   init.push(['activeTexture',unit])
  },
  finish(){
   const result={packet:{init,ops,removed},transfer}
   init=[];ops=[];removed=[];transfer=[]
   return result
  },
  activeTexture(n){unit=n;ops.push(['activeTexture',n])},
  bindTexture(target,tex){
   const op=['bindTexture',target,tex]
   bound.set(unit,op);ops.push(op)
  },
  object(tag,m,p,bones){ops.push(['object',tag,m,p,bones])},
  bufferData(target,data,usage,start=0,length=data.length-start){
   const copy=data.slice(start,start+length)
   transfer.push(copy.buffer)
   ops.push(['bufferData',target,copy,usage])
  }
 }
 for(const type of ['Texture','Buffer']){
  g['create'+type]=()=>{ops.push(['create'+type,++id]);return id}
  g['delete'+type]=n=>{
   if(type==='Texture')for(const [slot,tex] of bound)if(tex[2]===n)bound.delete(slot)
   removed.push(['delete'+type,n])
  }
 }
 for(const name of ['texImage2D','texSubImage2D'])g[name]=(...args)=>{
  const source=args.at(-1)
  if(source){const copy=source.slice();transfer.push(copy.buffer);args[args.length-1]=copy}
  ops.push([name,...args])
 }
 for(const name of ['bindBuffer','vertexAttribPointer','enableVertexAttribArray','disableVertexAttribArray','clear','drawElements','drawArrays','texParameteri','pixelStorei'])
  g[name]=(...args)=>ops.push([name,...args])
 for(const name of ['enable','disable','clearColor','clearDepth','depthMask','depthFunc','colorMask','viewport','scissor','blendFunc','frontFace','cullFace','uniform1f','uniform1i','uniform4fv','uniformMatrix4fv','vertexAttrib3f','vertexAttrib4f']){
  g[name]=(...args)=>{
   if(name==='uniform4fv'&&ArrayBuffer.isView(args[1]))args[1]=args[1].slice()
   const key=name.startsWith('uniform')?'u'+args[0]:name.startsWith('vertex')?'v'+args[0]:name==='enable'||name==='disable'?'c'+args[0]:name
   const op=[name,...args]
   state.set(key,op);ops.push(op)
  }
 }
 return g
}
