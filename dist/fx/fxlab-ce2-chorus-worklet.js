/* GRIMISS FX Lab CE-2-inspired chorus. Original audio algorithm; no feedback.
   Per-instance circular buffers and LFOs are independent of transport and GUI. */
class SFCE2Chorus extends AudioWorkletProcessor {
 static get parameterDescriptors(){return [
  {name:'rate',defaultValue:30,minValue:0,maxValue:100,automationRate:'k-rate'},
  {name:'depth',defaultValue:50,minValue:0,maxValue:100,automationRate:'k-rate'},
  {name:'voices',defaultValue:60,minValue:0,maxValue:100,automationRate:'k-rate'}];}
 constructor(){super();this.size=1;while(this.size<sampleRate*.03+8)this.size*=2;this.mask=this.size-1;
  this.buffers=[new Float32Array(this.size),new Float32Array(this.size)];this.write=0;
  this.phases=[0,2*Math.PI/3,4*Math.PI/3];this.offsets=[0,0.00035,-0.00025];
  this.rate=((.3)<=0.05 ? (0.001+0.249*Math.pow((.3)/0.05,1.35)) : (0.25+5*((.3)-0.05)));this.depth=.5;this.voiceGains=[1,0,0];
  this.hp=[0,0];this.hpPrev=[0,0];this.lp=[0,0];this.lastFinite=true;
 }
 read(channel,delaySamples){let x=this.write-delaySamples;while(x<0)x+=this.size;const k=Math.floor(x),f=x-k,b=this.buffers[channel];
   const y0=b[(k-1)&this.mask],y1=b[k&this.mask],y2=b[(k+1)&this.mask],y3=b[(k+2)&this.mask];
   const a0=y3-y2-y0+y1,a1=y0-y1-a0,a2=y2-y0;return ((a0*f+a1)*f+a2)*f+y1;
 }
 process(inputs,outputs,parameters){const src=inputs[0],out=outputs[0];if(!out?.[0])return true;
   const n=out[0].length, targetRate=((Math.max(0,Math.min(100,parameters.rate[0]))/100)<=0.05 ? (0.001+0.249*Math.pow((Math.max(0,Math.min(100,parameters.rate[0]))/100)/0.05,1.35)) : (0.25+5*((Math.max(0,Math.min(100,parameters.rate[0]))/100)-0.05))), targetDepth=Math.max(0,Math.min(1,parameters.depth[0]/100));
   const voiceCount=1+Math.round(Math.max(0,Math.min(100,parameters.voices[0]))/50);
   const hpRC=1/(2*Math.PI*100),dt=1/sampleRate,hpA=hpRC/(hpRC+dt),lpA=1-Math.exp(-2*Math.PI*3200/sampleRate);
   for(let i=0;i<n;i++){
     this.rate+=(targetRate-this.rate)*.0003;this.depth+=(targetDepth-this.depth)*.0005;
     let l=src?.[0]?.[i]||0,r=src?.[1]?.[i]??l;
     this.hp[0]=hpA*(this.hp[0]+l-this.hpPrev[0]);this.hpPrev[0]=l;
     this.hp[1]=hpA*(this.hp[1]+r-this.hpPrev[1]);this.hpPrev[1]=r;
     this.buffers[0][this.write]=this.hp[0];this.buffers[1][this.write]=this.hp[1];
     // A common filtered wet signal retains the CE-2-style warm BBD bandwidth.
     let sumL=0,sumR=0,weight=0;
     for(let v=0;v<3;v++){
       const goal=v<voiceCount?1:0;this.voiceGains[v]+=(goal-this.voiceGains[v])*.0015;
       const gain=this.voiceGains[v],phase=this.phases[v];
       this.phases[v]+=2*Math.PI*this.rate*(1+(v-1)*.007)/sampleRate;
       if(this.phases[v]>=2*Math.PI)this.phases[v]-=2*Math.PI;
       if(gain<1e-6)continue;
       const delay=0.0065+this.offsets[v]+Math.sin(phase)*(0.00175*this.depth);
       const tap=(this.read(0,delay*sampleRate)+this.read(1,delay*sampleRate))*.5;
       // Gentle stereo ensemble distribution without relying on identical duplicate voices.
       const pan=voiceCount===1?0:v===0?-.65:v===1?.65:0;
       sumL+=tap*gain*Math.sqrt((1-pan)*.5);sumR+=tap*gain*Math.sqrt((1+pan)*.5);weight+=gain;
     }
     weight=Math.max(.0001,weight);
     const targetL=(sumL/weight)*1.41421356,targetR=(sumR/weight)*1.41421356;
     this.lp[0]+=lpA*(targetL-this.lp[0]);this.lp[1]+=lpA*(targetR-this.lp[1]);
     // The parent FX Lab MIX expects a complete chorus sound at 100%, not a wet-only delay.
     let yL=l*.54+this.lp[0]*.46,yR=r*.54+this.lp[1]*.46;
     if(!Number.isFinite(yL)||!Number.isFinite(yR)){yL=0;yR=0;this.lastFinite=false;}
     out[0][i]=yL;if(out[1])out[1][i]=yR;
     this.write=(this.write+1)&this.mask;
   }
   return true;
 }
}
registerProcessor('SFCE2Chorus',SFCE2Chorus);
