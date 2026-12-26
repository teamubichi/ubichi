window.azahar=(()=>{
 const WIDE=1024,LUT=0x8c2a,views=new WeakMap,plans=new WeakMap;
 let gl;
 function translate(source,fragment){
  const slots={},blocks={},places={},buffers=[];
  source=straighten(source).replace(/#version\s+3[12]0\s+es/,'').replace(/^\s*#extension.*$/gm,'').replace(/^\s*precision\s+\w+\s+(samplerBuffer|uimage2D|image2D|\w*[iu]mage\w*)\s*;\s*$/gm,'');
  source=source.replace(/out\s+gl_PerVertex\s*\{[^}]*\}\s*;/g,'').replace(/^\s*#define\s+UNIFORM\(n\).*$/gm,'').replace(/UNIFORM\((\d+)\)/g,'layout(location=$1) uniform');
  source=source.replace(/layout\s*\(([^)]*)\)\s*(uniform|in|out|flat\s+in|flat\s+out|smooth\s+in|smooth\s+out|noperspective\s+in|noperspective\s+out)\b([^;{]*)/g,(whole,list,kind,rest)=>{
   const items=Object.fromEntries(list.split(',').map(part=>part.split('=').map(text=>text.trim())));
   const name=/(\w+)\s*(\[[^\]]*\])?\s*$/.exec(rest)?.[1];
   if(kind==='uniform'){
    if('std140'in items){if(items.binding)blocks[name]=+items.binding;return'layout(std140) uniform'+rest}
    if(items.location)places[items.location]=name;
    if(items.binding)slots[name]=+items.binding;
    return'uniform'+rest;
   }
   const keep=items.location&&(kind==='in'&&!fragment||kind==='out'&&fragment);
   return(items.location?`layout(location=${items.location}) `:'')+kind+rest;
  });
  source=source.replace(/uniform\s+((?:highp|mediump|lowp)\s+)?samplerBuffer\s+(\w+)\s*;/g,(_,precision,name)=>{buffers.push(name);return`uniform highp sampler2D ${name};`});
  source=source.replace(/layout\(location=(\d+)\)\s*((?:flat |smooth |noperspective )?(?:in|out))\s+((?:highp |mediump |lowp )?\w+)\s+(\w+)\s*;/g,(whole,at,way,type,name)=>way.endsWith('in')&&!fragment||way.endsWith('out')&&fragment?whole:`#define ${name} varying_${at}\n${way} ${type} ${name};`);
  let extra='';
  if(!fragment&&source.includes('vs_in_typed_reg')){
   source=source.replace(/(vs_in_reg(\d+)) = vec4\((vs_in_typed_reg\2)\);/g,'$1 = unpack($3,packing[$2]);');
   extra='uniform vec3 packing[16];\nvec4 unpack(vec4 v,vec3 k){if(k.x==0.0)return v;v=floor(v*k.x+0.5);v-=step(vec4(k.y*0.5),v)*k.y;return vec4(v.xyz,k.z<4.0?1.0:v.w);}\n';
  }
  for(const name of buffers){
   let out='',at=0;
   for(const hit of source.matchAll(new RegExp('texelFetch\\s*\\(\\s*'+name+'\\s*,','g'))){
    let end=hit.index+hit[0].length,depth=1;
    const start=end;
    while(depth){const c=source[end++];if(c==='(')depth++;else if(c===')')depth--}
    out+=source.slice(at,hit.index)+`texelFetch(${name},lutAt(${source.slice(start,end-1)}),0)`;at=end;
   }
   source=out+source.slice(at);
  }
  return{source:'#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp samplerCube;precision highp sampler2DShadow;precision highp usampler2D;precision highp isampler2D;\n#define fma(a,b,c) ((a)*(b)+(c))\nivec2 lutAt(int i){return ivec2(i&1023,i>>10);}\n'+extra+source,slots,blocks,places};
 }
 function straighten(source){
  return source.replace(/    while \(true\) \{\n        switch \(jmp_to\) \{\n([\s\S]*?)        default: return false;\n        \}\n    \}\n/g,(whole,body)=>{
   const parts=body.split(/        case (\d+)u: \{\n/),jump=/^            if \((.*)\) \{\n\s*\{ jmp_to = (\d+)u; break; \}\n            \}\n/gm;
   let out='';
   for(let at=1;at<parts.length;at+=2){
    const here=+parts[at];
    let depth=0,behind=false;
    const text=parts[at+1].replace(/        \}\n$/,'').replace(jump,(_,test,target)=>{depth++;behind||=+target<=here;return`if(${test}){jmp_to=${target}u;}else{\n`});
    if(behind||/break;/.test(text))return whole;
    out+=`if(jmp_to==${here}u){\n${text}jmp_to=${parts[at+2]??0}u;\n${'}'.repeat(depth)}}\n`;
   }
   return out;
  });
 }
 function merge(vertex,geometry){
  const count=+/vec4 attributes\[(\d+)\]/.exec(geometry)[1],names=Array.from({length:count},(_,at)=>'vs_out_attr'+at);
  let body=geometry.slice(geometry.search(/\n(?:layout\([^)]*\)\s*)?out\s/),geometry.indexOf('bool AreQuaternionsOpposite'));
  body=body.replace(/^\s*layout\(triang.*$/gm,'').replace(/^\s*(?:layout\([^)]*\)\s*)?in\s+vec4\s+vs_out_attr.*$/gm,'').replace('EmitVertex();','if(normquat.w<0.0)normquat=-normquat;');
  if(vertex.includes('SanitizeVertex')||vertex.includes('uniform vs_data'))body=body.replace(/#ifdef VULKAN[\s\S]*?vec4 clip_coef;\s*\};/,'').replace(/const vec2 EPSILON_Z[\s\S]*?return vtx_pos;\s*\}/,'');
  vertex=vertex.replace(/^\s*(?:layout\s*\([^)]*\)\s*)?out\s+vec4\s+(vs_out_attr\d+)\s*;/gm,'vec4 $1;').replace(/void\s+main\s*\(\s*\)/,'void vertex_main()');
  return vertex+body+`\nvoid main(){vertex_main();Vertex vertex;vertex.attributes=vec4[${count}](${names});EmitVtx(vertex,false);}\n`;
 }
 function wrap(context){
  gl=context;
  const own=name=>gl[name].bind(gl),getShaderParameter=own('getShaderParameter'),getProgramParameter=own('getProgramParameter'),getProgramInfoLog=own('getProgramInfoLog'),realUse=own('useProgram'),shaderSource=own('shaderSource'),linkProgram=own('linkProgram'),getUniformLocation=own('getUniformLocation'),attachShader=own('attachShader'),bindTexture=own('bindTexture'),bufferSubData=own('bufferSubData'),bufferData=own('bufferData'),getParameter=own('getParameter'),texParameteri=own('texParameteri'),bindBuffer=own('bindBuffer'),isEnabled=own('isEnabled');
  const bound={},attached=new WeakMap;
  const GEOMETRY=0x8dd9;
  for(const [name,answer]of[['compileShader'],['deleteShader'],['getShaderSource',''],['isShader',true]]){const real=own(name);gl[name]=(...values)=>values.some(value=>value?.fake)?answer:real(...values)}
  const createShader=own('createShader'),merged=new Map;
  gl.createShader=kind=>{if(kind===GEOMETRY)return{fake:true};const shader=createShader(kind);shader.kind=kind;return shader};
  gl.getShaderParameter=(shader,name)=>name===gl.SHADER_TYPE?shader.kind:name===gl.COMPILE_STATUS?true:shader.fake?0:getShaderParameter(shader,name);
  const detachShader=own('detachShader');
  gl.detachShader=(program,shader)=>{if(shader.fake)return;if(program.wait)(program.later??=[]).push(shader);else detachShader(program,shader)};
  gl.getShaderInfoLog=()=>'';
  gl.shaderSource=(shader,source)=>{shader.source=source;if(shader.fake)return;const plan=translate(source,shader.kind===gl.FRAGMENT_SHADER);plans.set(shader,plan);shader.text=plan.source;shaderSource(shader,plan.source)};
  gl.attachShader=(program,shader)=>{if(shader.fake){program.geometry=shader.source;return}if(shader.kind===gl.VERTEX_SHADER)program.vertex=shader;attachShader(program,shader);if(!attached.has(program))attached.set(program,[]);attached.get(program).push(plans.get(shader))};
  const texBinding={[gl.TEXTURE_2D]:gl.TEXTURE_BINDING_2D,[gl.TEXTURE_CUBE_MAP]:gl.TEXTURE_BINDING_CUBE_MAP,[gl.TEXTURE_3D]:gl.TEXTURE_BINDING_3D,[gl.TEXTURE_2D_ARRAY]:gl.TEXTURE_BINDING_2D_ARRAY};
  const bufBinding={[gl.ARRAY_BUFFER]:gl.ARRAY_BUFFER_BINDING,[gl.UNIFORM_BUFFER]:gl.UNIFORM_BUFFER_BINDING,[gl.COPY_READ_BUFFER]:gl.COPY_READ_BUFFER_BINDING,[gl.COPY_WRITE_BUFFER]:gl.COPY_WRITE_BUFFER_BINDING,[gl.PIXEL_PACK_BUFFER]:gl.PIXEL_PACK_BUFFER_BINDING,[gl.PIXEL_UNPACK_BUFFER]:gl.PIXEL_UNPACK_BUFFER_BINDING};
  const state=new Map([[gl.ACTIVE_TEXTURE,gl.TEXTURE0],[gl.CURRENT_PROGRAM,null],[gl.UNPACK_ALIGNMENT,4],[gl.UNPACK_ROW_LENGTH,0],[gl.READ_FRAMEBUFFER_BINDING,null],[gl.DRAW_FRAMEBUFFER_BINDING,null],[gl.VERTEX_ARRAY_BINDING,null],...Object.values(bufBinding).map(name=>[name,null])]),units=[],elements=new Map,flags=new Map;
  const parallel=gl.getExtension('KHR_parallel_shader_compile'),COMPLETE=0x91b1;
  let using=null;
  const use=program=>{if(using!==program){using=program;realUse(program)}};
  const finish=(program,must)=>{
   if(!program?.wait)return true;
   if(!must&&parallel&&!getProgramParameter(program,COMPLETE))return false;
   program.wait=false;
   for(const shader of program.later??[])detachShader(program,shader);
   program.later=null;
   if(!getProgramParameter(program,gl.LINK_STATUS)){program.broken=true;console.warn(getProgramInfoLog(program));return true}
   const before=using,active=state.get(gl.CURRENT_PROGRAM);
   program.packing=getUniformLocation(program,'packing');program.packed='';
   use(program);state.set(gl.CURRENT_PROGRAM,program);
   for(const plan of attached.get(program)??[]){
    for(const name in plan?.slots){const place=gl.getUniformLocation(program,name);if(place)gl.uniform1i(place,plan.slots[name])}
    for(const at in plan?.places){const place=gl.getUniformLocation(program,plan.places[at]);if(place)(program.explicit??={})[at]=place}
    for(const name in plan?.blocks){const index=gl.getUniformBlockIndex(program,name);if(index!==gl.INVALID_INDEX)gl.uniformBlockBinding(program,index,plan.blocks[name])}
   }
   state.set(gl.CURRENT_PROGRAM,active);use(before);
   return true;
  };
  gl.settle=program=>finish(program,true);
  const current=must=>{const program=state.get(gl.CURRENT_PROGRAM);if(!finish(program,must)||program?.broken)return false;use(program);return true};
  gl.getProgramParameter=(program,name)=>name===gl.LINK_STATUS&&program.wait?true:(finish(program,true),getProgramParameter(program,name));
  gl.getProgramInfoLog=program=>program.wait?'':getProgramInfoLog(program);
  for(const name of['getUniformLocation','getUniformBlockIndex','getActiveUniform','getActiveUniformBlockParameter','getActiveUniformBlockName','getUniformIndices','getActiveUniforms','uniformBlockBinding','getUniform','getAttribLocation']){const real=own(name);gl[name]=(program,...rest)=>{finish(program,true);return real(program,...rest)}}
  for(const name in Object.getPrototypeOf(gl))if(/^uniform\d|^uniformMatrix/.test(name)){const real=own(name);gl[name]=(...values)=>{if(using!==state.get(gl.CURRENT_PROGRAM))current(true);real(...values)}}
  gl.linkProgram=program=>{
   if(program.geometry&&program.vertex){
    const key=program.vertex.source+program.geometry;
    let shader=merged.get(key);
    if(!shader){shader=gl.createShader(gl.VERTEX_SHADER);gl.shaderSource(shader,merge(program.vertex.source,program.geometry));gl.compileShader(shader);merged.set(key,shader)}
    gl.detachShader(program,program.vertex);gl.attachShader(program,shader);program.geometry=null;
   }
   linkProgram(program);
   program.wait=true;program.explicit=null;program.soft=attached.get(program)?.some(plan=>plan&&'fs_data'in plan.blocks);
   if(attached.get(program)?.some(plan=>plan&&Object.keys(plan.places).length))finish(program,true);
  };
  const unit=()=>units[state.get(gl.ACTIVE_TEXTURE)]??={};
  const note=(name,after)=>{const real=own(name);gl[name]=(...values)=>{real(...values);after(...values)}};
  note('activeTexture',value=>state.set(gl.ACTIVE_TEXTURE,value));
  gl.useProgram=program=>{state.set(gl.CURRENT_PROGRAM,program);if(!program?.wait)use(program)};
  note('pixelStorei',(name,value)=>state.set(name,value));
  note('bindVertexArray',array=>{state.set(gl.VERTEX_ARRAY_BINDING,array);dirty=true});
  note('bindFramebuffer',(target,frame)=>{if(target!==gl.DRAW_FRAMEBUFFER)state.set(gl.READ_FRAMEBUFFER_BINDING,frame);if(target!==gl.READ_FRAMEBUFFER)state.set(gl.DRAW_FRAMEBUFFER_BINDING,frame)});
  note('deleteFramebuffer',frame=>{for(const name of[gl.READ_FRAMEBUFFER_BINDING,gl.DRAW_FRAMEBUFFER_BINDING])if(state.get(name)===frame)state.set(name,null)});
  note('deleteTexture',texture=>{for(const at in units)for(const target in units[at])if(units[at][target]===texture)units[at][target]=null});
  note('deleteBuffer',buffer=>{for(const target in bufBinding)if(state.get(bufBinding[target])===buffer)state.set(bufBinding[target],null);if(elements.get(state.get(gl.VERTEX_ARRAY_BINDING))===buffer)elements.delete(state.get(gl.VERTEX_ARRAY_BINDING))});
  note('deleteVertexArray',array=>{elements.delete(array);if(state.get(gl.VERTEX_ARRAY_BINDING)===array)state.set(gl.VERTEX_ARRAY_BINDING,null)});
  for(const name of['bindBufferBase'])note(name,(target,index,buffer)=>{bound[target]=buffer;if(bufBinding[target])state.set(bufBinding[target],buffer)});
  note('enable',flag=>flags.set(flag,true));note('disable',flag=>flags.set(flag,false));
  gl.isEnabled=flag=>{if(!flags.has(flag))flags.set(flag,isEnabled(flag));return flags.get(flag)};
  gl.bindTexture=(target,texture)=>{if(target===LUT)target=gl.TEXTURE_2D;unit()[target]=texture;bindTexture(target,texture)};
  gl.bindBuffer=(target,buffer)=>{bound[target]=buffer;const at=target===LUT?gl.COPY_WRITE_BUFFER:target;if(at===gl.ELEMENT_ARRAY_BUFFER)elements.set(state.get(gl.VERTEX_ARRAY_BINDING),buffer);else if(bufBinding[at])state.set(bufBinding[at],buffer);bindBuffer(at,buffer)};
  gl.bufferData=(target,...rest)=>{
   const buffer=target===gl.ELEMENT_ARRAY_BUFFER?elements.get(state.get(gl.VERTEX_ARRAY_BINDING)):bound[target];
   if(buffer)buffer.size=typeof rest[0]==='number'?rest[0]:rest[3]||rest[0]?.byteLength||0;
   if(buffer&&typeof rest[0]==='number'&&(target===gl.ARRAY_BUFFER||target===gl.ELEMENT_ARRAY_BUFFER||target===gl.UNIFORM_BUFFER)){buffer.stream=true;buffer.chunks=[];return}
   if(target===LUT){state.set(gl.COPY_WRITE_BUFFER_BINDING,buffer);bindBuffer(gl.COPY_WRITE_BUFFER,buffer)}
   bufferData(target===LUT?gl.COPY_WRITE_BUFFER:target,...rest);
   if(buffer&&typeof rest[0]!=='number'&&rest[0]&&views.has(buffer))fill(buffer,0,rest[0],rest[2]??0,rest[3]??rest[0].byteLength);
  };
  const drawElements=own('drawElements'),drawArrays=own('drawArrays'),bindRange=own('bindBufferRange'),put=own('vertexAttribPointer'),uniform3fv=own('uniform3fv'),PACK={[gl.UNSIGNED_BYTE]:[gl.UNSIGNED_BYTE,255,0],[gl.BYTE]:[gl.UNSIGNED_BYTE,255,256],[gl.UNSIGNED_SHORT]:[gl.UNSIGNED_SHORT,65535,0],[gl.SHORT]:[gl.UNSIGNED_SHORT,65535,65536]},pointerI=own('vertexAttribIPointer'),kinds={[gl.UNSIGNED_BYTE]:Uint8Array,[gl.UNSIGNED_SHORT]:Uint16Array,[gl.UNSIGNED_INT]:Uint32Array};
  const pointer=(index,size,type,normal,stride,offset)=>{
   const pack=normal?null:PACK[type],codes=layout().codes,name=pack?type*8+size:0;
   if((codes[index]??0)!==name){codes[index]=name;dirty=true}
   if(pack)put(index,size,pack[0],true,stride,offset);else put(index,size,type,normal,stride,offset);
  };
  const unpack=()=>{
   const program=using;
   if(!program?.packing)return;
   if(dirty){const {codes,on}=layout();dirty=false;sign='';for(let i=0;i<16;i++)sign+=(on[i]&&codes[i]||0)+','}
   if(program.packed===sign)return;
   program.packed=sign;
   const values=new Float32Array(48);
   sign.split(',').forEach((code,i)=>{if(+code){const [,scale,wrap]=PACK[code>>3];values.set([scale,wrap,code&7],i*3)}});
   uniform3fv(program.packing,values);
  };
  const pools=new Map,layouts=new Map,ranges=[];
  let frame=0,stale=false,dirty=true,sign='';
  gl.nextFrame=()=>{frame++};
  const take=(target,size)=>{
   const room=1<<32-Math.clz32(Math.max(size,256)-1),key=target===gl.ELEMENT_ARRAY_BUFFER?-room:room;
   if(!pools.has(key))pools.set(key,[]);
   const pool=pools.get(key);
   let item=pool[0]?.frame<frame-1&&!pool[0].pins?pool.shift():null;
   if(!item&&pool[0]?.pins){pool.push(pool.shift());if(pool[0].frame<frame-1&&!pool[0].pins)item=pool.shift()}
   item??={buffer:gl.createBuffer(),room:0,pins:0,uses:0};
   item.frame=frame;item.uses++;pool.push(item);
   bindBuffer(target,item.buffer);
   if(!item.room){item.room=room;bufferData(target,room,gl.DYNAMIC_DRAW)}
   return item;
  };
  const layout=()=>{const array=state.get(gl.VERTEX_ARRAY_BINDING);if(!layouts.has(array))layouts.set(array,{pointers:[],on:[],codes:[]});return layouts.get(array)};
  note('enableVertexAttribArray',index=>{layout().on[index]=dirty=true});
  note('disableVertexAttribArray',index=>{layout().on[index]=false;dirty=true});
  gl.vertexAttribPointer=(index,size,type,normal,stride,offset)=>{const buffer=bound[gl.ARRAY_BUFFER];if(buffer?.stream){const wide=type===gl.FLOAT?4:type===gl.SHORT||type===gl.UNSIGNED_SHORT?2:1,odd=(stride%wide||offset%wide||stride>255)&&wide;if(odd)buffer.keep=true;layout().pointers[index]={buffer,size,type,normal,stride,offset,odd}}else{layout().pointers[index]=null;pointer(index,size,type,normal,stride,offset)}};
  gl.vertexAttribIPointer=(index,size,type,stride,offset)=>{const buffer=bound[gl.ARRAY_BUFFER];if(buffer?.stream)layout().pointers[index]={buffer,size,type,stride,offset,whole:true};else{layout().pointers[index]=null;pointerI(index,size,type,stride,offset)}};
  const chunkAt=(buffer,offset)=>{for(let i=buffer.chunks.length-1;i>=0;i--){const chunk=buffer.chunks[i];if(offset>=chunk.start&&offset<chunk.end&&chunk.item.uses===chunk.uses)return chunk}};
  const place=first=>{
   if(stale){
    stale=false;
    ranges.forEach((range,index)=>{
     if(!range?.fresh)return;
     const chunk=chunkAt(range.buffer,range.offset);
     if(!chunk){stale=true;return}
     range.fresh=false;
     if(range.item)range.item.pins--;
     range.item=chunk.item;chunk.item.pins++;
     bindRange(gl.UNIFORM_BUFFER,index,chunk.item.buffer,range.offset-chunk.start,range.size);
    });
   }
   const {pointers,on}=layout();
   let moved=false,last;
   for(let index=0;index<pointers.length;index++){
    const point=pointers[index];
    if(!point||!on[index])continue;
    const chunk=chunkAt(point.buffer,point.offset+first*point.stride);
    if(!chunk)continue;
    let offset=point.offset+first*point.stride-chunk.start;
    if(point.odd&&chunk.data){
     const step=point.odd*point.size,room=step+3&~3,total=Math.floor((chunk.data.length-offset-step)/point.stride)+1,tight=new Uint8Array(room*total);
     for(let i=0,from=offset,to=0;i<total;i++,from+=point.stride,to+=room)for(let k=0;k<step;k++)tight[to+k]=chunk.data[from+k];
     const item=take(gl.ARRAY_BUFFER,tight.length);
     bufferSubData(gl.ARRAY_BUFFER,0,tight);pointer(index,point.size,point.type,point.normal,room,0);
     last=item;point.item=null;moved=true;continue;
    }
    moved=true;
    if(point.item===chunk.item&&point.at===offset)continue;
    point.item=chunk.item;point.at=offset;
    if(last!==chunk.item)bindBuffer(gl.ARRAY_BUFFER,(last=chunk.item).buffer);
    if(point.whole)pointerI(index,point.size,point.type,point.stride,offset);else pointer(index,point.size,point.type,point.normal,point.stride,offset);
   }
   if(last)bindBuffer(gl.ARRAY_BUFFER,bound[gl.ARRAY_BUFFER]??null);
   unpack();
   return moved?0:first;
  };
  gl.drawArrays=(mode,first,count)=>{if(!current(!state.get(gl.CURRENT_PROGRAM)?.soft))return;first=place(first);drawArrays(mode,first,count)};
  gl.drawElements=(mode,count,type,at)=>gl.drawBase(mode,count,type,at,0);
  gl.drawBase=(mode,count,type,at,base)=>{
   const buffer=elements.get(state.get(gl.VERTEX_ARRAY_BINDING));
   if(!current(false))return;
   place(0);
   if(buffer?.copy){
    const Kind=kinds[type],list=new Kind(buffer.copy.buffer,at,count);
    let data=list;
    if(base){data=new Kind(count);for(let i=0;i<count;i++)data[i]=list[i]+base}
    take(gl.ELEMENT_ARRAY_BUFFER,data.byteLength);
    bufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,data);
    drawElements(mode,count,type,0);
   }else drawElements(mode,count,type,at);
  };
  gl.bindBufferRange=(target,index,buffer,offset,size)=>{
   bound[target]=buffer;if(bufBinding[target])state.set(bufBinding[target],buffer);
   if(target===gl.UNIFORM_BUFFER){
    const before=ranges[index];
    if(buffer?.stream){ranges[index]={buffer,offset,size,fresh:true,item:before?.item};stale=true;return}
    if(before?.item)before.item.pins--;
    ranges[index]=null;
   }
   bindRange(target,index,buffer,offset,size);
  };
  gl.bufferSubData=(target,offset,data,from=0,length=0)=>{
   const buffer=target===gl.ELEMENT_ARRAY_BUFFER?elements.get(state.get(gl.VERTEX_ARRAY_BINDING)):bound[target],size=length||data.byteLength-from;
   if(buffer?.stream){
    if(target===gl.ELEMENT_ARRAY_BUFFER){buffer.copy??=new Uint8Array(buffer.size);buffer.copy.set(new Uint8Array(data.buffer,data.byteOffset+from,size),offset);return}
    const item=take(target,size),{chunks}=buffer;
    bufferSubData(target,0,data,from,size);
    bindBuffer(target,buffer);
    chunks.push({start:offset,end:offset+size,item,uses:item.uses,data:buffer.keep?new Uint8Array(data.buffer,data.byteOffset+from,size).slice():null});
    if(chunks.length>32)chunks.splice(0,16);
    return;
   }
   if(buffer&&views.has(buffer)){fill(buffer,offset,data,from,length||data.byteLength-from);return}
   if(target===LUT){state.set(gl.COPY_WRITE_BUFFER_BINDING,buffer);bindBuffer(gl.COPY_WRITE_BUFFER,buffer)}
   bufferSubData(target===LUT?gl.COPY_WRITE_BUFFER:target,offset,data,from,length);
  };
  function fill(buffer,offset,data,from,length){
   const before=unit()[gl.TEXTURE_2D]??null,align=state.get(gl.UNPACK_ALIGNMENT),row=state.get(gl.UNPACK_ROW_LENGTH),pack=state.get(gl.PIXEL_UNPACK_BUFFER_BINDING);
   if(pack)bindBuffer(gl.PIXEL_UNPACK_BUFFER,null);
   if(row)gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0);
   if(align!==4)gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
   for(const view of views.get(buffer)){
    const step=view.parts*4;
    let texel=Math.floor(offset/step),left=Math.ceil(length/step),at=(data.byteOffset+from)/4-(offset%step)/4;
    const floats=new Float32Array(data.buffer);
    bindTexture(gl.TEXTURE_2D,view.texture);
    while(left>0){
     const x=texel%WIDE,y=Math.floor(texel/WIDE),wide=x?Math.min(left,WIDE-x):Math.min(left,WIDE),tall=!x&&left>=WIDE?Math.floor(left/WIDE):1,count=wide*tall;
     gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,wide,tall,view.format,gl.FLOAT,floats,at);
     texel+=count;left-=count;at+=count*view.parts;
    }
   }
   bindTexture(gl.TEXTURE_2D,before);
   if(pack)bindBuffer(gl.PIXEL_UNPACK_BUFFER,pack);
   if(row)gl.pixelStorei(gl.UNPACK_ROW_LENGTH,row);
   if(align!==4)gl.pixelStorei(gl.UNPACK_ALIGNMENT,align);
  }
  gl.getParameter=name=>{
   if(name===gl.VERSION)return'WebGL 2.0';
   if(name===0x8c2b)return WIDE*2048;
   if(name===LUT)return bound[LUT];
   if(state.has(name))return state.get(name);
   if(name===gl.ELEMENT_ARRAY_BUFFER_BINDING)return elements.get(state.get(gl.VERTEX_ARRAY_BINDING))??null;
   for(const target in texBinding)if(texBinding[target]===name)return unit()[target]??null;
   return getParameter(name);
  };
  gl.texParameteri=(target,name,value)=>texParameteri(target===LUT?gl.TEXTURE_2D:target,name,value);
  const depths=new WeakSet,storage=own('texStorage2D');
  gl.isDepth=texture=>depths.has(texture);
  gl.texStorage2D=(target,levels,kind,wide,tall)=>{if([gl.DEPTH24_STENCIL8,gl.DEPTH_COMPONENT16,gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT32F,gl.DEPTH32F_STENCIL8].includes(kind))depths.add(unit()[target]);storage(target,levels,kind,wide,tall)};
  gl.lutView=(buffer,kind)=>{
   const parts=kind===gl.RG32F?2:kind===gl.RGBA32F?4:1,format=parts===2?gl.RG:parts===4?gl.RGBA:gl.RED,texture=unit()[gl.TEXTURE_2D];
   const rows=Math.max(1,Math.ceil((buffer.size||1<<20)/(parts*4)/WIDE));
   gl.texStorage2D(gl.TEXTURE_2D,1,kind,WIDE,rows);
   for(const name of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])texParameteri(gl.TEXTURE_2D,name,gl.NEAREST);
   if(!views.has(buffer))views.set(buffer,[]);
   views.get(buffer).push({texture,parts,format});
  };
  for(const name of['EXT_color_buffer_float','OES_texture_float_linear','EXT_float_blend','EXT_texture_filter_anisotropic'])gl.getExtension(name);
  return gl;
 }
 const original=HTMLCanvasElement.prototype.getContext;
 HTMLCanvasElement.prototype.getContext=function(kind,options){
  if(this.id!=='azahar-canvas'||kind!=='webgl2')return original.call(this,kind,options);
  return this.native??=wrap(original.call(this,kind,{...options,alpha:false,antialias:false,preserveDrawingBuffer:false,powerPreference:'high-performance'}));
 };
 function attach(module,options,input,sound){
  const {table,GL}=module.native,words=()=>new Uint32Array(module.HEAPU8.buffer),call=table.get(8),ctx=()=>gl;
  const make=(types,fn,returns)=>{
   if(typeof types==='number')types=Array(types).fill(127);
   const count=types.length;
   const uleb=n=>n<128?[n]:[n&127|128,n>>7],type=[0x60,count,...types,...(returns?[1,127]:[0])];
   const bytes=new Uint8Array([0,97,115,109,1,0,0,0,1,...uleb(type.length+1),1,...type,2,7,1,1,101,1,102,0,0,7,5,1,1,102,0,0]);
   return new WebAssembly.Instance(new WebAssembly.Module(bytes),{e:{f:fn}}).exports.f;
  };
  const texture=id=>GL.textures[id],buffer=id=>GL.buffers[id];
  let read,draw;
  const nothing=()=>{},extra={
   glTexBuffer:[3,(target,kind,id)=>ctx().lutView(buffer(id),kind)],
   glTexBufferRange:[5,(target,kind,id)=>ctx().lutView(buffer(id),kind)],
   glCopyImageSubData:[15,(source,from,level,x,y,z,target,to,level2,x2,y2,z2,wide,tall)=>{
    const g=ctx(),r=g.getParameter(g.READ_FRAMEBUFFER_BINDING),d=g.getParameter(g.DRAW_FRAMEBUFFER_BINDING),scissor=g.isEnabled(g.SCISSOR_TEST);
    read??=g.createFramebuffer();draw??=g.createFramebuffer();
    if(scissor)g.disable(g.SCISSOR_TEST);
    g.bindFramebuffer(g.READ_FRAMEBUFFER,read);g.bindFramebuffer(g.DRAW_FRAMEBUFFER,draw);
    const deep=g.isDepth(texture(from)),at=deep?g.DEPTH_STENCIL_ATTACHMENT:g.COLOR_ATTACHMENT0,cube=(kind,layer)=>kind===0x8513?g.TEXTURE_CUBE_MAP_POSITIVE_X+layer:kind;
    g.framebufferTexture2D(g.READ_FRAMEBUFFER,at,cube(source,z),texture(from),level);
    g.framebufferTexture2D(g.DRAW_FRAMEBUFFER,at,cube(target,z2),texture(to),level2);
    g.blitFramebuffer(x,y,x+wide,y+tall,x2,y2,x2+wide,y2+tall,deep?g.DEPTH_BUFFER_BIT|g.STENCIL_BUFFER_BIT:g.COLOR_BUFFER_BIT,g.NEAREST);
    g.framebufferTexture2D(g.READ_FRAMEBUFFER,at,cube(source,z),null,0);g.framebufferTexture2D(g.DRAW_FRAMEBUFFER,at,cube(target,z2),null,0);
    g.bindFramebuffer(g.READ_FRAMEBUFFER,r);g.bindFramebuffer(g.DRAW_FRAMEBUFFER,d);
    if(scissor)g.enable(g.SCISSOR_TEST);
   }],
   glDrawElementsBaseVertex:[5,(mode,count,type,at,base)=>ctx().drawBase(mode,count,type,at,base)],
   glDrawRangeElementsBaseVertex:[7,(mode,start,end,count,type,at,base)=>ctx().drawBase(mode,count,type,at,base)],
   glMemoryBarrier:[1,nothing],glBindImageTexture:[7,nothing],glDebugMessageCallback:[2,nothing],glDebugMessageCallbackKHR:[2,nothing],glDebugMessageControl:[6,nothing],glDebugMessageInsert:[6,nothing],glObjectLabel:[4,nothing],glPushDebugGroup:[4,nothing],glPopDebugGroup:[0,nothing],glMinSampleShading:[1,nothing],glPatchParameteri:[2,nothing],glTextureBarrier:[0,nothing],glLogicOp:[1,nothing],
  };
  const spot=(program,at)=>{
   if(program.explicit?.[at])return program.explicit[at];
   let found=program.uniformLocsById?.[at];
   if(typeof found==='number')found=program.uniformLocsById[at]=ctx().getUniformLocation(program,program.uniformArrayNamesById[at]+(found>0?`[${found}]`:''));
   return found;
  };
  for(let count=1;count<5;count++)for(const kind of['f','i','ui'])extra[`glProgramUniform${count}${kind}`]=[[127,127,...Array(count).fill(kind==='f'?125:127)],(id,at,...values)=>{
   const g=ctx(),program=GL.programs[id],before=g.getParameter(g.CURRENT_PROGRAM),place=(g.settle(program),spot(program,at));
   if(before!==program)g.useProgram(program);
   g[`uniform${count}${kind}`](place,...values);
   if(before!==program)g.useProgram(before);
  }];
  const made={},decoder=new TextDecoder;
  const find=pointer=>{
   const heap=module.HEAPU8,end=heap.indexOf(0,pointer),name=decoder.decode(heap.slice(pointer,end));
   if(extra[name]){if(!made[name]){made[name]=table.length;table.grow(1);table.set(made[name],make(extra[name][0],extra[name][1]))}return made[name]}
   return call(pointer);
  };
  table.set(8,make(1,find,true));
  for(const [place,value]of Object.entries(options)){const bytes=new TextEncoder().encode(value+'\0'),at=module.native.malloc(bytes.length);module.HEAPU8.set(bytes,at);words()[place>>2]=at}
  table.set(3,make(2,sound,true));
  table.set(5,make([127,127,127,127],input,true));
  const cores=new Set,forget=table.get(8695),reset=()=>{for(const core of cores)forget(core)},used=134552240>>2;
  const jit=window.azaharJit?.start(module);
  table.set(8698,make(2,core=>{cores.add(core)}));
  table.set(8696,make(3,(core,from,length)=>{cores.add(core);jit?.drop(from>>>0,(from>>>0)+(length>>>0));reset()}));
  table.set(8695,make(1,core=>{cores.add(core);jit?.drop();reset()}));
  const gate=(at,count,returns,decide,after)=>{
   const args=Array.from({length:count},(_,i)=>[32,i]).flat(),end=returns?[1,127]:[0],types=Array(count).fill(127),kinds=[2,96,count,...types,1,127,96,count,...types,...end];
   const body=[0,...args,16,0,4,64,...(returns?[65,1]:[]),15,11,...args,16,1,...(after?[...args,16,0,26]:[]),11];
   const bytes=new Uint8Array([0,97,115,109,1,0,0,0,1,kinds.length,...kinds,2,13,2,1,101,1,102,0,0,1,101,1,103,0,1,3,2,1,1,7,5,1,1,102,0,2,10,body.length+2,1,body.length,...body]);
   table.set(at,new WebAssembly.Instance(new WebAssembly.Module(bytes),{e:{f:decide,g:table.get(at)}}).exports.f);
  };
  const heap=words(),wide=new Uint16Array(heap.buffer),shown=[new Set,new Set,new Set],sources=new Map,copies=new Map,pace={level:0,full:0,light:0,drawn:0,left:0},good=[0,0],moved=[0,0];
  let back=false,count=0,target=0;
  const doubt=from=>{const state=sources.get(from);if(state){state.since=count+400;state.now='draw'}};
  const trim=set=>{while(set.size>24)set.delete(set.values().next().value)};
  const covers=(from,end,set)=>{for(const at of set)if(at>=from&&at<end)return true;return false};
  gate(29304,2,true,self=>{
   const from=heap[heap[self+16>>2]+1140>>2]<<3>>>0,state=sources.get(from);
   target=from;
   if(!state){pace.drawn++;return 0}
   if(!state.now){
    const guess=state.next.get(state.past),turn=guess?((state.turns[guess]??0)+1)%(pace.level+1):0;
    if(guess)state.turns[guess]=turn;
    state.now=count<state.since?'draw':guess==='blind'?'blind':turn?'skip':'draw';
   }
   
   if(state.now==='draw'){pace.drawn++;return 0}
   if(state.now==='skip')pace.left++;
   return 1;
  });
  gate(29301,2,true,(self,config)=>{
   const input=heap[config>>2]<<3>>>0,to=heap[config+4>>2]<<3>>>0,end=to+wide[config+8>>1]*wide[config+10>>1]*([4,3][heap[config+16>>2]>>>12&7]??2);
   const from=input>=target&&input<target+0x180000?target:input,kind=['top','bottom','blind'].find((_,i)=>covers(to,end,shown[i]));
   let state=sources.get(from);
   count++;
   if(!kind){doubt(from);return 0}
   if(!state)sources.set(from,state={next:new Map,turns:{},past:'',now:'',was:'draw',since:0});
   const again=!state.now,now=state.now||state.was;
   if(again&&now==='blind'&&kind!=='blind')state.since=count+400;
   if(state.next.size>400)state.next.clear();
   state.next.set(state.past,kind);state.past=(state.past+kind[0]+kind[1]).slice(-12);state.now='';state.was=now;
   
   if(kind==='blind')return now==='draw'?0:1;
   const skipped=now!=='draw';
   copies.set(to,{end,skipped});
   if(copies.size>32)copies.delete(copies.keys().next().value);
   return skipped?1:0;
  });
  gate(29302,2,true,(self,config)=>{doubt(heap[config>>2]<<3>>>0);return 0});
  gate(29287,1,false,self=>{
   const base=heap[self+152>>2]+5120>>2;
   if(back){back=false;for(let i=0;i<2;i++)if(moved[i]){const at=base+64*i;heap[at+26+(heap[at+30]&1)]=moved[i];moved[i]=0}return 0}
   for(let i=0;i<2;i++){
    const at=base+64*i,now=at+26+(heap[at+30]&1),spot=heap[now];
    for(let k=0;k<2;k++){
     const left=heap[at+26+k],right=heap[at+37+k];
     if(left){shown[i].add(left);shown[2].delete(left)}
     if(right&&!shown[0].has(right)&&!shown[1].has(right))shown[2].add(right);
    }
    let stale=false;
    for(const [to,{end,skipped}]of copies)if(skipped&&spot>=to&&spot<end)stale=true;
    if(!stale)good[i]=spot;else if(good[i]){moved[i]=spot;heap[now]=good[i]}
   }
   shown.forEach(trim);
   back=true;return 0;
  },true);
  module.tidy=took=>{
   ctx().nextFrame();jit?.tick();if(heap[used]>115e6)reset();
   if(pace.left>pace.drawn)pace.light+=(took-pace.light)*(pace.light?.05:1);else if(pace.drawn)pace.full+=(took-pace.full)*(pace.full?.05:1);
   pace.left=pace.drawn=0;
   const light=pace.light||pace.full*.6,cost=level=>(pace.full+level*light)/(level+1);
   pace.level=cost(0)<(pace.level?13.5:16)?0:cost(1)<(pace.level>1?14:16)?1:2;
  };
  const size=8<<20,low=module.native.malloc(size)+15&~15;
  module.native.limits(low+size-32,low);module.native.restore(low+size-32);
 }
 function speaker(module){
  const RATE=32728,HOP=512,FADE=192,REACH=256,CAP=1<<17;
  let context,left=new Float32Array(CAP),right=new Float32Array(CAP),end=0,place=0,last=-1,when=0,pace=1,stamp=0,lead=.1,calm=0;
  const wake=()=>{if(context?.state==='suspended')context.resume().catch(()=>{})};
  for(const type of['keydown','pointerdown','touchend'])addEventListener(type,wake);
  const splice=(from,to)=>{
   let best=to,score=-Infinity;
   for(let at=Math.max(0,to-REACH);at<=to+REACH;at+=2){
    let sum=0,power=1e-6;
    for(let i=0;i<FADE;i+=4){const a=left[at+i]+right[at+i];sum+=a*(left[from+i]+right[from+i]);power+=a*a}
    if((sum/=Math.sqrt(power))>score){score=sum;best=at}
   }
   return best;
  };
  const pump=()=>{
   const now=context.currentTime;
   if(when<now+.004){if(when&&stamp-calm>120){lead=Math.min(.24,lead+.03);calm=stamp}when=now+.02}
   else if(lead>.1&&stamp-calm>8000){lead-=.01;calm=stamp}
   while(when<now+lead+.02){
    const next=last+HOP,start=last<0?Math.round(place):Math.abs(next-place)<REACH?next:splice(next,Math.round(place));
    if(Math.max(start,next,place+REACH)+HOP+FADE>end)break;
    const buffer=context.createBuffer(2,HOP,RATE),outs=[buffer.getChannelData(0),buffer.getChannelData(1)];
    [left,right].forEach((data,side)=>{
     const out=outs[side];
     out.set(data.subarray(start,start+HOP));
     if(last<0)for(let i=0;i<FADE;i++)out[i]*=i/FADE;
     else if(start!==next)for(let i=0;i<FADE;i++){const mix=i/FADE;out[i]=data[next+i]*(1-mix)+data[start+i]*mix}
    });
    const source=context.createBufferSource();
    source.buffer=buffer;source.connect(context.destination);source.start(when);
    when+=HOP/RATE;last=start;
    const spare=when-now+(end-place)/RATE/pace-lead-.02;
    place+=HOP*Math.min(1.3,Math.max(.2,pace*(1+Math.max(-.6,spare*4))));
   }
   const old=Math.min(last<0?place:last,place)-REACH|0;
   if(old>CAP/4){for(const data of[left,right])data.copyWithin(0,old,end);end-=old;place-=old;last-=old}
  };
  return(at,frames)=>{
   context??=new AudioContext({sampleRate:RATE,latencyHint:'interactive'});
   const time=performance.now();
   if(context.state!=='running'){end=place=0;last=-1;stamp=time;return frames}
   if(end+frames>CAP){end=place=0;last=-1}
   const data=new Int16Array(module.HEAPU8.buffer,at,frames*2);
   for(let i=0;i<frames;i++){left[end+i]=data[i*2]/32768;right[end+i]=data[i*2+1]/32768}
   end+=frames;
   const took=time-stamp;stamp=time;
   if(took<400)pace+=(Math.min(1.3,frames/RATE*1000/Math.max(4,took))-pace)*.06;
   pump();
   return frames;
  };
 }
 function controls(canvas){
  const buttons=new Map([['KeyZ',0],['KeyA',1],['ShiftRight',2],['Enter',3],['KeyI',4],['KeyK',5],['KeyJ',6],['KeyL',7],['KeyX',8],['KeyS',9],['KeyQ',10],['ShiftLeft',10],['KeyW',11],['Space',11]]),steer=new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown']),held=new Set,down=new Array(16).fill(0),touch={x:0,y:0,on:0},pads=[1,0,3,2,10,11,10,11,2,3,,,4,5,6,7];
  let pad=null;
  const on=(event,value)=>{if(steer.has(event.code))value?held.add(event.code):held.delete(event.code);else if(buttons.has(event.code))down[buttons.get(event.code)]=value;else return;event.preventDefault()};
  addEventListener('keydown',event=>{if(!event.ctrlKey&&!event.metaKey&&!event.altKey)on(event,1)});
  addEventListener('keyup',event=>on(event,0));
  addEventListener('blur',()=>{held.clear();down.fill(0);touch.on=0});
  const point=event=>{const box=canvas.getBoundingClientRect(),scale=Math.min(box.width/400,box.height/480),limit=value=>Math.max(-32767,Math.min(32767,Math.round(value*65534)));touch.x=limit((event.clientX-box.left-box.width/2)/(400*scale));touch.y=limit((event.clientY-box.top-box.height/2)/(480*scale))};
  canvas.style.touchAction='none';
  canvas.addEventListener('pointerdown',event=>{canvas.setPointerCapture(event.pointerId);point(event);touch.on=1});
  canvas.addEventListener('pointermove',event=>{if(touch.on)point(event)});
  for(const type of['pointerup','pointercancel'])canvas.addEventListener(type,()=>touch.on=0);
  const axis=(low,high,value=0)=>held.has(low)||held.has(high)?(held.has(high)-held.has(low))*32767:Math.abs(value)>.15?Math.round(value*32767):0;
  return{poll(){pad=navigator.getGamepads?.().find?.(item=>item?.connected)??null},input(port,device,index,id){
   if(port)return 0;
   device&=255;
   if(device===1)return down[id]||pad?.buttons.some((button,at)=>button.pressed&&pads[at]===id)?1:0;
   if(device===5)return index?Math.abs(pad?.axes[2+id]??0)>.15?Math.round(pad.axes[2+id]*32767):0:id?axis('ArrowUp','ArrowDown',pad?.axes[1]):axis('ArrowLeft','ArrowRight',pad?.axes[0]);
   if(device===6)return[touch.x,touch.y,touch.on,touch.on][id]??0;
   return 0;
  }};
 }
 async function keep(FS,name){
  const store=await new Promise(done=>{try{const request=indexedDB.open('ubichi-save:'+name,1);request.onupgradeneeded=()=>request.result.createObjectStore('files');request.onsuccess=()=>done(request.result);request.onerror=()=>done(null)}catch{done(null)}}),known=new Map;
  if(!store)return;
  await new Promise(done=>{const request=store.transaction('files').objectStore('files').openCursor();request.onerror=done;request.onsuccess=()=>{const entry=request.result;if(!entry)return done();FS.mkdirTree(entry.key.slice(0,entry.key.lastIndexOf('/')));if(entry.value)FS.writeFile(entry.key,entry.value);entry.continue()}});
  const files=(path,list=[])=>{for(const item of FS.readdir(path)){if(item==='.'||item==='..'||item==='shaders')continue;const next=path+'/'+item,stat=FS.stat(next);FS.isDir(stat.mode)?(list.push([next+'/','']),files(next,list)):/log[^/]*\.txt$/i.test(next)||list.push([next,stat.size+':'+ +stat.mtime])}return list};
  for(const [path,mark]of files('/save'))known.set(path,mark);
  let seen='';
  const save=()=>{
   const list=files('/save'),marks=list.join();
   if(marks!==seen){seen=marks;return}
   const fresh=new Set(list.map(item=>item[0])),changed=list.filter(([path,mark])=>known.get(path)!==mark),gone=[...known.keys()].filter(path=>!fresh.has(path));
   if(!changed.length&&!gone.length)return;
   const table=store.transaction('files','readwrite').objectStore('files');
   for(const [path,mark]of changed){known.set(path,mark);table.put(path.endsWith('/')?null:FS.readFile(path).slice(),path)}
   for(const path of gone){known.delete(path);table.delete(path)}
  };
  setInterval(save,1500);
  addEventListener('pagehide',save);
 }
 return{
  async open(module,canvas,name){
   const {FS,raw}=module,call=name=>window.threadless?.promising?window.threadless.promising(raw[name]):raw[name],keys=controls(canvas);
   for(const path of['/system','/save','/content'])FS.mkdirTree(path);
   await keep(FS,name);
   module.native.malloc=raw.malloc;
   attach(module,{3270316:'OpenGL',3270324:'enabled'},keys.input,speaker(module));
   await call('web_init')(400,480);
   return{
    async load(path,source){
     FS.writeFile(path,new Uint8Array(0));
     const node=FS.lookupPath(path).node,text=new TextEncoder().encode(path+'\0'),at=raw.malloc(text.length);
     node.usedBytes=source.size;
     node.stream_ops={...node.stream_ops,read:(stream,buffer,offset,length,position)=>position>=source.size?0:source.read(position,new Uint8Array(buffer.buffer,buffer.byteOffset,buffer.byteLength),offset,length)};
     module.HEAPU8.set(text,at);
     return call('web_load_game')(at);
    },
    run(fail){
     const run=call('web_run_frame'),step=1000/60,channel=new MessageChannel;
     let next=performance.now();
     const loop=async()=>{
      const now=performance.now();
      if(now<next-3)return requestAnimationFrame(loop);
      next=Math.max(next+step,now-50);keys.poll();
      try{const from=performance.now();await run();module.tidy(performance.now()-from)}catch(error){return fail(error)}
      performance.now()>next?channel.port2.postMessage(0):requestAnimationFrame(loop);
     };
     channel.port1.onmessage=loop;
     loop();
    }
   };
  },
  file(blob){
   const BLOCK=1<<18,url=URL.createObjectURL(blob),blocks=new Map,request=new XMLHttpRequest;
   const block=key=>{
    let data=blocks.get(key);
    if(data){blocks.delete(key);blocks.set(key,data);return data}
    if(blocks.size<64)data=new Uint8Array(BLOCK);else{const [oldest]=blocks.keys();data=blocks.get(oldest);blocks.delete(oldest)}
    const from=key*BLOCK,to=Math.min(blob.size,from+BLOCK);
    request.open('GET',url,false);
    request.setRequestHeader('Range',`bytes=${from}-${to-1}`);
    request.overrideMimeType('text/plain; charset=x-user-defined');
    request.send();
    const text=request.responseText,start=text.length===blob.size?from:0;
    for(let i=0,size=to-from;i<size;i++)data[i]=text.charCodeAt(start+i);
    request.abort();
    blocks.set(key,data);
    return data;
   };
   return{size:blob.size,read(position,target,offset,length){
    length=Math.min(length,blob.size-position);
    for(let done=0;done<length;){const at=position+done,key=Math.floor(at/BLOCK),from=at-key*BLOCK,count=Math.min(length-done,BLOCK-from);target.set(block(key).subarray(from,from+count),offset+done);done+=count}
    return Math.max(0,length);
   }};
  }
 };
})();
