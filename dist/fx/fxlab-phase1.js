/* GRIMISS FX Lab — Phase 1, recorded-track playback only. No input/recorder taps. */
(function(root,factory){const lib=factory();if(typeof module==='object'&&module.exports)module.exports=lib;if(root)root.DroneFXLabPhase1=lib;})(typeof globalThis!=='undefined'?globalThis:null,function(){'use strict';
const NAMES=['PHASE / FLANGE','MULTI-DELAY','REVERB','CHORUS','TAPE SATURATION','TREMOLO'];
// Stable IDs remain unchanged for saved-session compatibility.
const DISPLAY_NAMES={'TAPE SATURATION':'TAPE SAT / COMP'};
const SPEC={
 'PHASE / FLANGE':{RATE:35,DEPTH:45,FEEDBACK:25,BLEND:50,MIX:55},
 'MULTI-DELAY':{TIME:50,FEEDBACK:25,SPREAD:100,MIX:100},
 'REVERB':{SIZE:55,COLOUR:55,DAMP:55,MIX:55,FREEZE:0},
 'CHORUS':{RATE:30,DEPTH:50,VOICES:60,MIX:60},
 'TAPE SATURATION':{DRIVE:50,TONE:50,COMP:0,MIX:65},
 'TREMOLO':{RATE:25,DEPTH:45,SHAPE:0,STEREO:0,MIX:65}
};
const EVOLUTION_NAMES=['PHASE / FLANGE','REVERB','CHORUS','TAPE SATURATION','TREMOLO'];
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,Number.isFinite(Number(v))?Number(v):lo));
// Six independently persisted delay voices. These defaults deliberately have irregular
// timing, stereo positions and movement; the four existing panel controls stay intact.
const DELAY_TIME_SCALE_REF=0.4+1.6*.42;
const DELAY_PRESETS=[
 {time:.12,level:.85,pan:-.65,rate:0,depth:0,phase:0,enabled:true},
 {time:.34,level:.80,pan:.40,rate:0,depth:0,phase:.18,enabled:true},
 {time:.75,level:.72,pan:0,rate:.018,depth:.50,phase:.08,enabled:true},
 {time:1.40,level:.70,pan:-.25,rate:0,depth:0,phase:.44,enabled:true},
 {time:2.80,level:.62,pan:.50,rate:.011,depth:.36,phase:.50,enabled:true},
 {time:5.20,level:.55,pan:.80,rate:.004,depth:.16,phase:.81,enabled:true}
];
function delayScale(pct){return (0.4+1.6*clamp(pct,0,100)/100)/DELAY_TIME_SCALE_REF;}
// MD-02: audible, bounded particle movement. XY modifies the existing six
// delayTime AudioParams, never the delay topology, feedback limits, or PCM.
// At SPREAD=0 the particles collapse toward the centre; at 100 they traverse
// the full stereo field. The bounded time excursion is intentionally audible
// without allowing fast physics to push any delay outside the Web Audio limit.
function particlePan(basePan,spreadPct){return clamp(basePan,-1,1)*clamp(spreadPct,0,100)/100;}
function particleDelaySeconds(baseSeconds,ball,spreadPct){
 const base=clamp(baseSeconds,.05,8),width=clamp(spreadPct,0,100)/100;
 if(!ball||!width)return base;
 const x=clamp((Number(ball.x)-.065)/.87,0,1)*2-1;
 const y=clamp((Number(ball.y)-.065)/.87,0,1)*2-1;
 // Each voice has a different XY relationship: particles scatter rather than
 // all delays sweeping in lockstep. At most ~180ms excursion on long taps.
 const phase=clamp(Number(ball.voicePhase)||0,-1,1);
 const orbit=clamp((.72*x+.28*y+.15*phase)/1.15,-1,1);
 const excursion=Math.min(.18,.022+.045*Math.sqrt(base));
 return clamp(base+orbit*excursion*width,.05,8);
}
function legacyDelayVoices(p){
 const base=.075+Math.pow(clamp(p.TIME,0,100)/100,1.5)*.58,scale=delayScale(p.TIME);
 return DELAY_PRESETS.map((v,i)=>({...v,time:Math.min(3.9,base*(i+1))/scale,
   level:1,pan:(i%2?-1:1)*(0.16+clamp(p.SPREAD,0,100)/100*.76),rate:0,depth:0,phase:0}));
}
function normalizeDelayVoices(raw,p,legacy=false){
 const src=Array.isArray(raw)&&raw.length===6?raw:(legacy?legacyDelayVoices(p):DELAY_PRESETS);
 return src.map((v,i)=>({
   time:clamp(v?.time??DELAY_PRESETS[i].time,.05,8),
   level:clamp(v?.level??DELAY_PRESETS[i].level,0,1),
   pan:clamp(v?.pan??DELAY_PRESETS[i].pan,-1,1),
   rate:clamp(v?.rate??DELAY_PRESETS[i].rate,0,2),
   depth:clamp(v?.depth??DELAY_PRESETS[i].depth,0,1),
   phase:clamp(v?.phase??DELAY_PRESETS[i].phase,0,1),
   enabled:v?.enabled!==false,feedback:clamp(v?.feedback??p?.FEEDBACK??25,0,100)
 }));
}
function defaultPhysics(){return {balls:[[-.65,.32,.15,.12],[.4,.75,-.14,.16],[0,.55,.18,-.13],[-.25,.22,.11,.17],[.5,.45,-.17,-.12],[.8,.85,-.13,-.18]].map(([x,y,vx,vy])=>({x:clamp((x+1)/2,.07,.93),y:clamp(y,.07,.93),vx,vy})),frozen:false,speed:0.02*Math.pow(50,.4),mode:'LIVE',frames:[],duration:0,playhead:0};}
function normalizePhysics(raw){const d=defaultPhysics();if(!raw||typeof raw!=='object')return d;d.balls=d.balls.map((ball,i)=>({x:clamp(raw.balls?.[i]?.x??ball.x,.06,.94),y:clamp(raw.balls?.[i]?.y??ball.y,.06,.94),vx:clamp(raw.balls?.[i]?.vx??ball.vx,-1,1),vy:clamp(raw.balls?.[i]?.vy??ball.vy,-1,1)}));d.speed=clamp(raw.speed??0.02*Math.pow(50,.4),.02,0.02*Math.pow(50,.8));d.frozen=raw.frozen===true;d.mode=['LIVE','RECORDED','PAUSED'].includes(raw.mode)?raw.mode:'LIVE';d.duration=clamp(raw.duration??0,0,900);d.playhead=clamp(raw.playhead??0,0,d.duration||0);d.frames=Array.isArray(raw.frames)?raw.frames.slice(0,18000).filter(v=>Array.isArray(v)&&v.length===13&&v.every(Number.isFinite)):[];if(!d.frames.length&&d.mode==='RECORDED')d.mode='LIVE';return d;}
function evolutionDefaults(name){
 const p=SPEC[name],keys=name==='PHASE / FLANGE'?['RATE','DEPTH','BLEND']:name==='REVERB'?['SIZE','COLOUR','DAMP']:name==='CHORUS'?['RATE','DEPTH']:name==='TAPE SATURATION'?['DRIVE','COMP','TONE']:['RATE','DEPTH','STEREO'];
 return {frozen:false,stopped:false,speed:50,phase:0,points:Array.from({length:name==='CHORUS'?3:name==='TAPE SATURATION'?2:1},(_,i)=>({x:clamp((p[keys[0]]+(i-1)*6)/100,0,1),y:clamp(p[keys[Math.min(1,keys.length-1)]]/100,0,1)})),values:Object.fromEntries(keys.map(k=>[k,p[k]]))};
}
function normalizeEvolution(name,raw,p){const d=evolutionDefaults(name);if(!raw||typeof raw!=='object'){d.values=Object.fromEntries(Object.keys(d.values).map(k=>[k,p[k]]));return d;}
 d.frozen=raw.frozen===true;d.stopped=raw.stopped===true;d.speed=clamp(raw.speed??50,0,100);d.phase=clamp(raw.phase??0,-1e8,1e8);
 d.points=d.points.map((point,i)=>({x:clamp(raw.points?.[i]?.x??point.x,0,1),y:clamp(raw.points?.[i]?.y??point.y,0,1)}));
 for(const k of Object.keys(d.values))d.values[k]=clamp(raw.values?.[k]??p[k],0,100);
 if(raw.motion&&typeof raw.motion==='object'){const m=raw.motion;d.motion={phase:clamp(m.phase??0,-1e7,1e7),items:Array.isArray(m.items)?m.items.slice(0,name==='CHORUS'?3:name==='TAPE SATURATION'?2:1).map(item=>Object.fromEntries(Object.entries(item||{}).filter(([key,value])=>['angle','omega','radius','rvel','drive','x','y','vx','vy','ampX','ampY','cycle','frequency'].includes(key)&&Number.isFinite(value)).map(([key,value])=>[key,clamp(value,-1e7,1e7)]))):[]};}
 return d;}
