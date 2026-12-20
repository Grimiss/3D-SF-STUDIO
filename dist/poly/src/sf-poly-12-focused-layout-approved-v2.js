/* SF Poly 12 · approved focused-layout reference (uploaded JSON).
   Applies AFTER the 118-item locked layout. Only named controls are touched;
   names are stable independently of historic DOM ID enumeration. */
window.addEventListener("load",()=>{
"use strict";
const specs=[["Octave readout",66,23,41,32],["Octave down button",30,26,32,26],["Octave up button",112,26,32,26],["PITCH wheel",34,80,35,112],["MOD wheel",105,80,35,112],["PITCH legend",25,67,54,17],["MOD legend",97,67,54,17],["Octave heading",42,4,90,17],["ARP / arpSync (4)",9.404387656994388,71.994289696826,46,24],["ARP / Arpeggiator tempo, clock and animated note direction (5)",65,40,321.5435561889294,69.18495345643217],["ARP / range1 (19)",180,129,29,22],["ARP / range3 (21)",179,155,29,22],["ARP / range2 (20)",212,130,29,22],["ARP / range4 (22)",212,155,29,22],["ARP / OCT (18)",183,115,66,14],["ARP / arpDot (29)",339,131,45,22],["ARP / arpTrip (30)",339,154,45,22],["ARP / TIME (28)",331,115,60,14],["ARP / arpDiv4 (24)",264,130,29,22],["ARP / arpDiv16 (26)",264,155,29,22],["ARP / arpDiv8 (25)",294,129,29,22],["ARP / arpDiv32 (27)",294,155,29,22],["ARP / DIV (23)",259,115,68,14],["CHORUS / LED I",29.5,147,11,11],["CHORUS / LED II",95.5,147,11,11]];
const arp=document.querySelector('#instrument .section[data-section="ARPEGGIATOR"]');
const chorus=document.querySelector('#instrument .section[data-section="CHORUS"]');
const wheel=document.querySelector('#instrument .wheel-panel');
if(!arp||!chorus||!wheel)return;
const map=new Map([
 ["Octave readout",()=>wheel.querySelector(".octave-value")],
 ["Octave down button",()=>wheel.querySelector("#octDown")],
 ["Octave up button",()=>wheel.querySelector("#octUp")],
 ["PITCH wheel",()=>wheel.querySelectorAll(".wheel")[0]],
 ["MOD wheel",()=>wheel.querySelectorAll(".wheel")[1]],
 ["PITCH legend",()=>wheel.querySelectorAll(".wheel-title")[1]],
 ["MOD legend",()=>wheel.querySelectorAll(".wheel-title")[2]],
 ["Octave heading",()=>wheel.querySelector(".wheel-title")],
 ["ARP / Arpeggiator tempo, clock and animated note direction (5)",()=>arp.querySelector(".arp-monitor")],
 ["CHORUS / LED I",()=>chorus.querySelector('.sf-chorus-lamp[data-chorus="1"]')],
 ["CHORUS / LED II",()=>chorus.querySelector('.sf-chorus-lamp[data-chorus="2"]')]
]);
for(const [id] of [["arpSync"],["range1"],["range2"],["range3"],["range4"],["arpDot"],["arpTrip"],["arpDiv4"],["arpDiv8"],["arpDiv16"],["arpDiv32"]]){
 const match=specs.find(([name])=>name.startsWith("ARP / "+id+" ("));
 if(match)map.set(match[0],()=>document.getElementById(id));
}
for(const label of ["OCT","TIME","DIV"]){
 const match=specs.find(([name])=>name.startsWith("ARP / "+label+" ("));
 if(match)map.set(match[0],()=>arp.querySelector(".arp-label-"+label.toLowerCase()));
}
const mapped=specs.map(([name,x,y,w,h])=>({name,el:map.get(name)?.(),x,y,w,h})).filter(p=>p.el);
function apply(){
 for(const {el,x,y,w,h} of mapped){
  el.style.setProperty("position","absolute","important");
  for(const [key,value] of [["left",x],["top",y],["width",w],["height",h]])
   el.style.setProperty(key,value+"px","important");
 }
}
apply();
window.addEventListener("resize",()=>requestAnimationFrame(()=>requestAnimationFrame(apply)));
document.documentElement.dataset.sfFocusedLayout="approved";
},{once:true});