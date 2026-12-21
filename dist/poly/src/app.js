import {
  defaults,
  specs,
  toUnit,
  fromUnit,
  initialMusic,
} from "./parameters.js?v=20261201-final-hold";
import { AudioClient } from "./audio/client.js?v=20261201-final-hold";
import {
  factory,
  factoryGroups,
  patch,
  validatePatch,
  readUsers,
  writeUsers,
} from "./presets.js?v=20261201-final-hold";
import { createAutomationEditor } from "./automation-editor.js?v=20261201-popup-transport";
// The hardware faceplate is not selectable copy text. Preset/editor fields
// remain normal editable inputs and textareas.
const $ = (s) => document.querySelector(s),
  el = (tag, cls, parent) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    parent?.append(n);
    return n;
  };
let current = patch("Initialize"),
  params = { ...defaults },
  music = initialMusic(),
  users = readUsers(),
  octave = 0,
  initialized = false,
  activeInput = null,
  view = "key",
  patchDirty = false,
  activePresetId = "init";
const bindings = new Map(),
  toggles = new Map(),
  keys = new Map(),
  heldPointers = new Map(),
  computerHeld = new Map();
const status = (t) => ($("#status").textContent = t);
const audio = new AudioClient((state) => {
  const show=parent.sfPerformance?.visible('synth')!==false;
  for (const [k, v] of Object.entries(state.params)) {
    params[k] = v;
    if(show)update(k);
  }
  if(!show)return;
  refreshSwitches();
  document.querySelectorAll(".voice-light").forEach((led,i) => {
    const value = state.voiceActivity?.[i] || 0;
    led.style.opacity = String(0.18 + value * 0.82);
    led.classList.toggle("lit",value > 0.03);
  });
  setOn("autoRec", state.autoRecording);
  setOn("autoPlay", state.autoPlaying);
  // The track viewer lives farther down in the module; invoked only
  // after initialization, when its bindings have been created.
  if(typeof updateMiniStatus==="function")updateMiniStatus(state);
  if(typeof updateArpMonitor==="function")updateArpMonitor(state);

});
let readyPromise;
async function ready() {
  if (!readyPromise)
    readyPromise = (async () => {
      try {
        await audio.start();
        if (!initialized) {
          audio.send({
            type: "patch",
            patch: { ...current, params, ...music },
          });
          initialized = true;
        }
        $("#audio").textContent = "AUDIO ON";
        status("Ready · play keys or connect MIDI · Space: panic");
      } catch (e) {
        status("Audio error: " + e.message);
        readyPromise = null;
        throw e;
      }
    })();
  await readyPromise;
  if (audio.context.state !== "running") await audio.context.resume();
}
async function send(e) {
  try {
    await ready();
    audio.send(e);
  } catch {}
}
function bind(k, input, paint) {
  if (!bindings.has(k)) bindings.set(k, []);
  bindings.get(k).push({ input, paint });
  input.addEventListener("pointerdown", () => (activeInput = input));
  input.addEventListener("pointerup", () => (activeInput = null));
  input.addEventListener("pointercancel", () => (activeInput = null));
  input.addEventListener("input", () => {
    const v = fromUnit(k, +input.value);
    setParam(k, v);
  });
  paint(params[k]);
}
function update(k) {
  for (const b of bindings.get(k) || []) {
    if (b.input !== activeInput) b.input.value = toUnit(k, params[k]);
    b.paint(params[k]);
  }
}
function setParam(k, v) {
  params[k] = v;
  update(k);
  send({ type: "param", k, v });
  markPatchDirty();
}
function setOn(id, on) {
  toggles.get(id)?.classList.toggle("on", !!on);
  toggles.get(id)?.setAttribute("aria-pressed", !!on);
}
function button(parent, id, text, x, y, w, h, fn, cls = "") {
  const b = el("button", "hardware " + cls, parent);
  b.type = "button";
  b.id = id;
  b.innerHTML = text;
  b.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
  b.addEventListener("click", fn);
  toggles.set(id, b);
  return b;
}
function range(parent, k, label, x, y, w, h) {
  const box = el("div", "fader", parent);
  box.dataset.param = k;
  box.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
  const lab = el("label", "", box);
  lab.textContent = label;
  const id = "param-" + k + "-" + (bindings.get(k)?.length || 0);
  lab.htmlFor = id;
  el("div", "scale", box);
  el("div", "slot", box);
  const cap = el("span", "cap", box),
    input = el("input", "", box);
  input.type = "range";
  input.min = 0;
  input.max = 1;
  input.step = 0.0001;
  input.id = id;
  input.setAttribute("aria-label", k);
  input.value = toUnit(k, params[k]);
  bind(k, input, (v) => {
    const u = toUnit(k, v);
    cap.style.top = 27 + (1 - u) * (Math.max(52,box.offsetHeight||h) - 43) + "px";
    // Parameter value stays available to assistive technology while dragging.
    // Native browser title tooltips obscure the slot and are intentionally disabled.
    input.removeAttribute("title");
    input.setAttribute("aria-valuetext", v.toFixed(3));
  });
  return box;
}
// Reusable vintage potentiometer. Original parameter binding, wheel,
 // keyboard and audio routing are unchanged. Vertical pointer drag is precise.
