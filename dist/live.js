const shell=document.querySelector('#polyRoom'),frame=document.querySelector('#polyFrame'),statusLine=document.querySelector('#liveState');
let liveSynth=null;
const strips=[],inputs=[],masterFX={};
function strip(i,source,out){
 const tone=audio.createBiquadFilter(),pan=audio.createStereoPanner(),level=audio.createGain();
 tone.type='highshelf';tone.frequency.value=1800;
 source.connect(tone).connect(pan).connect(level);level.connect(out);
 meterTap(audio,level,meterRows[i]);strips[i]={level,pan,tone};return level
}
function inputBus(i){
 if(inputs[i])return inputs[i];
 const input=inputs[i]=audio.createGain(),dry=audio.createGain(),send=audio.createGain();
 // The stereo send taps the EQ/pan output BEFORE the dry channel fader.
 strip(i,window.sfPedals.insert(audio,i,input),dry);strips[i].pan.connect(send);send.connect(sendBus);dry.connect(masterBus);
 Object.assign(strips[i],{dry,send});updateStrip();return input
}
function wireDesk(a,out){
 const dry=a.createGain(),pre=a.createGain(),shape=a.createWaveShaper();
 shape.curve=Float32Array.from({length:4097},(_,i)=>Math.tanh(2*(i/2048-1))*.5);
 const eq=a.createBiquadFilter(),output=a.createGain();
 eq.type='highshelf';eq.frequency.value=2300;
 Object.assign(masterFX,{dry,pre,eq,output});
 // The bells enter the Hi-Fi strip after the listening effect depth control.
 const wetTrim=a.createGain();chainFX.wetFX.connect(wetTrim);
 strip(6,wetTrim,out);strips[6].wetTrim=wetTrim;
 strip(5,wet,masterBus);
 out=hardware.amp(a,out);out.connect(dry).connect(studioEQ);
 out.connect(pre).connect(shape).connect(eq).connect(output);strip(7,output,studioEQ);
 updateStrip()
}
function updateStrip(){
 if(!studioOutput||!masterFX.dry)return;
 const m=meterRows[9],now=audio.currentTime;
 const set=(p,v)=>{if(p.lastTarget!==v){p.setTargetAtTime(v,now,.012);p.lastTarget=v}};
 const sourceSolo=meterRows.filter((r,i)=>i<5||i===8).some(r=>r.solo.value);
 const solo=i=>meterRows[i].solo.value;
 const amount=i=>meterRows[i].mute.value?0:meterRows[i].level.value;
 const hi=listeningCount()?amount(6)*Math.min(1,2*mixParam('HI-FI','Depth')):0;
 const sat=amount(7);
 set(studioOutput.gain,m.mute.value?0:2*m.level.value);
 set(studioEQ.gain,(mixParam('MASTER','Tone')-.5)*24);
 set(chainFX.dry.gain,solo(6)?0:1-hi);
 set(masterFX.dry.gain,solo(7)?0:1-sat);
 const rackValue=(strip,name)=>controlList.find(c=>c.strip===strip&&c.name===name)?.value??.5;
 set(masterFX.pre.gain,(1+5*mixParam('MST RTN','Drive'))*2*rackValue('TAPE COLOR','Input'));
 set(masterFX.eq.gain,(rackValue('TONE EQ','Tone')-.5)*24);
 set(masterFX.output.gain,2*rackValue('TAPE COLOR','Output'));
 // The FX Lab already has a rack-level control and per-effect mix. Do
 // not pass its output through the old placeholder tape-echo attenuation.
 const fxLabOn=typeof labActive!=='undefined'&&labActive;
 set(wet.gain,fxLabOn?1:.6*rackValue('TAPE ECHO','Output'));
 set(echo.delayTime,.04+.28*(mixParam('FX RTN','Time')+rackValue('TAPE ECHO','Time')));
 strips.forEach(({level,pan,tone,dry,send},i)=>{
  let v=amount(i)*2;
  if(i<5||i===8){
   const channelOn=!meterRows[i].mute.value&&(!sourceSolo||solo(i));
   if(!channelOn)v=0;
   const sendAmount=mixParam(ch[i],'FX Send');
   set(dry.gain,solo(5)?0:1);set(send.gain,channelOn?(fxLabOn?2*sendAmount:sendAmount**2*.8):0);
  }else if(i===5){v=fxLabOn?4*amount(5)**2:2*amount(5)}
  else if(i===6){set(strips[6].wetTrim.gain,listeningCount()?Math.min(1,2*mixParam('HI-FI','Depth')):0);v=amount(6)}
  else if(i===7)v=sat;
  set(level.gain,v);set(pan.pan,2*mixParam(ch[i],'Pan')-1);
  set(tone.gain,(mixParam(ch[i],'Tone')-.5)*24)
 })
 window.sfTape?.update();
}
function connectPoly(source){source.connect(inputBus(1))}
function polyMessage(msg){
 readout.textContent='SF Poly 12 · '+msg;readout.hidden=false;clearTimeout(readoutTimer);
 readoutTimer=setTimeout(()=>readout.hidden=true,1350)
}
function wakePoly(){
 if(!liveSynth){polyMessage('Loading instrument…');return}
 liveSynth.ready().then(()=>{statusLine.textContent='SF Poly 12 · Audio on';if(hardware.ownsPoly)hardware.ensureClock?.()}).catch(err=>{
 statusLine.textContent='Audio unavailable';statusLine.title=err.message;polyMessage(err.message)})
}
function openPoly(){
 if(editMode)return;
 window.midiFocus?.select('synth');
 shell.classList.add('open');shell.removeAttribute('inert');frame.contentWindow.focus();wakePoly()
}
function closePoly(){
 liveSynth?.releaseInputs();shell.classList.remove('open');shell.setAttribute('inert','');frame.blur();dirty=true
}
window.sfAudio={mcPoly:()=>hardware.ownsPoly,context:bootAudio,route:connectPoly,back:closePoly,loaded(api){
 liveSynth=api;hardware.polyReady?.();statusLine.textContent='SF Poly 12 · Ready';if(shell.classList.contains('open'))wakePoly()
}};

