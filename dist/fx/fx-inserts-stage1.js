/* FX-ARCH-02: one state/controller for eight serial racks plus two wet AUX buses. */
(function(root){'use strict';const FX=root.DroneFXLabPhase1,L=root.SFFXLibrary;const TRACK_SLOT_COUNT=4,AUX_SLOT_COUNT=1;
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,Number.isFinite(+v)?+v:a));let nextId=0;const uniqueId=()=>`sf-insert-${Date.now().toString(36)}-${++nextId}`;
const defaultParameters=()=>({...FX.SPEC.TREMOLO,MIX:100});const known=k=>k==='TREMOLO'||!!L?.C[k];const keys=k=>L?.axes(k)||['RATE','DEPTH','SHAPE','STEREO'];const params=(k,p)=>L?L.norm(k,p):Object.fromEntries(Object.entries(defaultParameters()).map(([key,v])=>[key,clamp(p?.[key]??v)]));
// Fixed performance assignments shared by track inserts and both wet AUX editors.
const gestureMap={
 'MULTI-DELAY':[['SPREAD','TIME'],['FEEDBACK','MIX']],
 'DELOMETER':[['HEAD','TAPE SPEED'],['FEEDBACK','MODULATION']],
 'MIKROSEQ DELAY':[['WIDTH','TIME'],['FEEDBACK','MIX']],
 'MODULATED HALL':[['DECAY','TONE'],['MOD','MIX']],
 'SPRING REVERB':[['DECAY','TONE'],['DWELL','MIX']],
 'GLOBAL HALL IR':[['COLOUR',null],['MIX',null]],
 'DREAM DATTORRO':[['SIZE','COLOUR'],['DAMP','MIX']],
 'CHORUS':[['RATE','DEPTH','VOICES'],['MIX',null]],
 'PHASER':[['RATE','DEPTH'],['FEEDBACK','MIX']],
 'FLANGER':[['RATE','DEPTH'],['FEEDBACK','MIX']],
 'TREMOLO':[['RATE','SHAPE'],['DEPTH','STEREO']],
 'FILTOSCILL':[['FILTER','ATTACK'],['RESONANCE','RELEASE','MIX']],
 'TAPE SATURATION':[['DRIVE','TONE'],['MIX','COMP']],
 'COMPRESSOR':[['AMOUNT',null],['DRIVE','MIX']],
 'MORPHOSCOPE':[['SHIMMER','SMOOTH'],['TEXTURE','MIX']],
 'TAPE SYNTH SIMULATION':[['HISS','SATURATION','GAIN','TONE'],['WOW & FLUTTER','COMPRESSION','MIX']],
 'LO-FI':[['AGE','MIC SIM','CASSETTE'],['SPEAKER SIM','BITCRUSHER','MIX','VINYL']]
};
const rackSoften=new WeakMap(),auxOwners=new WeakMap();
/* V14 gesture transport: per-slot host-owned banks for all occupied effect slots. */
function makeGestureBank(){return {steps:Array(16).fill(true),smooth:false,ping:false,clip:null};}
function createGestureEngine(bank,{now,position,move,stopMotion,clearTrail,rate=()=>50,notify}){
 let mode='ready',take=[],started=0,armPos=null,slot=0,elapsed=0,lastTick=null,playPing=false,returnOrigin=null,pendingReturn=false,previewed=false,returning=false;
 const maxLength=120000;
 const glideDuration=()=>returnOrigin?bank.clip.duration/3:0;
 const cycle=()=>bank.clip.duration*(playPing?2:1)+glideDuration();
 function latchMode(){
   playPing=bank.ping;
   returnOrigin=(!playPing&&bank.smooth&&bank.steps[slot]&&pendingReturn)?position():null;
   previewed=false;returning=false;
 }
 const tell=()=>notify({mode,slot,clip:bank.clip});
 function capture(t=now()){
   if(mode!=='armed'&&mode!=='recording')return;
   const p=position();
   if(mode==='armed'){
     if(Math.hypot(p.x-armPos.x,p.y-armPos.y)<.003)return;
     mode='recording';started=t;take=[[0,armPos.x,armPos.y],[1,p.x,p.y]];tell();return;
   }
   const at=Math.min(maxLength,t-started),last=take.at(-1);
   if(at-last[0]>=15)take.push([at,p.x,p.y]);
   if(at>=maxLength)finish(t,false);
 }
 function finish(t=now(),sample=true){
   if(mode!=='armed'&&mode!=='recording')return;
   if(mode==='recording'){
     const end=Math.min(maxLength,Math.max(180,t-started)),p=position();
     const final=sample?[end,p.x,p.y]:[end,take.at(-1)[1],take.at(-1)[2]];
     if(end===take.at(-1)[0])take[take.length-1]=final;
     else take.push(final);
     bank.clip={duration:end,points:take.map(([t,x,y])=>[t,Math.round(x*10000)/10000,Math.round(y*10000)/10000])};
   }
   take=[];mode='ready';tell();
 }
 function record(){
   if(mode==='armed'||mode==='recording'){finish();return;}
   if(mode==='playing'||mode==='paused')stopMotion();
   mode='armed';armPos=position();take=[];tell();
 }
 function locate(t){
   const pts=bank.clip.points;
   if(t<=0)return pts[0].slice(1);
   if(t>=bank.clip.duration)return pts.at(-1).slice(1);
   let lo=0,hi=pts.length-1;
   while(hi-lo>1){const mid=(lo+hi)>>1;if(pts[mid][0]<=t)lo=mid;else hi=mid;}
   const a=pts[lo],b=pts[hi],f=(t-a[0])/(b[0]-a[0]);
   return [a[1]+f*(b[1]-a[1]),a[2]+f*(b[2]-a[2])];
 }
 function seek(t){
   const d=bank.clip.duration,glide=glideDuration();
   if(returnOrigin&&t<glide){
     const u=Math.max(0,t/glide),ease=u*u*(3-2*u);
     const {x,y}=returnOrigin,[a,b]=locate(0);
     move(x+(a-x)*ease,y+(b-y)*ease);
     return;
   }
   const progress=t-glide;
   move(...locate(playPing&&progress>d?2*d-progress:progress));
 }
 function apply(){
   if(!bank.steps[slot]){previewed=false;if(returning){returning=false;tell();}return;}
   if(!previewed&&!returnOrigin)clearTrail();
   seek(elapsed);previewed=true;
   const next=!!returnOrigin&&elapsed<glideDuration();if(next!==returning){returning=next;tell();}
 }
 function play(enabled=true){
   if(mode==='armed'||mode==='recording')finish();
   if(!bank.clip)return;
   if(mode==='playing'){pause();return;}
   stopMotion();
   if(mode!=='paused'){slot=0;elapsed=0;pendingReturn=false;latchMode();}
   mode='playing';lastTick=null;if(enabled)apply();tell();
 }
 function pause(){if(mode==='playing'){mode='paused';lastTick=null;tell();}}
 function tick(t,enabled){
   if(mode==='armed'||mode==='recording'){if(enabled)capture(t);return false;}
   if(mode==='paused')return true;
   if(mode!=='playing')return false;
   if(!enabled){lastTick=null;return true;}
   const dt=lastTick===null?0:Math.min(150,Math.max(0,t-lastTick));lastTick=t;
   // Adopt a changed direction before the current forward leg reaches its endpoint.
   // If already reversing, finish that leg to avoid a coordinate discontinuity.
   if(elapsed<=bank.clip.duration+glideDuration())playPing=bank.ping;
   elapsed+=dt*Math.max(0,Math.min(100,Number(rate())||0))/50;
   while(elapsed>=cycle()){
     const dur=cycle();
     // A rest never seeks: it holds the last played endpoint. Arm the return
     // only when the next Play step is entered, after any number of rests.
     if(bank.steps[slot]){seek(dur);pendingReturn=!playPing;}
     elapsed-=dur;
     slot=(slot+1)%16;latchMode();tell();
   }
   apply();return true;
 }
 function intervene(){
   if(mode==='playing'||mode==='paused'){mode='ready';lastTick=null;tell();}
 }
 function reset(){intervene();if(mode==='recording'||mode==='armed'){take=[];mode='ready';tell();}}
 function clear(){
   if(!bank.clip&&mode!=='recording'&&mode!=='armed')return;
   bank.clip=null;take=[];armPos=null;mode='ready';slot=0;elapsed=0;lastTick=null;returnOrigin=null;pendingReturn=false;returning=false;previewed=false;
   stopMotion();clearTrail();tell();
 }
 return {play,pause,record,tick,capture,intervene,reset,clear,suspend:()=>lastTick=null,status:()=>({mode,slot,elapsed,returning})};
}

