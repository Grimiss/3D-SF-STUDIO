const logo = new Image();
logo.src = 'Assets/scope-icons/ga-reel.webp';

const clampMotion=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
function reelPad(w,h){
 return Math.min(Math.max(38,Math.min(w,h)*.19),52,w,h)/2+2;
}
function reelPoint(w,h,x,y){
 const p=reelPad(w,h);
 return [w<=2*p?w/2:p+x*(w-2*p),h<=2*p?h/2:p+y*(h-2*p)];
}
const gestureMotion={
 point(e,cv){
   const b=cv.getBoundingClientRect(),w=cv.clientWidth,h=cv.clientHeight,p=reelPad(w,h);
   const norm=(a,l)=>l<=2*p?.5:clampMotion((a-p)/(l-2*p),0,1);
   return [norm((e.clientX-b.left)*w/Math.max(1,b.width),w),norm((e.clientY-b.top)*h/Math.max(1,b.height),h)];
 },
 begin(e,cv,r){r.moving=false;r.vx=r.vy=0;
   return {id:e.pointerId, samples:[[r.x,r.y,e.timeStamp]]};
 },
 sample(d,r,t){
   let a=d.samples;
   if(t<a.at(-1)[2])return;
   if(t===a.at(-1)[2])a.pop();
   a.push([r.x,r.y,t]);while(a.length>1&&(a.length>18||a[0][2]<t-95))a.shift();
 },
 release(d,r,cv,t){
   const a=d.samples,last=a.at(-1), age=Math.max(0,t-last[2]);
   const start=a.findLast(p=>last[2]-p[2]>=55)??a[0];
   const elapsed=(last[2]-start[2])*0.001;
   if(elapsed<.012||age>95){r.vx=r.vy=0;r.moving=false;return;}
   const width=cv.clientWidth,height=cv.clientHeight,pad=reelPad(width,height);
   const w=Math.max(1,width-2*pad),h=Math.max(1,height-2*pad);
   let vx=(last[0]-start[0])*w/elapsed,vy=(last[1]-start[1])*h/elapsed;
   const speed=Math.hypot(vx,vy), ceiling=Math.min(w,h)*2.8;
   const gain=(speed?Math.min(1,ceiling/speed):0)*Math.exp(-age/75)*.83;
   r.vx=vx*gain/w;r.vy=vy*gain/h;r.moving=speed*gain>7;
 },
 step(r, p, infinite, dt, cv, move){
   const span=1-p.SOFTEN/100;
   if(span<=0){r.moving=false;r.vx=r.vy=0;return;}
   const speed=clampMotion(p.SPEED,4,100)/50;
   const drag=infinite?0:1.55, keep=Math.exp(-drag*dt);
   const travel=speed*(drag?(1-keep)/drag:dt);
   const restitution=infinite?1:.76;
   function axis(x,v,lo,hi){
     x=clampMotion(x,lo,hi);
     if(hi-lo<.00001)return [lo,0];
     let delta=v*travel;
     for(let i=0;i<24;i++){
       const next=x+delta;
       if(next>=lo&&next<=hi)return [next,v*keep];
       const wall=next>hi?hi:lo;
       delta=(wall-next)*restitution;
       x=wall;v=-v*restitution;
     }
     return [x,0];
   }
   const [x,vx]=axis(r.x,r.vx,Math.max(0,r.ax-span),Math.min(1,r.ax+span));
   const [y,vy]=axis(r.y,r.vy,Math.max(0,r.ay-span),Math.min(1,r.ay+span));
   r.vx=vx;r.vy=vy;move(x,y);
   const w=cv.clientWidth,h=cv.clientHeight,pad=reelPad(w,h);
   if(!infinite&&Math.hypot(vx*Math.max(1,w-2*pad),vy*Math.max(1,h-2*pad))<6){r.moving=false;r.vx=r.vy=0;}
 }
};
window.grimissMotion=gestureMotion;

