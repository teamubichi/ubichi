export function presentation(canvas){
 const g=canvas.getContext('webgl2'), width=canvas.width,height=canvas.height
 const program=g.createProgram(),vao=g.createVertexArray()
 function attach(type,code){
  const shader=g.createShader(type)
  g.shaderSource(shader,'#version 300 es\nprecision highp float;\n'+code)
  g.compileShader(shader)
  if(!g.getShaderParameter(shader,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(shader))
  g.attachShader(program,shader);g.deleteShader(shader)
 }
 attach(g.VERTEX_SHADER,`
 out vec2 uv;
 void main(){
   uv=vec2(gl_VertexID&1,gl_VertexID>>1);
   gl_Position=vec4(uv*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
 }`)
 attach(g.FRAGMENT_SHADER,`
 in vec2 uv;
 uniform sampler2D source;
 uniform vec2 arc;
 out vec4 color;
 void main(){
   if(arc.x<0.){color=texture(source,uv);return;}
   vec2 p=(uv-.5)*48.;
   float ring=1.-smoothstep(.8,2.,abs(length(p)-18.));
   float t=fract(atan(p.x,-p.y)/6.2831853+1.-arc.y);
   color=vec4(vec3(ring*(t<arc.x?1.:.21)),1.);
 }`)
 g.linkProgram(program)
 if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program))
 const arc=g.getUniformLocation(program,'arc'),unit=g.getUniformLocation(program,'source')
 const texture=g.createTexture(),layer=g.TEXTURE0+3
 const active=g.getParameter(g.ACTIVE_TEXTURE)
 g.activeTexture(layer);g.bindTexture(g.TEXTURE_2D,texture)
 for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,g.LINEAR)
 for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE)
 g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,null)
 g.activeTexture(active)
 let previous
 function draw(src,x,y,w,h,clear=false,progress=-1){
  const old=g.getParameter(g.CURRENT_PROGRAM),vp=g.getParameter(g.VIEWPORT),oldUnit=g.getParameter(g.ACTIVE_TEXTURE)
  const mask=g.getParameter(g.COLOR_WRITEMASK)
  const flags=[g.DEPTH_TEST,g.CULL_FACE,g.SCISSOR_TEST,g.BLEND,g.STENCIL_TEST].filter(k=>g.isEnabled(k))
  for(const k of flags)g.disable(k)
  g.colorMask(true,true,true,true)
  if(clear)g.clearBufferfv(g.COLOR,0,[0,0,0,1])
  g.useProgram(program);g.bindVertexArray(vao);g.activeTexture(layer)
  g.bindTexture(g.TEXTURE_2D,texture);g.uniform1i(unit,3)
  g.uniform2f(arc,progress,performance.now()/1050%1)
  if(src&&(src!==previous||src.videoWidth)){
   g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,src)
   previous=src
  }
  const blend=src&&!src.videoWidth
  let factors
  if(blend){
   factors=[g.BLEND_SRC_RGB,g.BLEND_DST_RGB,g.BLEND_SRC_ALPHA,g.BLEND_DST_ALPHA].map(k=>g.getParameter(k))
   g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA)
  }
  g.viewport(x,height-y-h,w,h);g.drawArrays(g.TRIANGLE_STRIP,0,4)
  if(blend){g.blendFuncSeparate(...factors);g.disable(g.BLEND)}
  g.bindVertexArray(null);g.useProgram(old);g.activeTexture(oldUnit)
  g.viewport(...vp);g.colorMask(...mask)
  for(const k of flags)g.enable(k)
 }
 function sprite(w,h,paint){
  const s=new OffscreenCanvas(w,h),ctx=s.getContext('2d')
  paint(ctx);return s
 }
 const credit=sprite(242,32,c=>{
  const text='port by swabbed @ ubichi'
  c.font='bold 17px "Arial Rounded MT Bold",Arial,sans-serif'
  c.lineJoin='round';c.lineWidth=4;c.strokeStyle='#06273c'
  c.strokeText(text,4,22,232);c.fillStyle='#fff';c.fillText(text,4,22,232)
 })
 return {
  loading:p=>draw(null,403,216,48,48,true,.09+.88*p),
  title:()=>draw(credit,10,441,242,32),
  movie:v=>{
   const scale=Math.min(width/v.videoWidth,height/v.videoHeight)
   const w=Math.round(scale*v.videoWidth),h=Math.round(scale*v.videoHeight)
   draw(v,(width-w)>>1,(height-h)>>1,w,h,true)
  }
 }
}
