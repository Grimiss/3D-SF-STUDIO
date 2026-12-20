(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.TrackCharacterDSP=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const clamp01=v=>Math.max(0,Math.min(1,Number(v)||0));
 const equalPower=a=>({dry:Math.cos(a*Math.PI/2),wet:Math.sin(a*Math.PI/2)});
 function micParams(value,on=true){
  const amount=on?clamp01((Number(value)||0)/100):0,mix=equalPower(amount);
  return {amount,...mix,hp:80+120*amount,lp:10000-3000*amount,peakFreq:2000,peakQ:1.15,peakGain:3.5*amount,threshold:-16-10*amount,ratio:1.5+2.5*amount,knee:12,attack:.004,release:.22};
 }
 function speakerParams(value,on=true){
  const amount=on?clamp01((Number(value)||0)/100):0,mix=equalPower(amount);
  return {amount,...mix,hp:120+230*amount,lp:10000-5000*amount,peakFreq:1100,peakQ:1.2,peakGain:.5+3.5*amount,drive:.05+.14*amount,oversample:'2x'};
 }
 function createProcessor(context,input,kind,makeCurve){
  const mic=kind==='mic',prefix=mic?'mic':'speaker';
  const dry=context.createGain(),wet=context.createGain(),hp=context.createBiquadFilter(),lp=context.createBiquadFilter(),peak=context.createBiquadFilter(),sum=context.createGain();
  hp.type='highpass';hp.Q.value=.7;lp.type='lowpass';lp.Q.value=mic?.7:.8;peak.type='peaking';peak.Q.value=mic?1.15:1.2;
  const processor=mic?context.createDynamicsCompressor():context.createWaveShaper();
  if(!mic)processor.oversample='2x';
  dry.gain.value=1;wet.gain.value=0;
  input.connect(dry);dry.connect(sum);input.connect(hp);hp.connect(lp);lp.connect(peak);peak.connect(processor);processor.connect(wet);wet.connect(sum);
  const result={input,output:sum,kind,makeCurve};
  Object.assign(result,{[prefix+'Dry']:dry,[prefix+'Wet']:wet,[prefix+'Hp']:hp,[prefix+'Lp']:lp,[prefix+'Peak']:peak,[prefix+(mic?'Comp':'Drive')]:processor,[prefix+'Sum']:sum});
  return result;
 }
 function applyProcessor(nodes,kind,value,on,now,makeCurve,immediate=false){
  const mic=kind==='mic',prefix=mic?'mic':'speaker',params=mic?micParams(value,on):speakerParams(value,on);
  const set=(param,v,time)=>{if(!param)return;param.cancelScheduledValues(now);if(immediate)param.setValueAtTime(v,now);else param.setTargetAtTime(v,now,time)};
  set(nodes[prefix+'Dry'].gain,params.dry,.012);set(nodes[prefix+'Wet'].gain,params.wet,.012);
  set(nodes[prefix+'Hp'].frequency,params.hp,.02);set(nodes[prefix+'Lp'].frequency,params.lp,.02);
  set(nodes[prefix+'Peak'].frequency,params.peakFreq,.02);set(nodes[prefix+'Peak'].gain,params.peakGain,.02);
  if(mic){const comp=nodes.micComp;for(const name of ['threshold','ratio','knee','attack','release'])set(comp[name],params[name],.02)}
  else{nodes.speakerDrive.curve=makeCurve(params.drive);nodes.speakerDrive.oversample=params.oversample}
  return params;
 }
 function migrateMachineCharacter(source){
  const s=source||{},m=s.machineCharacter;
  if(m&&typeof m==='object')return {age:Number.isFinite(Number(m.age))?Number(m.age):Number(s.character?.age??25),...(m.ageOn===undefined?{}:{ageOn:m.ageOn!==false}),micSim:clamp01(Number(m.micSim)/100)*100,micSimOn:m.micSimOn===true,speakerSim:clamp01(Number(m.speakerSim)/100)*100,speakerSimOn:m.speakerSimOn===true};
  return {age:Number(s.character?.age??25),micSim:0,micSimOn:false,speakerSim:0,speakerSimOn:false};
 }
 return {clamp01,equalPower,micParams,speakerParams,createProcessor,applyProcessor,migrateMachineCharacter};
});

