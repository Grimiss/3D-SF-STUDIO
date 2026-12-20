/* SPECTRA-12 Development Edition · movable layout elements.
   Standalone editor: no production changes and no automated persistence. */
window.addEventListener("load",() => {
 "use strict";
 const instrument=document.querySelector("#instrument");
 if(!instrument)return;
 const styles=document.createElement("style");
 styles.textContent=`
 body.sf-dev-mode{cursor:crosshair}
 #sf-dev-toolbar{position:fixed;bottom:52px;right:10px;z-index:2147483640;
   max-height:calc(100dvh - 68px);overflow-y:auto;
   width:270px;max-width:calc(100vw - 20px);padding:11px;box-sizing:border-box;
   background:#111b20;color:#e3e7e5;border:1px solid #56aee1;border-radius:8px;
   box-shadow:0 6px 20px #000b;font:12px/1.35 Arial,sans-serif}
 #sf-dev-toolbar strong{font:800 14px/1.2 Arial,sans-serif;color:#79cbf4}
 #sf-dev-drag-handle{cursor:move;touch-action:none;user-select:none;display:flex;
  align-items:center;justify-content:space-between;margin:-4px -3px 8px;padding:4px;
  border-bottom:1px solid #456574;color:#82c9f1;font-weight:800;
  letter-spacing:.3px}
 #sf-dev-drag-handle small{font-weight:400;color:#aec6cf;letter-spacing:0}
 #sf-dev-toolbar .sf-dev-tools{display:flex;flex-wrap:wrap;gap:5px;margin:9px 0}
 #sf-dev-toolbar button,#sf-dev-toolbar select{border:1px solid #66818d;background:#23343d;
   color:#e7edf1;border-radius:4px;padding:5px 8px;cursor:pointer;font:12px Arial,sans-serif}
 #sf-dev-toolbar button:disabled{opacity:.45}
 #sf-dev-toolbar select{flex:1}
 #sf-dev-toolbar .sf-dev-tools button{flex:1 1 77px}
 #sf-dev-picker{display:block;width:100%;margin:5px 0 7px;max-width:100%}
 body.sf-dev-mode #instrument #brand .grimiss-brand-art,
 body.sf-dev-mode #instrument #brand .stripes,
 body.sf-dev-mode #instrument #brand .brand-mark{pointer-events:auto!important}
 #sf-dev-toolbar .sf-dev-tools button.active{background:#1c719e;border-color:#70caf6}
 #sf-dev-status{color:#bdc9cd;min-height:31px;overflow-wrap:anywhere}
 #sf-dev-selected{font:700 11px/1.2 monospace;color:#b6dfef;word-break:break-word}
 #sf-dev-outline{position:fixed;z-index:2147483630;box-sizing:border-box;
   border:2px solid #7de8ff;outline:1px dashed #041219;
   pointer-events:none;display:none;background:#5cd9ff16}
 #sf-dev-resize{position:fixed;z-index:2147483638;display:none;
   width:20px;height:20px;box-sizing:border-box;background:#10a9e3;
   border:2px solid #e6fbff;border-radius:4px;cursor:nwse-resize;touch-action:none}
 #sf-dev-toolbar small{display:block;color:#a8b7be}
 #sf-dev-grid{position:absolute;left:0;top:0;width:100%;height:100%;
  pointer-events:none;z-index:20000;display:none;
  background-image:linear-gradient(to right,#83afc520 1px,transparent 1px),
                   linear-gradient(to bottom,#83afc520 1px,transparent 1px);
  background-size:10px 10px}
 body.sf-dev-mode #instrument>.rail{pointer-events:auto!important;cursor:grab!important;z-index:40!important}
 body.sf-dev-mode #instrument #brand .grimiss-brand-art{pointer-events:auto!important;cursor:grab!important}
 body.sf-dev-mode [data-sf-multi="1"]{outline:2px solid #f5bf51!important;outline-offset:1px!important}
 #sf-dev-toolbar .sf-dev-align{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;margin:6px 0}
 #sf-dev-toolbar .sf-dev-align button{font-size:11px;padding:5px 2px}
 #sf-dev-toolbar .sf-dev-options{display:flex;gap:8px;align-items:center;margin:7px 0;flex-wrap:wrap}
 #sf-dev-toolbar .sf-dev-options label{display:flex;align-items:center;gap:3px;white-space:nowrap}
 #sf-dev-toolbar input[type="checkbox"]{accent-color:#55bdef}
 body.sf-dev-mode #instrument #brand #patches img.grimiss-brand-art{
 pointer-events:auto!important;cursor:grab!important;touch-action:none!important;
 user-select:none!important;-webkit-user-drag:none!important}
 #sf-dev-key-target{position:fixed;left:-100px;top:-100px;width:1px;height:1px;opacity:0}
 #sf-dev-toolbar .sf-dev-dist{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;margin:6px 0}
 #sf-dev-toolbar .sf-dev-dist button{font-size:11px;padding:6px 2px}
 #sf-dev-export-panel{position:fixed;inset:0;z-index:2147483645;
   background:#000a;display:none;align-items:center;justify-content:center;padding:20px;box-sizing:border-box}
 #sf-dev-export-box{width:min(720px,95vw);max-height:85dvh;overflow:auto;background:#18262d;
   border:2px solid #61beef;border-radius:10px;box-shadow:0 12px 40px #000b;padding:15px;
   color:#e7f2f4;font:13px Arial,sans-serif}
 #sf-dev-export-box textarea{width:100%;height:min(40dvh,350px);resize:vertical;box-sizing:border-box;
   background:#08151c;color:#c5efff;border:1px solid #39718b;border-radius:4px;padding:8px;
   font:11px/1.35 monospace;user-select:text;touch-action:auto}
 #sf-dev-export-box button{padding:9px 14px;margin:6px 6px 6px 0;border-radius:5px;border:1px solid #72bada;
   background:#203c4c;color:#e5f7ff;cursor:pointer}
 #sf-dev-export-box button:focus-visible{outline:2px solid #b2e8ff}
 #sf-dev-export-box p{color:#c3d6df;line-height:1.4}
 body.sf-dev-mode #instrument,body.sf-dev-mode #instrument *{cursor:crosshair!important}
 body.sf-dev-mode #sf-dev-resize{cursor:nwse-resize!important}
 body.sf-dev-mode #instrument *{touch-action:none}
 `;
 document.head.append(styles);
 document.body.classList.add("sf-dev-mode");
 const toolbar=document.createElement("aside");
 toolbar.id="sf-dev-toolbar";
 toolbar.innerHTML=`
 <div id="sf-dev-drag-handle" title="Drag to reposition the development toolbar">
  <strong>SPECTRA-12 · DEVELOPMENT</strong><small>↕ DRAG BOX</small>
 </div>
 <small>Click or select an element, drag to move, use the cyan corner to resize. Text stays its original size.</small>
 <div class="sf-dev-tools">
  <select id="sf-dev-mode" aria-label="Select type"><option value="all">Everything</option><option value="controls">Controls / screens</option><option value="sections">Panels / outlines</option><option value="rails">Blue dividing rails</option><option value="header">Header / logo</option></select><select id="sf-dev-picker" aria-label="Choose specific element" title="Select any element, including overlapping controls"><option value="">Select an element…</option></select>
  <button id="sf-dev-undo">Undo</button>
  <button id="sf-dev-export">Export JSON</button>
  <button id="sf-dev-import">Import JSON</button>
  <button id="sf-dev-reset">Reset</button>
  <button id="sf-dev-logo" type="button" title="Select GRIMISS AMBIENT logo">Select logo</button>
 </div>
 <div class="sf-dev-options">
  <label><input id="sf-dev-grid-on" type="checkbox" />Grid</label>
  <label><input id="sf-dev-snap" type="checkbox" />Snap 10px</label>
  <label><input id="sf-dev-multi" type="checkbox" />Multi-select</label>
 </div>
 <small>Multi-select: Shift-click several controls (or enable Multi-select), then align them.</small>
 <div class="sf-dev-align">
  <button id="sf-dev-left">Align left</button><button id="sf-dev-hcenter">Centre ↔</button><button id="sf-dev-right">Align right</button>
  <button id="sf-dev-top">Align top</button><button id="sf-dev-vcenter">Centre ↕</button><button id="sf-dev-bottom">Align bottom</button>
 </div>
 <div class="sf-dev-dist">
  <button id="sf-dev-dist-h" type="button">Distribute ↔</button>
  <button id="sf-dev-dist-v" type="button">Distribute ↕</button>
 </div>
 <small>Select at least three items to distribute equal gaps. Arrow keys move 1px; Shift + arrows move 10px.</small>
 <button id="sf-dev-clear-selection" type="button">Clear selection</button>
 <div id="sf-dev-selected">Nothing selected</div>
 <div id="sf-dev-status">Your layout is local until you export a JSON file.</div>
 <input id="sf-dev-file" type="file" accept=".json,application/json" hidden />
 `;
 document.body.append(toolbar);
 // Drag only by the toolbar handle so editing buttons remain clickable.
 const toolbarHandle=document.getElementById("sf-dev-drag-handle");
 let toolbarDrag=null;
 toolbarHandle.addEventListener("pointerdown",e=>{
  if(e.button!==0 && e.pointerType==="mouse")return;
  const r=toolbar.getBoundingClientRect();
  toolbarDrag={pointer:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top};
  toolbarHandle.setPointerCapture?.(e.pointerId);
  e.preventDefault();e.stopPropagation();
 });
 toolbarHandle.addEventListener("pointermove",e=>{
  if(!toolbarDrag||toolbarDrag.pointer!==e.pointerId)return;
  const d=toolbarDrag;
  const left=Math.max(0,Math.min(window.innerWidth-toolbar.offsetWidth,d.left+e.clientX-d.x));
  const top=Math.max(0,Math.min(window.innerHeight-toolbar.offsetHeight,d.top+e.clientY-d.y));
  toolbar.style.setProperty("left",left+"px","important");
  toolbar.style.setProperty("top",top+"px","important");
  toolbar.style.setProperty("right","auto","important");
  toolbar.style.setProperty("bottom","auto","important");
  e.preventDefault();
 });
 const stopToolbar=e=>{if(toolbarDrag?.pointer===e.pointerId)toolbarDrag=null};
 toolbarHandle.addEventListener("pointerup",stopToolbar);
 toolbarHandle.addEventListener("pointercancel",stopToolbar);
 const keyTarget=document.createElement("div");keyTarget.id="sf-dev-key-target";keyTarget.tabIndex=-1;
 keyTarget.setAttribute("aria-label","Layout editor keyboard movement");document.body.append(keyTarget);
 const focusKeys=()=>{try{keyTarget.focus({preventScroll:true})}catch(_){keyTarget.focus()}};
 const grid=document.createElement("div");grid.id="sf-dev-grid";instrument.append(grid);
 grid.style.display="none";
 const exportPanel=document.createElement("div");exportPanel.id="sf-dev-export-panel";
 exportPanel.innerHTML=`<div id="sf-dev-export-box" role="dialog" aria-modal="true" aria-label="Export layout JSON">
  <h3>SPECTRA-12 · Layout JSON</h3>
  <p>Your layout is shown below. Copy and paste it into ChatGPT, or use Download JSON. This avoids losing work when the browser blocks file downloads.</p>
  <textarea id="sf-dev-json" spellcheck="false" aria-label="Layout JSON"></textarea>
  <div><button id="sf-dev-copy">Copy JSON</button><button id="sf-dev-download">Download JSON</button><button id="sf-dev-close">Close</button></div>
  <p id="sf-dev-export-note">Select the text to copy manually if clipboard access is blocked.</p>
 </div>`;
 document.body.append(exportPanel);
 const outline=document.createElement("div");outline.id="sf-dev-outline";document.body.append(outline);
 const resize=document.createElement("div");resize.id="sf-dev-resize";document.body.append(resize);
 const $=id=>document.getElementById(id);
 const status=s=>{$("sf-dev-status").textContent=s};
 const selector=[
  "#instrument > .rail","#instrument .sf-wood-cheek","#instrument #brand",
  "#instrument #brand .grimiss-brand-art","#instrument #brand strong",
  "#instrument #brand .subtitle","#instrument #brand .stripes",
  "#instrument #brand .preset-launch","#instrument #brand .preset-header-nav",
  "#instrument #brand .preset-header-save",
  "#instrument #panel > .section",
  "#instrument .section .fader","#instrument .section .sf-rotary",
  "#instrument .section button","#instrument .section .track6-knob",
  "#instrument .section .hardware","#instrument .section .filter-choice",
  "#instrument .section .osc-wave-stack","#instrument .section .sf-octave-control",
  "#instrument .section .sf-lfo-display","#instrument .section .sf-auto-mini",
  "#instrument .section .arp-monitor","#instrument .section .voice-leds",
  "#instrument .section .sf-combined-voice-box",
  "#instrument .section .sf-combined-circuit-box",
  "#instrument .section .sf-circuit-lane","#instrument .section .sf-circuit-slide-wrap",
  "#instrument .section .sf-circuit-name","#instrument .section .sf-osc-label",
  "#instrument .section .track6-modes","#instrument .section .arp-panel-label",
  "#instrument .section h2","#instrument .wheel-panel","#instrument .wheel",
  "#instrument .octave-panel","#instrument .keyboard"
 ].join(",");
 // Exclude new LFO buttons from historic numbering: preserve all JSON element IDs.
 const extraLfoButtons=[...document.querySelectorAll(".lfo-extra-wave")];
 const elements=[...document.querySelectorAll(selector)].filter(el=>!extraLfoButtons.includes(el));
 const lookup=new Map();
 elements.forEach((element,i)=>{const id="e"+String(i).padStart(3,"0");element.dataset.devId=id;lookup.set(id,element)});
 // Append header motifs after the legacy selector sequence: old JSON eIDs stay stable.
 for(const el of document.querySelectorAll("#instrument #brand .brand-mark")){
  const id="e"+String(lookup.size).padStart(3,"0");el.dataset.devId=id;lookup.set(id,el);elements.push(el);
 }
 for(const el of extraLfoButtons){
  const id="e"+String(lookup.size).padStart(3,"0");
  el.dataset.devId=id;lookup.set(id,el);elements.push(el);
 }
 let selected=null,gesture=null,history=[];
 const selectedSet=new Set();
 const updateGroup=()=>{
  for(const el of lookup.values())el.removeAttribute("data-sf-multi");
  for(const el of selectedSet)el.setAttribute("data-sf-multi","1");
  status(selectedSet.size+" element"+(selectedSet.size===1?"":"s")+" selected.");
 };
 const snapValue=v=>$("sf-dev-snap").checked?Math.round(v/10)*10:v;
 $("sf-dev-grid-on").onchange=()=>{grid.style.display=$("sf-dev-grid-on").checked?"block":"none"};
 $("sf-dev-clear-selection").onclick=()=>{selectedSet.clear();selected=null;updateGroup();refresh()};
 for(const [button,alignment] of [
  ["sf-dev-left","left"],["sf-dev-hcenter","hcenter"],["sf-dev-right","right"],
  ["sf-dev-top","top"],["sf-dev-vcenter","vcenter"],["sf-dev-bottom","bottom"]
 ]){
  $(button).onclick=()=>{
   if(selectedSet.size<2){status("Select at least two elements to align.");return}
   const chosen=[...selectedSet],bounds=chosen.map(el=>el.getBoundingClientRect());
   const minX=Math.min(...bounds.map(r=>r.left)),maxX=Math.max(...bounds.map(r=>r.right));
   const minY=Math.min(...bounds.map(r=>r.top)),maxY=Math.max(...bounds.map(r=>r.bottom));
   const midX=(minX+maxX)/2,midY=(minY+maxY)/2;
   const originals=chosen.map(el=>({el,data:changed.has(el.dataset.devId)?{...changed.get(el.dataset.devId)}:null}));
   history.push({group:originals});
   for(let i=0;i<chosen.length;i++){
    const el=chosen[i],box=bounds[i],d=snapshot(el);
    const zoom=box.width/Math.max(1,d.w);
    if(alignment==="left")d.x+=(minX-box.left)/zoom;
    if(alignment==="right")d.x+=(maxX-box.right)/zoom;
    if(alignment==="hcenter")d.x+=(midX-(box.left+box.right)/2)/zoom;
    if(alignment==="top")d.y+=(minY-box.top)/zoom;
    if(alignment==="bottom")d.y+=(maxY-box.bottom)/zoom;
    if(alignment==="vcenter")d.y+=(midY-(box.top+box.bottom)/2)/zoom;
    d.x=snapValue(d.x);d.y=snapValue(d.y);
    apply(el,d);
   }
   refresh();status("Aligned "+chosen.length+" elements: "+alignment);
  };
 }
 // Distribute equal edge-to-edge gaps. Preserve the first and last item;
 // convert on-screen distances to the item's own logical CSS coordinates.
 for(const [button,axis] of [["sf-dev-dist-h","x"],["sf-dev-dist-v","y"]]){
  $(button).onclick=()=>{
   if(selectedSet.size<3){status("Select at least three items to distribute.");return}
   const chosen=[...selectedSet].map(el=>({el,rect:el.getBoundingClientRect()}))
    .sort((a,b)=>axis==="x"?a.rect.left-b.rect.left:a.rect.top-b.rect.top);
   const getStart=c=>axis==="x"?c.rect.left:c.rect.top;
   const getSize=c=>axis==="x"?c.rect.width:c.rect.height;
   const first=getStart(chosen[0]);
   const lastEnd=getStart(chosen.at(-1))+getSize(chosen.at(-1));
   const gap=(lastEnd-first-chosen.reduce((sum,c)=>sum+getSize(c),0))/(chosen.length-1);
   if(!Number.isFinite(gap)){status("Unable to calculate distribution.");return}
   history.push({group:chosen.map(({el})=>({el,data:changed.has(el.dataset.devId)?{...changed.get(el.dataset.devId)}:null}))});
   if(history.length>100)history.shift();
   let next=first;
   for(let i=0;i<chosen.length;i++){
    const {el,rect}=chosen[i];
    if(i>0&&i<chosen.length-1){
     const d=snapshot(el);
     const scale=(axis==="x"?rect.width/Math.max(1,d.w):rect.height/Math.max(1,d.h))||1;
     const delta=(next-getStart(chosen[i]))/scale;
     if(axis==="x")d.x+=delta;else d.y+=delta;
     // Exact spacing takes priority over grid snap.
     apply(el,d);
    }
    next+=getSize(chosen[i])+gap;
   }
   refresh();status("Distributed "+chosen.length+" items "+(axis==="x"?"horizontally":"vertically")+".");
  };
 }
 $("sf-dev-logo").onclick=()=>{
  const el=document.querySelector("#instrument #brand #patches img.grimiss-brand-art");
  if(!el){status("Logo not found.");return}
  selected=el;selectedSet.clear();selectedSet.add(el);updateGroup();refresh();
  status("GRIMISS AMBIENT logo selected; drag it or use arrow keys.");
  focusKeys();
 };
 let changed=new Map();
 const storageKey="spectra12-dev-v8-layout";
 // Use isolated v6 edits; preserve balanced v5 base and avoid broken older panel layouts.
 let savedAtLoad=null;
 try{savedAtLoad=JSON.parse(localStorage.getItem(storageKey)||"null")}catch(_){}
 const store=()=>{
  try{localStorage.setItem(storageKey,JSON.stringify([...changed]))}catch(_){}
 };

 // User's first layout export, built into this edition as the editable baseline.
 // e061 was 2px wide in the export; preserve its x/y but restore a usable 44px fader.
 // The user's 1 Dec v6 JSON (58 entries): apply all except the 3 DCO
 // edits so OSCILLATORS is fully restored from the working synth layout.
 // Latest v7 layout: 114 items. OSC columns retain chosen overall area but buttons are uniform.
 const originalEdits=[["e014",7,63,38,155,"absolute"],["e019",55,80,235,145,"absolute"],["e015",302,63,38,155,"absolute"],["e056",18,44,46,135.8439115806334,"absolute"],["e057",23,199,36,26,"absolute"],["e060",72.49974064193766,46,44,166,"absolute"],["e061",13,46,44,166,"absolute"],["e070",74,138,45,26,"absolute"],["e068",74,92,45,26,"absolute"],["e069",16,138,45,26,"absolute"],["e067",15,92,45,26,"absolute"],["e066",72,46,45,26,"absolute"],["e065",15,46,45,26,"absolute"],["e064",69,0,45,26,"absolute"],["e063",15,0,45,26,"absolute"],["e062",132,46,44,166,"absolute"],["e000",43,10,1853,61,"absolute"],["e002",324,3,355,53,"absolute"],["e124",279,48,46,60,"absolute"],["e076",173,46,42,166,"absolute"],["e074",63.005172737977816,46,42,166,"absolute"],["e075",117.99835056048552,46,42,166,"absolute"],["e082",173,46,42,166,"absolute"],["e079",8,45.76320561065914,42,166,"absolute"],["e080",63.005056282487814,46,42,166,"absolute"],["e081",117.99835056048552,46,42,166,"absolute"],["e125",279,122,44,60,"absolute"],["e123",222.56341222743785,207,47,27,"absolute"],["e119",52.70672361313944,207,37,27,"absolute"],["e120",95.02868756424013,206,37,27,"absolute"],["e121",137.13758523260094,207,37,27,"absolute"],["e122",179.85307426471385,207,37,27,"absolute"],["e126",802,349.2370023338845,349,247,"absolute"],["e139",41.9285491695249,0,44,13,"absolute"],["e140",0,14,128,24,"absolute"],["e143",41.66775094097889,0,45,13,"absolute"],["e144",0,14,128,24,"absolute"],["e147",41,0,47,12,"absolute"],["e148",0,14,128,24,"absolute"],["e010",41,332,1854,11,"absolute"],["e011",41,602,1854,11,"absolute"],["e001",142,-1,163,59,"absolute"],["e004",1031,18.35767326732673,289,23,"absolute"],["e003",732,18.511188086886644,276,22,"absolute"],["e181",4,16.98211490445064,92,25,"absolute"],["e153",10,134,48,73,"absolute"],["e154",81,134,48,73,"absolute"],["e159",10,134,48,73,"absolute"],["e160",81,134,48,73,"absolute"],["e166",14,167,45,24,"absolute"],["e167",80,166,45,24,"absolute"],["e172",10,123,48,73,"absolute"],["e117",10,44,262,143,"absolute"],["e137",169,72,163,155,"absolute"],["e129",11,72,141,155,"absolute"],["e033",310,46,30,166,"absolute"],["e032",263,46,30,166,"absolute"],["e042",3,5,34,22,"absolute"],["e043",3,32,34,22,"absolute"],["e044",3,59,34,22,"absolute"],["e045",3,86,34,22,"absolute"],["e046",3,113,34,22,"absolute"],["e047",3,140,34,22,"absolute"],["e035",-6,5,34,22,"absolute"],["e036",-6,32,34,22,"absolute"],["e037",-6,59,34,22,"absolute"],["e038",-6,86,34,22,"absolute"],["e039",-6,113,34,22,"absolute"],["e040",-6,140,34,22,"absolute"],["e016",120,47,30,26,"absolute"],["e017",157.0059531108825,47,30,26,"absolute"],["e018",194,47,30,26,"absolute"],["e150",47,135.9919109954788,68,24,"absolute"],["e134",-6,10,42,24,"absolute"],["e156",44,207,49,24,"absolute"],["e135",43,10,40,24,"absolute"],["e136",89,10,44,24,"absolute"],["e132",0,86.01821065551515,127,34,"static"],["e131",0,45.008162300896615,127,34,"static"],["e130",0,3.998142997021041,127,34,"static"],["e178",223,623,1646,244,"absolute"],["e175",46,617,171,254,"absolute"],["e128",9,44,329,23,"absolute"],["e110",11,182.23700233388453,48,64,"absolute"],["e111",91.25335380674187,183,48,64,"absolute"],["e112",171.4932911736965,183,48,64,"absolute"],["e113",251.74663042660103,183,48,64,"absolute"],["e114",332,183,48,64,"absolute"],["e092",112,40,275,73,"absolute"],["e096",112,129,46,22,"absolute"],["e107",350,129,29,22,"absolute"],["e094",10,130,46,22,"absolute"],["e097",10,155,46,22,"absolute"],["e098",61,155,46,22,"absolute"],["e095",61,130,46,22,"absolute"],["e099",112,155,46,22,"absolute"],["e101",218,130,29,22,"absolute"],["e102",251,130,29,22,"absolute"],["e104",251,155,29,22,"absolute"],["e103",218,155,29,22,"absolute"],["e106",317,130,29,22,"absolute"],["e109",350,155,29,22,"absolute"],["e108",317,155,29,22,"absolute"],["e093",9,115,145,14,"absolute"],["e100",218,115,66,14,"absolute"],["e105",315,115,68,14,"absolute"],["e090",60,75,44,27,"absolute"],["e087",52,350,397.8031377770528,245.47400466776907,"absolute"],["e115",459,350,335.4338936633269,247,"absolute"],["e118",9.993543216497468,207,37,27,"absolute"],["e008",1729,8.759990969384244,108,41,"absolute"],["e005",1353,8.9910910499433,275,42,"absolute"],["e006",1638,8.984853304675857,37,41,"absolute"],["e007",1683,8.984853304675857,37,41,"absolute"]];
 function mode(){return $("sf-dev-mode").value}
 function validFor(el){
  if(!el)return false;
  const m=mode();
  if(m==="all")return true;
  if(m==="sections")return el.matches(".section");
  if(m==="rails")return el.matches("#instrument > .rail");
  if(m==="header")return el.closest("#brand")!==null || el.matches(".sf-wood-cheek");
  return el.matches(".section .fader,.section .sf-rotary,.section button,.section .track6-knob,.section .hardware,.section .filter-choice,.section .osc-wave-stack,.section .sf-octave-control,.section .sf-lfo-display,.section .sf-auto-mini,.section .arp-monitor,.section .voice-leds,.section .sf-combined-voice-box,.section .sf-combined-circuit-box,.section .sf-circuit-lane,.section .sf-circuit-slide-wrap,.section .sf-circuit-name,.section .sf-osc-label,.section .track6-modes,.section .arp-panel-label,.section h2,.wheel-panel,.wheel,.octave-panel,.keyboard");
 }
 function pick(node){
  for(let n=node;n && n!==instrument;n=n.parentElement)
    if(n.dataset?.devId && validFor(n))return n;
  if(node===instrument && mode()==="all")return instrument;
  return null;
 }
 function label(el){
  if(el.dataset.section)return el.dataset.section+" panel";
  const sec=el.closest(".section");
  const kind=el.dataset.param || el.getAttribute("aria-label") || el.id || (el.matches("button")?el.textContent?.trim().slice(0,24):"") || el.className?.toString()?.split(" ").filter(Boolean).join(" ")||el.tagName;
  return (sec?sec.dataset.section+" / ":"")+String(kind);
 }
 const picker=$("sf-dev-picker");
 for(const [id,el] of lookup){
  const option=document.createElement("option");option.value=id;
  option.textContent=id+" · "+label(el);picker.append(option);
 }
 picker.onchange=()=>{
  const el=lookup.get(picker.value);
  if(!el)return;
  selected=el;
  if(!$("sf-dev-multi").checked)selectedSet.clear();
  selectedSet.add(el);updateGroup();refresh();
  status("Selected "+label(el)+"; arrows nudge 1px, Shift+arrows 10px.");
  focusKeys();

 };
 function refresh(){
  if(!selected || !document.contains(selected)){outline.style.display=resize.style.display="none";return}
  const r=selected.getBoundingClientRect();
  outline.style.display="block";outline.style.left=r.left+"px";outline.style.top=r.top+"px";
  outline.style.width=r.width+"px";outline.style.height=r.height+"px";
  resize.style.display="block";resize.style.left=(r.right-9)+"px";resize.style.top=(r.bottom-9)+"px";
  $("sf-dev-selected").textContent=label(selected)+" · "+Math.round(selected.offsetLeft)+","+Math.round(selected.offsetTop)+" · "+Math.round(selected.offsetWidth)+"×"+Math.round(selected.offsetHeight);
  picker.value=selected.dataset.devId||"";
 }
 function snapshot(el){
  const c=getComputedStyle(el);
  return {x:el.offsetLeft,y:el.offsetTop,w:el.offsetWidth,h:el.offsetHeight,position:c.position};
 }
 function apply(el,d){
  if(!el||!d)return;
  // Direct dimensions, not CSS transform: text and controls retain natural fonts.
  // A number of buttons previously lived in CSS grid cells; a layout JSON
  // x/y must refer to the parent directly rather than offset a grid cell.
  el.style.setProperty("position","absolute","important");
  for(const [k,v] of [["left",d.x],["top",d.y],["width",d.w],["height",d.h]]){
   if(Number.isFinite(v))el.style.setProperty(k,Math.max(k==="width"||k==="height"?2:-1000,Math.min(4000,v))+"px","important");
  }
  // A resized fader must also move its cap within its shortened cutout.
  // The synthesis UI previously calculated travel from original h only.
  if(el.classList.contains("fader")){
   const input=el.querySelector('input[type="range"]');
   const cap=el.querySelector(".cap");
   if(input&&cap){
    const u=Math.max(0,Math.min(1,Number(input.value)||0));
    cap.style.top=(27+(1-u)*(Math.max(52,d.h)-43))+"px";
   }
  }
  changed.set(el.dataset.devId,{x:d.x,y:d.y,w:d.w,h:d.h,position:d.position});
  store();
 }
 // The editor always starts with the submitted JSON, not the old layout.
 for(const [id,x,y,w,h,position] of originalEdits){
  const el=lookup.get(id);if(!el)continue;
  const old=snapshot(el);
  // Brand width is responsive and must not overflow narrower screens.
  const safeW=id==="e000"?Math.min(w,Math.max(300,instrument.offsetWidth-x-40)):w;
  apply(el,{x,y,w:safeW,h,position:"absolute"});
 }
 // Development v5 restores the previously approved v2 layout:
 // DO NOT independently reposition or resize whole panels from screenshots.
 // Earlier v4 screenshot overrides caused panels and controls to drift apart.
 // Precisely align the three ANALOG / AGE DRIFT / GRIT slider centres
 // with DIGITAL / VINTAGE / CLASSIC, without changing their label sizes.
 const voicePanel=document.querySelector('[data-section="VOICES / CIRCUIT"]');
 if(voicePanel){
  const voiceKnobs=[...voicePanel.querySelectorAll(".track6-knob")];
  const circuitRails=[...voicePanel.querySelectorAll(".sf-circuit-lane .analog-rail")];
  for(let i=0;i<Math.min(3,voiceKnobs.length,circuitRails.length);i++){
   const knob=voiceKnobs[i],rail=knob.querySelector(".analog-rail"),target=circuitRails[i];
   if(!rail||!target)continue;
   const vr=rail.getBoundingClientRect(),tr=target.getBoundingClientRect();
   const k=snapshot(knob);
   const scale=(vr.width/Math.max(1,rail.offsetWidth))||1;
   k.y+=(tr.top+tr.height/2-vr.top-vr.height/2)/scale;
   k.x=0; // the rails remain centred in the dedicated voice-fader column
   apply(knob,k);
  }
 }
 // Last saved changes take precedence over the screenshot starting point.
 try{
  if(Array.isArray(savedAtLoad))for(const [id,d] of savedAtLoad){
   const el=lookup.get(id);
   if(el&&d&&["x","y","w","h"].every(k=>Number.isFinite(d[k])&&Math.abs(d[k])<5000))apply(el,d);
  }
 }catch(_){} 

 function start(el,kind,e){
  if(!el)return;
  selected=el;
  if(!(e.shiftKey||$("sf-dev-multi").checked))selectedSet.clear();
  if(e.shiftKey && selectedSet.has(el))selectedSet.delete(el);else selectedSet.add(el);
  updateGroup();refresh();
  if(e.shiftKey && !selectedSet.has(el)){e.preventDefault();e.stopPropagation();return}
  focusKeys();
  const origin=snapshot(el);
  const old=changed.has(el.dataset.devId)?{...changed.get(el.dataset.devId)}:null;
  history.push({id:el.dataset.devId,before:old});
  if(history.length>100)history.shift();
  const r=instrument.getBoundingClientRect();
  const zoom=Number.parseFloat(getComputedStyle(instrument).zoom)||r.width/instrument.offsetWidth||1;
  gesture={el,kind,x:e.clientX,y:e.clientY,origin,zoom};
  status(kind==="size"?"Resizing "+label(el):"Moving "+label(el));
  e.preventDefault();e.stopPropagation();
 }
 instrument.addEventListener("pointerdown",e=>{
  if(e.button!==0 && e.pointerType==="mouse")return;
  const el=pick(e.target);
  if(!el){if(!$("sf-dev-multi").checked){selectedSet.clear();updateGroup()}selected=null;refresh();return}
  start(el,"move",e);
 },true);
 resize.addEventListener("pointerdown",e=>{if(selected)start(selected,"size",e)},true);
 document.addEventListener("pointermove",e=>{
  if(!gesture)return;
  e.preventDefault();
  const g=gesture,dx=(e.clientX-g.x)/g.zoom,dy=(e.clientY-g.y)/g.zoom;
  const result={...g.origin};
  if(g.kind==="size"){result.w=Math.max(16,g.origin.w+dx);result.h=Math.max(12,g.origin.h+dy)}
  else{result.x=g.origin.x+dx;result.y=g.origin.y+dy}
  result.x=snapValue(result.x);result.y=snapValue(result.y);
  apply(g.el,result);refresh();
 },true);
 for(const type of ["pointerup","pointercancel"])document.addEventListener(type,()=>{gesture=null},true);
 // The instrument's responsive layout can recalculate its panel locations on
 // orientation changes; reapply all user choices after that calculation.
 window.addEventListener("resize",()=>requestAnimationFrame(()=>{
  for(const [id,d] of [...changed]){
   const el=lookup.get(id);
   if(el)apply(el,d);
  }
  refresh();
 }));
 $("sf-dev-mode").onchange=()=>{selected=null;refresh();status("Selection mode: "+$("sf-dev-mode").selectedOptions[0].textContent)};
 $("sf-dev-undo").onclick=()=>{
  const entry=history.pop();if(!entry)return;
  if(entry.group){
   for(const {el,data} of entry.group){
    if(data)apply(el,data);else{["left","top","width","height","position"].forEach(p=>el.style.removeProperty(p));changed.delete(el.dataset.devId)}
   }
   refresh();status("Undid group alignment");return;
  }
  const el=lookup.get(entry.id);if(!el)return;
  if(entry.before){apply(el,entry.before)}
  else{["left","top","width","height","position"].forEach(p=>el.style.removeProperty(p));changed.delete(entry.id)}
  selected=el;refresh();status("Undid last edit");
 };
 document.addEventListener("keydown",e=>{
  if(!selected || !["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;
  if(e.target.closest?.("input,textarea,select,[contenteditable=true]"))return;
  e.preventDefault();e.stopPropagation();
  const step=e.shiftKey?10:1;
  const dx=e.key==="ArrowLeft"?-step:e.key==="ArrowRight"?step:0;
  const dy=e.key==="ArrowUp"?-step:e.key==="ArrowDown"?step:0;
  const targets=selectedSet.size>1?[...selectedSet]:[selected];
  history.push({group:targets.map(el=>({el,data:changed.has(el.dataset.devId)?{...changed.get(el.dataset.devId)}:null}))});
  if(history.length>100)history.shift();
  for(const el of targets){
   const d=snapshot(el);d.x+=dx;d.y+=dy;
   // Keyboard nudges remain exact, even with 10px snap enabled.
   apply(el,d);
  }
  refresh();status("Moved "+targets.length+" item(s) "+step+"px with arrow keys.");
 },true);
 function layoutJson(){
  const data={schema:"spectra12-layout-v1",model:"SPECTRA-12",
    coordinates:"logical pixels relative to element offset parent",created:new Date().toISOString(),
    elements:[...changed].map(([id,v])=>({id,name:label(lookup.get(id)),...v}))};
  return JSON.stringify(data,null,2);
 }
 let exported="";
 $("sf-dev-export").onclick=()=>{
  exported=layoutJson();
  $("sf-dev-json").value=exported;
  exportPanel.style.display="flex";
  $("sf-dev-json").focus();
  status("JSON ready for copying or download. Your layout is also saved locally in this browser.");

 };
 $("sf-dev-close").onclick=()=>{exportPanel.style.display="none"};
 exportPanel.addEventListener("pointerdown",e=>{if(e.target===exportPanel)exportPanel.style.display="none"});
 $("sf-dev-copy").onclick=async()=>{
  const text=$("sf-dev-json").value;
  try{
   if(!navigator.clipboard?.writeText)throw Error("Clipboard API unavailable");
   await navigator.clipboard.writeText(text);
   $("sf-dev-export-note").textContent="Copied. Paste the JSON into the ChatGPT conversation.";
  }catch(err){
   $("sf-dev-json").focus();$("sf-dev-json").select();
   $("sf-dev-export-note").textContent="Clipboard permission unavailable. JSON selected; press Ctrl+C (or long-press Copy).";
  }
 };
 $("sf-dev-download").onclick=()=>{
  const text=$("sf-dev-json").value;
  try{
   const blob=new Blob([text],{type:"application/json"});
   const url=URL.createObjectURL(blob);
   const a=document.createElement("a");a.href=url;a.download="spectra-12-layout-v8.json";
   a.style.display="none";document.body.append(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(url),10000);
   $("sf-dev-export-note").textContent="Download requested. If the browser blocks it, use Copy JSON above.";
  }catch(err){$("sf-dev-export-note").textContent="Download blocked: "+err.message+". Use Copy JSON instead.";}
 };
 $("sf-dev-import").onclick=()=>$("sf-dev-file").click();
 $("sf-dev-file").onchange=async e=>{
  const file=e.target.files?.[0];if(!file)return;
  try{
   const data=JSON.parse(await file.text());
   if(data.schema!=="spectra12-layout-v1"||!Array.isArray(data.elements)||data.elements.length>600)throw Error("Invalid SPECTRA layout JSON");
   let n=0;
   for(const entry of data.elements){
    const el=lookup.get(entry.id);if(!el)continue;
    if(!["x","y","w","h"].every(k=>Number.isFinite(entry[k])&&Math.abs(entry[k])<5000))continue;
    apply(el,entry);n++;
   }
   refresh();status("Imported "+n+" layout changes. Export again when ready.");
  }catch(err){status("Import failed: "+err.message)}
  e.target.value="";
 };
 $("sf-dev-reset").onclick=()=>{
  if(confirm("Reset local edits and reload the screenshot baseline?")){
   try{localStorage.removeItem(storageKey)}catch(_){}
   location.reload();
  }
 };
 status("Loaded latest 114 layout edits, with evenly spaced OSC buttons · "+elements.length+" selectable elements.");
},{once:true});
