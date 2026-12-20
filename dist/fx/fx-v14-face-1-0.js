
(()=>{
const root=document.getElementById('del4'),$=id=>root.querySelector('#'+id);
const defs={HEAD:50,'TAPE SPEED':50,FEEDBACK:42,MODULATION:24,MIX:100,SOFTEN:0,SPEED:50},p={...defs,CONDITION:'NEW'},axes={x:'HEAD',y:'FEEDBACK'},offset={x:0,y:-8},r={x:.5,y:.65,vx:0,vy:0,ax:.5,ay:.65,moving:false,freeze:false,infinite:true},knobs={};
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,v));
let enabled=true,drag=null,dirty=true,phase=0;
function anchor(){offset.x=(p[axes.x]||0)-100*r.x;offset.y=(p[axes.y]||0)-100*(1-r.y)}
function set(k,v){if(k==='NONE')return;v=Math.round(clamp(v,k==='SPEED'?4:0,100)*10)/10;if(k==='SOFTEN'&&v!==p[k]){r.ax=r.x;r.ay=r.y}p[k]=v;dirty=true}
function sync(){for(const k in knobs){const n=knobs[k];n.style.setProperty('--angle',(-135+p[k]*2.7)+'deg');n.setAttribute('aria-valuenow',p[k]);n.title=k+': '+p[k]+'%'}$('soften').value=p.SOFTEN;$('speed').value=p.SPEED;dirty=true}
function move(x,y){const s=1-p.SOFTEN/100;r.x=clamp(x,Math.max(0,r.ax-s),Math.min(1,r.ax+s));r.y=clamp(y,Math.max(0,r.ay-s),Math.min(1,r.ay+s));set(axes.x,100*r.x+offset.x);set(axes.y,100*(1-r.y)+offset.y);sync()}
for(const [a,opts] of [['x',['HEAD','TAPE SPEED','SOFTEN','NONE']],['y',['FEEDBACK','MODULATION','MIX','SPEED','NONE']]]){
const box=$('a'+a);for(const k of opts){const s=document.createElement('div');s.className='socket';const b=document.createElement('button');b.textContent=k==='MODULATION'?'MOD':k;b.dataset.param=k;b.title=k;b.classList.toggle('lit',axes[a]===k);b.setAttribute('aria-pressed',axes[a]===k);b.onclick=()=>{axes[a]=k;anchor();for(const n of box.querySelectorAll('button')){n.classList.toggle('lit',n.dataset.param===k);n.setAttribute('aria-pressed',n.dataset.param===k)}};s.append(b);box.append(s)}}
for(const [idx,k] of ['HEAD','TAPE SPEED','FEEDBACK','MODULATION','MIX'].entries()){
const d=document.createElement('div');d.className='dial';
const l=document.createElement('label');l.textContent=k;
const n=document.createElement('div');n.className='knob';n.tabIndex=0;n.setAttribute('role','slider');n.setAttribute('aria-label',k);n.setAttribute('aria-valuemin',0);n.setAttribute('aria-valuemax',100);
for(let i=0;i<11;i++){const t=document.createElement('div');t.className='tick';t.style.transform=`rotate(${-135+i*27}deg)`;n.append(t)}
const cap=document.createElement('div');cap.className='chicken';
cap.innerHTML=`<svg viewBox="0 0 100 100"><defs><radialGradient id="base${idx}" cx=".35" cy=".2" r=".8"><stop stop-color="#484744"/><stop offset=".7" stop-color="#171716"/><stop offset="1" stop-color="#090909"/></radialGradient><linearGradient id="head${idx}" x1="0" y1="0" x2="1" y2=".35"><stop stop-color="#111"/><stop offset=".2" stop-color="#4b4a47"/><stop offset=".45" stop-color="#30302e"/><stop offset=".82" stop-color="#171716"/><stop offset="1" stop-color="#080808"/></linearGradient></defs><circle cx="50" cy="50" r="36" fill="url(#base${idx})" stroke="#080808" stroke-width="2"/><circle cx="50" cy="50" r="26" fill="#222220" stroke="#111"/><path d="M47 3 Q50 0 53 3 L65 30 Q70 45 76 80 Q77 88 71 91 L29 91 Q23 88 24 80 Q30 45 35 30Z" fill="url(#head${idx})" stroke="#080808" stroke-width="2"/><path d="M32 84 L68 84" stroke="#080808" stroke-width="3"/><path d="M50 8 L50 28" stroke="#e5e2d9" stroke-width="4" stroke-linecap="round"/><path d="M35 32 Q29 55 27 79" fill="none" stroke="#777570" stroke-opacity=".35" stroke-width="2"/></svg>`;
n.append(cap);d.append(l,n);$('knobs').append(d);knobs[k]=n;
let start=null;
function change(v){set(k,v);anchor();sync()}
n.onpointerdown=e=>{e.preventDefault();n.setPointerCapture(e.pointerId);start={y:e.clientY,v:p[k]}};
n.onpointermove=e=>{if(start)change(start.v+(start.y-e.clientY)*.65)};
n.onpointerup=n.onpointercancel=()=>start=null;
n.ondblclick=()=>change(defs[k]);
n.onkeydown=e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();change(p[k]+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1)*.1)}};
}
for(const [id,k] of [['soften','SOFTEN'],['speed','SPEED']])$(id).oninput=()=>{set(k,+$(id).value);anchor();sync()};
$('power').onclick=()=>{enabled=!enabled;$('power').classList.toggle('up',enabled);$('power').setAttribute('aria-pressed',enabled);$('power').textContent=enabled?'ON':'OFF';root.classList.toggle('off',!enabled);dirty=true};
$('inf').setAttribute('aria-pressed','true');$('freeze').setAttribute('aria-pressed','false');
$('inf').onclick=()=>{r.infinite=!r.infinite;$('inf').classList.toggle('lit',r.infinite);$('inf').setAttribute('aria-pressed',r.infinite)};
$('freeze').onclick=()=>{r.freeze=!r.freeze;$('freeze').classList.toggle('lit',r.freeze);$('freeze').setAttribute('aria-pressed',r.freeze)};
$('reset').onclick=()=>{recorder.reset();r.moving=false;r.vx=r.vy=0;for(const k of Object.values(axes))if(k!=='NONE')set(k,defs[k]);anchor();sync()};
const screen=$('screen'),cv=$('scope'),ctx=cv.getContext('2d');
function point(e){return window.grimissMotion.point(e,cv)}
const physics=window.grimissMotion;
const recorder=window.mountFxGesture(frameElement._sfBridge,{root:root,screen,color:()=>'#ffbf5b',rate:()=>p.SPEED,position:()=>({x:r.x,y:r.y}),move,stopMotion:()=>{r.moving=false;r.vx=r.vy=0},clearTrail:()=>window.clearGrimissTrail(cv)});
window.fxGestureRefresh=recorder.refresh;




