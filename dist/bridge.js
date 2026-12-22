export const patches={
  "src/app.js": [
    [
      "function receiveArpMidiClock(event){\n const code=event.data?.[0];\n if(code===0xFA||code===0xFB){midiClockTicks=0;midiClockTime=0;midiClockLast=0;midiClockStopped=false;return true;}\n if(code===0xFC){midiClockTicks=0;midiClockTime=0;midiClockBpm=0;midiClockStopped=true;\n  if(music.arp.clock===\"midi\"){send({type:\"syncStop\"});updateArpMonitor();}\n  return true;\n }\n if(code!==0xF8)return false;\n midiClockStopped=false;\n const now=event.timeStamp||performance.now();\n if(midiClockLast&&now-midiClockLast>500){midiClockTicks=0;midiClockTime=0;midiClockBpm=0;}\n midiClockLast=now;\n if(!midiClockTime)midiClockTime=now;\n if(++midiClockTicks>=24){\n  const elapsed=now-midiClockTime;\n  midiClockTime=now;midiClockTicks=0;\n  if(elapsed>80&&elapsed<6000){\n   const measured=Math.max(15,Math.min(300,60000/elapsed));\n   midiClockBpm=midiClockBpm?midiClockBpm*.7+measured*.3:measured;\n   if(music.arp.clock===\"midi\"){\n    const hz=Math.max(1,Math.min(20,midiClockBpm/15));\n    music.arp.rate=hz;params.arpRate=hz;\n    update(\"arpRate\");\n    send({type:\"syncPulse\",bpm:midiClockBpm});\n    paintArp(hz);\n   }\n  }\n }\n return true;\n}\n",
      "function receiveArpMidiClock(event){\n const code=event.data?.[0];\n if(Number.isFinite(event.studioBpm) && (code===0xFA||code===0xFB||code===0xF8)){\n  const now=performance.now(), bpm=event.studioBpm;\n  if(code!==0xF8||bpm!==midiClockBpm||now-midiClockLast>500){\n   midiClockBpm=bpm;midiClockLast=now;midiClockStopped=false;\n   if(music.arp.clock===\"midi\"){\n    const hz=bpm/15;music.arp.rate=hz;params.arpRate=hz;update(\"arpRate\");\n    send({type:\"syncPulse\",bpm,reset:code!==0xF8,delay:Math.max(0,(event.timeStamp-parent.performance.now())/1000)});paintArp(hz);\n   }\n  }\n  return true;\n }\n if(code===0xFA||code===0xFB){midiClockTicks=0;midiClockTime=0;midiClockLast=0;midiClockStopped=false;return true;}\n if(code===0xFC){midiClockTicks=0;midiClockTime=0;midiClockBpm=0;midiClockStopped=true;\n  if(music.arp.clock===\"midi\"){send({type:\"syncStop\"});updateArpMonitor();}\n  return true;\n }\n if(code!==0xF8)return false;\n midiClockStopped=false;\n const now=event.timeStamp||performance.now();\n if(midiClockLast&&now-midiClockLast>500){midiClockTicks=0;midiClockTime=0;midiClockBpm=0;}\n midiClockLast=now;\n if(!midiClockTime){midiClockTime=now;midiClockTicks=0;return true;}\n if(++midiClockTicks>=24){\n  const elapsed=now-midiClockTime;\n  midiClockTime=now;midiClockTicks=0;\n  if(elapsed>80&&elapsed<6000){\n   const measured=Math.max(15,Math.min(300,60000/elapsed));\n   midiClockBpm=midiClockBpm?midiClockBpm*.7+measured*.3:measured;\n   if(music.arp.clock===\"midi\"){\n    const hz=Math.max(1,Math.min(20,midiClockBpm/15));\n    music.arp.rate=hz;params.arpRate=hz;\n    update(\"arpRate\");\n    send({type:\"syncPulse\",bpm:midiClockBpm});\n    paintArp(hz);\n   }\n  }\n }\n return true;\n}\n"
    ],
    [
      "function updateMidiSettingsDisplay(){\n const inputs=availableMidiInputs();\n",
      "function updateMidiSettingsDisplay(){\n parent.sfAudio.midiChanged?.();\n const inputs=availableMidiInputs();\n"
    ],
    [
      "  // System real-time clock is channel-less: filter it by device, not channel.\n  if(receiveArpMidiClock(event))return;\n  if(!event.data?.length)return;\n  if(event.data[0]<0xF0&&midiChannel!==0&&((event.data[0]&15)+1)!==midiChannel)return;\n  const [code, n, v = 0] = event.data,\n",
      "  // System real-time clock is channel-less: filter it by device, not channel.\n  if(parent.sfAudio.mcPoly?.()&&[248,250,251,252].includes(event.data?.[0]))return;if(receiveArpMidiClock(event)){parent.sfAudio.drumClock?.(event.data[0],event.timeStamp+performance.timeOrigin-parent.performance.timeOrigin);return;}\n  if(!event.data?.length)return;\n  if(event.data[0]<0xF0&&midiChannel!==0&&((event.data[0]&15)+1)!==midiChannel)return;\n  parent.sfAudio.received(event.data);\n  if(parent.midiFocus?.route(event.data,port.id,event.timeStamp))return;\n  const [code, n, v = 0] = event.data,\n"
    ],
    [
      "// gesture and is never started implicitly.\nlet midiConnecting=false;\nasync function connectMIDI(automatic=false){\n  if(midiConnecting)return;\n  if(midiAccess){\n",
      "// gesture and is never started implicitly.\nlet midiConnecting=false,inputError=\"\";\nasync function connectMIDI(automatic=false){\n  if(midiConnecting)return;inputError=\"\";\n  if(midiAccess){\n"
    ],
    [
      "  }\n  if(!navigator.requestMIDIAccess){\n    if(!automatic)status(\"MIDI: Web MIDI is unavailable in this browser\");\n",
      "  }\n  if(!parent.navigator.requestMIDIAccess){\n    if(!automatic)status(\"MIDI: Web MIDI is unavailable in this browser\");\n"
    ],
    [
      "  try{\n    midiAccess=await navigator.requestMIDIAccess({sysex:false});\n    const bindPorts=()=>{\n",
      "  try{\n    midiAccess=await parent.navigator.requestMIDIAccess({sysex:false});\n    const bindPorts=()=>{\n"
    ],
    [
      "    // Permission may require an explicit gesture. Retain the manual button.\n    if(!automatic)status(\"MIDI: \"+error.message);\n  }finally{midiConnecting=false;}\n",
      "    // Permission may require an explicit gesture. Retain the manual button.\n    inputError=\"MIDI access failed. Open the studio directly and allow MIDI in site settings. \"+error.message;if(!automatic)status(inputError);\n  }finally{midiConnecting=false;}\n"
    ],
    [
      "// Some browsers block Web MIDI without a gesture; the manual fallback remains.\nwindow.addEventListener(\"load\",()=>connectMIDI(true),{once:true});\nconst presetButton = el(\"button\",\"preset-launch\",$(\"#brand\"));\n",
      "// Some browsers block Web MIDI without a gesture; the manual fallback remains.\nwindow.addEventListener(\"load\",async()=>{\n try{if((await parent.navigator.permissions.query({name:\"midi\",sysex:false})).state===\"granted\")connectMIDI(true)}catch{}\n},{once:true});\nconst presetButton = el(\"button\",\"preset-launch\",$(\"#brand\"));\n"
    ],
    [
      "\n",
      "\n\nparent.sfAudio.loaded({studioPulse:receiveArpMidiClock,studioClock:on=>{if(on){window.oldClock=music.arp.clock;setArp({clock:'midi'})}else setArp({clock:window.oldClock||'internal'})},connectMIDI,inputs:()=>({ports:availableMidiInputs(),id:midiControllerId,ch:midiChannel,allowed:!!midiAccess,error:inputError}),\nselectInput(id,ch){panic();midiControllerId=id;midiChannel=ch;saveMidiSettings()},ready,noteOn,noteOff,panic,releaseInputs,get:k=>toUnit(k,params[k]),set:(k,u)=>setParam(k,fromUnit(k,u))});\nwindow.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]'))parent.sfAudio.back()});\n"
    ]
  ],
  "src/audio/client.js": [
    [
      "  async init() {\n    this.context = new AudioContext({ latencyHint: \"interactive\" });\n    await this.context.audioWorklet.addModule(\n",
      "  async init() {\n    this.context = parent.sfAudio.context();\n    await this.context.audioWorklet.addModule(\n"
    ],
    [
      "    });\n    this.node.connect(this.context.destination);\n    this.node.port.onmessage = ({ data }) => {\n",
      "    });\n    parent.sfAudio.route(this.node);\n    this.node.port.onmessage = ({ data }) => {\n"
    ]
  ],
  "src/audio/engine.js": [
    [
      "          this.param(\"arpRate\",e.bpm/15,false);\n          this.arpSyncUntil=this.frame+Math.round(this.sr*2.5);\n          this.nextArp=this.frame;\n          this.arpStep=0;",
      "          const reset=e.reset || this.frame>=this.arpSyncUntil;\n          this.param(\"arpRate\",e.bpm/15,false);\n          this.arpSyncUntil=this.frame+Math.round(this.sr*2.5);\n          if(reset){this.nextArp=this.frame+Math.round(this.sr*Math.max(0,Math.min(.5,e.delay||0)));this.arpStep=0;}"
    ]
  ]
};
export const transport="let lastBeat = 0, pulses = 0, pendingClock = [], starting = false, epoch = 0;\nwindow.parent.sfAudio.drumLoaded({\n    prepare: ()=>engine.unlock(),\n    pad: (id)=>{const p=Array.from(document.querySelectorAll(\".trigger-pad\")).find(p=>Number(p.dataset.pad)===id);if(p)return hitPad(p);},\n    stop: ()=>$(\"stop\").click(),\n    sync (enabled) {\n        $(\"stop\").click();\n        seq.external = enabled;\n        lastBeat = pulses = 0; pendingClock = []; starting = false; epoch++;\n    },\n    midi (code, time, masterBpm) {\n        if (!seq.external) return;\n        if (code === 250 || code === 251) {\n            if (code === 250) $(\"stop\").click();\n            lastBeat = pulses = 0;\n            pendingClock = []; starting = true;\n            const token = ++epoch, startedAt = performance.now();\n            $(\"play\").click();\n            const check = () => {\n                if(token !== epoch || !starting) return;\n                if(seq.timer) { starting = false; for(const [t,b] of pendingClock) seq.clock(t,b); pendingClock = []; }\n                else if(performance.now()-startedAt<6000) setTimeout(check, 10); else {starting=false;pendingClock=[];}\n            };\n            check();\n        } else if (code === 252) { epoch++; starting = false; pendingClock = []; $(\"pause\").click(); }\n        else if (code === 248) {\n            if (Number.isFinite(masterBpm)) {\n                if(seq.bpm!==masterBpm) {seq.bpm = masterBpm; $(\"bpm\").value = String(masterBpm);}\n            } else if (pulses++ % 24 === 0) {\n                const bpm = 60000 / (time - lastBeat);\n                if (lastBeat && bpm >= 30 && bpm <= 300) {\n                    seq.bpm = bpm;\n                    $(\"bpm\").value = bpm.toFixed(1);\n                }\n                lastBeat = time;\n            }\n            if(starting) { if(pendingClock.length<192) pendingClock.push([time,masterBpm]); } else seq.clock(time, masterBpm);\n        }\n    }\n});\n";
