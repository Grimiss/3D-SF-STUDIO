const labFrame=document.createElement('iframe');
labFrame.title='Sound Factory FX Lab';
// The editor stays in one fixed viewport. The room only ever sees a WebGL texture.
const labPlane=document.createElement('div');
labPlane.style.cssText='position:absolute;left:0;top:0;width:1540px;height:950px;transform-origin:0 0;opacity:0;pointer-events:none;z-index:100';
labFrame.style.cssText='display:block;width:100%;height:100%;border:0;background:#27282a';
labPlane.inert=true;labPlane.append(labFrame);cv.after(labPlane);
let labFull=false,labRack,labActive=false;
function positionLab(){
 if(!labPlane.classList.contains('immersiveSurface')){labPlane.style.width=labFull?'1540px':'1240px';labPlane.style.height=labFull?'950px':'1840px'}
 const k=Math.min(W/1540,H/950);
 labPlane.style.transform='translate('+(W-1540*k)/2+'px,'+(H-950*k)/2+'px) scale('+k+')';
 labPlane.style.opacity=labFull?'1':'0';
 labPlane.style.pointerEvents=labFull?'auto':'none';
 labPlane.inert=!labFull;
}
window.addEventListener('resize',()=>requestAnimationFrame(positionLab));
const rackCanvas=()=>{const el=document.createElement('canvas');el.width=1200;el.height=1760;return el};
const labBase=rackCanvas();
let captureSerial=0,captureTimer,scopeCopies=[];
function paintCase(slots){
 const sheet=rackCanvas(),c=sheet.getContext('2d');
 function rect(x,y,w,h,r,fill){c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
 const metal=c.createLinearGradient(0,0,1200,400);
 ['#434447','#292a2d','#1b1c1e','#36373a'].forEach((col,i)=>metal.addColorStop(i/3,col));
 rect(0,0,1200,1760,0,'#141517');rect(3,3,1194,1754,16,metal);
 c.textAlign='center';c.font='900 54px Arial,sans-serif';c.fillStyle='#fff0cc';
 c.shadowColor='#ffad55';c.shadowBlur=22;c.fillText('FX LAB',600,88);c.shadowBlur=7;c.fillText('FX LAB',600,88);c.shadowBlur=0;
 for(const x of [72,984])for(let n=0;n<12;n++)rect(x+n*13,55,7,26,2,'#101113');
 for(const x of [22,1178])for(const y of [23,1737]){rect(x-9,y-9,18,18,9,'#111');rect(x-6,y-6,12,12,6,'#65666a');rect(x-5,y-1,10,2,1,'#141415')}
 for(let j=0;j<4;j++){
  const x=30+j%2*580,y=130+Math.floor(j/2)*798,s=slots[j];
  rect(x-6,y-6,572,792,11,'#101113');rect(x,y,560,780,7,'#242527');
  c.textAlign='left';c.fillStyle='#efebdc';c.font='bold 17px Arial';c.fillText('FX '+(j+1),x+9,y+26);
  rect(x+58,y+5,438,30,4,'#101113');c.font='bold 14px Arial';
  c.fillStyle='#e3ded2';c.fillText(s?.algorithm||'EMPTY',x+66,y+25,424);
  c.fillStyle=s?.enabled?'#ffd18c':'#aaa';c.fillText(s?.enabled?'ON':'OFF',x+507,y+25);
 }
 return sheet
}
// Keep each live V14 face and its existing bridge mounted. Move only the
// existing screen and the two native sliders into the performance surface.
function simplifyFace(frame){
 const doc=frame?.contentDocument, scope=doc?.querySelector('#scope'), speed=doc?.querySelector('#speed'),soften=doc?.querySelector('#soften');
 if(!scope||!speed||!soften||doc.getElementById('sf-performance'))return;
 const w=doc.defaultView;if(!w._sfFrameThrottle){w._sfFrameThrottle=true;
  const raf=w.requestAnimationFrame.bind(w),cancel=w.cancelAnimationFrame.bind(w),pending=new Map();let seq=0;
  w.requestAnimationFrame=cb=>{const id=++seq,run=()=>{const r=raf(t=>{pending.delete(id);cb(t)});pending.set(id,[false,r])};
   const delay=labFull?0:window.sfPerformance.scopeVisible()?80:250;if(delay){const t=w.setTimeout(run,delay);pending.set(id,[true,t])}else run();return id;};
  w.cancelAnimationFrame=id=>{const p=pending.get(id);if(p){p[0]?w.clearTimeout(p[1]):cancel(p[1]);pending.delete(id)}else cancel(id)};
 }
 const root=doc.body.firstElementChild,screen=scope.closest('#screen,.screen')||scope, faders=speed.closest('.faders');
 if(!root||!faders||!faders.contains(soften))return;
 const slot=frame.closest('.sfi-slot');if(!slot)return;
 const screenMark=doc.createComment('scope position'),faderMark=doc.createComment('faders position');
 screen.before(screenMark);faders.before(faderMark);
 const surface=doc.createElement('section');surface.id='sf-performance';
 const settings=doc.createElement('button');settings.type='button';settings.id='sf-performance-settings';settings.textContent='SETTINGS';
 const back=frame.ownerDocument.createElement('button');back.type='button';back.className='sf-performance-back';back.textContent='BACK TO PERFORMANCE';back.hidden=true;frame.before(back);root.append(surface);
 const style=doc.createElement('style');style.textContent=`
 html,body{height:100%;margin:0;box-sizing:border-box}
 body.sf-compact{overflow:hidden}
 body.sf-compact>div:first-of-type{box-sizing:border-box!important;width:100%!important;height:100%!important;max-width:none!important;margin:0!important;padding:0!important;background:#222426!important;border-radius:4px!important;transform:none!important;overflow:hidden!important;display:block!important;grid-template:none!important}
 body.sf-compact>div:first-of-type>*:not(#sf-performance){display:none!important}
 #sf-performance{display:none}
 body.sf-compact #sf-performance{display:flex;flex-direction:column;gap:6px;box-sizing:border-box;height:100%;padding:7px;min-height:0}
 #sf-performance #screen,#sf-performance .screen{flex:1 1 0;min-height:110px!important;height:auto!important;width:100%!important;max-height:none!important;margin:0!important}
 body.sf-compact #sf-performance #screen,body.sf-compact #sf-performance .screen{opacity:1!important}
 #sf-performance #scope{width:100%!important;height:100%!important;display:block;touch-action:none}
 #sf-performance .faders{flex:none!important;width:100%!important;display:grid!important;grid-template-columns:65px 1fr!important;gap:3px 8px!important;padding:0!important;margin:0!important;align-items:center!important}
 #sf-performance .faders>label:has(+.slot #speed),#sf-performance .faders>.slot:has(#speed){order:-1}
 #sf-performance .faders .slot{height:42px!important;min-height:42px!important}
 #sf-performance .faders input{width:100%!important;min-height:30px}
 #sf-performance-settings,#sf-performance-back{display:block;width:100%;min-height:38px!important;flex:none;color:#eee!important;background:linear-gradient(#424447,#282a2d)!important;border:1px solid #6c6d6f!important;border-radius:5px!important;font:700 14px Arial!important;letter-spacing:1px;cursor:pointer}
 #sf-performance-back{position:fixed;top:4px;right:6px;z-index:10000;width:auto!important;padding:5px 13px!important;min-height:32px!important;margin:0}

 `;
 doc.head.append(style);
 function compact(on){
  doc.body.classList.toggle('sf-compact',on);back.hidden=on;
  if(on){surface.append(screen,faders,settings);delete slot.dataset.detail;doc.defaultView.scrollTo(0,0)}
  else{screenMark.after(screen);faderMark.after(faders);slot.dataset.detail='true';doc.defaultView.scrollTo(0,0)}
 }
 settings.onclick=()=>compact(false);back.onclick=()=>compact(true);frame._sfCompact=()=>compact(true);
 compact(slot.dataset.detail!=='true');
}
function simplifyAllFaces(){
 for(const frame of labFrame.contentDocument?.querySelectorAll('#sfi-slots iframe')||[])simplifyFace(frame);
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
 simplifyAllFaces();
 const slots=labRack.getState().tracks[0].slots;
 const panes=[...labFrame.contentDocument.querySelectorAll('#sfi-slots>.sfi-slot')];
 if(panes.length!==4)return;
 const next=paintCase(slots),c=next.getContext('2d'),copies=[];
 for(const [j,pane] of panes.entries()){
  const frame=pane.querySelector('iframe'),doc=frame?.contentDocument,scope=doc?.querySelector('#scope');
  const x=30+j%2*580,y=170+Math.floor(j/2)*798;
  c.fillStyle='#101214';c.fillRect(x+8,y+8,544,548);
  if(scope?.width&&scope?.height)copies.push({canvas:scope,x:x+12,y:y+12,w:536,h:540});
  c.font='bold 16px Arial';c.textAlign='left';c.fillStyle='#d9d8d1';
  for(const [k,id] of ['speed','soften'].entries()){
   const input=doc?.getElementById(id),v=input?Math.max(0,Math.min(1,(+input.value-(+input.min||0))/((+input.max||100)-(+input.min||0)))):.5;
   const yy=y+580+k*53;c.fillText(id.toUpperCase(),x+12,yy+15);
   c.fillStyle='#101113';c.fillRect(x+104,yy,440,20);c.fillStyle='#abadad';c.fillRect(x+104+v*414,yy-5,26,30);c.fillStyle='#d9d8d1'
  }
  c.fillStyle='#414347';c.fillRect(x+12,y+690,536,38);c.fillStyle='#eee';c.textAlign='center';c.fillText('SETTINGS',x+280,y+715);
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
 labFull=false;for(const f of (labFrame.contentDocument?.querySelectorAll("#sfi-slots iframe")||[]))f._sfCompact?.();queueRackCapture();positionLab();cv.focus();
}
async function loadLab(){
 const d=labFrame.contentDocument,f=labFrame.contentWindow;
 d.addEventListener('load',e=>{if(e.target.tagName==='IFRAME'){setTimeout(()=>{simplifyFace(e.target);queueRackCapture()},30)}},true);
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
 // A bypass or assignment edit can call refresh() synchronously. Preserve
 // live V14 frames (including their detail view, pointer gesture and scroll)
 // when their stable slot identity has not changed. Rebuild only changed slots.
 const originalRender='c.replaceChildren(...track(selected).slots.map((_,j)=>pane(selected,j)));';
 const stableRender=`const previous=[...c.children];const detail=previous.findIndex(p=>p.dataset.detail==='true');
 const next=track(selected).slots.map((s,j)=>{const old=previous[j];
  if(old?.dataset.slotId===String(s.id)&&old.dataset.algorithm===(s.algorithm||'EMPTY')&&old.querySelector('iframe')){
   const b=old.querySelector('.sfi-bypass');if(b){b.textContent=s.enabled?'ON':'OFF';b.classList.toggle('active',s.enabled);}return old;
  }
  const p=pane(selected,j);p.dataset.slotId=String(s.id);if(j===detail&&p.querySelector('iframe'))p.dataset.detail='true';return p;
 });
 for(let j=0;j<next.length;j++){if(c.children[j]!==next[j]){if(c.children[j])c.children[j].replaceWith(next[j]);else c.append(next[j]);}}
 while(c.children.length>next.length)c.lastElementChild.remove();`;
 if(files[ui].includes(originalRender))files[ui]=files[ui].replace(originalRender,stableRender);
 else console.warn('FX rack uses a different render revision');
 // The vintage flanger's arithmetic-average summing loses ~3–6 dB on
 // broadband audio. Equal-power summing retains the comb notches, while
 // raising the flanger side by 3.01 dB without changing the Phaser side.
 const flangeWorklet='fxlab-vintage-phase-flange-worklet.js';
 files[flangeWorklet]=files[flangeWorklet].replace('const flangeOut=.5*(x+delayed);','const flangeOut=Math.SQRT1_2*(x+delayed);');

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
 #sfInsertRackDialog.sfi-rack:not(.sfi-single){position:fixed!important;inset:0!important;width:100%!important;height:100%!important;max-height:none!important;margin:0!important;padding:9px!important;display:flex;flex-direction:column;overflow:auto!important}
 #sfInsertRackDialog.sfi-rack:not(.sfi-single) #sfi-slots{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;grid-template-rows:repeat(2,minmax(0,1fr))!important;grid-auto-flow:row!important;gap:8px!important;flex:1;min-height:0;overflow:auto!important}
 #sfInsertRackDialog.sfi-rack:not(.sfi-single) .sfi-slot{min-height:0!important;height:100%!important;overflow:auto!important}
 #sfInsertRackDialog.sfi-rack:not(.sfi-single) #sfi-order{display:none!important}
 #sfInsertRackDialog #sfi-slots:has(.sfi-slot[data-detail]){grid-template-columns:1fr!important;grid-template-rows:1fr!important}
 #sfInsertRackDialog #sfi-slots:has(.sfi-slot[data-detail])>.sfi-slot:not([data-detail]){display:none!important}
 #sfInsertRackDialog #sfi-slots>.sfi-slot[data-detail]{grid-area:1/1/-1/-1!important}
 #sfInsertRackDialog .sf-performance-back{min-height:36px;margin-bottom:6px;flex:none;font-weight:bold}
 #sfInsertRackDialog .sf-performance-back[hidden]{display:none!important}

`;d.head.append(css);
 const inject=n=>{
  const script=d.createElement('script');
  script.textContent=files[n].replace(/addModule\('([^']+worklet.js)'\)/g,(_,name)=>"addModule('"+URL.createObjectURL(new Blob([files[name]],{type:'text/javascript'}))+"')");
  d.body.append(script)
 };
 // This rack is used as an AUX return rather than an insert. Its internal
 // master level must trim wet output, not crossfade back to the dry input.
 const insert='fx-inserts-stage1.js';
 files[insert]=files[insert]
  .replace('r.dry.gain.value=1-mix;r.wet.gain.value=mix','r.dry.gain.value=0;r.wet.gain.value=mix')
  .replace('[[r.dry,1-m],[r.wet,m]]','[[r.dry,0],[r.wet,m]]')
  .replace('const next=t.slots.map(s=>{','const firstWet=t.slots.findIndex(s=>s.algorithm&&s.enabled);const next=t.slots.map((s,j)=>{')
  .replace('f.processor.set(!!t.mode&&s.enabled,s.parameters);','f.processor.set(!!t.mode&&s.enabled,s.parameters,j===firstWet);');
 // Disconnect legacy wet processing once the modern DSP has crossfaded in.
 // On processor failure reconnect the original input and output routes.
 const phase='fxlab-phase1.js';
 const park=(code,legacy,modern,feeds,success,error)=>{
  const hook="let sfParked=false,sfParkTimer;const sfPark=()=>{clearTimeout(sfParkTimer);sfParkTimer=setTimeout(()=>{if(disposed||sfParked)return;try{for(const n of "+feeds+")input.disconnect(n);"+legacy+".disconnect(wet);sfParked=true}catch(e){console.warn('Legacy DSP park',e)}},350)},sfUnpark=()=>{clearTimeout(sfParkTimer);if(!sfParked||disposed)return;for(const n of "+feeds+")input.connect(n);"+legacy+".connect(wet);sfParked=false;};";
  const anchor=legacy+'.connect(wet);';if(!code.includes(anchor)||!code.includes(success)||!code.includes(error))return code;
  // Declare after all fallback inputs have been created, before module promise.
  return code.replace(success,success+'sfPark();').replace(error,'sfUnpark();'+error).replace(anchor,anchor+hook);
 };
 files[phase]=park(files[phase],'oldWet','newWet','[fd,filters[0]]','smooth(oldWet.gain,0,ctx,.045);','smooth(newWet.gain,0,ctx,.04);');
 files[phase]=park(files[phase],'fallback','dream','combs.map(c=>c.d)','smooth(fallback.gain,0,ctx,.045);','smooth(dream.gain,0,ctx,.025);');
 files[phase]=park(files[phase],'legacy','modern','voices.map(v=>v.d)','smooth(legacy.gain,0,ctx,.06);','smooth(modern.gain,0,ctx,.06);');
 names.slice(0,6).forEach(inject);
 const library=f.SFFXLibrary,createEffect=library.create;
 // First enabled stage is wet-only. Later stages blend the already-wet input
 // with their effect, avoiding cascading MIX attenuation or reintroducing dry audio.
 library.create=(ctx,key,aux,host)=>{
  if(aux)return createEffect(ctx,key,true,host);
  const input=ctx.createGain(),output=ctx.createGain(),bypass=ctx.createGain(),wetStage=ctx.createGain();
  input.connect(bypass).connect(output);wetStage.connect(output);
  bypass.gain.value=1;wetStage.gain.value=0;let proc=null,timer,signature='',firstWet=true;
  const release=()=>{if(!proc)return;const old=proc;proc=null;try{input.disconnect(old.input)}catch{}try{old.output.disconnect(wetStage)}catch{}try{old.dispose()}catch(e){console.warn('Rack DSP disposal',e)}};
  return {input,output,get status(){return proc?.status;},readMeter:()=>proc?.readMeter?.(),set(on,p,first=firstWet){
   firstWet=first;const sig=JSON.stringify([on,p,firstWet]);if(sig===signature)return;signature=sig;clearTimeout(timer);
   if(on&&!proc){try{proc=createEffect(ctx,key,true,host);input.connect(proc.input);proc.output.connect(wetStage)}catch(e){console.warn('Rack DSP creation',e);release();signature=''}}
   if(proc)try{proc.set(on,{...p,MIX:100})}catch(e){console.warn('Rack DSP settings',e);release();signature=''}
   const now=ctx.currentTime,active=on&&!!proc;
   const mix=Math.max(0,Math.min(1,Number(p.MIX??100)/100));
   bypass.gain.setTargetAtTime(active?(firstWet?0:1-mix):1,now,.012);wetStage.gain.setTargetAtTime(active?mix:0,now,.012);
   if(!on&&proc){const old=proc;timer=setTimeout(()=>{if(old===proc)release()},350)}
  },dispose(){clearTimeout(timer);release();for(const n of [input,output,bypass,wetStage])n.disconnect();}};
 };
 files['sf-fx-lab.js']=files['sf-fx-lab.js'].replace('Object.freeze({create})','Object.freeze({create,loadAssets})');
 names.slice(6,10).forEach(inject);
 // The two pedalboards use the same DSP catalogue, before the AUX-only wrapper.
 // The factory creates independent processors for each instrument's signal.
 window.sfPedals?.configure(f,library,createEffect);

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
 positionLab();simplifyAllFaces();queueRackCapture();
}
positionLab();
loadLab().catch(e=>{console.error(e);labFrame.contentDocument.body.innerHTML='<p style="color:white">FX Lab unavailable. Reload to retry.</p>'});
