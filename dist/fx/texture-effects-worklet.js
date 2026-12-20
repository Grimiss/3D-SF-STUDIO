/* Independent stereo texture processors; preallocated bounded delay buffers. */
class SFTextureProcessor extends AudioWorkletProcessor {
 constructor(options){super();this.kind=options.processorOptions.kind;this.morph=this.kind==='MORPHOSCOPE';this.target={SHIMMER:0,TEXTURE:0,SMOOTH:65,BITCRUSHER:0,VINYL:0,CASSETTE:0};this.vin=0;this.cas=0;this.rng=(Math.random()*4294967295)>>>0||1;this.dropLeft=0;this.dropDepth=0;this.sh=0;this.tx=0;this.sm=.65;this.cr=0;this.phase=0;this.grainPhase=0;this.i=0;this.clock=0;this.size=Math.ceil(sampleRate*(this.morph?.5:.025))+4;this.channels=Array.from({length:2},()=>({buf:new Float32Array(this.size),low:0,hold:0,cassLow:0,noiseLow:0,rumble:0,clickFast:0,clickSlow:0}));this.dead=false;this.port.onmessage=e=>{if(e.data?.type==='dispose'){this.dead=true;return;}for(const k of Object.keys(this.target)){const v=e.data?.[k];if(Number.isFinite(v))this.target[k]=Math.max(0,Math.min(100,v));}};}
 random(){let x=this.rng;x^=x<<13;x^=x>>>17;x^=x<<5;this.rng=x>>>0;return this.rng/4294967296;}
 read(c,delay){const n=this.size,pos=(this.i-delay+n)%n,j=Math.floor(pos),f=pos-j;return c.buf[j]+(c.buf[(j+1)%n]-c.buf[j])*f;}
 process(inputs,outputs){if(this.dead)return false;const input=inputs[0]||[],output=outputs[0];if(!output?.length)return true;const n=output[0].length,t=this.target,rate=1-Math.exp(-1/(sampleRate*(.008+.085*this.sm))),tau=2*Math.PI,shiftLen=sampleRate*.070;
  if(!this.morph){
   const crTarget=t.BITCRUSHER/100,vinTarget=t.VINYL/100,casTarget=t.CASSETTE/100;
   const smoothAmount=1-Math.exp(-1/(sampleRate*.02)),fastDecay=Math.exp(-1/(sampleRate*.00022)),slowDecay=Math.exp(-1/(sampleRate*.0016)),rumbleA=1-Math.exp(-tau*55/sampleRate),hissA=1-Math.exp(-tau*1600/sampleRate);
   for(let i=0;i<n;i++){
    this.cr+=(crTarget-this.cr)*rate;this.vin+=(vinTarget-this.vin)*smoothAmount;this.cas+=(casTarget-this.cas)*smoothAmount;
    if(vinTarget===0&&this.vin<1e-6)this.vin=0;if(casTarget===0&&this.cas<1e-6)this.cas=0;
    const v=this.vin,c=this.cas,sec=this.clock/sampleRate;
    // Sparse mechanical impulses, not continuous low-frequency bubbling.
    const click=v>0&&this.random()<v*(1.5+16*v)/sampleRate?(this.random()<.5?-1:1)*(.012+.15*Math.pow(this.random(),4)):0;
    if(c>0&&this.dropLeft<=0&&this.random()<c*.42/sampleRate){this.dropLeft=Math.round(sampleRate*(.025+.055*this.random()));this.dropLength=this.dropLeft;this.dropDepth=.22+.40*this.random();}
    const drop=this.dropLeft>0?this.dropDepth*c*Math.sin(Math.PI*this.dropLeft/this.dropLength)**2:0;if(this.dropLeft>0)this.dropLeft--;
    // Fractional stereo-coherent delay gives real speed variation. At zero
    // both controls are sample-exact transparent, including the delay path.
    const delay=sampleRate*(v*(.0011+.00065*Math.sin(tau*(5/9)*sec)) + c*(.00135+.00070*Math.sin(tau*.47*sec)+.00013*Math.sin(tau*6.8*sec)+.00006*Math.sin(tau*11.3*sec)));
    const cut=Math.min(sampleRate*.45,15000-10000*c),lpA=1-Math.exp(-tau*cut/sampleRate);
    const cr=this.cr,period=Math.max(1,Math.round(1+cr*cr*63)),levels=Math.pow(2,Math.max(2,16-14*cr)),amount=Math.min(1,cr*4),sample=this.clock%period===0;
    for(let ch=0;ch<output.length;ch++){
     const q=this.channels[ch%2],x=input[ch]?.[i]??input[0]?.[i]??0;q.buf[this.i]=x;
     let y=delay>0?this.read(q,delay):x;
     // Cassette: softened highs, subtle saturation, hiss and brief dropouts.
     q.cassLow+=lpA*(y-q.cassLow);if(c>0){y+=(q.cassLow-y)*c;const drive=1+1.6*c;y+=(Math.tanh(y*drive)/drive-y)*c*.45;y*=1-drop;}
     if(v>0||c>0){const white=this.random()*2-1;q.noiseLow+=hissA*(white-q.noiseLow);q.rumble+=rumbleA*(white-q.rumble);const high=white-q.noiseLow;
      if(click){const impulse=click*(.75+.5*this.random());q.clickFast+=impulse;q.clickSlow+=impulse;}
      // Opposite time constants make short, high-frequency crackles and pops.
      q.clickFast*=fastDecay;q.clickSlow*=slowDecay;
      y+=v*(.0038*high+.025*q.rumble+q.clickSlow-q.clickFast)+c*.005*high;
     }else{q.clickFast=q.clickSlow=0;}
     if(sample)q.hold=Math.round(y*levels)/levels;if(amount>0)y+=(q.hold-y)*amount;
     output[ch][i]=Number.isFinite(y)?y:0;
    }
    this.i=(this.i+1)%this.size;this.clock++;
   }return true;
  }
  const shTarget=t.SHIMMER/100,txTarget=t.TEXTURE/100,smTarget=t.SMOOTH/100;
  // Grain cadence is a bounded phase accumulator; no drift acceleration or per-sample allocation.
  const drift=1+.25*Math.sin(this.clock/sampleRate*.7),jitterL=.5+.5*Math.sin(this.clock/sampleRate*2.2),jitterR=.5+.5*Math.sin(this.clock/sampleRate*2.2+.9);
  for(let i=0;i<n;i++){
   this.sh+=(shTarget-this.sh)*rate;this.tx+=(txTarget-this.tx)*rate;this.sm+=(smTarget-this.sm)*rate;
   const sh=this.sh,tx=this.tx,smooth=this.sm,gLen=sampleRate*(.045+.075*smooth),phase=this.phase,phase2=(phase+.5)%1,w=.5-.5*Math.cos(phase*tau),gPhase=this.grainPhase,gPhase2=(gPhase+.5)%1,gw=.5-.5*Math.cos(gPhase*tau);
   const pulse=1-tx*.52*(1-smooth)*Math.pow(Math.sin(gPhase*Math.PI),8),cut=1500+14500*Math.pow(1-smooth,1.6),a=1-Math.exp(-tau*Math.min(cut,sampleRate*.45)/sampleRate),intensity=Math.max(sh,tx);
   for(let ch=0;ch<output.length;ch++){
    const c=this.channels[ch%2],x=input[ch]?.[i]??input[0]?.[i]??0;c.buf[this.i]=x;
    const octave=this.read(c,3+(1-phase)*shiftLen)*w+this.read(c,3+(1-phase2)*shiftLen)*(1-w);
    const bright=.75*octave+.25*(Math.tanh(x*3.2)-x),jitter=(ch===0?jitterL:jitterR)*sampleRate*.025*tx;
    const grain=this.read(c,4+jitter+gPhase*gLen*(.4+tx))*gw+this.read(c,4+jitter+gPhase2*gLen*(.4+tx))*(1-gw);
    const raw=(x*(1-tx*.65)+grain*tx*.65)*pulse*(1-sh*.38)+bright*sh*.62;
    c.low+=a*(raw-c.low);const y=x+(raw+(c.low-raw)*smooth*.85-x)*intensity;output[ch][i]=Number.isFinite(y)?Math.max(-2,Math.min(2,y)):0;
   }
   this.phase=(this.phase+1/shiftLen)%1;this.grainPhase=(this.grainPhase+drift/gLen)%1;this.i=(this.i+1)%this.size;this.clock++;
  }return true;
 }
}
registerProcessor('sf-texture-effects',SFTextureProcessor);
