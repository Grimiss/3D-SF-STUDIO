
(()=>{
const root=document.getElementById('globe1'),$=id=>root.querySelector('#'+id);
const defs={COLOUR:50,MIX:100,SOFTEN:0,SPEED:50},p={...defs},axes={x:'COLOUR',y:'MIX'},offset={x:0,y:50},r={x:.5,y:.65,vx:0,vy:0,ax:.5,ay:.65,moving:false,freeze:false,infinite:true},knobs={};
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,v));
let enabled=true,dirty=true,drag=null,phase=0;
function anchor(){offset.x=(p[axes.x]||0)-100*r.x;offset.y=(p[axes.y]||0)-100*(1-r.y)}
function set(k,v,exact=false){if(k==='NONE')return;v=clamp(v,k==='SPEED'?4:0,100);if(!exact)v=Math.round(v*10)/10;if(k==='SOFTEN'&&v!==p[k]){r.ax=r.x;r.ay=r.y}p[k]=v;dirty=true}
function sync(){for(const k in knobs){const n=knobs[k];n.style.setProperty('--angle',(-135+p[k]*2.7)+'deg');n.setAttribute('aria-valuenow',p[k]);n.title=k+': '+p[k].toFixed(1)+'%'}$('soften').value=p.SOFTEN;$('speed').value=p.SPEED;dirty=true}
function move(x,y){const s=1-p.SOFTEN/100;r.x=clamp(x,Math.max(0,r.ax-s),Math.min(1,r.ax+s));r.y=clamp(y,Math.max(0,r.ay-s),Math.min(1,r.ay+s));set(axes.x,100*r.x+offset.x);set(axes.y,100*(1-r.y)+offset.y);sync()}
for(const [a,opts] of [['x',['COLOUR','SOFTEN','NONE']],['y',['MIX','SPEED','NONE']]]){
const box=$('a'+a);for(const k of opts){const s=document.createElement('div');s.className='socket';const b=document.createElement('button');b.textContent=k;b.classList.toggle('lit',axes[a]===k);b.setAttribute('aria-pressed',axes[a]===k);b.onclick=()=>{axes[a]=k;anchor();for(const n of box.querySelectorAll('button')){n.classList.toggle('lit',n.textContent===k);n.setAttribute('aria-pressed',n.textContent===k)}};s.append(b);box.append(s)}}
for(const k of ['COLOUR','MIX']){
const d=document.createElement('div');d.className='dial';
const l=document.createElement('label');l.textContent=k;
const n=document.createElement('div');n.className='knob';n.tabIndex=0;n.setAttribute('role','slider');n.setAttribute('aria-label',k);n.setAttribute('aria-valuemin',0);n.setAttribute('aria-valuemax',100);
for(let i=0;i<11;i++){const t=document.createElement('div');t.className='tick';t.style.transform=`rotate(${-135+i*27}deg)`;n.append(t)}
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
$('power').onclick=()=>{enabled=!enabled;$('power').classList.toggle('lit',enabled);$('power').textContent=enabled?'ON':'OFF';root.classList.toggle('off',!enabled);dirty=true};
$('inf').setAttribute('aria-pressed','true');$('freeze').setAttribute('aria-pressed','false');
$('inf').onclick=()=>{r.infinite=!r.infinite;$('inf').classList.toggle('lit',r.infinite);$('inf').setAttribute('aria-pressed',r.infinite)};
$('freeze').onclick=()=>{r.freeze=!r.freeze;$('freeze').classList.toggle('lit',r.freeze);$('freeze').setAttribute('aria-pressed',r.freeze)};
$('reset').onclick=()=>{recorder.reset();r.moving=false;r.vx=r.vy=0;for(const k of Object.values(axes))if(k!=='NONE')set(k,defs[k],true);anchor();sync()};
const screen=$('screen'),cv=$('scope'),ctx=cv.getContext('2d');
function point(e){return window.grimissMotion.point(e,cv)}
const physics=window.grimissMotion;
const recorder=window.mountFxGesture(frameElement._sfBridge,{root:root,screen,color:()=>'#ffad45',rate:()=>p.SPEED,position:()=>({x:r.x,y:r.y}),move,stopMotion:()=>{r.moving=false;r.vx=r.vy=0},clearTrail:()=>window.clearGrimissTrail(cv)});
window.fxGestureRefresh=recorder.refresh;




function draw(){
const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
const d=Math.min(2,window.devicePixelRatio||1);
if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}
ctx.setTransform(d,0,0,d,0,0);ctx.globalAlpha=1;ctx.shadowBlur=0;
const bg=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.65);bg.addColorStop(0,'#392415');bg.addColorStop(1,'#0a0704');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
const cx=w*.5,cy=h*.50,rad=Math.min(w*.36,h*.34),colour=p.COLOUR/100,mix=.25+.75*p.MIX/100;
const ry=phase*.28+(r.x-.5)*2.1,rx=.27+(r.y-.5)*1.5;
function project(x,y,z){
const wobble=1+Math.sin(x*5+y*4+phase)*.045*colour;
let X=(x*Math.cos(ry)+z*Math.sin(ry))*wobble;
let Z=(-x*Math.sin(ry)+z*Math.cos(ry))*wobble;
let Y=y*Math.cos(rx)-Z*Math.sin(rx);
Z=y*Math.sin(rx)+Z*Math.cos(rx);
const scale=3.8/(3.8-Z);
return {x:cx+X*rad*scale,y:cy+Y*rad*scale,z:Z}
}
const paths=[];
for(let j=1;j<10;j++){
const lat=-Math.PI/2+j*Math.PI/10,arr=[];
for(let i=0;i<=120;i++){const a=i/120*Math.PI*2;arr.push(project(Math.cos(lat)*Math.cos(a),Math.sin(lat),Math.cos(lat)*Math.sin(a)))}
paths.push(arr)
}
for(let j=0;j<10;j++){
const lon=j*Math.PI/10,arr=[];
for(let i=0;i<=120;i++){const a=i/120*Math.PI*2;arr.push(project(Math.cos(lon)*Math.cos(a),Math.sin(a),Math.sin(lon)*Math.cos(a)))}
paths.push(arr)
}
const gl=ctx.createRadialGradient(cx,cy,rad*.15,cx,cy,rad*1.35);gl.addColorStop(0,'#f9a43c12');gl.addColorStop(.7,'#f9a43c05');gl.addColorStop(1,'#f9a43c00');ctx.fillStyle=gl;ctx.fillRect(cx-rad*1.5,cy-rad*1.5,rad*3,rad*3);
for(const front of [false,true]){
for(const arr of paths){
ctx.beginPath();let drawing=false;
for(const q of arr){
if((q.z>=0)===front){if(!drawing){ctx.moveTo(q.x,q.y);drawing=true}else ctx.lineTo(q.x,q.y)}
else drawing=false
}
ctx.lineJoin='round';ctx.lineCap='round';ctx.shadowColor='#ffad45';
ctx.globalAlpha=(front?.17:.05)*mix;ctx.strokeStyle='#ffab48';ctx.lineWidth=7;ctx.shadowBlur=19;ctx.stroke();
ctx.globalAlpha=(front?.86:.22)*mix;ctx.strokeStyle=front?`rgb(255,${Math.round(184+colour*54)},${Math.round(119+colour*80)})`:'#b17d49';ctx.lineWidth=front?1.35:.8;ctx.shadowBlur=front?9:3;ctx.stroke()
}}
for(let j=0;j<3;j++){
const a=phase*.65+j*Math.PI*2/3,tilt=(j-1)*.55,arr=[];
for(let i=0;i<=180;i++){
const t=i/180*Math.PI*2;
const X=Math.cos(t)*1.23,Y=Math.sin(t)*1.23*Math.cos(tilt),Z=Math.sin(t)*1.23*Math.sin(tilt);
arr.push(project(X*Math.cos(a)-Y*Math.sin(a),X*Math.sin(a)+Y*Math.cos(a),Z))
}
ctx.beginPath();arr.forEach((q,i)=>i===0?ctx.moveTo(q.x,q.y):ctx.lineTo(q.x,q.y));
ctx.globalAlpha=.13*mix;ctx.strokeStyle='#e99c40';ctx.lineWidth=6;ctx.shadowBlur=19;ctx.stroke();
ctx.globalAlpha=.48*mix;ctx.strokeStyle='#f9c783';ctx.lineWidth=1;ctx.shadowBlur=7;ctx.stroke()
}
ctx.globalAlpha=1;ctx.shadowBlur=0;window.drawGrimissGestureReel(ctx,w,h,r.x,r.y,(r.x+r.y)*3,'#ffad45');
}
let last=performance.now(),lastDraw=0,lastW=0,lastH=0;
function loop(t){const dt=Math.min(.04,(t-last)/1000);last=t;if(!host.poll())return;
if(!r.freeze&&enabled)phase+=dt*.7;

if(dirty||window.grimissTrailNeedsPaint(cv)||lastW!==cv.clientWidth||lastH!==cv.clientHeight||(!r.freeze&&enabled&&t-lastDraw>33)){try{draw();}catch(e){if(!window._sfDrawReported){window._sfDrawReported=true;window._sfReportError(e.message||String(e));}}dirty=false;lastW=cv.clientWidth;lastH=cv.clientHeight;lastDraw=t}requestAnimationFrame(loop)}
anchor();sync();const host=mountV14Host({root,cv,screen,recorder,update:(v,e,on)=>{Object.assign(p,v);Object.assign(r,e,{y:1-e.y,freeze:e.frozen});enabled=on;sync();},invalidate:()=>{dirty=true}});requestAnimationFrame(loop);
})();