window.grimissReelPoint=reelPoint;
const phosphorHistory=new WeakMap();
const persistence=780;
window.grimissTrailNeedsPaint=canvas=>(phosphorHistory.get(canvas)?.points.length??0)>1;
window.drawGrimissGestureReel = function(g,w,h,x,y,angle,color){
 if(!logo.complete||!logo.naturalWidth)return;
 const diameter=Math.min(Math.max(38,Math.min(w,h)*.19),52,w,h);
 const half=diameter/2;
 const now=performance.now(),[px,py]=reelPoint(w,h,x,y);
 let state=phosphorHistory.get(g.canvas);
 if(!state||state.w!==w||state.h!==h||state.color!==color){
   state={w,h,color,angle:0,px,py,points:[]};phosphorHistory.set(g.canvas,state);
 }
 const deltaX=px-state.px,deltaY=py-state.py;
 if(Math.hypot(deltaX,deltaY)<Math.min(w,h)*.7){
   state.angle=(state.angle+(deltaX+deltaY*.32)/(half*1.6))%(Math.PI*2);
 }
 state.px=px;state.py=py;
 const points=state.points;
 const last=points.at(-1),travel=last?Math.hypot(last.x-px,last.y-py):0;
 if(last&&travel>Math.min(w,h)*.7)points.length=0;
 const tail=points.at(-1);
 if(!tail||travel>=.7)points.push({x:px,y:py,t:now});
 // Keep one sample just past the fade boundary for smooth interpolation.
 while(points.length>2&&(points.length>360||now-points[1].t>=persistence))points.shift();
 if(points.length>1&&now-points.at(-1).t>=persistence)points.splice(0,points.length-1);
 g.save();
 const scale=Math.abs(g.getTransform().a)||1;
 if(points.length>1){
   const spacing=Math.max(2.5,diameter*.085),reach=diameter*8;
   const stamps=[];
   let path=0,next=spacing*.5;
   for(let i=points.length-1;i>0&&next<=reach;i--){
     const b=points[i],a=points[i-1],len=Math.hypot(b.x-a.x,b.y-a.y);
     if(len<.01)continue;
     while(next<=path+len&&next<=reach){
       const f=(next-path)/len,d=next/reach;
       const t=b.t+(a.t-b.t)*f,age=Math.max(0,now-t);
       const u=clampMotion(age/persistence,0,1);
       const radius=half*(1+.45*u+.16*d);
       const ageFade=Math.exp(-age/235)*(1-u*u)**2;
       const distFade=(1-d**4)**2/(1+2*d*d);
       // Normalize for overlap to avoid painting an opaque line at the centre.
       const alpha=.49*(spacing/radius)*ageFade*distFade;
       if(alpha>.0004)stamps.push([
         b.x+(a.x-b.x)*f,b.y+(a.y-b.y)*f,radius,alpha
       ]);
       next+=spacing;
     }
     path+=len;
   }
   for(let i=stamps.length-1;i>=0;i--){
     const [sx,sy,r,alpha]=stamps[i];
     const glow=g.createRadialGradient(sx,sy,0,sx,sy,r);
     glow.addColorStop(0,color);
     glow.addColorStop(1,'transparent');
     g.globalAlpha=alpha;
     g.fillStyle=glow;
     g.fillRect(sx-r,sy-r,r*2,r*2);
   }
 }
 g.globalAlpha=1;
 g.translate(px,py);
 g.rotate(state.angle);
 g.shadowColor=color;
 g.shadowBlur=6*scale;
 g.drawImage(logo,-half,-half,diameter,diameter);
 g.restore();
};
window.mountFxGesture=function(key,{root,screen,color,position,move,stopMotion,clearTrail,rate}){
 const bank=key.bank;
 const doc=root.ownerDocument, panel=doc.createElement('section');
 panel.className='ga-gesture-panel';panel.setAttribute('aria-label','Gesture recorder');
 panel.innerHTML='<header><b>GESTURE RECORDER</b></header><div class="ga-transport"><button type="button" data-transport="record">RECORD</button><button type="button" data-transport="play">PLAY</button><button type="button" data-transport="pause">PAUSE</button><button type="button" data-transport="smooth" title="Glide back to the start after a forward gesture">SMOOTH RETURN</button><button type="button" data-transport="ping">PING PONG</button><button type="button" data-transport="clear" title="Remove just the recorded gesture">CLEAR</button></div><div class="ga-step-grid" role="group" aria-label="16 gesture Play and Rest steps"></div>';
 const transport=panel.querySelector('.ga-transport'), grid=panel.querySelector('.ga-step-grid');
 const btn=(name)=>transport.querySelector('[data-transport='+name+']');
 for(const b of transport.querySelectorAll('button')){
   const label=doc.createElement('span');label.className='ga-key-label';label.textContent=b.textContent;
   b.replaceChildren(label);
 }
 const reference=root.querySelector('#inf,#infinite');
 const latchClass=(root.id==='md6'||root.id==='sf5')?'active':root.id==='mk4'?'on':'lit';
 const faceProps=['background-color','background-image','color','border-top-color','border-right-color','border-bottom-color','border-left-color','box-shadow','text-shadow'];
 let faceCache=null,faceAccent;
 function nativeFaces(accent){
   if(accent===faceAccent)return faceCache;
   faceAccent=accent;
   if(!reference?.cloneNode||!reference.parentElement||!doc.defaultView.getComputedStyle)return null;
   const probe=reference.cloneNode(false);probe.removeAttribute('id');probe.setAttribute('aria-hidden','true');probe.tabIndex=-1;
   probe.style.setProperty('position','absolute','important');probe.style.setProperty('visibility','hidden','important');probe.style.setProperty('pointer-events','none','important');
   reference.parentElement.append(probe);
   try{
     faceCache=[false,true].map(on=>{
       probe.classList.toggle(latchClass,on);
       probe.setAttribute('aria-pressed',String(on));
       const css=doc.defaultView.getComputedStyle(probe);
       return faceProps.map(prop=>[prop,css.getPropertyValue(prop)]);
     });
   }finally{probe.remove();}
   return faceCache;
 }
 function showKey(name,active,activeColor,faces){
   const b=btn(name);
   b.setAttribute('aria-pressed',String(active));b.classList.toggle('ga-latched',active);
   if(faces)for(const [prop,value] of faces[active?1:0])if(value)b.style.setProperty(prop,value,'important');
   if(active)b.style.setProperty('--ga-active-accent',activeColor);
   else b.style.removeProperty('--ga-active-accent');
 }
 const steps=bank.steps.map((_,i)=>{
   const b=doc.createElement('button');b.type='button';b.innerHTML='<i aria-hidden="true"></i><span>'+String(i+1).padStart(2,'0')+'</span>';
   b.onclick=()=>{key.command("step",i);refresh();};grid.append(b);return b;
 });
 const actions=root.querySelector('#inf,#infinite')?.parentElement;
 (actions&&actions.classList.contains('socket')?actions.parentElement:actions)?.after(panel);
 if(!panel.isConnected)screen.after(panel);
 const engine={status:()=>key.status(),record:()=>key.command("record"),play:()=>key.command("play"),pause:()=>key.command("pause"),clear:()=>{key.command("clear");clearTrail();}};
 function refresh(){
   const {mode,slot}=engine.status(), rec=mode==='armed'||mode==='recording';
   const accent=color();panel.style.setProperty('--ga-phosphor',accent);
   const faces=nativeFaces(accent);
   showKey('record',rec,'#ff6e58',faces);
   btn('record').title=rec?'Finish recording':'Record a gesture';
   const playing=mode==='playing',paused=mode==='paused';
   showKey('play',playing,accent,faces);
   showKey('pause',paused,accent,faces);
   btn('play').title=paused?'Resume playback':playing?'Pause playback':'Play recorded gesture';
   showKey('smooth',bank.smooth&&!bank.ping,accent,faces);
   btn('smooth').title='Glide back to the start after a forward gesture';
   showKey('ping',bank.ping,accent,faces);
   const running=mode==='playing'||mode==='paused';
   steps.forEach((b,i)=>{
     const on=bank.steps[i],current=running&&slot===i,lamp=b.querySelector('i');
     b.setAttribute('aria-pressed',String(on));
     b.setAttribute('aria-label','Step '+(i+1)+': '+(on?'Play':'Rest'));
     if(current)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
     const glow=on?accent:'#ffffff';
     lamp.style.background=current?(on?'radial-gradient(circle at 37% 33%,#fff 4%,#fff7dd 34%,'+accent+' 57%,#222d28 100%)':
       'radial-gradient(circle at 37% 33%,#fff 0%,#fff 54%,#bdbdbd 76%,#353535 100%)'):
       on?'radial-gradient(circle at 34% 27%,'+accent+' 0%,#373c37 66%,#151815 100%)':
       'radial-gradient(circle at 34% 26%,#454b45,#1a1e1b 65%,#0d0e0e)';
     lamp.style.boxShadow=current?'0 0 7px '+glow+',0 0 12px '+glow+',inset 0 0 2px '+(on?'#ffffbc':'#ffffff'):
       'inset 0 1px 3px #000b,0 1px 0 #a6aba681';
   });
 }
 btn('record').onclick=engine.record;btn('play').onclick=engine.play;btn('pause').onclick=engine.pause;btn('clear').onclick=()=>{
   const key=btn('clear');key.classList.add('ga-clear-flash');
   doc.defaultView.setTimeout(()=>key.classList.remove('ga-clear-flash'),160);
   engine.clear();
 };
 btn('smooth').onclick=()=>{key.command("smooth");refresh();};
 btn('ping').onclick=()=>{key.command("ping");refresh();};

 refresh();
 return Object.assign(engine,{refresh});
};

