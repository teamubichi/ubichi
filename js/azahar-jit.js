window.azaharJit=(()=>{
 const SLOTS=1<<21,QUEUE=4096,LIMIT=700,FP=508,EXT=532;
 const CPU=0,BUDGET=1,COUNT=2,PC=3,PT=4,A=5,P=6,T=7,U=8,REG=9,NZ=24,CF=25,VF=26,FC=27,X=28,Y=29,FA=30,FB=31,CY=32,HOST=33,Q=34,R=35,S=36,D=68,E=69,FX=70,FY=71,K=75;
 const I32=127,I64=126,F32=125,F64=124,VOID=64;
 const uleb=n=>{const o=[];do{const b=n&127;n>>>=7;o.push(n?b|128:b)}while(n);return o};
 const sleb=n=>{const o=[];for(;;){const b=n&127;n>>=7;if(n===0&&!(b&64)||n===-1&&b&64){o.push(b);return o}o.push(b|128)}};
 const ror=(v,n)=>n?(v>>>n|v<<32-n)>>>0:v>>>0;
 const HELP=['l8','l16','l32','s8','s16','s32','l8s','l16s','fmul','fadd','fdiv','fnar','fcmp'],H=Object.fromEntries(HELP.map((name,i)=>[name,i]));
 const TYPES=[[32,I32],[2,I64],[32,F32],[4,F64],[1,F32],[2,F64],[1,I32]].flatMap(([n,type])=>Array(n).fill(type));
 const pack=(parts,params=2)=>{
  const seen=new Set,map=[0,1];
  for(const part of parts)for(const x of part)if(x>1001)seen.add(x-1000);
  const all=[],kinds=[];let next=params;
  for(const type of[I32,I64,F32,F64]){let n=0;for(const x of seen)if(TYPES[x-2]===type){map[x]=next++;n++}if(n)kinds.push([n,type])}
  all.push(kinds.length,...kinds.flat());
  for(const part of parts)for(let i=0;i<part.length;i++)all.push(part[i]>999?map[part[i]-1000]:part[i]);
  return all;
 };
 let chain=null;
 function region(start,thumb,read,mode,seen=()=>2){
  const insts=new Map,leaders=new Set([start]),queue=[start];
  let count=0,o=[],depth=0,fuse=null,used=0,wrote=0,sused=0,swrote=0,flags=false,fflags=false,math=false,wflags=false,labels,index,now,size=4;
  const e=(...b)=>{for(const x of b)o.push(x)};
  let live=7,track={use:0,def:0,to:[]},calling=false;
  const flagged=n=>n===NZ?1:n===CF?2:n===VF?4:0,wants=bits=>{if(!calling)track.use|=bits&~track.def};
  const get=n=>{track.use|=flagged(n)&~track.def;o.push(32,1000+n)},set=n=>{track.def|=flagged(n);o.push(33,1000+n)},tee=n=>{track.def|=flagged(n);o.push(34,1000+n)},call=name=>e(16,H[name]),num=n=>{o.push(65,...sleb(n|0))},load=at=>{o.push(40,2,...uleb(at))},store=at=>{o.push(54,2,...uleb(at))};
  const add=()=>e(106),sub=()=>e(107),and=()=>e(113),or=()=>e(114),xor=()=>e(115),shl=()=>e(116),sar=()=>e(117),shr=()=>e(118),rotr=()=>e(120),eqz=()=>e(69),eq=()=>e(70),ne=()=>e(71);
  const open=(type=VOID)=>{e(4,type);depth++},other=()=>e(5),close=()=>{e(11);depth--},pick=()=>e(27);
  const reg=n=>{if(n===15)num(now+8);else{used|=1<<n;get(REG+n)}};
  const put=n=>{used|=1<<n;wrote|=1<<n;set(REG+n)};
  const sget=n=>{sused|=1<<n;get(S+n)},sput=n=>{sused|=1<<n;swrote|=1<<n;set(S+n)};
  const test=c=>{
   flags=true;
   if(fuse==='sub'){
    const op=[70,71,79,73,0,0,0,0,75,77,78,72,74,76][c];
    if(op){get(FA);get(FB);e(op);return}
   }
   if(fuse==='float'){
    const [op,no]=[[0x61,0],[0x61,1],[0x63,1],[0x63,0],[0x63,0],[0x63,1],,,[0x65,1],[0x65,0],[0x66,0],[0x66,1],[0x64,0],[0x64,1]][c]??[];
    if(op){get(FX);get(FY);e(op);if(no)eqz();return}
   }
   const z=()=>{get(NZ);eqz()},less=()=>{get(NZ);num(31);shr();get(VF);xor()};
   [z,()=>{get(NZ);num(0);ne()},()=>get(CF),()=>{get(CF);eqz()},()=>{get(NZ);num(31);shr()},()=>{get(NZ);num(-1);e(74)},()=>get(VF),()=>{get(VF);eqz()},()=>{get(CF);get(NZ);num(0);ne();and()},()=>{get(CF);eqz();z();or()},()=>{less();eqz()},less,()=>{less();eqz();get(NZ);num(0);ne();and()},()=>{less();z();or()}][c]();
  };
  const page=()=>{get(PT);get(A);num(12);shr();num(2);shl();add();load(0);tee(P)};
  const at=()=>{get(P);get(A);num(4095);and();add()};
  const guest=more=>{get(CPU);get(PT);get(A);if(more){num(more);add()}};
  const fetch=(kind,sign)=>{
   const name=['l8','l16','l32'][kind]+(sign?'s':'');
   page();open(I32);at();e({0:[45,44][sign],1:[47,46][sign],2:40}[kind],0,0);other();guest();call(name);close();
  };
  const save=(kind,from)=>{
   const name=['s8','s16','s32'][kind];
   page();open();at();get(from);e([58,59,54][kind],0,0);other();guest();get(from);call(name);close();
  };
  const nz=()=>{flags=wflags=true;if(live&1)set(NZ);else e(26)};
  const leave=()=>{wants(7);e(12,...uleb(depth+labels-1-index+1))};
  const again=()=>e(12,...uleb(depth+labels-1-index));
  const jump=to=>{const j=leaders.has(to)?order.indexOf(to):-1;if(j>=0&&!calling)track.to.push(j);if(j>index)e(12,...uleb(depth+j-index-1));else{num(to);set(PC);if(j<0)leave();else{num(j);set(K);again()}}};
  const find=()=>{wants(7);num(-1);set(K);again()};
  const bx=()=>{
   tee(T);num(1);and();num(thumb);eq();
   open();get(T);num(-2);and();set(PC);find();close();
   get(CPU);get(T);num(1);and();store(836);get(T);num(thumb?-4:-2);and();set(PC);leave();
  };
  const operand=(op,carry)=>{
   if(op&1<<25){const turn=op>>7&30,v=ror(op&255,turn);if(carry&&turn){flags=wflags=true;if(live&2){num(v>>>31);set(CF)}}num(v);return true}
   const rm=op&15,kind=op>>5&3;
   if(op&16){
    const rs=op>>8&15;
    if(rs===15||rm===15)return false;
    reg(rs);num(255);and();tee(X);num(63);get(X);num(63);e(73);pick();set(X);
    if(kind===3){
     reg(rm);reg(rs);rotr();
     if(carry){flags=wflags=true;if(!(live&2))return true;tee(T);get(T);num(31);shr();get(CF);reg(rs);num(255);and();pick();set(CF)}
     return true;
    }
    reg(rm);e(kind===2?172:173);
    if(carry)flags=wflags=true;
    if(carry&&live&2){
     flags=wflags=true;set(Q);
     get(Q);if(kind)e(66,1,134);get(X);e(173,[134,136,135][kind]);
     if(!kind)e(66,32,136);
     e(167);num(1);and();get(CF);get(X);pick();set(CF);
     get(Q);
    }
    get(X);e(173,[134,136,135][kind],167);
    return true;
   }
   let n=op>>7&31;
   if(!kind&&!n){reg(rm);return true}
   const bit=k=>{if(carry){flags=wflags=true;if(!(live&2))return;reg(rm);if(k){num(k);shr()}num(1);and();set(CF)}};
   if(kind===3&&!n){flags=true;get(CF);num(31);shl();reg(rm);num(1);shr();or();if(carry&&live&2){set(T);bit(0);get(T)}return true}
   n||=32;
   if(kind===0){bit(32-n);reg(rm);num(n);shl()}
   if(kind===1){bit(n-1);if(n===32)num(0);else{reg(rm);num(n);shr()}}
   if(kind===2){bit(n-1);reg(rm);num(Math.min(31,n));sar()}
   if(kind===3){bit(n-1);reg(rm);num(n);rotr()}
   return true;
  };
  const alu=op=>{
   const kind=op>>21&15,s=op>>20&1,rn=op>>16&15,rd=op>>12&15,logic=[0,1,8,9,12,13,14,15].includes(kind),quiet=kind>7&&kind<12;
   if(quiet&&!s||rd===15&&s&&!quiet)return false;
   if(!(op&1<<25)&&op&16&&rn===15&&kind!==13&&kind!==15)return false;
   if(!operand(op,logic&&s))return false;
   if(logic){
    set(B);
    if(kind!==13&&kind!==15)reg(rn);
    get(B);
    [()=>and(),()=>xor(),,,,,,,()=>and(),()=>xor(),,,()=>or(),()=>{},()=>{num(-1);xor();and()},()=>{num(-1);xor()}][kind]();
    if(s){tee(T);nz();fuse=null;if(!quiet)get(T);else return true}
   }else{
    if(!s){
     set(B);
     if(kind===2){reg(rn);get(B);sub()}
     if(kind===3){get(B);reg(rn);sub()}
     if(kind===4){reg(rn);get(B);add()}
     if(kind>4)flags=true;
     if(kind===5){reg(rn);get(B);add();get(CF);add()}
     if(kind===6){reg(rn);get(B);sub();get(CF);add();num(1);sub()}
     if(kind===7){get(B);reg(rn);sub();get(CF);add();num(1);sub()}
    }else{
     flags=wflags=true;
     set(B);reg(rn);set(T);
     const [a,b]=kind===3||kind===7?[B,T]:[T,B];
     if(kind===2||kind===3||kind===10){
      get(a);set(FA);get(b);set(FB);
      if(live&1||!quiet){get(FA);get(FB);sub();set(NZ)}
      if(live&2){get(FA);get(FB);e(79);set(CF)}
      if(live&4){get(FA);get(FB);xor();get(FA);get(FA);get(FB);sub();xor();and();num(31);shr();set(VF)}
      fuse='sub';
     }else if(kind===4||kind===11){
      get(a);get(b);add();set(NZ);
      if(live&2){get(NZ);get(a);e(73);set(CF)}
      if(live&4){get(a);get(NZ);xor();get(b);get(NZ);xor();and();num(31);shr();set(VF)}
      fuse=null;
     }else{
      if(kind!==5){get(b);num(-1);xor();set(b)}
      get(a);e(173);get(b);e(173,124);get(CF);e(173,124);set(Q);
      get(Q);e(167);set(NZ);
      if(live&2){get(Q);e(66,32,136,167);set(CF)}
      if(live&4){get(a);get(NZ);xor();get(b);get(NZ);xor();and();num(31);shr();set(VF)}
      fuse=null;
     }
     if(quiet)return true;
     get(NZ);
    }
   }
   if(rd===15){num(thumb?-2:-4);and();set(PC);find();return'end'}
   put(rd);return true;
  };
  const B=HOST;
  const offset=(op,up)=>{up?add():sub()};
  const memory=op=>{
   const byte=op>>22&1,up=op>>23&1,pre=op>>24&1,wb=op>>21&1,rn=op>>16&15,rd=op>>12&15,isLoad=op>>20&1,back=!pre||wb;
   if(op&1<<25&&op&16||back&&(rn===15||rn===rd)||rd===15&&(!isLoad||byte)||op&1<<25&&(op&15)===15)return false;
   const shift=()=>op&1<<25?operand(op&~(1<<25)&0xfff,false):num(op&4095);
   if(!back&&!(op&1<<25)&&(op&4095)===0)reg(rn);
   else if(pre){reg(rn);shift();offset(op,up)}
   else reg(rn);
   set(A);
   if(!pre){reg(rn);shift();offset(op,up);set(X)}
   if(isLoad){fetch(byte?0:2,0);set(T)}else{if(rd===15)return false;used|=1<<rd;save(byte?0:2,REG+rd)}
   if(back){get(pre?A:X);put(rn)}
   if(isLoad){get(T);if(rd===15){bx();return'end'}put(rd)}
   return true;
  };
  const half=op=>{
   const up=op>>23&1,pre=op>>24&1,wb=op>>21&1,rn=op>>16&15,rd=op>>12&15,isLoad=op>>20&1,kind=op>>5&3,back=!pre||wb,imm=op>>22&1,double=!isLoad&&kind>1;
   if(!pre&&wb||rd===15||back&&(rn===15||rn===rd||double&&rn===rd+1)||double&&(rd&1||rd===14)||!imm&&(op&15)===15)return false;
   const shift=()=>imm?num(op>>4&240|op&15):reg(op&15);
   reg(rn);if(pre){shift();offset(op,up)}set(A);
   if(!pre){reg(rn);shift();offset(op,up);set(X)}else if(back){get(A);set(X)}
   if(double){
    if(kind===2){fetch(2,0);set(T);get(A);num(4);add();set(A);fetch(2,0);set(U)}
    else{used|=3<<rd;save(2,REG+rd);get(A);num(4);add();set(A);save(2,REG+rd+1)}
   }else if(isLoad){fetch(kind===2?0:1,kind>1?1:0);set(T)}
   else{used|=1<<rd;save(1,REG+rd)}
   if(back){get(X);put(rn)}
   if(double&&kind===2){get(T);put(rd);get(U);put(rd+1)}
   if(isLoad){get(T);put(rd)}
   return true;
  };
  const span=(n,fast,late)=>{
   page();num(0);ne();get(A);num(4095);and();num(4096-4*n);e(77);and();
   open();at();set(P);fast();other();late();close();
  };
  const many=op=>{
   const up=op>>23&1,pre=op>>24&1,wb=op>>21&1,rn=op>>16&15,isLoad=op>>20&1,list=[];
   for(let i=0;i<16;i++)if(op>>i&1)list.push(i);
   const n=list.length;
   if(op&1<<22||rn===15||!n||!isLoad&&op&32768)return false;
   if(wb&&op>>rn&1&&(isLoad||list[0]!==rn))return false;
   reg(rn);
   const low=up?pre?4:0:pre?-4*n:4-4*n;
   if(low){num(low);add()}set(A);
   for(const r of list)if(r<15)used|=1<<r;
   if(isLoad){
    if(wb){reg(rn);num(up?4*n:-4*n);add();put(rn)}
    const base=op>>rn&1;
    const each=(r,back)=>{if(r===15)set(T);else put(r)};
    span(n,()=>list.forEach((r,i)=>{get(P);o.push(40,0,...uleb(i*4));each(r)}),()=>list.forEach((r,i)=>{guest(i*4);call('l32');each(r)}));
    if(op&32768){get(T);bx();return'end'}
   }else{
    span(n,()=>list.forEach((r,i)=>{get(P);get(REG+r);o.push(54,0,...uleb(i*4))}),()=>list.forEach((r,i)=>{guest(i*4);get(REG+r);call('s32')}));
    if(wb){reg(rn);num(up?4*n:-4*n);add();put(rn)}
   }
   return true;
  };
  const multiply=op=>{
   const rd=op>>16&15,rn=op>>12&15,rs=op>>8&15,rm=op&15,s=op>>20&1,kind=op>>21&7;
   if(rd===15||rs===15||rm===15||rn===15)return false;
   if(kind<2){reg(rm);reg(rs);e(108);if(kind){reg(rn);add()}if(s){tee(T);nz();fuse=null;get(T)}put(rd);return true}
   if(kind===3||kind===2&&s)return false;
   if(rd===rn)return false;
   const wide=kind>5?172:173;
   reg(rm);e(wide);reg(rs);e(wide,126);
   if(kind===2){reg(rd);e(173,124);reg(rn);e(173,124)}
   if(kind&1){reg(rd);e(173,66,32,134);reg(rn);e(173,132,124)}
   set(Q);
   get(Q);e(167);put(rn);get(Q);e(66,32,136,167);put(rd);
   if(s){reg(rd);reg(rn);num(0);ne();or();nz();fuse=null}
   return true;
  };
  const lock=op=>{
   const rn=op>>16&15,rd=op>>12&15,rm=op&15,kind={12:2,14:0,15:1}[op>>21&15];
   if(kind===undefined||rn===15||rd===15)return false;
   reg(rn);set(A);
   if(op>>20&1){
    get(CPU);num(1);e(58,0,...uleb(908));get(CPU);get(A);num(-8);and();store(904);
    fetch(kind,0);put(rd);return true;
   }
   if(rm===15)return false;
   used|=1<<rm;
   num(1);set(T);
   get(CPU);e(45,0,...uleb(908));num(1);eq();get(CPU);load(904);get(A);num(-8);and();eq();and();
   open();get(CPU);num(0);e(58,0,...uleb(908));get(CPU);num(-1);store(904);save(kind,REG+rm);num(0);set(T);close();
   get(T);put(rd);return true;
  };
  const halves=(n,top)=>{reg(n);if(top){num(16);sar()}else e(193)};
  const signedMul=op=>{
   const kind=op>>21&3,rd=op>>16&15,rn=op>>12&15,rs=op>>8&15,rm=op&15,x=op>>5&1,y=op>>6&1;
   if(rd===15||rs===15||rm===15)return false;
   if(kind===3){halves(rm,x);halves(rs,y);e(108);put(rd);return true}
   if(kind===1&&x){reg(rm);e(172);halves(rs,y);e(172,126,66,16,135,167);put(rd);return true}
   if(kind===2){if(rd===rn)return false;halves(rm,x);halves(rs,y);e(108,172);reg(rd);e(173,66,32,134);reg(rn);e(173,132,124);set(Q);get(Q);e(167);put(rn);get(Q);e(66,32,136,167);put(rd);return true}
   return false;
  };
  const media=op=>{
   const rn=op>>16&15,rd=op>>12&15,rm=op&15,kind=op>>20&255;
   if((op&0x0f8003f0)===0x06800070){
    const what=op>>20&7,turn=op>>7&24;
    if(rd===15||rm===15)return false;
    if(what===0||what===4){
     reg(rm);if(turn){num(turn);rotr()}set(T);
     const part=(k)=>{get(T);if(k){num(16);shr()}if(what===4){num(255);and()}else e(192)};
     if(rn===15){part(0);num(65535);and();part(1);num(16);shl();or()}
     else{reg(rn);part(0);add();num(65535);and();reg(rn);num(16);shr();part(1);add();num(16);shl();or()}
     put(rd);return true;
    }
    if(![2,3,6,7].includes(what))return false;
    if(rn!==15)reg(rn);
    reg(rm);if(turn){num(turn);rotr()}
    if(what===2)e(192);if(what===3)e(193);if(what===6){num(255);and()}if(what===7){num(65535);and()}
    if(rn!==15)add();
    put(rd);return true;
   }
   if(rd===15||rm===15)return kind===0x75&&rd===15&&rm!==15?top(op):false;
   const swap=()=>{reg(rm);num(24);rotr();num(0xff00ff);and();reg(rm);num(0xff00ff);and();num(8);rotr();or()};
   if((op&0x0fff0ff0)===0x06bf0f30){swap();put(rd);return true}
   if((op&0x0fff0ff0)===0x06bf0fb0){swap();num(16);rotr();put(rd);return true}
   if((op&0x0fff0ff0)===0x06ff0fb0){swap();num(16);shr();e(193);put(rd);return true}
   if((op&0x0ff00030)===0x06800010){
    const n=op>>7&31;
    if(rn===15)return false;
    if(op&64){reg(rn);num(-65536);and();reg(rm);num(n||31);sar();num(65535);and();or()}
    else{reg(rn);num(65535);and();reg(rm);if(n){num(n);shl()}num(-65536);and();or()}
    put(rd);return true;
   }
   if((op&0x0fa00030)===0x06a00010){
    const n=op>>7&31,wide=op>>16&31,signed=!(op&1<<22),low=signed?-(2**wide):0,high=signed?2**wide-1:2**wide-1;
    reg(rm);if(op&64){num(n||31);sar()}else if(n){num(n);shl()}
    set(X);
    get(X);num(low);get(X);num(low);e(74);pick();set(T);
    get(T);num(high);get(T);num(high);e(72);pick();set(T);
    get(T);get(X);ne();open();get(CPU);get(CPU);load(792);num(1<<27);or();store(792);close();
    get(T);put(rd);return true;
   }
   return top(op);
  };
  const top=op=>{
   const rd=op>>16&15,ra=op>>12&15,rs=op>>8&15,rm=op&15;
   if((op&0x0ff000d0)===0x07500010){
    if(rd===15||rs===15||rm===15)return false;
    if(ra!==15){reg(ra);e(173,66,32,134)}
    reg(rm);e(172);reg(rs);e(172,126);
    if(ra!==15)e(124);
    if(op&32)e(66,...sleb64(0x80000000),124);
    e(66,32,136,167);put(rd);return true;
   }
   return false;
  };
  const sleb64=n=>{const out=[];for(;;){const b=n%128;n=Math.floor(n/128);if(!n&&b<64){out.push(b);return out}out.push(b|128)}};
  const narrow=()=>{
   if(!mode){e(182);return}
   tee(D);e(189);e(66,...sleb64neg29,131);e(191,182);set(FT);
   get(D);e(153);tee(D3);e(68,0,0,0,0,0,0,16,56,99);get(D3);e(68,0,0,0,0,0,0,240,71,102);or();
   open();get(D3);e(68,0,0,0,0,0,0,240,127,98);open();
   e(67,0,0,0,0);e(67,255,255,127,127);get(D3);e(68,0,0,0,0,0,0,16,56,99);pick();get(FT);e(152);set(FT);
   close();close();
   get(FT);
  };
  const sleb64neg29=(()=>{let n=-(1n<<29n);const out=[];for(;;){const b=Number(n&127n);n>>=7n;if(n===-1n&&b&64){out.push(b);return out}out.push(b|128)}})();
  const sum=()=>{
   if(!mode){e(182);set(FT);e(182);get(FT);e(146);return}
   set(E);set(D2);
   get(D2);get(E);e(160);set(D);
   get(D);get(D2);e(161);get(E);e(98);get(D);get(E);e(161);get(D2);e(98);or();
   open();
   get(D);get(D2);e(161);set(D3);
   get(D2);get(D);get(D3);e(161);e(161);get(E);get(D3);e(161);e(160);set(D3);
   get(D3);e(68,0,0,0,0,0,0,0,0,98);get(D3);e(189);get(D);e(189,133,66,0,83);and();
   open();get(D);e(189,66,1,125,191);set(D);close();
   close();
   get(D);narrow();
  };
  const FT=72,D2=73,D3=74;
  const wide=n=>{sget(n);e(187)};
  const float=op=>{
   if(op&256)return double(op);
   const d=op>>11&30|op>>22&1,n=op>>15&30|op>>7&1,m=op<<1&30|op>>5&1,kind=op>>20&8|op>>19&4|op>>19&2|op>>6&1;
   const which=(op>>23&1)<<3|(op>>21&1)<<2|(op>>20&1)<<1|op>>6&1;
   if(which<9)math=true;
   const mul=()=>{sget(n);sget(m);if(mode)call('fmul');else e(148);if(op&64)e(140)};
   if(which<4){sget(d);if(which>1)e(140);mul();if(mode)call('fadd');else e(146);sput(d);return true}
   if(which<6){mul();sput(d);return true}
   if(which<8){sget(n);sget(m);if(op&64)e(140);if(mode)call('fadd');else e(146);sput(d);return true}
   if(which===8){if(op&64)return false;sget(n);sget(m);if(mode)call('fdiv');else e(149);sput(d);return true}
   if(which!==15)return false;
   const what=op>>16&15,z=op>>7&1;
   if(what===0){sget(m);if(z)e(139);sput(d);return true}
   if(what===1){if(z){math=true;wide(m);e(159);trim()}else{sget(m);e(140)}sput(d);return true}
   if(what===5&&op&47)return false;
   if(what===4||what===5){compare(()=>wide(d),()=>what===5?e(68,0,0,0,0,0,0,0,0):wide(m));return true}
   if(what===7&&z){if(op>>22&1)return false;wide(m);dput(op>>12&15);return true}
   if(what===8){math=true;sget(m);e(188,z?183:184);trim();sput(d);return true}
   if(what===12||what===13){if(!z)math=true;sget(m);if(!z&&!mode)return false;e(252,what===13?0:1,190);sput(d);return true}
   return false;
  };
  const dget=n=>{sget(2*n+1);e(188,173,66,32,134);sget(2*n);e(188,173,132,191)};
  const dput=n=>{e(189);set(Q);get(Q);e(167,190);sput(2*n);get(Q);e(66,32,136,167,190);sput(2*n+1)};
  const double=op=>{
   const d=op>>12&15,n=op>>16&15,m=op&15,which=(op>>23&1)<<3|(op>>21&1)<<2|(op>>20&1)<<1|op>>6&1,what=op>>16&15,z=op>>7&1;
   if(which!==15)return false;
   if(what===7&&z){if(op&32)return false;math=true;dget(m);trim();sput(op>>11&30|op>>22&1);return true}
   if((what===12||what===13)&&z){if(op&32)return false;dget(m);e(252,what===13?2:3,190);sput(op>>11&30|op>>22&1);return true}
   if(op>>22&1)return false;
   if(what===8){sget(op<<1&30|op>>5&1);e(188,z?183:184);dput(d);return true}
   if(op&32)return false;
   if(what===0){dget(m);if(z)e(153);dput(d);return true}
   if(what===1&&!z){dget(m);e(154);dput(d);return true}
   if(what===5&&op&15)return false;
   if(what===4||what===5){compare(()=>dget(d),()=>what===5?e(68,0,0,0,0,0,0,0,0):dget(m));return true}
   return false;
  };
  const trim=()=>{if(mode)call('fnar');else e(182)};
  const fold=()=>{get(FC);num(1);eq();open();get(FX);get(FY);call('fcmp');set(FC);close()};
  const compare=(a,b)=>{
   a();set(FX);b();set(FY);fflags=true;
   num(1);set(FC);
   if(fuse==='float')fuse=null;
   fresh=true;
  };
  let fresh=false;
  const move=op=>{
   if((op&0x0fe00f7f)===0x0e000a10){
    const n=op>>15&30|op>>7&1,rt=op>>12&15;
    if(rt===15)return false;
    if(op>>20&1){sget(n);e(188);put(rt)}else{reg(rt);e(190);sput(n)}
    return true;
   }
   if((op&0x0fff0fff)===0x0ef10a10){
    const rt=op>>12&15;
    if(rt!==15)return false;
    fflags=flags=wflags=true;
    if(live)fold();
    if(live&2){get(FC);num(29);shr();num(1);and();set(CF)}
    if(live&4){get(FC);num(28);shr();num(1);and();set(VF)}
    if(live&1){num(-1);num(0);num(1);get(FC);num(1<<30);and();pick();get(FC);num(0);e(72);pick();set(NZ)}
    fuse=fresh?'float':null;
    return true;
   }
   if((op&0x0fd00fff)===0x0e000b10||(op&0x0fd00fff)===0x0e100b10){
    const n=(op>>16&15)*2+(op>>21&1),rt=op>>12&15;
    if(rt===15||op&128)return false;
    if(op>>20&1){sget(n);e(188);put(rt)}else{reg(rt);e(190);sput(n)}
    return true;
   }
   return false;
  };
  const pair=op=>{
   const rt=op>>12&15,ru=op>>16&15,m=op&256?(op&15)*2:op<<1&30|op>>5&1;
   if(rt===15||ru===15||m===31||op&256&&op&32)return false;
   if(op>>20&1){if(rt===ru)return false;sget(m);e(188);put(rt);sget(m+1);e(188);put(ru)}
   else{reg(rt);e(190);sput(m);reg(ru);e(190);sput(m+1)}
   return true;
  };
  const floats=op=>{
   const up=op>>23&1,pre=op>>24&1,wb=op>>21&1,rn=op>>16&15,isLoad=op>>20&1,dbl=op>>8&1,d=dbl?(op>>12&15)*2:op>>11&30|op>>22&1,imm=(op&255)*4;
   if(dbl&&op>>22&1)return false;
   if(pre&&!wb){
    reg(rn);if(imm){num(up?imm:-imm);add()}set(A);
    const n=dbl?2:1;
    if(n===1){if(isLoad){fetch(2,0);e(190);sput(d)}else{sget(d);e(188);set(T);save(2,T)}return true}
    words(d,2,isLoad);return true;
   }
   if(pre===up||rn===15)return false;
   const n=dbl?(op&254):op&255;
   if(!n||d+n>32||n>32)return false;
   reg(rn);if(!up){num(-imm);add()}set(A);
   get(A);set(X);
   words(d,n,isLoad);
   if(wb){get(X);if(up){num(imm);add()}put(rn)}
   return true;
  };
  const words=(d,n,isLoad)=>{
   for(let i=0;i<n;i++){sused|=1<<d+i;if(isLoad)swrote|=1<<d+i}
   const range=Array.from({length:n},(_,i)=>i);
   if(isLoad)span(n,()=>range.forEach(i=>{get(P);o.push(42,0,...uleb(i*4));set(S+d+i)}),()=>range.forEach(i=>{guest(i*4);call('l32');e(190);set(S+d+i)}));
   else span(n,()=>range.forEach(i=>{get(P);get(S+d+i);o.push(56,0,...uleb(i*4))}),()=>range.forEach(i=>{guest(i*4);get(S+d+i);e(188);call('s32')}));
  };
  const emit=(op,pc)=>{
   now=pc;
   if(op>>>28===15){
    if((op&0x0d70f000)===0x0550f000)return true;
    if(op===0xf57ff01f){get(CPU);num(0);e(58,0,...uleb(908));get(CPU);num(-1);store(904);return true}
    if((op&0x0e000000)===0x0a000000&&!thumb){num(pc+4);put(14);get(CPU);num(1);store(836);num(pc+8+(op<<8>>6)+(op>>23&2));set(PC);calling=true;leave();calling=false;return'end'}
    return false;
   }
   const top3=op>>25&7;
   if(top3===5){
    const to=pc+8+(op<<8>>6)|0;
    if(op>>24&1){num(pc+4);put(14);calling=true}
    jump(to>>>0);calling=false;return op>>>28===14?'end':true;
   }
   if((op&0x0fffffd0)===0x012fff10){
    const rm=op&15;
    if(op&32){if(rm===15)return false;reg(rm);num(pc+4);put(14);calling=true}else reg(rm);
    bx();calling=false;return'end';
   }
   if((op&0x0fff0ff0)===0x016f0f10){if((op&15)===15||(op>>12&15)===15)return false;reg(op&15);e(103);put(op>>12&15);return true}
   if((op&0x0fffffff)===0x0320f000||(op&0x0fffffff)===0x0320f001)return true;
   if([0x0e070f9a,0x0e070fba,0x0e070f95].includes(op&0x0fff0fff))return true;
   if((op&0x0fff0fff)===0x0e1d0f70){get(CPU);load(TLS);put(op>>12&15);return true}
   if(top3===0){
    if((op&0x90)===0x90){
     if(op&0x60)return half(op);
     if(!(op&0x01000000))return multiply(op);
     return(op&0xf00)===0xf00?lock(op):false;
    }
    if((op&0x01900000)===0x01000000){if((op&0x90)===0x80)return signedMul(op);return false}
    return alu(op);
   }
   if(top3===1)return alu(op);
   if(top3===2)return memory(op);
   if(top3===3)return op&16?media(op):memory(op);
   if(top3===4)return many(op);
   if((op&0xe00)!==0xa00)return false;
   if(top3===6)return(op&0x0fe00000)===0x0c400000?(op&0xd0)===0x10?pair(op):false:floats(op);
   if(op&1<<24)return false;
   return op&16?move(op):float(op);
  };
  const TLS=448;
  const order=[];labels=1;index=0;
  const probe=(op,pc)=>{
   const keep=[o,depth,fuse,used,wrote,sused,swrote,flags,fflags,math,wflags];
   o=[];track={use:0,def:0,to:[]};live=7;let result;
   const cond=op>>>28;
   result=emit(op,pc);
   [o,depth,fuse,used,wrote,sused,swrote,flags,fflags,math,wflags]=keep;
   return result;
  };
  if(start===null){
   const made=[],make=run=>{o=[];depth=0;run();e(11);made.push(o)};
   const impl=name=>{o.push(32,0,40,2,4,32,0,40,2,4,40,2,0,65,20,106,32,2);if(name>2)o.push(32,3);e(16,name)};
   for(const [load,kind,sign]of[[45,0],[47,1],[40,2],[58,3],[59,4],[54,5],[45,0,192],[47,1,193]]){
    const keep=kind>2;
    made.push([1,1,I32,32,1,32,2,65,12,118,65,2,116,106,40,2,0,34,3+keep,4,keep?VOID:I32,32,3+keep,32,2,65,255,31,113,106,...(keep?[32,3]:[]),load,0,0,5,...(()=>{o=[];impl(kind);return o})(),11,...(sign?[sign]:[]),11]);
   }
   const calc=(run,params)=>{o=[];depth=0;run();e(11);return pack([o],params)};
   mode=true;
   const both=()=>{o.push(32,0,187,32,1,187)};
   made.push(calc(()=>{both();e(162);narrow()}),calc(()=>{both();sum()}),calc(()=>{both();e(163);narrow()}),calc(()=>{o.push(32,0);narrow()},1));
   made.push([0,...(()=>{o=[];num(0x80000000);num(0x60000000);num(0x20000000);num(0x30000000);o.push(32,0);o.push(32,1);e(100);pick();o.push(32,0);o.push(32,1);e(97);pick();o.push(32,0);o.push(32,1);e(99);pick();e(11);return o})()]);
   return made;
  }
  const later=[],reach=to=>{if(leaders.has(to)||to===start)return;if(seen(to)){leaders.add(to);queue.push(to)}};
  while(queue.length||later.length){
   let pc=queue.length?queue.shift():later.shift();
   if(pc<0){pc=-pc;if(count>LIMIT/2||!insts.has(pc)&&seen(pc)<2)continue;leaders.add(pc)}
   while(!insts.has(pc)&&count<LIMIT){
    const op=read(pc);
    if(op===null)break;
    const kind=probe(op,pc);
    if(!kind){insts.set(pc,{op,bad:true});break}
    count++;
    const item={op,kind},cond=op>>>28,branch=cond!==15&&(op>>25&7)===5;
    insts.set(pc,item);
    if(branch){
     const to=(pc+8+(op<<8>>6))>>>0,link=op>>24&1;
     if(link)later.push(-to);else reach(to);
     item.ends=true;
     if(link||cond!==14)reach(pc+4);
     break;
    }
    if(kind==='end'){
     item.ends=true;
     const link=(op&0x0ffffff0)===0x012fff30||cond===15;
     if(cond<14||link)reach(pc+4);
     break;
    }
    pc+=4;
    if(leaders.has(pc))break;
   }
  }
  for(const pc of[...leaders].sort((a,b)=>a-b)){const item=insts.get(pc);if(item&&!item.bad)order.push(pc)}
  if(!order.includes(start))return null;
  for(const pc of[...leaders])if(!order.includes(pc))leaders.delete(pc);
  labels=order.length;
  const plan=order.map(from=>{const list=[];let pc=from;for(;;){const item=insts.get(pc);if(!item||item.bad)break;list.push([pc,item]);pc+=4;if(item.ends||leaders.has(pc))break}return{list,next:pc,marks:null,after:null,into:0}});
  const write=k=>{
   const {list,next,after}=plan[k],marks=[];
   index=k;o=[];depth=0;fuse=null;fresh=false;
   let group=14,ended=false,i=0;
   get(COUNT);num(list.length);add();set(COUNT);
   for(const [at,{op,ends}]of list){
    const cond=op>>>28===15?14:op>>>28;
    track={use:0,def:0,to:[]};marks.push(track);live=after?after[i]:7;i++;
    if(cond!==group){if(group!==14)close();group=cond;if(cond!==14){test(cond);open()}}
    const fresher=fresh,mark=wflags;
    wflags=false;
    const kind=emit(op,at),changed=wflags;
    wflags||=mark;
    if(cond!==14)track.def=0;
    if(cond!==14&&(changed||kind==='end'||ends)){close();group=14;if(changed)fuse=null}
    if(cond!==14&&fresh!==fresher)fresh=false;
    if(kind==='end'&&cond===14||ends&&cond===14&&(op>>25&7)===5)ended=true;
   }
   track={use:0,def:0,to:[]};marks.push(track);
   if(group!==14)close();
   if(!ended)jump(next);
   e(11);
   plan[k].marks=marks;
   return o;
  };
  order.forEach((_,k)=>write(k));
  for(let moved=true;moved;){
   moved=false;
   for(let k=order.length-1;k>=0;k--){
    const item=plan[k];let need=0;item.after=[];
    for(let i=item.marks.length-1;i>=0;i--){const m=item.marks[i];item.after[i]=need;need=need&~m.def|m.use;for(const to of m.to)need|=plan[to].into}
    if(need!==item.into){item.into=need;moved=true}
   }
  }
  const bodies=order.map((_,k)=>write(k));
  const head=[];track={use:0,def:0,to:[]};
  o=head;
  if(math){get(CPU);load(FP);num(0x00f70000);and();num(mode?0x00c00000:0);ne();e(4,VOID);if(chain){num(chain.sum);load(0);num(chain.sum);num(0);store(0)}else num(0);e(15,11)}
  get(CPU);load(68);set(PC);num(-1);set(K);
  get(CPU);load(4);load(0);load(20);set(PT);
  for(let i=0;i<15;i++)if((used|wrote)>>i&1){get(CPU);load(8+4*i);set(REG+i)}
  for(let i=0;i<32;i++)if((sused|swrote)>>>i&1){get(CPU);o.push(42,2,...uleb(EXT+4*i));set(S+i)}
  if(flags){get(CPU);load(820);set(CF);get(CPU);load(824);set(VF);num(-1);get(CPU);load(816);eqz();get(CPU);load(812);pick();set(NZ)}
  if(fflags){get(CPU);load(FP);num(0xf0000000);and();set(FC)}
  e(2,VOID,3,VOID);
  get(COUNT);get(BUDGET);e(79,13,1);
  get(K);num(0);e(72);open();
  const search=(from,to)=>{
   if(to-from<3){
    for(let i=from;i<to;i++){get(PC);num(order[i]);eq();if(i===to-1){eqz();e(13,...uleb(depth+1));num(i);set(K)}else{open();num(i);set(K);other()}}
    for(let i=from;i<to-1;i++)close();
    return;
   }
   const mid=from+to>>1;
   get(PC);num(order[mid]);e(73);open();search(from,mid);other();search(mid,to);close();
  };
  depth=1;search(0,labels);close();
  for(let i=0;i<labels;i++)e(2,VOID);
  get(K);e(14);o.push(...uleb(labels-1));
  for(let i=0;i<labels;i++)o.push(...uleb(i));
  e(11);
  const tail=[];
  o=tail;
  e(11);
  get(CPU);get(PC);store(68);
  for(let i=0;i<15;i++)if(wrote>>i&1){get(CPU);get(REG+i);store(8+4*i)}
  for(let i=0;i<32;i++)if(swrote>>>i&1){get(CPU);get(S+i);o.push(56,2,...uleb(EXT+4*i))}
  if(wflags){get(CPU);get(CF);store(820);get(CPU);get(VF);store(824);get(CPU);get(NZ);eqz();store(816);get(CPU);get(NZ);num(31);shr();store(812)}
  if(fflags){fold();get(CPU);get(CPU);load(FP);num(0x0fffffff);and();get(FC);or();store(FP)}
  if(chain){
   get(COUNT);get(BUDGET);e(73);open();
   num(chain.table);get(PC);num(1);shr();num(SLOTS-1);and();num(3);shl();add();tee(A);load(0);get(PC);eq();open();
   get(A);load(4);tee(T);num(0);e(74);open();
   num(chain.sum);num(chain.sum);load(0);get(COUNT);add();store(0);
   get(CPU);get(BUDGET);get(COUNT);sub();get(T);e(19,0,0);
   close();close();close();
   num(chain.sum);load(0);get(COUNT);add();num(chain.sum);num(0);store(0);e(11);
  }else{get(COUNT);e(11)}
  return{code:pack([head,...bodies,tail]),entries:order,low:Math.min(...insts.keys()),high:Math.max(...insts.keys())+4,size:count};
 }
 const text=s=>[s.length,...[...s].map(c=>c.charCodeAt(0))],vec=list=>[...uleb(list.length),...list.flat()];
 const NAMES=['jit_r8','jit_r16','jit_r32','jit_w8','jit_w16','jit_w32'];
 const wrap=(types,froms,mine,bodies,memory,names)=>{
  const shared=typeof SharedArrayBuffer!=='undefined'&&memory.buffer instanceof SharedArrayBuffer,pages=memory.buffer.byteLength/65536;
  const out=[0,97,115,109,1,0,0,0],section=(id,data)=>{out.push(id,...uleb(data.length));for(const b of data)out.push(b)};
  section(1,vec(types));
  section(2,vec([...froms.map(([name,type])=>[...text('e'),...text(name),0,type]),...(chain?[[...text('e'),...text('t'),1,112,0,1]]:[]),[...text('e'),...text('m'),2,...(shared?[3,...uleb(pages),...uleb(pages)]:[0,...uleb(1)])]]));
  section(3,vec(mine.map(type=>[type])));
  section(7,vec(names.map((name,i)=>[...text(name),0,...uleb(froms.length+i)])));
  const code=[...uleb(bodies.length)];
  for(const body of bodies){for(const b of uleb(body.length))code.push(b);for(const b of body)code.push(b)}
  section(10,code);
  return new Uint8Array(out);
 };
 const L=[96,3,I32,I32,I32,1,I32],W=[96,4,I32,I32,I32,I32,0],HT=[2,2,2,3,3,3,2,2,4,4,4,5,6],TY=[[96,2,I32,I32,1,I32],[96,3,I32,I32,I32,0],L,W,[96,2,F32,F32,1,F32],[96,1,F64,1,F32],[96,2,F64,F64,1,I32]];
 const helpers=(from,memory)=>new WebAssembly.Instance(new WebAssembly.Module(wrap(TY,NAMES.map((name,i)=>[name,i<3?2:3]),HT,region(null,0,null,true),memory,HELP)),{e:{...from,m:memory}}).exports;
 const assemble=(list,memory)=>wrap(TY,HELP.map((name,i)=>[name,HT[i]]),list.map(()=>0),list.map(item=>item.code),memory,list.map((_,i)=>'f'+i));
 function start(module){
  const {native:{table,memory},raw}=module;
  if(!raw.jit)return null;
  const bytes=SLOTS*8+32+QUEUE*4,base=raw.malloc(bytes+16)+15&~15,words=new Uint32Array(memory.buffer),imports={m:memory,t:table},head=base+SLOTS*8>>2;
  words.fill(0,base>>2,base+bytes>>2);
  Object.assign(imports,helpers(raw,memory));
  if(WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,10,6,1,4,0,18,0,11])))chain={table:base,sum:base+bytes-4};
  words[head+2+QUEUE]=-1000;
  raw.jit.value=base;
  const wait=[],regions=new Set,spare=[];
  let busy=0,live=0;
  const slot=pc=>base+(pc>>>1&SLOTS-1)*8>>2;
  const place=run=>{if(!spare.length){const from=table.length;table.grow(256);for(let i=255;i>=0;i--)spare.push(from+i)}const at=spare.pop();table.set(at,run);return at};
  const build=async list=>{
   const code=WebAssembly.compile(assemble(list,memory));
   for(const item of list){item.bytes=item.code.length;item.code=null}
   busy++;
   try{
    const {exports}=new WebAssembly.Instance(await code,{e:imports});
    list.forEach((item,i)=>{
     if(item.dead)return;
     item.at=place(exports['f'+i]);item.slots=[];
     for(const pc of item.entries){const at=slot(pc);if((words[at+1]|0)>0)continue;words[at]=pc;words[at+1]=item.at;item.slots.push(at)}
     regions.add(item);
    });
   }catch(error){console.warn(error)}
   busy--;
  };
  return{
   tick(room=4){
    if(live>6e7&&!busy)this.drop();
    const count=words[head];
    if(count){for(let i=0;i<count;i++)wait.push(words[head+2+i]);words[head]=0}
    if(!wait.length||busy>2)return;
    const cpu=words[head+1],pages=words[words[words[cpu+4>>2]>>2]+20>>2]>>2,mode=(words[cpu+508>>2]>>>22&3)===3,from=performance.now(),list=[];
    const read=pc=>{const page=words[pages+(pc>>>12)];return page?words[page+(pc&4095)>>2]:null};
    const seen=pc=>{const at=slot(pc),n=words[at+1]|0;return words[at]!==pc?n>0?1:0:n>0||n<-40?2:1};
    while(wait.length&&performance.now()-from<room){
     const pc=wait.shift(),at=slot(pc);
     if(pc&1)continue
     if(words[at]===pc&&(words[at+1]|0)>0)continue;
     const item=region(pc,0,read,mode,seen);
     if(item){list.push(item);regions.add(item);live+=item.code.length}
    }
    if(list.length)build(list);
   },
   drop(low=0,high=2**32){
    for(const item of regions){
     if(item.high<=low||item.low>=high)continue;
     item.dead=true;regions.delete(item);live-=item.bytes??0;
     for(const at of item.slots??[])if(words[at+1]===item.at){words[at]=0;words[at+1]=0}
     if(item.at)spare.push(item.at);
    }
   }
  };
 }
 return{region,assemble,helpers,start,NAMES};
})();
