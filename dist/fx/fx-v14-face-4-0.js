
(()=>{
const root=document.getElementById('spring1'),$=id=>root.querySelector('#'+id);
const defs={DECAY:48.052,TONE:57.143,DWELL:35,MIX:100,SOFTEN:0,SPEED:50},p={...defs},axes={x:'DECAY',y:'DWELL'},offset={x:0,y:0},r={x:.5,y:.5,vx:0,vy:0,ax:.5,ay:.5,moving:false,freeze:false,infinite:true},knobs={};
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,v));
let enabled=true,dirty=true,drag=null,phase=0;
function anchor(){offset.x=(p[axes.x]||0)-100*r.x;offset.y=(p[axes.y]||0)-100*(1-r.y)}
function set(k,v,exact=false){if(k==='NONE')return;v=clamp(v,k==='SPEED'?4:0,100);if(!exact)v=Math.round(v*10)/10;if(k==='SOFTEN'&&v!==p[k]){r.ax=r.x;r.ay=r.y}p[k]=v;dirty=true}
function sync(){for(const k in knobs){const n=knobs[k];n.style.setProperty('--angle',(-p[k]*2.7)+'deg');n.setAttribute('aria-valuenow',p[k]);n.title=k+': '+p[k].toFixed(1)+'%'}$('soften').value=p.SOFTEN;$('speed').value=p.SPEED;dirty=true}
function move(x,y){const s=1-p.SOFTEN/100;r.x=clamp(x,Math.max(0,r.ax-s),Math.min(1,r.ax+s));r.y=clamp(y,Math.max(0,r.ay-s),Math.min(1,r.ay+s));set(axes.x,100*r.x+offset.x);set(axes.y,100*(1-r.y)+offset.y);sync()}
for(const [a,opts] of [['x',['DECAY','TONE','SOFTEN','NONE']],['y',['DWELL','MIX','SPEED','NONE']]]){
const box=$('a'+a);for(const k of opts){const s=document.createElement('div');s.className='socket';const b=document.createElement('button');b.textContent=k;b.classList.toggle('lit',axes[a]===k);b.setAttribute('aria-pressed',axes[a]===k);b.onclick=()=>{axes[a]=k;anchor();for(const n of box.querySelectorAll('button')){n.classList.toggle('lit',n.textContent===k);n.setAttribute('aria-pressed',n.textContent===k)}};s.append(b);box.append(s)}}
for(const k of ['DECAY','TONE','DWELL','MIX']){
const d=document.createElement('div');d.className='dial';
const l=document.createElement('label');l.textContent=k;
const n=document.createElement('div');n.className='knob';n.tabIndex=0;n.setAttribute('role','slider');n.setAttribute('aria-label',k);n.setAttribute('aria-valuemin',0);n.setAttribute('aria-valuemax',100);
const marker=document.createElement('div');marker.className='fixedmark';n.append(marker);
const skirt=document.createElement('div');skirt.className='skirt';
let marks='';
for(let i=0;i<=10;i++){const a=i*27*Math.PI/180,x=50+39*Math.sin(a),y=50-39*Math.cos(a);marks+=`<text x="${x}" y="${y}" fill="#f3f1ea" font-family="Arial" font-weight="bold" font-size="10" text-anchor="middle" dominant-baseline="central" transform="rotate(${i*27} ${x} ${y})">${i}</text>`}
skirt.innerHTML=`<svg class="numberring" viewBox="0 0 100 100">${marks}</svg><div class="grip"></div>`;
n.append(skirt);d.append(l,n);$('knobs').append(d);knobs[k]=n;
let start=null;
function change(v,exact=false){set(k,v,exact);anchor();sync()}
n.onpointerdown=e=>{e.preventDefault();n.setPointerCapture(e.pointerId);start={y:e.clientY,v:p[k]}};
n.onpointermove=e=>{if(start)change(start.v+(start.y-e.clientY)*.65)};
n.onpointerup=n.onpointercancel=()=>start=null;
n.ondblclick=()=>change(defs[k],true);
n.onkeydown=e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();change(p[k]+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1)*.1)}};
}
for(const [id,k] of [['soften','SOFTEN'],['speed','SPEED']])$(id).oninput=()=>{set(k,+$(id).value);anchor();sync()};
$('power').onclick=()=>{enabled=!enabled;$('power').classList.toggle('lit',enabled);$('power').textContent=enabled?'ON':'OFF';root.classList.toggle('off',!enabled);dirty=true};
$('inf').setAttribute('aria-pressed','true');$('freeze').setAttribute('aria-pressed','false');
$('inf').onclick=()=>{r.infinite=!r.infinite;$('inf').classList.toggle('lit',r.infinite);$('inf').setAttribute('aria-pressed',r.infinite)};
$('freeze').onclick=()=>{r.freeze=!r.freeze;$('freeze').classList.toggle('lit',r.freeze);$('freeze').setAttribute('aria-pressed',r.freeze)};
$('reset').onclick=()=>{recorder.reset();r.moving=false;r.vx=r.vy=0;for(const k of Object.values(axes))if(k!=='NONE')set(k,defs[k],true);anchor();sync()};
const screen=$('screen'),cv=$('scope'),ctx=cv.getContext('2d');
function point(e){return window.grimissMotion.point(e,cv)}
const physics=window.grimissMotion;
const recorder=window.mountFxGesture(frameElement._sfBridge,{root:root,screen,color:()=>'#ff913a',rate:()=>p.SPEED,position:()=>({x:r.x,y:r.y}),move,stopMotion:()=>{r.moving=false;r.vx=r.vy=0},clearTrail:()=>window.clearGrimissTrail(cv)});
window.fxGestureRefresh=recorder.refresh;