function normalizeSequence(v){
 const b=makeGestureBank();b.steps=b.steps.map((_,i)=>v?.steps?.[i]!==false);b.ping=v?.ping===true;b.smooth=!b.ping&&v?.smooth===true;b.soften=clamp(v?.soften??0);
 const c=v?.clip;if(c&&Number.isFinite(c.duration)&&c.duration>=180&&c.duration<=120000&&Array.isArray(c.points)&&c.points.length>=2&&c.points.length<=8002){
 const pts=c.points;if(pts.every((p,i)=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)&&p[0]>=0&&p[0]<=c.duration&&(!i||p[0]>pts[i-1][0]))&&pts[0][0]===0&&pts.at(-1)[0]===c.duration)b.clip={duration:c.duration,points:pts.map(([t,x,y])=>[t,clamp(x,0,1),clamp(y,0,1)])};
 }return b;
}

function gestureOptions(s){if(!s.algorithm)return [[],[]];const pair=gestureMap[s.algorithm]||[[],[]];return [pair[0].filter(Boolean).concat('SOFTEN'),pair[1].filter(Boolean).concat(s.algorithm==='DELOMETER'?['MIX','SPEED']:s.algorithm==='TREMOLO'?['SPEED','MIX']:['SPEED'])];}
function axisPosition(s,axis){return 100*s.evolution[axis?'y':'x'];}
function gestureValue(s,k){if(k==='SOFTEN')return auxOwners.get(s)?.soften??rackSoften.get(s)??0;if(k==='SPEED')return s.evolution.speed;const c=L?.C[s.algorithm]?.choices?.[k];return c?Math.max(0,c.indexOf(s.parameters[k]))*100/(c.length-1):s.parameters[k];}
function writeGesture(s,k,v){if(k==='SOFTEN'){if(auxOwners.has(s))auxOwners.get(s).soften=v;else rackSoften.set(s,v);const e=s.evolution,b=travelBounds(e,v);if(e.x<b.left||e.x>b.right)e.anchorX=e.x;if(e.y<b.bottom||e.y>b.top)e.anchorY=e.y;}else if(k==='SPEED')s.evolution.speed=Math.max(1,v);else {const c=L?.C[s.algorithm]?.choices?.[k];s.parameters[k]=c?c[Math.round(clamp(v)*(c.length-1)/100)]:v;}}
function normalizeGesture(s,source){const options=gestureOptions(s),old=source?.gesture,legacy=gestureMap[s.algorithm]||[[],[]];const active=options.map((pair,axis)=>{let key;if(old?.active?.[axis]){const from=old.options?.[axis]||legacy[axis];key=from.find((k,j)=>k&&old.active[axis][j]&&pair.includes(k));}else if(Array.isArray(source?.axes))key=source.axes.find(k=>pair.includes(k));else key=pair[0];return pair.map(k=>k===key);});if(!old&&!Array.isArray(source?.axes)){for(const [axis,pair] of options.entries()){const pos=axis?'y':'x',anchor=axis?'anchorY':'anchorX';if(pair[0]&&source?.evolution?.[pos]==null){s.evolution[pos]=gestureValue(s,pair[0])/100;if(source?.evolution?.[anchor]==null)s.evolution[anchor]=s.evolution[pos];}}}const offsets={};for(const [axis,pair] of options.entries())for(const [j,k] of pair.entries())if(active[axis][j]){const v=old?.offsets?.[k];offsets[k]=(k!=='SOFTEN'||source?.gestureSequence)&&Number.isFinite(v)?clamp(v,-100,100):gestureValue(s,k)-axisPosition(s,axis);}s.gesture={active,offsets,options};return s;}
function rebaseGesture(s,k){if(!s.gesture)return;for(const [axis,pair] of gestureOptions(s).entries())if(pair.includes(k)&&s.gesture.active[axis][pair.indexOf(k)])s.gesture.offsets[k]=gestureValue(s,k)-axisPosition(s,axis);}
function toggleGesture(s,axis,j){const pair=gestureOptions(s)[axis];if(!pair||!s.gesture||!(j===-1||pair[j]))return false;for(const k of pair)delete s.gesture.offsets[k];s.gesture.active[axis]=pair.map((_,n)=>n===j);if(j>=0)rebaseGesture(s,pair[j]);if(auxOwners.has(s))s.axes[axis]=j<0?null:pair[j];return true;}
function empty(){return {id:uniqueId(),algorithm:null,enabled:false,parameters:{MIX:100},axes:[null,null],evolution:{frozen:false,infinite:true,speed:50,x:.5,y:.5,vx:0,vy:0,moving:false}};}
function normalSlot(v,trackGesture=false){const s=empty();if(!v||typeof v!=='object')return trackGesture?normalizeGesture(s,v):s;s.id=typeof v.id==='string'&&v.id?v.id:s.id;s.algorithm=known(v.algorithm)?v.algorithm:null;s.enabled=!!s.algorithm&&v.enabled!==false;s.parameters=params(s.algorithm,v.parameters);const k=keys(s.algorithm);const preferred=L?.axisDefaults[s.algorithm]||k;s.axes=[k.includes(v.axes?.[0])?v.axes[0]:preferred[0]||null,null];s.axes[1]=k.includes(v.axes?.[1])&&v.axes[1]!==s.axes[0]?v.axes[1]:[...preferred,...k].find(n=>n!==s.axes[0])||null;const e=v.evolution||{};s.evolution={frozen:!!e.frozen,infinite:e.infinite!==false,speed:clamp(e.speed??50),x:clamp(e.x??(s.parameters[s.axes[0]]??50)/100,0,1),y:clamp(e.y??(s.parameters[s.axes[1]]??50)/100,0,1),vx:clamp(e.vx??0,-2,2),vy:clamp(e.vy??0,-2,2),moving:!!e.moving,anchorX:clamp(e.anchorX??(e.x??(s.parameters[s.axes[0]]??50)/100),0,1),anchorY:clamp(e.anchorY??(e.y??(s.parameters[s.axes[1]]??50)/100),0,1)};if(trackGesture&&s.algorithm){s.gestureSequence=normalizeSequence(v.gestureSequence);if(s.gestureSequence.soften)rackSoften.set(s,s.gestureSequence.soften);}return trackGesture?normalizeGesture(s,v):s;}
function normalize(v,trackCount=v?.tracks?.length===9?9:8){const track=(t,count)=>{const r={mode:t?.mode?2:0,...(count===1?{soften:clamp(t?.soften??40)}:{rackLevel:clamp(t?.rackLevel??100)}),slots:Array.from({length:count},(_,j)=>normalSlot(t?.slots?.[j],count===TRACK_SLOT_COUNT))};if(count===1){const s=r.slots[0],source=t?.slots?.[0];auxOwners.set(s,r);if(s.algorithm){s.gestureSequence=normalizeSequence(source?.gestureSequence);s.gestureSequence.soften=r.soften;}const old=source?.axes;const opts=gestureOptions(s);const compatible=old?.map((k,a)=>k===null?null:opts[a].includes(k)?k:opts[a][0]);normalizeGesture(s,{...source,axes:compatible});s.axes=opts.map((pair,a)=>pair.find((k,j)=>s.gesture.active[a][j])??null);}return r;};return {version:2,tracks:Array.from({length:trackCount},(_,i)=>track(v?.tracks?.[i],TRACK_SLOT_COUNT)),aux:[0,1].map(i=>v?.aux?.[i]?track(v.aux[i],AUX_SLOT_COUNT):track({mode:2,slots:[{algorithm:i?'DELOMETER':'FILTOSCILL',enabled:true}]},AUX_SLOT_COUNT))};}
function throwVelocity(samples,infinite=true){
 const points=samples.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.t));
 if(points.length<2)return {vx:0,vy:0,moving:false};
 let end=points[points.length-1],start=null;
 // Find the most recent actual travel, ignoring duplicate pointerup coordinates.
 for(let j=points.length-2;j>=0;j--){const p=points[j];if(Math.hypot(end.x-p.x,end.y-p.y)>.002){start=p;if(end.t-p.t>=70)break;}}
 if(!start)return {vx:0,vy:0,moving:false};
 const dx=end.x-start.x,dy=end.y-start.y,dist=Math.hypot(dx,dy),dt=Math.max(.035,Math.min(.35,(end.t-start.t)/1000));
 let speed=Math.min(1.2,dist/dt);if(infinite)speed=Math.max(.10,speed);
 if(speed<.025)return {vx:0,vy:0,moving:false};
 return {vx:dx/dist*speed,vy:dy/dist*speed,moving:true};
}
// Additional AUX gesture smoothing only; processor-specific smoothing remains untouched.
function followGesture(s,soften,dt){const a=soften>0?1-Math.exp(-dt/(.02+2.48*Math.pow(soften/100,2))):1;let changed=false;const xy=[s.evolution.x,s.evolution.y];const assignments=s.gesture?gestureOptions(s).flatMap((pair,axis)=>pair.map((k,j)=>[axis,s.gesture.active[axis][j]?k:null])):s.axes.map((k,j)=>[j,k]);for(const [j,k] of assignments)if(k&&!(s.algorithm==='FILTOSCILL'&&s.parameters.MODEL==='LEGACY'&&['RESONANCE','ATTACK','RELEASE'].includes(k))){const target=clamp(100*xy[j]+(s.gesture?.offsets[k]??0)),v=s.gesture?gestureValue(s,k):s.parameters[k],next=Math.abs(target-v)<.01?target:v+(target-v)*a;if(next!==v){if(s.gesture)writeGesture(s,k,next);else s.parameters[k]=next;changed=true;}}return changed;}
function softenValue(i,t,s){return t?.slots?.length===1?t.soften??40:rackSoften.get(s)??0;}
function travelBounds(e,soften){if(!soften)return {left:0,right:1,bottom:0,top:1};const r=.5*(1-clamp(soften)/100);return {left:Math.max(0,(e.anchorX??e.x)-r),right:Math.min(1,(e.anchorX??e.x)+r),bottom:Math.max(0,(e.anchorY??e.y)-r),top:Math.min(1,(e.anchorY??e.y)+r)};}
function create(ctx,getState,persist,host={}){const trackCount=getState().tracks.length,totalRacks=trackCount+2;const live=Array(totalRacks).fill(null);const tr=i=>i<trackCount?getState().tracks[i]:getState().aux[i-trackCount];const notify=()=>root.SoundFactoryInsertUI?.refresh?.();const count=i=>i<trackCount?TRACK_SLOT_COUNT:AUX_SLOT_COUNT;
const sequenceEngines=new WeakMap();
function sequenceFor(s){if(!s?.gestureSequence||!s.algorithm)return null;let engine=sequenceEngines.get(s);if(engine)return engine;const bank=s.gestureSequence;let clip=bank.clip;
 engine=createGestureEngine(bank,{now:()=>Date.now(),position:()=>({x:s.evolution.x,y:1-s.evolution.y}),move:(x,y)=>{const e=s.evolution,b=travelBounds(e,auxOwners.get(s)?.soften??rackSoften.get(s)??0);e.x=clamp(x,b.left,b.right);e.y=clamp(1-y,b.bottom,b.top);followGesture(s,auxOwners.get(s)?.soften??0,.04);bank.soften=auxOwners.get(s)?.soften??rackSoften.get(s)??0;},stopMotion:()=>Object.assign(s.evolution,{moving:false,vx:0,vy:0}),clearTrail:()=>{},rate:()=>s.evolution.speed,notify:()=>{if(clip!==bank.clip){clip=bank.clip;persist();}}});sequenceEngines.set(s,engine);return engine;}
function sequenceCommand(i,j,action,value){const s=tr(i)?.slots[j],engine=sequenceFor(s);if(!engine)return false;const b=s.gestureSequence;
 if(action==='step'&&Number.isInteger(value)&&value>=0&&value<16)b.steps[value]=!b.steps[value];else if(action==='smooth'){b.smooth=!b.smooth;if(b.smooth)b.ping=false;}else if(action==='ping'){b.ping=!b.ping;if(b.ping)b.smooth=false;}else if(['record','play','pause','clear','intervene','reset'].includes(action))engine[action](...(action==='play'?[!s.evolution.frozen&&s.evolution.speed>0]:[]));else return false;refresh(i);persist();return true;}
function updateMotion(s,dt,travelScale=1){const e=s.evolution;if(e.frozen||!e.moving||e.speed<=0)return false;const filter=s.algorithm==='FILTOSCILL',speed=e.speed/50*(filter?(.35+1.65*(s.parameters.SENSITIVITY??50)/100):1);if(!e.infinite){const damping=filter?1/Math.max(.125,root.OscillifilterDSP?.timeSeconds(s.parameters.TIME??55)||.5):2;e.vx*=Math.exp(-damping*dt);e.vy*=Math.exp(-damping*dt);if(Math.hypot(e.vx,e.vy)<.01){e.moving=false;return false;}}const limited=travelScale<.999,range=.5*Math.max(0,travelScale);for(const [pos,vel,anchor] of [['x','vx','anchorX'],['y','vy','anchorY']]){e[pos]+=e[vel]*dt*speed;if(limited){const centre=clamp(Number.isFinite(e[anchor])?e[anchor]:e[pos],0,1),lo=Math.max(0,centre-range),hi=Math.min(1,centre+range);if(e[pos]<lo){e[pos]=lo+(lo-e[pos]);e[vel]=Math.abs(e[vel]);}else if(e[pos]>hi){e[pos]=hi-(e[pos]-hi);e[vel]=-Math.abs(e[vel]);}e[pos]=clamp(e[pos],lo,hi);}else{if(e[pos]<0){e[pos]=-e[pos];e[vel]=Math.abs(e[vel]);}else if(e[pos]>1){e[pos]=2-e[pos];e[vel]=-Math.abs(e[vel]);}e[pos]=clamp(e[pos],0,1);}}return true;}
let at=Date.now();const timer=setInterval(()=>{const now=Date.now(),dt=Math.min(.1,(now-at)/1000);at=now;for(let i=0;i<totalRacks;i++){const t=tr(i);if(!t)continue;t.slots.forEach((s,j)=>{if(!s.algorithm)return;const engine=sequenceFor(s);const before=engine?Object.values(s.parameters).join('|'):null;if(engine?.tick(now,!s.evolution.frozen&&s.evolution.speed>0)){if(t.mode&&s.enabled&&before!==Object.values(s.parameters).join('|'))live[i]?.slots[j]?.processor.set(true,s.parameters);return;}const travel=1-softenValue(i,t,s)/100;const moved=i<trackCount&&travel===0?false:updateMotion(s,dt,travel);const changed=(i>=trackCount||moved)?followGesture(s,i>=trackCount?softenValue(i,t,s):0,dt):false;if(s.gestureSequence)s.gestureSequence.soften=auxOwners.get(s)?.soften??rackSoften.get(s)??0;if((moved||changed)&&t.mode&&s.enabled&&!L?.C[s.algorithm]?.missing)live[i]?.slots[j]?.processor.set(true,s.parameters);});}},40);timer.unref?.();
function build(i){if(live[i])return live[i];const input=ctx.createGain(),output=ctx.createGain();const r={input,output,slots:Array(count(i)).fill(null),order:null};if(i<trackCount){r.chainInput=ctx.createGain();r.dry=ctx.createGain();r.wet=ctx.createGain();input.connect(r.dry);r.dry.connect(output);input.connect(r.chainInput);r.wet.connect(output);const mix=tr(i)?.mode?(tr(i).rackLevel??100)/100:0;r.dry.gain.value=1-mix;r.wet.gain.value=mix;}live[i]=r;rebuild(i);return r;}
function release(f){try{f.output.disconnect();f.input.disconnect();f.processor.dispose?.();}catch{}}
function applyRackLevel(i){const r=live[i],t=tr(i);if(!r?.dry||!t)return;const m=t.mode?(t.rackLevel??100)/100:0,now=ctx.currentTime;for(const [n,v] of [[r.dry,1-m],[r.wet,m]]){n.gain.cancelScheduledValues(now);n.gain.setTargetAtTime(v,now,.012);}}
function rebuild(i){const r=live[i],t=tr(i);if(!r||!t)return;applyRackLevel(i);const prev=r.slots.filter(Boolean),remaining=new Map(prev.map(v=>[v.id,v]));const next=t.slots.map(s=>{if(!s.algorithm)return null;let f=remaining.get(s.id);if(f&&f.algorithm===s.algorithm){remaining.delete(s.id);}else{const processor=L?L.create(ctx,s.algorithm,i>=trackCount,host):FX.createInsertTremolo(ctx);f={id:s.id,algorithm:s.algorithm,processor,input:processor.input,output:processor.output};}f.processor.set(!!t.mode&&s.enabled,s.parameters);return f;});const order=next.map(f=>f?.id||'-').join('|');if(order!==r.order){const now=ctx.currentTime;r.output.gain.cancelScheduledValues(now);r.output.gain.setTargetAtTime(0,now,.003);const dest=r.wet||r.output,entry=r.chainInput||r.input;for(const n of [entry,...prev.map(f=>f.output)])try{n.disconnect()}catch{}let source=entry;for(const f of next){if(!f)continue;source.connect(f.input);source=f.output;}if(i<trackCount||next.some(Boolean))source.connect(dest);r.output.gain.setTargetAtTime(1,now+.008,.008);r.order=order;}for(const f of remaining.values())release(f);r.slots=next;}
function refresh(i){if(Number.isInteger(i)&&i>=0&&i<totalRacks)rebuild(i);}
function restore(){for(let i=0;i<totalRacks;i++)refresh(i);notify();}
function change(i,j,patch){const t=tr(i),s=t?.slots[j];if(!s)return;let redraw=false;if(Object.hasOwn(patch,'algorithm')){const k=known(patch.algorithm)?patch.algorithm:null;rackSoften.delete(s);sequenceEngines.delete(s);delete s.gestureSequence;Object.assign(s,normalSlot({algorithm:k,enabled:!!k,parameters:patch.parameters},i<trackCount));if(i>=trackCount){auxOwners.set(s,t);if(s.algorithm){s.gestureSequence=normalizeSequence();s.gestureSequence.soften=t.soften;}normalizeGesture(s,{});s.axes=gestureOptions(s).map(a=>a[0]??null);}if(k&&i<trackCount)t.mode=2;redraw=true;}
 if(Object.hasOwn(patch,'enabled')){s.enabled=!!patch.enabled&&!!s.algorithm;redraw=true;}
 if(patch.parameters){let incoming=patch.parameters;if(s.algorithm==='FILTOSCILL'&&s.parameters.LINK==='ON'&&root.OscillifilterDSP){const k=Object.hasOwn(incoming,'FILTER')?'FILTER':Object.hasOwn(incoming,'RESONANCE')?'RESONANCE':null;if(k&&!Object.hasOwn(incoming,k==='FILTER'?'RESONANCE':'FILTER')){const p=root.OscillifilterDSP.manualLinkedPair(s.parameters.FILTER,s.parameters.RESONANCE,k,incoming[k],true,s.parameters.INVERT==='ON');incoming={...incoming,FILTER:p.filter,RESONANCE:p.resonance};}}s.parameters=params(s.algorithm,{...s.parameters,...incoming});if(s.gesture){for(const k of Object.keys(incoming))rebaseGesture(s,k);}else for(const [axis,k] of s.axes.entries())if(k&&Object.hasOwn(incoming,k)){s.evolution[axis?'y':'x']=s.parameters[k]/100;s.evolution[axis?'anchorY':'anchorX']=s.parameters[k]/100;}}
 if(patch.axes){const k=keys(s.algorithm);const a=patch.axes;if(a.length===2&&a.every(v=>v===null||k.includes(v))&&(a[0]===null||a[0]!==a[1])){s.axes=[...a];s.evolution.x=(s.parameters[a[0]]??50)/100;s.evolution.y=(s.parameters[a[1]]??50)/100;s.evolution.anchorX=s.evolution.x;s.evolution.anchorY=s.evolution.y;normalizeGesture(s,{axes:a});if(i>=trackCount)s.axes=gestureOptions(s).map((pair,axis)=>pair.find((k,j)=>s.gesture.active[axis][j])??null);redraw=true;}}
 if(patch.gestureToggle){const [axis,j]=patch.gestureToggle;if(toggleGesture(s,axis,j))redraw=true;}
 if(patch.gestureReset&&s.gesture){sequenceFor(s)?.reset();const defaults=params(s.algorithm),options=gestureOptions(s);for(const [axis,pair] of options.entries()){const active=pair.filter((k,j)=>k&&s.gesture.active[axis][j]);if(active.length){const k=active[0],v=k==='SOFTEN'?0:k==='SPEED'?50:defaults[k];s.evolution[axis?'y':'x']=k==='CONDITION'?0:v/100;writeGesture(s,k,k==='CONDITION'?0:v);rebaseGesture(s,k);}}s.evolution.anchorX=s.evolution.x;s.evolution.anchorY=s.evolution.y;s.evolution.vx=s.evolution.vy=0;s.evolution.moving=false;for(const k of options.flat())rebaseGesture(s,k);}
 if(patch.evolution){if(patch.recordGesture&&patch.gestureStart)sequenceFor(s)?.intervene();if(patch.pilotGesture&&s.gestureSequence){sequenceFor(s)?.intervene();const b=travelBounds(s.evolution,softenValue(i,t,s));patch={...patch,evolution:{...patch.evolution}};if('x' in patch.evolution)patch.evolution.x=clamp(patch.evolution.x,b.left,b.right);if('y' in patch.evolution)patch.evolution.y=clamp(patch.evolution.y,b.bottom,b.top);}Object.assign(s.evolution,patch.evolution);if('speed' in patch.evolution)rebaseGesture(s,'SPEED');const e=s.evolution;if(!patch.pilotGesture&&(i>=trackCount||rackSoften.has(s))){if('x' in patch.evolution)e.anchorX=clamp(patch.evolution.x,0,1);if('y' in patch.evolution)e.anchorY=clamp(patch.evolution.y,0,1);}if(('x'in patch.evolution||'y'in patch.evolution)&&(i<trackCount||!t.soften))followGesture(s,0,0);}
 if(s.gestureSequence){s.gestureSequence.soften=auxOwners.get(s)?.soften??rackSoften.get(s)??0;if(patch.pilotGesture||patch.recordGesture)sequenceFor(s)?.capture(Date.now());}refresh(i);if(!patch.transient)persist();if(redraw&&!patch.pilotUI)notify();}
 function move(i,from,to){const slots=tr(i)?.slots;if(!slots||from===to||from<0||to<0||from>=slots.length||to>=slots.length)return;slots.splice(to,0,slots.splice(from,1)[0]);refresh(i);persist();notify();}
 function copySlot(fromTrack,fromSlot,toTrack,toSlot){if(![fromTrack,toTrack].every(i=>Number.isInteger(i)&&i>=0&&i<trackCount)||![fromSlot,toSlot].every(j=>Number.isInteger(j)&&j>=0&&j<TRACK_SLOT_COUNT)||(fromTrack===toTrack&&fromSlot===toSlot))return false;const source=tr(fromTrack)?.slots[fromSlot],target=tr(toTrack);if(!source?.algorithm||!target?.slots[toSlot])return false;const data=JSON.parse(JSON.stringify(source));delete data.id;const copy=normalSlot(data,true);if(rackSoften.has(source)){rackSoften.set(copy,rackSoften.get(source));rebaseGesture(copy,'SOFTEN');}target.slots[toSlot]=copy;refresh(toTrack);persist();notify();return true;}
 function setSoften(i,value,j=0){const t=tr(i),s=t?.slots[j];if(!s)return;const motion=s.evolution;motion.anchorX=motion.x;motion.anchorY=motion.y;if(i<trackCount){rackSoften.set(s,clamp(value));if(s.gestureSequence)s.gestureSequence.soften=clamp(value);rebaseGesture(s,'SOFTEN');}else{t.soften=clamp(value);if(s.gestureSequence)s.gestureSequence.soften=t.soften;rebaseGesture(s,'SOFTEN');persist();}const e=s.evolution,b=travelBounds(e,softenValue(i,t,s));e.x=clamp(e.x,b.left,b.right);e.y=clamp(e.y,b.bottom,b.top);if(s.gesture)for(const k of gestureOptions(s).flat())rebaseGesture(s,k);refresh(i);if(s.gestureSequence)persist();}
 function setRackLevel(i,value){if(i<0||i>=trackCount)return;const t=tr(i);if(!t)return;t.rackLevel=clamp(value);applyRackLevel(i);persist();}
 function setMode(i,mode){const t=tr(i);if(!t)return;t.mode=mode?2:0;refresh(i);persist();notify();}
 const meter=()=>({instances:live.reduce((n,r)=>n+(r?.slots.filter(f=>f&&!L?.C[f.algorithm]?.missing).length||0),0),active:live.reduce((n,r,i)=>n+(tr(i)?.mode?r?.slots.filter((f,j)=>f&&!L?.C[f.algorithm]?.missing&&tr(i).slots[j].enabled).length||0:0),0)});
 return {ensure:build,refresh,restore,change,move,copySlot,sequenceCommand,sequenceStatus:(i,j)=>sequenceFor(tr(i)?.slots[j])?.status()??null,setMode,setSoften,setRackLevel,getState,meter,readMeter:(i,j)=>tr(i)?.mode&&tr(i)?.slots[j]?.enabled?live[i]?.slots[j]?.processor.readMeter?.()??null:null,engineStatus:(i,j)=>live[i]?.slots[j]?.processor.engineStatus?.()??null,status:(i,j)=>live[i]?.slots[j]?.processor.status||"",dispose(){clearInterval(timer);for(const r of live)if(r){for(const f of r.slots)if(f)release(f);for(const n of [r.input,r.chainInput,r.dry,r.wet,r.output])try{n?.disconnect()}catch{}}}};
}
root.SFInsertStage1=Object.freeze({normalize,create,empty,defaultParameters,throwVelocity,followGesture,softenValue,travelBounds,gestureOptions});
})(window);

