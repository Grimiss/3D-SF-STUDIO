
(()=>{
const root=document.getElementById('sfv2'),$=id=>root.querySelector('#'+id);
const configs=[
{id:'tremolo',num:11,name:'Tremolo',subtitle:'VINTAGE AMPLITUDE MODULATOR',field:'SURF FIELD',foot:'AMPLITUDE MODULATION',category:'MODULATION',algorithm:'TREMOLO',params:{RATE:25,DEPTH:45,SHAPE:0,STEREO:0,MIX:100},x:['RATE','SHAPE','SOFTEN','NONE'],y:['DEPTH','STEREO','SPEED','MIX','NONE'],groups:[['MODULATION',3],['STEREO',1],['OUTPUT',1]],theme:['#459b79','#278061','#1e7054','#79bd9d','#f3e8cb','#142820','#253b30','#d8cdb0','#254b3b','#04140d','#d5ffd9','#4cff79','#7ddf96','#769780']},
{id:'dream',num:7,name:'Dream Verb',subtitle:'ATMOSPHERIC REVERBERATION',field:'DREAM FIELD',foot:'SPATIAL DIFFUSION',category:'REVERB',algorithm:'DREAM DATTORRO',params:{SIZE:55,COLOUR:55,DAMP:55,MIX:100},x:['SIZE','COLOUR','SOFTEN','NONE'],y:['DAMP','MIX','SPEED','NONE'],groups:[['REVERBERATION',3],['OUTPUT',1]],theme:['#24304b','#172139','#101727','#44516c','#d1c9ee','#121422','#26243b','#8c81b3','#151127','#0b0819','#e6ceff','#b68bea','#aa82ce','#887f9c']}
];
const keys=['shell1','shell2','shell3','edge','ink','inner1','inner2','heading','headingink','screen','light','glow','mid','muted'];
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,v)),TAU=Math.PI*2;
const states=configs.map(c=>({p:{...c.params,SOFTEN:0,SPEED:50},axes:{x:c.x[0],y:c.y[0]},offset:{x:(c.params[c.x[0]]||0)-50,y:(c.params[c.y[0]]||0)-35},r:{x:.5,y:.65,ax:.5,ay:.65,vx:0,vy:0,moving:false},enabled:true,freeze:false,infinite:true,phase:0,history:[]}));
let c=configs[0],s=states[0],knobs={},drag=null,dirty=true;
const cv=$('scope'),ctx=cv.getContext('2d'),screen=$('screen');
function anchor(){s.offset.x=(s.p[s.axes.x]||0)-100*s.r.x;s.offset.y=(s.p[s.axes.y]||0)-100*(1-s.r.y)}
function set(k,v){if(k==='NONE')return;v=Math.round(clamp(v,k==='SPEED'?4:0,100)*10)/10;if(k==='SOFTEN'&&v!==s.p[k]){s.r.ax=s.r.x;s.r.ay=s.r.y}s.p[k]=v;dirty=true}
function sync(){for(const k in knobs){const n=knobs[k];n.style.setProperty('--angle',(-135+s.p[k]*2.7)+'deg');n.setAttribute('aria-valuenow',s.p[k]);n.title=k+': '+s.p[k].toFixed(1)+'%'}$('soften').value=s.p.SOFTEN;$('speed').value=s.p.SPEED;dirty=true}
function move(x,y){const r=s.r,z=1-s.p.SOFTEN/100;r.x=clamp(x,Math.max(0,r.ax-z),Math.min(1,r.ax+z));r.y=clamp(y,Math.max(0,r.ay-z),Math.min(1,r.ay+z));set(s.axes.x,100*r.x+s.offset.x);set(s.axes.y,100*(1-r.y)+s.offset.y);sync()}
function buildAxes(){for(const [a,opts] of [['x',c.x],['y',c.y]]){const box=$('a'+a);box.replaceChildren();box.style.gridTemplateColumns=`repeat(${opts.length},minmax(0,1fr))`;for(const k of opts){const z=document.createElement('div');z.className='socket';const b=document.createElement('button');b.textContent=k;b.classList.toggle('lit',s.axes[a]===k);b.setAttribute('aria-pressed',s.axes[a]===k);b.onclick=()=>{s.axes[a]=k;anchor();for(const n of box.querySelectorAll('button')){n.classList.toggle('lit',n.textContent===k);n.setAttribute('aria-pressed',n.textContent===k)}};z.append(b);box.append(z)}}}
function buildKnobs(){
const box=$('knobs');box.replaceChildren();knobs={};box.style.gridTemplateColumns=`repeat(${Object.keys(c.params).length},minmax(0,1fr))`;
for(const [i,k] of Object.keys(c.params).entries()){
const d=document.createElement('div');d.className='dial';
const l=document.createElement('label');l.textContent=k;
const n=document.createElement('div');n.className='knob';n.tabIndex=0;n.setAttribute('role','slider');n.setAttribute('aria-label',k);n.setAttribute('aria-valuemin',0);n.setAttribute('aria-valuemax',100);
for(let j=0;j<11;j++){const t=document.createElement('div');t.className='tick';t.style.transform=`rotate(${-135+j*27}deg)`;n.append(t)}
const cap=document.createElement('div');cap.className='cap';
if(c.id==='tremolo'){cap.innerHTML=`<svg viewBox="0 0 100 100"><defs><radialGradient id="svbase${i}" cx=".35" cy=".2" r=".8"><stop stop-color="#fffbed"/><stop offset=".7" stop-color="#d8d6c7"/><stop offset="1" stop-color="#a7a89d"/></radialGradient><linearGradient id="svhead${i}" x1="0" y1="0" x2="1" y2=".3"><stop stop-color="#b6b9ad"/><stop offset=".3" stop-color="#fffdf0"/><stop offset=".65" stop-color="#e4e3d6"/><stop offset="1" stop-color="#9d9f94"/></linearGradient></defs><circle cx="50" cy="50" r="36" fill="url(#svbase${i})" stroke="#969b90"/><path d="M47 3 Q50 0 53 3 L65 30 Q70 45 76 80 Q77 88 71 91 L29 91 Q23 88 24 80 Q30 45 35 30Z" fill="url(#svhead${i})" stroke="#95978d" stroke-width="1.5"/><path d="M50 8 L50 28" stroke="#242925" stroke-width="4" stroke-linecap="round"/></svg>`}
n.append(cap);d.append(l,n);box.append(d);knobs[k]=n;
let start=null;
function change(v){set(k,v);anchor();sync()}
n.onpointerdown=e=>{e.preventDefault();n.setPointerCapture(e.pointerId);start={y:e.clientY,v:s.p[k]}};
n.onpointermove=e=>{if(start)change(start.v+(start.y-e.clientY)*.65)};
n.onpointerup=n.onpointercancel=()=>start=null;
n.ondblclick=()=>change(c.params[k]);
n.onkeydown=e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();change(s.p[k]+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1)*.1)}};
}}
function toggleUI(){for(const [id,value] of [['power',s.enabled],['inf',s.infinite],['freeze',s.freeze]]){$(id).classList.toggle('lit',value);$(id).setAttribute('aria-pressed',value)}$('power').textContent=s.enabled?'ON':'OFF';root.classList.toggle('off',!s.enabled)}
function load(i){c=configs[i];s=states[i];drag=null;keys.forEach((k,j)=>root.style.setProperty('--'+k,c.theme[j]));$('unit').className='unit '+c.id;$('tremTab').classList.toggle('selected',i===0);$('dreamTab').classList.toggle('selected',i===1);$('number').textContent='FX LAB / '+String(c.num).padStart(2,'0');$('category').textContent=c.category;$('name').textContent=c.name;$('subtitle').textContent=c.subtitle;$('field').textContent=c.field;$('fieldfoot').textContent=c.foot;
const g=$('groups');g.replaceChildren();g.style.gridTemplateColumns=c.groups.map(x=>x[1]+'fr').join(' ');for(const [name] of c.groups){const b=document.createElement('b');b.textContent=name;g.append(b)}buildAxes();buildKnobs();toggleUI();sync()}
$('tremTab').onclick=()=>load(0);$('dreamTab').onclick=()=>load(1);
for(const [id,k] of [['soften','SOFTEN'],['speed','SPEED']])$(id).oninput=()=>{set(k,+$(id).value);anchor();sync()};
$('power').onclick=()=>{s.enabled=!s.enabled;toggleUI();dirty=true};
$('inf').onclick=()=>{s.infinite=!s.infinite;toggleUI()};
$('freeze').onclick=()=>{s.freeze=!s.freeze;toggleUI();dirty=true};
$('reset').onclick=()=>{recorder.reset();s.r.moving=false;s.r.vx=s.r.vy=0;for(const k of Object.values(s.axes))if(k!=='NONE')set(k,k==='SPEED'?50:k==='SOFTEN'?0:c.params[k]);anchor();sync()};
function point(e){return window.grimissMotion.point(e,cv)}
const physics=window.grimissMotion;
load(0);
const recorder=window.mountFxGesture(frameElement._sfBridge,{root:root,screen,color:()=>c.theme[11],rate:()=>s.p.SPEED,position:()=>({x:s.r.x,y:s.r.y}),move,stopMotion:()=>{s.r.moving=false;s.r.vx=s.r.vy=0},clearTrail:()=>window.clearGrimissTrail(cv)});
window.fxGestureRefresh=recorder.refresh;