document.querySelector('#returnPoly').onclick=closePoly;
document.querySelector('#polyMixer').onclick=()=>{closePoly();focusPanel('mix',gear.find(g=>g.id==='mix'))};
document.querySelector('#polyStop').onclick=()=>{drumApi?.stop();liveSynth?.panic()};
document.querySelector('#polyReset').onclick=()=>{drumApi?.stop();liveSynth?.panic();polyMessage('Notes and transport stopped')};
document.addEventListener('keydown',e=>{if(!midiBox.open&&e.key==='Escape'&&shell.classList.contains('open')){e.stopImmediatePropagation();closePoly()}},true);
const peakText=document.querySelector('#audioPeak');
// Audio can be suspended after a page is backgrounded, or before an iframe's
// asynchronous engine loads. Unlock within the user's actual gesture, and
// provide a non-destructive recovery panel instead of silently failing.
const audioStatusButton=document.querySelector('#audioStatus');
const audioDialog=document.createElement('dialog');
audioDialog.id='studioAudioDialog';
audioDialog.innerHTML=`<h2>Studio audio</h2><p id="audioContextState" role="status"></p><p id="audioRoutingState"></p><p id="outputMode" role="status">Output: Standard</p><div class="audioActions"><button id="enableAudio">Enable audio</button><button id="checkAudio">Sound check</button><button id="recoverAudio">Restore output</button></div><p id="checkResult" role="status">Sound check measures the studio mixer signal.</p><hr><h3>Tablet playback</h3><div class="audioActions"><button id="speakerTest">Test tablet speakers</button><button id="tabletOutput">Use tablet output</button><button id="normalOutput">Standard output</button></div><p id="speakerResult" role="status">If the mixer shows a signal but you cannot hear it, try tablet output, then Sound check again.</p><p class="audioHint">Restore output clears mute/solo and restores master and amplifier levels. Other settings are kept.</p>`;
document.body.append(audioDialog);
function refreshStudioAudioStatus(){
 const state=audioGraphReady?audio?.state:'not started';
 const message=state==='running'?'Running':state==='closed'?'Closed — reload the page':state==='not started'?'Tap Enable audio':state==='interrupted'?'Interrupted — tap Enable audio':'Suspended — tap Enable audio';
 audioStatusButton.textContent='Audio · '+(state==='running'?'On':state==='not started'?'Start':'Resume');
 audioStatusButton.style.color=state==='running'?'#86e0b2':'#f3bf85';
 audioDialog.querySelector('#audioContextState').textContent=message+(audioError?' · '+audioError:'');
 const m=meterRows[9],amp=Number(document.querySelector('#ampLevel').value);
 const muted=meterRows.filter(r=>r.mute.value).length,solos=meterRows.filter(r=>r.solo.value).length;
 audioDialog.querySelector('#audioRoutingState').textContent='Master '+Math.round(m.level.value*100)+'%'+(m.mute.value?' · MUTED':'')+' · Amplifier '+amp+'% · '+muted+' muted / '+solos+' soloed · '+peakText.textContent;
}
window.refreshStudioAudioStatus=refreshStudioAudioStatus;
function wakeStudioAudio(){
 try{if(!audioGraphReady||!audio||audio.state!=='running')bootAudio()}
 catch(err){audioError=err.message;console.warn('Studio audio startup',err);refreshStudioAudioStatus()}
}
function unlockGesture(event){if(!event.isTrusted||exited||document.querySelector('#exitDlg')?.open)return;wakeStudioAudio()}
for(const event of ['pointerup','click','keydown'])document.addEventListener(event,unlockGesture,true);
function bindFrameWake(iframe){
 try{const doc=iframe.contentDocument;if(!doc||doc.sfAudioWakeBound)return;doc.sfAudioWakeBound=true;
 for(const event of ['pointerup','click','keydown'])doc.addEventListener(event,unlockGesture,true)
 }catch{}
}
for(const iframe of document.querySelectorAll('iframe')){iframe.addEventListener('load',()=>bindFrameWake(iframe));bindFrameWake(iframe)}
function openAudioDialog(){refreshStudioAudioStatus();if(!audioDialog.open)audioDialog.showModal()}
audioStatusButton.onclick=openAudioDialog;peakText.onclick=openAudioDialog;
audioDialog.querySelector('#enableAudio').onclick=()=>{wakeStudioAudio();if(tabletActive)tabletPlayer.play().catch(e=>speakerResult.textContent=e.message);refreshStudioAudioStatus()};
let checkUntil=0,checkPeak=0,tabletStream=null,tabletActive=false,tabletPending=false,routeSerial=0;
const tabletPlayer=document.createElement('audio');
tabletPlayer.id='studioTabletPlayer';tabletPlayer.autoplay=false;tabletPlayer.playsInline=true;tabletPlayer.setAttribute('playsinline','');tabletPlayer.hidden=true;document.body.append(tabletPlayer);
const speakerTestPlayer=document.createElement('audio');speakerTestPlayer.preload='auto';speakerTestPlayer.hidden=true;document.body.append(speakerTestPlayer);
// A short, quiet PCM test bypasses Web Audio and the mixer entirely.
function speakerWave(){
 const rate=22050,n=rate*2,b=new ArrayBuffer(44+n*2),v=new DataView(b);
 const tag=(i,s)=>{for(let k=0;k<s.length;k++)v.setUint8(i+k,s.charCodeAt(k))};
 tag(0,'RIFF');v.setUint32(4,b.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,n*2,true);
 for(let i=0;i<n;i++){const t=i/rate,env=Math.min(1,t/.09,(2-t)/.15);v.setInt16(44+2*i,Math.round(32767*.16*env*Math.sin(2*Math.PI*440*t)),true)}
 return URL.createObjectURL(new Blob([b],{type:'audio/wav'}))
}
speakerTestPlayer.src=speakerWave();
const speakerResult=audioDialog.querySelector('#speakerResult'),outputMode=audioDialog.querySelector('#outputMode');
speakerTestPlayer.onended=()=>speakerResult.textContent='Speaker test finished. If you heard nothing, check site/media volume and try tablet output.';
audioDialog.querySelector('#speakerTest').onclick=()=>{
 speakerTestPlayer.currentTime=0;
 speakerTestPlayer.play().then(()=>speakerResult.textContent='Playing a two-second tone directly through the browser.').catch(e=>speakerResult.textContent='Speaker test could not start: '+e.message)
};
function standardOutput(){
 routeSerial++;tabletPending=false;
 if(tabletActive){analyser.connect(audio.destination);tabletActive=false}
 tabletPlayer.pause();tabletPlayer.srcObject=null;
 if(tabletStream){try{analyser.disconnect(tabletStream)}catch{}tabletStream.stream.getTracks().forEach(t=>t.stop());tabletStream=null}
 outputMode.textContent='Output: Standard';speakerResult.textContent='Standard Web Audio output selected.'
}
audioDialog.querySelector('#normalOutput').onclick=standardOutput;
audioDialog.querySelector('#tabletOutput').onclick=()=>{
 wakeStudioAudio();if(!audioGraphReady)return;
 if(tabletActive){tabletPlayer.play().then(()=>speakerResult.textContent='Tablet output playing. Try Sound check.').catch(e=>speakerResult.textContent=e.message);return}
 if(tabletPending)return;
 const token=++routeSerial;tabletPending=true;
 try{
  tabletStream=audio.createMediaStreamDestination();analyser.connect(tabletStream);
  tabletPlayer.srcObject=tabletStream.stream;tabletPlayer.muted=false;tabletPlayer.volume=1;
  outputMode.textContent='Output: Starting tablet mode…';
  // Invoke play in the initiating tap, not after an asynchronous resume.
  tabletPlayer.play().then(()=>{
   if(token!==routeSerial)return;
   analyser.disconnect(audio.destination);tabletActive=true;tabletPending=false;
   outputMode.textContent='Output: Tablet media';speakerResult.textContent='Tablet output enabled. Press Sound check, or play an instrument.'
  }).catch(e=>{if(token!==routeSerial)return;standardOutput();speakerResult.textContent='Tablet output unavailable: '+e.message})
 }catch(e){if(token!==routeSerial)return;standardOutput();speakerResult.textContent='Tablet output unavailable: '+e.message}
};
audioDialog.querySelector('#checkAudio').onclick=()=>{
 wakeStudioAudio();if(audioGraphReady){previewEnd=0;document.querySelector('#testFX').click();checkPeak=0;checkUntil=performance.now()+4100;audioDialog.querySelector('#checkResult').textContent='Measuring mixer output…'}refreshStudioAudioStatus()
};
audioDialog.querySelector('#recoverAudio').onclick=()=>{
 wakeStudioAudio();
 const m=meterRows[9];
 for(const row of meterRows){row.mute.value=0;row.solo.value=0}
 for(const i of [0,1,2,3,4,6,8])if(meterRows[i].level.value<.005)meterRows[i].level.value=.5;
 m.level.value=.5;document.querySelector('#ampLevel').value=100;
 moveGeometry(gear.find(g=>g.id==='mix'));if(audioGraphReady){refreshFX();updateStrip()}
 dirty=true;saveControls();refreshStudioAudioStatus()
};
refreshStudioAudioStatus();