window.clearGrimissTrail=canvas=>{const state=phosphorHistory.get(canvas);if(state)state.points.length=0;};
(()=>{
const bridge=frameElement._sfBridge,root=document.getElementById('md6'),$=id=>root.querySelector('#'+id);if(!bridge)return;
const defaults={TIME:50,FEEDBACK:25,SPREAD:100,MIX:100};let p={},r={},axes={},dirty=true,drag=null,knobs={},signature='',recSig='';
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,v));
function send(patch){bridge.change({...patch,pilotUI:true});sync();}
function sync(){const s=bridge.read();if(!s)return;const e=s.evolution;p={...s.parameters,SOFTEN:bridge.soften(),SPEED:e.speed};r={...e,y:1-e.y,freeze:e.frozen};axes={x:s.gesture.options[0].find((_,j)=>s.gesture.active[0][j])||'NONE',y:s.gesture.options[1].find((_,j)=>s.gesture.active[1][j])||'NONE'};const next=JSON.stringify([p,r.x,r.y,r.freeze,r.infinite,s.enabled,axes]);if(next===signature)return;signature=next;dirty=true;
 for(const k in knobs){const v=knobs[k];v.cap.style.setProperty('--angle',(-135+p[k]*2.7)+'deg');v.n.setAttribute('aria-valuenow',p[k]);v.n.title=k+': '+p[k].toFixed(1)+'%';v.out.textContent=p[k].toFixed(1)+'%';}
 $('soften').value=p.SOFTEN;$('speed').value=p.SPEED;$('xy').textContent='X '+Math.round(r.x*100)+' · Y '+Math.round((1-r.y)*100);
 for(const a of ['x','y'])for(const b of $('a'+a).querySelectorAll('button')){const on=axes[a]===b.textContent;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));}
 for(const [id,on] of [['power',s.enabled],['inf',r.infinite],['freeze',r.freeze]]){$(id).classList.toggle('active',on);$(id).setAttribute('aria-pressed',String(on));} $('power').textContent=s.enabled?'ON':'OFF';$('freeze').textContent=r.freeze?'RESUME':'FREEZE';root.classList.toggle('off',!s.enabled);
}
for(const [a,opts] of [['x',['SPREAD','TIME','SOFTEN','NONE']],['y',['FEEDBACK','MIX','SPEED','NONE']]]){const box=$('a'+a);for(const [j,k] of opts.entries()){const socket=document.createElement('div');socket.className='socket';const b=document.createElement('button');b.textContent=k;b.onclick=()=>send({gestureToggle:[a==='x'?0:1,k==='NONE'?-1:j]});socket.append(b);box.append(socket);}}
for(const k of Object.keys(defaults)){const d=document.createElement('div');d.className='dial';const l=document.createElement('label');l.textContent=k;const n=document.createElement('div');n.className='knob';n.tabIndex=0;n.setAttribute('role','slider');n.setAttribute('aria-label',k);n.setAttribute('aria-valuemin',0);n.setAttribute('aria-valuemax',100);for(let i=0;i<13;i++){const t=document.createElement('div');t.className='tick';t.style.transform=`rotate(${-135+i*22.5}deg)`;n.append(t)}const cap=document.createElement('div');cap.className='cap';n.append(cap);const out=document.createElement('output');d.append(l,n,out);$('knobs').append(d);knobs[k]={n,cap,out};let start=null;const change=v=>send({parameters:{[k]:Math.round(clamp(v)*10)/10}});n.onpointerdown=e=>{e.preventDefault();n.focus();n.setPointerCapture(e.pointerId);start={y:e.clientY,v:p[k]}};n.onpointermove=e=>{if(start)change(start.v+(start.y-e.clientY)*.65)};n.onpointerup=n.onpointercancel=n.onlostpointercapture=()=>start=null;n.ondblclick=()=>change(defaults[k]);n.onkeydown=e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();change(p[k]+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1));}};n.onwheel=e=>{e.preventDefault();change(p[k]-Math.sign(e.deltaY));};}
$('soften').oninput=()=>{bridge.setSoften(+$('soften').value);sync()};$('speed').oninput=()=>send({evolution:{speed:+$('speed').value}});
$('power').onclick=()=>send({enabled:!bridge.read().enabled});$('inf').onclick=()=>send({evolution:{infinite:!r.infinite}});$('freeze').onclick=()=>send({evolution:{frozen:!r.freeze}});$('reset').onclick=()=>{send({gestureReset:true});clearGrimissTrail(cv)};
const screen=$('screen'),cv=$('scope'),ctx=cv.getContext('2d');const recorder=mountFxGesture(bridge,{root,screen,color:()=>'#ff5555',clearTrail:()=>clearGrimissTrail(cv)});
function point(e){const [x,y]=grimissMotion.point(e,cv);return {x,y:1-y,t:performance.now()};}let samples=[];
function move(q,transient=true,velocity={moving:false,vx:0,vy:0}){send({pilotGesture:true,evolution:{x:q.x,y:q.y,...velocity},transient});}
screen.onpointerdown=e=>{if(drag!==null||e.button!==0)return;e.preventDefault();screen.setPointerCapture(e.pointerId);drag=e.pointerId;const q=point(e);samples=[q];move(q);};screen.onpointermove=e=>{if(drag!==e.pointerId)return;const q=point(e);samples.push(q);samples=samples.slice(-32);move(q);};screen.onpointerup=e=>{if(drag!==e.pointerId)return;drag=null;const q=point(e);move(q,false,bridge.velocity([...samples,q],r.infinite));};screen.onpointercancel=screen.onlostpointercapture=e=>{if(drag!==e.pointerId)return;drag=null;send({evolution:{moving:false,vx:0,vy:0}});};
function draw(){
const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
const d=Math.min(2,window.devicePixelRatio||1);
if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}
ctx.setTransform(d,0,0,d,0,0);ctx.globalAlpha=1;ctx.shadowBlur=0;
const bg=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.7);bg.addColorStop(0,'#2c1013');bg.addColorStop(1,'#0a0608');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
ctx.strokeStyle='#8c343b44';ctx.lineWidth=.6;ctx.beginPath();for(let x=0;x<w;x+=w/16){ctx.moveTo(x,0);ctx.lineTo(x,h)}for(let y=0;y<h;y+=h/10){ctx.moveTo(0,y);ctx.lineTo(w,y)}ctx.stroke();
const phase=r.x*6.28+r.y*2;ctx.strokeStyle='#d1585966';ctx.beginPath();ctx.moveTo(w*.055,h*.57);ctx.lineTo(w*.945,h*.57);ctx.stroke();
for(let j=0;j<6;j++){
const x=w*(.1+j*(.09+.066*p.TIME/100)),y=h*(.57+Math.sin(j*1.7+phase)*.24*p.SPREAD/100),decay=Math.pow(.48+.48*p.FEEDBACK/100,j),rad=3+8*decay,alpha=Math.min(1,(.38+decay*.68)*(.3+.7*p.MIX/100));
ctx.globalAlpha=alpha;ctx.strokeStyle='#ef6865';ctx.shadowColor='#ff3e42';ctx.shadowBlur=10;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,h*.57);ctx.lineTo(x,y);ctx.stroke();
const glow=ctx.createRadialGradient(x,y,0,x,y,rad+23);glow.addColorStop(0,'#ffb0a3');glow.addColorStop(.3,'#ff474d99');glow.addColorStop(1,'#ff303000');ctx.shadowBlur=0;ctx.fillStyle=glow;ctx.beginPath();ctx.arc(x,y,rad+23,0,Math.PI*2);ctx.fill();
ctx.shadowColor='#ff5555';ctx.shadowBlur=19;ctx.fillStyle='#ff9e95';ctx.beginPath();ctx.arc(x,y,rad,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#ffd2c7';ctx.stroke();
ctx.shadowBlur=11;ctx.shadowColor='#ff403b';ctx.fillStyle='#ffa89a';ctx.font='10px monospace';ctx.textAlign='center';ctx.globalAlpha=.95;ctx.fillText('0'+(j+1),x,h*.81);
ctx.shadowBlur=0;for(let n=0;n<2;n++){ctx.globalAlpha=.18*decay;ctx.strokeStyle='#ff706b';ctx.beginPath();ctx.arc(x,y,rad+6+n*6,0,Math.PI*2);ctx.stroke()}
}
ctx.globalAlpha=1;ctx.shadowBlur=0;drawGrimissGestureReel(ctx,w,h,r.x,r.y,phase,'#ff5555');
}

function loop(){if(!bridge.read())return;sync();const status=bridge.status(),bank=bridge.bank,next=JSON.stringify([status.mode,status.slot,status.returning,bank.steps,bank.smooth,bank.ping,!!bank.clip]);if(next!==recSig){recSig=next;recorder.refresh();}if(dirty||grimissTrailNeedsPaint(cv)||cv.width!==Math.round(cv.clientWidth*Math.min(2,devicePixelRatio||1))){draw();dirty=false;}requestAnimationFrame(loop);}
logo.addEventListener('load',()=>dirty=true);sync();requestAnimationFrame(loop);
})();