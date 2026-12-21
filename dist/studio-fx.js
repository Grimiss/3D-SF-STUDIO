const labFrame=document.createElement('iframe');
labFrame.title='Sound Factory FX Lab';
// The editor stays in one fixed viewport. The room only ever sees a WebGL texture.
const labPlane=document.createElement('div');
labPlane.style.cssText='position:absolute;left:0;top:0;width:1540px;height:950px;transform-origin:0 0;opacity:0;pointer-events:none;z-index:100';
labFrame.style.cssText='display:block;width:100%;height:100%;border:0;background:#27282a';
labPlane.inert=true;labPlane.append(labFrame);cv.after(labPlane);
let labFull=false,labRack,labActive=false;
function positionLab(){
 const k=Math.min(W/1540,H/950);
 labPlane.style.transform='translate('+(W-1540*k)/2+'px,'+(H-950*k)/2+'px) scale('+k+')';
 labPlane.style.opacity=labFull?'1':'0';
 labPlane.style.pointerEvents=labFull?'auto':'none';
 labPlane.inert=!labFull;
}
window.addEventListener('resize',()=>requestAnimationFrame(positionLab));
const rackCanvas=()=>{const el=document.createElement('canvas');el.width=800;el.height=1760;return el};
const labBase=rackCanvas();
let captureSerial=0,captureTimer,scopeCopies=[];
function paintCase(slots){
 const sheet=rackCanvas(),c=sheet.getContext('2d');
 function rect(x,y,w,h,r,fill){c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
 const metal=c.createLinearGradient(0,0,800,400);
 ['#434447','#292a2d','#1b1c1e','#36373a'].forEach((col,i)=>metal.addColorStop(i/3,col));
 rect(0,0,800,1760,0,'#141517');rect(3,3,794,1754,16,metal);
 c.textAlign='center';c.font='900 54px Arial,sans-serif';c.fillStyle='#fff0cc';
 c.shadowColor='#ffad55';c.shadowBlur=22;c.fillText('FX LAB',400,88);c.shadowBlur=7;c.fillText('FX LAB',400,88);c.shadowBlur=0;
 for(const x of [72,584])for(let n=0;n<12;n++)rect(x+n*13,55,7,26,2,'#101113');
 for(const x of [22,778])for(const y of [23,1737]){rect(x-9,y-9,18,18,9,'#111');rect(x-6,y-6,12,12,6,'#65666a');rect(x-5,y-1,10,2,1,'#141415')}
 for(let j=0;j<4;j++){
  const x=30+j%2*380,y=130+Math.floor(j/2)*798,s=slots[j];
  rect(x-6,y-6,372,792,11,'#101113');rect(x,y,360,780,7,'#242527');
  c.textAlign='left';c.fillStyle='#efebdc';c.font='bold 17px Arial';c.fillText('FX '+(j+1),x+9,y+26);
  rect(x+58,y+5,238,30,4,'#101113');c.font='bold 14px Arial';
  c.fillStyle='#e3ded2';c.fillText(s?.algorithm||'EMPTY',x+66,y+25,224);
  c.fillStyle=s?.enabled?'#ffd18c':'#aaa';c.fillText(s?.enabled?'ON':'OFF',x+307,y+25);
 }
 return sheet
}
// Reproduce the actual faceplate DOM, including the native control settings.
// Canvas contents are composited separately so they can animate without reflow.
async function faceImage(doc,w,h){
 const root=doc.body.cloneNode(true);
 root.querySelectorAll('script,iframe,link,object,embed').forEach(n=>n.remove());
 root.querySelectorAll('input').forEach((n,i)=>n.setAttribute('value',doc.body.querySelectorAll('input')[i].value));
 const styles=[...doc.head.querySelectorAll('style')].map(n=>n.outerHTML).join('');
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><foreignObject width="100%" height="100%"><html xmlns="http://www.w3.org/1999/xhtml"><head>'+styles+'</head>'+new XMLSerializer().serializeToString(root)+'</html></foreignObject></svg>';
 const image=new Image();image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
 await image.decode();
 const test=document.createElement('canvas');test.width=64;test.height=128;
 const t=test.getContext('2d');t.drawImage(image,0,0,64,128);
 const data=t.getImageData(0,0,64,128).data;
 let lit=0;for(let i=0;i<data.length;i+=4)if(data[i]+data[i+1]+data[i+2]>270)lit++;
 if(lit<30)throw Error('Incomplete face');
 return image
}
// Canvas-only fallback for browsers that restrict SVG foreignObject readback.
function drawFaceDOM(c,doc){
 const win=doc.defaultView;
 for(const el of doc.body.querySelectorAll('*')){
  const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;
  const st=win.getComputedStyle(el),radius=Math.min(r.height/2,parseFloat(st.borderRadius)||0);
  c.beginPath();c.roundRect(r.x,r.y,r.width,r.height,radius);
  c.fillStyle=st.backgroundColor;c.fill();
  if(parseFloat(st.borderTopWidth)){c.strokeStyle=st.borderTopColor;c.stroke()}
  if(!el.children.length&&el.textContent.trim()){
   c.textAlign='center';c.textBaseline='middle';c.fillStyle=st.color;c.font=st.fontWeight+' '+st.fontSize+' Arial';
   c.fillText(el.textContent.trim(),r.x+r.width/2,r.y+r.height/2,r.width)
  }
 }
}
function updateRackScopes(ambient=false){
 const c=labTexture.pic.getContext('2d');
 c.drawImage(labBase,0,0);
 for(const {canvas,x,y,w,h} of scopeCopies){
  if(!canvas.isConnected||!canvas.width||!canvas.height)continue;
  c.drawImage(canvas,x,y,w,h)
 }
 labTexture.revision++;if(ambient)studioGraphics.markAmbient();else dirty=true
}
async function captureRack(epoch){
 if(!labRack||labFull||epoch!==captureSerial)return;
 const slots=labRack.getState().tracks[0].slots;
 const panes=[...labFrame.contentDocument.querySelectorAll('#sfi-slots>.sfi-slot')];
 if(panes.length!==4)return;
 const next=paintCase(slots),c=next.getContext('2d'),copies=[];
 for(const [j,pane] of panes.entries()){
  const frame=pane.querySelector('iframe');
  if(!frame){if(slots[j]?.algorithm)return;continue}
  const doc=frame.contentDocument,w=frame.clientWidth,h=frame.clientHeight;
  const scope=doc?.querySelector('#scope');
  if(!doc?.body||!w||!h||!scope||!scope.width||!scope.height)return;
  const x=30+j%2*380,y=170+Math.floor(j/2)*798;
  const r=scope.getBoundingClientRect();if(!r.width||!r.height)return;
  c.save();c.translate(x,y);c.scale(360/w,740/h);c.beginPath();c.rect(0,0,w,h);c.clip();
  try{const img=await faceImage(doc,w,h);c.drawImage(img,0,0,w,h)}
  catch{drawFaceDOM(c,doc)}
  c.restore();
  copies.push({canvas:scope,x:x+r.left*360/w,y:y+r.top*740/h,w:r.width*360/w,h:r.height*740/h})
 }
 if(epoch!==captureSerial||labFull)return;
 labBase.getContext('2d').drawImage(next,0,0);scopeCopies=copies;updateRackScopes()
}
function queueRackCapture(){
 const epoch=++captureSerial;clearTimeout(captureTimer);
 if(!labFull)captureTimer=setTimeout(()=>captureRack(epoch).catch(console.warn),140);
}
labBase.getContext('2d').drawImage(paintCase(['MULTI-DELAY','DELOMETER','CHORUS','FLANGER'].map(algorithm=>({algorithm}))),0,0);
updateRackScopes();
setInterval(()=>{
 if(!labFull&&!document.hidden&&studioGraphics.ambientAllowed()&&scopeCopies.length&&visiblePanel(labTexture.p.map(view)).length>=3){
  const pts=labTexture.p.map(view);
  if(pts.every(p=>p[2]>.1)&&pts.map(project).some(([x,y])=>x>=0&&x<=W&&y>=0&&y<=H))updateRackScopes(true)
 }
},150);
function switchLab(state){
 const active=state.tracks[0].mode!==0&&state.tracks[0].slots.some(s=>s?.algorithm&&s.enabled);
 if(!labRack||active===labActive)return;
 if(active){echo.disconnect(wet);labRack.output.connect(wet)}
 else{labRack.output.disconnect(wet);echo.connect(wet)}
 labActive=active;updateStrip();
}
function openLab(){
 window.midiFocus?.select("fx");
 bootAudio();labFull=true;clearTimeout(captureTimer);captureSerial++;positionLab();labFrame.focus();
}
function closeLab(){
 labFull=false;queueRackCapture();positionLab();cv.focus();
}
async function loadLab(){
 const d=labFrame.contentDocument,f=labFrame.contentWindow;
 d.addEventListener('load',e=>{if(e.target.tagName==='IFRAME')queueRackCapture()},true);
 d.body.innerHTML='<div style="padding:30px;color:#edcf98">FX LAB · Loading…</div>';
 const names='track-character tape-dsp oscillifilter-dsp delometer-engine fxlab-phase1 fx-arch02-library fx-inserts-stage1 sf-fx-legacy sf-fx-lab fx-scope-art fx-inserts-stage1-ui'.split(' ').map(n=>n+'.js');
 names.push('fx-inserts-stage1.css','fxlab-ce2-chorus-worklet.js','fxlab-vintage-phase-flange-worklet.js','dream-dattorro-worklet.js','mikroseq-fx-worklet.js','texture-effects-worklet.js');
 const panels=["fx-multidelay-v14.html","fx-v14-face-1-0.html","fx-v14-face-2-0.html","fx-v14-face-3-0.html","fx-v14-face-4-0.html","fx-v14-face-5-0.html","fx-v14-face-7-1.html","fx-v14-face-6-1.html","fx-v14-face-6-2.html","fx-v14-face-6-3.html","fx-v14-face-7-0.html","fx-v14-face-8-0.html","fx-v14-face-8-1.html","fx-v14-face-8-2.html","fx-v14-face-8-3.html","fx-v14-face-8-4.html","fx-multidelay-v14.js","fx-v14-error.js","fx-v14-common.js","fx-v14-host.js","fx-v14-face-1-0.js","fx-v14-face-2-0.js","fx-v14-face-3-0.js","fx-v14-face-4-0.js","fx-v14-face-5-0.js","fx-v14-face-7-1.js","fx-v14-face-6-1.js","fx-v14-face-6-2.js","fx-v14-face-6-3.js","fx-v14-face-7-0.js","fx-v14-face-8-0.js","fx-v14-face-8-1.js","fx-v14-face-8-2.js","fx-v14-face-8-3.js","fx-v14-face-8-4.js"];
 async function read(root,signal){
  return Object.fromEntries(await Promise.all((signal?names.concat(panels):names).map(async n=>{
   const r=await fetch(root+n,{signal});if(!r.ok)throw Error(n);return [n,await r.text()]
  })));
 }
 let files;
 try{
  const signal=AbortSignal.timeout(5500);
  const {sha}=await (await fetch('https://api.github.com/repos/Grimiss/SF_FX_LAB/commits/HEAD',{signal,cache:'no-cache'})).json();
  if(!/^[a-f0-9]{40}$/.test(sha))throw Error('Missing revision');
  files=await read('https://raw.githubusercontent.com/Grimiss/SF_FX_LAB/'+sha+'/',signal);
  labFrame.dataset.revision=sha;
 }catch{files=await read('fx/');labFrame.dataset.revision='bundled'}
 const base=d.createElement('base');base.href=new URL('fx/',location.href);d.head.append(base);
 // Every nested editor must run in this origin to access its slot bridge.
 const ui='fx-inserts-stage1-ui.js';
 files[ui]=files[ui].replace('Assets/scope-icons/reel.png','Assets/scope-icons/ga-reel.webp');
 if(files['fx-v14-host.js']){
  const docs={};
  for(const name of panels.filter(n=>n.endsWith('.html'))){
   docs[name]=files[name].replace(/<script src="([^"?]+)(?:\?[^"]*)?"><\/script>/g,(_,src)=>{
    const code=files[src].replace(/logo\.src = 'data:image\/png;base64,[^']+'/, "logo.src = '"+base.href+"Assets/scope-icons/ga-reel.webp'").replace('drawImage(logo,58,28,502,502,','drawImage(logo,');
    return '<script>'+code+'<\/script>';
   });
  }
  f.studioPanels=docs;
  files[ui]=files[ui].replace(/frame\.src=(panel===0\?[^;]+);/, "frame.srcdoc=window.studioPanels[($1).split('?')[0]];");
 }
 const css=d.createElement('style');css.textContent=files['fx-inserts-stage1.css']+`
 *{box-sizing:border-box}body{margin:0;background:#191a1c;color:#deddd6;font:14px system-ui}
`;d.head.append(css);
 const inject=n=>{
  const script=d.createElement('script');
  script.textContent=files[n].replace(/addModule\('([^']+worklet.js)'\)/g,(_,name)=>"addModule('"+URL.createObjectURL(new Blob([files[name]],{type:'text/javascript'}))+"')");
  d.body.append(script)
 };
 names.slice(0,10).forEach(inject);
 const key='sf-studio-fx-lab-1';
 let state;try{state=JSON.parse(localStorage.getItem(key))}catch{}
 state??={tracks:[{mode:2,slots:['MULTI-DELAY','DELOMETER','CHORUS','FLANGER'].map(algorithm=>({algorithm,enabled:false}))}]};
 const ctx=audio||bootAudio();
 labRack=await f.SoundFactoryFXLab.create(ctx,{state,onState:s=>{switchLab(s);if(!labFull)queueRackCapture();try{localStorage.setItem(key,JSON.stringify(s))}catch{}}});
 sendBus.connect(labRack.input);switchLab(labRack.getState());
 f.SoundFactoryInsertState={read:()=>labRack.controller.getState(),init:async()=>labRack.controller};
 d.body.firstElementChild.remove();inject(names[10]);await f.SoundFactoryInsertUI.open(0);
 d.querySelector('#sfi-close').addEventListener('click',()=>{d.querySelector('#sfInsertRackDialog').hidden=false;closeLab()});
 f.addEventListener('keydown',e=>{if(e.key==='Escape')closeLab()});
 positionLab();queueRackCapture();
}
positionLab();
loadLab().catch(e=>{console.error(e);labFrame.contentDocument.body.innerHTML='<p style="color:white">FX Lab unavailable. Reload to retry.</p>'});
