// A second view of the existing desk controls, never a second mixer.
(()=>{
 const mapping={drone:0,synth:1,sampler:2,microseq:3,drums:4,fx:5,hifi:6,master:7};
 const names=['Drone Machine','SF Poly 12','GMC-9000','microSEQ','DSM9','FX Lab','GA Audio Hi-Fi','Mastering'];
 const el=document.createElement('aside');el.id='sfChannelStrip';el.hidden=true;el.setAttribute('aria-label','Focused instrument mixer channel');
 const style=document.createElement('style');style.textContent=`
 :root{--sf-strip-width:clamp(128px,16vw,184px)}
 #sfChannelStrip{position:fixed;right:8px;top:50%;transform:translateY(-50%);width:calc(var(--sf-strip-width) - 16px);max-height:calc(100dvh - 100px);overflow:auto;z-index:6;box-sizing:border-box;padding:9px;background:linear-gradient(110deg,#3b3e40,#202326 40%,#282a2d);border:1px solid #6c6d6c;border-radius:9px;box-shadow:0 6px 20px #0009,inset 0 1px 1px #fff2;color:#f0e9d9;font:12px system-ui;touch-action:pan-y}
 #sfChannelStrip[hidden]{display:none}
 #sfChannelStrip header{position:static;background:none;display:flex;align-items:center;justify-content:space-between;gap:4px;padding:0 0 6px;border-bottom:1px solid #666;height:auto}
 #sfChannelStrip header button{font-size:20px;line-height:1;padding:2px 6px}
 #sfChannelStrip strong{font-size:13px;color:#ffdda0;text-shadow:0 0 5px #f4ba6950}
 #sfChannelStrip .meters{display:flex;gap:4px;justify-content:center;margin:8px auto}
 #sfChannelStrip .meter{display:flex;flex-direction:column-reverse;gap:2px;width:12px}
 #sfChannelStrip .meter i{height:5px;border-radius:1px;background:#1a3027}
 #sfChannelStrip .meter i:nth-child(6),#sfChannelStrip .meter i:nth-child(7){background:#39341f}
 #sfChannelStrip .meter i:nth-child(8){background:#371d1a}
 #sfChannelStrip .meter i.on{background:#69da87;box-shadow:0 0 4px #69da8750}
 #sfChannelStrip .meter i.on:nth-child(6),#sfChannelStrip .meter i.on:nth-child(7){background:#e8c75e}
 #sfChannelStrip .meter i.on:nth-child(8){background:#ff6550}
 #sfChannelStrip .rotaries{display:grid;gap:7px}
 #sfChannelStrip .rotary{display:grid;grid-template-columns:37px 1fr;align-items:center;gap:6px;min-height:36px}
 #sfChannelStrip .rotary b{font-size:10px;display:block}
 #sfChannelStrip .rotary output{font-size:10px;color:#c4cbd0}
 #sfChannelStrip .dial{width:35px;height:35px;position:relative;border-radius:50%;border:2px solid #151719;background:radial-gradient(circle at 34% 30%,#ffffff38,transparent 58%),var(--cap);box-shadow:0 2px 4px #000b,inset 0 0 0 2px #ffffff12;touch-action:none;cursor:ns-resize}
 #sfChannelStrip .dial::after{content:'';position:absolute;inset:2px;transform:rotate(var(--angle));background:linear-gradient(#f4f1de,#f4f1de) center top/2px 9px no-repeat}
 #sfChannelStrip .dial:focus-visible{outline:2px solid #f2c77f}
 #sfChannelStrip .switches{display:flex;gap:5px;margin:9px 0}
 #sfChannelStrip .switches button{flex:1;padding:6px 2px;background:#242628;border:1px solid #82817d;font-size:11px}
 #sfChannelStrip .switches button[aria-pressed=true]:first-child{background:#963e35;color:white}
 #sfChannelStrip .switches button[aria-pressed=true]:last-child{background:#94752e;color:white}
 #sfChannelStrip .level{display:flex;align-items:center;flex-direction:column;gap:3px;font-size:11px}
 #sfChannelStrip .level input{writing-mode:vertical-lr;direction:rtl;width:28px;height:clamp(65px,18dvh,155px);accent-color:#e3d7c2;touch-action:none}
 #sfChannelStrip .level output{color:#f5d5a5;font-variant-numeric:tabular-nums}
 body.sfStripOpen .stage{width:calc(100% - var(--sf-strip-width))}
 body.sfStripOpen #immersiveTools{right:calc(var(--sf-strip-width) + 10px)}
 body.sfStripOpen :is(#polyRoom,#drumRoom,#sampleRoom,#mikroRoom).open:not(.immersiveSurface){right:var(--sf-strip-width)}
 body.sfStripFull #sfChannelStrip{z-index:10001}
 @media(max-height:500px){#sfChannelStrip{max-height:calc(100dvh - 24px);top:12px;transform:none}.edgeMenus body:has(>header.revealed) #sfChannelStrip{z-index:6}}
 `;document.head.append(style);document.body.append(el);
 let index=-1,dismissed=false,lastId=null,bind=[],meter=[],drag=null;
 function change(c,v){setControl(c,v);updateStrip()}
 function draw(i){
  index=i;bind=[];meter=[];
  const controls=controlList.filter(c=>c.panel==='mix'&&c.strip===ch[i]);
  el.replaceChildren();
  const head=document.createElement('header'),title=document.createElement('strong'),close=document.createElement('button');
  title.textContent=names[i];close.textContent='×';close.title='Hide channel strip';close.setAttribute('aria-label','Hide channel strip');close.onclick=()=>{dismissed=true;visibility(false)};head.append(title,close);el.append(head);
  const sourceFrame=({1:document.getElementById('polyFrame'),2:document.getElementById('sampleFrame'),3:document.getElementById('mikroFrame'),4:document.getElementById('drumFrame')})[i];
  if(sourceFrame){
   const status=document.createElement('small');status.style.cssText='display:block;margin:5px 0 0;font:10px system-ui;color:#b9c9b9;overflow-wrap:anywhere';
   el.append(status);
   bind.push(()=>{status.textContent=sourceFrame.dataset.source||'Checking GitHub…';status.title=sourceFrame.dataset.sourceError||status.textContent;status.style.color=status.textContent.startsWith('Local backup')?'#ffc18a':'#b9c9b9'});
  }
  const meters=document.createElement('div');meters.className='meters';meters.setAttribute('aria-label','Stereo level meter');
  for(let side=0;side<2;side++){const m=document.createElement('div');m.className='meter';const leds=Array.from({length:8},()=>document.createElement('i'));m.append(...leds);meters.append(m);meter.push(leds)}el.append(meters);
  const rot=document.createElement('div');rot.className='rotaries';el.append(rot);
  for(const c of controls.filter(c=>c.type==='knob')){
   const row=document.createElement('div'),dial=document.createElement('div'),label=document.createElement('div'),name=document.createElement('b'),out=document.createElement('output');
   row.className='rotary';dial.className='dial';dial.tabIndex=0;dial.setAttribute('role','slider');dial.setAttribute('aria-label',c.name);dial.setAttribute('aria-valuemin','0');dial.setAttribute('aria-valuemax','100');
   dial.style.setProperty('--cap',({Pan:'#527b99',Tone:'#52795b','FX Send':'#9c4b47'})[c.name]||'#8c7960');
   name.textContent=c.name.toUpperCase();label.append(name,out);row.append(dial,label);rot.append(row);
   dial.onpointerdown=e=>{e.preventDefault();dial.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,v:c.value}};
   dial.onpointermove=e=>{if(drag?.id===e.pointerId)change(c,drag.v+(e.clientX-drag.x+drag.y-e.clientY)/160)};
   dial.onpointerup=dial.onpointercancel=()=>{drag=null};
   dial.onkeydown=e=>{const step=['ArrowUp','ArrowRight'].includes(e.key)?1:['ArrowDown','ArrowLeft'].includes(e.key)?-1:0;if(step){e.preventDefault();e.stopPropagation();change(c,c.value+step*.02)}};
   bind.push(()=>{dial.style.setProperty('--angle',(-135+c.value*270)+'deg');dial.setAttribute('aria-valuenow',Math.round(c.value*100));out.textContent=c.name==='Pan'?(Math.abs(c.value-.5)<.01?'C':Math.round(Math.abs(c.value-.5)*200)+(c.value<.5?' L':' R')):Math.round(c.value*100)+'%'});
  }
  const switches=document.createElement('div');switches.className='switches';
  for(const c of controls.filter(c=>['Mute','Solo'].includes(c.name))){const b=document.createElement('button');b.textContent=c.name;b.onclick=()=>{activateButton(c);updateStrip()};switches.append(b);bind.push(()=>b.setAttribute('aria-pressed',String(!!c.value)))}el.append(switches);
  const c=controls.find(c=>c.name==='Level');if(c){const label=document.createElement('label'),r=document.createElement('input'),o=document.createElement('output');label.className='level';label.textContent='LEVEL';r.type='range';r.min=0;r.max=1000;r.setAttribute('aria-label','Channel level');r.oninput=()=>change(c,+r.value/1000);label.append(r,o);el.append(label);bind.push(()=>{r.value=Math.round(c.value*1000);o.textContent=c.value===0?'−∞ dB':(20*Math.log10(c.value*2)).toFixed(1)+' dB'})}
 }
 function visibility(on,full=false){const changed=el.hidden===on;el.hidden=!on;document.body.classList.toggle('sfStripOpen',on);document.body.classList.toggle('sfStripFull',on&&full);if(changed)res()}
 function focus(id){if(!Object.hasOwn(mapping,id)){lastId=null;visibility(false);return}dismissed=false;lastId=id;if(index!==mapping[id])draw(mapping[id]);visibility(true)}
 window.sfChannelStrip={focus};
 function tick(){
  const fullId=document.querySelector('#tapeRoom')?.hidden===false?'drone':mikroRoom.classList.contains('open')&&!mikroRoom.classList.contains('immersiveSurface')?'microseq':shell.classList.contains('open')&&!shell.classList.contains('immersiveSurface')?'synth':drumRoom.classList.contains('open')&&!drumRoom.classList.contains('immersiveSurface')?'drums':sampleRoom.classList.contains('open')&&!sampleRoom.classList.contains('immersiveSurface')?'sampler':labFull&&immersive.active!=='fx'?'fx':!panelOverlay.hidden?openPanelId:null;
  const id=fullId||immersive.active||currentPanel||(!panelFX.hidden?'hifi':null);
  if(id!==lastId){lastId=id;dismissed=false}
  if(!editMode&&Object.hasOwn(mapping,id)&&!dismissed){if(index!==mapping[id])draw(mapping[id]);visibility(true,!!fullId);for(const f of bind)f();const row=meterRows[index];meter.forEach((leds,side)=>leds.forEach((led,j)=>led.classList.toggle('on',20*Math.log10(Math.max(1e-6,row.envelope?.[side]||0))>=[-48,-36,-27,-20,-14,-8,-4,-.5][j])))}
  else visibility(false);
 }
 setInterval(tick,100);tick();
})();
