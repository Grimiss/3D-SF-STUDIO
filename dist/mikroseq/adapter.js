// Adapt the standalone upstream build instead of activating its Drone Machine-
// specific host mode (which hides standalone sequencer/MIDI functionality).
export function integrateMikroseq(html){
 const replace=(from,to)=>{
  if(html.split(from).length!==2)throw Error('mikroSEQ integration changed: '+from.slice(0,65));
  html=html.replace(from,()=>to);
 };
 replace('ac=window.MikroseqHost?.context || new (window.AudioContext||window.webkitAudioContext)({latencyHint:\'interactive\'});','ac=parent.sfAudio.context();');
 replace("if(previous&&previous!==window.MikroseqHost?.context&&previous.state!=='closed')previous.close().catch(()=>{});","/* The desk owns the AudioContext; recovery disconnects only this instrument. */");
 replace("if(!window.MikroseqHost)context.onstatechange=()=>{if(ac===context)audioState();};","context.addEventListener('statechange',()=>{if(ac===context)audioState();});");
 replace("registerProcessor('mamb',MambProcessor);","registerProcessor('sf-studio-mikroseq',MambProcessor);");
 replace("window.MikroseqHost ? window.MikroseqHost.register(url) : context.audioWorklet.addModule(url)","parent.sfAudio.mikroWorklet(url)");
 replace("new (window.MikroseqHost?.WorkletNode||AudioWorkletNode)(context,'mamb',","new parent.AudioWorkletNode(context,'sf-studio-mikroseq',");
 replace("processor.connect(window.MikroseqHost?.output || context.destination);","processor.connect(parent.sfAudio.mikroBus());");
 // The Poly/MIDI Centre owns hardware input. Keep the synth's MIDI settings
 // and mapping editor, but prevent a second listener from playing every note.
 replace("function connectMidi(){for(const input of midiAccess.inputs.values())input.onmidimessage=e=>midiMessage(e,input.id)}","function connectMidi(){/* Studio MIDI focus routes input. */}");
 replace("midiAccess=await navigator.requestMIDIAccess();connectMidi();midiAccess.onstatechange=e=>{if(e.port.type==='input'&&e.port.state==='disconnected')disconnectMidi(e.port.id);connectMidi();window.dispatchEvent(new Event('mamb-midi-ports'))};","await parent.sfAudio.mikroConnectMidi();midiAccess=await parent.navigator.requestMIDIAccess();");
 replace("if(navigator.requestMIDIAccess)window.requestMambMidiAccess().catch(()=>{});","/* Hardware MIDI is connected once from Studio MIDI routing. */");
 replace("if(typeof window.mambMidiAccept==='function'&&!window.mambMidiAccept(device,status&15))","if(!e.sfStudio&&typeof window.mambMidiAccept==='function'&&!window.mambMidiAccept(device,status&15))");
 replace('const wait=16-(performance.now()-lastSnapshotAt);',"const wait=(parent.sfPerformance?.visible('microseq')===false?100:16)-(performance.now()-lastSnapshotAt);");
 replace('if(!document.hidden)paintWT();',"if(!document.hidden&&parent.sfPerformance?.visible('microseq')!==false)paintWT();");
 replace('context.mambBackend=backend;',"context.mambBackend=backend;parent.sfPerformance?.backend('mikroSEQ',backend);");
 replace('</body>',`<script>
 (function(){
  const module=window.MikroseqModule;
  if(!module)throw Error('mikroSEQ module API unavailable');
  const download=document.getElementById('downloadBuild');if(download){download.href='https://raw.githubusercontent.com/Grimiss/mikroSEQ/main/dist/GRIMISS_mAMB_v0_7.html';download.download='';download.target='_blank';download.rel='noopener';}
  const stop=()=>{module.stop();send({type:'midiTransport',action:'stop'});};
  parent.sfAudio.mikroLoaded({
    ready:module.ready, start:module.start, stop,
    releaseInputs:releaseLocal,
    midi(data,port,time){
      if((data[0]&240)===144&&data[2]>0&&!ac)module.start().catch(()=>{});
      midiMessage({data,timeStamp:time,sfStudio:true},port);
    },
    setTempo(value){if(Number.isFinite(value)&&Math.abs(module.tempo()-value)>=.5)module.setTempo(Math.round(value));},
    tempo:module.tempo,
    clock(action,token){
      if(action==='stop'){send({type:'seqTransport',action:'stop'});send({type:'seqProgramTransport',action:'stop'});send({type:'midiTransport',action:'stop'});return;}
      return module.start().then(ok=>{
        if(!ok)return;
        if(!parent.sfAudio.mikroClockCurrent(token))return;
        if(action==='start'){send({type:'seqTransport',action:'reset'});send({type:'seqProgramTransport',action:'reset'});send({type:'midiTransport',action:'reset'});}
        const clip=window.microseqMidi?.clip;
        if(clip?.source!=='midi'){window.mambSeq16?.flush();if(window.mambSeq16?.serialize()?.songEnabled)send({type:'seqProgramTransport',action:'run'});send({type:'seqTransport',action:'run'});}
        if(clip?.source!=='seq'&&clip?.source!=='live'&&clip?.notes?.length)send({type:'midiTransport',action:'run'});
      });
    }
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&!document.querySelector('.midi-editor:not([hidden])'))parent.sfAudio.mikroBack();});
 })();
 </script></body>`);
 return html;
}
