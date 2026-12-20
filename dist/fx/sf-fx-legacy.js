/* Original FXP10 insert DSP, isolated from the Drone Machine track host. */
(function(root){'use strict';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
function smoothParam(param,value,now,time=.02,immediate=false){
  if(!param)return;try{param.cancelScheduledValues(now);if(immediate)param.setValueAtTime(value,now);else param.setTargetAtTime(value,now,time)}catch{try{param.value=value}catch{}}
}
const LEGACY_FILTER={neutralQ:.7,normalQ:1,x2Q:8,normalStrength:.55,hp:{neutral:20,normal:320,x2:750},lp:{neutral:20000,normal:4500,x2:350}};
function legacyLogLerp(a,b,t){return Math.exp(Math.log(a)+(Math.log(b)-Math.log(a))*t)}
function applyLegacyTrackFilter(nodes,value,immediate=false,context){
 if(!context||!nodes?.legacyHp||!nodes?.legacyLp)return;
 const v=clamp((Number(value)||0)/100,-1,1),strength=Math.abs(v),now=context.currentTime,tc=.025;
 let frequency=null,q=LEGACY_FILTER.neutralQ;
 if(strength>=.001){const table=v<0?LEGACY_FILTER.lp:LEGACY_FILTER.hp;
  if(strength<=LEGACY_FILTER.normalStrength){const t=strength/LEGACY_FILTER.normalStrength;frequency=legacyLogLerp(table.neutral,table.normal,t);q=LEGACY_FILTER.neutralQ+(LEGACY_FILTER.normalQ-LEGACY_FILTER.neutralQ)*t}
  else{const t=(strength-LEGACY_FILTER.normalStrength)/(1-LEGACY_FILTER.normalStrength);frequency=legacyLogLerp(table.normal,table.x2,t);q=LEGACY_FILTER.normalQ+(LEGACY_FILTER.x2Q-LEGACY_FILTER.normalQ)*t}
 }
 // Exact legacy dead-zone ±.001. The inactive biquad remains connected and neutral.
 const hp=v>.001?{f:frequency,q}:{f:LEGACY_FILTER.hp.neutral,q:LEGACY_FILTER.neutralQ};
 const lp=v<-.001?{f:frequency,q}:{f:LEGACY_FILTER.lp.neutral,q:LEGACY_FILTER.neutralQ};
 smoothParam(nodes.legacyHp.frequency,hp.f,now,tc,immediate);smoothParam(nodes.legacyHp.Q,hp.q,now,tc,immediate);
 smoothParam(nodes.legacyLp.frequency,lp.f,now,tc,immediate);smoothParam(nodes.legacyLp.Q,lp.q,now,tc,immediate);
}
function oscFilterCurve(drive=1.5,asym=0){const n=2048,a=new Float32Array(n);for(let i=0;i<n;i++){const x=i*2/(n-1)-1,biased=x+asym*x*x*Math.sign(x);a[i]=Math.tanh(biased*drive)/Math.tanh(drive)}return a}
function oscMakeShaper(drive=1.5,asym=0,context){const sh=context.createWaveShaper();sh.curve=oscFilterCurve(drive,asym);sh.oversample='4x';return sh}
function makeOscFilterBranch(model,input,output,context){
  const pre=context.createGain(),post=context.createGain(),gain=context.createGain(),nodes=[pre,post,gain];input.connect(pre);let tail=pre,stages=[],bass=null,selfOsc=null,selfGain=null;
  if(model==='SCAN'){
    const sh=oscMakeShaper(1.8,.055,context),a=context.createBiquadFilter(),b=context.createBiquadFilter(),ls=context.createBiquadFilter();a.type=b.type='lowpass';ls.type='lowshelf';ls.frequency.value=190;tail.connect(sh);sh.connect(a);a.connect(b);b.connect(ls);tail=ls;stages=[a,b];bass=ls;nodes.push(sh,a,b,ls)
  }else if(model==='VECTOR'){
    const sh=oscMakeShaper(1.25,.015,context),a=context.createBiquadFilter(),b=context.createBiquadFilter(),ls=context.createBiquadFilter();a.type=b.type='lowpass';ls.type='lowshelf';ls.frequency.value=150;tail.connect(sh);sh.connect(a);a.connect(b);b.connect(ls);tail=ls;stages=[a,b];bass=ls;nodes.push(sh,a,b,ls)
  }else if(model==='CLIP'){
    const sh1=oscMakeShaper(2.6,.09,context),a=context.createBiquadFilter(),sh2=oscMakeShaper(2.2,.12,context);a.type='lowpass';tail.connect(sh1);sh1.connect(a);a.connect(sh2);tail=sh2;stages=[a];nodes.push(sh1,a,sh2)
  }else{
    const a=context.createBiquadFilter(),b=context.createBiquadFilter();a.type=b.type='lowpass';tail.connect(a);a.connect(b);tail=b;stages=[a,b];nodes.push(a,b)
  }
  tail.connect(post);post.connect(gain);gain.connect(output);
  if(model!=='VECTOR'){selfOsc=context.createOscillator();selfOsc.type='sine';selfGain=context.createGain();selfGain.gain.value=0;selfOsc.connect(selfGain).connect(gain);selfOsc.start()}
  return {model,pre,post,gain,stages,bass,selfOsc,selfGain,nodes};
}
function deloCurve(drive=1.2){
  const n=2048,a=new Float32Array(n),norm=Math.tanh(Math.max(1.001,drive));
  for(let i=0;i<n;i++){const x=i*2/(n-1)-1;a[i]=Math.tanh(x*drive)/norm}
  return a;
}
function makeDelometerLane(returnBus,i,context){
  const input=context.createGain(),inputAnalyser=context.createAnalyser(),delay=context.createDelay(2.25),tone=context.createBiquadFilter(),shape=context.createWaveShaper(),makeup=context.createGain(),wetPan=context.createStereoPanner(),wetAnalyser=context.createAnalyser(),feedback=context.createGain(),lfo=context.createOscillator(),lfoDepth=context.createGain();
  inputAnalyser.fftSize=256;wetAnalyser.fftSize=256;tone.type='lowpass';shape.oversample='2x';
  input.connect(inputAnalyser).connect(delay);delay.connect(tone).connect(shape).connect(makeup).connect(wetPan).connect(wetAnalyser).connect(returnBus);
  makeup.connect(feedback).connect(delay);
  lfo.type='sine';lfo.frequency.value=.25+i*.017;lfoDepth.gain.value=0;lfo.connect(lfoDepth).connect(delay.delayTime);lfo.start();
  return {i,input,inputAnalyser,delay,tone,shape,makeup,wetPan,wetAnalyser,feedback,lfo,lfoDepth,inputData:new Float32Array(inputAnalyser.fftSize),wetData:new Float32Array(wetAnalyser.fftSize)};
}
function createLegacyEffect(ctx,key,aux,wetGraph){
 return wetGraph(ctx,aux,({own,send,wet})=>{
  if(key==='DELOMETER'){
   const lane=makeDelometerLane(wet,0,ctx);for(const [k,v] of Object.entries(lane))if(v?.disconnect)own(v);send.connect(lane.input);let lastCondition=null;
   return {set(p){const D=window.DelometerEngine,now=ctx.currentTime,c=D.conditionParams(p.CONDITION),m=D.modulationParams(p.MODULATION,p['TAPE SPEED']);
    smoothParam(lane.delay.delayTime,D.headToDelay(p.HEAD/100,p['TAPE SPEED']),now,.018);smoothParam(lane.feedback.gain,Math.min(.89,D.feedbackGain(p.FEEDBACK)*c.repeatLoss),now,.025);smoothParam(lane.tone.frequency,c.cutoff,now,.035);if(lastCondition!==p.CONDITION){lane.shape.curve=deloCurve(c.drive);lastCondition=p.CONDITION;}smoothParam(lane.makeup.gain,c.makeup,now,.02);smoothParam(lane.lfoDepth.gain,m.depth+c.jitter,now,.04);smoothParam(lane.lfo.frequency,m.rate,now,.04);}};
  }
  const O=window.OscillifilterDSP,branchOut=own(ctx.createGain()),branch=Object.fromEntries(['SCAN','VECTOR','CLIP','SWEEP'].map(model=>[model,makeOscFilterBranch(model,send,branchOut,ctx)]));
  for(const b of Object.values(branch)){for(const n of b.nodes)own(n);if(b.selfOsc)own(b.selfOsc);if(b.selfGain)own(b.selfGain);}
  const hp=own(ctx.createBiquadFilter()),lp=own(ctx.createBiquadFilter()),legacyGain=own(ctx.createGain());hp.type='highpass';lp.type='lowpass';send.connect(hp).connect(lp).connect(legacyGain).connect(branchOut);branchOut.connect(wet);
  return {set(p,on){const now=ctx.currentTime,f=O.cutoffHz(p.FILTER,0,p.SENSITIVITY??50),res=p.RESONANCE;for(const [model,b] of Object.entries(branch)){const v=O.modelParams(model,res),active=model===p.MODEL;const tc=O.attackSeconds(p.ATTACK)*.12+O.releaseSeconds(p.RELEASE)*.02;
    smoothParam(b.gain.gain,active?v.comp:0,now,.012);smoothParam(b.pre.gain,model==='CLIP'?.92+.95*res/100:model==='SCAN'?1.05+.45*res/100:model==='VECTOR'?1.03:1,now,.02);b.stages.forEach((n,i)=>{smoothParam(n.frequency,f,now,tc);smoothParam(n.Q,i?v.q2||v.q1:v.q1,now,.018)});if(b.bass)smoothParam(b.bass.gain,v.bass,now,.025);
    if(b.selfGain){smoothParam(b.selfOsc.frequency,f,now,.012);const r=res/100,g=on&&active&&r>v.selfThreshold?v.selfAmount*Math.pow((r-v.selfThreshold)/(1-v.selfThreshold),1.2):0;smoothParam(b.selfGain.gain,Math.max(0,g),now,.02);}}
   smoothParam(legacyGain.gain,p.MODEL==='LEGACY'?1:0,now,.02);applyLegacyTrackFilter({legacyHp:hp,legacyLp:lp},p.FILTER*2-100,false,ctx);
  }};
 });
}
root.SFFXLegacy=Object.freeze({createLegacyEffect});
})(globalThis);

