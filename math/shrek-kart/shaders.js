export function shaders(g){
 const prog=g.createProgram()
 function shader(type,body){
  const s=g.createShader(type);g.shaderSource(s,'#version 300 es\nprecision highp float;\n'+body);g.compileShader(s)
  if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));g.attachShader(prog,s)
 }
 shader(g.VERTEX_SHADER,`
 layout(location=0) in vec4 pos;
 layout(location=1) in vec4 rgba;
 layout(location=2) in vec4 uv;
 layout(location=3) in vec3 normal;
 layout(location=4) in vec4 uv2;
 layout(location=5) in vec4 weight;
 layout(location=6) in vec4 indices;
 uniform mat4 model,projection,texMat,texMat2,bones[32];
 uniform bool skin,lighting;
 uniform vec4 ambient,diffuse,lightPos,lightColor;
 out vec4 vColor;out vec2 st,st2;out float dist;
 void main(){
 mat4 m=model;
 if(skin){ivec4 i=ivec4(indices);m=bones[i.x]*weight.x+bones[i.y]*weight.y+bones[i.z]*weight.z+bones[i.w]*weight.w;}
 vec4 eye=m*pos;gl_Position=projection*eye;dist=abs(eye.z);
 vColor=rgba;
 if(lighting){
 vec3 n=normalize(mat3(m)*normal);float d=max(dot(n,normalize(lightPos.xyz-eye.xyz*lightPos.w)),0.);
 vColor=vec4(clamp(ambient.rgb+lightColor.rgb*diffuse.rgb*d,0.,1.),diffuse.a);
 }
 st=(texMat*uv).xy;st2=(texMat2*uv2).xy;
 }`)
 shader(g.FRAGMENT_SHADER,`
 in vec4 vColor;in vec2 st,st2;in float dist;
 uniform sampler2D image,image2;
 uniform bool useTex,useTex2,fog;
 uniform int env,env2,alphaFunc,fogMode;
 uniform vec4 fogColor,constantColor;
 uniform float ref,nearFog,farFog,density;
 out vec4 outColor;
 vec4 combine(vec4 a,vec4 b,int mode){
 if(mode==7681)return b;
 if(mode==260)return vec4(min(a.rgb+b.rgb,vec3(1.)),a.a*b.a);
 if(mode==8449)return vec4(mix(a.rgb,b.rgb,b.a),a.a);
 if(mode==3042)return vec4(mix(a.rgb,constantColor.rgb,b.rgb),a.a*b.a);
 return a*b;
 }
 void main(){
 vec4 c=vColor;
 if(useTex)c=combine(c,texture(image,st),env);
 if(useTex2)c=combine(c,texture(image2,st2),env2);
 float a=c.a;
 if(alphaFunc==512||(alphaFunc==513&&a>=ref)||(alphaFunc==514&&a!=ref)||(alphaFunc==515&&a>ref)||(alphaFunc==516&&a<=ref)||(alphaFunc==517&&a==ref)||(alphaFunc==518&&a<ref))discard;
 if(fog){float f=fogMode==9729?(farFog-dist)/(farFog-nearFog):exp(-pow(dist*density,fogMode==2049?2.:1.));c.rgb=mix(fogColor.rgb,c.rgb,clamp(f,0.,1.));}
 outColor=c;
 }`)
 g.linkProgram(prog);if(!g.getProgramParameter(prog,g.LINK_STATUS))throw Error(g.getProgramInfoLog(prog));g.useProgram(prog)
 return prog
}