setInterval(()=>{
 if(!studioOutput||!meterRows[9].readers)return;
 const amplitude=Math.max(...meterRows[9].readers.map(read=>read()));
 const level=amplitude>.0001?Math.round(20*Math.log10(amplitude)):'−∞';
 peakText.textContent='OUT '+level+' dB';
 if(checkUntil){checkPeak=Math.max(checkPeak,amplitude);if(performance.now()>=checkUntil){checkUntil=0;audioDialog.querySelector('#checkResult').textContent=checkPeak>.0001?'Sound check peak: '+Math.round(20*Math.log10(checkPeak))+' dB. Mixer signal confirmed.':'Sound check detected no mixer signal.'}}
 if(audioDialog.open)refreshStudioAudioStatus();
},180);

const midiBox=document.querySelector('#midiBox'),device=document.querySelector('#inputDevice'),channel=document.querySelector('#inputChannel'),info=document.querySelector('#inputState'),activity=document.querySelector('#inputActivity'),links=[...document.querySelectorAll('.midiLink')];
let flashTimer;
function drawMidi(){
 if(!liveSynth)return;
 const {ports,id,ch,allowed}=liveSynth.inputs();
 device.replaceChildren(new Option('All MIDI inputs','all'),...ports.map(p=>new Option(p.name||'MIDI input',p.id)));
 if(id!=='all'&&!ports.some(p=>p.id===id))device.add(new Option('Disconnected controller',id));
 device.value=id;channel.value=String(ch);
 const connected=ports.some(p=>id==='all'||id===p.id);
 links.forEach(b=>b.classList.toggle('connected',connected));
 info.textContent=!navigator.requestMIDIAccess?'Web MIDI is unavailable here. Open this site directly in Chrome or Edge.':connected?'Connected · '+(window.midiFocus?.status()||'SF Poly 12'):allowed?'No matching input. Check your USB connection or choose another controller.':'Select Connect MIDI and allow access to your controller.';
}
for(let i=0;i<=16;i++)channel.add(new Option(i?'Channel '+i:'Omni · All channels',String(i)));
for(const b of links)b.onclick=()=>{drawMidi();midiBox.showModal();wakePoly()};
midiBox.addEventListener('keydown',e=>e.stopPropagation());
device.onchange=channel.onchange=()=>{liveSynth?.selectInput(device.value,Number(channel.value));activity.textContent='Waiting for notes'};
document.querySelector('#connectInput').onclick=async()=>{
 if(!liveSynth)return;
 wakePoly();info.textContent='Requesting MIDI access…';await liveSynth.connectMIDI(false);drawMidi();
 if(liveSynth.inputs().error)info.textContent=liveSynth.inputs().error
};
window.sfAudio.midiChanged=drawMidi;
window.sfAudio.received=([code,n,v])=>{
 if(code>=240)return;
 links.forEach(b=>b.classList.add('receive'));clearTimeout(flashTimer);
 flashTimer=setTimeout(()=>links.forEach(b=>b.classList.remove('receive')),160);
 if((code&240)===144&&v)activity.textContent='Channel '+(1+(code&15))+' · Note '+n+' · Velocity '+v;
};
const liveBox=document.querySelector('#liveBox'),pick=document.querySelector('#liveDevice'),liveInfo=document.querySelector('#liveStatus'),linkLive=document.querySelector('#liveConnect'),monitor=document.querySelector('#listenLive'),inputLive=document.querySelector('#inputLive');
let interfaceCount=0, interfaceSplit=null;
let stream=null,sourceLive=null,listening=false;
async function listInputs(){
 const selected=pick.value||localStorage.getItem('sf-interface')||'';
 try{
  const devices=await navigator.mediaDevices.enumerateDevices();
  pick.replaceChildren(new Option('Default audio input',''));
  for(const d of devices.filter(d=>d.kind==='audioinput'&&d.deviceId&&d.deviceId!=='default'))pick.add(new Option(d.label||'Audio input '+pick.length,d.deviceId));
  if([...pick.options].some(o=>o.value===selected))pick.value=selected
 }catch{}
}
function showLive(){
 inputLive.textContent='Audio settings';
 document.querySelector('#interfaceInputs').textContent=stream?
 'Available to tapes · '+Array.from({length:interfaceCount},(_,i)=>'IN '+(i+1)).join('  ')+(interfaceCount<4?' · The browser reports '+interfaceCount+' channel(s). Other hardware inputs may be unavailable.':''):'Connect to check available channels.';
 linkLive.textContent=stream?'Disconnect':'Connect';monitor.disabled=!stream;monitor.textContent=listening?'Monitor on':'Monitor off';
 liveInfo.textContent=stream?(stream.getAudioTracks()[0]?.label||'Connected')+(listening?' · Monitoring':' · Monitoring muted'):'Disconnected'
}
function stopLive(){
 interfaceSplit?.disconnect();interfaceSplit=null;interfaceCount=0;sourceLive?.disconnect();stream?.getTracks().forEach(t=>t.stop());
 stream=sourceLive=null;listening=false;showLive()
}
inputLive.onclick=()=>{showLive();liveBox.showModal();listInputs()};
liveBox.addEventListener('keydown',e=>e.stopPropagation());
document.querySelector('#doneLive').onclick=()=>liveBox.close();
pick.onchange=()=>{localStorage.setItem('sf-interface',pick.value);stopLive()};
linkLive.onclick=async()=>{
 if(stream)return stopLive();
 linkLive.disabled=true;pick.disabled=true;
 try{
  const a=bootAudio();
  stream=await navigator.mediaDevices.getUserMedia({audio:{...(pick.value?{deviceId:{exact:pick.value}}:{}),channelCount:{ideal:32},echoCancellation:false,autoGainControl:false,noiseSuppression:false}});
  const track=stream.getAudioTracks()[0];
  interfaceCount=Math.min(32,track.getSettings().channelCount||1);
  sourceLive=a.createMediaStreamSource(stream);
  interfaceSplit=a.createChannelSplitter(interfaceCount);sourceLive.connect(interfaceSplit);
  localStorage.setItem('sf-interface',track.getSettings().deviceId||pick.value);stream.getAudioTracks()[0].onended=stopLive;
  showLive();await listInputs()
 }catch(err){stopLive();liveInfo.textContent='Cannot open input. '+err.message}
 finally{linkLive.disabled=false;pick.disabled=false}
};
monitor.onclick=()=>{if(!sourceLive)return;if(listening)sourceLive.disconnect(inputBus(8));else sourceLive.connect(inputBus(8));listening=!listening;showLive()};
document.querySelector('#saveExit').addEventListener('click',stopLive);
window.addEventListener('pagehide',stopLive);

