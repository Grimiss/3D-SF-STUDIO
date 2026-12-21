// The same instrument iframe is kept mounted for both editor modes.
// A projective CSS transform maps its controls to the instrument face.
const immersive=(()=>{
 const live={
  microseq:{room:mikroRoom,frame:mikroFrame,open:openMikro,close:closeMikro,w:1440,h:660},
  synth:{room:shell,frame,open:openPoly,close:closePoly,w:1600,h:750},
  drums:{room:drumRoom,frame:drumFrame,open:openDrums,close:closeDrums,w:1440,h:730},
  sampler:{room:sampleRoom,frame:sampleFrame,open:openSampler,close:closeSampler,w:1440,h:760},
  fx:{room:labPlane,frame:labFrame,open:openLab,close:closeLab,w:1240,h:1840}
 };
 let active=null,entry=null,prevMatrix='';
 const style=document.createElement('style');style.textContent=`
 .immersiveSurface{position:fixed!important;inset:auto!important;left:0!important;top:0!important;z-index:5!important;transform-origin:0 0!important;overflow:hidden!important;box-shadow:0 0 2px #111;border-radius:3px}
 .immersiveSurface>nav{display:none!important}
 .immersiveSurface iframe{display:block;width:100%!important;height:100%!important;border:0}
 #immersiveTools{position:fixed;z-index:8;top:max(12px,env(safe-area-inset-top));right:max(12px,env(safe-area-inset-right));display:flex;gap:6px;align-items:center;padding:5px;border:1px solid #494b4e;background:#17191de8;border-radius:7px;box-shadow:0 2px 12px #0005}
 #immersiveTools[hidden]{display:none}
 #immersiveTools button{min-height:36px;font-size:13px;padding:7px 12px}
 `;document.head.append(style);
 const tools=document.createElement('div');tools.id='immersiveTools';tools.hidden=true;
 tools.innerHTML='<button id="immersiveReturn" type="button">‹ Central station</button><button id="immersive2D" type="button" aria-label="Open full 2D instrument editor">2D</button>';
 document.body.append(tools);
 function central(){go(views.findIndex(v=>v[1]==='central'))}
 function face(id){
  if(id==='fx')return labTexture;
  const panels=scene.filter(o=>o.image===id&&!o.hidden&&!o.decoration);
  if(panels.length===1)return panels[0];
  const upper=panels.find(o=>o.from===0),lower=panels.find(o=>o.to===1);
  if(!upper||!lower)return null;
  // The keyboard and upper panel meet at a hinge. Use the outer four
  // corners so the original instrument can remain a single live editor.
  return {p:[upper.p[0],upper.p[1],lower.p[2]],fourth:lower.p[1].map((v,i)=>v+lower.p[2][i]-lower.p[0][i])};
 }
 function quadMatrix([a,b,c,d],w,h){
  const [x0,y0]=a,[x1,y1]=b,[x2,y2]=c,[x3,y3]=d;
  const dx1=x1-x2,dx2=x3-x2,dx3=x0-x1+x2-x3,dy1=y1-y2,dy2=y3-y2,dy3=y0-y1+y2-y3;
  const det=dx1*dy2-dx2*dy1;if(Math.abs(det)<1e-6)return null;
  const g=(dx3*dy2-dx2*dy3)/det,j=(dx1*dy3-dx3*dy1)/det;
  if(Math.min(1,1+g,1+j,1+g+j)<.08)return null;
  return [(x1-x0+g*x1)/w,(y1-y0+g*y1)/w,0,g/w,(x3-x0+j*x3)/h,(y3-y0+j*y3)/h,0,j/h,0,0,1,0,x0,y0,0,1];
 }
 function fxLayout(on){
  const doc=labFrame.contentDocument;if(!doc?.head)return;
  let css=doc.getElementById('sfImmersiveRack');
  if(on&&!css){
   css=doc.createElement('style');css.id='sfImmersiveRack';
   css.textContent=`
    #sfInsertRackDialog.sfi-rack:not(.sfi-single){position:fixed!important;inset:0!important;width:100%!important;height:100%!important;max-height:none!important;margin:0!important;padding:9px!important;display:flex;flex-direction:column;overflow:auto!important}
    #sfInsertRackDialog.sfi-rack:not(.sfi-single) #sfi-slots:not(:has(.sfi-slot[data-detail])){display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;grid-template-rows:repeat(2,minmax(0,1fr))!important;grid-auto-flow:row!important;gap:8px!important;flex:1;min-height:0;overflow:auto!important}
    #sfInsertRackDialog.sfi-rack:not(.sfi-single) .sfi-slot{min-height:0!important;height:100%!important;overflow:auto!important}
   `;doc.head.append(css)
  }
  if(css)css.disabled=!on;
 }
 function present(){
  if(!entry)return;
  const o=face(active);if(!o)return;
  const p=o.p,br=o.fourth||p[1].map((v,i)=>v+p[2][i]-p[0][i]);
  const pts=[p[0],p[1],br,p[2]].map(view),r=cv.getBoundingClientRect();
  const close=pts.every(v=>v[2]>.12)&&faceVisible(pts.slice(0,3));
  if(!close||editMode){entry.room.style.visibility='hidden';return}
  const q=pts.map(v=>{const [x,y]=project(v);return [x+r.left,y+r.top]});
  const m=quadMatrix(q,entry.w,entry.h);
  if(!m||q.some(([x,y])=>!Number.isFinite(x+y))){entry.room.style.visibility='hidden';return}
  const width=Math.max(...q.map(a=>a[0]))-Math.min(...q.map(a=>a[0]));
  const height=Math.max(...q.map(a=>a[1]))-Math.min(...q.map(a=>a[1]));
  const settled=Math.abs(yaw-targetYaw)+Math.abs(pitch-targetPitch)+camera.reduce((n,v,i)=>n+Math.abs(v-targetCamera[i]),0)<.30;
  if(!settled||width<120||height<100){entry.room.style.visibility='hidden';return}
  const matrix='matrix3d('+m.join(',')+')';
  if(matrix!==prevMatrix||entry.room.style.transform!==matrix){entry.room.style.transform=matrix;prevMatrix=matrix}
  entry.room.style.visibility='visible';
 }
 function enter(id){
  active=id;tools.hidden=false;entry=live[id]||null;prevMatrix='';
  if(!entry)return;
  entry.open();
  entry.room.classList.add('immersiveSurface');
  Object.assign(entry.room.style,{width:entry.w+'px',height:entry.h+'px',visibility:'hidden',opacity:'1'});
  if(id==='fx')fxLayout(true);
  present();
 }
 function exit(close=true){
  if(!active)return;
  const old=entry,id=active;active=null;entry=null;tools.hidden=true;
  if(!old)return;
  old.room.classList.remove('immersiveSurface');
  for(const name of ['width','height','visibility','transform','opacity'])old.room.style.removeProperty(name);
  if(id==='fx'){
   Object.assign(labPlane.style,{width:'1540px',height:'950px'});
   fxLayout(false);
  }
  if(close||id==='fx') {
   if(close)old.close();
   if(id==='fx')positionLab();
  }
 }
 function full(id=active){
  exit(false);
  openPanel(id);
 }
 tools.querySelector('#immersiveReturn').onclick=()=>{exit(true);central()};
 tools.querySelector('#immersive2D').onclick=()=>full();
 document.addEventListener('keydown',e=>{if(active&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();exit(true);central()}},true);
 return {enter,exit,full,quadMatrix,get active(){return active},
  update(){
   if(!active)return;
   if(currentPanel!==active&&currentPanel!==null){exit(true);return}
   if(entry&&(active==='fx'?!labFull:!entry.room.classList.contains('open'))){exit(true);central();return}
   if(active==='fx')fxLayout(true);
   present()
  }
 };
})();
