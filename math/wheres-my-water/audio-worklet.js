class WmwPCM extends AudioWorkletProcessor {
 constructor(options){super();var p=options.processorOptions;this.capacity=p.capacity;this.rate=p.rate;this.prime=p.prime;this.state=p.buffer?new Int32Array(p.buffer,0,16):null;this.ring=p.buffer?new Float32Array(p.buffer,64):new Float32Array(p.capacity*2);this.read=0;this.write=0;this.fraction=0;this.playing=false;this.gain=0;this.underruns=0;this.ticks=0;this.port.onmessage=e=>{if(e.data.type==='reset'){this.playing=false;this.gain=0;this.fraction=0;if(!this.state)this.read=this.write;}else if(e.data.type==='pcm'){var a=e.data.samples,n=a.length/2;if(n>this.capacity-(this.write-this.read))return;for(var i=0;i<n;i++){var q=((this.write+i)%this.capacity)*2;this.ring[q]=a[i*2];this.ring[q+1]=a[i*2+1];}this.write+=n;}};}
 process(inputs,outputs){var out=outputs[0],l=out[0],r=out[1],read=this.state?Atomics.load(this.state,0)>>>0:this.read,write=this.state?Atomics.load(this.state,1)>>>0:this.write,available=(write-read)>>>0,step=this.rate/sampleRate;
  if(!this.playing&&available>=this.prime)this.playing=true;
  for(var i=0;i<l.length;i++){
   available=(write-read)>>>0;
   if(!this.playing||available<2){if(this.playing){this.playing=false;this.gain=0;this.fraction=0;}if(write)this.underruns++;continue;}
   // old audio bug
   var target=available<256?available/256:1;this.gain+=Math.max(-1/128,Math.min(1/128,target-this.gain));
   var a=(read%this.capacity)*2,b=((read+1)%this.capacity)*2;
   l[i]=(this.ring[a]+(this.ring[b]-this.ring[a])*this.fraction)*this.gain;
   r[i]=(this.ring[a+1]+(this.ring[b+1]-this.ring[a+1])*this.fraction)*this.gain;
   this.fraction+=step;var n=Math.floor(this.fraction);read=(read+n)>>>0;this.fraction-=n;
  }
  this.read=read;if(this.state){Atomics.store(this.state,0,read|0);Atomics.store(this.state,2,this.underruns|0);}else if(++this.ticks%16===0)this.port.postMessage({type:'stats',read:read,underruns:this.underruns});return true;
 }
}
registerProcessor('wmw-pcm',WmwPCM);
