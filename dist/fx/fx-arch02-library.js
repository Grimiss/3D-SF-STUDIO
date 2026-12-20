/* Universal catalogue. UI units are percentages unless a discrete choice is specified. */
(function(root){'use strict';
const FX=root.DroneFXLabPhase1;
const native=(family,name,parameters,extra={})=>({family,name,parameters:{...parameters,MIX:100},...extra});
const specs=FX.SPEC;
const C={
 'MULTI-DELAY':native('DELAY','Multi-Delay',specs['MULTI-DELAY']),
 'DELOMETER':native('DELAY','Delometer',{HEAD:50,'TAPE SPEED':50,FEEDBACK:42,MODULATION:24,CONDITION:'NEW'},{choices:{CONDITION:['NEW','OLD','DEGRADED']},stepped:['CONDITION']}),
 'MIKROSEQ DELAY':native('DELAY','Micro Delay',{TIME:(.45-.025)/3.975*100,FEEDBACK:.35/.92*100,WIDTH:100}),
 'MODULATED HALL':native('REVERB','MOD Hall',{DECAY:(4-.3)/19.7*100,TONE:(5000-1000)/70,MOD:35}),
 'SPRING REVERB':native('REVERB','Spring Reverb',{DECAY:(4-.3)/7.7*100,TONE:(5000-1000)/70,DWELL:35}),
 'GLOBAL HALL IR':native('REVERB','GLOBE Hall',{COLOUR:50}),
 'DREAM DATTORRO':native('REVERB','Dream Verb',{SIZE:55,COLOUR:55,DAMP:55,FREEZE:0}),
 'CHORUS':native('MODULATION','Chorus',specs.CHORUS),
 'PHASER':native('MODULATION','Phaser',{RATE:35,DEPTH:45,FEEDBACK:25,BLEND:0}),
 'FLANGER':native('MODULATION','Flanger',{RATE:35,DEPTH:45,FEEDBACK:25,BLEND:100}),
 'TREMOLO':native('MODULATION','Tremolo',specs.TREMOLO),
 'FILTOSCILL':native('MODULATION','Filter',{FILTER:25,RESONANCE:80,MODEL:'SWEEP',ATTACK:45,RELEASE:45},{choices:{MODEL:['SCAN','VECTOR','CLIP','SWEEP','LEGACY']}}),
 'TAPE SATURATION':native('TEXTURE','Tape Sat',{DRIVE:50,TONE:50,COMP:0}),
 'COMPRESSOR':native('TEXTURE','Compressor',{AMOUNT:50,DRIVE:50}),
 'MORPHOSCOPE':native('TEXTURE','Morpho',{SHIMMER:0,TEXTURE:0,SMOOTH:65}),
 'TAPE SYNTH SIMULATION':native('TEXTURE','Tape Sim',{HISS:0,SATURATION:0,GAIN:35,'WOW & FLUTTER':0,COMPRESSION:0,TONE:50}),
 'LO-FI':native('TEXTURE','Lo-Fi',{AGE:0,'MIC SIM':0,'SPEAKER SIM':0,BITCRUSHER:0,CASSETTE:0,VINYL:0})
};
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,Number.isFinite(+v)?+v:a));
const norm=(key,p)=>{const d=C[key]?.parameters||{MIX:100},o={};for(const [k,v] of Object.entries(d)){o[k]=typeof v==='string'?(C[key].choices[k].includes(p?.[k])?p[k]:v):k==='FREEZE'?(clamp(p?.[k]??v)>=50?100:0):clamp(p?.[k]??v);}return o;};
const label=key=>C[key]?C[key].name+(C[key].missing?' (NO DSP)':''):'—';
const shortNames={'MIKROSEQ DELAY':'Micro Delay','MODULATED HALL':'MOD Hall','SPRING REVERB':'Spring Rev','GLOBAL HALL IR':'GLOBE Hall','DREAM DATTORRO':'Dream Verb','TAPE SATURATION':'Tape Sat','COMPRESSOR':'Comp','MORPHOSCOPE':'Morpho','TAPE SYNTH SIMULATION':'Tape Sim','LO-FI':'Lo-Fi','FILTOSCILL':'Filter'};
const shortLabel=key=>C[key]?(shortNames[key]||C[key].name):'—';
const axisDefaults={'MULTI-DELAY':['SPREAD','FEEDBACK'],'DELOMETER':['FEEDBACK','MODULATION'],'MIKROSEQ DELAY':['FEEDBACK','WIDTH']};
const axes=key=>Object.keys(C[key]?.parameters||{}).filter(k=>k!=='MIX'&&typeof C[key].parameters[k]==='number'&&k!=='FREEZE'&&k!=='BLEND');
const set=(ctx,param,value,t=.02)=>{if(param){param.cancelScheduledValues(ctx.currentTime);param.setTargetAtTime(value,ctx.currentTime,t);}};
function wetGraph(ctx,aux,configure){const input=ctx.createGain(),output=ctx.createGain(),dry=ctx.createGain(),send=ctx.createGain(),wet=ctx.createGain();let lastWet=0,disposed=false,ready=true,error=null,enabled=false,p={MIX:100};const owned=[input,output,dry,send,wet];const own=n=>(owned.push(n),n);if(!aux)input.connect(dry).connect(output);input.connect(send);wet.connect(output);dry.gain.value=1;send.gain.value=wet.gain.value=0;
 const sync=()=>{const on=enabled&&ready,m=aux?1:clamp(p.MIX)/100;if(on)lastWet=m;set(ctx,send.gain,on?1:0);set(ctx,dry.gain,on?1-m:1);set(ctx,wet.gain,on?m:ready?lastWet:0);};
 const tools={own,send,wet,setReady:(v,reason=null)=>{if(!disposed){ready=v;error=reason;sync();}},isDisposed:()=>disposed};const runtime=configure(tools)||{};
 return {input,output,readMeter:()=>enabled&&ready?runtime.readMeter?.()??null:null,get status(){return error?"DSP UNAVAILABLE":ready?"READY":"LOADING DSP";},set(on,params){enabled=on;p=params;runtime.set?.(params,on);sync();},dispose(){disposed=true;runtime.dispose?.();for(const n of owned){try{n.stop?.()}catch{}try{n.disconnect()}catch{}try{n.port?.close()}catch{}}}};
}
const modules=new WeakMap();
function mambParams(key,p){const d=key==='MIKROSEQ DELAY';return {fxModOn:false,eqLow:0,eqMid:0,eqHigh:0,master:100,pan:0,fxDelayOn:d,fxReverbOn:!d,fxDelayMix:1,fxReverbMix:1,...(d?{fxDelayTime:.025+3.975*p.TIME/100,fxDelayFeedback:.92*p.FEEDBACK/100,fxDelayWidth:p.WIDTH/100,fxDelayType:'stereo',fxDelaySync:false,tempo:100,fxDelayDivision:.5}:{fxReverbType:key==='SPRING REVERB'?'spring':'hall',fxReverbDecay:.3+(key==='SPRING REVERB'?7.7:19.7)*p.DECAY/100,fxReverbTone:1000+70*p.TONE,fxReverbDwell:(p.DWELL??35)/100,fxReverbMod:(p.MOD??35)/100})};}
function mamb(ctx,key,aux){return wetGraph(ctx,aux,({own,send,wet,setReady,isDisposed})=>{let node=null,last=norm(key),signature='';setReady(false);if(!modules.has(ctx))modules.set(ctx,ctx.audioWorklet?.addModule('mikroseq-fx-worklet.js')||Promise.reject(Error('AudioWorklet unavailable')));modules.get(ctx).then(()=>{if(isDisposed())return;node=own(new AudioWorkletNode(ctx,'sf-mikroseq-fx',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit',processorOptions:mambParams(key,last)}));node.onprocessorerror=()=>{setReady(false,'processor error');console.error('mikroSEQ FX processor failed',key);};send.connect(node).connect(wet);setReady(true);}).catch(err=>{console.error('mikroSEQ FX unavailable',err);setReady(false,String(err));});return {set(p){last=p;const v=mambParams(key,p),sig=JSON.stringify(v);if(node&&sig!==signature){signature=sig;node.port.postMessage(v);}},dispose(){node?.port.postMessage({type:'dispose'});}};});}
function pass(ctx,aux){const input=ctx.createGain(),output=ctx.createGain();if(!aux)input.connect(output);return {input,output,set(){},dispose(){input.disconnect();output.disconnect();}};}
function convolver(ctx,aux,host){return wetGraph(ctx,aux,({own,send,wet,setReady})=>{const ir=host?.hallIR?.();if(!ir){setReady(false,"IR unavailable");return {};}const n=own(ctx.createConvolver()),tone=own(ctx.createBiquadFilter());n.buffer=ir;n.normalize=true;tone.type='highshelf';tone.frequency.value=4200;send.connect(n).connect(tone).connect(wet);return {set(p){set(ctx,tone.gain,-9+14*p.COLOUR/100,.04);}};});}
function compressor(ctx,aux){return wetGraph(ctx,aux,({own,send,wet})=>{
 const n=own(ctx.createDynamicsCompressor());send.connect(n).connect(wet);
 // Parallel analyser taps; do not sum stereo channels or change the audio path.
 const split=own(ctx.createChannelSplitter(2)),meters=[own(ctx.createAnalyser()),own(ctx.createAnalyser())];
 n.connect(split);meters.forEach((meter,i)=>{meter.fftSize=1024;split.connect(meter,i);});
 const samples=new Float32Array(1024);let envelope=0,last=ctx.currentTime,wasOn=false;
 return {set(p,on){const v=root.TapeDSP.formulation('NORMAL',p.DRIVE,true),a=p.AMOUNT/100;set(ctx,n.threshold,v.threshold*a,.04);set(ctx,n.ratio,1+(v.ratio-1)*a,.04);set(ctx,n.knee,v.knee*a,.04);set(ctx,n.attack,v.attack,.04);set(ctx,n.release,v.release,.04);if(on&&!wasOn){envelope=0;last=ctx.currentTime;}wasOn=on;},
 readMeter(){let power=0;for(const meter of meters){meter.getFloatTimeDomainData(samples);let sum=0;for(const x of samples)sum+=x*x;power=Math.max(power,sum/samples.length);}const now=ctx.currentTime,dt=Math.max(0,now-last);last=now;envelope+=(power-envelope)*(1-Math.exp(-dt/.13));const dbfs=10*Math.log10(Math.max(1e-12,envelope));return {dbfs,vu:dbfs+18,reduction:Math.min(0,Number(n.reduction)||0)};}};
 });}
// Texture worklets use one module load per context; the dry path stays available on load/error.
const textureModules=new WeakMap();
function attachTexture(ctx,key,tools,input,output){let node=null,last=null,sig='',disposed=false;tools.setReady(false);if(!textureModules.has(ctx))textureModules.set(ctx,ctx.audioWorklet?.addModule('texture-effects-worklet.js')||Promise.reject(Error('AudioWorklet unavailable')));textureModules.get(ctx).then(()=>{if(disposed||tools.isDisposed())return;node=tools.own(new AudioWorkletNode(ctx,'sf-texture-effects',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit',processorOptions:{kind:key}}));node.onprocessorerror=()=>tools.setReady(false,'processor error');input.connect(node).connect(output);if(last)node.port.postMessage(last);tools.setReady(true);}).catch(e=>{console.error('Texture DSP unavailable',key,e);tools.setReady(false,String(e));});return {set(p){last=p;const next=JSON.stringify(p);if(node&&next!==sig){sig=next;node.port.postMessage(p);}},dispose(){disposed=true;node?.port.postMessage({type:'dispose'});}};}
function textureWorklet(ctx,key,aux){return wetGraph(ctx,aux,tools=>attachTexture(ctx,key,tools,tools.send,tools.wet));}
// Same saturation curve as the machine character stage.
function textureCurve(amount){const n=2048,a=new Float32Array(n),k=1+amount*5;for(let i=0;i<n;i++){const x=i*2/n-1;a[i]=amount?Math.tanh(x*k)/Math.tanh(k):x;}return a;}
function noiseLoop(ctx,host,key,tools,destination){const buffer=host.characterAsset?.(key);const gain=tools.own(ctx.createGain());gain.gain.value=0;gain.connect(destination);if(buffer){const source=tools.own(ctx.createBufferSource());source.buffer=buffer;source.loop=true;source.start();source.connect(gain);}return gain;}
function tapeSimulation(ctx,aux,host){return wetGraph(ctx,aux,tools=>{const {own,send,wet}=tools,delay=own(ctx.createDelay(.1)),straight=own(ctx.createGain()),warped=own(ctx.createGain()),sum=own(ctx.createGain()),input=own(ctx.createGain()),comp=own(ctx.createDynamicsCompressor()),sat=own(ctx.createWaveShaper()),makeup=own(ctx.createGain()),tiltLow=own(ctx.createBiquadFilter()),tiltHigh=own(ctx.createBiquadFilter());tiltLow.type='lowshelf';tiltLow.frequency.value=650;tiltHigh.type='highshelf';tiltHigh.frequency.value=1450;tiltLow.gain.value=tiltHigh.gain.value=0;delay.delayTime.value=.012;send.connect(straight).connect(sum);send.connect(delay).connect(warped).connect(sum);sum.connect(input).connect(comp).connect(sat).connect(makeup).connect(tiltLow).connect(tiltHigh).connect(wet);sat.oversample='2x';const hiss=noiseLoop(ctx,host,'hiss',tools,tiltLow),frequencies=[.37,.61,5.2,6.7],depths=[.0085,.003,.0028,.0017];const lfos=frequencies.map((f,i)=>{const o=own(ctx.createOscillator()),g=own(ctx.createGain());o.frequency.value=f;g.gain.value=0;o.connect(g).connect(delay.delayTime);o.start();return g;});let oldSat=-1;return {set(p,on){const f=root.TapeDSP.formulation('NORMAL',p.GAIN,true),wf=p['WOW & FLUTTER']/100,amount=p.COMPRESSION/100,saturation=f.satAmount*p.SATURATION/100;set(ctx,straight.gain,wf>0?0:1);set(ctx,warped.gain,wf>0?1:0);for(const [i,g] of lfos.entries())set(ctx,g.gain,wf*depths[i]/(2*Math.PI*frequencies[i]),.04);set(ctx,input.gain,f.inputGain);set(ctx,makeup.gain,f.makeupGain);const tilt=(clamp(p.TONE??50)-50)*.3;set(ctx,tiltLow.gain,-tilt,.035);set(ctx,tiltHigh.gain,tilt,.035);set(ctx,comp.threshold,f.threshold*amount);set(ctx,comp.ratio,1+(f.ratio-1)*amount);set(ctx,comp.knee,f.knee*amount);set(ctx,comp.attack,f.attack);set(ctx,comp.release,f.release);if(Math.abs(saturation-oldSat)>.001){oldSat=saturation;sat.curve=saturation?textureCurve(saturation):null;}set(ctx,hiss.gain,on?Math.min(1,p.HISS/100*f.hissMult)*.60:0,.025);}};});}
function loFi(ctx,aux,host){return wetGraph(ctx,aux,tools=>{const {own,send,wet}=tools,low=own(ctx.createBiquadFilter()),mid=own(ctx.createBiquadFilter()),high=own(ctx.createBiquadFilter());low.type='lowshelf';low.frequency.value=180;mid.type='peaking';mid.frequency.value=900;mid.Q.value=.7;high.type='highshelf';high.frequency.value=4200;send.connect(low).connect(mid).connect(high);const ageNoise=noiseLoop(ctx,host,'age',tools,low),D=root.TrackCharacterDSP,mic=D.createProcessor(ctx,high,'mic',textureCurve),speaker=D.createProcessor(ctx,mic.output,'speaker',textureCurve);for(const proc of [mic,speaker])for(const [k,n] of Object.entries(proc))if(k!=='input'&&n?.disconnect)own(n);const crusher=attachTexture(ctx,'LO-FI',tools,speaker.output,wet);let micValue=-1,speakerValue=-1;return {set(p,on){const age=p.AGE/100;set(ctx,low.gain,-5.5*age,.035);set(ctx,mid.gain,4.5*age,.035);set(ctx,high.gain,-8*age,.035);set(ctx,ageNoise.gain,on?age:0,.025);if(p['MIC SIM']!==micValue){micValue=p['MIC SIM'];D.applyProcessor(mic,'mic',micValue,true,ctx.currentTime,textureCurve);}if(p['SPEAKER SIM']!==speakerValue){speakerValue=p['SPEAKER SIM'];D.applyProcessor(speaker,'speaker',speakerValue,true,ctx.currentTime,textureCurve);}crusher.set({BITCRUSHER:p.BITCRUSHER,CASSETTE:on?(p.CASSETTE??0):0,VINYL:on?(p.VINYL??0):0});},dispose(){crusher.dispose();}};});}

function createCore(ctx,key,aux=false,host={}){if(!C[key]||C[key].missing)return pass(ctx,aux);
 if(['MIKROSEQ DELAY','MODULATED HALL','SPRING REVERB'].includes(key))return mamb(ctx,key,aux);
 if(key==='GLOBAL HALL IR')return convolver(ctx,aux,host);
 if(key==='MORPHOSCOPE')return textureWorklet(ctx,key,aux);
 if(key==='TAPE SYNTH SIMULATION')return tapeSimulation(ctx,aux,host);
 if(key==='LO-FI')return loFi(ctx,aux,host);
 if(key==='COMPRESSOR')return compressor(ctx,aux);
 if(key==='FILTOSCILL'||key==='DELOMETER')return host.createLegacyEffect?host.createLegacyEffect(ctx,key,aux,wetGraph):pass(ctx,aux);
 if(key==='TREMOLO'&&!aux)return FX.createInsertTremolo(ctx);
 const name=key==='PHASER'||key==='FLANGER'?'PHASE / FLANGE':key==='DREAM DATTORRO'?'REVERB':key;
 const proc=FX.createIsolatedEffect(ctx,name,aux);return {...proc,set(on,p){proc.set(on,{...p,...(key==='DREAM DATTORRO'?{FREEZE:on?(p.FREEZE??0):0}:{})});}};
}
// AUX remains wet-only; MIX controls the wet return level, never injects dry audio.
function create(ctx,key,aux=false,host={}){const proc=createCore(ctx,key,aux,host);if(!aux)return proc;const output=ctx.createGain();proc.output.connect(output);return {...proc,output,get status(){return proc.status;},set(on,p){proc.set(on,{...p,MIX:100});set(ctx,output.gain,clamp(p.MIX)/100);},dispose(){proc.dispose();output.disconnect();}};}
root.SFFXLibrary={C,axes,norm,label,shortLabel,axisDefaults,create,mambParams,wetGraph};
})(typeof window==='undefined'?globalThis:window);

