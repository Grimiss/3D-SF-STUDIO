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
 strip(i,input,dry).connect(send);send.connect(sendBus);dry.connect(masterBus);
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
 const hi=modeFX?amount(6)*Math.min(1,2*mixParam('HI-FI','Depth')):0;
 const sat=amount(7);
 set(studioOutput.gain,m.mute.value?0:2*m.level.value);
 set(studioEQ.gain,(mixParam('MASTER','Tone')-.5)*24);
 set(chainFX.dry.gain,solo(6)?0:1-hi);
 set(masterFX.dry.gain,solo(7)?0:1-sat);
 const rackValue=(strip,name)=>controlList.find(c=>c.strip===strip&&c.name===name)?.value??.5;
 set(masterFX.pre.gain,(1+5*mixParam('MST RTN','Drive'))*2*rackValue('TAPE COLOR','Input'));
 set(masterFX.eq.gain,(rackValue('TONE EQ','Tone')-.5)*24);
 set(masterFX.output.gain,2*rackValue('TAPE COLOR','Output'));
 set(wet.gain,.6*rackValue('TAPE ECHO','Output'));
 set(echo.delayTime,.04+.28*(mixParam('FX RTN','Time')+rackValue('TAPE ECHO','Time')));
 strips.forEach(({level,pan,tone,dry,send},i)=>{
  let v=amount(i)*2;
  if(i<5||i===8){
   if(sourceSolo&&!solo(i))v=0;
   set(dry.gain,solo(5)?0:1);set(send.gain,mixParam(ch[i],'FX Send')**2*.8)
  }else if(i===6){set(strips[6].wetTrim.gain,modeFX?Math.min(1,2*mixParam('HI-FI','Depth')):0);v=amount(6)}
  else if(i===7)v=sat;
  set(level.gain,v);set(pan.pan,2*mixParam(ch[i],'Pan')-1);
  set(tone.gain,(mixParam(ch[i],'Tone')-.5)*24)
 })
}
function connectPoly(source){source.connect(inputBus(1))}
function polyMessage(msg){
 readout.textContent='SF Poly 12 · '+msg;readout.hidden=false;clearTimeout(readoutTimer);
 readoutTimer=setTimeout(()=>readout.hidden=true,1350)
}
function wakePoly(){
 if(!liveSynth){polyMessage('Loading instrument…');return}
 liveSynth.ready().then(()=>{statusLine.textContent='SF Poly 12 · Audio on'}).catch(err=>{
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
 liveSynth=api;statusLine.textContent='SF Poly 12 · Ready';if(shell.classList.contains('open'))wakePoly()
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
audioDialog.innerHTML='<h2>Studio audio</h2><p id="audioContextState" role="status"></p><p id="audioRoutingState"></p><div style="display:flex;gap:8px;flex-wrap:wrap"><button id="enableAudio">Enable audio</button><button id="checkAudio">Sound check</button><button id="recoverAudio">Restore output</button><button id="closeAudio">Close</button></div><p style="font-size:12px;opacity:.85">Restore output clears mute/solo, restores the master and amplifier, and raises silent instrument faders. Other settings are kept.</p>';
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
audioDialog.querySelector('#closeAudio').onclick=()=>audioDialog.close();
audioDialog.querySelector('#enableAudio').onclick=()=>{wakeStudioAudio();refreshStudioAudioStatus()};
audioDialog.querySelector('#checkAudio').onclick=()=>{wakeStudioAudio();if(audioGraphReady)document.querySelector('#testFX').click();refreshStudioAudioStatus()};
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
let stream=null,sourceLive=null,listening=false;
async function listInputs(){
 const selected=pick.value;
 try{
  const devices=await navigator.mediaDevices.enumerateDevices();
  pick.replaceChildren(new Option('Default audio input',''));
  for(const d of devices.filter(d=>d.kind==='audioinput'&&d.deviceId&&d.deviceId!=='default'))pick.add(new Option(d.label||'Audio input '+pick.length,d.deviceId));
  if([...pick.options].some(o=>o.value===selected))pick.value=selected
 }catch{}
}
function showLive(){
 inputLive.textContent=listening?'Live · On':stream?'Live · Muted':'Live in';
 linkLive.textContent=stream?'Disconnect':'Connect';monitor.disabled=!stream;monitor.textContent=listening?'Monitor on':'Monitor off';
 liveInfo.textContent=stream?(stream.getAudioTracks()[0]?.label||'Connected')+(listening?' · Monitoring':' · Monitoring muted'):'Disconnected'
}
function stopLive(){
 sourceLive?.disconnect();stream?.getTracks().forEach(t=>t.stop());
 stream=sourceLive=null;listening=false;showLive()
}
inputLive.onclick=()=>{showLive();liveBox.showModal();listInputs()};
liveBox.addEventListener('keydown',e=>e.stopPropagation());
document.querySelector('#doneLive').onclick=()=>liveBox.close();
pick.onchange=stopLive;
linkLive.onclick=async()=>{
 if(stream)return stopLive();
 linkLive.disabled=true;pick.disabled=true;
 try{
  const a=bootAudio();
  stream=await navigator.mediaDevices.getUserMedia({audio:{...(pick.value?{deviceId:{exact:pick.value}}:{}),channelCount:{ideal:2},echoCancellation:false,autoGainControl:false,noiseSuppression:false}});
  sourceLive=a.createMediaStreamSource(stream);stream.getAudioTracks()[0].onended=stopLive;
  showLive();await listInputs()
 }catch(err){stopLive();liveInfo.textContent='Cannot open input. '+err.message}
 finally{linkLive.disabled=false;pick.disabled=false}
};
monitor.onclick=()=>{if(!sourceLive)return;if(listening)sourceLive.disconnect();else sourceLive.connect(inputBus(8));listening=!listening;showLive()};
document.querySelector('#saveExit').addEventListener('click',stopLive);
window.addEventListener('pagehide',stopLive);

const drumRoom=document.querySelector('#drumRoom'), drumFrame=document.querySelector('#drumFrame'),
 drumStatus=document.querySelector('#drumState'), drumSync=document.querySelector('#dsSync');
let drumApi=null;
function openDrums(){
 if(editMode)return;
 window.midiFocus?.select('drums');
 drumRoom.classList.add('open');drumRoom.inert=false;
 drumFrame.contentWindow.focus();bootAudio()
}
function closeDrums(){
 drumRoom.classList.remove('open');drumRoom.inert=true;drumFrame.blur();dirty=true
}
Object.assign(window.sfAudio,{
 drums:()=>inputBus(4),
 leaveDrums:closeDrums,
 drumLoaded(api){drumApi=api;drumSync.disabled=false;this.drumState('ready')},
 drumState(state){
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
 samplerLoaded(api){sampleApi=api;document.getElementById('sampleStop').disabled=false},
 samplerFeed(stream){
   const ctx=bootAudio();
   sampleSource?.disconnect();
   sampleSource=ctx.createMediaStreamSource(stream);
   sampleSource.connect(inputBus(2));
 }
});
document.getElementById('sampleStop').onclick=()=>sampleApi?.stopAll();
