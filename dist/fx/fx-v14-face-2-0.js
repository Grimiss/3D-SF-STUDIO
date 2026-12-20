
(()=>{
const root=document.getElementById('mk4'),$=id=>root.querySelector('#'+id);
const defs={TIME:10.692,FEEDBACK:38.043,WIDTH:100,MIX:100,SOFTEN:0,SPEED:50},p={...defs},axes={x:'WIDTH',y:'FEEDBACK'},off={x:50,y:-11.957},r={x:.5,y:.5,vx:0,vy:0,ax:.5,ay:.5,moving:false,freeze:false,infinite:true},knobs={};
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,v));
let enabled=true,dirty=true,drag=null,phaseTime=0;
function anchor(){off.x=(p[axes.x]||0)-100*r.x;off.y=(p[axes.y]||0)-100*(1-r.y)}
function set(k,v,exact=false){if(k==='NONE')return;v=clamp(v,k==='SPEED'?4:0,100);if(!exact)v=Math.round(v*10)/10;if(k==='SOFTEN'&&v!==p[k]){r.ax=r.x;r.ay=r.y}p[k]=v;dirty=true}
function sync(){for(const k in knobs){const n=knobs[k];n.style.setProperty('--angle',(-135+p[k]*2.7)+'deg');n.style.setProperty('--fill',p[k]*2.7+'deg');n.setAttribute('aria-valuenow',p[k]);n.title=k+': '+p[k].toFixed(1)+'%'}$('soften').value=p.SOFTEN;$('speed').value=p.SPEED;dirty=true}
function move(x,y){const s=1-p.SOFTEN/100;r.x=clamp(x,Math.max(0,r.ax-s),Math.min(1,r.ax+s));r.y=clamp(y,Math.max(0,r.ay-s),Math.min(1,r.ay+s));set(axes.x,100*r.x+off.x);set(axes.y,100*(1-r.y)+off.y);sync()}
for(const [a,opts] of [['x',['WIDTH','TIME','SOFTEN','NONE']],['y',['FEEDBACK','MIX','SPEED','NONE']]]){
const box=$('a'+a);for(const k of opts){const s=document.createElement('div');s.className='socket';const b=document.createElement('button');b.textContent=k;b.classList.toggle('on',axes[a]===k);b.setAttribute('aria-pressed',axes[a]===k);b.onclick=()=>{axes[a]=k;anchor();for(const n of box.querySelectorAll('button')){n.classList.toggle('on',n.textContent===k);n.setAttribute('aria-pressed',n.textContent===k)}};s.append(b);box.append(s)}}
for(const k of ['TIME','FEEDBACK','WIDTH','MIX']){
const d=document.createElement('div');d.className='dial';
const l=document.createElement('label');l.textContent=k;
const n=document.createElement('div');n.className='knob';n.tabIndex=0;n.setAttribute('role','slider');n.setAttribute('aria-label',k);n.setAttribute('aria-valuemin',0);n.setAttribute('aria-valuemax',100);
const cap=document.createElement('div');cap.className='cap';n.append(cap);d.append(l,n);$('knobs').append(d);knobs[k]=n;
let start=null;
function change(v,exact=false){set(k,v,exact);anchor();sync()}
n.onpointerdown=e=>{e.preventDefault();n.setPointerCapture(e.pointerId);start={y:e.clientY,v:p[k]}};
n.onpointermove=e=>{if(start)change(start.v+(start.y-e.clientY)*.65)};
n.onpointerup=n.onpointercancel=()=>start=null;
n.ondblclick=()=>change(defs[k],true);
n.onkeydown=e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();change(p[k]+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1)*.1)}};
}
for(const [id,k] of [['soften','SOFTEN'],['speed','SPEED']])$(id).oninput=()=>{set(k,+$(id).value);anchor();sync()};
$('power').onclick=()=>{enabled=!enabled;$('power').classList.toggle('on',enabled);$('power').textContent=enabled?'ON':'OFF';root.classList.toggle('off',!enabled);dirty=true};
$('inf').setAttribute('aria-pressed','true');$('freeze').setAttribute('aria-pressed','false');
$('inf').onclick=()=>{r.infinite=!r.infinite;$('inf').classList.toggle('on',r.infinite);$('inf').setAttribute('aria-pressed',r.infinite)};
$('freeze').onclick=()=>{r.freeze=!r.freeze;$('freeze').classList.toggle('on',r.freeze);$('freeze').setAttribute('aria-pressed',r.freeze)};
$('reset').onclick=()=>{recorder.reset();r.moving=false;r.vx=r.vy=0;for(const k of Object.values(axes))if(k!=='NONE')set(k,defs[k],true);anchor();sync()};
const screen=$('screen'),cv=$('scope'),ctx=cv.getContext('2d');
function point(e){return window.grimissMotion.point(e,cv)}
const physics=window.grimissMotion;
const recorder=window.mountFxGesture(frameElement._sfBridge,{root:root,screen,color:()=>'#23ffaf',rate:()=>p.SPEED,position:()=>({x:r.x,y:r.y}),move,stopMotion:()=>{r.moving=false;r.vx=r.vy=0},clearTrail:()=>window.clearGrimissTrail(cv)});
window.fxGestureRefresh=recorder.refresh;