function rotary(parent,k,label,x,y,size=53){
 const root=el("div","sf-rotary",parent);
 root.dataset.param=k;
 root.style.cssText="left:"+x+"px;top:"+y+"px;width:"+size+"px;height:95px";
 const caption=el("label","sf-rotary-label",root);
 caption.textContent=label;
 const face=el("div","sf-knob-face",root);
 // Eleven physical graduation marks at positions 0–10 (ten intervals).
 // Angular travel is exactly -135° to +135°: no markings on the dead arc.
 // The SVG sits outside the knob bezel, scales with each knob diameter
 // and has no pointer events, leaving the full knob hit area available.
 const tickSvg=document.createElementNS("http://www.w3.org/2000/svg","svg");
 tickSvg.setAttribute("viewBox","0 0 100 100");
 tickSvg.setAttribute("aria-hidden","true");
 tickSvg.classList.add("sf-knob-ticks");
 for(let i=0;i<=10;i++){
   const radians=(-135+i*27)*Math.PI/180;
   const inner=i%5===0?39:42;
   const outer=48;
   const line=document.createElementNS("http://www.w3.org/2000/svg","line");
   line.setAttribute("x1",(50+inner*Math.sin(radians)).toFixed(3));
   line.setAttribute("y1",(50-inner*Math.cos(radians)).toFixed(3));
   line.setAttribute("x2",(50+outer*Math.sin(radians)).toFixed(3));
   line.setAttribute("y2",(50-outer*Math.cos(radians)).toFixed(3));
   line.classList.add(i%5===0?"sf-knob-major-tick":"sf-knob-minor-tick");
   tickSvg.append(line);
 }
 face.append(tickSvg);
 const marker=el("i","sf-knob-marker",face);
 const input=el("input","sf-knob-input",face);
 input.type="range";input.min=0;input.max=1;input.step=.0001;
 input.setAttribute("aria-label",label+" "+k);
 input.id="knob-"+k+"-"+(bindings.get(k)?.length||0);
 caption.htmlFor=input.id;
 bind(k,input,v=>{
   const unit=toUnit(k,v);
   face.style.setProperty("--angle",(-135+unit*270)+"deg");
   input.setAttribute("aria-valuetext",String(Math.round(unit*100))+" percent");
 });
 let drag=null;
 input.addEventListener("pointerdown",e=>{
  drag={y:e.clientY,value:+input.value};
  input.setPointerCapture?.(e.pointerId);
  e.preventDefault();
 });
 input.addEventListener("pointermove",e=>{
  if(!drag)return;
  const scale=e.shiftKey?420:190;
  const value=Math.max(0,Math.min(1,drag.value+(drag.y-e.clientY)/scale));
  input.value=value;
  input.dispatchEvent(new Event("input",{bubbles:true}));
 });
 for(const event of ["pointerup","pointercancel","lostpointercapture"])
  input.addEventListener(event,()=>drag=null);
 return root;
}
function horizontal(parent, k, x, y, w) {
  const box = el("div", "horizontal", parent);
  box.style.cssText = `left:${x}px;top:${y}px;width:${w}px`;
  const cap = el("span", "cap", box),
    input = el("input", "", box);
  input.type = "range";
  input.min = 0;
  input.max = 1;
  input.step = 0.0001;
  input.setAttribute("aria-label", k);
  input.value = toUnit(k, params[k]);
  bind(k, input, (v) => {
    cap.style.left = toUnit(k, v) * (w - 19) + "px";
    input.title = `${k}: ${v.toFixed(3)}`;
  });
  return input;
}
function section(name, x, y, w, h, color = "blue", upper = false) {
  const s = el(
    "section",
    `section ${color} ${upper ? "upper" : "lower"}`,
    $("#panel"),
  );
  s.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${upper ? h : h + (y === 350 ? 16 : 0)}px`;
  s.dataset.section = name;
  el("h2", "", s).textContent = name;
  return s;
}
// New 1980s panel layout: separate HPF/BOOST, large VCF and stacked DCO waves.
// All original parameter names and patch storage remain compatible.
// Balanced manufacturing grid, 8 mm-style consistent panel gaps.
// Main control-dense sections receive space reclaimed from HPF/FILTER/MASTER.
const upperLayout=[["LFO",52,280],["DCO",340,336],["MIXER",684,203],["HPF",895,82],["FILTER",985,286],["ENV 1 (FILTER)",1279,215],["ENV 2 (AMP)",1502,215]];
const upperSections=new Map();
for(const [name,x,w] of upperLayout)
 upperSections.set(name,section(name,x,96,w,231,"blue",true));
// Display names are decoupled from stable panel IDs used by the hardware skin.
upperSections.get("DCO").querySelector("h2").textContent="OSCILLATORS";
upperSections.get("ENV 1 (FILTER)").querySelector("h2").textContent="ENV 1 - FILTER";
upperSections.get("ENV 2 (AMP)").querySelector("h2").textContent="ENV 2 - AMP";
const lfoSection=upperSections.get("LFO"),
  dcoSection=upperSections.get("DCO"),
  mixerSection=upperSections.get("MIXER"),
  hpfSection=upperSections.get("HPF"),
  vcfSection=upperSections.get("FILTER");

function upperFaders(section,keys,centres,top=46,height=166,width=46){
 keys.forEach(([k,label],i)=>range(section,k,label,centres[i]-width/2,top,width,height));
}
// LFO waveform keys are now in the middle; both faders have full 166px travel.
upperFaders(lfoSection,[["lfoRate","RATE"],["lfoDelay","DELAY"]],[31,212],63,155,38);
upperFaders(mixerSection,[["mix1","OSC 1"],["mix2","OSC 2"],["mixSub","SUB"],["mixNoise","NOISE"]],[33,81,129,177],46,166,40);
upperFaders(hpfSection,[["hpf","HPF"]],[41],45,151,46);
const boostButton=button(hpfSection,"bassBoost","BOOST",23,195,36,26,()=>{
 setParam("bassBoost",params.bassBoost>=.5?0:1);
 refreshSwitches();
});
boostButton.title="100 Hz low-frequency shelving boost";
boostButton.setAttribute("aria-label","Bass boost");
upperFaders(vcfSection,[["resonance","RES"],["cutoff","CUTOFF"],["envAmount","ENV"]],[36,91,146],46,166,44);
for(const [name,base,xs] of [
 ["ENV 1 (FILTER)",[["filterA","A"],["filterD","D"],["filterS","S"],["filterR","R"]],[25,74,123,172]],
 ["ENV 2 (AMP)",[["ampA","A"],["ampD","D"],["ampS","S"],["ampR","R"]],[25,74,123,172]]
])upperFaders(upperSections.get(name),base,[29,81,133,185],46,166,42);
const masterSection=section("MASTER",1596,350,128,231,"white");
masterSection.classList.add("sf-master-lower");
const masterVolume=rotary(masterSection,"volume","VOLUME",12,65,76);
masterVolume.classList.add("master-volume");
const masterTone=rotary(masterSection,"tone","TONE",103,104,56);
masterTone.classList.add("master-tone");
masterTone.title="Tilt tone: left boosts bass and reduces treble; centre is flat; right boosts treble and reduces bass";

// Each oscillator uses a discrete octave display and two hardware arrows
// above a centred ±100-cent TUNE potentiometer. Saved parameter IDs remain
// unchanged, including legacy semitone offset compatibility.
for(const [osc,x] of [[1,11],[2,126]]){
 const heading=el("span","sf-osc-label",dcoSection);
 heading.textContent="OSC "+osc;
 heading.dataset.osc=String(osc);
 heading.style.left=x+"px";
 const key="osc"+osc+"Octave";
 const assembly=el("div","sf-octave-control",dcoSection);
 assembly.style.left=x+"px";
 const caption=el("span","sf-octave-caption",assembly);
 caption.textContent="OCTAVE";
 const display=el("output","sf-octave-display",assembly);
 display.setAttribute("aria-label","Oscillator "+osc+" octave");
 const arrowRow=el("div","sf-octave-arrows",assembly);
 const down=el("button","sf-octave-arrow",arrowRow);
 const up=el("button","sf-octave-arrow",arrowRow);
 for(const [arrow,step,label,glyph] of [
  [down,-1,"Decrease octave","◀"],[up,1,"Increase octave","▶"]
 ]){
  arrow.type="button";
  arrow.textContent=glyph;
  arrow.setAttribute("aria-label","Oscillator "+osc+": "+label);
  arrow.addEventListener("click",()=>{
   const next=Math.max(-2,Math.min(2,Math.round(params[key])+step));
   if(next!==Math.round(params[key]))setParam(key,next);
  });
 }
 // Existing update(k) broadcasts to bindings; the readouts therefore
 // follow preset loading, incoming MIDI automation and arrow clicks.
 const paint=v=>{
  const value=Math.max(-2,Math.min(2,Math.round(v)));
  display.textContent=value>0?"+"+value:String(value);
  down.disabled=value<=-2;
  up.disabled=value>=2;
 };
 if(!bindings.has(key))bindings.set(key,[]);
 bindings.get(key).push({input:{value:0},paint});
 paint(params[key]);
 const tune=rotary(dcoSection,"osc"+osc+"Fine","TUNE",x,143,53);
 tune.classList.add("sf-osc-knob","sf-fine-knob");
}
// SUB OCT and pulse width use the common mechanical travel and scale.
upperFaders(dcoSection,[["subOct","SUB OCT"],["pw","PW"]],[264,311],46,166,30);
// Each oscillator has its own vertical, tactile five-waveform column.
// Shared engraved waveform pictograms, matching the LFO switch artwork.
const waveLabels=["SAW","TRI","PLS","SQR","PWM","SINE"];
// Display from pure to harmonically rich, with the modulation mode last.
// Keep original parameter indices for every factory/user preset.
const waveDisplayOrder=[5,1,0,3,2,4];
const waveformShapes=[
 '<path d="M3 19V3L18 19V3L33 19V3" />',
 '<path d="M3 19L10.5 3L18 19L25.5 3L33 19" />',
 '<path d="M3 19V3H12V19H21V3H33V19" />',
 '<path d="M3 19V3H18V19H33V3" />',
 '<path d="M3 19V3H9V19H16V3H27V19H33V3" /><path d="M3 1H33" stroke-dasharray="3 4" stroke-width="1.2"/>',
 '<path d="M2 11C6 -1 12 -1 17 11S28 23 34 11" />'
];
const waveSvg = i=>'<svg class="sf-wave-icon" viewBox="0 0 36 22" aria-hidden="true" focusable="false">'+waveformShapes[i]+'</svg>';
for(let osc=1;osc<=2;osc++){
 const row=el("div","osc-wave-stack",dcoSection);
 row.style.left=(osc===1?79:191)+"px";
 row.dataset.osc=String(osc);
 row.setAttribute("role","group");
 row.setAttribute("aria-label","Oscillator "+osc+" waveform");
 waveDisplayOrder.forEach(i=>{
  const name=waveLabels[i];
  const b=el("button","osc-wave-button",row);b.id=`wave${osc}-${i}`;
  b.type="button";b.innerHTML=name==="PWM"?'<span class="sf-pwm-label">PWM</span>':waveSvg(i);
  b.title="Oscillator "+osc+": "+(name==="PLS"?"PULSE":name);
  b.setAttribute("aria-label",b.title);
  b.onclick=()=>{setParam("wave"+osc,i);refreshSwitches();};
  toggles.set(b.id,b);
 });
}
// Eight filter models form a compact column at right; no menus.
// Descriptive, original circuit-inspired sounds without borrowed instrument names.
// IDs and indices are unchanged, so existing saved presets select identical DSP.
const filterChoices=["NATIVE","SOFT","WARM","BITE","SCREAM","MORPH","LADDER","COMB"];
const filterBoard=el("div","filter-button-board",vcfSection);
filterChoices.forEach((name,i)=>{
 const b=el("button","filter-choice",filterBoard);
 b.type="button";b.textContent=name;
 b.title="Filter model "+name;b.setAttribute("aria-label",b.title);
 b.onclick=()=>setParam("filterModel",i);
 if(!bindings.has("filterModel"))bindings.set("filterModel",[]);
 bindings.get("filterModel").push({input:{value:0},paint:v=>{
  b.classList.toggle("on",Math.round(v)===i);
  b.setAttribute("aria-pressed",String(Math.round(v)===i));
 }});
 b.classList.toggle("on",Math.round(params.filterModel)===i);
});
// LFO shares the exact DCO waveform shapes, stroke and SVG viewport.
const lfoWaveIcons=[
 waveSvg(5),waveSvg(1),waveSvg(3),
 '<svg class="sf-wave-icon" viewBox="0 0 36 22" aria-hidden="true"><path d="M3 19L32 3V19"/></svg>',
 '<svg class="sf-wave-icon" viewBox="0 0 36 22" aria-hidden="true"><path d="M3 3L32 19V3"/></svg>',
 '<svg class="sf-wave-icon" viewBox="0 0 36 22" aria-hidden="true"><path d="M2 14H9V5H17V18H25V9H34"/></svg>'
];
lfoWaveIcons.forEach((art,i)=>{
 const b=button(lfoSection,"lfo-"+i,art,73+i*36,47,30,26,()=>{
  setParam("lfoWave",i);refreshSwitches();
 },"wave");
 b.title=["Sine","Triangle","Square","Rising ramp","Falling ramp","Sample and hold"][i];
 b.setAttribute("aria-label","LFO "+b.title);
 if(i>=3)b.classList.add("lfo-extra-wave");
});
// Click the recessed LFO display to open the full routing matrix.
// Eight destinations share one waveform and speed, each with depth and polarity.
const lfoRoutes=[
 ["PITCH","lfoPitch","lfoInvertPitch"],
 ["PWM","lfoPWM","lfoInvertPWM"],
 ["FILTER","lfoFilter","lfoInvertFilter"],
 ["AMPLITUDE","lfoAmp","lfoInvertAmp"],
 ["PAN","lfoPan","lfoInvertPan"],
 ["RESONANCE","lfoRes","lfoInvertRes"],
 ["OSC 2 PITCH","lfoOsc2","lfoInvertOsc2"],
 ["PHASE SPEED","lfoPhaseSpeed","lfoInvertPhaseSpeed"]
];
const lfoDisplay=el("button","sf-lfo-display",lfoSection);
lfoDisplay.type="button";lfoDisplay.setAttribute("aria-label","Open LFO destinations");
lfoDisplay.title="LFO destination routing · select amount and invert for each";
const lfoDisplayCaption=el("span","sf-lfo-screen-head",lfoDisplay);
lfoDisplayCaption.textContent="DESTINATIONS";
const lfoWaveReadout=el("span","sf-lfo-wave-readout",lfoDisplay);
lfoWaveReadout.setAttribute("aria-label","LFO waveform");
const lfoDisplayList=el("span","sf-lfo-screen-list",lfoDisplay);
const displayNames={"OSC 2 PITCH":"OSC 2","PHASE SPEED":"PHASE SPD","AMPLITUDE":"AMP","RESONANCE":"RES"};
function paintLfoDisplay(){
 const wave=Math.max(0,Math.min(5,Math.round(params.lfoWave)));
 const waveNames=["SINE","TRI","SQR","RAMP+","RAMP−","S&H"];
 const waveArt=[waveSvg(5),waveSvg(1),waveSvg(3),
  '<svg viewBox="0 0 36 22"><path d="M3 19L32 3V19"/></svg>',
  '<svg viewBox="0 0 36 22"><path d="M3 3L32 19V3"/></svg>',
  '<svg viewBox="0 0 36 22"><path d="M2 14H9V5H17V18H25V9H34"/></svg>'];
 lfoWaveReadout.innerHTML=waveArt[wave]+'<span>'+waveNames[wave]+'</span>';
 lfoDisplayList.replaceChildren();
 // Every destination is visible, including inactive routes, as on hardware.
 for(const [name,key,inv] of lfoRoutes){
  const line=el("span","sf-lfo-screen-line",lfoDisplayList);
  el("span","sf-lfo-screen-name",line).textContent=displayNames[name]||name;
  const level=toUnit(key,params[key]);
  line.classList.toggle("inactive",level<.005);
  el("span","sf-lfo-screen-pct",line).textContent=level<.005?"—":Math.round(level*100)+"%";
  el("span","sf-lfo-screen-inv",line).textContent=params[inv]>=.5?"INV":"";
 }
}
const lfoPopup=el("div","sf-lfo-popup",$("#instrument"));
lfoPopup.hidden=true;
const popupTitle=el("div","sf-lfo-popup-head",lfoPopup);
el("strong","",popupTitle).textContent="LFO DESTINATION ROUTING";
const popupClose=el("button","sf-lfo-popup-close",popupTitle);
popupClose.type="button";popupClose.textContent="×";
popupClose.setAttribute("aria-label","Close LFO destinations");
popupClose.onclick=()=>{lfoPopup.hidden=true;lfoDisplay.focus();};
const popupSub=el("div","sf-lfo-popup-sub",lfoPopup);
popupSub.textContent="ONE LFO · INDEPENDENT DEPTH / INVERT";
for(let routeIndex=0;routeIndex<lfoRoutes.length;routeIndex++){
 const [name,key,inv]=lfoRoutes[routeIndex];
 const row=el("div","sf-lfo-route",lfoPopup);
 const label=el("label","sf-lfo-route-name",row);label.textContent=name;
 const slider=el("input","sf-lfo-route-slider",row);
 slider.type="range";slider.min=0;slider.max=1;slider.step=.001;
 slider.setAttribute("aria-label",name+" amount");
 const amount=el("output","sf-lfo-route-amount",row);
 const invert=el("button","sf-lfo-route-invert",row);
 invert.type="button";invert.textContent="INV";
 invert.title=name+" invert modulation direction";
 invert.onclick=()=>setParam(inv,params[inv]>=.5?0:1);
 bind(key,slider,val=>{amount.textContent=Math.round(toUnit(key,val)*100)+"%";paintLfoDisplay();});
 slider.addEventListener("input",paintLfoDisplay);
 if(!bindings.has(inv))bindings.set(inv,[]);
 const paintInvert=val=>{invert.classList.toggle("on",val>=.5);invert.setAttribute("aria-pressed",String(val>=.5));paintLfoDisplay();};
 bindings.get(inv).push({input:{value:0},paint:paintInvert});
 paintInvert(params[inv]);
}
lfoDisplay.onclick=()=>{lfoPopup.hidden=false;popupClose.focus();};
lfoPopup.addEventListener("keydown",event=>{if(event.key==="Escape"){event.preventDefault();popupClose.click();}});
// A click on the rest of the instrument dismisses routing, but never changes
// the modulation state. Capturing pointerdown also works on touch devices.
document.addEventListener("pointerdown",event=>{
 if(!lfoPopup.hidden&&!lfoPopup.contains(event.target)&&!lfoDisplay.contains(event.target)){
  lfoPopup.hidden=true;
 }
},true);
paintLfoDisplay();
const arp = section("ARPEGGIATOR", 52, 350, 397, 231, "white");
arp.classList.add("arp-vintage","arp-redesign","arp-monitor-revision");
function setArp(value){
 // The keyboard HOLD/ADD/REPLACE system is the single source of latched notes.
 Object.assign(music.arp,{...value,hold:false});
 send({type:"arp",value});
 refreshSwitches();
 markPatchDirty();
}
const arpText=(text,x,y,w)=>{
 const e=el("span","arp-panel-label",arp);
 e.textContent=text;
 e.classList.add("arp-label-"+text.toLowerCase());
 e.style.cssText=`left:${x}px;top:${y}px;width:${w}px`;
 return e;
};
// Preserve prominent power buttons at upper left.
button(arp,"arpOn","ON",10,43,44,27,()=>setArp({on:!music.arp.on}),"arp-on");
// Historical layout slot is retained to preserve the user-approved 118
// control IDs. It is not interactive or visible: keyboard HOLD is global.
const legacyArpHold=button(arp,"arpHold","HOLD",10,75,44,27,()=>{},"arp-hold");
legacyArpHold.hidden=true;legacyArpHold.disabled=true;
legacyArpHold.setAttribute("aria-hidden","true");
button(arp,"arpSync","SYNC",59,43,46,27,()=>setArp({clock:music.arp.clock==="midi"?"internal":"midi"}),"arp-clock");
// Single CRT-style status monitor: real BPM + actual sync state + voice movement.
const monitor=el("div","arp-monitor",arp);
monitor.setAttribute("role","img");
monitor.setAttribute("aria-label","Arpeggiator tempo, clock and animated note direction");
const monitorTop=el("div","arp-monitor-top",monitor);
const monitorBpm=el("strong","arp-monitor-bpm",monitorTop);
const monitorClock=el("span","arp-monitor-clock",monitorTop);
const monitorMode=el("span","arp-monitor-mode",monitor);
// Twelve segmented note-height steps, styled after the vintage LED strip.
// The lit step advances only when the audio worklet actually sounds a note.
const stepStrip=el("div","arp-step-strip",monitor);
stepStrip.setAttribute("aria-hidden","true");
const steps=Array.from({length:16},(_,i)=>{
 const slot=el("div","arp-step-slot",stepStrip);
 const bar=el("span","arp-step-bar",slot);
 bar.style.bottom="2px";
 return {slot,bar};
});
let lastVisualTick=-1,lastVisualMode="",lastArpPlaying=false,monitorSyncReady=false,midiClockStopped=false;
let stepCursor=-1;
const stepLevels=Array(16).fill(null);
const modeNames={up:"UP",down:"DOWN",pendulum:"UP/DN",random:"RND",played:"PLAY",walk:"WALK"};
const previewHeights={
 up:[0,.12,.25,.38,.50,.63,.75,.88,1,.75,.50,.25],
 down:[1,.88,.75,.63,.50,.38,.25,.12,0,.25,.50,.75],
 pendulum:[0,.2,.4,.6,.8,1,.8,.6,.4,.2,0,.2],
 random:[.25,.8,.1,.6,.35,.9,.45,.15,.7,.4,.95,.25],
 played:[.2,.65,.4,.85,.1,.55,.3,.75,.15,.6,.4,.9],
 walk:[.35,.45,.55,.45,.35,.25,.35,.45,.6,.55,.45,.35]
};
function updateArpMonitor(state){
 const syncing=music.arp.clock==="midi";
 if(state)monitorSyncReady=!!state.arpSyncReady;
 monitorBpm.textContent=String(Math.round(music.arp.rate*15)).padStart(3,"0")+" BPM";
 monitorClock.textContent=syncing?(midiClockStopped?"STOP":monitorSyncReady?"SYNC":"WAIT"):"INT";
 monitorClock.classList.toggle("waiting",syncing&&!monitorSyncReady);
 const mode=music.arp.mode;
 monitorMode.textContent=modeNames[mode]||"UP";
 const playing=state ? (!!music.arp.on && !!state.arpPlaying) : lastArpPlaying;
 if(mode!==lastVisualMode){
  lastVisualMode=mode;stepLevels.fill(null);stepCursor=-1;
  lastVisualTick=-1;
 }
 if(state && playing && state.arpVisualTick!==lastVisualTick){
  // One audio event == one displayed step. No invented playback animation.
  stepCursor=(stepCursor+1)%steps.length;
  stepLevels[stepCursor]=Math.max(0,Math.min(1,Number(state.arpVisualPosition)||0));
  lastVisualTick=state.arpVisualTick;
 }
 if(!playing&&lastArpPlaying){
  stepLevels.fill(null);stepCursor=-1;
 }
 lastArpPlaying=playing;
 const preview=previewHeights[mode]||previewHeights.up;
 for(let i=0;i<steps.length;i++){
  // Preview cycles instead of inventing extra ARP audio ticks.
  const level=stepLevels[i]===null?preview[i%preview.length]:stepLevels[i];
  steps[i].bar.style.bottom=(2+Math.round(level*14))+"px";
  steps[i].slot.classList.toggle("arp-step-played",stepLevels[i]!==null);
  steps[i].slot.classList.toggle("arp-step-current",playing&&i===stepCursor);
 }
 monitor.classList.toggle("running",playing);
}
// Tidy lower hardware switch banks: note order, octave and rhythmic divisions.
arpText("ORDER",9,109,145);
for(const [id,mode,label,x,y] of [
 ["arpUp","up","UP",10,123],["arpDown","down","DN",61,123],
 ["arpPendulum","pendulum","UP/DN",112,123],
 ["arpRandom","random","RND",10,148],["arpPlayed","played","PLAY",61,148],
 ["arpWalk","walk","WALK",112,148]
])button(arp,id,label,x,y,46,22,()=>setArp({mode}),"arp-mode");
// Clear separation: ORDER | OCT | DIV | DOT/TRI.
arpText("OCT",176,109,62);
for(let n=1;n<=4;n++)
 button(arp,"range"+n,String(n),177+((n-1)%2)*31,123+Math.floor((n-1)/2)*25,27,22,()=>setArp({range:n}),"arp-range");
arpText("DIV",254,109,62);
for(const [div,label,x,y] of [[4,"1/4",255,123],[8,"1/8",286,123],[16,"1/16",255,148],[32,"1/32",286,148]])
 button(arp,"arpDiv"+div,label,x,y,27,22,()=>setArp({division:div}),"arp-division");
arpText("TIME",327,109,60);
for(const [mode,label,y] of [["dotted","DOT",123],["triplet","TRI",148]]){
 const id=mode==="dotted"?"arpDot":"arpTrip";
 button(arp,id,label,333,y,45,22,
   ()=>setArp({timing:music.arp.timing===mode?"straight":mode}),"arp-timing");
}
for(const [key,label,x] of [
 ["arpRate","SPEED",11],["arpGate","GATE",72],["arpSwing","SWING",133],
 ["arpChance","CHANCE",194],["arpEvolve","EVOLVE",255]
]){
 const knob=rotary(arp,key,label,x,171,48);
 knob.classList.add("arp-pot","arp-pot-"+key);
}
let midiClockBpm=0,midiClockTicks=0,midiClockTime=0,midiClockLast=0;
function paintArp(v=music.arp.rate){
 music.arp.rate=v;
 const syncing=music.arp.clock==="midi";
 const speed=arp.querySelector(".arp-pot-arpRate input");
 if(speed)speed.disabled=syncing;
 updateArpMonitor();
}
function receiveArpMidiClock(event){
 const code=event.data?.[0];
 if(Number.isFinite(event.studioBpm) && (code===0xFA||code===0xFB||code===0xF8)){
  const now=performance.now(), bpm=event.studioBpm;
  if(code!==0xF8||bpm!==midiClockBpm||now-midiClockLast>500){
   midiClockBpm=bpm;midiClockLast=now;midiClockStopped=false;
   if(music.arp.clock==="midi"){
    const hz=bpm/15;music.arp.rate=hz;params.arpRate=hz;update("arpRate");
    send({type:"syncPulse",bpm,reset:code!==0xF8,delay:Math.max(0,(event.timeStamp-parent.performance.now())/1000)});paintArp(hz);
   }
  }
  return true;
 }
 if(code===0xFA||code===0xFB){midiClockTicks=0;midiClockTime=0;midiClockLast=0;midiClockStopped=false;return true;}
 if(code===0xFC){midiClockTicks=0;midiClockTime=0;midiClockBpm=0;midiClockStopped=true;
  if(music.arp.clock==="midi"){send({type:"syncStop"});updateArpMonitor();}
  return true;
 }
 if(code!==0xF8)return false;
 midiClockStopped=false;
 const now=event.timeStamp||performance.now();
 if(midiClockLast&&now-midiClockLast>500){midiClockTicks=0;midiClockTime=0;midiClockBpm=0;}
 midiClockLast=now;
 if(!midiClockTime){midiClockTime=now;midiClockTicks=0;return true;}
 if(++midiClockTicks>=24){
  const elapsed=now-midiClockTime;
  midiClockTime=now;midiClockTicks=0;
  if(elapsed>80&&elapsed<6000){
   const measured=Math.max(15,Math.min(300,60000/elapsed));
   midiClockBpm=midiClockBpm?midiClockBpm*.7+measured*.3:measured;
   if(music.arp.clock==="midi"){
    const hz=Math.max(1,Math.min(20,midiClockBpm/15));
    music.arp.rate=hz;params.arpRate=hz;
    update("arpRate");
    send({type:"syncPulse",bpm:midiClockBpm});
    paintArp(hz);
   }
  }
 }
 return true;
}
bindings.get("arpRate").push({input:{value:0},paint:paintArp});
paintArp();
const au = section("AUTOMATION", 457, 350, 253, 231, "white");
function updateMiniStatus(state){
 const wasRecording=miniRecording;
 miniRecording=!!state.autoRecording;
 miniPlaying=!!state.autoPlaying;
 paintMiniStatus();
 automationEditor?.refreshTransport?.();
 if(wasRecording&&!miniRecording&&audio.node){
  audio.snapshot().then(snap=>{music.automation=snap.automation;renderAutomationMini(snap.automation,snap.autoPosition||0);}).catch(()=>{});
 }
}
// Compact eight-lane overview; visual trial only — it does not edit or cap
// recorded automation. Reflect the existing engine's recorded event tracks.
const mini=el("div","sf-auto-mini",au);
mini.setAttribute("role","img");
mini.setAttribute("aria-label","Automation track timeline overview");
const miniHead=el("div","sf-mini-head",mini);
const miniTitle=el("span","",miniHead); miniTitle.textContent="TRACKS";
const miniCount=el("span","",miniHead); miniCount.textContent="0 / 8";
const miniTime=el("span","",miniHead); miniTime.textContent="0:00";
let miniRecording=false,miniPlaying=false;
const miniRows=[];
for(let i=0;i<8;i++){
 const row=el("div","sf-mini-row",mini);
 const label=el("span","sf-mini-name",row);
 const track=el("div","sf-mini-track",row);
 const line=el("div","sf-mini-line",track);
 const playhead=el("div","sf-mini-playhead",track);
 miniRows.push({label,track,line,playhead});
}
const miniStatus=el("div","sf-mini-status",mini);
miniStatus.textContent="STOP";
function paintMiniStatus(){
 const status=miniRecording?"REC":miniPlaying?"PLAY":"STOP";
 // LOOP and recording mode remain visible even when the transport is stopped.
 const mode=music.automation.overdub?"OVERDUB":"OVERWRITE";
 const loop=music.automation.loop?"LOOP ON":"LOOP OFF";
 miniStatus.textContent=status+" · "+loop+" · "+mode;
 miniStatus.dataset.state=status;
}
function renderAutomationMini(auData=music.automation,position=0){
 const events=Array.isArray(auData?.events)?auData.events:[];
 const clips=Array.isArray(auData?.clips)?auData.clips:[];
 const duration=Math.max(.02,Number(auData?.duration)||0,...events.map(e=>Number(e.t)||0),...clips.map(c=>c.start+c.duration));
 const lanes=new Map();
 if(clips.length){
  for(const clip of clips){
   if(typeof clip.k!=="string")continue;
   if(!lanes.has(clip.k))lanes.set(clip.k,[]);
   lanes.get(clip.k).push(clip.start,clip.start+clip.duration);
  }
 }else for(const ev of events){
  if(typeof ev.k!=="string"||!Number.isFinite(ev.t))continue;
  if(!lanes.has(ev.k))lanes.set(ev.k,[]);
  lanes.get(ev.k).push(ev.t);
 }
 miniCount.textContent=lanes.size+" / 8";
 miniTime.textContent=Math.floor(duration/60)+":"+String(Math.floor(duration%60)).padStart(2,"0");
 const positionPercent=Math.max(0,Math.min(100,position/duration*100));
 let index=0;
 for(const [key,times] of lanes){
  if(index===8)break;
  const lane=miniRows[index++];
  const a=Math.max(0,Math.min(...times))/duration*100;
  const b=Math.min(duration,Math.max(...times))/duration*100;
  lane.label.textContent=key.replace(/([a-z])([A-Z])/g,"$1 $2").replace(/([a-z])([0-9])/g,"$1 $2").toUpperCase();
  lane.label.title=key;
  lane.track.classList.add("filled");
  lane.line.style.left=a+"%";lane.line.style.width=Math.max(2,b-a)+"%";
  lane.playhead.style.left=positionPercent+"%";
 }
 for(;index<8;index++){
  const lane=miniRows[index];
  lane.label.textContent="—";lane.label.removeAttribute("title");
  lane.track.classList.remove("filled");
  lane.line.style.width="0";
  lane.playhead.style.left=positionPercent+"%";
 }
 mini.setAttribute("aria-label",lanes.size+" recorded automation parameters; length "+miniTime.textContent);
}
renderAutomationMini();
paintMiniStatus();

// Uniform screen-printed transport icons; colour belongs to the glyph, not the switch.
const ico = (paths,viewBox="0 0 24 24") =>
  '<span class="transport-icon"><svg viewBox="'+viewBox+'" aria-hidden="true">'+paths+'</svg></span>';
const autoActions = [
 ["autoRec",ico('<circle cx="12" cy="12" r="7" fill="currentColor"/>'),"REC","autoRec"],
 ["autoPlay",ico('<path d="M7 4L20 12 7 20Z" fill="currentColor"/>'),"PLAY","autoPlay"],
 ["autoStop",ico('<rect x="5" y="5" width="14" height="14" rx="1" fill="currentColor"/>'),"STOP","autoStop"],
 ["autoLoop",ico('<path d="M5 10a8 8 0 0 1 14-3l2 3M21 5v5h-5M19 14a8 8 0 0 1-14 3l-2-3M3 19v-5h5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'),"LOOP",null],
 ["autoOverdub",ico('<rect x="4" y="4" width="11" height="11" rx="1" fill="none" stroke="currentColor" stroke-width="2.3"/><path d="M15 12v9M10.5 16.5h9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>'),"OVR",null],
 ["autoClear",ico('<path d="M6 7h12M9 7V4h6v3M8 9l1 11h6l1-11M11 11v6M13 11v6" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>'),"CLR","autoClear"]
];
autoActions.forEach(([id, icon, label, type], i) =>
  button(
    au,
    id,
    icon + "<span>" + label + "</span>",
    8 + i*39,
    197,
    37,
    28,
    () => {
      if (id === "autoLoop" || id === "autoOverdub") {
        const k = id === "autoLoop" ? "loop" : "overdub";
        music.automation[k] = !music.automation[k];
        send({ type: "autoOptions", value: { [k]: music.automation[k] } });
        refreshSwitches();
        paintMiniStatus();
        markPatchDirty();
      } else if (
        id !== "autoClear" ||
        confirm("Clear all recorded parameter automation?")
      ){
        send({ type });
        if(id==="autoClear"){
          music.automation.events=[];
          music.automation.clips=[];
          music.automation.duration=0;
          renderAutomationMini();
        }
      }
    },
    "transport",
  ),
);
// SPEED keeps its existing audio-engine parameter; the pot is only a
// visual/control replacement for the vertical speed slider.
const autoSpeedPot=rotary(au,"autoSpeed","SPEED",184,76,46);
autoSpeedPot.classList.add("sf-auto-speed-pot");
// MORPH is intentionally a *visual-only* proposed control in this trial.
// No value is sent to the DSP until the algorithm has been specified.
const morphPot=rotary(au,"autoMorph","MORPH",184,145,44);
morphPot.classList.add("sf-auto-morph-pot");
morphPot.title="Independent gentle tempo drift on each recorded automation parameter: zero to plus/minus 45%";
const automationEditor=createAutomationEditor({
 getTransportState:()=>({
  playing:miniPlaying,recording:miniRecording,
  loop:!!music.automation.loop,overdub:!!music.automation.overdub
 }),
 onTransport:action=>{
  const button=document.getElementById("auto"+action);
  if(button)button.click();
 },
 getAutomation:()=>music.automation,
 getSnapshot:()=>initialized?audio.snapshot():Promise.resolve(null),
 applyAutomation:data=>{
  music.automation={...music.automation,...data};
  renderAutomationMini(music.automation);
  send({type:"autoEdit",value:data});
  markPatchDirty();
 }
});
mini.style.cursor="pointer";
mini.tabIndex=0;
mini.setAttribute("role","button");
mini.setAttribute("aria-label","Open automation timeline editor");
mini.title="Open automation timeline editor";
mini.onclick=()=>automationEditor.open();
mini.onkeydown=e=>{
 if(e.key==="Enter"||e.key===" "){e.preventDefault();automationEditor.open();}
};
// Keep the miniature display up to date at the audio snapshot boundary, but
// never poll if the audio engine isn't running.
let miniBusy=false;
setInterval(async()=>{
 if(!initialized||!audio.node||miniBusy||!miniRecording&&!miniPlaying)return;
 miniBusy=true;
 try{
  const snapshot=await audio.snapshot();
  renderAutomationMini(snapshot.automation,snapshot.autoPosition||0);
 }catch(e){}finally{miniBusy=false;}
},650);
// Combined VOICES / CIRCUIT section: existing parameters, circuits and modes retained.
const analogPanel=section("VOICES / CIRCUIT",718,350,326,231,"white");
analogPanel.classList.add("track6-analog","sf-combined-voices");
const ledRow=el("div","voice-leds",analogPanel);
ledRow.innerHTML=Array.from({length:12},(_,i)=>'<span class="voice-cell"><i class="voice-light"></i><small>'+(i+1)+'</small></span>').join("");
const voiceBox=el("div","sf-combined-voice-box",analogPanel);
const controls=el("div","track6-controls",voiceBox);
for(const [label,k] of [["ANALOG","analog"],["AGE DRIFT","analogDetune"],["GRIT","grit"]]){
 const wrap=el("label","track6-knob",controls);
 const caption=el("span","analog-caption",wrap);caption.textContent=label;
 const rail=el("div","analog-rail",wrap);
 el("div","analog-scale",rail);el("div","analog-slot",rail);
 const cap=el("span","analog-cap",rail);
 const input=el("input","analog-input",rail);
 input.type="range";input.min=0;input.max=1;input.step=.001;input.setAttribute("aria-label",label);
 bind(k,input,v=>{const u=toUnit(k,v);cap.style.left=`calc(${(u*100).toFixed(3)}% - ${(u*19).toFixed(2)}px)`;input.setAttribute("aria-valuetext",Math.round(v*100)+"%");});
}
const modes=el("div","track6-modes",voiceBox);
for(const [label,value] of [["MONO",0],["UNISON",1],["POLY",2]]){
 const btn=el("button",null,modes);btn.type="button";btn.textContent=label;
 btn.onclick=()=>setParam("voiceMode",value);
 const paint=()=>btn.classList.toggle("selected",Math.round(params.voiceMode)===value);
 if(!bindings.has("voiceMode"))bindings.set("voiceMode",[]);
 bindings.get("voiceMode").push({input:{value:0},paint});paint();
}
const circuitBox=el("div","sf-combined-circuit-box",analogPanel);
const characters=[["DIGITAL","levelJuno","enableJuno"],["VINTAGE","levelP6","enableP6"],["CLASSIC","levelP5","enableP5"]];
const characterIds=characters.map(c=>c[2]);
for(const [label,level,enabled] of characters){
 const lane=el("div","sf-circuit-lane",circuitBox);
 const name=el("label","sf-circuit-name",lane);name.textContent=label;
 // Shared physical fader construction: black cap with engraved white index,
 // exactly matching ANALOG and VOICE AGE DRIFT.
 const sliderWrap=el("div","sf-circuit-slide-wrap",lane);
 const rail=el("div","analog-rail",sliderWrap);
 el("div","analog-scale",rail);
 el("div","analog-slot",rail);
 const cap=el("span","analog-cap",rail);
 const slide=el("input","analog-input sf-circuit-slider",rail);
 slide.type="range";slide.min=0;slide.max=1;slide.step=.001;
 slide.setAttribute("aria-label",label+" circuit level");
 bind(level,slide,v=>{
  const u=toUnit(level,v);
  cap.style.left=`calc(${(u*100).toFixed(3)}% - ${(u*19).toFixed(2)}px)`;
  slide.setAttribute("aria-valuetext",Math.round(v*100)+"%");
 });
 const sw=button(lane,"engine-"+enabled,"ON",0,0,30,19,()=>{
  const next=params[enabled]>=.5?0:1;
  if(next&&params.characterToggle>=.5)
   for(const other of characterIds)if(other!==enabled&&params[other]!==0)setParam(other,0);
  setParam(enabled,next);refreshSwitches();
 },"engine-toggle");
 sw.setAttribute("aria-label",label+" circuit enable");
}
const characterToggle=button(circuitBox,"characterToggle","TOGGLE",0,0,58,23,()=>{
 const enabled=params.characterToggle<.5;
 setParam("characterToggle",enabled?1:0);
 if(enabled){
  const selected=characterIds.find(id=>params[id]>=.5)||characterIds[0];
  for(const id of characterIds)if(params[id]!==+(id===selected))setParam(id,+(id===selected));
 }
 refreshSwitches();
},"character-toggle");
characterToggle.title="ON = exclusive circuit, OFF = layered circuits";
// Physical two-tier FX strips: two compact controls above one large
// MIX potentiometer, followed by a dedicated effect ON/OFF rocker.
for(const [name,x,w,top] of [
 ["DELAY",1052,128,[["delayTime","TIME"],["delayFeedback","FB"]]],
 ["REVERB",1188,128,[["reverbSize","SIZE"],["reverbDamp","DAMP"]]]
]){
 const sec=section(name,x,350,w,231);
 sec.classList.add('sf-fx-unified');
 const inset=12;
 const right=w-12-54;
 top.forEach(([k,label],i)=>{
   const knob=rotary(sec,k,label,i?right:inset,130,54);
   knob.classList.add("sf-fx-top-knob");
 });
 const mix=rotary(sec,name==="DELAY"?"delayMix":"reverbMix","MIX",(w-54)/2,42,54);
 mix.classList.add("sf-fx-mix-knob");
 const key=name==="DELAY"?"delayOn":"reverbOn";
 const onOff=button(sec,"fx-"+key,"ON",(w-49)/2,199,49,24,()=>{
  setParam(key,params[key]>=.5?0:1);
  refreshSwitches();
 },"sf-fx-on");
 onOff.setAttribute("aria-label",name+" effect on/off");
}
const chorus = section("CHORUS",1324,350,128,231);
chorus.classList.add("sf-fx-unified");
// Shared big MIX pot at the same top-row position and diameter as FX strips.
const chorusMix=rotary(chorus,"chorusMix","MIX",(128-54)/2,42,54);
chorusMix.classList.add("sf-fx-mix-knob");
// I and II retain their independent bitmask switches, so both may be on.
for(const [i,x] of [[1,14],[2,80]]){
 const sw=button(chorus,"chorus"+i,i===1?"I":"II",x,158,49,24,()=>{
   const next=Math.round(params.chorusMode)^i;
   setParam("chorusMode",next);
   setParam("chorusOn",next?1:0);
   refreshSwitches();
 },"sf-chorus-mode");
 sw.setAttribute("aria-label","Chorus "+i);
 const lamp=el("span","sf-chorus-lamp",chorus);
 lamp.style.left=(x+19.5)+"px";
 lamp.dataset.chorus=i;
}
const chorusOnSwitch=button(chorus,"chorus0","ON",(128-49)/2,199,49,24,()=>{
 const enabled=params.chorusOn<.5;
 if(enabled && Math.round(params.chorusMode)===0)setParam("chorusMode",1);
 setParam("chorusOn",enabled?1:0);
 refreshSwitches();
},"sf-chorus-off");
chorusOnSwitch.setAttribute("aria-label","Chorus effect on/off");
const phase=section("PHASE",1460,350,128,231);
phase.classList.add("sf-phase-panel","sf-fx-unified");
for(const [key,label,x,y] of [["phaseMix","MIX",37,42],["phaseSpeed","SPEED",5,126],["phaseDepth","DEPTH",66,126]]){
 const pot=rotary(phase,key,label,x,y,54);pot.classList.add("sf-phase-pot",key==="phaseMix"?"sf-fx-mix-knob":"sf-fx-top-knob");
}
button(phase,"fx-phaseOn","ON",39.5,199,49,24,()=>{setParam("phaseOn",params.phaseOn>=.5?0:1);refreshSwitches();},"sf-phase-on");
const perf = $("#performance"),
  wheel = el("div", "wheel-panel", perf);
let t = el("span", "wheel-title", wheel);
t.textContent = "OCTAVE";
t.style.cssText = "left:40px;top:3px;width:90px";
// SF-POLY remains keyboard and arpeggiator only.
const oct = el("output", "octave-value", wheel);
oct.textContent = "0";
function changeOct(n) {
  octave = Math.max(-3, Math.min(3, octave + n));
  oct.textContent = octave;
}
button(
  wheel,
  "octDown",
  '<svg viewBox="0 0 24 24"><path d="M19 2L3 12 19 22Z"/></svg>',
  18,
  29,
  36,
  31,
  () => changeOct(-1),
);
button(
  wheel,
  "octUp",
  '<svg viewBox="0 0 24 24"><path d="M5 2L21 12 5 22Z"/></svg>',
  117,
  29,
  36,
  31,
  () => changeOct(1),
);
for (const [k, label, x] of [
  ["bend", "PITCH", 36],
  ["mod", "MOD", 109],
]) {
  t = el("span", "wheel-title", wheel);
  t.textContent = label;
  t.style.cssText = `left:${x - 8}px;top:65px;width:54px`;
  const w = el("div", "wheel", wheel);
  w.style.left = x + "px";
  const i = el("input", "", w);
  i.type = "range";
  i.min = 0;
  i.max = 1;
  i.step = 0.001;
  i.value = toUnit(k, params[k]);
  i.setAttribute("aria-label", label + " wheel");
  bind(k, i, (v) => {
    i.title = v.toFixed(2);
    w.style.setProperty("--wheel-px",Math.round((1-toUnit(k,v))*80+3)+"px");
    w.style.filter = `brightness(${1 + Math.abs(v) * 0.12})`;
  });
  if (k === "bend") {
    const centre = () => setParam(k,0);
    i.addEventListener("pointerup",centre);
    i.addEventListener("pointercancel",centre);
    i.addEventListener("change",centre);
  }
}
// Physical-style keyboard latching. HOLD is independent of exclusive ADD/REPLACE.
// These controls affect manual computer/on-screen notes; MIDI note velocity is also
// handled by VELOCITY. Latches use stable IDs and are explicitly released on panic.
let keyHold=false,keyHoldMode="add",velocitySensitive=false;
const latchedKeys=new Map();
const keyControlPanel=el("div","key-control-panel",wheel);
const holdButton=el("button","key-option",keyControlPanel);
holdButton.type="button";holdButton.textContent="HOLD";
const addButton=el("button","key-option",keyControlPanel);
addButton.type="button";addButton.textContent="ADD";
const replaceButton=el("button","key-option",keyControlPanel);
replaceButton.type="button";replaceButton.textContent="REPLACE";
const velocityButton=el("button","key-option key-velocity",keyControlPanel);
velocityButton.type="button";velocityButton.textContent="VELOCITY SENS";
velocityButton.title="Enable note velocity sensitivity (off by default)";
function releaseLatchedKeys(){
 for(const [note,id] of latchedKeys){send({type:"off",id});visualNote(note-octave*12,false);visualNote(note,false);}
 latchedKeys.clear();
}
let latchSerial=0;
function latchNote(note, velocity, visual=note){
 // With HOLD enabled, a second press of the same pitch switches it OFF.
 // Check before REPLACE clears the group so both modes toggle correctly.
 if(latchedKeys.has(note)){
   send({type:"off",id:latchedKeys.get(note)});
   latchedKeys.delete(note);
   visualNote(visual,false);
   return;
 }
 if(keyHoldMode==="replace") releaseLatchedKeys();
 const id="latch:"+note+":"+(++latchSerial);
 latchedKeys.set(note,id);
 visualNote(visual,true);
 send({type:"on",id,note,velocity:velocitySensitive?velocity:1});
}
function updateKeyOptions(){
 for(const [b,on] of [[holdButton,keyHold],[addButton,keyHoldMode==="add"],[replaceButton,keyHoldMode==="replace"],[velocityButton,velocitySensitive]]){
  b.classList.toggle("selected",on);b.setAttribute("aria-pressed",String(on));
 }
 velocityButton.textContent="VELOCITY SENS";
}
holdButton.onclick=()=>{
 const enabling=!keyHold;
 if(enabling){
   // Release any notes already down before changing to latch mode.
   // In particular, do not strand outstanding normal MIDI note IDs.
   releaseInputs();
   for(const ids of midiQueues.values())for(const id of ids)send({type:"off",id});
   midiQueues.clear();
   document.querySelectorAll(".key.pressed").forEach(k=>k.classList.remove("pressed"));
 }
 keyHold=enabling;
 if(!keyHold)releaseLatchedKeys();
 updateKeyOptions();
};
addButton.onclick=()=>{keyHoldMode="add";updateKeyOptions();};
replaceButton.onclick=()=>{keyHoldMode="replace";updateKeyOptions();};
velocityButton.onclick=()=>{velocitySensitive=!velocitySensitive;updateKeyOptions();};
updateKeyOptions();
const keyboard = el("div", "keyboard", perf);
keyboard.id = "keyboard-view";
const whites = [];
for (let n = 48; n <= 96; n++)
  if (![1, 3, 6, 8, 10].includes(n % 12)) whites.push(n);
for (const n of whites) {
  const b = el("button", "key white", keyboard);
  b.setAttribute("aria-label", "Note " + n);
  b.dataset.note = n;
  keys.set(n, b);
}
for (let n = 48; n <= 96; n++)
  if (!whites.includes(n)) {
    const b = el("button", "key black", keyboard),
      before = whites.filter((x) => x < n).length;
    b.style.left = (before / whites.length) * 1482 - 16 + "px";
    b.setAttribute("aria-label", "Note " + n);
    b.dataset.note = n;
    keys.set(n, b);
  }
function visualNote(n, on) {
  keys.get(n)?.classList.toggle("pressed", on);
}
function noteOn(id,n,velocity=.8){
 if(keyHold){latchNote(n+octave*12,velocity,n);return;}
 visualNote(n,true);
 send({type:"on",id,note:n+octave*12,velocity:velocitySensitive?velocity:1});
}
function noteOff(id,n){
 if(keyHold) return;
 visualNote(n,false);
 send({type:"off",id});
}
keyboard.addEventListener("pointerdown", (e) => {
  const n = +e.target.dataset.note;
  if (!Number.isFinite(n)) return;
  e.preventDefault();
  keyboard.setPointerCapture(e.pointerId);
  heldPointers.set(e.pointerId, n);
  noteOn("pointer" + e.pointerId, n);
});
keyboard.addEventListener("pointermove", (e) => {
  if (!heldPointers.has(e.pointerId)) return;
  const hit = document.elementFromPoint(e.clientX, e.clientY),
    n = +hit?.dataset.note;
  if (Number.isFinite(n) && n !== heldPointers.get(e.pointerId)) {
    noteOff("pointer" + e.pointerId, heldPointers.get(e.pointerId));
    heldPointers.set(e.pointerId, n);
    noteOn("pointer" + e.pointerId, n);
  }
});
function releasePointer(e) {
  if (heldPointers.has(e.pointerId)) {
    noteOff("pointer" + e.pointerId, heldPointers.get(e.pointerId));
    heldPointers.delete(e.pointerId);
  }
}
keyboard.addEventListener("pointerup", releasePointer);
keyboard.addEventListener("pointercancel", releasePointer);
keyboard.addEventListener("lostpointercapture", releasePointer);
function setView(){view="key";keyboard.style.display="flex";}
function refreshSwitches() {
  for (let i = 0; i < 6; i++)
    setOn("lfo-" + i, Math.round(params.lfoWave) === i);
  paintLfoDisplay();
  for (let i = 0; i < 3; i++)
    for (let osc = 1; osc <= 2; osc++)
      setOn(`wave${osc}-${i}`, Math.round(params["wave" + osc]) === i);
  for(let osc=1;osc<=2;osc++) for(let i=3;i<6;i++) setOn(`wave${osc}-${i}`,Math.round(params["wave"+osc])===i);
  setOn("bassBoost",params.bassBoost>=.5);
  setOn("characterToggle",params.characterToggle>=.5);
  setOn("fx-delayOn",params.delayOn>=.5);
  setOn("fx-reverbOn",params.reverbOn>=.5);
  setOn("fx-phaseOn",params.phaseOn>=.5);
  // Faceplate legends are permanently engraved, regardless of switch state.
  // Active state is indicated only by the blue switch illumination.
  setOn("arpOn",music.arp.on);
  // Keyboard HOLD alone controls retained notes for normal and ARP modes.
  setOn("arpSync",music.arp.clock==="midi");
  for(const [id,mode] of [["arpUp","up"],["arpPendulum","pendulum"],["arpDown","down"],["arpRandom","random"],["arpPlayed","played"],["arpWalk","walk"]])
   setOn(id,music.arp.mode===mode);
  if(typeof paintArp==="function")paintArp(music.arp.rate);
  if(typeof paintMiniStatus==="function")paintMiniStatus();
  for (let i = 1; i <= 4; i++) setOn("range" + i, music.arp.range === i);
  for(const n of [4,8,16,32])setOn("arpDiv"+n,(music.arp.division||16)===n);
  setOn("arpDot",music.arp.timing==="dotted");
  setOn("arpTrip",music.arp.timing==="triplet");
  setOn("autoLoop", music.automation.loop);
  setOn("autoOverdub", music.automation.overdub);
  setOn("chorus0",params.chorusOn>=.5);
  for(const i of [1,2])
    setOn("chorus"+i,params.chorusOn>=.5 && !!(Math.round(params.chorusMode)&i));
  for(const lamp of document.querySelectorAll(".sf-chorus-lamp")){
    const on=params.chorusOn>=.5 && !!(Math.round(params.chorusMode)&Number(lamp.dataset.chorus));
    lamp.classList.toggle("lit",on);
  }
  for (const [, , enabled] of characters) {
    const sw = $("#engine-"+enabled);
    if(sw){sw.textContent="ON";setOn(sw.id,params[enabled]>=.5);}
  }
}
const computerCodes = [
  "KeyA",
  "KeyW",
  "KeyS",
  "KeyE",
  "KeyD",
  "KeyF",
  "KeyT",
  "KeyG",
  "KeyY",
  "KeyH",
  "KeyU",
  "KeyJ",
  "KeyK",
  "KeyO",
  "KeyL",
  "KeyP",
  "Semicolon",
];
window.addEventListener("keydown", (e) => {
  if (e.target.matches("input,select,textarea") || $("#patch-dialog").open)
    return;
  if (e.code === "Space") {
    e.preventDefault();
    panic();
    return;
  }
  const i = computerCodes.indexOf(e.code);
  if (i < 0 || e.repeat) return;
  e.preventDefault();
  computerHeld.set(e.code, 60 + i);
  noteOn("computer" + e.code, 60 + i);
});
window.addEventListener("keyup", (e) => {
  if (computerHeld.has(e.code)) {
    noteOff("computer" + e.code, computerHeld.get(e.code));
    computerHeld.delete(e.code);
  }
});
function releaseInputs() {
  for (const [id, n] of heldPointers) noteOff("pointer" + id, n);
  heldPointers.clear();
  for (const [id, n] of computerHeld) noteOff("computer" + id, n);
  computerHeld.clear();
}
window.addEventListener("blur", releaseInputs);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) releaseInputs();
});
function panic() {
  latchedKeys.clear();
  midiQueues.clear();
  audio.send({ type: "panic" });
  heldPointers.clear();
  computerHeld.clear();
  document
    .querySelectorAll(".pressed")
    .forEach((k) => k.classList.remove("pressed"));
  status("Panic · notes and transports stopped");
}
$("#audio").onclick = () => ready().catch(() => {});
$("#panic").onclick = panic;
let midiAccess;
const midiQueues = new Map();
// MIDI selection is local to this synth, independent of stored sound presets.
const midiSettingsKey="sf-poly-12-midi-input-settings";
let midiControllerId="all", midiChannel=0; // 0 = OMNI, 1..16 = selected channel
try{
 const saved=JSON.parse(localStorage.getItem(midiSettingsKey)||"{}");
 if(typeof saved.controller==="string")midiControllerId=saved.controller;
 if(Number.isInteger(saved.channel)&&saved.channel>=0&&saved.channel<=16)midiChannel=saved.channel;
}catch{}
const midiControllerLabel=document.getElementById("midi-controller-label");
const midiChannelLabel=document.getElementById("midi-channel-label");
const midiSettingsPopup=document.getElementById("midi-settings-popup");
const midiDeviceSelect=document.getElementById("midi-device-select");
const midiChannelSelect=document.getElementById("midi-channel-select");
const midiSettingsButton=document.getElementById("midi-settings-open");
const midiSettingsClose=document.getElementById("midi-settings-close");
for(let ch=0;ch<=16;ch++){
 const opt=document.createElement("option");
 opt.value=String(ch);opt.textContent=ch===0?"OMNI · All channels":"Channel "+ch;
 midiChannelSelect.append(opt);
}
function availableMidiInputs(){
 return midiAccess?[...midiAccess.inputs.values()].filter(port=>port.state!=="disconnected"):[];
}
function updateMidiSettingsDisplay(){
 parent.sfAudio.midiChanged?.();
 const inputs=availableMidiInputs();
 const selected=inputs.find(port=>port.id===midiControllerId);
 midiControllerLabel.textContent=selected?selected.name||"MIDI Controller":midiControllerId==="all"?(inputs.length===1?(inputs[0].name||"MIDI Controller"):inputs.length?inputs.length+" MIDI INPUTS":"NOT CONNECTED"):"DISCONNECTED";
 midiControllerLabel.title=selected?.name||midiControllerLabel.textContent;
 midiChannelLabel.textContent=midiChannel===0?"OMNI":String(midiChannel).padStart(2,"0");
 const previous=midiDeviceSelect.value;
 midiDeviceSelect.replaceChildren();
 const allOpt=document.createElement("option");
 allOpt.value="all";allOpt.textContent="All connected MIDI inputs";midiDeviceSelect.append(allOpt);
 for(const port of inputs){
  const option=document.createElement("option");option.value=port.id;
  option.textContent=port.name||"Unnamed MIDI input";
  midiDeviceSelect.append(option);
 }
 if(midiControllerId!=="all"&&!selected){
  const missing=document.createElement("option");
  missing.value=midiControllerId;missing.textContent="Selected controller · disconnected";
  midiDeviceSelect.append(missing);
 }
 midiDeviceSelect.value=midiControllerId;
 midiChannelSelect.value=String(midiChannel);
 document.getElementById("midi-settings-hint").textContent=inputs.length
  ?inputs.length+" MIDI input"+(inputs.length===1?"":"s")+" available"
  :"No MIDI inputs detected. Connect a controller, then select CONNECT MIDI.";
}
function saveMidiSettings(){
 try{localStorage.setItem(midiSettingsKey,JSON.stringify({controller:midiControllerId,channel:midiChannel}));}catch{}
 updateMidiSettingsDisplay();
}
midiDeviceSelect.addEventListener("change",()=>{
 if(midiControllerId!==midiDeviceSelect.value)panic();
 midiControllerId=midiDeviceSelect.value;saveMidiSettings();
});
midiChannelSelect.addEventListener("change",()=>{
 const value=Number(midiChannelSelect.value);
 if(value!==midiChannel)panic();
 midiChannel=value;saveMidiSettings();
});
function closeMidiSettings(){midiSettingsPopup.hidden=true;}
midiSettingsButton.addEventListener("click",()=>{
 updateMidiSettingsDisplay();
 midiSettingsPopup.hidden=false;
 midiDeviceSelect.focus();
});
midiSettingsClose.addEventListener("click",closeMidiSettings);
midiSettingsPopup.addEventListener("pointerdown",event=>{
 if(event.target===midiSettingsPopup)closeMidiSettings();
});
document.addEventListener("keydown",event=>{
 if(event.key==="Escape"&&!midiSettingsPopup.hidden){closeMidiSettings();event.stopPropagation();}
});
updateMidiSettingsDisplay();
let midiSerial = 0;
function midiMessage(port, event) {
  if(midiControllerId!=="all"&&port.id!==midiControllerId)return;
  // System real-time clock is channel-less: filter it by device, not channel.
  if(parent.sfAudio.mcPoly?.()&&[248,250,251,252].includes(event.data?.[0]))return;if(receiveArpMidiClock(event)){parent.sfAudio.drumClock?.(event.data[0],event.timeStamp+performance.timeOrigin-parent.performance.timeOrigin);return;}
  if(!event.data?.length)return;
  if(event.data[0]<0xF0&&midiChannel!==0&&((event.data[0]&15)+1)!==midiChannel)return;
  parent.sfAudio.received(event.data);
  if(parent.midiFocus?.route(event.data,port.id,event.timeStamp))return;
  const [code, n, v = 0] = event.data,
    ch = code & 15,
    type = code & 240,
    key = port.id + ":" + ch + ":" + n;
  if (type === 144 && v > 0) {
    if(keyHold){
      // Repeated MIDI note-on toggles latched pitch; note-off is ignored.
      latchNote(n,v/127,n);
    }else{
      const id = "midi:" + key + ":" + midiSerial++;
      if (!midiQueues.has(key)) midiQueues.set(key, []);
      midiQueues.get(key).push(id);
      send({type:"on",id,note:n,velocity:velocitySensitive?v/127:1});
      visualNote(n,true);
    }
  } else if (type === 128 || (type === 144 && v === 0)) {
    const id = midiQueues.get(key)?.shift();
    if (id && !keyHold) send({ type: "off", id });
    if (!keyHold) visualNote(n, false);
  } else if (type === 176) {
    if (n === 64) send({ type: "sustain", on: v >= 64 });
    else if (n === 1) setParam("mod", v / 127);
    else if (n === 120 || n === 123) {
      midiQueues.clear();
      panic();
    }
  } else if (type === 224) setParam("bend", ((n + v * 128 - 8192) / 8192) * 2);
}
// Attempt to reconnect MIDI automatically after first browser permission grant.
// Web MIDI is independent of audio activation. Audio remains subject to a user
// gesture and is never started implicitly.
let midiConnecting=false,inputError="";
async function connectMIDI(automatic=false){
  if(midiConnecting)return;inputError="";
  if(midiAccess){
    for(const port of midiAccess.inputs.values())
      port.onmidimessage=(event)=>midiMessage(port,event);
    status("MIDI connected · "+midiAccess.inputs.size+" input(s)");
    updateMidiSettingsDisplay();
    return;
  }
  if(!parent.navigator.requestMIDIAccess){
    if(!automatic)status("MIDI: Web MIDI is unavailable in this browser");
    updateMidiSettingsDisplay();
    return;
  }
  midiConnecting=true;
  try{
    midiAccess=await parent.navigator.requestMIDIAccess({sysex:false});
    const bindPorts=()=>{
      for(const port of midiAccess.inputs.values())
        port.onmidimessage=(event)=>midiMessage(port,event);
      const n=midiAccess.inputs.size;
      $("#midi").textContent=n?"MIDI CONNECTED":"CONNECT MIDI";
      $("#midi").title=n?"MIDI connected · "+n+" input(s)":"No MIDI input detected; reconnect devices";
      status("MIDI connected · "+n+" input(s)");
      updateMidiSettingsDisplay();
    };
    midiAccess.onstatechange=(event)=>{
      if(event.port.state==="disconnected"){
        midiQueues.clear();
        panic();
      }
      bindPorts();
    };
    bindPorts();
  }catch(error){
    // Permission may require an explicit gesture. Retain the manual button.
    inputError="MIDI access failed. Open the studio directly and allow MIDI in site settings. "+error.message;if(!automatic)status(inputError);
  }finally{midiConnecting=false;}
}
$("#midi").onclick=()=>connectMIDI(false);
// Permission-aware automatic reconnection when the browser restores the page.
// Some browsers block Web MIDI without a gesture; the manual fallback remains.
window.addEventListener("load",async()=>{
 try{if((await parent.navigator.permissions.query({name:"midi",sysex:false})).state==="granted")connectMIDI(true)}catch{}
},{once:true});
const presetButton = el("button","preset-launch",$("#brand"));
presetButton.type="button";
presetButton.textContent="Silken Strings";
presetButton.setAttribute("aria-label","Open full preset browser");
presetButton.title="Current preset · click to browse";
const prevPresetButton=el("button","preset-header-nav preset-previous",$("#brand"));
prevPresetButton.type="button";
prevPresetButton.innerHTML='<svg class="sf-preset-triangle" viewBox="0 0 24 24" aria-hidden="true"><path d="M17.5 3.8 Q19 2.8 19 5 V19 Q19 21.2 17.5 20.2 L5 13.7 Q2.5 12 5 10.3 Z" fill="currentColor"/></svg>';
prevPresetButton.title="Previous preset";
prevPresetButton.setAttribute("aria-label","Previous preset");
const nextPresetButton=el("button","preset-header-nav preset-next",$("#brand"));
nextPresetButton.type="button";
nextPresetButton.innerHTML='<svg class="sf-preset-triangle" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 3.8 Q5 2.8 5 5 V19 Q5 21.2 6.5 20.2 L19 13.7 Q21.5 12 19 10.3 Z" fill="currentColor"/></svg>';
nextPresetButton.title="Next preset";
nextPresetButton.setAttribute("aria-label","Next preset");
const headerSaveButton=el("button","preset-header-save",$("#brand"));
headerSaveButton.type="button";headerSaveButton.textContent="SAVE PRESET";
headerSaveButton.title="Save current sound as a user preset";
function updatePresetHeader(){
 presetButton.textContent=current.name+(patchDirty?" *":"");
 presetButton.title=(patchDirty?"Modified · ":"")+"Open preset browser";
}
function markPatchDirty(){
 if(!patchDirty){patchDirty=true;updatePresetHeader();}
}
function presetEntry(id){
 if(id==="init") return patch("Initialize");
 return id?.startsWith("u")?users[Number(id.slice(1))]:factory[Number(id.slice(1))];
}
function navigatePresets(direction){
 const ids=[...factory.map((_,i)=>"f"+i),...users.map((_,i)=>"u"+i)];
 if(!ids.length)return;
 const ix=ids.indexOf(activePresetId);
 const next=ix<0?(direction>0?0:ids.length-1):(ix+direction+ids.length)%ids.length;
 const id=ids[next];
 loadPatch(presetEntry(id),id);
}
prevPresetButton.onclick=()=>navigatePresets(-1);
nextPresetButton.onclick=()=>navigatePresets(1);
headerSaveButton.onclick=()=>$("#save").click();

const dialog = $("#patch-dialog"),
  select = $("#preset");
const browser=el("div","preset-browser",dialog);
browser.innerHTML=`
 <div class="preset-browser-head">
   <div><span class="preset-eyebrow">SOUND LIBRARY</span><h3>Factory &amp; User Presets</h3></div>
   <div class="preset-browser-tools">
     <button type="button" class="preset-browser-initialize" id="preset-browser-initialize" title="Reset all sound controls to initial defaults">INITIALIZE</button>
     <span class="preset-sound-count">9 SOUND GROUPS · 163 PATCHES</span>
     <input id="preset-search" type="search" placeholder="Find a sound…" aria-label="Search presets">
   </div>
 </div>
 <div class="preset-browser-list" id="preset-browser-list" role="region" aria-label="All factory and user presets"></div>
`;
// Put the library above the advanced controls, not below them.
dialog.insertBefore(browser,dialog.querySelector(".actions"));
// Keep patch editing and modulation tools accessible, but collapsed to
// preserve the full sound library on one screen. Original DOM IDs survive.
const advanced=el("details","preset-advanced",dialog);
const summary=el("summary","",advanced);
summary.textContent="PATCH TOOLS & ADVANCED SYNTH CONTROLS";
for(const child of [...dialog.children]){
 if(child===advanced||child===browser||child.tagName==="FORM"||
    (child.tagName==="H2"&&child.textContent.includes("GRIMISS")))continue;
 advanced.append(child);
}

const presetResults=browser.querySelector("#preset-browser-list");
const presetSearch=browser.querySelector("#preset-search");
browser.querySelector("#preset-browser-initialize").onclick=()=>{
 initializeSynth();
 dialog.close();
};
// Factory library is organised exclusively by sound category.
presetSearch.addEventListener("input",renderPresetBrowser);
const presetNumber=(bank,index)=>bank+String(index+1).padStart(3,"0");
function renderPresetBrowser(){
 const filter=presetSearch.value.trim().toLowerCase();
 presetResults.replaceChildren();
 const allFactory=el("div","preset-sound-columns",presetResults);
 for(const [bankIndex,group] of factoryGroups.entries()){
  const bank=String.fromCharCode(65+bankIndex);
  const entries=group.indices
   .map((idx,number)=>({id:"f"+idx,label:factory[idx].name,code:presetNumber(bank,number)}))
   .filter(item=>(item.label+" "+item.code+" "+group.category).toLowerCase().includes(filter));
  if(!entries.length)continue;
  const col=el("section","preset-sound-column",allFactory);
  const title=el("h4","",col);
  title.textContent=bank+" · "+group.category.toUpperCase()+" · "+entries.length;
  for(const entry of entries){
   const b=el("button","preset-sound-item",col);
   b.type="button";b.textContent=entry.code+"  "+entry.label;b.title=entry.code+" · "+entry.label;
   b.classList.toggle("selected",activePresetId===entry.id);
   b.setAttribute("aria-pressed",String(activePresetId===entry.id));
   b.onclick=()=>{loadPatch(presetEntry(entry.id),entry.id);select.value=entry.id;dialog.close();};
  }
 }
 if(!allFactory.children.length)el("p","preset-empty",allFactory).textContent="No matching factory presets.";
 const userBank=String.fromCharCode(65+factoryGroups.length);
 const userMatches=users.map((p,i)=>({id:"u"+i,label:p.name,code:presetNumber(userBank,i)}))
  .filter(entry=>(entry.label+" "+entry.code+" user").toLowerCase().includes(filter));
 const user=el("section","preset-user-section",presetResults);
 const title=el("h4","",user);title.textContent=userBank+" · USER PRESETS · "+userMatches.length;
 const grid=el("div","preset-user-grid",user);
 if(!userMatches.length)el("span","preset-no-users",grid).textContent=users.length?"No matching user presets":"Saved sounds appear here";
 for(const entry of userMatches){
  const b=el("button","preset-sound-item",grid);
  b.type="button";b.textContent=entry.code+"  "+entry.label;
  b.title=entry.code+" · "+entry.label;
  b.classList.toggle("selected",activePresetId===entry.id);
  b.onclick=()=>{loadPatch(presetEntry(entry.id),entry.id);select.value=entry.id;dialog.close();};
 }
}

function fillPresets(selected = "init") {
  select.replaceChildren();
  const initOption = el("option", "", select);
  initOption.value = "init";
  initOption.textContent = "Initialize";
  // HTML selection is grouped by sound only; no engine-level duplication.
  for (const group of factoryGroups) {
    const g = el("optgroup", "", select);
    g.label = group.category;
    for (const i of group.indices) {
      const o = el("option", "", g);
      o.value = "f" + i;
      o.textContent = factory[i].name;
    }
  }
  const userGroup = el("optgroup", "", select);
  userGroup.label = "User / Saved patches";
  users.forEach((p, i) => {
    const o = el("option", "", userGroup);
    o.value = "u" + i;
    o.textContent = p.name;
  });
  select.value = selected;
}
function loadPatch(p,sourceId) {
  releaseLatchedKeys();
  activePresetId=sourceId??activePresetId;
  patchDirty=false;
  if(select)select.value=activePresetId;
  current = validatePatch(p);
  // Historic preset ARP-HOLD flags must not override the unified keyboard
  // HOLD / ADD / REPLACE behaviour.
  current.arp.hold=false;
  params = { ...current.params };
  music = {
    arp: structuredClone(current.arp),
    seq: structuredClone(current.seq),
    automation: structuredClone(current.automation),
  };
  renderAutomationMini(music.automation);
  if (initialized) audio.send({ type: "patch", patch: current });
  for (const k of Object.keys(params)) update(k);
  refreshSwitches();
  paintArp();
  document
    .querySelectorAll(".pressed")
    .forEach((k) => k.classList.remove("pressed"));
  setOn("autoRec", false);
  setOn("autoPlay", false);
  $("#patch-status").textContent = "Loaded " + current.name;
  updatePresetHeader();
  renderPresetBrowser();
}
// Explicit full initialisation resets sound, sequence, automation and
// the independent keyboard performance controls. User presets are untouched.
function initializeSynth(){
 loadPatch(patch("Initialize"),"init");
 keyHold=false;keyHoldMode="add";velocitySensitive=false;
 updateKeyOptions();
 octave=0;oct.textContent="0";
 setView("key");
 heldPointers.clear();
 computerHeld.clear();
 midiQueues.clear();
 document.querySelectorAll(".key.pressed").forEach(k=>k.classList.remove("pressed"));
}
async function capture(name = current.name) {
  let state = { params, ...music };
  if (initialized) {
    await ready();
    state = await audio.snapshot();
  }
  return validatePatch({
    ...patch(name),
    params: state.params,
    arp: state.arp,
    seq: state.seq,
    automation: state.automation,
  });
}
function patchError(e) {
  $("#patch-status").textContent = e.message;
}
const openPresets=()=>{
 releaseInputs();renderPresetBrowser();
 if(!dialog.open)dialog.show();
 presetSearch.focus();
};
// Non-modal, so the instrument and keyboard remain visible without dimming.
// An outside click dismisses the library, rather than blocking performance.
document.addEventListener("pointerdown",event=>{
 if(dialog.open&&!dialog.contains(event.target)&&event.target!==presetButton&&event.target!==$("#patches")){
  dialog.close();
 }
},true);
$("#patches").onclick=openPresets;
presetButton.onclick=openPresets;
select.onchange = () => loadPatch(presetEntry(select.value),select.value);
$("#save").onclick = async () => {
  const name = prompt("Name this patch", current.name);
  if (!name) return;
  try {
    const p = await capture(name);
    users.push(p);
    writeUsers(users);
    fillPresets("u" + (users.length - 1));
    current = p;
    activePresetId="u"+(users.length-1);
    patchDirty=false;
    updatePresetHeader();renderPresetBrowser();
    $("#patch-status").textContent = "Saved " + name;
  } catch (e) {
    patchError(e);
  }
};
$("#rename").onclick = () => {
  if (select.value[0] !== "u") {
    patchError(Error("Save a user copy before renaming."));
    return;
  }
  const i = +select.value.slice(1),
    name = prompt("New patch name", users[i].name);
  if (name) {
    users[i].name = name.slice(0, 100);
    current.name = users[i].name;
    try {
      writeUsers(users);
      fillPresets("u" + i);
      updatePresetHeader();renderPresetBrowser();
    } catch (e) {
      patchError(e);
    }
  }
};
$("#delete").onclick = () => {
  if (select.value[0] !== "u") return;
  if (confirm("Delete this user patch?")) {
    users.splice(+select.value.slice(1), 1);
    try {
      writeUsers(users);
      fillPresets();
      loadPatch(factory[0],"f0");
    } catch (e) {
      patchError(e);
    }
  }
};
$("#init").onclick = initializeSynth;
$("#export").onclick = async () => {
  try {
    const p = await capture(),
      url = URL.createObjectURL(
        new Blob([JSON.stringify(p, null, 2)], { type: "application/json" }),
      ),
      a = el("a", "", document.body);
    a.href = url;
    a.download = p.name.replace(/[^a-z0-9]/gi, "_") + ".json";
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) {
    patchError(e);
  }
};
$("#import").onchange = async (e) => {
  try {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 10e6) throw Error("Patch file exceeds 10 MB.");
    const p = validatePatch(JSON.parse(await file.text()));
    loadPatch(p,"init");
    $("#patch-status").textContent =
      "Imported " + p.name + " · Save as to keep in browser";
  } catch (e) {
    patchError(e);
  }
  e.target.value = "";
};
for (const [k, label] of [
  ["sync", "Hard sync"],
  ["polyMod", "Poly-Mod / cross modulation"],
  ["delayDotted", "Dotted delay (×1.5 time)"],
  ["width", "Stereo width"],
]) {
  const l = el("label", "", $("#context-controls"));
  l.append(document.createTextNode(label));
  const i = el("input", "", l);
  i.type = "range";
  i.min = 0;
  i.max = 1;
  i.step = k === "sync" || k === "delayDotted" ? 1 : 0.001;
  i.value = toUnit(k, params[k]);
  i.setAttribute("aria-label", label);
  bind(k, i, (v) => {
    i.title = v.toFixed(3);
  });
}
// Responsive hardware layout: when height limits scale, use otherwise-wasted
// horizontal room as *real panel width*, never as a stretched image.
const upperWeights={LFO:.41,DCO:.13,MIXER:.06,HPF:.03,FILTER:.20,"ENV 1 (FILTER)":.09,"ENV 2 (AMP)":.08};
const lowerWeights={"ARPEGGIATOR":.43,"AUTOMATION":.08,"VOICES / CIRCUIT":.14,"DELAY":.07,"REVERB":.07,"CHORUS":.07,"PHASE":.07,"MASTER":.07};
const sectionBase=[...document.querySelectorAll("#panel .section")].map(node=>({
 node,upper:node.classList.contains("upper"),name:node.dataset.section,
 left:Number.parseFloat(node.style.left),width:Number.parseFloat(node.style.width)
}));
const whiteCount=whites.length;
function scale(){
 const footer=document.querySelector("footer");
 const footerHeight=footer?footer.getBoundingClientRect().height:48;
 const availW=Math.max(1,window.innerWidth-8);
 const availH=Math.max(1,window.innerHeight-footerHeight-8);
 const heightScale=availH/887;
 // Up to 300 genuine logical pixels may be added when landscape ratio permits.
 const extra=Math.max(0,Math.min(300,Math.floor(availW/heightScale)-1774));
 const logicalW=1774+extra;
 const s=Math.min(availW/logicalW,heightScale);
 const instrument=$("#instrument");
 instrument.style.width=logicalW+"px";
 instrument.style.zoom=s;
 instrument.style.transform="none";
 instrument.style.marginLeft=Math.max(0,(availW-logicalW*s)/2)+"px";
 instrument.style.marginBottom="0px";
 $("#viewport").style.height=Math.floor(887*s)+"px";
 $("#brand").style.width=(1689+extra)+"px";
 document.querySelectorAll("#instrument>.rail").forEach(rail=>rail.style.width=(1690+extra)+"px");
 for(const upper of [true,false]){
  const list=sectionBase.filter(sec=>sec.upper===upper).sort((a,b)=>a.left-b.left);
  const weights=upper?upperWeights:lowerWeights;
  let leftGrow=0;
  for(const section of list){
   const gain=extra*(weights[section.name]||0);
   section.node.style.left=(section.left+leftGrow)+"px";
   section.node.style.width=(section.width+gain)+"px";
   section.node.style.setProperty("--sf-grow",gain+"px");
   section.node.style.setProperty("--sf-grow-half",(gain/2)+"px");
   section.node.style.setProperty("--sf-grow-quarter",(gain/4)+"px");
   section.node.style.setProperty("--sf-grow-threequarter",(gain*3/4)+"px");
   leftGrow+=gain;
  }
 }
 keyboard.style.width=(1482+extra)+"px";
 for(const [note,key] of keys){
  if(whites.includes(note))continue;
  const before=whites.filter(n=>n<note).length;
  key.style.left=(before/whiteCount*(1482+extra)-16)+"px";
 }
}
window.addEventListener("resize", scale);
scale();
// The first STRINGS sound is the startup preset. Initialize stays in the browser.
fillPresets("f0");
loadPatch(factory[0],"f0");
document.addEventListener("wheel",e=>{
 const input=e.target.closest?.('input[type="range"]');
 if(!input || input.disabled) return;
 e.preventDefault();
 const min=Number(input.min||0),max=Number(input.max||1),configured=Number(input.step);
 const step=Number.isFinite(configured)&&configured>=.1?configured:(max-min)/(e.shiftKey?100:50);
 input.value=Math.max(min,Math.min(max,Number(input.value)+(e.deltaY<0?step:-step)));
 input.dispatchEvent(new Event("input",{bubbles:true}));
},{passive:false});
refreshSwitches();
setView(view);
paintArp();
// Explicit test surface, also useful for offline render diagnostics in development.
window.sfpoly = {
  audio,
  setParam,
  send,
  loadPatch,
  capture,
  setView,
  get params() {
    return params;
  },
  get music() {
    return music;
  },
};


parent.sfAudio.loaded({studioPulse:receiveArpMidiClock,studioClock:on=>{if(on){window.oldClock=music.arp.clock;setArp({clock:'midi'})}else setArp({clock:window.oldClock||'internal'})},connectMIDI,inputs:()=>({ports:availableMidiInputs(),id:midiControllerId,ch:midiChannel,allowed:!!midiAccess,error:inputError}),
selectInput(id,ch){panic();midiControllerId=id;midiChannel=ch;saveMidiSettings()},ready,noteOn,noteOff,panic,releaseInputs,get:k=>toUnit(k,params[k]),set:(k,u)=>setParam(k,fromUnit(k,u))});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]'))parent.sfAudio.back()});
