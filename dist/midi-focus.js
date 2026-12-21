// Studio MIDI router: transport/clock stays in the existing MC-01 path.
// Only channel messages already accepted by the selected studio input reach here.
(() => {
 const key='sf-midi-focus-v19', names={synth:'Poly 12',drums:'DSM9',sampler:'GMC-9000',mix:'Mixing desk',fx:'FX Lab',master:'Mastering',hifi:'Hi-Fi',drone:'Drone Machine',microseq:'microSEQ'};
 const supported=['synth','microseq','drums','sampler','mix','fx','master','hifi'];
 let settings={mode:'follow',locked:'synth',channels:Array(16).fill('synth'),maps:{}};
 try{const saved=JSON.parse(localStorage.getItem(key));if(saved&&['follow','lock','fixed'].includes(saved.mode))settings={...settings,...saved}}catch{}
 let focused='synth',learn=null,saveTimer;
 const owners=new Map(),sustains=new Set(),mikroSustains=new Set(),pressed=new Map();
 const persist=()=>{try{localStorage.setItem(key,JSON.stringify(settings))}catch{}};
 const targetFor=ch=>settings.mode==='fixed'?(settings.channels[ch]||'synth'):settings.mode==='lock'?settings.locked:focused;
 const status=()=>settings.mode==='fixed'?'Fixed channel routing':(names[targetFor(0)]||'No target')+(settings.mode==='lock'?' · Locked':'')+(!supported.includes(targetFor(0))?' · Visual only':'');
 const box=document.querySelector('#midiBox'), el=document.createElement('section');
 el.innerHTML=`
 <style>
 #midiBox{max-height:92dvh;overflow:auto;width:min(460px,94vw)}
 #midiFocusSetup{border-top:1px solid #49515c;margin-top:12px;padding-top:10px}
 #midiFocusSetup .focusRow{display:flex;align-items:end;gap:8px}
 #midiFocusSetup .focusRow label{flex:1}
 #midiFocusSetup button{padding:8px 12px}
 #focusLearnStatus{font:12px system-ui;min-height:1.5em;color:#bedbd3}
 #focusMappings{max-height:145px;overflow:auto;font:12px system-ui;background:#0e151d;border-radius:4px;padding:6px}
 #focusMappings div{display:flex;justify-content:space-between;align-items:center;margin:3px 0;gap:6px}
 #focusMappings button{padding:4px 8px}
 </style>
 <div id="midiFocusSetup">
 <label>Routing mode<select id="focusMode"><option value="follow">Follow Focus</option><option value="lock">Lock Focus</option><option value="fixed">Fixed MIDI channels</option></select></label>
 <div id="focusLockedRow"><label>Locked equipment<select id="focusLocked"></select></label></div>
 <div id="focusFixedRow" class="focusRow"><label>Channel<select id="focusChannel"></select></label><label>Destination<select id="focusChannelDest"></select></label></div>
 <p id="focusCurrent" role="status"></p>
 <label>MIDI Learn profile<select id="focusProfile"></select></label>
 <label>Control to assign<select id="focusParam"></select></label>
 <div class="focusRow"><button type="button" id="focusLearn">Learn</button><button type="button" id="focusClear">Clear profile</button><button type="button" id="focusRefresh">Refresh controls</button></div>
 <p id="focusLearnStatus" role="status">Choose a control and move a MIDI knob or press a MIDI key.</p>
 <div id="focusMappings"></div>
 <p style="font-size:12px;color:#b1b8c2">Clock sync is independent. Notes already held stay with the original instrument until released. Connect the controller here, rather than connecting it again inside an individual instrument.</p>
 </div>`;
 box.insertBefore(el,box.querySelector('form'));
 const q=id=>document.getElementById(id),mode=q('focusMode'),locked=q('focusLocked'),chan=q('focusChannel'),dest=q('focusChannelDest'),profile=q('focusProfile'),param=q('focusParam'),msg=q('focusLearnStatus'),list=q('focusMappings');
 for(const select of [locked,dest,profile])for(const id of Object.keys(names))select.add(new Option(names[id]+(!supported.includes(id)?' (visual only)':''),id));
 for(let i=0;i<16;i++)chan.add(new Option(String(i+1),String(i)));
 mode.value=settings.mode;locked.value=settings.locked;profile.value='synth';
 function refresh(){
  q('focusLockedRow').hidden=settings.mode!=='lock';
  q('focusFixedRow').style.display=settings.mode==='fixed'?'flex':'none';
  dest.value=settings.channels[+chan.value]||'synth';
  q('focusCurrent').textContent='Destination: '+status();
  const clock=q('midiFocusClock');if(clock)clock.textContent='MIDI TARGET · '+status().toUpperCase();
  for(const b of document.querySelectorAll('.midiLink')){b.textContent='MIDI · '+(settings.mode==='fixed'?'FIXED':names[targetFor(0)]||'—');b.title=status()}
 }
 function rangeDescriptors(frame){
  let doc;try{doc=frame.contentDocument}catch{return []}
  return [...(doc?.querySelectorAll('input[type="range"][id]')||[])].filter(n=>Number.isFinite(+n.min)&&Number.isFinite(+n.max)&&+n.max>+n.min).map(n=>({id:'range:'+n.id,label:(n.getAttribute('aria-label')||n.closest('label')?.textContent?.trim().slice(0,55)||n.id),kind:'range'}))
 }
 const polyParams={cutoff:'Filter cutoff',resonance:'Resonance',envAmount:'Filter envelope',filterA:'Filter attack',filterD:'Filter decay',filterS:'Filter sustain',filterR:'Filter release',ampA:'Amp attack',ampD:'Amp decay',ampS:'Amp sustain',ampR:'Amp release',volume:'Volume',tone:'Tone',mix1:'Oscillator 1',mix2:'Oscillator 2',mixSub:'Sub oscillator',mixNoise:'Noise',lfoRate:'LFO rate',lfoFilter:'LFO filter',delayMix:'Delay mix',reverbMix:'Reverb mix',chorusMix:'Chorus mix'};
 function descriptors(id){
  if(id==='microseq')return rangeDescriptors(mikroFrame);
  if(id==='synth')return Object.entries(polyParams).map(([id,label])=>({id,label,kind:'range'}));
  if(id==='mix'||id==='master')return controlList.filter(c=>c.panel===id&&!c.detailOnly).map(c=>({id:c.id,label:c.strip+' · '+c.name,kind:c.type==='button'?'button':'range'}));
  if(id==='drums'||id==='sampler'){
   const frame=id==='drums'?drumFrame:sampleFrame;
   const pads=Array.from({length:9},(_,i)=>({id:'pad:'+i,label:'Pad '+(i+1),kind:'pad'}));
   const transports=(id==='drums'?['play','pause','stop','record']:['play','stop']).filter(n=>frame.contentDocument?.getElementById(n)).map(n=>({id:'button:'+n,label:n.toUpperCase(),kind:'button'}));
   return [...pads,...transports,...rangeDescriptors(frame)];
  }
  if(id==='fx'){
   const slots=labRack?.getState()?.tracks?.[0]?.slots||[];
   return slots.flatMap((s,i)=>[...(s.algorithm?[{id:'fx:'+i+':enabled',label:'FX '+(i+1)+' · '+s.algorithm+' ON/OFF',kind:'button'},{id:'fx:'+i+':x',label:'FX '+(i+1)+' · Gesture X',kind:'range'},{id:'fx:'+i+':y',label:'FX '+(i+1)+' · Gesture Y',kind:'range'}]:[]),...Object.entries(s.parameters||{}).filter(([,v])=>typeof v==='number').map(([p])=>({id:'fx:'+i+':param:'+s.algorithm+':'+p,label:'FX '+(i+1)+' · '+p,kind:'range'}))])
  }
  if(id==='hifi')return [{id:'ampLevel',label:'Volume',kind:'range'},{id:'bass16',label:'Bass',kind:'range'},{id:'treble16',label:'Treble',kind:'range'},{id:'fmDial',label:'Tuner',kind:'range'},{id:'play',label:'Media play',kind:'button'},{id:'pause',label:'Media pause',kind:'button'}];
  return [];
 }
 function drawProfile(){
  const p=profile.value,old=param.value,ds=descriptors(p);
  param.replaceChildren(...ds.map(d=>new Option(d.label,d.id)));
  if(ds.some(d=>d.id===old))param.value=old;
  q('focusLearn').disabled=!ds.length;
  list.replaceChildren();
  const map=settings.maps[p]||{};
  for(const [m,id] of Object.entries(map)){
   const row=document.createElement('div'),label=document.createElement('span'),remove=document.createElement('button');
   label.textContent=m.replace('cc:','CC ').replace('note:','Note ')+' → '+(ds.find(d=>d.id===id)?.label||id);remove.type='button';remove.textContent='Remove';remove.onclick=()=>{delete map[m];persist();drawProfile()};row.append(label,remove);list.append(row);
  }
  if(!ds.length)msg.textContent='This engine is not integrated or is still loading.';
  else if(!learn)msg.textContent='Select a control, then press Learn.';
 }
 mode.onchange=()=>{if(mode.value==='lock'){settings.locked=focused;locked.value=focused}settings.mode=mode.value;persist();refresh()};
 locked.onchange=()=>{settings.locked=locked.value;persist();refresh()};
 chan.onchange=refresh;dest.onchange=()=>{settings.channels[+chan.value]=dest.value;persist();refresh()};
 profile.onchange=()=>{learn=null;drawProfile()};q('focusRefresh').onclick=drawProfile;
 q('focusLearn').onclick=()=>{if(!param.value)return;learn={profile:profile.value,id:param.value};msg.textContent='Move a MIDI knob or press a pad now…'};
 q('focusClear').onclick=()=>{delete settings.maps[profile.value];learn=null;persist();drawProfile()};
 box.addEventListener('close',()=>{learn=null});new MutationObserver(()=>{if(box.open){profile.value=targetFor(0);drawProfile();refresh()}}).observe(box,{attributes:true,attributeFilter:['open']});
 function setRange(n,v){
  if(!n)return;const lo=+n.min,hi=+n.max;if(!Number.isFinite(lo+hi)||hi<=lo)return;
  const step=Number(n.step)||.001;n.value=String(Math.min(hi,lo+Math.round(v*(hi-lo)/step)*step));n.dispatchEvent(new Event('input',{bubbles:true}));n.dispatchEvent(new Event('change',{bubbles:true}));
 }
 function apply(id,control,v,edge,noteKey,time){
  if(id==='microseq'){if(control.startsWith('range:'))setRange(mikroFrame.contentDocument?.getElementById(control.slice(6)),v);return}
  if(id==='synth'){if(Object.hasOwn(polyParams,control))liveSynth?.set(control,v);return}
  if(id==='mix'||id==='master'){
   const c=controlList.find(c=>c.panel===id&&c.id===control);if(!c)return;
   if(c.type==='button'){if(edge)activateButton(c)}else{setControl(c,v,true);updateStrip();clearTimeout(saveTimer);saveTimer=setTimeout(saveControls,160)}
   return;
  }
  if(id==='drums'||id==='sampler'){
   const frame=id==='drums'?drumFrame:sampleFrame,doc=frame.contentDocument;
   if(control.startsWith('pad:')){
    if(!edge)return;const p=+control.split(':')[1];if(p<0||p>8)return;
    const promise=id==='drums'?drumApi?.pad?.(p):sampleApi?.studioPad?.(p,v,noteKey,time);promise?.catch?.(e=>{msg.textContent=e.message});return
   }
   if(control.startsWith('range:'))setRange(doc?.getElementById(control.slice(6)),v);
   if(control.startsWith('button:')&&edge)doc?.getElementById(control.slice(7))?.click();
   return
  }
  if(id==='fx'){
   const [_,slot,kind,algorithm,...param]=control.split(':'),s=labRack?.getState()?.tracks?.[0]?.slots?.[+slot];if(!s?.algorithm)return;
   if(kind==='enabled'&&edge)labRack.controller.change(0,+slot,{enabled:!s.enabled});
   else if(kind==='x'||kind==='y')labRack.controller.change(0,+slot,{evolution:{[kind]:v,moving:false,vx:0,vy:0},pilotGesture:true});
   else if(kind==='param'&&s.algorithm===algorithm&&typeof s.parameters[param.join(':')]==='number')labRack.controller.change(0,+slot,{parameters:{[param.join(':')]:v*100}});
   return;
  }
  if(id==='hifi'){if(control==='play'||control==='pause'){if(edge)hardware.transport(control==='play')}else setRange(q(control),v)}
 }
 function defaults(id,kind,n){
  if(kind==='note'&&(id==='drums'||id==='sampler')&&n>=36&&n<=44)return 'pad:'+(n-36);
  if(kind!=='cc')return null;
  if(id==='synth')return ({7:'volume',71:'resonance',74:'cutoff',73:'ampA',72:'ampR',75:'ampD',76:'ampS'})[n];
  if(id==='mix'){
   const group=Math.floor((n-20)/10),strip=ch[(n-20)%10],name=['Level','Pan','Tone','FX Send'][group];
   return strip&&name?controlList.find(c=>c.panel==='mix'&&c.strip===strip&&c.name===name)?.id:null
  }
  if(id==='hifi')return ({7:'ampLevel',71:'bass16',74:'treble16'})[n];
  if(id==='fx'&&n>=20&&n<28)return 'fx:'+Math.floor((n-20)/2)+':'+(n%2?'y':'x');
 }
 function route(data,port,time){
  const [code,n,v=0]=data;if(code>=240)return false;
  const type=code&240,ch=code&15,source=port+':'+ch,token=source+':'+n;
  const noteOn=type===144&&v>0,noteOff=type===128||(type===144&&!v);
  let id=targetFor(ch);
  if(noteOff){
   const queue=owners.get(token),owner=queue?.shift();if(queue&&!queue.length)owners.delete(token);
   if(!owner)return true;
   if(owner.id==='sampler')sampleApi?.studioRelease?.(owner.key,time);
   if(owner.id==='microseq'&&!owner.bound)mikroApi?.midi(data,port,time);
   return !owner.native;
  }
  if(type===176&&(n===120||n===123)){resetNotes();return false}
  if(type===176&&n===64){
   if(v<64&&mikroSustains.delete(source)){mikroApi?.midi(data,port,time);return true}
   if(v<64&&sustains.delete(source))return false;
   if(id==='microseq'){if(v>=64)mikroSustains.add(source);mikroApi?.midi(data,port,time);return true}
   if(id==='synth'){if(v>=64)sustains.add(source);return false}
   return true
  }
  const kind=type===176?'cc':noteOn?'note':null;
  if(learn&&kind&&(noteOn||v>0)){
   const d=descriptors(learn.profile).find(x=>x.id===learn.id);
   if(d&&(kind==='cc'||d.kind!=='range')){
    (settings.maps[learn.profile]??={})[kind+':'+n]=learn.id;msg.textContent='Assigned '+kind.toUpperCase()+' '+n;learn=null;persist();drawProfile();
    if(noteOn){let queue=owners.get(token)||[];queue.push({id:'none',native:false});owners.set(token,queue)}
    return true
   }
  }
  const binding=kind&&(settings.maps[id]?.[kind+':'+n]||defaults(id,kind,n));
  const edgeKey=source+':'+id+':'+n,prev=pressed.get(edgeKey)||0,edge=noteOn||v>=64&&prev<64;
  if(type===176)pressed.set(edgeKey,v);
  const native=id==='synth'&&!binding;
  if(noteOn){const queue=owners.get(token)||[],noteKey=token+':'+time+':'+queue.length;queue.push({id,native,bound:!!binding,key:noteKey});owners.set(token,queue);if(binding)apply(id,binding,v/127,true,noteKey,time);else if(id==='microseq')mikroApi?.midi(data,port,time);return !native}
  if(binding){apply(id,binding,v/127,edge,token,time);return true}
  if(id==='microseq'){mikroApi?.midi(data,port,time);return true}
  return !native
 }
 function resetNotes(){for(const q of owners.values())for(const item of q)if(item.id==='sampler')sampleApi?.studioRelease?.(item.key,performance.now());owners.clear();sustains.clear();mikroSustains.clear();mikroApi?.stop();pressed.clear()}
 window.midiFocus={select(id){if(!Object.hasOwn(names,id))return;focused=id;refresh()},route,status,resetNotes,get mode(){return settings.mode}};
 document.querySelector('#polyReset').addEventListener('click',resetNotes);
 refresh();drawProfile();
})();