function draw(){
const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
const d=Math.min(2,window.devicePixelRatio||1);
if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}
ctx.setTransform(d,0,0,d,0,0);ctx.globalAlpha=1;ctx.shadowBlur=0;
const bg=ctx.createRadialGradient(w/2,h*.45,0,w/2,h*.45,w*.65);bg.addColorStop(0,'#302719');bg.addColorStop(1,'#080705');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
const fb=p.FEEDBACK/100,mod=p.MODULATION/100,head=p.HEAD/100;
function ring(a,z){
const perspective=1/(1+z*2.7);
const cx=w*(.5+(r.x-.5)*.11*z);
const cy=h*(.26+.35*perspective+(r.y-.5)*.10*z);
const rx=w*.43*perspective,ry=h*.29*perspective;
const wave=1+Math.sin(a*3+phase+z*5)*mod*.05;
return[cx+Math.cos(a)*rx*wave,cy+Math.sin(a)*ry*wave]
}
for(let j=11;j>=0;j--){
const z=j/11;
const pulse=.85+.15*Math.sin(phase*1.1-z*7);
const alpha=(.30+.68*Math.pow(1-z,.8))*(.65+.35*fb)*pulse*(.35+.65*p.MIX/100);
ctx.beginPath();
for(let i=0;i<=180;i++){const a=i/180*Math.PI*2,[x,y]=ring(a,z);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)}
ctx.closePath();ctx.shadowColor='#ffbf5b';ctx.strokeStyle='#eab661';
ctx.globalAlpha=alpha*.14;ctx.lineWidth=12;ctx.shadowBlur=24;ctx.stroke();
ctx.globalAlpha=alpha*.35;ctx.lineWidth=5;ctx.shadowBlur=16;ctx.stroke();
ctx.globalAlpha=alpha;ctx.strokeStyle='#fff0ce';ctx.lineWidth=1.5;ctx.shadowBlur=10;ctx.stroke();
}
for(let j=0;j<3;j++){const [x,y]=ring(phase-j*.45+head*Math.PI,j*.18);ctx.globalAlpha=.95-j*.15;ctx.fillStyle='#fff3d4';ctx.shadowColor='#ffb34e';ctx.shadowBlur=18;ctx.beginPath();ctx.arc(x,y,3.8-j*.7,0,Math.PI*2);ctx.fill()}
ctx.globalAlpha=1;ctx.shadowBlur=0;
ctx.font=`900 ${Math.min(24,w*.061)}px Arial, sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';


ctx.globalAlpha=1;ctx.shadowBlur=0;window.drawGrimissGestureReel(ctx,w,h,r.x,r.y,phase*.15+(r.x+r.y)*3,'#ffbf5b');
}
let last=performance.now(),lastDraw=0,lastW=0,lastH=0;
function loop(t){const dt=Math.min(.04,(t-last)/1000);last=t;if(!host.poll())return;
if(!r.freeze&&enabled)phase+=dt*(.25+1.6*p['TAPE SPEED']/100);

if(dirty||window.grimissTrailNeedsPaint(cv)||lastW!==cv.clientWidth||lastH!==cv.clientHeight||(!r.freeze&&enabled&&t-lastDraw>33)){try{draw();}catch(e){if(!window._sfDrawReported){window._sfDrawReported=true;window._sfReportError(e.message||String(e));}}dirty=false;lastDraw=t;lastW=cv.clientWidth;lastH=cv.clientHeight}requestAnimationFrame(loop)}
anchor();sync();const host=mountV14Host({root,cv,screen,recorder,update:(v,e,on)=>{Object.assign(p,v);Object.assign(r,e,{y:1-e.y,freeze:e.frozen});enabled=on;sync();},invalidate:()=>{dirty=true}});requestAnimationFrame(loop);
})();