function trace(pts,colour,glow,a,width=1.5,blur=11){
if(pts.length<2)return;ctx.beginPath();ctx.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)ctx.lineTo(...pts[i]);ctx.lineJoin='round';ctx.lineCap='round';ctx.shadowColor=glow;ctx.strokeStyle=glow;
ctx.globalAlpha=clamp(a*.12,0,1);ctx.lineWidth=width*5;ctx.shadowBlur=blur*1.6;ctx.stroke();
ctx.globalAlpha=clamp(a*.32,0,1);ctx.lineWidth=width*2.2;ctx.shadowBlur=blur;ctx.stroke();
ctx.globalAlpha=clamp(a,0,1);ctx.strokeStyle=colour;ctx.lineWidth=width;ctx.shadowBlur=blur*.6;ctx.stroke();ctx.shadowBlur=0;ctx.globalAlpha=1;
}
function snap(){return{t:s.phase,x:s.r.x,y:s.r.y,p:{...s.p}}}
function drawTremolo(w,h,f,a,trail){
const p=f.p,t=f.t,d=p.DEPTH/100,shape=p.SHAPE/100,stereo=p.STEREO/100,mix=.2+.8*p.MIX/100;
for(let j=6;j>=0;j--){
const z=j/6,ps=1/(1+z*2.4),span=w*.87*ps,cx=w*.5+(f.x-.5)*w*.12*z,cy=h*(.23+.40*ps),amp=h*(.10+.18*d)*ps,pts=[];
for(let i=0;i<=230;i++){const u=i/230,ang=u*TAU*2.5+t-z*(1.15+stereo*2)+(f.y-.5)*.8,v=Math.sin(ang),k=1+shape*18,wave=(1-shape)*v+shape*Math.tanh(k*v)/Math.tanh(k);pts.push([cx-span/2+span*u,cy+wave*amp])}
trace(pts,j===0?'#d8ffdf':'#8aeeb1','#37f978',a*mix*(.35+.65*ps),trail?.8:1+ps*.9,trail?5:10+ps*5)
}}
function drawDream(w,h,f,a,trail){
const p=f.p,t=f.t,rad=Math.min(w*.38,h*.35)*(.65+.45*p.SIZE/100),cx=w*.5+(f.x-.5)*w*.15,cy=h*.50+(f.y-.5)*h*.15,mix=.2+.8*p.MIX/100;
const turn=t*.18+(f.x-.5)*2.1,tilt=.25+(f.y-.5)*1.2;
for(let j=0;j<3;j++){
const pts=[];
for(let i=0;i<=160;i++){const u=i/160*TAU,ang=j*TAU/3+t*.12,X=Math.sin(u)*rad*.87,Y=Math.sin(u*2)*rad*.41;pts.push([cx+(X*Math.cos(ang)-Y*Math.sin(ang))*1.12,cy+(X*Math.sin(ang)+Y*Math.cos(ang))*.75])}
trace(pts,'#e1caff','#b17dff',a*mix*(trail?.18:.56),trail?1.2:2.7,trail?6:15)
}
const count=trail?46:190,points=[];
for(let i=0;i<count;i++){
const j=trail?i*4:i,k=(j+.5)/190,az=j*2.399963,yy=1-2*k,rr=Math.sqrt(Math.max(0,1-yy*yy)),breathe=1+.09*Math.sin(t*.8+j*.071),shell=.45+.55*Math.sin(j*12.77)**2;
let x=Math.cos(az)*rr*shell*breathe,y=yy*shell*breathe,z=Math.sin(az)*rr*shell*breathe;
x+=.14*Math.sin(t*.7+z*4+j*.12);y+=.10*Math.cos(t*.55+x*4);
let X=x*Math.cos(turn)+z*Math.sin(turn),Z=-x*Math.sin(turn)+z*Math.cos(turn),Y=y*Math.cos(tilt)-Z*Math.sin(tilt);Z=y*Math.sin(tilt)+Z*Math.cos(tilt);
const sc=3.6/(3.6-Z);points.push({x:cx+X*rad*sc*1.5,y:cy+Y*rad*sc,z:Z,j})}
points.sort((a,b)=>a.z-b.z);
for(const q of points){
const depth=clamp((q.z+1.4)/2.8,0,1);
const rate=.8+((q.j*7.319)%3.5);
const pulse=Math.pow(.5+.5*Math.sin(t*rate+q.j*13.72),5);
const twinkle=.17+.83*pulse;
const bright=a*mix*twinkle*(.35+.65*depth)*(1-.3*p.DAMP/100);
const sz=(.7+depth*1.25+pulse*1.25)*(trail?.6:1);
ctx.globalAlpha=bright;ctx.fillStyle=p.COLOUR>60?'#f4e3ff':'#d9c2ff';ctx.shadowColor='#ad71ff';ctx.shadowBlur=trail?2:6+pulse*18;ctx.beginPath();ctx.arc(q.x,q.y,sz,0,TAU);ctx.fill();
if(!trail&&pulse>.84&&q.j%4===0){
const size=3.5+pulse*3;
ctx.globalAlpha=bright*.85;ctx.strokeStyle='#fff3ff';ctx.lineWidth=.85;ctx.beginPath();ctx.moveTo(q.x-size,q.y);ctx.lineTo(q.x+size,q.y);ctx.moveTo(q.x,q.y-size);ctx.lineTo(q.x,q.y+size);ctx.stroke()
}}
ctx.globalAlpha=1;ctx.shadowBlur=0;
}
function reel(w,h){const r=s.r;ctx.globalAlpha=1;ctx.shadowBlur=0;window.drawGrimissGestureReel(ctx,w,h,r.x,r.y,(r.x+r.y)*3,c.theme[11]);}
let lastW=0,lastH=0,lastDraw=0,lastSample=0;
function draw(t){const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;const d=Math.min(2,window.devicePixelRatio||1);if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}ctx.setTransform(d,0,0,d,0,0);ctx.globalAlpha=1;ctx.shadowBlur=0;ctx.fillStyle=c.theme[9];ctx.fillRect(0,0,w,h);
const bg=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,Math.max(w,h)*.6);bg.addColorStop(0,c.theme[11]+'19');bg.addColorStop(.65,c.theme[11]+'05');bg.addColorStop(1,'#00000066');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
if(c.id==='tremolo'){ctx.strokeStyle='#4cff7910';ctx.lineWidth=.6;ctx.beginPath();for(let x=w/16;x<w;x+=w/16){ctx.moveTo(x,0);ctx.lineTo(x,h)}for(let y=h/10;y<h;y+=h/10){ctx.moveTo(0,y);ctx.lineTo(w,y)}ctx.stroke()}
if(!s.freeze&&s.enabled&&t-lastSample>64){s.history.push(snap());while(s.history.length>(c.id==='dream'?10:7))s.history.shift();lastSample=t}
const painter=c.id==='dream'?drawDream:drawTremolo;
for(let i=0;i<s.history.length-1;i++)painter(w,h,s.history[i],Math.pow((i+1)/s.history.length,2)*.24,true);
painter(w,h,snap(),1,false);reel(w,h);lastW=w;lastH=h;
}
let last=performance.now();
function frame(t){const dt=Math.min(.04,(t-last)/1000);last=t;if(!host.poll())return;
if(!s.freeze&&s.enabled){const rate=s.p.RATE===undefined?24:s.p.RATE;s.phase+=dt*(.15+rate/100*2.6)*(s.p.SPEED/100+.5)}
const r=s.r;
if(dirty||window.grimissTrailNeedsPaint(cv)||lastW!==cv.clientWidth||lastH!==cv.clientHeight||(!s.freeze&&s.enabled&&t-lastDraw>33)){try{draw(t);}catch(e){if(!window._sfDrawReported){window._sfDrawReported=true;window._sfReportError(e.message||String(e));}}dirty=false;lastDraw=t}requestAnimationFrame(frame)}
const host=mountV14Host({root:root,cv,screen,recorder,update:(v,e,on)=>{Object.assign(s.p,v);Object.assign(s.r,e,{y:1-e.y});s.freeze=e.frozen;s.infinite=e.infinite;s.enabled=on;sync();},invalidate:()=>{dirty=true}});requestAnimationFrame(frame);
})();
