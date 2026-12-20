/* SF Poly 12 — focused ARP, Chorus LEDs and keyboard-left development layout.
   Isolated from locked 118-entry main panel layout; only requested controls move. */
window.addEventListener("load",()=>{
"use strict";
const instrument=document.querySelector("#instrument");
const panel=document.querySelector("#instrument .wheel-panel");
if(!instrument||!panel)return;
const arp=document.querySelector('#instrument .section[data-section="ARPEGGIATOR"]');
const chorus=document.querySelector('#instrument .section[data-section="CHORUS"]');
const phase=document.querySelector('#instrument .section[data-section="PHASE"]');
const auto=document.querySelector('#instrument .section[data-section="AUTOMATION"]');
const lfo=document.querySelector('#instrument .section[data-section="LFO"]');
const targets=[
 ["Keyboard-left panel",panel],
 ["Octave heading",panel.querySelector(".wheel-title")],
 ["Octave readout",panel.querySelector(".octave-value")],
 ["Octave down button",panel.querySelector("#octDown")],
 ["Octave up button",panel.querySelector("#octUp")],
 ["PITCH legend",[...panel.querySelectorAll(".wheel-title")][1]],
 ["MOD legend",[...panel.querySelectorAll(".wheel-title")][2]],
 ["PITCH wheel",panel.querySelectorAll(".wheel")[0]],
 ["MOD wheel",panel.querySelectorAll(".wheel")[1]],
 ["HOLD button",panel.querySelector(".key-control-panel .key-option:nth-child(1)")],
 ["ADD button",panel.querySelector(".key-control-panel .key-option:nth-child(2)")],
 ["REPLACE button",panel.querySelector(".key-control-panel .key-option:nth-child(3)")],
 ["VELOCITY SENS button",panel.querySelector(".key-velocity")],
 ["HOLD/ADD/REPLACE group",panel.querySelector(".key-control-panel")],
 ["CHORUS / LED I",chorus?.querySelector('.sf-chorus-lamp[data-chorus="1"]')],
 ["CHORUS / LED II",chorus?.querySelector('.sf-chorus-lamp[data-chorus="2"]')],
 ...[...(arp?.querySelectorAll('h2,button:not(#arpHold),.arp-panel-label,.sf-rotary,.sf-rotary-label,.arp-monitor,.arp-monitor-top,.arp-step-strip,.arp-monitor-bpm,.arp-monitor-clock,.arp-monitor-mode')||[])]
 .map((el,i)=>["ARP / "+(el.id || el.getAttribute("aria-label") || el.textContent?.trim().slice(0,24) || el.className.toString().split(" ").slice(0,2).join(" "))+" ("+(i+1)+")",el]),
 ["AUTOMATION / recessed screen",auto?.querySelector(".sf-auto-mini")],
 ["LFO / recessed screen",lfo?.querySelector(".sf-lfo-display")],
 ...[...(phase?.querySelectorAll('button,.sf-rotary,.sf-rotary-label')||[])]
   .map((el,i)=>["PHASE / "+(el.id||el.dataset.param||el.textContent?.trim().slice(0,22)||"control")+" ("+(i+1)+")",el])
].filter(([,el])=>!!el);
const sheet=document.createElement("style");
sheet.textContent=`
#sf-key-dev{position:fixed;right:14px;bottom:14px;width:305px;max-width:calc(100vw - 28px);
 z-index:2147483640;padding:10px;border:1px solid #65bbea;background:#13212a;color:#ddeaf0;
 border-radius:8px;box-shadow:0 6px 24px #000b;font:12px/1.35 Arial,sans-serif}
#sf-key-drag{padding:5px;margin-bottom:8px;background:#1f4051;color:#b9e8ff;
 cursor:move;touch-action:none;font-weight:bold}
#sf-key-dev select,#sf-key-dev button{border:1px solid #6a98aa;border-radius:4px;
 background:#244350;color:#e5f4f9;font:12px Arial,sans-serif;padding:6px;cursor:pointer}
#sf-key-dev select{width:100%;margin-bottom:6px}
#sf-key-actions{display:grid;grid-template-columns:repeat(2,1fr);gap:5px;margin:6px 0}
#sf-key-dev small{display:block;color:#a6c1ca}
#instrument .section[data-section="CHORUS"] .sf-chorus-lamp{
 pointer-events:auto!important;cursor:grab!important;touch-action:none!important;
 z-index:12!important;
}
#sf-key-outline{position:fixed;z-index:2147483633;border:2px solid #83e5fa;
 outline:1px dashed #09222d;background:#47c5ff16;pointer-events:none;display:none;box-sizing:border-box}
#sf-key-handle{position:fixed;z-index:2147483634;width:19px;height:19px;display:none;
 background:#00a0d4;border:2px solid white;box-sizing:border-box;border-radius:3px;
 cursor:nwse-resize;touch-action:none}
#sf-key-json-modal{display:none;position:fixed;inset:0;z-index:2147483645;background:#000a;
 align-items:center;justify-content:center;padding:15px;box-sizing:border-box}
#sf-key-json-modal>div{background:#152730;color:#e5f6ff;padding:14px;border:2px solid #5eaad0;
 width:min(600px,95vw);max-height:90vh;overflow:auto;border-radius:8px}
#sf-key-json-modal textarea{display:block;width:100%;height:280px;box-sizing:border-box;
 background:#07151b;color:#bfe4f8;border:1px solid #508fae;font:11px monospace;user-select:text!important}
#sf-key-json-modal button{margin:8px 8px 0 0;padding:7px}
`;
document.head.append(sheet);
const toolbar=document.createElement("aside");toolbar.id="sf-key-dev";
toolbar.innerHTML=`
 <div id="sf-key-drag">SF POLY 12 · LAYOUT EDITOR <span style="float:right">MOVE BOX ↕</span></div>
 <small>Edit keyboard-left, Chorus LEDs, ARP, PHASE controls, LFO and Automation screens.</small>
 <select id="sf-key-select" aria-label="Select keyboard component"></select>
 <div id="sf-key-actions">
  <button id="sf-key-undo">Undo</button><button id="sf-key-reset">Reset</button>
  <button id="sf-key-export">Export JSON</button><button id="sf-key-clear">Clear selection</button>
 </div>
 <small>Drag items to move, use the cyan corner to resize; arrow keys = 1px, Shift + arrow = 10px.</small>
 <div id="sf-key-status" style="margin-top:7px;color:#99d9f6">Select an item to edit.</div>`;
document.body.append(toolbar);
const byId=id=>document.getElementById(id);
const select=byId("sf-key-select");
for(let i=0;i<targets.length;i++){const o=document.createElement("option");o.value=String(i);o.textContent=targets[i][0];select.append(o)}
const outline=document.createElement("div");outline.id="sf-key-outline";document.body.append(outline);
const handle=document.createElement("div");handle.id="sf-key-handle";document.body.append(handle);
const modal=document.createElement("div");modal.id="sf-key-json-modal";
modal.innerHTML='<div><strong>Keyboard controls · layout JSON</strong><p>Copy this JSON into ChatGPT, or save the file.</p><textarea id="sf-key-json" spellcheck="false"></textarea><button id="sf-key-copy">Copy</button><button id="sf-key-save">Download</button><button id="sf-key-close">Close</button><p id="sf-key-clipboard-note"></p></div>';
document.body.append(modal);
let selected=null,gesture=null,toolDrag=null;
const storage="sf-poly-12-finish-dev-v2";
const changed=new Map(),history=[];
const status=t=>byId("sf-key-status").textContent=t;
const save=()=>{try{localStorage.setItem(storage,JSON.stringify([...changed]))}catch(_){ }};
function snap(el){
 const c=getComputedStyle(el);
 return{x:el.offsetLeft,y:el.offsetTop,w:el.offsetWidth,h:el.offsetHeight,position:c.position};
}
function write(el,d){
 el.style.setProperty("position","absolute","important");
 for(const [prop,num] of [["left",d.x],["top",d.y],["width",d.w],["height",d.h]]){
  if(Number.isFinite(num))el.style.setProperty(prop,Math.max(prop==="width"||prop==="height"?10:-300,Math.min(800,num))+"px","important");
 }
 changed.set(targets.findIndex(([,e])=>e===el),{...d,position:"absolute"});
 save();
}
function highlight(){
 if(!selected){outline.style.display=handle.style.display="none";return}
 const r=selected.getBoundingClientRect();
 Object.assign(outline.style,{display:"block",left:r.left+"px",top:r.top+"px",width:r.width+"px",height:r.height+"px"});
 Object.assign(handle.style,{display:"block",left:r.right-8+"px",top:r.bottom-8+"px"});
}
function choose(el){
 selected=el;select.value=String(targets.findIndex(([,e])=>e===el));highlight();
 status(targets.find(([,e])=>e===el)?.[0]+" selected · arrows move in 1px steps");
 // Browser select consumes arrow keys; move focus away after selection.
 toolbar.tabIndex=-1;toolbar.focus({preventScroll:true});
}
select.addEventListener("change",()=>choose(targets[Number(select.value)][1]));
function zoom(){return Number.parseFloat(getComputedStyle(instrument).zoom)||1}
function begin(e,el,kind){
 if(!el)return;
 choose(el);
 const i=targets.findIndex(([,x])=>x===el);
 history.push([i,changed.has(i)?{...changed.get(i)}:null]);
 gesture={el,kind,startX:e.clientX,startY:e.clientY,origin:snap(el),factor:zoom(),pointer:e.pointerId};
 e.preventDefault();e.stopPropagation();
}
instrument.addEventListener("pointerdown",e=>{
 if(e.button!==0&&e.pointerType==="mouse")return;
 for(let n=e.target;n&&n!==instrument;n=n.parentElement){
  const found=targets.find(([,el])=>el===n);
  if(found){begin(e,found[1],"move");return}
 }
},true);
handle.addEventListener("pointerdown",e=>{begin(e,selected,"resize");handle.setPointerCapture?.(e.pointerId)},true);
document.addEventListener("pointermove",e=>{
 if(!gesture||gesture.pointer!==e.pointerId)return;
 const g=gesture,d={...g.origin};
 const dx=(e.clientX-g.startX)/g.factor,dy=(e.clientY-g.startY)/g.factor;
 if(g.kind==="resize"){d.w=Math.max(15,d.w+dx);d.h=Math.max(15,d.h+dy)}
 else{d.x+=dx;d.y+=dy}
 write(g.el,d);highlight();e.preventDefault();
},true);
document.addEventListener("pointerup",()=>{gesture=null},true);
document.addEventListener("pointercancel",()=>{gesture=null},true);
document.addEventListener("keydown",e=>{
 if(!selected||!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;
 if(e.target.matches?.("input,textarea,select")||e.target.closest?.("#sf-key-json-modal"))return;
 e.preventDefault();e.stopPropagation();
 const d=snap(selected),step=e.shiftKey?10:1,i=targets.findIndex(([,el])=>el===selected);
 history.push([i,changed.has(i)?{...changed.get(i)}:null]);
 if(e.key==="ArrowLeft")d.x-=step;if(e.key==="ArrowRight")d.x+=step;
 if(e.key==="ArrowUp")d.y-=step;if(e.key==="ArrowDown")d.y+=step;
 write(selected,d);highlight();
},true);
byId("sf-key-undo").onclick=()=>{
 const item=history.pop();if(!item)return;
 const [i,before]=item,el=targets[i][1];
 if(before)write(el,before);else{
  for(const key of ["left","top","width","height","position"])el.style.removeProperty(key);
  changed.delete(i);save();
 }
 selected=el;highlight();status("Undid last edit");
};
byId("sf-key-clear").onclick=()=>{selected=null;highlight()};
byId("sf-key-reset").onclick=()=>{
 if(!confirm("Restore keyboard controls to their original positions?"))return;
 try{localStorage.removeItem(storage)}catch(_){}
 location.reload();
};
function exported(){
 return JSON.stringify({schema:"sf-poly-12-finish-layout-v2",model:"SF Poly 12",
 coordinates:"logical pixels relative to element offset parent",
 elements:[...changed].map(([i,d])=>({name:targets[i][0],...d}))},null,2);
}
byId("sf-key-export").onclick=()=>{byId("sf-key-json").value=exported();modal.style.display="flex";byId("sf-key-json").focus()};
byId("sf-key-close").onclick=()=>{modal.style.display="none"};
byId("sf-key-copy").onclick=async()=>{
 const txt=byId("sf-key-json").value;
 try{await navigator.clipboard.writeText(txt);byId("sf-key-clipboard-note").textContent="Copied."}
 catch(_){byId("sf-key-json").select();byId("sf-key-clipboard-note").textContent="Text selected. Press Ctrl+C to copy."}
};
byId("sf-key-save").onclick=()=>{
 const u=URL.createObjectURL(new Blob([byId("sf-key-json").value],{type:"application/json"}));
 const a=document.createElement("a");a.href=u;a.download="sf-poly-12-finish-layout.json";document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(u),4000);
};
// Let the toolbar be moved without initiating instrument element edits.
const drag=byId("sf-key-drag");
drag.addEventListener("pointerdown",e=>{
 const r=toolbar.getBoundingClientRect();toolDrag={id:e.pointerId,x:e.clientX,y:e.clientY,l:r.left,t:r.top};
 drag.setPointerCapture?.(e.pointerId);e.preventDefault()
});
drag.addEventListener("pointermove",e=>{
 if(!toolDrag||toolDrag.id!==e.pointerId)return;
 const d=toolDrag;
 toolbar.style.left=Math.max(0,Math.min(window.innerWidth-toolbar.offsetWidth,d.l+e.clientX-d.x))+"px";
 toolbar.style.top=Math.max(0,Math.min(window.innerHeight-toolbar.offsetHeight,d.t+e.clientY-d.y))+"px";
 toolbar.style.right=toolbar.style.bottom="auto";
});
drag.addEventListener("pointerup",()=>toolDrag=null);
drag.addEventListener("pointercancel",()=>toolDrag=null);
try{
 const saved=JSON.parse(localStorage.getItem(storage)||"null");
 if(Array.isArray(saved))for(const [i,d] of saved){
  if(targets[i]&&d&&["x","y","w","h"].every(k=>Number.isFinite(d[k])))write(targets[i][1],d);
 }
}catch(_){}
window.addEventListener("resize",()=>requestAnimationFrame(highlight));
status(targets.length+" selected-area controls available; export JSON when aligned.");
},{once:true});
