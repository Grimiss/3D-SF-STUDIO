(()=>{
 const top=document.querySelector('body>header'),bottom=document.querySelector('body>footer');
 const bars=[top,bottom], blocked=new Set();
 let swipe;
 function hide(bar){bar.classList.remove('revealed');blocked.add(bar)}
 function show(bar){if(!blocked.has(bar))bar.classList.add('revealed')}
 const edge=(y,range)=>y<=range?top:y>=innerHeight-range?bottom:null;
 const overBar=e=>bars.find(b=>b.contains(e.target));
 const stage=e=>e.target===cv||e.target===cv.parentElement;
 document.addEventListener('pointermove',e=>{
  if(swipe?.id===e.pointerId){
   const distance=(e.clientY-swipe.y)*(swipe.bar===top?1:-1);
   if(distance>=24&&distance>Math.abs(e.clientX-swipe.x))show(swipe.bar);
   e.stopImmediatePropagation();return;
  }
  if(e.pointerType!=='mouse'||e.buttons||labFull)return;
  const bar=overBar(e)||(stage(e)&&edge(e.clientY,12));
  for(const b of bars)if(b!==bar)blocked.delete(b);
  if(bar)show(bar);
 },true);
 document.addEventListener('pointerdown',e=>{
  if(labFull)return;
  const bar=overBar(e);if(bar)return;
  const from=stage(e)&&edge(e.clientY,32);
  if(from&&e.pointerType!=='mouse'&&e.isPrimary){
   blocked.delete(from);swipe={id:e.pointerId,x:e.clientX,y:e.clientY,bar:from};
   e.target.setPointerCapture(e.pointerId);e.preventDefault();e.stopImmediatePropagation();
  }
 },true);
 function end(e){if(swipe?.id===e.pointerId){swipe=null;e.stopImmediatePropagation()}}
 for(const type of ['pointerup','pointercancel'])document.addEventListener(type,end,true);
 for(const bar of bars){
  const b=document.createElement('button');b.type='button';b.className='edgeClose';b.textContent='×';b.setAttribute('aria-label','Close '+(bar===top?'top':'bottom')+' menu');
  b.onclick=()=>{b.blur();hide(bar)};bar.append(b);
  bar.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible')){blocked.delete(bar);show(bar)}});
  bar.addEventListener('keydown',e=>{if(e.key==='Escape'){e.target.blur();hide(bar)}});
 }
 window.addEventListener('blur',()=>{swipe=null});
 new ResizeObserver(()=>document.documentElement.style.setProperty('--sf-menu-height',top.offsetHeight+'px')).observe(top);
 document.documentElement.classList.add('edgeMenus');
 window.dispatchEvent(new Event('resize'));
})();