function draw(){
const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
const d=Math.min(2,window.devicePixelRatio||1);
if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}
ctx.setTransform(d,0,0,d,0,0);ctx.globalAlpha=1;ctx.shadowBlur=0;
const bg=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.7);bg.addColorStop(0,'#0c2e22');bg.addColorStop(1,'#020d08');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
ctx.strokeStyle='#4b9d7926';ctx.lineWidth=.6;ctx.beginPath();
for(let x=0;x<w;x+=w/16){ctx.moveTo(x,0);ctx.lineTo(x,h)}
for(let y=0;y<h;y+=h/10){ctx.moveTo(0,y);ctx.lineTo(w,y)}
ctx.stroke();
const phase=(r.x-.5)*3+(r.y-.5)*3,fb=p.FEEDBACK/100,width=p.WIDTH/100,time=p.TIME/100;
for(let ch=0;ch<2;ch++){
const base=h*(ch===0?.34:.67),col=ch===0?'#c5ffec':'#abffe0';
ctx.globalAlpha=1;ctx.fillStyle='#b8fce5';ctx.textAlign='left';ctx.font='bold 11px monospace';ctx.shadowColor='#36ffb1';ctx.shadowBlur=12;ctx.fillText(ch===0?'L':'R',w*.035,base+4);
ctx.beginPath();
for(let i=0;i<=320;i++){
const u=i/320,freq=3.5+time*5,stereo=ch*width*.85;
const drift=phaseTime*.45+phase+stereo;
const envelope=(.78+.22*Math.sin(Math.PI*u))*(1-u*.32*(1-fb));
const breathing=.92+.08*Math.sin(u*Math.PI*2-phaseTime*.4+stereo);
const shape=Math.sin(u*Math.PI*2*freq+drift);
const x=w*(.105+.84*u),y=base+shape*h*.145*envelope*breathing*(.35+.65*p.MIX/100);
if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)
}
ctx.lineJoin='round';ctx.lineCap='round';ctx.shadowColor='#23ffaf';ctx.strokeStyle='#26ffb5';
ctx.globalAlpha=.12;ctx.lineWidth=14;ctx.shadowBlur=26;ctx.stroke();
ctx.globalAlpha=.23;ctx.lineWidth=6;ctx.shadowBlur=19;ctx.stroke();
ctx.globalAlpha=.45;ctx.lineWidth=3;ctx.shadowBlur=12;ctx.stroke();
ctx.globalAlpha=1;ctx.strokeStyle=col;ctx.lineWidth=1.5;ctx.shadowBlur=8;ctx.stroke();
}
ctx.globalAlpha=1;ctx.shadowBlur=0;window.drawGrimissGestureReel(ctx,w,h,r.x,r.y,phase,'#23ffaf');
}
let last=performance.now(),lastW=0,lastH=0,lastDraw=0;
function loop(t){const dt=Math.min(.04,(t-last)/1000);last=t;if(!host.poll())return;
if(!r.freeze&&enabled)phaseTime+=dt*(.25+.75*p.SPEED/100);

if(dirty||window.grimissTrailNeedsPaint(cv)||lastW!==cv.clientWidth||lastH!==cv.clientHeight||(!r.freeze&&enabled&&t-lastDraw>33)){try{draw();}catch(e){if(!window._sfDrawReported){window._sfDrawReported=true;window._sfReportError(e.message||String(e));}}dirty=false;lastW=cv.clientWidth;lastH=cv.clientHeight;lastDraw=t}requestAnimationFrame(loop)}
anchor();sync();const host=mountV14Host({root,cv,screen,recorder,update:(v,e,on)=>{Object.assign(p,v);Object.assign(r,e,{y:1-e.y,freeze:e.frozen});enabled=on;sync();},invalidate:()=>{dirty=true}});requestAnimationFrame(loop);
})();
