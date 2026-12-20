(()=>{
 const top=document.querySelector('body>header'),bottom=document.querySelector('body>footer');
 const bars=[top,bottom];
 let active,timer,swipe,held;
 function hide(){
  clearTimeout(timer);timer=null;
  active?.classList.remove('revealed');
  active=null;
 }
 function show(bar){
  if(active!==bar)hide();
  clearTimeout(timer);timer=null;
  active=bar;
  bar.classList.add('revealed');
 }
 function later(delay){
  clearTimeout(timer);timer=null;
  timer=setTimeout(()=>{timer=null;
   if(!held&&!active?.matches(':has(:focus-visible)')&&!(CSS.supports('selector(select:open)')&&active?.querySelector('select:open')))hide();
  },delay);
 }
 const edge=(y,range)=>y<=range?top:y>=innerHeight-range?bottom:null;
 const overBar=e=>bars.find(b=>b.contains(e.target));
 const stage=e=>e.target===cv||e.target===cv.parentElement;
 document.addEventListener('pointermove',e=>{
  if(swipe?.id===e.pointerId){
   const distance=(e.clientY-swipe.y)*(swipe.bar===top?1:-1);
   if(distance>=24&&distance>Math.abs(e.clientX-swipe.x))show(swipe.bar);
   e.stopImmediatePropagation();return;
  }
  if(e.pointerType!=='mouse'||e.buttons||held||labFull)return;
  const bar=overBar(e)||(stage(e)&&edge(e.clientY,12));
  if(bar)show(bar);
  else if(active&&!timer)later(230);
 },true);
 document.addEventListener('pointerdown',e=>{
  if(labFull)return;
  const bar=overBar(e);
  if(bar){held=e.pointerId;show(bar);return}
  if(active)hide();
  const from=stage(e)&&edge(e.clientY,32);
  if(from&&e.pointerType!=='mouse'&&e.isPrimary){
   swipe={id:e.pointerId,x:e.clientX,y:e.clientY,bar:from};
   e.target.setPointerCapture(e.pointerId);
   e.preventDefault();e.stopImmediatePropagation();
  }
 },true);
 function end(e){
  if(swipe?.id===e.pointerId){swipe=null;e.stopImmediatePropagation();if(active)later(4300)}
  if(held===e.pointerId){held=null;if(e.pointerType!=='mouse')later(4300);else if(!overBar(e))later(230)}
 }
 for(const type of ['pointerup','pointercancel'])document.addEventListener(type,end,true);
 for(const bar of bars){
  bar.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))show(bar)});
  bar.addEventListener('focusout',()=>{if(bar===active)later(350)});
  bar.addEventListener('change',()=>{if(bar===active&&!held)later(3000)});
  bar.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&bar===active&&!held)later(230)});
  bar.addEventListener('keydown',e=>{if(e.key==='Escape'){e.target.blur();hide()}});
 }
 window.addEventListener('blur',()=>{swipe=null;held=null;hide()});
 document.documentElement.classList.add('edgeMenus');
 window.dispatchEvent(new Event('resize'));
})();
