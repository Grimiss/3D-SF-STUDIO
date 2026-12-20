/* V14 faceplate adapter. The editor is a presentation layer: all writes and
   gesture commands go to the existing persistent slot controller. */
window.mountV14Host=function({root,cv,screen,recorder,update,invalidate}){
 const bridge=frameElement._sfBridge, $=id=>root.querySelector('#'+id);
 if(!bridge?.read())throw Error('Missing FX host slot');
 root.classList.add('v14-host');
 root.querySelectorAll('nav').forEach(n=>{n.hidden=true;n.querySelectorAll('button').forEach(b=>b.disabled=true)});
 const defaults=bridge.defaults(), algorithm=bridge.read().algorithm;
 const activeClass=root.id==='mk4'?'on':root.id==='sf5'?'active':'lit';
 const powerClass=root.id==='del4'?'up':activeClass;
 const setParam=(k,v)=>{if(algorithm==='FILTOSCILL'&&bridge.read().parameters.MODEL==='LEGACY'&&['RESONANCE','ATTACK','RELEASE'].includes(k))return;send({parameters:{[k]:v}});};
 function send(patch){bridge.change({...patch,pilotUI:true});poll();}
 const clamp=(v,a=0,b=100)=>Math.min(b,Math.max(a,v));
 const buttons=[];
 for(const a of ['x','y']){
   const axis=a==='x'?0:1,box=$('a'+a);
   for(const b of box.querySelectorAll('button')){
     const k=b.dataset.param||b.textContent.trim();
     buttons.push({b,k,axis});
     b.onclick=()=>{const j=bridge.read().gesture.options[axis].indexOf(k);if(k==='NONE'||j>=0)send({gestureToggle:[axis,k==='NONE'?-1:j]});};
   }
   // Add any host-only assignment options using the native face's button appearance.
   const present=buttons.filter(v=>v.axis===axis).map(v=>v.k);
   for(const k of bridge.read().gesture.options[axis])if(!present.includes(k)){
     // Include host-only destinations; use the same native key style.
     const reference=box.querySelector('button'),b=reference.cloneNode(false);b.textContent=k;
     b.dataset.param=k;b.title=k;b.onclick=()=>send({gestureToggle:[axis,bridge.read().gesture.options[axis].indexOf(k)]});
     const wrapper=reference.parentElement.matches('.socket')?reference.parentElement.cloneNode(false):null;
     if(wrapper){wrapper.append(b);box.append(wrapper);}else box.append(b);
     buttons.push({b,k,axis});
   }
   box.style.gridTemplateColumns='repeat('+box.children.length+',minmax(0,1fr))';
 }
 const knobs=[...root.querySelectorAll('#knobs [role="slider"]')];
 for(const n of knobs){
   const k=n.getAttribute('aria-label');let start=null;
   if(!Object.hasOwn(defaults,k)){n.setAttribute('aria-disabled','true');n.title=k+' unavailable';n.tabIndex=-1;n.onpointerdown=n.onpointermove=n.onpointerup=n.onkeydown=n.ondblclick=null;continue;}
   n.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();n.focus();n.setPointerCapture(e.pointerId);start={y:e.clientY,v:bridge.read().parameters[k],scale:root.getBoundingClientRect().width/root.offsetWidth};};
   n.onpointermove=e=>{if(start)setParam(k,clamp(start.v+(start.y-e.clientY)*.65/Math.max(.2,start.scale)));};
   n.onpointerup=n.onpointercancel=n.onlostpointercapture=()=>start=null;
   n.ondblclick=()=>setParam(k,defaults[k]);
   n.onkeydown=e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const v=bridge.read().parameters[k];setParam(k,e.key==='Home'?0:e.key==='End'?100:clamp(v+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1)));}};
 }
 const soften=$('soften'),speed=$('speed');speed.min=0;
 soften.oninput=()=>{bridge.setSoften(+soften.value);poll();};speed.oninput=()=>send({evolution:{speed:+speed.value}});
 const power=$('power'),inf=$('inf')||$('infinite'),freeze=$('freeze');
 power.onclick=()=>send({enabled:!bridge.read().enabled});
 inf.onclick=()=>send({evolution:{infinite:!bridge.read().evolution.infinite}});
 freeze.onclick=()=>send({evolution:{frozen:!bridge.read().evolution.frozen}});
 $('reset').onclick=()=>{send({gestureReset:true});clearGrimissTrail(cv);};
 let drag=null,samples=[];
 function point(e){const [x,y]=grimissMotion.point(e,cv);return {x,y:1-y,t:performance.now()};}
 function move(q,transient=true,velocity={moving:false,vx:0,vy:0}){send({pilotGesture:true,evolution:{x:q.x,y:q.y,...velocity},transient});}
 screen.onpointerdown=e=>{if(drag!==null||e.button!==0)return;e.preventDefault();screen.setPointerCapture(e.pointerId);drag=e.pointerId;const q=point(e);samples=[q];move(q);};
 screen.onpointermove=e=>{if(drag!==e.pointerId)return;const q=point(e);samples.push(q);samples=samples.slice(-32);move(q);};
 screen.onpointerup=e=>{if(drag!==e.pointerId)return;drag=null;const q=point(e);move(q,false,bridge.velocity([...samples,q],bridge.read().evolution.infinite));};
 screen.onpointercancel=screen.onlostpointercapture=e=>{if(drag!==e.pointerId)return;drag=null;send({pilotGesture:true,evolution:{moving:false,vx:0,vy:0}});};
 // Retain every existing algorithm parameter, including choices absent in the
 // approved artwork. Only add the small controls needed by the actual DSP.
 const extra=document.createElement('div');extra.className='v14-extras';const extras=[];
 for(const k of Object.keys(defaults)){
   if(knobs.some(n=>n.getAttribute('aria-label')===k))continue;
   if(k==='MODEL'){
     const model=$('models');if(model){for(const b of model.querySelectorAll('button')){b.onclick=()=>setParam(k,b.textContent.trim());extras.push({kind:'choice',k,b,v:b.textContent.trim()});}continue;}
   }
   const label=document.createElement('label');label.textContent=k==='BLEND'?'PHASE / FLANGE':k==='FREEZE'?'REVERB FREEZE':k;
   if(k==='CONDITION'){
     const sel=document.createElement('select');sel.setAttribute('aria-label',k);for(const v of ['NEW','OLD','DEGRADED'])sel.add(new Option(v,v));sel.onchange=()=>setParam(k,sel.value);label.append(sel);extras.push({kind:'select',k,b:sel});
   }else if(k==='FREEZE'){
     const b=document.createElement('button');b.type='button';b.textContent='OFF';b.onclick=()=>setParam(k,bridge.read().parameters[k]>=50?0:100);label.append(b);extras.push({kind:'freeze',k,b});
   }else if(typeof defaults[k]==='number'){
     const range=document.createElement('input');range.type='range';range.min=0;range.max=100;range.step=1;range.setAttribute('aria-label',k);range.oninput=()=>setParam(k,+range.value);label.append(range);extras.push({kind:'range',k,b:range});
   }else continue;
   extra.append(label);
 }
 if(extra.childElementCount)$('knobs').after(extra);
 const meterStatus=document.createElement('span');meterStatus.className='v14-dsp-status';meterStatus.setAttribute('role','status');
 if(algorithm==='COMPRESSOR'){meterStatus.style.color='#f9a15b';}
 (root.querySelector('footer')||root).append(meterStatus);
 // Use a single rack geometry; keep the individual shell, labels, knobs and CRT painters.
 function layout(){
   const rack=root.querySelector('.rack'), shell=root.querySelector('.cabinet,.case,.unit,.body');
   const head=shell.querySelector('header'), bezel=screen.closest('.bezel')||screen;
   const axes=[ $('ax').parentElement,$('ay').parentElement ];
   const actions=root.querySelector('.actions'), faders=root.querySelector('.faders');
   const sequence=root.querySelector('.ga-gesture-panel');
   const groups=$('groups')||root.querySelector('.groups'), knobBox=$('knobs'), models=$('models');
   const brand=shell.querySelector('.foot,.base,.badgebar,footer');
   const make=(cls)=>{const n=document.createElement('div');n.className=cls;return n;};
   const gest=make('v14-common-gesture'), title=make('v14-common-heading');title.textContent='GESTURE CONTROL';
   gest.append(title,...axes,actions,sequence,faders);
   const face=make('v14-common-face'), options=make('v14-common-options');
   if(models)options.append(models);if(extra.childElementCount)options.append(extra);
   face.append(options,groups,knobBox);
   const foot=brand||make('v14-common-brand');foot.classList.add('v14-common-brand');
   if(!brand)foot.textContent='SOUND FACTORY · DM-1649 SERIES';
   const footer=make('v14-common-footer');footer.textContent='LIVE FX RACK CONTROL';footer.append(meterStatus);
   shell.classList.add('v14-common-shell');head.classList.add('v14-common-header');bezel.classList.add('v14-common-screen');
   shell.replaceChildren(head,bezel,gest,face,foot);
   root.replaceChildren(rack,shell,footer);
   root.classList.add('v14-standard');
   for(const n of knobs){const out=document.createElement('output');out.className='v14-knob-value';n.parentElement.append(out);}
 }
 // DOM-fixture tests inspect the bindings independently from actual browser layout.
 if(typeof screen.closest==='function')layout();
 let signature='',recSig='';
 function latch(b,on,cls=activeClass){b.classList.toggle(cls,on);b.setAttribute('aria-pressed',String(on));}
 function poll(){
   const s=bridge.read();if(!s)return false;
   const e=s.evolution,p={...s.parameters,SOFTEN:bridge.soften(),SPEED:e.speed};
   const readOptional=(fn)=>{try{return fn();}catch(e){if(!window._sfStatusReported){window._sfStatusReported=true;console.warn("[FX Lab optional status]",e);}return null;}};
   const m=algorithm==='COMPRESSOR'?readOptional(()=>bridge.meter()):null;
   const meter=m?{vu:Math.round(m.vu*10)/10,reduction:Math.round(m.reduction*10)/10}:null;
   const dsp=readOptional(()=>bridge.dspStatus()),engine=readOptional(()=>bridge.engineStatus());
   const ready=engine?.engine==='DREAM DATTORRO';
   const sig=JSON.stringify([p,e.x,e.y,e.frozen,e.infinite,s.enabled,s.gesture.active,meter,dsp,engine?.engine]);
   if(sig!==signature){signature=sig;
     update(p,e,s.enabled,meter);
     for(const n of knobs){const k=n.getAttribute('aria-label'),v=p[k],out=n.parentElement.querySelector('.v14-knob-value');if(out)out.textContent=k==='TONE'&&algorithm==='TAPE SYNTH SIMULATION'?((v-50)*.3).toFixed(1)+' dB':k==='VOICES'&&algorithm==='CHORUS'?(1+Math.round(v/50))+' VOICE'+(Math.round(v/50)>0?'S':''):typeof v==='number'?v.toFixed(1)+'%':'';const unsupported=algorithm==='FILTOSCILL'&&s.parameters.MODEL==='LEGACY'&&['RESONANCE','ATTACK','RELEASE'].includes(k);n.classList.toggle('v14-inactive',unsupported);n.setAttribute('aria-disabled',String(unsupported));}

     for(const {b,k,axis} of buttons){const idx=s.gesture.options[axis].indexOf(k);b.disabled=k!=='NONE'&&(idx<0||(algorithm==='FILTOSCILL'&&p.MODEL==='LEGACY'&&['RESONANCE','ATTACK','RELEASE'].includes(k)));latch(b,k==='NONE'?!s.gesture.active[axis].some(Boolean):!!s.gesture.active[axis][idx]);}
     latch(power,s.enabled,powerClass);power.textContent=s.enabled?'ON':'OFF';root.classList.toggle('off',!s.enabled);
     latch(inf,e.infinite);latch(freeze,e.frozen);freeze.textContent=e.frozen?'RESUME':'FREEZE';
     for(const {kind,k,b,v} of extras){
       if(kind==='choice')latch(b,s.parameters[k]===v,'active');
       else if(kind==='freeze'){b.disabled=!ready;b.title=ready?'Reverb freeze':'Available when the Dattorro worklet is ready';b.textContent=s.parameters[k]>=50?'ON':'OFF';latch(b,s.parameters[k]>=50);}
       else b.value=s.parameters[k];
     }
     meterStatus.textContent=algorithm==='COMPRESSOR'?(meter?`OUT ${meter.vu.toFixed(1)} VU · GR ${Math.abs(meter.reduction).toFixed(1)} dB`:'GR —'):dsp&&dsp!=='READY'?dsp:engine?.engine?.includes('FALLBACK')?engine.engine:'';
     invalidate();
   }
   const bank=bridge.bank,status=bridge.status();if(bank&&status){const next=JSON.stringify([status.mode,status.slot,status.returning,bank.steps,bank.smooth,bank.ping,!!bank.clip]);if(next!==recSig){recSig=next;recorder.refresh();}}
   return true;
 }
 function fit(){
   const w=document.documentElement.clientWidth,h=document.documentElement.clientHeight;if(!w||!h)return;
   const scale=Math.min(w/400,h/850);
   root.style.width=(w/scale)+'px';root.style.height=(h/scale)+'px';
   root.style.transform=`scale(${scale})`;invalidate();
 }
 window.addEventListener('resize',fit);document.fonts?.ready.then(fit);
 poll();fit();frameElement._sfReady=algorithm;return {poll};
};