function defaults(){const effects=Object.fromEntries(NAMES.map(n=>[n,{enabled:false,parameters:{...SPEC[n]}}]));
 for(const n of EVOLUTION_NAMES)effects[n].evolution=evolutionDefaults(n);effects['MULTI-DELAY'].enabled=true;effects['MULTI-DELAY'].parameters={...SPEC['MULTI-DELAY'],TIME:50,SPREAD:100,MIX:100};effects['MULTI-DELAY'].delays=normalizeDelayVoices();effects['MULTI-DELAY'].physics=defaultPhysics();return {version:2,enabled:true,mix:100,outputLevelDb:0,order:[...NAMES],effects};}
// v1.1 migration: former FLANGE + PHASER form one independent hybrid module.
// Existing standalone FLANGE/PHASER states are preserved as legacySide metadata,
// rather than discarded when old sessions are loaded. The v1.1 shared controls
// start from FLANGE where present, otherwise PHASER, with a deterministic blend.
function normalize(raw){const d=defaults();if(!raw||typeof raw!=='object')return d;
 d.enabled=raw.enabled===undefined?true:raw.enabled===true;d.mix=clamp(raw.mix??d.mix,0,100);
 d.outputLevelDb=clamp(raw.outputLevelDb??0,-60,6);
 // Retain saved order; accept each known module exactly once, and append missing IDs.
 const requested=Array.isArray(raw.order)?raw.order:[];
 d.order=[...new Set(requested.filter(n=>NAMES.includes(n)))];
 for(const name of NAMES)if(!d.order.includes(name))d.order.push(name);
 for(const n of NAMES){
   let src=raw.effects?.[n];
   if(n==='PHASE / FLANGE'&&!src){
     const fl=raw.effects?.FLANGE,ph=raw.effects?.PHASER;
     if(fl||ph){
       const chosen=fl||ph;
       src={enabled:!!(fl?.enabled||ph?.enabled),parameters:{...chosen.parameters,
         BLEND:fl?.enabled&&ph?.enabled?50:ph?.enabled?0:fl?.enabled?100:50}};
       src.legacySide={flange:fl?.parameters||null,phaser:ph?.parameters||null};
     }
   }
   if(!src)src={};
   d.effects[n].enabled=src.enabled===undefined?(n==='MULTI-DELAY'):src.enabled===true;
   for(const key of Object.keys(SPEC[n]))d.effects[n].parameters[key]=clamp(src.parameters?.[key]??SPEC[n][key],0,100);
   if(EVOLUTION_NAMES.includes(n)){d.effects[n].evolution=normalizeEvolution(n,src.evolution,d.effects[n].parameters);}
   // Older tapes carried only the four global delay sliders; derive an approximation
   // of their six original tap times and stereo levels exactly once at migration.
   if(n==='MULTI-DELAY'){d.effects[n].delays=normalizeDelayVoices(src.delays,d.effects[n].parameters,!!src.parameters&&!Array.isArray(src.delays));d.effects[n].physics=normalizePhysics(src.physics);if(!src.physics){d.effects[n].physics.balls.forEach((ball,i)=>{ball.x=clamp(.065+((d.effects[n].delays[i].pan+1)/2)*.87,.065,.935);ball.y=clamp(.065+d.effects[n].delays[i].feedback/100*.87,.065,.935);});}}
   if(n==='PHASE / FLANGE'&&src.legacySide&&typeof src.legacySide==='object'){
     d.effects[n].legacySide={flange:src.legacySide.flange||null,phaser:src.legacySide.phaser||null};
   }
 }
 return d;
}
function smooth(param,value,ctx,tc=.02){if(!param)return;const t=ctx.currentTime;try{param.cancelScheduledValues(t);param.setTargetAtTime(value,t,tc)}catch{param.value=value;}}
function node(ctx,kind){return kind==='gain'?ctx.createGain():kind==='delay'?ctx.createDelay(4):ctx.createBiquadFilter();}
function connect(a,b){a.connect(b);return b;}
function oscillator(ctx,rate=1){const o=ctx.createOscillator();o.type='sine';o.frequency.value=rate;o.start();return o;}
// FX Lab TREMOLO only: preserve the approved v3 RATE response through 60%,
// then progressively extend the upper range to 20 Hz. Global Tremolo,
// Chorus and Phase/Flange retain their existing mappings.
function tremoloRateHz(percent){
 const x=clamp(percent,0,100)/100;
 const base=x<=.05 ? (0.001+0.249*Math.pow(x/0.05,1.35)) : (0.25+5*(x-0.05));
 const extra=15*Math.pow(Math.max(0,(x-.60)/.40),2);
 return base+extra;
}
// Only one worklet script registration per AudioContext; each track owns its own processor.
const dreamModules=new WeakMap();
const vintagePhaseModules=new WeakMap();
const chorusModules=new WeakMap();
function loadChorusModule(ctx){
 if(!ctx.audioWorklet||typeof AudioWorkletNode==='undefined')return Promise.reject(new Error('AudioWorklet unavailable'));
 if(!chorusModules.has(ctx))chorusModules.set(ctx,ctx.audioWorklet.addModule('fxlab-ce2-chorus-worklet.js'));
 return chorusModules.get(ctx);
}
function loadVintagePhaseModule(ctx){
 if(!ctx.audioWorklet||typeof AudioWorkletNode==='undefined')return Promise.reject(new Error('AudioWorklet unavailable'));
 if(!vintagePhaseModules.has(ctx))vintagePhaseModules.set(ctx,ctx.audioWorklet.addModule('fxlab-vintage-phase-flange-worklet.js'));
 return vintagePhaseModules.get(ctx);
}
function loadDreamModule(ctx){
 if(!ctx.audioWorklet||typeof AudioWorkletNode==='undefined')return Promise.reject(new Error('AudioWorklet unavailable'));
 if(!dreamModules.has(ctx))dreamModules.set(ctx,ctx.audioWorklet.addModule('dream-dattorro-worklet.js'));
 return dreamModules.get(ctx);
}
function createEffects(ctx,ownerId,onlyName=null,isolated=false){
 const actualContext=ctx, owned=[];let disposed=false;
 // Only isolated inserts use tracked node creation; legacy FX Lab remains unchanged.
 if(isolated)ctx=new Proxy(actualContext,{get(target,key){const v=Reflect.get(target,key,target);if(typeof v!=='function')return v;return (...args)=>{const n=v.apply(target,args);if(String(key).startsWith('create')&&n?.disconnect)owned.push(n);return n;};}});
 const createWorklet=(name,options)=>{const n=new AudioWorkletNode(actualContext,name,options);if(isolated)owned.push(n);return n;};
 const effects={};
 function entry(name,configure){if(onlyName&&onlyName!==name)return;const input=ctx.createGain(),output=ctx.createGain(),dry=ctx.createGain(),wet=ctx.createGain(),send=ctx.createGain();
   input.connect(dry).connect(output);input.connect(send);dry.gain.value=1;wet.gain.value=0;send.gain.value=0;wet.connect(output);
   const runtime=configure(send,wet);
   // An effect OFF stops feeding NEW audio into its tank. Existing delay/reverb
   // tails remain audible through the last wet level, without recirculating dry input.
   // Stateless effects also receive this bypass, but have no sustained tail.
   let lastWet=0;
   effects[name]={input,output,dry,wet,send,status:runtime.status,drive:runtime.drive,dispose:isolated?()=>{disposed=true;runtime.dispose?.();for(const n of owned){try{n.stop?.()}catch{}try{n.port?.close()}catch{}try{n.disconnect()}catch{}}}:runtime.dispose,apply(data){
     const enabled=data.enabled===true,m=clamp(data.parameters.MIX,0,100)/100;
     if(enabled)lastWet=m;
     smooth(send.gain,enabled?1:0,ctx,.018);
     smooth(dry.gain,enabled?1-m:1,ctx,.018);
     smooth(wet.gain,enabled?m:lastWet,ctx,.018);
     runtime.apply(data.parameters,data);
   }};
 }
 entry('PHASE / FLANGE',(input,wet)=>{
   // Two independent first-order all-pass stages + filtered, fractional short flange.
   // Keep the legacy wet graph as a fallback if the AudioWorklet cannot initialise.
   const oldWet=ctx.createGain(),newWet=ctx.createGain();
   oldWet.gain.value=1;newWet.gain.value=0;
   oldWet.connect(wet);newWet.connect(wet);
   const phaseWet=ctx.createGain(),flangeWet=ctx.createGain();
   phaseWet.connect(oldWet);flangeWet.connect(oldWet);
   const fd=ctx.createDelay(.05),ffb=ctx.createGain(),fo=oscillator(ctx,.3),fm=ctx.createGain();
   fd.delayTime.value=.006;input.connect(fd).connect(flangeWet);
   fd.connect(ffb).connect(fd);fo.connect(fm).connect(fd.delayTime);
   const filters=Array.from({length:4},()=>ctx.createBiquadFilter()),pfb=ctx.createGain(),po=oscillator(ctx,.25),mods=[];
   filters.forEach((f,i)=>{f.type='allpass';f.frequency.value=240+i*310;f.Q.value=.68;
     const g=ctx.createGain();po.connect(g).connect(f.frequency);mods.push(g);
   });
   input.connect(filters[0]);for(let i=1;i<filters.length;i++)filters[i-1].connect(filters[i]);
   const feedbackDelay=ctx.createDelay(.02);feedbackDelay.delayTime.value=.001;
   filters[3].connect(phaseWet);filters[3].connect(pfb).connect(feedbackDelay).connect(filters[0]);
   let processor=null,latest={...SPEC['PHASE / FLANGE']},currentEngine='LEGACY FALLBACK',currentDetail='';
   function report(engine,detail){currentEngine=engine;currentDetail=detail;
     if(typeof window!=='undefined'){
       if(!Array.isArray(window.DronePhaseFlangeDiagnostics))window.DronePhaseFlangeDiagnostics=Array(4).fill(null);
       if(Number.isInteger(ownerId)&&ownerId>=0&&ownerId<4)window.DronePhaseFlangeDiagnostics[ownerId]={engine,detail};
     }
   }
   report('LEGACY FALLBACK','Vintage DSP loading');
   loadVintagePhaseModule(actualContext).then(()=>{
     if(disposed)return;
     const n=createWorklet('SFVintagePhaseFlange',{
       numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,
       channelCountMode:'explicit',processorOptions:{ownerId}
     });
     n.onprocessorerror=()=>{
       smooth(newWet.gain,0,ctx,.04);smooth(oldWet.gain,1,ctx,.04);
       report('LEGACY FALLBACK','Vintage processor error');
     };
     processor=n;input.connect(n).connect(newWet);
     updateNew(latest);
     smooth(newWet.gain,1,ctx,.045);smooth(oldWet.gain,0,ctx,.045);
     report('VINTAGE PHASE / FLANGE','AudioWorklet initialized');
   }).catch(e=>report('LEGACY FALLBACK',String(e?.message||e)));
   function updateNew(p){if(!processor)return;
     for(const k of ['RATE','DEPTH','FEEDBACK','BLEND'])smooth(processor.parameters.get(k.toLowerCase()),clamp(p[k],0,100),ctx,.035);
   }
   return {apply:p=>{
     latest={...p};updateNew(p);
     // Fallback retains the original audio response when the new worklet is unavailable.
     const b=clamp(p.BLEND,0,100)/100;
     smooth(phaseWet.gain,1-b,ctx,.035);smooth(flangeWet.gain,b,ctx,.035);
     smooth(fo.frequency,.05+p.RATE*.018,ctx,.07);
     smooth(fm.gain,.0003+p.DEPTH*.000085,ctx,.07);
     smooth(fd.delayTime,.004+p.DEPTH*.00004,ctx,.06);
     smooth(ffb.gain,p.FEEDBACK/100*.72,ctx,.03);
     smooth(po.frequency,.05+p.RATE*.016,ctx,.07);
     mods.forEach((g,i)=>smooth(g.gain,(i+1)*p.DEPTH*2.3,ctx,.07));
     smooth(pfb.gain,p.FEEDBACK*.0055,ctx);
   },status:()=>({engine:currentEngine,detail:currentDetail})};
 });
 entry('MULTI-DELAY',(input,wet)=>{
   // Six physical delay lines with independently stored time, level, base pan,
   // pan-LFO rate/depth/phase, and enable state. Their DSP does not depend on GUI
   // animation. Shared stereo feedback remains bounded by normalised tap levels.
   const feed=ctx.createGain(),sum=ctx.createGain(),voices=[];
   input.connect(feed);
   for(let i=0;i<6;i++){
     const d=ctx.createDelay(8.5),pan=ctx.createStereoPanner(),amp=ctx.createGain(),tapFeedback=ctx.createGain();
     const osc=oscillator(ctx,.01),mod=ctx.createGain();
     feed.connect(d).connect(pan).connect(amp).connect(sum);
     amp.connect(tapFeedback).connect(feed); // Each return is bounded by the existing tap level.
     osc.connect(mod).connect(pan.pan);
     voices.push({d,pan,amp,tapFeedback,osc,mod,phase:null});
     amp.gain.value=.145;
   }
   // Boost only the audible wet return. The feedback loop remains connected to
   // the unboosted sum so changing echo loudness cannot destabilise recirculation.
   const wetOutput=ctx.createGain();
   wetOutput.gain.value=2.8;
   sum.connect(wetOutput).connect(wet);
   return {apply:(p,data)=>{
     const spread=clamp(p.SPREAD,0,100)/100,scale=delayScale(p.TIME);
     const settings=normalizeDelayVoices(data?.delays,p,!Array.isArray(data?.delays));
     voices.forEach((v,i)=>{
       const setting=settings[i];
       const ball=data?.physics?.balls?.[i];
       smooth(v.d.delayTime,particleDelaySeconds(setting.time*scale,ball,p.SPREAD),ctx,.065);
       // MD-02: SPREAD controls true XY stereo width, not merely the old LFO depth.
       smooth(v.pan.pan,particlePan(setting.pan,p.SPREAD),ctx,.04);
       smooth(v.mod.gain,Math.min(1-Math.abs(setting.pan),setting.depth*spread),ctx,.08);
       smooth(v.osc.frequency,Math.max(.001,setting.rate),ctx,.10);
       // Phase is encoded in the oscillator waveform, not animation-frame timing.
       if(v.phase!==setting.phase&&typeof ctx.createPeriodicWave==='function'&&typeof v.osc.setPeriodicWave==='function'){
         const angle=2*Math.PI*setting.phase,real=new Float32Array(2),imag=new Float32Array(2);
         real[1]=Math.sin(angle);imag[1]=Math.cos(angle);
         v.osc.setPeriodicWave(ctx.createPeriodicWave(real,imag,{disableNormalization:true}));
         v.phase=setting.phase;
       }
       // Six tap outputs are intentionally bounded; no change to feedback slider range.
       smooth(v.amp.gain,setting.enabled?.145*setting.level:0,ctx,.035);
       // Total loop coefficient remains < 6 * .145 * .55 = .4785 at maximum.
       smooth(v.tapFeedback.gain,clamp(setting.feedback,0,100)*.0055,ctx,.045);
     });
   },drive:(delays,p)=>{
     voices.forEach((v,i)=>{const setting=delays[i];if(!setting)return;
       smooth(v.pan.pan,particlePan(setting.pan,p.SPREAD),ctx,.025);
       if(setting.x!==undefined&&setting.y!==undefined){
         const scale=delayScale(p.TIME);
         const base=clamp((setting.time??DELAY_PRESETS[i].time)*scale,.05,8);
         smooth(v.d.delayTime,particleDelaySeconds(base,setting,p.SPREAD),ctx,.065);
       }
       smooth(v.tapFeedback.gain,clamp(setting.feedback,0,100)*.0055,ctx,.04);
     });
   }};
 });
 entry('REVERB',(input,wet)=>{
   // Existing four-comb reverb remains exclusively as a development fallback.
   const fallback=ctx.createGain(),dream=ctx.createGain();
   // DREAM only: separate audible wet-output colour and absorption controls.
   // These run after the reverb tank, so adjusting COLOUR also affects an
   // established tail (including FREEZE) without resetting its delay memory.
   const colourShelf=ctx.createBiquadFilter(),dampLowpass=ctx.createBiquadFilter();
   colourShelf.type='highshelf';colourShelf.frequency.value=2400;colourShelf.gain.value=0;
   dampLowpass.type='lowpass';dampLowpass.frequency.value=9000;
   fallback.gain.value=1;dream.gain.value=0;
   fallback.connect(wet);colourShelf.connect(dampLowpass).connect(dream).connect(wet);
   const combs=[];
   [0.0297,0.0371,0.0411,0.0437].forEach((time,i)=>{
     const d=ctx.createDelay(.75),damp=ctx.createBiquadFilter(),feedback=ctx.createGain(),pan=ctx.createStereoPanner(),level=ctx.createGain();
     d.delayTime.value=time;damp.type='lowpass';damp.frequency.value=4200;feedback.gain.value=.56;level.gain.value=.29;
     input.connect(d);d.connect(damp).connect(feedback).connect(d);d.connect(pan).connect(level).connect(fallback);
     pan.pan.value=[-.7,.6,-.35,.45][i];combs.push({d,damp,feedback,base:time});
   });
   let processor=null,latest={...SPEC.REVERB};
   let currentStatus='FOUR-COMB FALLBACK',statusDetail='DREAM loading';
   function announce(status,detail){currentStatus=status;statusDetail=detail;
     if(typeof window!=='undefined'){
       if(!Array.isArray(window.DroneDreamReverbDiagnostics))window.DroneDreamReverbDiagnostics=Array(4).fill(null);
       if(Number.isInteger(ownerId)&&ownerId>=0&&ownerId<4)window.DroneDreamReverbDiagnostics[ownerId]={engine:status,detail};
       window.dispatchEvent?.(new CustomEvent('sf-dream-reverb-status',{detail:{track:ownerId,engine:status,detail}}));
     }
   }
   function updateParameters(p){if(!processor)return;
     // SIZE: decay + diffusion; COLOUR: bandwidth/brightness; DAMP: tank absorption.
     const params=processor.parameters;
     const set=(k,v,tc=.06)=>smooth(params.get(k),v,ctx,tc);
     const size=clamp(p.SIZE,0,100)*.009,colour=clamp(p.COLOUR,0,100)/100,damp=clamp(p.DAMP,0,100)/100; // SIZE 100% = previous 90%
     set('decay',.47+.529*Math.pow(size,1.15),.09);
     // Input bandwidth changes what excites the tank. Output tone shaping
     // makes both sliders readily audible on sustained material as well.
     set('bandwidth',.15+.84*colour,.07);
     set('damping',.025+.92*damp,.11);
     smooth(colourShelf.gain,-24+39*colour,ctx,.10); // dark -24dB, bright +15dB
     smooth(dampLowpass.frequency,19000*Math.pow(350/19000,damp),ctx,.11);
     set('excursionRate',.075+.055*size,.2);
     set('excursionDepth',.15+.30*size,.2);
     set('freeze',p.FREEZE>=50?1:0,.025);
   }
   announce('FOUR-COMB FALLBACK','DREAM loading');
   loadDreamModule(actualContext).then(()=>{
     if(disposed)return;
     // Replacing the wet path is independent of playback reader creation.
     const node=createWorklet('SFDreamDattorro',{
       numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,
       channelCountMode:'explicit',processorOptions:{ownerId}
     });
     node.onprocessorerror=()=>{
       smooth(dream.gain,0,ctx,.025);smooth(fallback.gain,1,ctx,.025);
       announce('FOUR-COMB FALLBACK','DREAM processor failed');
     };
     processor=node;input.connect(node).connect(colourShelf);updateParameters(latest);
     smooth(dream.gain,1,ctx,.045);smooth(fallback.gain,0,ctx,.045);
     announce('DREAM DATTORRO','AudioWorklet initialized');
   }).catch(err=>announce('FOUR-COMB FALLBACK',String(err?.message||err)));
   return {apply:p=>{
     latest={...p};
     combs.forEach(c=>{const legacySize=p.SIZE*.9;smooth(c.d.delayTime,c.base*(.75+legacySize*.008),ctx,.09);smooth(c.feedback.gain,.38+legacySize*.0049,ctx,.07);
       smooth(c.damp.frequency,Math.max(600,(1100+p.COLOUR*86)*(1-p.DAMP*.006)),ctx,.07);});
     updateParameters(p);
   },status:()=>({engine:currentStatus,detail:statusDetail})};
 });
 entry('CHORUS',(input,wet)=>{
   // Original CE-2-inspired, no-feedback chorus in independent AudioWorklet.
   // Legacy chorus remains as a clearly reported initialization fallback.
   const legacy=ctx.createGain(),modern=ctx.createGain();legacy.gain.value=1;modern.gain.value=0;
   legacy.connect(wet);modern.connect(wet);
   const voices=[];
   for(let i=0;i<3;i++){
     const d=ctx.createDelay(.065),pan=ctx.createStereoPanner(),amp=ctx.createGain(),osc=oscillator(ctx,.25),mod=ctx.createGain();
     d.delayTime.value=.018+i*.004;input.connect(d).connect(pan).connect(amp).connect(legacy);
     pan.pan.value=[-.72,0,.72][i];amp.gain.value=.32;osc.connect(mod).connect(d.delayTime);
     voices.push({d,pan,amp,osc,mod});
   }
   let processor=null,latest={...SPEC.CHORUS},engine='LEGACY CHORUS FALLBACK',engineDetail='';
   function report(status,detail){engine=status;engineDetail=detail;
     if(typeof window!=='undefined'){
       if(!Array.isArray(window.DroneChorusDiagnostics))window.DroneChorusDiagnostics=Array(4).fill(null);
       if(Number.isInteger(ownerId)&&ownerId>=0&&ownerId<4)window.DroneChorusDiagnostics[ownerId]={engine:status,detail};
     }
   }
   function update(p){if(!processor)return;
     for(const k of ['RATE','DEPTH','VOICES'])smooth(processor.parameters.get(k.toLowerCase()),clamp(p[k],0,100),ctx,.05);
   }
   report('LEGACY CHORUS FALLBACK','CE-2 AudioWorklet loading');
   loadChorusModule(actualContext).then(()=>{
     if(disposed)return;
     const n=createWorklet('SFCE2Chorus',{
       numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,
       channelCountMode:'explicit',processorOptions:{ownerId}
     });
     n.onprocessorerror=()=>{smooth(modern.gain,0,ctx,.06);smooth(legacy.gain,1,ctx,.06);report('LEGACY CHORUS FALLBACK','CE-2 processor error');};
     processor=n;input.connect(n).connect(modern);update(latest);
     smooth(modern.gain,1,ctx,.06);smooth(legacy.gain,0,ctx,.06);
     report('CE-2 CHORUS','AudioWorklet initialized');
   }).catch(e=>report('LEGACY CHORUS FALLBACK',String(e?.message||e)));
   return {apply:p=>{
     latest={...p};update(p);
     const active=1+Math.round(p.VOICES/50);
     voices.forEach((v,i)=>{smooth(v.osc.frequency,.08+p.RATE*.012+i*.055,ctx,.06);
       smooth(v.mod.gain,.0004+p.DEPTH*.000095,ctx,.06);smooth(v.amp.gain,i<active?.44/active:0,ctx);});
   },status:()=>({engine,detail:engineDetail})};
 });
 entry('TAPE SATURATION',(input,wet)=>{
   // Independent per-track nodes, same chain order/compression model/tape
   // formulation and transfer curve as Global Tape. Global nodes untouched.
   const pre=ctx.createGain(),comp=typeof ctx.createDynamicsCompressor==='function'?ctx.createDynamicsCompressor():ctx.createGain(),shape=ctx.createWaveShaper(),
     tone=ctx.createBiquadFilter(),trim=ctx.createGain();
   tone.type='lowpass';shape.oversample='2x';
   input.connect(pre).connect(comp).connect(shape).connect(tone).connect(trim).connect(wet);
   let curveCache=-1;
   const tapeDSP=typeof globalThis!=='undefined'?globalThis.TapeDSP:null;
   return {apply:p=>{
     const profile=tapeDSP?.formulation?tapeDSP.formulation('NORMAL',p.DRIVE,true):null;
     if(!profile)return;
     const amount=clamp(p.COMP,0,100)/100;
     // COMP=0 preserves legacy session's lack of compression.
     if(comp.threshold){
       smooth(comp.threshold,profile.threshold*amount,ctx,.04);
       smooth(comp.ratio,1+(profile.ratio-1)*amount,ctx,.04);
       smooth(comp.knee,profile.knee*amount,ctx,.04);
       smooth(comp.attack,profile.attack,ctx,.04);smooth(comp.release,profile.release,ctx,.04);
     }
     smooth(pre.gain,profile.inputGain,ctx,.04);
     smooth(trim.gain,profile.makeupGain,ctx,.04);
     smooth(tone.frequency,900+clamp(p.TONE,0,100)*150,ctx,.05);
     // Global Tape's original nonlinear transfer curve, not a new saturation model.
     const sat=profile.satAmount;
     if(curveCache!==sat){const len=2048,curve=new Float32Array(len),k=1+sat*5;
       for(let i=0;i<len;i++){const x=i*2/len-1;curve[i]=sat?Math.tanh(x*k)/Math.tanh(k):x;}
       shape.curve=curve;curveCache=sat;
     }
   }};
 });
 entry('TREMOLO',(input,wet)=>{
   // Global Tremolo architecture: two independently modulated channel gains,
   // separate main oscillators with 1.005 rate offset, plus opposing slow drift.
   // Independent nodes per track; existing Global graph is never modified.
   const split=ctx.createChannelSplitter(2),merge=ctx.createChannelMerger(2);
   const left=ctx.createGain(),right=ctx.createGain(),
     lmod=ctx.createGain(),rmod=ctx.createGain(),
     lfoL=oscillator(ctx,.15),lfoR=oscillator(ctx,.15075),
     driftL=oscillator(ctx,.127),driftR=oscillator(ctx,.093),
     driftAmtL=ctx.createGain(),driftAmtR=ctx.createGain();
   input.connect(split);split.connect(left,0);split.connect(right,1);
   left.connect(merge,0,0);right.connect(merge,0,1);merge.connect(wet);
   // Smooth the fast square-wave gain steps without altering Global Tremolo.
   // Native oscillators still determine phase; the dedicated control filters only
   // affect this FX Lab tremolo, not the recorded/audio signal itself.
   const edgeL=ctx.createBiquadFilter(),edgeR=ctx.createBiquadFilter();
   edgeL.type='lowpass';edgeR.type='lowpass';
   edgeL.frequency.value=1000;edgeR.frequency.value=1000;
   lfoL.connect(edgeL).connect(lmod).connect(left.gain);
   lfoR.connect(edgeR).connect(rmod).connect(right.gain);
   driftL.connect(driftAmtL).connect(left.gain);driftR.connect(driftAmtR).connect(right.gain);
   let lastShape=-1,randomWave=null;
   if(typeof ctx.createPeriodicWave==='function'){
     const real=new Float32Array(14),imag=new Float32Array(14);
     for(let k=1;k<14;k++){real[k]=Math.sin(k*13.723)*(.72/Math.pow(k,1.7));imag[k]=Math.cos(k*7.179)*(.72/Math.pow(k,1.7));}
     randomWave=ctx.createPeriodicWave(real,imag,{disableNormalization:false});
   }
   return {dispose:()=>{for(const o of [lfoL,lfoR,driftL,driftR]){try{o.stop()}catch{};try{o.disconnect()}catch{}};for(const n of [split,merge,left,right,lmod,rmod,driftAmtL,driftAmtR,edgeL,edgeR])try{n.disconnect()}catch{}},apply:p=>{
     const rate=tremoloRateHz(p.RATE),depth=clamp(p.DEPTH,0,100)/100,
       stereo=clamp(p.STEREO,0,100)/100;
     const shape=Math.min(3,Math.floor(clamp(p.SHAPE,0,100)*4/101));
     if(shape!==lastShape){
       for(const lfo of [lfoL,lfoR]){
         if(shape===3&&randomWave)lfo.setPeriodicWave(randomWave);
         else lfo.type=['sine','triangle','square','sine'][shape];
       }lastShape=shape;
     }
     // Square edges are low-pass smoothed in the modulation/control path.
     // Other shapes bypass perceptible smoothing with a high cutoff.
     const edgeHz=shape===2?Math.max(6,Math.min(18,rate*3)):1000;
     smooth(edgeL.frequency,edgeHz,ctx,.018);smooth(edgeR.frequency,edgeHz,ctx,.018);
     smooth(lfoL.frequency,rate,ctx,.07);smooth(lfoR.frequency,rate*1.005,ctx,.07);
     smooth(left.gain,1,ctx,.03);smooth(right.gain,1,ctx,.03);
     // Global Tape's -0.82 main modulation and +/- 0.11 drift topology.
     smooth(lmod.gain,-depth*.82,ctx,.03);smooth(rmod.gain,-depth*.82,ctx,.03);
     smooth(driftAmtL.gain,-depth*.11*stereo,ctx,.06);
     smooth(driftAmtR.gain,depth*.11*stereo,ctx,.06);
     smooth(driftL.frequency,.127,ctx,.12);smooth(driftR.frequency,.093,ctx,.12);
   }};
 });

 return effects;
}
// Level range uses -60 as the serializable -infinity endpoint; 0 is unity.
function outputGain(db){return db<=-60?0:Math.pow(10,clamp(db,-59,6)/20);}
function create(ctx,initial,ownerId){
 const state=normalize(initial),input=ctx.createGain(),output=ctx.createGain(),dry=ctx.createGain(),wet=ctx.createGain(),wetGate=ctx.createGain(),
       postFx=ctx.createGain(),active=ctx.createGain(),bypass=ctx.createGain(),outputFader=ctx.createGain();
 // The recorded input may be mono. Explicit stereo speaker interpretation
 // up-mixes mono into two REAL audio channels before the INPUT analyser split;
 // a stereo source retains its independently measured L/R channels.
 input.channelCount=2;
 input.channelCountMode='explicit';
 input.channelInterpretation='speakers';
 const effects=createEffects(ctx,ownerId);
 input.connect(dry).connect(postFx);input.connect(wetGate);
 wet.connect(postFx);postFx.connect(active).connect(outputFader);
 input.connect(bypass).connect(outputFader);
 // Shared post-bypass gain: LAB OFF bypasses the six effects but not LEVEL.
 // The OUTPUT meters tap the signal only after this stereo-linked fader.
 outputFader.connect(output);
 let routedOrder='';
 function routeOrder(){
   const signature=state.order.join('|');if(routedOrder===signature)return;
   wetGate.disconnect();for(const fx of Object.values(effects))fx.output.disconnect();
   let previous=wetGate;
   for(const name of state.order){previous.connect(effects[name].input);previous=effects[name].output;}
   previous.connect(wet);routedOrder=signature;
 }
 // Independent stereo peak taps. Analysers are connected to a zero-gain sink
 // to keep their branches pulled, without allowing metering to affect audio.
 const meters={input:[null,null],output:[null,null]},samples=[[],[]];
 const meterSink=ctx.createGain();meterSink.gain.value=0;
 if(ctx.destination)meterSink.connect(ctx.destination);
 function attachMeters(source,key){
   if(typeof ctx.createAnalyser!=='function'||!ctx.destination)return;
   const split=ctx.createChannelSplitter(2);source.connect(split);
   meters[key]=[0,1].map(ch=>{
     const analyzer=ctx.createAnalyser();analyzer.fftSize=1024;analyzer.smoothingTimeConstant=0;
     split.connect(analyzer,ch);analyzer.connect(meterSink);
     return {analyzer,buffer:new Float32Array(analyzer.fftSize)};
   });
 }
 attachMeters(input,'input');attachMeters(output,'output');
 function readPeaks(){
   const result={input:[0,0],output:[0,0]};
   for(const key of ['input','output'])for(let ch=0;ch<2;ch++){
     const meter=meters[key][ch];if(!meter)continue;
     meter.analyzer.getFloatTimeDomainData(meter.buffer);
     let peak=0;for(let k=0;k<meter.buffer.length;k++){
       const v=Math.abs(meter.buffer[k]);if(Number.isFinite(v)&&v>peak)peak=v;
     }
     result[key][ch]=peak;
   }
   return result;
 }
 function apply(){
   routeOrder();const m=state.mix/100;
   // Master OFF bypasses the six effects, not the post-bypass output fader.
   // Module OFF still preserves decaying tails while the master is ON.
   smooth(dry.gain,1-m,ctx,.018);
   smooth(wet.gain,m,ctx,.018);
   smooth(wetGate.gain,state.enabled&&m>0?1:0,ctx,.018);
   smooth(outputFader.gain,outputGain(state.outputLevelDb),ctx,.025);
   smooth(active.gain,state.enabled?1:0,ctx,.018);
   smooth(bypass.gain,state.enabled?0:1,ctx,.018);
   NAMES.forEach(n=>effects[n].apply(state.effects[n]));
 }
 function set(next){const d=normalize(next);Object.assign(state,d);apply();}
 function driveDelay(delays){const target=state.effects['MULTI-DELAY'];if(!target||!Array.isArray(delays))return;
   for(let i=0;i<6;i++){if(!delays[i])continue;target.delays[i].pan=clamp(delays[i].pan,-1,1);target.delays[i].feedback=clamp(delays[i].feedback,0,100);}
   effects['MULTI-DELAY'].drive?.(target.delays,target.parameters);}
 apply();return {input,output,state,set,apply,driveDelay,readPeaks,dreamStatus:()=>effects.REVERB?.status?.()};
}


