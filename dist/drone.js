// Hosted in the same origin so the worklets, recorder and desk share one clock.
window.sfTape=(()=>{
 const frame=document.createElement('iframe'),room=document.createElement('section');
 room.hidden=true;room.id='tapeRoom';room.style='position:fixed;inset:44px var(--sf-strip-width) 15px 8px;z-index:5;background:#191c1e';
 room.innerHTML='<button style="height:34px">‹ Back to Studio</button> <span style="color:#ddd;font:14px system-ui">DM-1649 · Four-track tape machine</span>';
 frame.title='Drone Machine';frame.style='border:none;width:100%;height:calc(100% - 34px)';
 room.append(frame);document.body.append(room);
 room.querySelector('button').onclick=()=>{room.hidden=true;sfChannelStrip.focus(null);projectWall()};
 const style=document.createElement('style');
 style.textContent=`
 #tapeRoom.wallDeck[hidden]{display:block!important;position:fixed!important;inset:0 auto auto 0!important;width:1880px;height:930px;transform-origin:0 0;pointer-events:none;z-index:1!important;overflow:hidden}
 #tapeRoom.wallDeck>:not(iframe){display:none}
 #tapeRoom.wallDeck iframe{height:100%!important;display:block}
 #tapeRoom:not([hidden]){z-index:9999!important}
 `;
 document.head.append(style);
 // Use the same three 3D corners and perspective divide as the Studio wall.
 function projectWall(){
  if(!room.hidden)return;
  const [a,b,c]=wallDrone.p.map(view);
  const show=!editMode&&studioGraphics.quality!=='audio'&&Math.min(a[2],b[2],c[2])>.06&&camera[2]>wallDrone.p[0][2];
  room.classList.toggle('wallDeck',show);
  if(!show)return;
  const rect=cv.getBoundingClientRect(),x=rect.left+W/2,y=rect.top+H/2;
  const f=Math.min(W,H*1.68)/(2*Math.tan(fov*Math.PI/360));
  function column(p,base,k){
   const z=(p[2]-base[2])/k;
   return [(p[0]-base[0])*f/k+x*z,-(p[1]-base[1])*f/k+y*z,0,z]
  }
  room.style.transform='matrix3d('+[...column(b,a,1880),...column(c,a,930),0,0,1,0,...column(a,[0,0,0],1)].join(',')+')'
 }
 const q=s=>document.querySelector('#mc16 #'+s);
 const follow=q('dmFollow'),frs=q('dmFrs'),speed=q('dmSpeed');
 const routes=[1,2,3,4].map(id=>({id,fx:true,fader:false,mix:[id]}));
 let deck,output,ratio=1,tempo=120,wait,loaded,opening,externalBeat=0,count=0;
 const protectedTracks=new Set(),chains=new Map(),pending=new Map();
 function guard(){if(output)output.gain.value=protectedTracks.size?0:1}
 function release(i){protectedTracks.delete(i);guard()}
 function clear(i){
  const chain=chains.get(i);if(!chain)return;
  for(const [a,b] of chain.edges)try{a.disconnect(b)}catch{}
  chains.delete(i)
 }
 function update(){
  for(const c of chains.values())if(c.tone){c.tone.gain.value=strips[8].tone.gain.lastTarget??0;c.pan.pan.value=strips[8].pan.pan.lastTarget??0}
  for(const c of chains.values())for(const [gain,index] of c.faders){
   const f=index===7?studioOutput.gain:strips[index].level.gain;
   gain.gain.setTargetAtTime(f.lastTarget??f.value,audio.currentTime,.012)
  }
 }
 function tap(i){
  bootAudio();
  const r=routes[i],ids=r.id===9?r.mix:[r.id];
  if(!ids.length||ids.some(x=>![1,2,3,4,5,6,7,8].includes(x)))throw Error('Choose a valid recording source.');
  const ports=r.ports||[0];
  if(r.id===8&&(!interfaceSplit||!Array.isArray(ports)||ports.length<1||ports.length>2||ports.some(n=>!Number.isInteger(n)||n<0||n>=interfaceCount)))throw Error('Select an available input in Audio settings.');
  const key=JSON.stringify(r),old=chains.get(i);
  if(old?.key===key&&(r.id!==8||old.live===sourceLive))return old.sum;
  clear(i);
  const sum=audio.createGain(),edges=[],faders=[];
  sum.gain.value=1/ids.length;
  chains.set(i,{sum,key,edges,faders,live:sourceLive});
  function link(a,b){a.connect(b);edges.push([a,b])}
  for(const id of ids){
   if(id<=4||id===8)inputBus(id);
   let raw=id===7?masterBus:id===5?sendBus:id===6?chainFX.wetFX:id===8?sourceLive:inputs[id];
   if(id===8){
    raw=audio.createChannelMerger(2);
    for(let side=0;side<2;side++)interfaceSplit.connect(raw,ports[side]??ports[0],side);
    edges.push([interfaceSplit,raw])
   }
   let node=raw;
   if(r.fx){
    if(id===8){
     const tone=audio.createBiquadFilter(),pan=audio.createStereoPanner();
     tone.type='highshelf';tone.frequency.value=1800;
     link(raw,tone);link(tone,pan);node=pan;
     Object.assign(chains.get(i),{tone,pan})
    }else node=id===7?studioEQ:strips[id].pan
   }
   if(r.fader){
    const g=audio.createGain();link(node,g);node=g;faders.push([g,id])
   }
   link(node,sum)
  }
  update();return sum
 }
 function speedChange(){
  ratio=follow.checked?tempo/120:1;
  q('dmValue').textContent=speed.value+'%';
  deck?.speed(frs.value,+speed.value)
 }
 follow.onchange=frs.onchange=speed.oninput=speedChange;
 function clock(code,time,bpm){
  if(!deck||!follow.checked)return;
  if(code===248){
   if(!bpm&&count++%24===0){
    if(externalBeat&&time>externalBeat)bpm=60000/(time-externalBeat);
    externalBeat=time
   }
   if(bpm&&bpm>=30&&bpm<=300&&Math.abs(tempo-bpm)>.05){tempo=bpm;speedChange()}
   return
  }
  if(code===250||code===251||code===252){
   if(code!==252){externalBeat=count=0;if(bpm)tempo=bpm;speedChange()}
   for(const t of pending.keys())clearTimeout(t);pending.clear();
   const t=setTimeout(()=>{pending.delete(t);if(follow.checked)deck.clock(code)},Math.max(0,time-performance.now()));pending.set(t,code)
  }
 }
 async function dbOp(value){
  const db=await new Promise((ok,fail)=>{
   const req=indexedDB.open('sf-studio-tape',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('session');
   req.onsuccess=()=>ok(req.result);req.onerror=()=>fail(req.error)
  });
  try{return await new Promise((ok,fail)=>{
   const tx=db.transaction('session',value?'readwrite':'readonly'),s=tx.objectStore('session');
   const request=value?s.put(value,'current'):s.get('current');
   tx.oncomplete=()=>ok(request.result);tx.onabort=()=>fail(tx.error)
  })}finally{db.close()}
 }
 function init(){
  if(!opening){
   loaded=new Promise(resolve=>wait=resolve);
   frame.src='drone/index.html';
   opening=(async()=>{
    const saved=await dbOp();
    await loaded;
    if(saved)await deck.restore(saved)
   })()
  }
  return opening
 }
 window.addEventListener('load',()=>{projectWall();init().catch(e=>console.warn('Tape recall',e))},{once:true});
 return {routes,clock,update,projectWall,openClock:()=>hardware.openClock(),channels:()=>interfaceCount,context:bootAudio,
  async open(){bootAudio();room.hidden=false;room.style.transform="";room.classList.remove("wallDeck");sfChannelStrip.focus('drone');try{await init()}catch(e){alert('Tape recall failed: '+e.message)}},
  ready(api){deck=api;speedChange();wait()},
  output(){if(!output){output=audio.createGain();output.connect(inputBus(0));guard()}return output},
  tap,prepare(ids){ids.forEach(tap)},
  capture(i){if([5,6,7].includes(routes[i].id)){protectedTracks.add(i);guard()}return tap(i)},
  release,ratio:()=>ratio,
  settings(){return {routes:structuredClone(routes),follow:follow.checked,frs:frs.value,speed:+speed.value}},
  restore(s){
   if(s.routes?.length!==4||!s.routes.every(r=>Number.isInteger(r.id)&&r.id>0&&r.id<=9&&Array.isArray(r.mix)&&r.mix.every(n=>[1,2,3,4].includes(n))))throw Error('Invalid tape routing');
   routes.forEach((_,i)=>clear(i));routes.splice(0,4,...s.routes);
   follow.checked=!!s.follow;frs.value=s.frs;speed.value=s.speed;speedChange()
  },
  async save(){if(opening){await opening;await dbOp(deck.snapshot())}}
 }
})();
