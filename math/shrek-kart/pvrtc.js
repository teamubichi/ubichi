export function pvrtc(view,start,width,height,format){
 const two=format&1,bw=two?8:4,w=Math.max(width,2*bw),h=Math.max(height,8),nx=w/bw,ny=h/4
 const colors=new Uint8Array(nx*ny*8),mod=new Uint8Array(w*h),out=new Uint8Array(width*height*4)
 const levels=[0,3,5,8],punch=[0,4,20,8]
 if((w&(w-1))||(h&(h-1)))throw Error('Invalid PVRTC dimensions '+w+'×'+h)
 function index(x,y){
  let v=0,bit=1,i=1
  for(;i<Math.min(nx,ny);i*=2){if(y&i)v+=bit;if(x&i)v+=2*bit;bit*=4}
  return v+(((nx>ny?x:y)/i)|0)*bit
 }
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
  const p=start+index(x,y)*8,word=view.getUint32(p+4,true)
  let m=view.getUint32(p,true),mode=word&1
  for(let k=0;k<2;k++){
   const v=k?word>>>16:word&65535,o=((y*nx+x)*2+k)*4
   if(v&32768){
    colors[o]=(v>>10)&31;colors[o+1]=(v>>5)&31;colors[o+2]=k?v&31:(v&30)|((v>>4)&1);colors[o+3]=15
   }else{
    colors[o]=((v>>7)&30)|((v>>11)&1);colors[o+1]=((v>>3)&30)|((v>>7)&1)
    colors[o+2]=k?((v&15)<<1)|((v>>3)&1):((v&14)<<1)|((v>>2)&3)
    colors[o+3]=(v>>11)&14
   }
  }
  if(two&&mode){
   if(m&1){mode=m&0x100000?3:2;m=(m&~0x100000)|((m>>1)&0x100000)}
   m=(m&~1)|((m>>1)&1)
  }
  for(let j=0;j<4;j++)for(let i=0;i<bw;i++){
   const o=(4*y+j)*w+bw*x+i
   if(!two){mod[o]=(mode?punch:levels)[m&3];m>>>=2}
   else if(!mode){mod[o]=(m&1)*8;m>>>=1}
   else if((i+j)&1)mod[o]=32+mode
   else{mod[o]=levels[m&3];m>>>=2}
  }
 }
 const mask=nx-1,row=ny-1,shift=two?2:1
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=x+bw/2,j=y+2,fx=i&(bw-1),fy=j&3,bx=(i/bw)|0,by=j>>2
  const a=(((by-1)&row)*nx+((bx-1)&mask))*8,b=(((by-1)&row)*nx+(bx&mask))*8
  const c=((by&row)*nx+((bx-1)&mask))*8,d=((by&row)*nx+(bx&mask))*8
  let weight=mod[y*w+x]
  if(weight>32){
   const horizontal=mod[y*w+((x+w-1)%w)]+mod[y*w+((x+1)%w)],vertical=mod[((y+h-1)%h)*w+x]+mod[((y+1)%h)*w+x]
   weight=weight===33?(horizontal+vertical+2)>>2:((weight===34?horizontal:vertical)+1)>>1
  }
  const alpha=weight===20;weight&=15
  for(let k=0;k<4;k++){
   let v=0
   for(let l=k;l<8;l+=4){
    let q=((bw-fx)*colors[a+l]+fx*colors[b+l])*(4-fy)+((bw-fx)*colors[c+l]+fx*colors[d+l])*fy
    q>>=k===3?shift-1:shift;q+=q>>(k===3?4:5)
    v+=q*(l>=4?weight:8-weight)
   }
   out[(y*width+x)*4+k]=k===3&&(alpha||format<0x8c02)?(format<0x8c02?255:0):v>>3
  }
 }
 return out
}