// v1.4 Phase 1 Checkpoint A — one DSP instance per effect, six parallel wet-only
// returns, and 8 separately addressable sends per effect (no pre-matrix sum).
// This standalone engine is intentionally independent of tape capture and dry paths.
function parallelDefaults(sourceCount=8){
 const prior=defaults();for(const n of EVOLUTION_NAMES){prior.effects[n].enabled=true;prior.effects[n].parameters.MIX=100;}
 return {version:14,enabled:true,outputLevelDb:0,mix:100,order:[...NAMES],
   effects:prior.effects,routing:Object.fromEntries(NAMES.map(n=>[n,Array(sourceCount).fill(true)])),
   returns:Object.fromEntries(NAMES.map(n=>[n,0])),aux3:Array(sourceCount).fill(0)};
}
function normalizeParallel(raw,sourceCount=raw?.aux3?.length===9?9:8){
 const d=parallelDefaults(sourceCount);if(!raw||typeof raw!=='object')return d;
 d.enabled=raw.enabled!==false;
 d.outputLevelDb=clamp(raw.outputLevelDb??0,-60,6);
 d.mix=clamp(raw.mix??100,0,100);
 // Existing legacy per-track settings must not be silently merged. Explicitly
 // choose one snapshot when migrating; caller supplies that snapshot.
 const chosen=normalize({effects:raw.effects||{},enabled:true});d.effects=chosen.effects;
 for(const n of EVOLUTION_NAMES){if(!Object.prototype.hasOwnProperty.call(raw.effects||{},n))d.effects[n].enabled=true;if(raw.effects?.[n]?.parameters?.MIX===undefined)d.effects[n].parameters.MIX=100;}
 for(const n of NAMES){
  const selected=raw.routing?.[n];if(Array.isArray(selected))d.routing[n]=Array.from({length:sourceCount},(_,i)=>selected[i]!==false);
  d.returns[n]=clamp(raw.returns?.[n]??0,-60,6);
 }
 if(Array.isArray(raw.aux3))d.aux3=Array.from({length:sourceCount},(_,i)=>clamp(raw.aux3[i]??0,0,100));
 return d;
}
function createParallel(ctx,initial){
 const state=normalizeParallel(initial);const sourceCount=state.aux3.length;
 const inputs=Array.from({length:sourceCount},()=>{const n=ctx.createGain();n.channelCount=2;n.channelCountMode='explicit';n.channelInterpretation='speakers';return n;});
 const fx=createEffects(ctx,'SHARED');
 const returnBus=ctx.createGain(),master=ctx.createGain(),output=ctx.createGain(),
   inputMeterBus=ctx.createGain(),outMeterBus=ctx.createGain();
 const sends=Array.from({length:sourceCount},()=>ctx.createGain());
 const matrix=Object.fromEntries(NAMES.map(n=>[n,Array.from({length:sourceCount},()=>ctx.createGain())]));
 const returns={};
 inputs.forEach((node,i)=>{
  node.connect(sends[i]);sends[i].connect(inputMeterBus);
  NAMES.forEach(n=>{sends[i].connect(matrix[n][i]);matrix[n][i].connect(fx[n].input)});
 });
 // Tap ONLY the wet processor return, not its original dry+wet serial output.
 // This prevents doubling dry audio and prevents inter-effect serial leakage.
 NAMES.forEach(n=>{const gain=ctx.createGain();fx[n].wet.connect(gain).connect(returnBus);returns[n]=gain;});
 returnBus.connect(master).connect(output);
 const meterSink=ctx.createGain();meterSink.gain.value=0;
 if(ctx.destination)meterSink.connect(ctx.destination);
 const meters={input:[],output:[]};
 function meter(source,key){if(!ctx.destination||typeof ctx.createAnalyser!=='function')return;
  const split=ctx.createChannelSplitter(2);source.connect(split);
  for(let ch=0;ch<2;ch++){
   const ana=ctx.createAnalyser();ana.fftSize=1024;ana.smoothingTimeConstant=0;
   split.connect(ana,ch);ana.connect(meterSink);meters[key].push({analyser:ana,buffer:new Float32Array(1024)});
  }
 }
 meter(inputMeterBus,'input');meter(output,'output');
 function readPeaks(){const result={input:[0,0],output:[0,0]};
  for(const key of ['input','output'])for(let ch=0;ch<meters[key].length;ch++){
   const m=meters[key][ch];m.analyser.getFloatTimeDomainData(m.buffer);let peak=0;
   for(let j=0;j<m.buffer.length;j++)peak=Math.max(peak,Math.abs(m.buffer[j])||0);
   result[key][ch]=peak;
  }return result;
 }
 function apply(){
  for(let i=0;i<sourceCount;i++)smooth(sends[i].gain,state.aux3[i]/100,ctx,.015);
  for(const n of NAMES){
   const row=state.routing[n];for(let i=0;i<sourceCount;i++)smooth(matrix[n][i].gain,row[i]?1:0,ctx,.015);
   // All effect processors retain their approved parameter algorithms.
   // The effect's wet level still obeys its existing internal MIX parameter.
   fx[n].apply(state.effects[n]);
   smooth(returns[n].gain,outputGain(state.returns[n]),ctx,.02);
  }
  smooth(master.gain,state.enabled?outputGain(state.outputLevelDb)*state.mix/100:0,ctx,.025);
 }
 function set(raw){Object.assign(state,normalizeParallel(raw,sourceCount));apply();}
 function driveEvolution(name,values){if(!EVOLUTION_NAMES.includes(name))return;const effect=state.effects[name];if(!effect)return;for(const [key,value] of Object.entries(values)){if(key in effect.parameters)effect.parameters[key]=clamp(value,0,100);}
  fx[name].apply(effect);}
 function driveDelay(delays){const d=state.effects['MULTI-DELAY'];if(!Array.isArray(delays))return;
  const motion=[];
  for(let i=0;i<6;i++)if(delays[i]){
   d.delays[i].pan=clamp(delays[i].pan,-1,1);d.delays[i].feedback=clamp(delays[i].feedback,0,100);
   motion[i]={...d.delays[i],x:delays[i].x,y:delays[i].y};
  }
  fx['MULTI-DELAY'].drive?.(motion,d.parameters);
 }
 apply();return {inputs,output,state,set,apply,readPeaks,driveDelay,matrix,returns,sends,
  driveEvolution,topology:`${sourceCount} isolated source sends → ${sourceCount*NAMES.length} gates → 6 independent wet effects → 6 returns → one stereo bus`};
}

function createInsertTremolo(ctx){const effects=createEffects(ctx,'INSERT-TREMOLO','TREMOLO');const effect=effects.TREMOLO;return {input:effect.input,output:effect.output,set:(enabled,parameters)=>effect.apply({enabled,parameters}),dispose:()=>{effect.dispose?.();for(const n of [effect.input,effect.output,effect.dry,effect.wet,effect.send])try{n.disconnect()}catch{}}};}
function createIsolatedEffect(ctx,name,aux=false){const e=createEffects(ctx,'INSERT-'+name,name,true)[name];if(!e)throw Error('Unknown FX '+name);return {input:e.input,output:aux?e.wet:e.output,engineStatus:()=>e.status?.()??null,set:(enabled,parameters)=>e.apply({enabled,parameters:aux?{...parameters,MIX:100}:parameters}),dispose:()=>e.dispose?.()};}
return Object.freeze({createIsolatedEffect,createInsertTremolo,NAMES,DISPLAY_NAMES,SPEC,EVOLUTION_NAMES,evolutionDefaults,normalizeEvolution,defaults,normalize,create,outputGain,delayScale,particlePan,particleDelaySeconds,tremoloRateHz,parallelDefaults,normalizeParallel,createParallel});
});

