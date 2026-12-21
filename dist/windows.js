// Shared window chrome for the studio and same-origin live instrument editors.
// Close is a presentation action; it does not stop transport or dispose engines.
(()=>{
 const installed=new WeakSet();
 const css=`
 .sf-window-close{box-sizing:border-box!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;min-width:36px!important;min-height:36px!important;width:36px!important;height:36px!important;padding:0!important;font:24px/1 system-ui!important;color:#eee!important;background:#292b31!important;border:1px solid #62636b!important;border-radius:6px!important;cursor:pointer!important;touch-action:manipulation}
 .sf-window-close:focus-visible{outline:2px solid #e8ba87;outline-offset:2px}
 .sf-window-close-row{position:sticky;top:0;z-index:10000;height:0;display:flex;justify-content:flex-end;pointer-events:none}
 .sf-window-close-row>button{pointer-events:auto}
 dialog:has(>.sf-window-close-row)>h2:first-of-type,dialog:has(>.sf-window-close-row)>h3:first-of-type{padding-right:44px}
 `;
 function make(doc,close,label='Close window'){
  const b=doc.createElement('button');b.type='button';b.className='sf-window-close';b.textContent='×';b.setAttribute('aria-label',label);b.title=label;b.onclick=e=>{e.preventDefault();e.stopPropagation();close()};return b
 }
 function addClose(d,close){
  if(d.querySelector(':scope > .sf-window-close-row'))return;
  const row=d.ownerDocument.createElement('div');row.className='sf-window-close-row';
  row.append(make(d.ownerDocument,close));d.prepend(row)
 }
 function outside(el,e){const r=el.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom}
 function install(doc){
  if(!doc?.documentElement||installed.has(doc))return;installed.add(doc);
  const style=doc.createElement('style');style.textContent=css;doc.head?.append(style);
  // Respect existing close/cleanup handlers for dialogs, including close events.
  function enhance(){
   for(const d of doc.querySelectorAll('dialog[open]')){
    if(d.id==='mc16'||d.id==='sfPedalDialog')continue; // existing dedicated top-right X
    addClose(d,()=>d.close())
   }
   for(const frame of doc.querySelectorAll('iframe'))if(!frame.dataset.sfWindowsBound){
    frame.dataset.sfWindowsBound='1';
    const bind=()=>{try{install(frame.contentDocument)}catch{}};
    frame.addEventListener('load',bind);bind()
   }
  }
  let down=null;
  doc.addEventListener('pointerdown',e=>{
   const dialogs=[...doc.querySelectorAll('dialog[open]')];
   const native=dialogs.find(d=>e.target===d&&outside(d,e));
   const floating=dialogs.reverse().find(d=>!d.matches(':modal')&&!d.contains(e.target));
   down=native||(!e.target.closest?.('dialog[open]')&&floating)||null
  },true);
  doc.addEventListener('click',e=>{
   if(down?.open&&(!down.contains(e.target)||e.target===down&&outside(down,e))){
    down.close();e.preventDefault();e.stopPropagation();down=null;return
   }
   down=null
  },true);
  new MutationObserver(records=>{if(records.some(r=>r.attributeName==='open'||r.type==='childList'&&[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches('dialog,iframe')||n.querySelector('dialog,iframe')))))enhance()}).observe(doc.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
  enhance()
 }
 install(document);
 const q=id=>document.getElementById(id);
 // Top-level floating control panels, including the two confirmation shades.
 const floating=[
  ['lights','closeLights',['lightBtn']],['listen','closeFX',['fxOpen']],['sleigh','bellClose',[]]
 ];
 for(const [id,close] of floating){const b=q(close);b?.classList.add('sf-window-close');if(b)b.textContent='×'}
 const shades=[['assignDlg','assignCancel'],['exitDlg','cancelExit']];
 for(const [id,cancel] of shades){
  const shade=q(id),card=shade.querySelector('.dialogCard');addClose(card,()=>q(cancel).click());
  shade.addEventListener('click',e=>{if(e.target===shade)q(cancel).click()})
 }
 let priorFloating=[],priorImmersive=null,priorLab=false,priorCanvasInside=false,priorPoint=null;
 document.addEventListener('pointerdown',e=>{
  priorFloating=floating.filter(([id])=>!q(id).hidden).map(([id])=>id);priorImmersive=immersive.active;priorLab=labFull;priorCanvasInside=false;priorPoint=[e.clientX,e.clientY];
  // Native 3D surfaces (especially the mixer) are canvas controls, not
  // iframes. Do not treat their controls or faceplate as an outside click.
  if(priorImmersive&&e.target===cv){
   const [x,y]=pointerXY(e),ref=referenceHit(x,y),control=controlHit(x,y),unit=unitHit(x,y);
   priorCanvasInside=ref?.panel===priorImmersive||control?.panel===priorImmersive;
   if(!priorCanvasInside&&!ref){
    if(priorImmersive==='mix'){
     // The desk's bounding box includes empty space above and beside its sloping face.
     priorCanvasInside=gear.find(g=>g.id==='mix')?.items.some(o=>{
      if(o.hidden||o.stand||o.p.length<3)return false;
      const p=clip(o.p.map(view));return p.length>=3&&insideQuad(x,y,p.map(project));
     });
    }else priorCanvasInside=unit?.panel===priorImmersive;
   }
  }
 },true);
 document.addEventListener('click',e=>{
  for(const [id,close,exempt] of floating){const target=q(id);if(priorFloating.includes(id)&&!target.hidden&&!target.contains(e.target)&&!exempt.some(x=>q(x)?.contains(e.target))&&!(id==='listen'&&e.target===cv&&listenHit(...pointerXY(e))))q(close).click()}
 },true);
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||document.querySelector('dialog[open]'))return;
  for(const [id,close] of [...shades,...floating])if(!q(id).hidden){q(close).click();e.preventDefault();e.stopImmediatePropagation();return}
 },true);
 // Full-screen editors have no outside area; X is always provided in the nav.
 for(const [id,close] of [['polyRoom',closePoly],['drumRoom',closeDrums],['sampleRoom',closeSampler],['mikroRoom',closeMikro]]){
  const room=q(id),nav=room.querySelector('nav');nav.append(make(document,close,'Close instrument editor'));
 }
 const closePanelButton=q('closePanel');closePanelButton.textContent='×';closePanelButton.classList.add('sf-window-close');closePanelButton.setAttribute('aria-label','Close instrument panel');
 q('immersiveTools').append(make(document,()=>q('immersiveReturn').click(),'Close instrument view'));
 // FX Lab full editor is a letterboxed frame; tapping its surround closes it.
 const fxClose=make(document,closeLab,'Close FX Lab');fxClose.id='sfFxFullClose';document.body.append(fxClose);
 const updateFX=()=>{fxClose.hidden=!labFull||immersive.active==='fx';requestAnimationFrame(updateFX)};updateFX();
 document.addEventListener('click',e=>{
  if(priorLab&&labFull&&immersive.active!=='fx'&&!labPlane.contains(e.target)&&!fxClose.contains(e.target)&&e.target===cv)closeLab()
 },true);
 // An immersive editor occupies its instrument face, not the entire room.
 document.addEventListener('click',e=>{if(priorImmersive&&immersive.active===priorImmersive&&e.target===cv&&!priorCanvasInside&&priorPoint&&Math.hypot(e.clientX-priorPoint[0],e.clientY-priorPoint[1])<7){q('immersiveReturn').click()}},true);
})();
