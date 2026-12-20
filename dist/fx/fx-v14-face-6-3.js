
(()=>{
const root=document.getElementById('sfnew'),$=id=>root.querySelector('#'+id);
const configs=[
{id:'dream',num:7,name:'Dream Verb',tab:'Dream Verb',category:'REVERB',subtitle:'ATMOSPHERIC REVERBERATION',display:'DREAM FIELD',foot:'SPATIAL DIFFUSION',algorithm:'DREAM DATTORRO',params:{SIZE:55,COLOUR:55,DAMP:55,MIX:100},x:['SIZE','COLOUR','SOFTEN','NONE'],y:['DAMP','MIX','SPEED','NONE'],groups:[['REVERBERATION',3],['OUTPUT',1]],theme:['#24304b','#172139','#101727','#44516c','#d1c9ee','#121422','#26243b','#8c81b3','#151127','#0b0819','#e6ceff','#b68bea','#aa82ce','#887f9c','#b68bea55']},
{id:'chorus',num:8,name:'Chorus',tab:'Chorus',category:'MODULATION',subtitle:'ANALOGUE CHORUS PROCESSOR',display:'CHORUS FIELD',foot:'MODULATED VOICES',algorithm:'CHORUS',params:{RATE:30,DEPTH:50,VOICES:60,MIX:100},x:['RATE','DEPTH','VOICES','SOFTEN','NONE'],y:['MIX','SPEED','NONE'],groups:[['MODULATION',3],['OUTPUT',1]],theme:['#81b5cf','#6098b8','#4d83a4','#b9dbe8','#f4f2dc','#151f27','#263744','#34566e','#f3f0de','#041613','#c7fff0','#4ef5cc','#6bc6b9','#829b99','#4ef5cc55']},
{id:'phaser',num:9,name:'Phaser',tab:'Phaser',category:'MODULATION',subtitle:'ANALOGUE PHASE PROCESSOR',display:'PHASE FIELD',foot:'TRIANGULAR INTERFERENCE',algorithm:'PHASER',params:{RATE:35,DEPTH:45,FEEDBACK:25,MIX:100},x:['RATE','DEPTH','SOFTEN','NONE'],y:['FEEDBACK','MIX','SPEED','NONE'],groups:[['PHASE',3],['OUTPUT',1]],theme:['#dc853e','#c46a2c','#a95424','#f0a663','#29231d','#201c19','#312a24','#302922','#efd5b2','#100a04','#ffe2a2','#ffb43c','#e1b06b','#9e8d77','#ffb43c55']},
{id:'flanger',num:10,name:'FLANGER',tab:'Flanger',category:'MODULATION',subtitle:'STEREO FLANGE PROCESSOR',display:'FLANGE FIELD',foot:'HELICAL INTERFERENCE',algorithm:'FLANGER',params:{RATE:35,DEPTH:45,FEEDBACK:25,MIX:100},x:['RATE','DEPTH','SOFTEN','NONE'],y:['FEEDBACK','MIX','SPEED','NONE'],groups:[['FLANGE',3],['OUTPUT',1]],theme:['#30332e','#1c1f1b','#111410','#4a5143','#a7d85a','#10140e','#232820','#91bd48','#18230d','#040c03','#ddffac','#a1ff39','#a1c66c','#82966e','#a1ff3955']},
{id:'tremolo',num:11,name:'Tremolo',tab:'Tremolo',category:'MODULATION',subtitle:'VINTAGE AMPLITUDE MODULATOR',display:'SURF FIELD',foot:'AMPLITUDE MODULATION',algorithm:'TREMOLO',params:{RATE:25,DEPTH:45,SHAPE:0,STEREO:0,MIX:100},x:['RATE','SHAPE','SOFTEN','NONE'],y:['DEPTH','STEREO','SPEED','MIX','NONE'],groups:[['MODULATION',3],['STEREO',1],['OUTPUT',1]],theme:['#b8d7c6','#9cc4af','#83ad97','#dbede0','#284d42','#182521','#293b33','#345d4f','#e3eee2','#110c05','#ffe7b0','#ffb83c','#dfb376','#a49a83','#ffb83c55']}
];
const themeKeys=['shell1','shell2','shell3','edge','ink','inner1','inner2','heading','headingink','screen','light','glow','mid','muted','softglow'];
const clamp=(v,a=0,b=100)=>Math.max(a,Math.min(b,v));
const states=configs.map(c=>({p:{...c.params,SOFTEN:0,SPEED:50},axes:{x:c.x[0],y:c.y[0]},offset:{x:0,y:0},r:{x:.5,y:.65,ax:.5,ay:.65,vx:0,vy:0,moving:false},enabled:true,freeze:false,infinite:true,phase:0,history:[]}));
let index=0,c=configs[0],s=states[0],knobs={},drag=null,dirty=true;
const cv=$('scope'),ctx=cv.getContext('2d'),screen=$('screen');
const tabs=$('tabs');
configs.forEach((v,i)=>{const b=document.createElement('button');b.textContent=v.tab;b.onclick=()=>load(i);tabs.append(b)});
function anchor(){s.offset.x=(s.p[s.axes.x]||0)-100*s.r.x;s.offset.y=(s.p[s.axes.y]||0)-100*(1-s.r.y)}
states.forEach(st=>{st.offset.x=(st.p[st.axes.x]||0)-50;st.offset.y=(st.p[st.axes.y]||0)-35});
function set(k,v){if(k==='NONE')return;v=Math.round(clamp(v,k==='SPEED'?4:0,100)*10)/10;if(k==='SOFTEN'&&v!==s.p[k]){s.r.ax=s.r.x;s.r.ay=s.r.y}s.p[k]=v;dirty=true}
function sync(){for(const k in knobs){const n=knobs[k];n.style.setProperty('--angle',(-135+s.p[k]*2.7)+'deg');n.setAttribute('aria-valuenow',s.p[k]);n.title=k+': '+s.p[k].toFixed(1)+'%'}$('soften').value=s.p.SOFTEN;$('speed').value=s.p.SPEED;dirty=true}
function move(x,y){const r=s.r,z=1-s.p.SOFTEN/100;r.x=clamp(x,Math.max(0,r.ax-z),Math.min(1,r.ax+z));r.y=clamp(y,Math.max(0,r.ay-z),Math.min(1,r.ay+z));set(s.axes.x,100*r.x+s.offset.x);set(s.axes.y,100*(1-r.y)+s.offset.y);sync()}
function buttons(){for(const [a,opts] of [['x',c.x],['y',c.y]]){const box=$('a'+a);box.replaceChildren();box.style.gridTemplateColumns=`repeat(${opts.length},minmax(0,1fr))`;for(const k of opts){const z=document.createElement('div');z.className='socket';const b=document.createElement('button');b.textContent=k;b.classList.toggle('lit',s.axes[a]===k);b.setAttribute('aria-pressed',s.axes[a]===k);b.onclick=()=>{s.axes[a]=k;anchor();for(const n of box.querySelectorAll('button')){n.classList.toggle('lit',n.textContent===k);n.setAttribute('aria-pressed',n.textContent===k)}};z.append(b);box.append(z)}}}
function buildKnobs(){
const box=$('knobs');box.replaceChildren();knobs={};box.style.gridTemplateColumns=`repeat(${Object.keys(c.params).length},minmax(0,1fr))`;
for(const [i,k] of Object.keys(c.params).entries()){
const d=document.createElement('div');d.className='dial';
const l=document.createElement('label');l.textContent=k;
const n=document.createElement('div');n.className='knob';n.tabIndex=0;n.setAttribute('role','slider');n.setAttribute('aria-label',k);n.setAttribute('aria-valuemin',0);n.setAttribute('aria-valuemax',100);
for(let j=0;j<11;j++){const t=document.createElement('div');t.className='tick';t.style.transform=`rotate(${-135+j*27}deg)`;n.append(t)}
const cap=document.createElement('div');cap.className='cap';
if(c.id==='tremolo'){cap.innerHTML=`<svg viewBox="0 0 100 100"><defs><radialGradient id="tbase${i}" cx=".35" cy=".2" r=".8"><stop stop-color="#fffbed"/><stop offset=".7" stop-color="#d8d6c7"/><stop offset="1" stop-color="#a7a89d"/></radialGradient><linearGradient id="thead${i}" x1="0" x2="1" y1="0" y2=".3"><stop stop-color="#b6b9ad"/><stop offset=".3" stop-color="#fffdf0"/><stop offset=".65" stop-color="#e4e3d6"/><stop offset="1" stop-color="#9d9f94"/></linearGradient></defs><circle cx="50" cy="50" r="36" fill="url(#tbase${i})" stroke="#969b90"/><path d="M47 3 Q50 0 53 3 L65 30 Q70 45 76 80 Q77 88 71 91 L29 91 Q23 88 24 80 Q30 45 35 30Z" fill="url(#thead${i})" stroke="#95978d" stroke-width="1.5"/><path d="M50 8 L50 28" stroke="#242925" stroke-width="4" stroke-linecap="round"/></svg>`}
n.append(cap);d.append(l,n);box.append(d);knobs[k]=n;
let start=null;
function change(v){set(k,v);anchor();sync()}
n.onpointerdown=e=>{e.preventDefault();n.setPointerCapture(e.pointerId);start={y:e.clientY,v:s.p[k]}};
n.onpointermove=e=>{if(start)change(start.v+(start.y-e.clientY)*.65)};
n.onpointerup=n.onpointercancel=()=>start=null;
n.ondblclick=()=>change(c.params[k]);
n.onkeydown=e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();change(s.p[k]+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1)*.1)}};
}
}
function toggleUI(){for(const [id,value] of [['power',s.enabled],['inf',s.infinite],['freeze',s.freeze]]){$(id).classList.toggle('lit',value);$(id).setAttribute('aria-pressed',value)}$('power').textContent=s.enabled?'ON':'OFF';root.classList.toggle('off',!s.enabled)}
function load(i){
index=i;c=configs[i];s=states[i];drag=null;
themeKeys.forEach((k,j)=>root.style.setProperty('--'+k,c.theme[j]));
$('unit').className='unit '+c.id;
Array.from(tabs.children).forEach((b,j)=>{b.classList.toggle('selected',j===i);b.setAttribute('aria-pressed',j===i)});
$('racknumber').textContent='FX LAB / '+String(c.num).padStart(2,'0');$('category').textContent=c.category;$('name').textContent=c.name;$('subtitle').textContent=c.subtitle;$('displayname').textContent=c.display;$('displayfoot').textContent=c.foot;$('rev').textContent=String(c.num).padStart(2,'0')+' / REV 01';
const g=$('groups');g.replaceChildren();g.style.gridTemplateColumns=c.groups.map(x=>x[1]+'fr').join(' ');for(const [name] of c.groups){const b=document.createElement('b');b.textContent=name;g.append(b)}
buttons();buildKnobs();toggleUI();sync();
}
for(const [id,k] of [['soften','SOFTEN'],['speed','SPEED']])$(id).oninput=()=>{set(k,+$(id).value);anchor();sync()};
$('power').onclick=()=>{s.enabled=!s.enabled;toggleUI();dirty=true};
$('inf').onclick=()=>{s.infinite=!s.infinite;toggleUI()};
$('freeze').onclick=()=>{s.freeze=!s.freeze;toggleUI();dirty=true};
$('reset').onclick=()=>{recorder.reset();s.r.moving=false;s.r.vx=s.r.vy=0;for(const k of Object.values(s.axes))if(k!=='NONE')set(k,k==='SPEED'?50:k==='SOFTEN'?0:c.params[k]);anchor();sync()};
function point(e){return window.grimissMotion.point(e,cv)}
const physics=window.grimissMotion;
load(3);
const recorder=window.mountFxGesture(frameElement._sfBridge,{root:root,screen,color:()=>c.theme[11],rate:()=>s.p.SPEED,position:()=>({x:s.r.x,y:s.r.y}),move,stopMotion:()=>{s.r.moving=false;s.r.vx=s.r.vy=0},clearTrail:()=>window.clearGrimissTrail(cv)});
window.fxGestureRefresh=recorder.refresh;




