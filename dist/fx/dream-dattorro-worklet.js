/* GRIMISS DREAM / Dattorro-style tank.
 * Adapted from khoin/DattorroReverbNode, source blob 05ce3a294b380b731052fd2c70b63ae2c905dff5.
 * The original dattorroReverb.js is dedicated to the public domain with a no-warranty notice.
 * Changes: variable block lengths, allocation-free silent input, wet-only output, bounded
 * FREEZE tank, stereo evolution, interpolated freeze transitions and finite-output protection.
 * Full third-party notice in THIRD_PARTY_DATTORRO_NOTICE.txt.
 */
'use strict';
class SFDreamDattorro extends AudioWorkletProcessor {
 static get parameterDescriptors(){return [
  {name:'decay',defaultValue:.85,minValue:.1,maxValue:.9999,automationRate:'k-rate'},
  {name:'bandwidth',defaultValue:.8,minValue:.05,maxValue:1,automationRate:'k-rate'},
  {name:'damping',defaultValue:.3,minValue:0,maxValue:1,automationRate:'k-rate'},
  {name:'excursionRate',defaultValue:.11,minValue:.01,maxValue:1,automationRate:'k-rate'},
  {name:'excursionDepth',defaultValue:.35,minValue:0,maxValue:1.5,automationRate:'k-rate'},
  {name:'freeze',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'}
 ];}
 constructor(opts){super(opts);
  const fs=sampleRate;
  this.delays=[];
  for(const secs of [.004771345,.003595309,.012734787,.009307483,.022579886,.149625349,.060481839,.1249958,.030509727,.141695508,.089244313,.106280031]){
   const len=Math.max(8,Math.round(secs*fs)),pow=2**Math.ceil(Math.log2(len+128));
   this.delays.push({b:new Float32Array(pow),w:len-1,r:0,m:pow-1});
  }
  this.taps=Int32Array.from([.008937872,.099929438,.064278754,.067067639,.066866033,.006283391,.035818689,.011861161,.121870905,.041262054,.08981553,.070931756,.011256342,.004065724],v=>Math.round(v*fs));
  this.lp1=0;this.lp2=0;this.lp3=0;this.phase=0;this.freezeLevel=0;
  this.port.onmessage=e=>{if(e.data?.type==='ping')this.port.postMessage({type:'ready',engine:'DREAM DATTORRO'});};
  this.port.postMessage({type:'initialized',engine:'DREAM DATTORRO'});
 }
 write(i,x){const d=this.delays[i];const y=Number.isFinite(x)?Math.max(-8,Math.min(8,x)):0;d.b[d.w]=y;return y;}
 read(i){const d=this.delays[i];return d.b[d.r];}
 readAt(i,offset){const d=this.delays[i];return d.b[(d.r+offset)&d.m];}
 readC(i,offset){const d=this.delays[i],pos=offset|0,frac=offset-pos,m=d.m,base=d.r+pos-1,b=d.b;
  const x0=b[base&m],x1=b[(base+1)&m],x2=b[(base+2)&m],x3=b[(base+3)&m];
  const a=(3*(x1-x2)-x0+x3)*.5,bb=2*x2+x0-(5*x1+x3)*.5,c=(x2-x0)*.5;
  return (((a*frac+bb)*frac+c)*frac+x1);
 }
 process(inputs,outputs,p){const src=inputs[0],out=outputs[0];if(!out||out.length<2)return true;
  const ol=out[0],or=out[1],sl=src?.[0],sr=src?.[1]||sl;
  const count=Math.min(ol.length,or.length),fs=sampleRate;
  const bw=p.bandwidth[0],decay=p.decay[0],damp=p.damping[0],rate=p.excursionRate[0]/fs,exc=p.excursionDepth[0]*fs*.001;
  const freezeTarget=p.freeze[0]>0.5?1:0;
  // At most a 40ms transition, independent of UI refresh rate or Web Audio quantum size.
  const change=1/(fs*.04);
  for(let i=0;i<count;i++){
   this.freezeLevel+=Math.max(-change,Math.min(change,freezeTarget-this.freezeLevel));
   const f=this.freezeLevel;
   const a=(sl?sl[i]||0:0),b=(sr?sr[i]||0:a);
   // Freeze interrupts *new* energy at tank input, while old field circulates.
   const input=.5*(a+b)*(1-f);
   this.lp1+=bw*(input-this.lp1);
   let pre=this.write(0,this.lp1-.75*this.read(0));
   pre=this.write(1,.75*(pre-this.read(1))+this.read(0));
   pre=this.write(2,.75*pre+this.read(1)-.625*this.read(2));
   pre=this.write(3,.625*(pre-this.read(3))+this.read(2));
   const split=(.625*pre+this.read(3))*(1-f);
   const phase=this.phase*2*Math.PI,ex=exc*(1+Math.cos(phase)),ey=exc*(1+Math.sin(phase+1.23));
   // Dattorro's coupled modulated tanks. Normal decay/damping disappear gradually on freeze.
   const dc=decay*(1-f)+f*1.0,dp=(1-damp)*(1-f)+f*1.0;
   let temp=this.write(4,split+dc*this.read(11)+.7*this.readC(4,ex));
   this.write(5,this.readC(4,ex)-.7*temp);
   this.lp2+=dp*(this.read(5)-this.lp2);
   temp=this.write(6,dc*this.lp2-.5*this.read(6));
   this.write(7,this.read(6)+.5*temp);
   temp=this.write(8,split+dc*this.read(7)+.7*this.readC(8,ey));
   this.write(9,this.readC(8,ey)-.7*temp);
   this.lp3+=dp*(this.read(9)-this.lp3);
   temp=this.write(10,dc*this.lp3-.5*this.read(10));
   this.write(11,this.read(10)+.5*temp);
   let l=this.readAt(9,this.taps[0])+this.readAt(9,this.taps[1])-this.readAt(10,this.taps[2])+this.readAt(11,this.taps[3])-this.readAt(5,this.taps[4])-this.readAt(6,this.taps[5])-this.readAt(7,this.taps[6]);
   let r=this.readAt(5,this.taps[7])+this.readAt(5,this.taps[8])-this.readAt(6,this.taps[9])+this.readAt(7,this.taps[10])-this.readAt(9,this.taps[11])-this.readAt(10,this.taps[12])-this.readAt(11,this.taps[13]);
   // Energy guard: no NaNs or runaway samples; DSP state remains bounded separately.
   ol[i]=Number.isFinite(l)?Math.tanh(l*.45):0;
   or[i]=Number.isFinite(r)?Math.tanh(r*.45):0;
   this.phase+=rate;if(this.phase>=1)this.phase-=1;
   for(let k=0;k<this.delays.length;k++){const d=this.delays[k];d.w=(d.w+1)&d.m;d.r=(d.r+1)&d.m;}
  }
  return true;
 }
}
registerProcessor('SFDreamDattorro',SFDreamDattorro);