function draw(){
const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
const d=Math.min(2,window.devicePixelRatio||1);
if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}
ctx.setTransform(d,0,0,d,0,0);ctx.globalAlpha=1;ctx.shadowBlur=0;
const bg=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.68);bg.addColorStop(0,'#392318');bg.addColorStop(1,'#0b0705');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
const decay=p.DECAY/100,dwell=p.DWELL/100,tone=p.TONE/100;
for(let j=0;j<3;j++){
const cy=h*(.25+j*.25),turns=18+j*3,rad=h*.052;
ctx.shadowBlur=0;ctx.fillStyle='#68605a';ctx.strokeStyle='#c7b4a0';ctx.lineWidth=.8;
for(const x of [w*.068,w*.932]){ctx.beginPath();ctx.roundRect(x-6,cy-13,12,26,2);ctx.fill();ctx.stroke()}
ctx.beginPath();
for(let i=0;i<=600;i++){
const u=i/600,a=u*Math.PI*2*turns;
const env=Math.sin(Math.PI*u);
const ripple=Math.sin(u*Math.PI*(3+j)+phase*1.3+j*1.5+(r.x-.5)*3)*env*h*(.012+.042*dwell)*(1+decay*.5);
const radius=rad*(1+Math.sin(u*Math.PI*4-phase+j)*.12*dwell);
const x=w*(.085+.83*u)+Math.cos(a)*w*.009;
const y=cy+Math.sin(a)*radius+ripple+(r.y-.5)*env*h*.08;
if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)
}
const alpha=.45+.55*p.MIX/100;
ctx.lineJoin='round';ctx.lineCap='round';ctx.shadowColor='#ff913a';ctx.strokeStyle='#ff9f4f';
ctx.globalAlpha=.16*alpha;ctx.lineWidth=9;ctx.shadowBlur=21;ctx.stroke();
ctx.globalAlpha=.43*alpha;ctx.lineWidth=3.5;ctx.shadowBlur=12;ctx.stroke();
ctx.globalAlpha=alpha;ctx.strokeStyle=`rgb(255,${Math.round(183+tone*45)},${Math.round(125+tone*65)})`;ctx.lineWidth=1.4;ctx.shadowBlur=6;ctx.stroke();
}
ctx.globalAlpha=1;ctx.shadowBlur=0;window.drawGrimissGestureReel(ctx,w,h,r.x,r.y,(r.x+r.y)*3,'#ff913a');
}
let last=performance.now(),lastDraw=0,lastW=0,lastH=0;
function loop(t){const dt=Math.min(.04,(t-last)/1000);last=t;if(!host.poll())return;
if(!r.freeze&&enabled)phase+=dt*(.7+.5*p.DWELL/100);

if(dirty||window.grimissTrailNeedsPaint(cv)||lastW!==cv.clientWidth||lastH!==cv.clientHeight||(!r.freeze&&enabled&&t-lastDraw>33)){try{draw();}catch(e){if(!window._sfDrawReported){window._sfDrawReported=true;window._sfReportError(e.message||String(e));}}dirty=false;lastW=cv.clientWidth;lastH=cv.clientHeight;lastDraw=t}requestAnimationFrame(loop)}
anchor();sync();const host=mountV14Host({root,cv,screen,recorder,update:(v,e,on)=>{Object.assign(p,v);Object.assign(r,e,{y:1-e.y,freeze:e.frozen});enabled=on;sync();},invalidate:()=>{dirty=true}});requestAnimationFrame(loop);
})();
