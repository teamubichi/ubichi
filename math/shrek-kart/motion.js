import {shaders} from './shaders.js'

function compatible(a,b){
 if(!a||a===b)return false
 let scale=0,diff=0
 for(let i=0;i<12;i++){
  scale=Math.max(scale,Math.abs(b[i]))
  diff=Math.max(diff,Math.abs(a[i]-b[i]))
 }
 const move=Math.hypot(a[12]-b[12],a[13]-b[13],a[14]-b[14])
 return (move>0||diff>0)&&diff<Math.max(.01,scale*.55)&&move<Math.max(600,Math.hypot(b[12],b[13],b[14])*.25)
}
export function renderer(canvas){
 const g=canvas.getContext('webgl2',{alpha:false,antialias:true,depth:true,preserveDrawingBuffer:true})
 if(!g)throw Error('WebGL 2 unavailable')
 const program=shaders(g),objects=new Map(),locations=new Map(),pool=[[],[]]
 const location=name=>{
  if(!locations.has(name))locations.set(name,g.getUniformLocation(program,name))
  return locations.get(name)
 }
 let lastState=0,uiHistory=new Map(),history=new Map(),calls=[],retire=[],moving=0,phase=1
 const mix=new Float32Array(16)
 function pose(name,prev,now){
  const loc=location(name)
  if(!compatible(prev,now)){calls.push(()=>g.uniformMatrix4fv(loc,false,now));return}
  moving++
  calls.push(()=>{
   for(let i=0;i<16;i++)mix[i]=prev[i]+(now[i]-prev[i])*phase
   g.uniformMatrix4fv(loc,false,mix)
  })
 }
 function submit(packet,smooth){
  if(packet.state!==lastState){history.clear();uiHistory.clear();lastState=packet.state}
  for(const [fn,id] of retire){
   const obj=objects.get(id)
   if(obj)g[fn](obj)
   objects.delete(id)
  }
  retire=packet.removed
  const current=new Map(),uiCurrent=new Map(),uploads=new Map(),used=[0,0],bindings=new Map()
  let vertex=null
  let drawn=false,lastModel=null,lastBones=null,restore=null
  calls=[];moving=0
  function add(op){
   const name=op[0],a=op[1],b=op[2],c=op[3]
   switch(name){
    case 'createBuffer':case 'createTexture':
     objects.set(a,g[name]());return
    case 'bindBuffer':
     bindings.set(a,objects.get(b));return
    case 'bindTexture':{
     const tex=objects.get(b)||null
     calls.push(()=>g.bindTexture(a,tex));return
    }
    case 'bufferData':{
     let buf=bindings.get(a)
     if(c===g.STREAM_DRAW){
      const index=+(a===g.ELEMENT_ARRAY_BUFFER),i=used[index]++
      buf=pool[index][i]??=g.createBuffer()
      bindings.set(a,buf)
     }
     uploads.set(buf,b)
     g.bindBuffer(a,buf);g.bufferData(a,b,c);return
    }
    case 'vertexAttribPointer':{
     const buf=bindings.get(g.ARRAY_BUFFER)
     if(a===0)vertex={buf,size:b,type:c,stride:op[5],offset:op[6]}
     calls.push(()=>{g.bindBuffer(g.ARRAY_BUFFER,buf);g.vertexAttribPointer(a,b,c,op[4],op[5],op[6])})
     return
    }
    case 'drawElements':{
     const buf=bindings.get(g.ELEMENT_ARRAY_BUFFER)
     calls.push(()=>{g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,buf);g.drawElements(a,b,c,op[4])})
     drawn=true;if(restore){calls.push(restore);restore=null}return
    }
    case 'drawArrays':drawn=true;calls.push(()=>g.drawArrays(a,b,c));if(restore){calls.push(restore);restore=null}return
    case 'object':{
     const bones=op[4]
     if(smooth&&Math.abs(c[15]-1)<.001&&vertex?.type===g.FLOAT&&vertex.size>=2){
      const data=uploads.get(vertex.buf)
      if(data){
       let group=uiCurrent.get(a)
       if(!group)uiCurrent.set(a,group=[])
       const old=uiHistory.get(a)?.[group.length]
       const entry={...vertex,data}
       group.push(entry)
       const stride=vertex.stride||vertex.size*4,offset=vertex.offset
       if(old&&old.data.byteLength===data.byteLength&&old.stride===vertex.stride&&old.offset===offset&&stride%4===0&&data.byteLength%4===0){
        const left=new Float32Array(old.data.buffer,old.data.byteOffset,old.data.byteLength/4)
        const right=new Float32Array(data.buffer,data.byteOffset,data.byteLength/4)
        const result=new Float32Array(right)
        let valid=true,changed=false
        const dx=right[offset/4]-left[offset/4],dy=right[offset/4+1]-left[offset/4+1]
        for(let i=offset/4;i+vertex.size<=right.length;i+=stride/4){
         for(let j=0;j<vertex.size;j++){
          const delta=Math.abs(left[i+j]-right[i+j])
          if(!Number.isFinite(delta)||delta>120)valid=false
          const expected=j===0?dx:j===1?dy:0
          if(Math.abs(right[i+j]-left[i+j]-expected)>.02)valid=false
          if(delta>.001)changed=true
         }
         for(let j=vertex.size;j<stride/4&&i+j<right.length;j++)if(left[i+j]!==right[i+j])valid=false
        }
        if(valid&&changed){
         const buf=entry.buf,source=new Uint8Array(data.buffer,data.byteOffset,data.byteLength)
         restore=()=>{g.bindBuffer(g.ARRAY_BUFFER,buf);g.bufferSubData(g.ARRAY_BUFFER,0,source)}
         moving++
         calls.push(()=>{
          for(let i=offset/4;i+vertex.size<=right.length;i+=stride/4)
           for(let j=0;j<vertex.size;j++)result[i+j]=left[i+j]+(right[i+j]-left[i+j])*phase
          g.bindBuffer(g.ARRAY_BUFFER,entry.buf)
          g.bufferSubData(g.ARRAY_BUFFER,0,result)
         })
        }
       }
      }
     }
     let prev
     if(smooth&&!bones&&Math.abs(c[15])<.001){
      let list=current.get(a)
      if(!list)current.set(a,list=[])
      const old=history.get(a)
      prev=old?.[list.length]
      if(prev&&prev[4]?.length!==bones?.length)prev=undefined
      list.push(op)
     }
     if(lastModel!==b){pose('model',prev?.[2],b);lastModel=b}
     if(bones){
      for(let i=0;i<bones.length;i++)if(lastBones?.[i]!==bones[i])pose('bones['+i+']',undefined,bones[i])
      lastBones=bones
     }
     return
    }
    case 'uniformMatrix4fv':{
     const loc=location(a)
     calls.push(()=>g.uniformMatrix4fv(loc,false,c));return
    }
    case 'uniform1i':case 'uniform1f':case 'uniform4fv':{
     const loc=location(a)
     calls.push(()=>g[name](loc,b));return
    }
    case 'texImage2D':case 'texSubImage2D':{
     let uploaded=false
     calls.push(()=>{if(!uploaded){g[name](...op.slice(1));uploaded=true}})
     return
    }
    default:{
     const args=op.slice(1)
     calls.push(()=>g[name](...args))
    }
   }
  }
  for(const op of packet.init)add(op)
  for(const op of packet.ops)add(op)
  history=current;uiHistory=uiCurrent
  return {moving,drawn}
 }
 function present(t){
  g.useProgram(program)
  phase=Math.max(0,Math.min(1,t))
  for(let i=0;i<calls.length;i++)calls[i]()
 }
 return {submit,present}
}