const TAU=Math.PI*2;
function trace(pts,colour,glow,alpha,width=1.5,closed=false,blur=11){
if(pts.length<2)return;
ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);if(closed)ctx.closePath();
ctx.lineJoin='round';ctx.lineCap='round';ctx.shadowColor=glow;ctx.strokeStyle=glow;ctx.globalAlpha=clamp(alpha*.17,0,1);ctx.lineWidth=width*5;ctx.shadowBlur=blur*1.6;ctx.stroke();
ctx.globalAlpha=clamp(alpha*.38,0,1);ctx.lineWidth=width*2.2;ctx.shadowBlur=blur;ctx.stroke();
ctx.globalAlpha=clamp(alpha,0,1);ctx.strokeStyle=colour;ctx.lineWidth=width;ctx.shadowBlur=blur*.6;ctx.stroke();ctx.shadowBlur=0;ctx.globalAlpha=1;
}
function snapshot(){return{t:s.phase,x:s.r.x,y:s.r.y,p:{...s.p}}}
function drawDream(w,h,f,a,trail){
const p=f.p,t=f.t,rad=Math.min(w*.38,h*.35)*(.65+.45*p.SIZE/100),cx=w*.5+(f.x-.5)*w*.15,cy=h*.50+(f.y-.5)*h*.15;
const turn=t*.18+(f.x-.5)*2.1,tilt=.25+(f.y-.5)*1.2;
const count=trail?56:190;
const points=[];
for(let i=0;i<count;i++){
const j=trail?i*3:i,k=(j+.5)/190,az=j*2.399963,yy=1-2*k,rr=Math.sqrt(Math.max(0,1-yy*yy));
const breathe=1+.09*Math.sin(t*.8+j*.071),shell=.45+.55*Math.sin(j*12.77)**2;
let x=Math.cos(az)*rr*shell*breathe,y=yy*shell*breathe,z=Math.sin(az)*rr*shell*breathe;
x+=.14*Math.sin(t*.7+z*4+j*.12);y+=.10*Math.cos(t*.55+x*4);
let X=x*Math.cos(turn)+z*Math.sin(turn),Z=-x*Math.sin(turn)+z*Math.cos(turn),Y=y*Math.cos(tilt)-Z*Math.sin(tilt);Z=y*Math.sin(tilt)+Z*Math.cos(tilt);
const sc=3.6/(3.6-Z);points.push({x:cx+X*rad*sc*1.5,y:cy+Y*rad*sc,z:Z,j})
}
points.sort((a,b)=>a.z-b.z);
const mix=.2+.8*p.MIX/100;
for(const q of points){const bright=(q.z+1.4)/2.8,sz=(.65+bright*1.7)*(trail?.72:1),fade=.34+.66*Math.sin(q.j*.11+t*.5)**2;
ctx.globalAlpha=a*mix*fade*(.22+.78*bright)*(1-.35*p.DAMP/100);ctx.fillStyle=p.COLOUR>60?'#e7d6ff':'#c3a9ff';ctx.shadowColor='#ad71ff';ctx.shadowBlur=trail?3:12;ctx.beginPath();ctx.arc(q.x,q.y,sz,0,TAU);ctx.fill()}
if(!trail){for(let j=0;j<3;j++){const pts=[];for(let i=0;i<=160;i++){const u=i/160*TAU,ang=j*TAU/3+t*.12;const X=Math.sin(u)*rad*.87,Y=Math.sin(u*2)*rad*.41;pts.push([cx+(X*Math.cos(ang)-Y*Math.sin(ang))*1.12,cy+(X*Math.sin(ang)+Y*Math.cos(ang))*.75])}trace(pts,'#e1caff','#b17dff',.18*mix,1,false,10)}}
ctx.globalAlpha=1;ctx.shadowBlur=0;
}
function drawChorus(w,h,f,a,trail){
const p=f.p,t=f.t,depth=p.DEPTH/100,n=2+Math.floor(p.VOICES/100*4.99),mix=.2+.8*p.MIX/100;
for(let j=0;j<n;j++){
const pts=[],freq=2.1+(f.x-.5)*.8,phase=t+j*(.25+.8*depth),amp=h*(.10+.15*depth);
for(let i=0;i<=220;i++){
const u=i/220,env=.7+.3*Math.sin(u*Math.PI),y=h*.51+(f.y-.5)*h*.12+Math.sin(u*TAU*freq+phase)*amp*env*(.8+.2*Math.cos(t*.4+j));
pts.push([w*(.065+.87*u),y])}
trace(pts,j%2?'#80e7d6':'#cefff0','#28eec1',a*mix*(.45+.45*(1-j/n)),trail?1:1.6,false,trail?5:12)
}
}
function roundedTriangle(cx,cy,rad,angle){
const vertices=Array.from({length:3},(_,i)=>[cx+Math.cos(angle-Math.PI/2+i*TAU/3)*rad,cy+Math.sin(angle-Math.PI/2+i*TAU/3)*rad]);
const pts=[],q=.075;
for(let i=0;i<3;i++){const v=vertices[i],prev=vertices[(i+2)%3],next=vertices[(i+1)%3],a=[v[0]+(prev[0]-v[0])*q,v[1]+(prev[1]-v[1])*q],b=[v[0]+(next[0]-v[0])*q,v[1]+(next[1]-v[1])*q];for(let j=0;j<=10;j++){const t=j/10,k=1-t;pts.push([k*k*a[0]+2*k*t*v[0]+t*t*b[0],k*k*a[1]+2*k*t*v[1]+t*t*b[1]])}}
return pts;
}
function drawPhaser(w,h,f,a,trail){
const p=f.p,t=f.t,d=p.DEPTH/100,fb=p.FEEDBACK/100,mix=.2+.8*p.MIX/100;
const cx=w*.5,cy=h*.51,rad=Math.min(w*.4,h*.385),rotation=t*.46+(f.x-.5)*1.3;
for(let j=0;j<3;j++){
const angle=rotation+(j-1)*d*(.66+.6*Math.sin(t*.65+j*.7+(f.y-.5)*2));
const intensity=(.56+.24*d+.2*fb)*mix*a;
trace(roundedTriangle(cx,cy,rad,angle),'#ffedb9','#ffae28',intensity,trail?1:2.1,true,trail?7:13+fb*8)
}
}
function drawFlanger(w,h,f,a,trail){
const p=f.p,t=f.t,d=p.DEPTH/100,fb=p.FEEDBACK/100,mix=.2+.8*p.MIX/100;
const paths=[[],[]],amp=h*(.09+.18*d),freq=2+(f.x-.5)*.9;
for(let j=0;j<2;j++){for(let i=0;i<=210;i++){const u=i/210,angle=u*TAU*freq+t+j*Math.PI,depth=Math.cos(angle),width=.82+.18*depth,breath=.8+.2*Math.sin(t*.55+u*TAU);paths[j].push([w*(.07+.86*u),h*.51+(f.y-.5)*h*.13+Math.sin(angle)*amp*width*breath,depth])}}
if(!trail){for(let i=6;i<paths[0].length;i+=10){const p1=paths[0][i],p2=paths[1][i];trace([p1,p2],'#80bb49','#63cf2b',a*mix*.18,.7,false,4)}}
for(let j=0;j<2;j++){
const arr=paths[j];for(let i=0;i<arr.length-1;i+=15){const seg=arr.slice(i,Math.min(arr.length,i+16)),front=(seg[0][2]+1)/2;trace(seg,j===0?'#d9ffae':'#a2ef6a','#8aff28',a*mix*(.3+.7*front),trail?.9:1.15+front*.85,false,trail?4:8+fb*8)}
}
}
function drawTremolo(w,h,f,a,trail){
const p=f.p,t=f.t,d=p.DEPTH/100,shape=p.SHAPE/100,stereo=p.STEREO/100,mix=.2+.8*p.MIX/100;
const count=7,steep=1+shape*18;
for(let j=count-1;j>=0;j--){
const z=j/(count-1),persp=1/(1+z*2.4),span=w*.87*persp,cx=w*.5+(f.x-.5)*w*.12*z,cy=h*(.23+.40*persp),amp=h*(.10+.18*d)*persp;
const pts=[];
for(let i=0;i<=230;i++){
const u=i/230,angle=u*TAU*2.5+t-z*(1.15+stereo*2)+(f.y-.5)*.8,v=Math.sin(angle),sq=Math.tanh(steep*v)/Math.tanh(steep),wave=(1-shape)*v+shape*sq;
pts.push([cx-span/2+span*u,cy+wave*amp])
}
trace(pts,j===0?'#fff0c5':'#ffd18a','#ffac30',a*mix*(.35+.65*persp),trail?.8:1+persp*.9,false,trail?5:10+persp*5)
}
}
const painters={dream:drawDream,chorus:drawChorus,phaser:drawPhaser,flanger:drawFlanger,tremolo:drawTremolo};
function drawReel(w,h){
const r=s.r;
ctx.globalAlpha=1;ctx.shadowBlur=0;window.drawGrimissGestureReel(ctx,w,h,r.x,r.y,(r.x+r.y)*3,c.theme[11]);
}
let lastW=0,lastH=0,lastDraw=0,lastSample=0;
function draw(t){
const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
const d=Math.min(2,window.devicePixelRatio||1);
if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}
ctx.setTransform(d,0,0,d,0,0);ctx.globalAlpha=1;ctx.shadowBlur=0;
ctx.fillStyle=c.theme[9];ctx.fillRect(0,0,w,h);
const bg=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,Math.max(w,h)*.6);bg.addColorStop(0,c.theme[11]+'19');bg.addColorStop(.65,c.theme[11]+'05');bg.addColorStop(1,'#00000066');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
ctx.strokeStyle=c.theme[11]+'12';ctx.lineWidth=.6;ctx.beginPath();for(let x=w/16;x<w;x+=w/16){ctx.moveTo(x,0);ctx.lineTo(x,h)}for(let y=h/10;y<h;y+=h/10){ctx.moveTo(0,y);ctx.lineTo(w,y)}ctx.stroke();
const fb=(s.p.FEEDBACK||0)/100;
const persistence=c.id==='phaser'?5+Math.round(fb*11):c.id==='flanger'?5+Math.round(fb*7):c.id==='dream'?10:7;
if(!s.freeze&&s.enabled&&t-lastSample>64){s.history.push(snapshot());while(s.history.length>persistence)s.history.shift();lastSample=t}
const painter=painters[c.id];
for(let i=0;i<s.history.length-1;i++){const a=Math.pow((i+1)/s.history.length,2)*.24;painter(w,h,s.history[i],a,true)}
painter(w,h,snapshot(),1,false);
drawReel(w,h);ctx.globalAlpha=1;ctx.shadowBlur=0;lastW=w;lastH=h;
}
let last=performance.now();
function frame(t){
const dt=Math.min(.04,(t-last)/1000);last=t;if(!host.poll())return;
if(!s.freeze&&s.enabled){const rate=s.p.RATE===undefined?24:s.p.RATE;s.phase+=dt*(.15+rate/100*2.6)*(s.p.SPEED/100+.5)}
const r=s.r;

if(dirty||window.grimissTrailNeedsPaint(cv)||lastW!==cv.clientWidth||lastH!==cv.clientHeight||(!s.freeze&&s.enabled&&t-lastDraw>33)){try{draw(t);}catch(e){if(!window._sfDrawReported){window._sfDrawReported=true;window._sfReportError(e.message||String(e));}}dirty=false;lastDraw=t}
requestAnimationFrame(frame)
}
const host=mountV14Host({root:root,cv,screen,recorder,update:(v,e,on)=>{Object.assign(s.p,v);Object.assign(s.r,e,{y:1-e.y});s.freeze=e.frozen;s.infinite=e.infinite;s.enabled=on;sync();},invalidate:()=>{dirty=true}});requestAnimationFrame(frame);
})();
