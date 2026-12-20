export const patches={
  "src/app.js": [
    [
      "function updateMidiSettingsDisplay(){\n const inputs=availableMidiInputs();\n",
      "function updateMidiSettingsDisplay(){\n parent.sfAudio.midiChanged?.();\n const inputs=availableMidiInputs();\n"
    ],
    [
      "  // System real-time clock is channel-less: filter it by device, not channel.\n  if(receiveArpMidiClock(event))return;\n  if(!event.data?.length)return;\n  if(event.data[0]<0xF0&&midiChannel!==0&&((event.data[0]&15)+1)!==midiChannel)return;\n  const [code, n, v = 0] = event.data,\n",
      "  // System real-time clock is channel-less: filter it by device, not channel.\n  if(parent.sfAudio.mcPoly?.()&&[248,250,251,252].includes(event.data?.[0]))return;if(receiveArpMidiClock(event)){parent.sfAudio.drumClock?.(event.data[0],event.timeStamp);return;}\n  if(!event.data?.length)return;\n  if(event.data[0]<0xF0&&midiChannel!==0&&((event.data[0]&15)+1)!==midiChannel)return;\n  parent.sfAudio.received(event.data);\n  if(parent.midiFocus?.route(event.data,port.id,event.timeStamp))return;\n  const [code, n, v = 0] = event.data,\n"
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
  ]
};
export const transport="let lastBeat = 0, pulses = 0;\nwindow.parent.sfAudio.drumLoaded({\n    pad: (id)=>{const p=Array.from(document.querySelectorAll(\".trigger-pad\")).find(p=>Number(p.dataset.pad)===id);if(p)return hitPad(p);},\n    stop: ()=>$(\"stop\").click(),\n    sync (enabled) {\n        $(\"stop\").click();\n        seq.external = enabled;\n        lastBeat = pulses = 0;\n    },\n    midi (code, time) {\n        if (!seq.external) return;\n        if (code === 250 || code === 251) {\n            if (code === 250) $(\"stop\").click();\n            lastBeat = pulses = 0;\n            $(\"play\").click();\n        } else if (code === 252) $(\"pause\").click();\n        else if (code === 248) {\n            if (pulses++ % 24 === 0) {\n                const bpm = 60000 / (time - lastBeat);\n                if (lastBeat && bpm >= 30 && bpm <= 300) {\n                    seq.bpm = bpm;\n                    $(\"bpm\").value = bpm.toFixed(1);\n                }\n                lastBeat = time;\n            }\n            seq.clock();\n        }\n    }\n});\ndocument.addEventListener(\"keydown\", (e)=>{\n    if (e.key === \"Escape\" && !document.querySelector(\"dialog[open]\")) window.parent.sfAudio.leaveDrums();\n});\n";