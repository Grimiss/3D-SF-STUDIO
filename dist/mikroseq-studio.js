// One persistent editor and one stereo bus, shared by 3D and 2D views.
const mikroRoom=document.getElementById('mikroRoom'),mikroFrame=document.getElementById('mikroFrame'),
 mikroStatus=document.getElementById('mikroState'),mikroSync=document.getElementById('mikroSync');
let mikroApi=null,mikroRegistration=null,mikroClockToken=0,mikroClockRunning=false,mikroClockTimer=0;
const mikroModules=new WeakMap();
function mikroWorklet(url){
 const ctx=bootAudio();let task=mikroModules.get(ctx);
 if(!task){task=ctx.audioWorklet.addModule(url).catch(e=>{mikroModules.delete(ctx);throw e});mikroModules.set(ctx,task)}
 return task;
}
function wakeMikro(){
 if(!mikroApi)return;
 try{bootAudio();mikroApi.start().then(ok=>{mikroStatus.textContent=ok?'mikroSEQ · Ch 4 · Audio on':'mikroSEQ · Ch 4 · Tap to enable audio'}).catch(e=>{mikroStatus.textContent='mikroSEQ · Audio: '+e.message})}
 catch(e){mikroStatus.textContent='mikroSEQ · Audio: '+e.message}
}
function openMikro(){
 if(editMode)return;
 window.midiFocus?.select('microseq');mikroRoom.classList.add('open');mikroRoom.inert=false;
 mikroFrame.contentWindow.focus();bootAudio();wakeMikro()
}
function closeMikro(){
 mikroApi?.releaseInputs();mikroRoom.classList.remove('open');mikroRoom.inert=true;mikroFrame.blur();dirty=true
}
function mikroBack(){
 if(typeof immersive!=='undefined'&&immersive.active==='microseq'){document.getElementById('immersiveReturn').click();return}
 closeMikro();
}
function mikroClockUI(on){
 mikroSync.setAttribute('aria-pressed',String(on));mikroSync.textContent=on?'Clock · MC-01':'Clock · Internal';
}
function mikroClock(code,time,bpm){
 if(Number.isFinite(bpm)&&bpm>=40&&bpm<=240)mikroApi?.setTempo(bpm);
 if(code===248)return;
 clearTimeout(mikroClockTimer);const token=++mikroClockToken;
 if(code===252){mikroClockRunning=false;mikroApi?.clock('stop',token);return}
 if(code!==250&&code!==251)return;
 mikroClockRunning=true;
 const run=()=>{if(token===mikroClockToken&&mikroClockRunning)mikroApi?.clock(code===250?'start':'continue',token)?.catch?.(e=>{mikroStatus.textContent='Clock: '+e.message})};
 mikroClockTimer=setTimeout(run,Math.max(0,time-performance.now()));
}
function stopMikro(){
 clearTimeout(mikroClockTimer);mikroClockToken++;mikroClockRunning=false;mikroApi?.stop();
}
Object.assign(window.sfAudio,{
 mikroBus:()=>{bootAudio();return inputBus(3)},mikroWorklet,
 mikroLoaded(api){mikroRegistration?.(api)},
 mikroBack,
 mikroClockCurrent:token=>mikroClockRunning&&token===mikroClockToken,
 async mikroConnectMidi(){if(!liveSynth)throw Error('Studio MIDI is still loading');await liveSynth.connectMIDI(false);drawMidi()}
});
mikroSync.onclick=()=>hardware.setMikroSync?.(mikroSync.getAttribute('aria-pressed')!=='true');
document.getElementById('mikroStop').onclick=stopMikro;
for(const id of ['polyStop','polyReset','saveExit'])document.getElementById(id).addEventListener('click',stopMikro);
window.addEventListener('pagehide',stopMikro);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mikroRoom.classList.contains('open')&&!document.querySelector('dialog[open]')){e.stopImmediatePropagation();mikroBack()}},true);