const drumRoom=document.querySelector('#drumRoom'), drumFrame=document.querySelector('#drumFrame'),
 drumStatus=document.querySelector('#drumState'), drumSync=document.querySelector('#dsSync');
let drumApi=null;
function openDrums(){
 if(editMode)return;
 window.midiFocus?.select('drums');
 drumRoom.classList.add('open');drumRoom.inert=false;
 drumFrame.contentWindow.focus();bootAudio();drumApi?.prepare?.().catch(e=>console.warn('DSM9 preparation',e))
}
function closeDrums(){
 drumRoom.classList.remove('open');drumRoom.inert=true;drumFrame.blur();dirty=true
}
Object.assign(window.sfAudio,{
 drums:()=>inputBus(4),
 leaveDrums:closeDrums,
 drumLoaded(api){drumApi=api;drumSync.disabled=false;hardware.drumReady?.();this.drumState('ready')},
 drumState(state){
   if(state==='start'&&hardware.ownsDrums)hardware.ensureClock?.();
   drumStatus.textContent='DS-9 · Ch 5 · '+({start:'Playing',pause:'Paused',stop:'Stopped',end:'Ended',ready:'Ready'}[state]||state);
 },
 drumClock(code,time){if(!hardware.ownsDrums)drumApi?.midi(code,time)}
});
drumSync.onclick=()=>{
 const enabled=drumSync.getAttribute('aria-pressed')!=='true';
 drumApi.sync(enabled);drumSync.setAttribute('aria-pressed',String(enabled));
 drumSync.textContent=enabled?'Clock · MIDI':'Clock · Internal';
 if(enabled)drumStatus.textContent='DS-9 · Waiting for MIDI start';
};

