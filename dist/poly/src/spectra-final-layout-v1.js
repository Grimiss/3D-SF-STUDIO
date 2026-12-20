/* SPECTRA-12 visual layout signed-off reference · 1 Dec 2026.
   Generated from user's latest 118-element Development v8 JSON.
   Do not load development editor alongside this script. */
window.addEventListener("load",()=>{
"use strict";
const instrument=document.getElementById("instrument");
if(!instrument)return;
const coordinates=[["e014",7,63,38,155],["e019",55,80,235,145],["e015",302,63,38,155],["e056",18,44,46,135.8439115806334],["e057",15,194,52,26],["e060",72.49974064193766,46,44,166],["e061",13,46,44,166],["e070",74,138,45,26],["e068",74,92,45,26],["e069",16,138,45,26],["e067",15,92,45,26],["e066",72,46,45,26],["e065",15,46,45,26],["e064",69,0,45,26],["e063",15,0,45,26],["e062",132,46,44,166],["e000",43,10,1853,61],["e002",324,3,355,53],["e124",279,48,46,60],["e076",173,46,42,166],["e074",63.005172737977816,46,42,166],["e075",117.99835056048552,46,42,166],["e082",173,46,42,166],["e079",8,45.76320561065914,42,166],["e080",63.005056282487814,46,42,166],["e081",117.99835056048552,46,42,166],["e125",279,122,44,60],["e123",222.56341222743785,207,47,27],["e119",52.70672361313944,207,37,27],["e120",95.02868756424013,206,37,27],["e121",137.13758523260094,207,37,27],["e122",179.85307426471385,207,37,27],["e126",802,349.2370023338845,349,247],["e139",38,0,44,13],["e140",-4,14,128,24],["e143",38,0,45,13],["e144",-4,14,128,24],["e147",36,0,47,12],["e148",-4,14,128,24],["e010",41,332,1854,11],["e011",41,602,1854,11],["e001",142,-1,163,59],["e004",1031,18.35767326732673,289,23],["e003",732,18.511188086886644,276,22],["e181",4,16.98211490445064,92,25],["e153",10,134,48,73],["e154",81,134,48,73],["e159",10,134,48,73],["e160",81,134,48,73],["e166",14,167,45,24],["e167",80,166,45,24],["e172",10,123,48,73],["e117",10,51,262,143],["e137",169,72,163,155],["e129",11,72,141,155],["e033",310,46,30,166],["e032",263,46,30,166],["e042",3,5,34,22],["e043",3,32,34,22],["e044",3,59,34,22],["e045",3,86,34,22],["e046",3,113,34,22],["e047",3,140,34,22],["e035",-6,5,34,22],["e036",-6,32,34,22],["e037",-6,59,34,22],["e038",-6,86,34,22],["e039",-6,113,34,22],["e040",-6,140,34,22],["e016",64,47,30,26],["e017",101,47,30,26],["e018",214,47,30,26],["e150",47,135.9919109954788,68,24],["e134",-6,10,42,24],["e156",44,207,49,24],["e135",43,10,40,24],["e136",89,10,44,24],["e132",0,84,127,34],["e131",0,43,127,34],["e130",0,2,127,34],["e178",223,623,1646,244],["e175",46,617,171,254],["e128",9,44,329,23],["e110",11,182.23700233388453,48,64],["e111",91.25335380674187,183,48,64],["e112",171.4932911736965,183,48,64],["e113",251.74663042660103,183,48,64],["e114",332,183,48,64],["e092",112,40,275,73],["e096",112,129,46,22],["e107",350,129,29,22],["e094",10,130,46,22],["e097",10,155,46,22],["e098",61,155,46,22],["e095",61,130,46,22],["e099",112,155,46,22],["e101",218,130,29,22],["e102",251,130,29,22],["e104",251,155,29,22],["e103",218,155,29,22],["e106",317,130,29,22],["e109",350,155,29,22],["e108",317,155,29,22],["e093",9,115,145,14],["e100",218,115,66,14],["e105",315,115,68,14],["e090",60,75,44,27],["e087",52,350,397.8031377770528,245.47400466776907],["e115",459,350,335.4338936633269,247],["e118",9.993543216497468,207,37,27],["e008",1728,12,108,36],["e005",1353,12,275,36],["e006",1639,12,36,36],["e007",1682,12,36,36],["e173",80,123,48,73],["e182",139,47,30,26],["e183",176,47,30,26],["e184",251,47,30,26]];
const selector="#instrument > .rail,#instrument .sf-wood-cheek,#instrument #brand,#instrument #brand .grimiss-brand-art,#instrument #brand strong,#instrument #brand .subtitle,#instrument #brand .stripes,#instrument #brand .preset-launch,#instrument #brand .preset-header-nav,#instrument #brand .preset-header-save,#instrument #panel > .section,#instrument .section .fader,#instrument .section .sf-rotary,#instrument .section button,#instrument .section .track6-knob,#instrument .section .hardware,#instrument .section .filter-choice,#instrument .section .osc-wave-stack,#instrument .section .sf-octave-control,#instrument .section .sf-lfo-display,#instrument .section .sf-auto-mini,#instrument .section .arp-monitor,#instrument .section .voice-leds,#instrument .section .sf-combined-voice-box,#instrument .section .sf-combined-circuit-box,#instrument .section .sf-circuit-lane,#instrument .section .sf-circuit-slide-wrap,#instrument .section .sf-circuit-name,#instrument .section .sf-osc-label,#instrument .section .track6-modes,#instrument .section .arp-panel-label,#instrument .section h2,#instrument .wheel-panel,#instrument .wheel,#instrument .octave-panel,#instrument .keyboard";
// Preserve precisely the Development Edition's original element numbering,
// including appended logo mark and the three appended LFO waveform keys.
const extra=[...document.querySelectorAll(".lfo-extra-wave")];
// New TIME heading and DOT/TRI switches were added after the 118-element
// locked JSON was captured. Exclude ALL three from the old numbering.
const newArp=[...document.querySelectorAll("#arpDot,#arpTrip,.arp-label-time")];
// Newly added buttons must not change any approved v8 JSON index.
// Brand mark remains e181; LFO new keys remain e182–e184.
const elements=[...document.querySelectorAll(selector)]
 .filter(el=>!extra.includes(el)&&!newArp.includes(el));
for(const el of document.querySelectorAll("#instrument #brand .brand-mark"))elements.push(el);
elements.push(...extra,...newArp);
// Abort visibly instead of moving unrelated controls if a future change
// silently alters legacy DOM enumeration.
const layoutAnchor=elements[87]?.dataset.section==="ARPEGGIATOR" &&
 elements[115]?.dataset.section==="AUTOMATION";
if(!layoutAnchor){
 console.error("SPECTRA layout mapping changed; keeping safe original CSS positions");
 return;
}
const positions=coordinates.map(([id,x,y,w,h])=>({el:elements[Number(id.slice(1))],x,y,w,h,id}))
  // Filter models belong to a real CSS grid. The historical JSON includes
  // individual absolute positions, which were silently overriding that grid.
  // Leave their IDs in enumeration, but never apply those eight old edits.
  .filter(p=>p.el && !p.el.matches("#brand .grimiss-brand-art,#brand strong,#brand .subtitle,#brand .stripes,#brand .preset-header-nav,#brand .preset-header-save") && !p.el.classList.contains("filter-choice") &&
    [p.x,p.y,p.w,p.h].every(Number.isFinite));
function apply(){
 for(const p of positions){
  const el=p.el;
  // Do not stretch text; screen text is laid out at its actual font sizes.
  el.style.setProperty("position","absolute","important");
  const width=p.id==="e000"?Math.min(p.w,Math.max(300,instrument.offsetWidth-p.x-40)):p.w;
  for(const [name,value] of [["left",p.x],["top",p.y],["width",width],["height",p.h]])
   el.style.setProperty(name,value+"px","important");
  if(el.classList.contains("fader")){
   const input=el.querySelector('input[type="range"]');
   const cap=el.querySelector(".cap");
   if(input && cap){
    const u=Math.max(0,Math.min(1,Number(input.value)||0));
    cap.style.top=(27+(1-u)*(Math.max(52,p.h)-43))+"px";
   }
  }
 }
}
apply();
window.addEventListener("resize",()=>requestAnimationFrame(()=>requestAnimationFrame(apply)));
// Ranged fader caps follow actual slider travel after patch changes or dragging.
for(const p of positions){
 if(!p.el.classList.contains("fader"))continue;
 const input=p.el.querySelector('input[type="range"]'),cap=p.el.querySelector(".cap");
 if(!input||!cap)continue;
 const update=()=>{
  const u=Math.max(0,Math.min(1,Number(input.value)||0));
  cap.style.top=(27+(1-u)*(Math.max(52,p.h)-43))+"px";
 };
 input.addEventListener("input",update);
}
document.documentElement.dataset.spectraLayout="v8-locked";
},{once:true});
