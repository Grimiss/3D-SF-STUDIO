// GA Audio mechanical parts keep their original local coordinates for layout edits.
const hardware=(()=>{
 const el=id=>document.getElementById(id), moving=[], lights=[];
 let dialText, digits, arm=0, angle=0, tape=[0,0,0,0], last=0, low, high, player, feed, url;
 const motion=(draw,transform)=>{
  const start=scene.length;draw();
  for(const o of scene.slice(start)){o.motion=true;moving.push({o,transform,local:o.p.map(([x,y,z])=>[hi[0]-x,y,hi[2]-z])})}
 };
 function spin(cx,cy,get,top=false){
  return ([x,y,z])=>{
   const a=get(),c=Math.cos(a),s=Math.sin(a),u=x-cx,v=(top?z:y)-cy;
   const X=cx+c*u-s*v,Y=cy+s*u+c*v;
   return top?[X,y,Y]:[X,Y,z]
  }
 }
 function update(ambient=false){
  for(const {o,local,transform} of moving){
   o.base=local.map(p=>map(...transform(p),hi));
   o.p=o.base.map(p=>worldGear(o.gear,p))
  }
  if(ambient)studioGraphics.markAmbient();else dirty=true
 }
 const api={
 down:false,ownsDrums:false,
 vertices(v,ranges){
  for(const {o} of moving){
   let k=o.offset;if(k==null)continue;const start=k;let changed=false;
   for(let j=1;j<o.p.length-1;j++)for(const p of [o.p[0],o.p[j],o.p[j+1]]){
    if(v[k]!==Math.fround(p[0])||v[k+1]!==Math.fround(p[1])||v[k+2]!==Math.fround(p[2]))changed=true;v[k]=p[0];v[k+1]=p[1];v[k+2]=p[2];k+=8
   }
   if(changed)ranges?.push([start,k])
  }
 },
 clock(t){
  box(t,0,2.173,0,.92,.238,.59,'#252629');
  box(t,0,2.174,.299,.916,.228,.018,'#414145');
  for(const s of [-1,1]){
   box(t,s*.34,2.044,0,.096,.035,.43,'#161619');
   box(t,s*.466,2.17,0,.022,.248,.618,'#604335');
   for(const d of [-1,1])bolt(t,s*.435,2.174+d*.088,.31,.009);
   for(let j=0;j<12;j++)box(t,s*(.14+j*.019),2.294,-.08,.009,.005,.23,'#101012')
  }
  label(t,'GA AUDIO   /   MC-01',-.247,2.258,.312,.312,.026);
  box(t,-.263,2.16,.313,.31,.13,.014,'#10090a');
  const bars=[];
  for(let i=0;i<3;i++){
   const x=-.36+i*.071;
   bars.push([[0,2],[1,1],[1,-1],[0,-2],[-1,-1],[-1,1],[0,0]].map(([u,v])=>{
    const first=scene.length;
    box(t,x+u*.023,2.16+v*.024,.326,u?.008:.039,u?.039:.008,.005,'#441916',true);
    return scene.slice(first)
   }))
  }
  digits={set txt(value){
   const masks=[63,6,91,79,102,109,125,7,127,111];
   bars.forEach((row,i)=>row.forEach((parts,j)=>{
    for(const o of parts)o.c=masks[+value[i]]&(1<<j)?'#ff4636':'#401617'
   }));
   geometryRevision++;dirty=true
  }};
  label(t,'BPM',-.153,2.131,.325,.058,.021,'front','#ff7564');
  radial(t,-.002,2.18,.311,.065,.037,'#151618',24);
  radial(t,-.002,2.18,.35,.055,.006,'#59595b',24);
  box(t,-.002,2.222,.358,.005,.023,.004,'#fffada');
  label(t,'TEMPO',0,2.085,.313,.105,.021);
  label(t,'MIDI CLOCK',.253,2.251,.313,.245,.031);
  for(const [x,name] of [[.155,'SYNC'],[.332,'MIDI']]){
   box(t,x,2.152,.322,.151,.078,.028,'#151618');
   label(t,name,x,2.152,.34,.104,.029);
   box(t,x,2.093,.313,.043,.007,.006,'#eb4c38',true)
  }
 },
 knob(x,y,r){
  const id=x>.31?'tune16':x>0?'ampLevel':x<-.25?'bass16':'treble16';
  for(let i=-5;i<=5;i++){
   const a=i*.45;box(hi,x+Math.sin(a)*(r+.008),y+Math.cos(a)*(r+.008),.338,.003,.004,.002,'#b3aaa0')
  }
  listenZone(hi,id,x,y,.39,2*r+.024,2*r+.024);
  motion(()=>box(hi,x,y+r*.59,.386,.004,r*.45,.003,'#fff1c8',true),spin(x,y,()=>{
   const n=api.control(id);return (0.5-(n.value-n.min)/(n.max-n.min))*4.6
  }))
 },
 cassette(x,id){
  for(const d of [-1,1]){
   const u=x+d*.061;
   radial(hi,u,.256,.366,d<0?.035:.028,.005,'#181310',22);
   radial(hi,u,.256,.372,.021,.004,'#ebdbb9',18);
   radial(hi,u,.256,.377,.014,.003,'#181718',14);
   motion(()=>{for(let i=0;i<6;i++)box(hi,u+.013*Math.cos(i*Math.PI/3),.256+.013*Math.sin(i*Math.PI/3),.382,.006,.006,.002,'#efe0c4')},spin(u,.256,()=>tape[id]*(d<0?1:1.32)))
  }
  for(const d of [-1,1])box(hi,x,.255+d*.043,.362,.207,.006,.003,d<0?'#bd6c39':'#e5c28a');
  face(id===2?'C60':'C90',x,.256,.052,.019,.372);
  face('REC    PLAY    REW    FF    STOP    II',x,.19,.246,.013,.363)
 },
 tuner(){
  lights.push(...scene.slice(-41));
  face('98.6',.145,.765,.092,.039,.35,'#83fae1');dialText=scene.at(-1);
  for(let i=0;i<=4;i++)face(String(88+i*5),-.28+i*.09,.788,.034,.011,.351);
  motion(()=>box(hi,-.28,.764,.353,.004,.059,.003,'#ef643e',true),([x,y,z])=>[x+.018*(tuneFM.value-88),y,z]);
  for(let i=0;i<3;i++){box(hi,.22+i*.017,.764,.341,.01,.01,.006,'#162322',true);lights.push(...scene.slice(-6))}
 },
 record(){
  for(let i=0;i<68;i++){
   const a=i*2*Math.PI/68;
   box(hi,-.099+.281*Math.cos(a),1.043,.281*Math.sin(a),.009,.006,.009,'#d7d1ba')
  }
  for(let i=0;i<15;i++){
   const r=.259-i*.011;
   for(let j=0;j<48;j++){
    const p=k=>[-.099+r*Math.cos(k*Math.PI/24),1.069,r*Math.sin(k*Math.PI/24)];
    const a=p(j),b=p(j+1);
    poly([a,b,[b[0]+.001,1.069,b[2]+.001],[a[0]+.001,1.069,a[2]+.001]].map(q=>map(...q,hi)),'#343338')
   }
  }
  motion(()=>{
   box(hi,-.099,1.082,.054,.084,.002,.013,'#efc67d');
   box(hi,-.099,1.082,-.042,.059,.002,.006,'#171613');
   for(let j=0;j<5;j++)box(hi,-.099,1.071,.133+j*.022,.022+j*.004,.002,.013,'#242327')
  },spin(-.099,0,()=>angle,true));
  cyl(hi,.30,1.11,-.18,.038,.036,'#18181a');
  motion(()=>{
   strut(hi,[.30,1.12,-.18],[.32,1.12,.148],.009,'#ddd9cf');
   strut(hi,[.32,1.12,.148],[.29,1.115,.225],.01,'#c7c7c5');
   box(hi,.29,1.106,.225,.038,.024,.062,'#292928');
   box(hi,.29,1.089,.233,.021,.012,.024,'#ca5525');
   box(hi,.29,1.076,.233,.003,.014,.003,'#cbc6bc');
   box(hi,.30,1.12,-.229,.052,.04,.067,'#444446')
  },p=>{
   const u=clamp((arm-.2)/.6,0,1),q=spin(.30,-.18,()=>.566*u*u*(3-2*u),true)(p);
   q[1]+=(p[2]+.18)*Math.min(.13,arm*.65,(1-arm)*.65);return q
  });

 },
 tick(t){
  if(!player||t-last<70)return;
  // Advance every transport against elapsed wall time, even while the GPU
  // has paused nonessential room animation. Multiple decks can run together.
  const dt=last?Math.min(.5,(t-last)/1000):0;last=t;
  const oldArm=arm,vinyl=listeningOn(1),spinning=vinyl||arm>0;
  if(spinning){
   angle=(angle+dt*3.49)%(2*Math.PI);
   arm=clamp(arm+(vinyl?dt:-dt)/1.35,0,1);
   const down=vinyl&&arm===1;
   if(api.down!==down){api.down=down;refreshFX()}
  }
  let movingNow=spinning;
  for(const id of [2,3])if(listeningOn(id)){tape[id]+=dt*2.7;movingNow=true}
  if(!movingNow&&oldArm===arm)return;
  const rack=gear.find(g=>g.id==='hifi'),p=rack&&view([rack.x,.85,rack.z]);
  const near=!!p&&p[2]>.1&&p[2]<5&&Math.abs(p[0]/p[2])<1.6;
  if(studioGraphics.ambientAllowed()||near||oldArm!==arm){
   update(true);
   // Mechanical transports are essential visual feedback while the Hi-Fi
   // is in view. The renderer still throttles the frame rate for audio.
   if(near||oldArm!==arm)dirty=true;
  }
 },
 control(id){return el(id==='tune16'?'fmDial':id)},
 drag(d,e){
  if(d.zone.id===4){
   if(!listeningOn(4))selectFX(4);
   const xs=d.zone.screen.map(p=>p[0]),u=(pointerXY(e)[0]-Math.min(...xs))/(Math.max(...xs)-Math.min(...xs));
   tuneFM.value=88+20*clamp((u-.184)/.406,0,1);refreshFX()
  }else if(['ampLevel','bass16','treble16','tune16'].includes(d.zone.id)){
   const n=api.control(d.zone.id);n.value=d.value+(d.y-e.clientY)*(n.max-n.min)/145;refreshFX()
  }
 },
 amp(a,node){
  low=a.createBiquadFilter();high=a.createBiquadFilter();
  low.type='lowshelf';low.frequency.value=180;high.type='highshelf';high.frequency.value=4200;
  node.connect(low).connect(high);api.adjust();return high
 },
 adjust(){
  if(!player)return;
  for(const [node,id] of [[low,'bass16'],[high,'treble16']])if(node)node.gain.setTargetAtTime(+el(id).value,audio.currentTime,.015);
  const on=listeningOn(4);
  dialText.txt=on?Number(tuneFM.value).toFixed(1):'– – –';
  const col=on?'#76fadd':'#284239';
  if(lights[0].c!==col){for(const o of lights)o.c=col;geometryRevision++}
  update()
 },
 transport(play){if(play&&!player?.src){api.load();return}if(play){bootAudio();player.play().catch(()=>selectFX('amp'))}else player?.pause()},
 load(){selectFX('amp');el('files16').click()},
 init(){
  panelFX.insertAdjacentHTML('beforeend',`
   <label>Bass <input id="bass16" type="range" min="-12" max="12" value="0"></label>
   <label>Treble <input id="treble16" type="range" min="-12" max="12" value="0"></label>
   <div style="background:#0b1415;border:1px solid #554b41;padding:10px;margin-top:12px">
   <b>GA • MP-16</b> <button id="load16">Open audio</button>
   <input hidden type="file" id="files16" accept=".wav,.mp3,audio/mpeg,audio/wav">
   <output id="track16" style="display:block;color:#9be5d2;overflow-wrap:anywhere;margin:8px 0">MP3 / WAV · Local playback</output>
   <audio controls id="local16" style="width:100%;height:34px"></audio></div>`);
  player=el('local16');el('load16').onclick=api.load;
  for(const id of ['bass16','treble16'])el(id).oninput=()=>{bootAudio();refreshFX()};
  el('files16').onchange=async e=>{
   const file=e.target.files[0];if(!file)return;
   const a=bootAudio();if(!feed){feed=a.createMediaElementSource(player);feed.connect(strips[6].tone)}
   player.pause();if(url)URL.revokeObjectURL(url);
   player.src=url=URL.createObjectURL(file);el('track16').textContent=file.name;
   try{await player.play()}catch{el('track16').textContent='Press play or choose another MP3 or WAV.'}
  };
  player.onplay=()=>bootAudio();api.adjust();initClock(api,digits)
 }
 };
 return api
})();
function initClock(api,digits){
 const dialog=document.createElement('dialog');
 dialog.id='mc16';
 dialog.innerHTML=`<style>
 #mc16{color:#e6dfce;background:linear-gradient(#363638,#19191a);border:2px solid #676664;border-radius:8px;width:min(410px,93vw);padding:19px;font:14px system-ui;box-shadow:0 12px 40px #000b}
 #mc16::backdrop{background:#08090b99}
 #mc16 header,#mc16 label,#mc16 footer{display:flex;align-items:center;justify-content:space-between;margin:9px 0;gap:12px;position:static;background:none;height:auto;padding:0}
 #mc16 input{accent-color:#ef735c}
 #mc16 select{max-width:65%;background:#151516;color:#eee;padding:7px}
 #mc16 output{font:bold 36px monospace;letter-spacing:3px;color:#ff5440;text-shadow:0 0 9px #f32a17;background:#140906;padding:6px 12px}
 #mc16 fieldset{margin:12px 0;border:1px solid #636163}
 </style>
 <header><strong>GA AUDIO　 MC-01</strong><button id="close" aria-label="Close clock">×</button></header>
 <label> BPM <output>120</output><input aria-label="Tempo" type="range" min="40" max="190" value="120" id="tempo"></label>
 <label>Clock source<select id="source"><option value="">Internal</option></select></label>
 <fieldset><legend>SYNC • Follow clock</legend>
 <label>DSM9 sequencer<input id="ds" type="checkbox"></label>
 <label>Poly 12 arpeggiator<input id="poly" type="checkbox"></label>
 <label>mikroSEQ sequencer<input id="mikro" type="checkbox"></label>
 <label>Drone Machine · Follow clock<input type="checkbox" id="dmFollow"></label>
 <label>Drone FRS<select id="dmFrs"><option>FOCUS</option><option>RELAX</option><option>SLEEP</option></select></label>
 <label>Speed override<input id="dmSpeed" type="range" min="-12.5" max="12.5" step=".1" value="0"><span id="dmValue">0%</span></label>
 <label>Christmas bells<input id="bells" type="checkbox"></label>
 <label>MIDI out<select id="dest"><option value="">Off</option></select></label>
 </fieldset>
 <small id="state">Connect MIDI to list external clock devices.</small><p id="midiFocusClock" style="color:#f3be9c;font:13px monospace;margin:8px 0">MIDI TARGET · POLY 12</p>
 <footer><button id="link">Connect MIDI</button><button id="setup">MIDI settings</button><button id="run">Start</button></footer>`;
 document.body.append(dialog);
 const q=s=>dialog.querySelector(s), bpm=q('#tempo'),src=q('#source'),dest=q('#dest'),ds=q('#ds'),arp=q('#poly'),micro=q('#mikro'),bells=q('#bells'),run=q('#run'),state=q('#state');
 let midi,input,output,running=false,timer,deadline,beats=0,stamp=0,oldSync=false;
 const syncKey='sf-mc01-follow-v1';
 let prefs={drums:true,poly:true,mikro:false};
 try{prefs={...prefs,...JSON.parse(localStorage.getItem(syncKey)||'{}')}}catch{}
 ds.checked=api.ownsDrums=!!prefs.drums;arp.checked=api.ownsPoly=!!prefs.poly;micro.checked=api.ownsMikro=!!prefs.mikro;mikroClockUI(api.ownsMikro);
 function remember(){try{localStorage.setItem(syncKey,JSON.stringify({drums:ds.checked,poly:arp.checked,mikro:micro.checked}))}catch{}}
 api.drumReady=()=>{if(api.ownsDrums){drumApi.sync(true);drumSync.disabled=true;drumSync.setAttribute('aria-pressed','true');drumSync.textContent='Clock · MC-01'}};
 api.polyReady=()=>{if(api.ownsPoly)liveSynth.studioClock(true)};
 api.mikroReady=()=>{mikroClockUI(api.ownsMikro);if(api.ownsMikro){mikroApi.setTempo(tempo());if(running)mikroClock(250,performance.now(),input?undefined:tempo())}};
 // Instrument play starts a free-running clock, not all other transports.
 api.ensureClock=()=>{if(!running&&!input)start(250,true)};

 function display(n){
  if(api.ownsMikro)mikroApi?.setTempo(n);
  digits.txt=q('output').textContent=String(Math.round(n)).padStart(3,'0');dirty=true;
  if(bells.checked){winter.speed.value=n;winter.speed.oninput()}
 }
 const tempo=()=>+bpm.value;
 let scheduledTempo=tempo(),lastTick=0,lastPump=0,horizon=140;
 function pulse(code,time,targets={drums:api.ownsDrums,poly:api.ownsPoly,mikro:api.ownsMikro,out:true}){
  const n=input?undefined:tempo();
  if(targets.out)window.sfTape?.clock(code,time,n);
  if(targets.drums)drumApi?.midi(code,time,n);
  if(targets.mikro)mikroClock(code,time,n);
  if(targets.poly)liveSynth?.studioPulse?.({data:[code],timeStamp:time,studioBpm:n});
  if(targets.out&&output?.state==='connected'&&(code!==248||time>=performance.now()-50))output.send([code],Math.max(performance.now(),time));
  if(code===248&&input&&beats++%24===0){
   if(stamp&&time>stamp)display(60000/(time-stamp));stamp=time
  }
 }
 function pump(){
  if(!running||input)return;
  const now=performance.now(),period=2500/tempo();
  if(lastPump)horizon=Math.max(140,Math.min(750,Math.max(horizon*.94,(now-lastPump)*1.5+30)));lastPump=now;
  if(scheduledTempo!==tempo()){scheduledTempo=tempo();deadline=Math.max(now,lastTick+period)}
  // Do not discard clock ticks when rendering is delayed. Schedule ahead on the audio timeline.
  if(now-deadline>5000)deadline+=Math.floor((now-deadline)/period/24)*24*period;
  while(deadline<=now+horizon){pulse(248,deadline);lastTick=deadline;deadline+=period}
  timer=setTimeout(pump,20)
 }
 function stop(){
  clearTimeout(timer);
  if(running){output?.clear?.();pulse(252,performance.now());if(bells.checked)winter.stop()}
  running=false;run.textContent='Start';state.textContent='Clock stopped'
 }
 function start(code=250,freeRun=false){
  stop();bootAudio();running=true;run.textContent='Stop';beats=stamp=0;
  scheduledTempo=tempo();lastPump=0;horizon=140;deadline=performance.now()+(input?0:100);lastTick=deadline;
  if(freeRun)pulse(code,deadline,{drums:false,poly:api.ownsPoly,out:false});else pulse(code,deadline);
  if(!freeRun&&bells.checked){winter.stop();winter.play()}
  state.textContent=input?'Following external MIDI clock':'MC-01 internal clock running · '+tempo()+' BPM';
  if(!input)pump()
 }
 function message(e){
  const n=e.data[0];
  if(n===250||n===251)start(n);
  else if(n===252)stop();
  else if(n===248&&running)pulse(n,e.timeStamp)
 }
 function ready(){
  ds.disabled=!drumApi;arp.disabled=!liveSynth?.studioPulse;micro.disabled=!mikroApi;
  bells.disabled=look!==6;
  if(bells.disabled&&bells.checked){winter.stop();bells.checked=false}
 }
 api.openClock=(x,zone)=>{
  ready();bootAudio();
  if(zone){
   const xs=zone.screen.map(p=>p[0]);
   if((x-Math.min(...xs))/(Math.max(...xs)-Math.min(...xs))>.76){q('#setup').click();return}
  }
  dialog.showModal()
 };
 const shortcut=document.createElement('button');shortcut.textContent='MC-01';shortcut.className='small';shortcut.onclick=()=>api.openClock();
 document.querySelector('.midiLink').after(shortcut);
 q('#close').onclick=()=>dialog.close();
 q('#setup').onclick=()=>{dialog.close();document.querySelector('.midiLink').click()};
 dialog.onkeydown=e=>e.stopPropagation();
 bpm.oninput=()=>{display(tempo());if(running&&!input){state.textContent='MC-01 internal clock running · '+tempo()+' BPM';clearTimeout(timer);pump()}};
 ds.onchange=()=>{
  if(!ds.checked&&running)pulse(252,performance.now(),{drums:true});
  api.ownsDrums=ds.checked;remember();
  if(ds.checked)oldSync=drumSync.getAttribute('aria-pressed')==='true';
  const synced=ds.checked||oldSync;
  drumApi.sync(synced);drumSync.disabled=ds.checked;
  drumSync.setAttribute('aria-pressed',String(synced));drumSync.textContent=ds.checked?'Clock · MC-01':synced?'Clock · MIDI':'Clock · Internal';
  if(ds.checked&&running)pulse(250,input?performance.now():deadline,{drums:true})
 };
 arp.onchange=()=>{
  if(!arp.checked&&running)pulse(252,performance.now(),{poly:true});
  api.ownsPoly=arp.checked;remember();liveSynth.studioClock(arp.checked);
  if(arp.checked&&running)pulse(250,input?performance.now():deadline,{poly:true})
 };
 api.setMikroSync=enabled=>{
  if(!mikroApi)return;micro.checked=api.ownsMikro=!!enabled;remember();mikroClockUI(enabled);
  if(enabled){mikroApi.setTempo(tempo());if(running)mikroClock(250,input?performance.now():Math.max(performance.now(),deadline),input?undefined:tempo())}
  else mikroClock(252,performance.now());
 };
 micro.onchange=()=>api.setMikroSync(micro.checked);
 bells.onchange=()=>{winter.stop();display(tempo());if(bells.checked&&running)winter.play()};
 run.onclick=()=>running?stop():start();
 q('#link').onclick=async()=>{
  try{
   midi=await navigator.requestMIDIAccess();stop();
   for(const [select,ports] of [[src,midi.inputs],[dest,midi.outputs]]){
    select.length=1;
    for(const port of ports.values())select.add(new Option(port.name,port.id))
   }
   src.onchange();state.textContent='External input follows MIDI Start, Clock and Stop.'
  }catch{state.textContent='MIDI unavailable. Check browser support and device permissions.'}
 };
 src.onchange=dest.onchange=()=>{
  stop();input?.removeEventListener('midimessage',message);
  input=midi.inputs.get(src.value);output=midi.outputs.get(dest.value);
  input?.addEventListener('midimessage',message);bpm.disabled=!!input;
  display(+bpm.value)
 };
 for(const id of ['polyReset','polyStop'])document.getElementById(id).addEventListener('click',()=>{stop();document.getElementById('local16').pause();selectFX(0);panelFX.hidden=true});
 window.addEventListener('pagehide',stop);
 display(120);if(drumApi)api.drumReady();if(liveSynth)api.polyReady();dialog.addEventListener('focusin',ready)
}
