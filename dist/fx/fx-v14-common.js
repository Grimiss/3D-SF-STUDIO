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
