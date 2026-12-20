/* GRIMISS FX Lab — independent first-order two-stage phase + short-delay flange.
   Wet-only module output includes the dry reference required for notch/comb cancellation.
   RATE uses a smooth 0.001–5 Hz frequency progression with usable middle travel. No GUI/transport clocks or process-time allocation. */
'use strict';
class SFVintagePhaseFlange extends AudioWorkletProcessor {
  static get parameterDescriptors(){return [
    {name:'rate',defaultValue:35,minValue:0,maxValue:100,automationRate:'k-rate'},
    {name:'depth',defaultValue:45,minValue:0,maxValue:100,automationRate:'k-rate'},
    {name:'feedback',defaultValue:25,minValue:0,maxValue:100,automationRate:'k-rate'},
    {name:'blend',defaultValue:50,minValue:0,maxValue:100,automationRate:'k-rate'}
  ];}
  constructor(options){
    super(options);
    this.sr=sampleRate;
    this.phase=0;this.rate=((.35)<=0.05 ? (0.001+0.249*Math.pow((.35)/0.05,1.35)) : (0.25+5*((.35)-0.05)));this.depth=.45;this.feedback=.25;this.blend=.5;
    this.smoothFactor=1-Math.exp(-1/(this.sr*.055));
    this.apX1=new Float64Array(2);this.apY1=new Float64Array(2);
    this.apX2=new Float64Array(2);this.apY2=new Float64Array(2);
    this.phaseReturn=new Float64Array(2);this.flangeReturn=new Float64Array(2);
    this.flangeLP=new Float64Array(2);this.flangeHP=new Float64Array(2);
    this.flangeSize=Math.ceil(this.sr*.020)+8;
    this.flangeL=new Float32Array(this.flangeSize);
    this.flangeR=new Float32Array(this.flangeSize);
    this.write=0;this.n=0;
    this.port.onmessage=e=>{if(e.data?.type==='reset')this.reset();};
  }
  reset(){
    this.apX1.fill(0);this.apY1.fill(0);this.apX2.fill(0);this.apY2.fill(0);
    this.phaseReturn.fill(0);this.flangeReturn.fill(0);
    this.flangeLP.fill(0);this.flangeHP.fill(0);
    this.flangeL.fill(0);this.flangeR.fill(0);this.write=0;
    // Intentionally preserve the free-running LFO phase on DSP reset.
  }
  static limit(v){return Number.isFinite(v)?Math.max(0,Math.min(100,v)):0;}
  process(inputs,outputs,params){
    const src=inputs[0],dst=outputs[0];if(!dst?.length)return true;
    const frames=dst[0].length;
    const rateTarget=((SFVintagePhaseFlange.limit(params.rate[0])/100)<=0.05 ? (0.001+0.249*Math.pow((SFVintagePhaseFlange.limit(params.rate[0])/100)/0.05,1.35)) : (0.25+5*((SFVintagePhaseFlange.limit(params.rate[0])/100)-0.05)));
    const depthTarget=SFVintagePhaseFlange.limit(params.depth[0])/100;
    const feedTarget=SFVintagePhaseFlange.limit(params.feedback[0])/100;
    const blendTarget=SFVintagePhaseFlange.limit(params.blend[0])/100;
    const twopi=2*Math.PI,invSr=1/this.sr,alpha=this.smoothFactor;
    for(let i=0;i<frames;i++){
      this.rate+=(rateTarget-this.rate)*alpha;
      this.depth+=(depthTarget-this.depth)*alpha;
      this.feedback+=(feedTarget-this.feedback)*alpha;
      this.blend+=(blendTarget-this.blend)*alpha;
      this.phase+=this.rate*invSr;
      if(this.phase>=1)this.phase-=Math.floor(this.phase);
      // Recompute modulation coefficients at 16-sample intervals. The LFO itself
      // accumulates phase on every audio sample; it never follows tape/GUI events.
      if((this.n++ & 15)===0){
        const d=this.depth,theta=twopi*this.phase;
        const lfoL=Math.sin(theta),lfoR=Math.sin(theta+.07);
        // Wider but still two-stage Phase-45-style sweep. No change to flanger delay.
        const middle=Math.sqrt(150*2200),halfSpan=.5*Math.log(2200/150);
        const fL=middle*Math.exp(halfSpan*d*lfoL),fR=middle*Math.exp(halfSpan*d*lfoR);
        const kL=Math.tan(Math.PI*fL*invSr),kR=Math.tan(Math.PI*fR*invSr);
        this.coeffL=(kL-1)/(kL+1);this.coeffR=(kR-1)/(kR+1);
        // BF-2-inspired short time-variable delay, never beyond 1–13ms.
        this.delayL=(.007+ .006*d*Math.sin(theta)) * this.sr;
        this.delayR=(.007+ .006*d*Math.sin(theta+.12)) * this.sr;
      }
      const pfGain=this.feedback*.32,flGain=this.feedback*.78;
      for(let ch=0;ch<2;ch++){
        const x=src&&src.length?(src[ch]||src[0])?.[i]||0:0;
        const c=ch===0?this.coeffL:this.coeffR;
        // H(z)=(c+z^-1)/(1+c*z^-1), twice in series per channel.
        const xin=x+pfGain*this.phaseReturn[ch];
        const y1=c*xin+this.apX1[ch]-c*this.apY1[ch];
        this.apX1[ch]=xin;this.apY1[ch]=y1;
        const y2=c*y1+this.apX2[ch]-c*this.apY2[ch];
        this.apX2[ch]=y1;this.apY2[ch]=y2;
        this.phaseReturn[ch]=y2;
        // Equal dry/phase mixing generates a single sweeping cancellation notch.
        const phaseOut=.5*(x+y2);
        const buf=ch===0?this.flangeL:this.flangeR;
        const delay=ch===0?this.delayL:this.delayR;
        // Filter feedback before writing; mild one-pole lowpass gives a warm BBD tone.
        const fIn=x+flGain*this.flangeReturn[ch];
        this.flangeLP[ch]+=.26*(fIn-this.flangeLP[ch]);
        const highPassed=this.flangeLP[ch]-(this.flangeHP[ch]+=.004*(this.flangeLP[ch]-this.flangeHP[ch]));
        buf[this.write]=Math.max(-4,Math.min(4,highPassed));
        let read=this.write-delay;
        if(read<0)read+=this.flangeSize;
        const ix=Math.floor(read),frac=read-ix;
        const s0=buf[ix],s1=buf[(ix+1)%this.flangeSize];
        const delayed=s0+(s1-s0)*frac;
        this.flangeReturn[ch]=delayed;
        const flangeOut=.5*(x+delayed);
        let out=phaseOut*(1-this.blend)+flangeOut*this.blend;
        if(!Number.isFinite(out))out=0;
        dst[ch][i]=out;
      }
      this.write++;if(this.write===this.flangeSize)this.write=0;
    }
    return true;
  }
}
registerProcessor('SFVintagePhaseFlange',SFVintagePhaseFlange);
