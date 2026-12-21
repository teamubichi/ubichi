// Add cooperative polls to guest loop headers, using the existing private
// scheduler table slot. No guest addresses, state, or branch depths change.
window.installTomPolls = (bytes, bodies, names, slot, waitType) => {
  const leb = (at) => { let n=0,m=1,x; do{x=bytes[at++];n+=(x&127)*m;m*=128;}while(x&128);return [n,at]; };
  const encode = n => { const out=[];do{const b=n&127;n>>>=7;out.push(n?b|128:b);}while(n);return out; };
  const poll = new Uint8Array([0x41,0x7e,0x41,0,0x44,0,0,0,0,0,0,0,0,0x41,...encode(slot),0x11,...encode(waitType),0,0x1a]);
  const replacements = new Map();
  for (const [k,name] of names) {
    if (!/^f_[a-f0-9]+$/.test(name) && !['rt_call','sem_timedwait','fiber_thread'].includes(name)) continue;
    const [,start,end] = bodies[k], points=[];
    let [locals,i]=leb(start);
    while(locals--){i=leb(i)[1];i++;}
    if (name==='rt_call' || /^f_515b/.test(name)) points.push(i);
    const immediate=()=>{i=leb(i)[1];};
    while(i<end){
      const op=bytes[i++];
      if([2,3,4,6].includes(op)){immediate();if(op===3)points.push(i);}
      else if([7,8,9,12,13,16,18,32,33,34,35,36,37,38,63,64,65,66,208,210].includes(op))immediate();
      else if(op===14){const[n,j]=leb(i);i=j;for(let q=0;q<=n;q++)immediate();}
      else if(op===17||op===19){immediate();immediate();}
      else if(op>=40&&op<=62){immediate();immediate();}
      else if(op===67)i+=4;
      else if(op===68)i+=8;
      else if(op===254){const[sub,j]=leb(i);i=j;if(sub===3)i++;else{immediate();immediate();}}
      else if(op===252){const[sub,j]=leb(i);i=j;if([8,10,12,14].includes(sub)){immediate();immediate();}else if(sub>=9)immediate();}
      else if(op===253){const[sub,j]=leb(i);i=j;if(sub<=11||sub===92||sub===93){immediate();immediate();}else if(sub===12||sub===13)i+=16;else if(sub>=21&&sub<=34)i++;else if(sub>=84&&sub<=91){immediate();immediate();i++;}}
      else if(op===251)throw Error('Unsupported guest GC opcode');
    }
    if(i!==end)throw Error('Invalid guest instruction boundary: '+name);
    if(!points.length)continue;
    const size=end-start+poll.length*points.length, prefix=encode(size);
    const out=new Uint8Array(prefix.length+size);out.set(prefix);let pos=prefix.length,from=start;
    for(const at of points){out.set(bytes.subarray(from,at),pos);pos+=at-from;out.set(poll,pos);pos+=poll.length;from=at;}
    out.set(bytes.subarray(from,end),pos);replacements.set(k,out);
  }
  return replacements;
};