const sampleRoom=document.getElementById('sampleRoom'),sampleFrame=document.getElementById('sampleFrame');
let sampleApi=null,sampleSource=null;
const samplerModules=new WeakMap();
function samplerWorklet(url){
 const ctx=bootAudio();let task=samplerModules.get(ctx);
 if(!task){task=ctx.audioWorklet.addModule(url).catch(e=>{samplerModules.delete(ctx);throw e});samplerModules.set(ctx,task)}
 return task;
}
function openSampler(){
 if(editMode)return;
 window.midiFocus?.select('sampler');
 bootAudio();sampleRoom.classList.add('open');sampleRoom.inert=false;
 sampleFrame.contentWindow.focus();
}
function closeSampler(){
 sampleRoom.classList.remove('open');sampleRoom.inert=true;sampleFrame.blur();dirty=true
}
Object.assign(window.sfAudio,{
 leaveSampler:closeSampler,
 samplerBus:()=>{bootAudio();return inputBus(2)},
 samplerWorklet,
 samplerLoaded(api){sampleApi=api;document.getElementById('sampleStop').disabled=false},
 samplerFeed(stream){
   const ctx=bootAudio();
   sampleSource?.disconnect();
   sampleSource=ctx.createMediaStreamSource(stream);
   sampleSource.connect(inputBus(2));
 }
});
document.getElementById('sampleStop').onclick=()=>sampleApi?.stopAll();
