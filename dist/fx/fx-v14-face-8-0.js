
(()=>{
const R=document.getElementById('sf5'),$=k=>R.querySelector('#'+k),cl=(v,a=0,b=100)=>Math.max(a,Math.min(b,v)),TAU=Math.PI*2;
const C=[
{id:'filter',name:'Oscillifilter',num:12,rev:4,category:'FILTER',sub:'ANALOGUE FILTER PROCESSOR',field:'FILTER RESPONSE',status:'CRT RESPONSE FIELD',p:{FILTER:25,RESONANCE:80,ATTACK:45,RELEASE:45,MIX:100},x:['FILTER','ATTACK','SOFTEN','NONE'],y:['RESONANCE','RELEASE','MIX','SPEED','NONE'],groups:[['FILTER',2],['ENVELOPE',2],['OUTPUT',1]],theme:['#f6f5ee','#e8e9e3','#d1d5ce','#b9bdb7','#353936','#b9c0ba','#353936','#294744','#c1ffb5','#69ff7e','#a1d99c']},
{id:'cass',name:'Tape Sim',num:13,rev:2,category:'TEXTURE',sub:'MAGNETIC TAPE CHARACTER PROCESSOR',field:'CASSETTE FIELD',status:'MAGNETIC TAPE',p:{SATURATION:0,TONE:50,GAIN:35,COMPRESSION:0,HISS:0,'WOW & FLUTTER':0,MIX:100},x:['HISS','SATURATION','GAIN','SOFTEN','NONE'],y:['WOW & FLUTTER','COMPRESSION','MIX','SPEED','NONE'],groups:[['TAPE CHARACTER',4],['DEGRADATION',2],['OUTPUT',1]],theme:['#343638','#202224','#111315','#505356','#c5c8c8','#424749','#e3e5e5','#021214','#c8fffa','#27f4d6','#74c8bf']},
{id:'comp',name:'Compressor',num:14,rev:2,category:'DYNAMICS',sub:'VINTAGE LEVELLING PROCESSOR',field:'GAIN REDUCTION',status:'OPTICAL LEVELLING',p:{AMOUNT:50,DRIVE:50,MIX:100},x:['AMOUNT','SOFTEN','NONE'],y:['DRIVE','MIX','SPEED','NONE'],groups:[['COMPRESSION',2],['OUTPUT',1]],theme:['#d4d1c6','#b9b7ac','#99978d','#e3e0d4','#a52620','#c9beb0','#a52620','#1a0804','#ff9d4c','#ff4b21','#e69a72']},
{id:'morph',name:'Morphoscope',num:15,rev:2,category:'TEXTURE',sub:'SPECTRAL MORPHING PROCESSOR',field:'GEOMETRIC FIELD',status:'SPECTRAL GEOMETRY',p:{SHIMMER:0,TEXTURE:0,SMOOTH:65,MIX:100},x:['SHIMMER','SMOOTH','SOFTEN','NONE'],y:['TEXTURE','MIX','SPEED','NONE'],groups:[['SPECTRAL MORPHING',3],['OUTPUT',1]],theme:['#d1ccd1','#b9b4bd','#97919e','#e3dfe4','#56365e','#73507d','#f2e2f5','#100718','#f4d6ff','#c06cff','#bd90d0']},
{id:'lofi',name:'Lo-Fi',num:16,rev:1,category:'TEXTURE',sub:'VINTAGE SIGNAL CHARACTER',field:'SIGNAL DEGRADATION',status:'COMPOSITE CHARACTER',p:{AGE:0,'MIC SIM':0,'SPEAKER SIM':0,BITCRUSHER:0,CASSETTE:0,VINYL:0,MIX:100},x:['AGE','MIC SIM','CASSETTE','SOFTEN','NONE'],y:['SPEAKER SIM','BITCRUSHER','VINYL','MIX','SPEED','NONE'],groups:[['SIGNAL CHARACTER',4],['NOISE',2],['OUTPUT',1]],theme:['#353530','#262722','#191b18','#4e5148','#cc9460','#73583e','#f2d2a7','#0a1009','#e3edb7','#b2d572','#b4c297']}
];
const keys=['shell1','shell2','shell3','edge','ink','heading','headingink','screen','light','glow','mid'];
const S=C.map(c=>({p:{...c.p,SOFTEN:0,SPEED:50},axes:{x:c.x[0],y:c.y[0]},r:{x:.5,y:.65,ax:.5,ay:.65,vx:0,vy:0,moving:false},offset:{x:(c.p[c.x[0]]||0)-50,y:(c.p[c.y[0]]||0)-35},infinite:true,freeze:false,on:true,model:'SWEEP',t:0,history:[]}));
let c=C[1],s=S[1],knobs={},dirty=true,drag=null;
const cv=$('scope'),g=cv.getContext('2d'),screen=$('screen');
C.forEach((v,i)=>{const b=document.createElement('button');b.textContent=v.name;b.onclick=()=>load(i);$('tabs').append(b)});
function set(k,v){if(k==='NONE')return;v=Math.round(cl(v,k==='SPEED'?4:0)*10)/10;if(k==='SOFTEN'&&v!==s.p[k]){s.r.ax=s.r.x;s.r.ay=s.r.y}s.p[k]=v;dirty=true}
function anchor(){s.offset.x=(s.p[s.axes.x]||0)-100*s.r.x;s.offset.y=(s.p[s.axes.y]||0)-100*(1-s.r.y)}
function sync(){for(const k in knobs){knobs[k].style.setProperty('--angle',(-135+s.p[k]*2.7)+'deg');knobs[k].setAttribute('aria-valuenow',s.p[k]);knobs[k].title=k+': '+s.p[k].toFixed(1)+'%'}$('soften').value=s.p.SOFTEN;$('speed').value=s.p.SPEED;dirty=true}
function move(x,y){const r=s.r,z=1-s.p.SOFTEN/100;r.x=cl(x,Math.max(0,r.ax-z),Math.min(1,r.ax+z));r.y=cl(y,Math.max(0,r.ay-z),Math.min(1,r.ay+z));set(s.axes.x,100*r.x+s.offset.x);set(s.axes.y,100*(1-r.y)+s.offset.y);sync()}
function axes(){for(const a of ['x','y']){const el=$('a'+a);el.replaceChildren();el.style.gridTemplateColumns=`repeat(${c[a].length},minmax(0,1fr))`;c[a].forEach(k=>{const b=document.createElement('button');b.textContent=k;b.classList.toggle('active',s.axes[a]===k);b.setAttribute('aria-pressed',s.axes[a]===k);b.onclick=()=>{s.axes[a]=k;anchor();axes()};el.append(b)})}}
function toggles(){for(const [id,v] of [['power',s.on],['infinite',s.infinite],['freeze',s.freeze]]){$(id).classList.toggle('active',v);$(id).setAttribute('aria-pressed',v)}$('power').textContent=s.on?'ON':'OFF';R.classList.toggle('off',!s.on)}
function modelUI(){const el=$('models');el.replaceChildren();el.classList.toggle('visible',c.id==='filter');if(c.id!=='filter')return;let h=document.createElement('h3');h.textContent='FILTER MODEL';let row=document.createElement('div');for(const k of ['SCAN','VECTOR','CLIP','SWEEP','LEGACY']){const b=document.createElement('button');b.textContent=k;b.classList.toggle('active',s.model===k);b.onclick=()=>{s.model=k;dirty=true;modelUI()};row.append(b)}el.append(h,row)}
function load(i){c=C[i];s=S[i];drag=null;keys.forEach((k,j)=>R.style.setProperty('--'+k,c.theme[j]));$('unit').className='unit '+c.id;Array.from($('tabs').children).forEach((b,j)=>{b.classList.toggle('selected',i===j);b.setAttribute('aria-pressed',i===j)});$('num').textContent='FX LAB / '+c.num;$('category').textContent=c.category;$('name').textContent=c.name;$('subtitle').textContent=c.sub;$('field').textContent=c.field;$('status').textContent=c.status;$('revision').textContent='REV '+String(c.rev).padStart(2,'0');axes();modelUI();toggles();
const box=$('knobs'),groups=$('groups');box.replaceChildren();groups.replaceChildren();knobs={};const params=Object.keys(c.p);box.style.gridTemplateColumns=`repeat(${params.length},minmax(0,1fr))`;groups.style.gridTemplateColumns=c.groups.map(v=>v[1]+'fr').join(' ');c.groups.forEach(v=>{const b=document.createElement('b');b.textContent=v[0];groups.append(b)});
params.forEach((k,i)=>{const d=document.createElement('div');d.className='dial';const l=document.createElement('label');l.textContent=k;const n=document.createElement('div');n.className='knob';n.tabIndex=0;n.setAttribute('role','slider');n.setAttribute('aria-label',k);n.setAttribute('aria-valuemin',0);n.setAttribute('aria-valuemax',100);for(let j=0;j<11;j++){const tick=document.createElement('div');tick.className='tick';tick.style.transform=`rotate(${-135+j*27}deg)`;n.append(tick)}const cap=document.createElement('div');cap.className='cap';cap.style.setProperty('--capcolor',['#dc211e','#00a447','#1767ed','#f5ce00'][i%4]);if(c.id==='filter'){const centre=document.createElement('div');centre.className='centre';cap.append(centre)}n.append(cap);d.append(l,n);box.append(d);knobs[k]=n;let start=null;const change=v=>{set(k,v);anchor();sync()};n.onpointerdown=e=>{e.preventDefault();n.setPointerCapture(e.pointerId);start={y:e.clientY,v:s.p[k]}};n.onpointermove=e=>{if(start)change(start.v+(start.y-e.clientY)*.65)};n.onpointerup=n.onpointercancel=()=>start=null;n.ondblclick=()=>change(c.p[k]);n.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();change(s.p[k]+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1)*.1)}}});sync()}
$('power').onclick=()=>{s.on=!s.on;toggles();dirty=true};$('infinite').onclick=()=>{s.infinite=!s.infinite;toggles()};$('freeze').onclick=()=>{s.freeze=!s.freeze;toggles();dirty=true};
$('reset').onclick=()=>{recorder.reset();s.r.moving=false;s.r.vx=s.r.vy=0;for(const k of Object.values(s.axes))if(k!=='NONE')set(k,k==='SPEED'?50:k==='SOFTEN'?0:c.p[k]);anchor();sync()};
for(const [id,k] of [['soften','SOFTEN'],['speed','SPEED']])$(id).oninput=()=>{set(k,+$(id).value);anchor();sync()};
function pt(e){return window.grimissMotion.point(e,cv)}
const physics=window.grimissMotion;
load(0);
const recorder=window.mountFxGesture(frameElement._sfBridge,{root:R,screen,color:()=>c.theme[9],rate:()=>s.p.SPEED,position:()=>({x:s.r.x,y:s.r.y}),move,stopMotion:()=>{s.r.moving=false;s.r.vx=s.r.vy=0},clearTrail:()=>window.clearGrimissTrail(cv)});
window.fxGestureRefresh=recorder.refresh;




function trace(pts,a=1,width=1.6,close=false,color=null){if(!pts.length)return;g.beginPath();g.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)g.lineTo(...pts[i]);if(close)g.closePath();g.lineJoin='round';g.lineCap='round';g.shadowColor=c.theme[9];g.strokeStyle=c.theme[9];g.globalAlpha=cl(a*.2,0,1);g.lineWidth=width*4;g.shadowBlur=12;g.stroke();g.globalAlpha=cl(a,0,1);g.strokeStyle=color||c.theme[8];g.lineWidth=width;g.shadowBlur=5;g.stroke();g.globalAlpha=1;g.shadowBlur=0}
function path(fn,n=180){return Array.from({length:n+1},(_,i)=>fn(i/n))}
function grid(w,h){g.strokeStyle=c.id==='filter'?'#142e2b88':c.theme[9]+'20';g.lineWidth=.85;g.beginPath();for(let i=1;i<12;i++){g.moveTo(i*w/12,0);g.lineTo(i*w/12,h)}for(let i=1;i<8;i++){g.moveTo(0,i*h/8);g.lineTo(w,i*h/8)}g.stroke();if(c.id==='filter'){g.strokeStyle='#9fb7a95c';g.beginPath();g.moveTo(w/2,0);g.lineTo(w/2,h);g.moveTo(0,h/2);g.lineTo(w,h/2);for(let i=0;i<60;i++){let x=i*w/60;g.moveTo(x,h/2-2);g.lineTo(x,h/2+2)}for(let i=0;i<40;i++){let y=i*h/40;g.moveTo(w/2-2,y);g.lineTo(w/2+2,y)}g.stroke()}}
function filter(w,h,f,a){const p=f.p,cut=.12+.76*p.FILTER/100,res=p.RESONANCE/100;for(let j=2;j>=0;j--){const pts=path(u=>{const fc=cut+.027*Math.sin(f.t*.8-j*.6)*(1+p.ATTACK/100),d=u-fc,peak=Math.exp(-d*d/(.002+.009*(1-res)))*res*.65;let v=0;if(f.model==='SWEEP')v=.22+.4/(1+Math.exp(d*24))+peak;if(f.model==='SCAN')v=.15+Math.exp(-d*d/.027)*.48+peak;if(f.model==='VECTOR')v=.2+.38/(1+Math.exp(-d*20))+peak;if(f.model==='CLIP')v=.27+.24*Math.abs(Math.tanh(d*12))+peak*.6;if(f.model==='LEGACY')v=.2+.4/(1+Math.exp(d*15))+peak*.5;v+=.025*Math.sin(u*TAU*3+f.t*.7-j*.2)*p.RELEASE/100;return[w*(.05+.9*u),h*(.87-v*.65)]},200);trace(pts,a*(1-j*.27)*(.25+.75*p.MIX/100),j===0?1.8:1)}}
function dense(pts,closed=false){const out=[];for(let i=0;i<pts.length-(closed?0:1);i++){const a=pts[i],b=pts[(i+1)%pts.length],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/3));for(let j=0;j<n;j++)out.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n])}out.push(closed?pts[0]:pts[pts.length-1]);return out}
function rounded(x,y,w,h,r){const pts=[];for(const [cx,cy,start] of [[x+w-r,y+r,-Math.PI/2],[x+w-r,y+h-r,0],[x+r,y+h-r,Math.PI/2],[x+r,y+r,Math.PI]])for(let i=0;i<=16;i++){const a=start+i*Math.PI/32;pts.push([cx+r*Math.cos(a),cy+r*Math.sin(a)])}return dense(pts,true)}
function reelBend(w,h,f){
 const [rx,ry]=window.grimissReelPoint(w,h,f.x,f.y),radius=Math.min(w,h)*.24;
 return (x,y)=>{
   const dx=x-rx,dy=y-ry,dist=Math.hypot(dx,dy);
   if(dist<=.001)return [x,y];
   const k=Math.exp(-dist*dist/(radius*radius))*.20;
   const shift=Math.min(3.2,dist*k);
   return [x+dx/dist*shift,y+dy/dist*shift];
 };
}
function cass(w,h,f,a,trail){
const p=f.p,t=f.t,sat=p.SATURATION/100,flutter=p['WOW & FLUTTER']/100,sc=Math.min(w*.82/300,h*.75/190),cx=w*.5,cy=h*.50,bend=reelBend(w,h,f);
const alpha=a*(.3+.7*p.MIX/100);
function P(x,y){const [X,Y]=bend(cx+x*sc,cy+y*sc);return [X,Y+Math.sin(x*.04+t*3)*flutter*1.6*sc]}
function L(pts,strength=1,width=1.5,close=false){trace(dense(pts,close).map(v=>P(...v)),alpha*strength,width,close)}
const outline=rounded(-150,-95,300,190,13);
L(outline,trail?.55:1,trail?1:2.1+sat*.6,true);
L(rounded(-133,-76,266,122,8),trail?.25:.52,1.2,true);
L(rounded(-110,-48,220,75,25),trail?.32:.82,1.7,true);
L([[-86,94],[-67,58],[67,58],[86,94]],.85,1.6);
for(const x of [-136,136])for(const y of [-81,81])L(path(u=>[x+3.4*Math.cos(u*TAU),y+3.4*Math.sin(u*TAU)],24),.55,1,true);
for(let j=0;j<2;j++){const x=j?68:-68,rad=36+(j?1:-1)*7*Math.sin(t*.04);
for(const rr of [rad,rad-4,17])L(path(u=>[x+rr*Math.cos(u*TAU),-10+rr*Math.sin(u*TAU)],70),rr===17?1:.6,rr===17?1.8:1+sat*1.2,true);
for(let k=0;k<6;k++){const ang=k*TAU/6+t*(j?1.8:1.3)+flutter*.3*Math.sin(t*7);L([[x+7*Math.cos(ang),-10+7*Math.sin(ang)],[x+16*Math.cos(ang),-10+16*Math.sin(ang)]],1,2.3)}
}
L([[-68,-46],[68,-46]],.65,1.4+sat*1.4);
L([[-68,26],[-99,41],[-99,61],[-56,76],[56,76],[99,61],[99,41],[68,26]],.9,1.5+sat*1.8);
if(!trail){
g.fillStyle=c.theme[8];for(let i=0;i<Math.floor(p.HISS*1.6);i++){g.globalAlpha=alpha*.3*(.5+.5*Math.sin(i*9+t*8));g.fillRect(w*(.08+.84*(Math.sin(i*78.23+t*.7)*.5+.5)),h*(.14+.72*(Math.cos(i*13.8+t*1.4)*.5+.5)),1.3,1.3)}g.globalAlpha=1;
for(let j=0;j<2;j++){const level=cl((.35+.4*p.GAIN/100+.2*Math.sin(t*2+j))*(1-p.COMPRESSION/220),0,1);for(let k=0;k<10;k++){g.fillStyle=k/10<level?c.theme[9]:'#173c36';g.fillRect(w*(j?.95:.035),h*.75-k*h*.039,w*.017,h*.023)}}
g.fillStyle=c.theme[8];g.textAlign='center';g.font='bold 8px monospace';g.globalAlpha=.7;const q=P(0,-62);g.fillText('COMPACT CASSETTE',q[0],q[1]);g.globalAlpha=1;
}}
function comp(w,h,f,a,trail){
const p=f.p,t=f.t,amt=p.AMOUNT/100,drive=p.DRIVE/100,gr=cl(Math.abs(f.meter?.reduction??0)/20,0,1);const cx=w*.5,cy=h*.79,r=Math.min(w*.4,h*.64),arc=1.08,alpha=a*(.3+.7*p.MIX/100);
const bend=reelBend(w,h,f);
const ink=(points,alpha,width,closed,color)=>trace(dense(points,closed).map(v=>bend(...v)),alpha,width,closed,color);
const label=(str,x,y)=>g.fillText(str,...bend(x,y));
const pts=rounded(cx-r*1.03,cy-r*1.04,r*2.06,r*1.13,Math.max(4,r*.07));
if(!trail){
ink(pts,alpha*.9,2,true,'#ff9b4b');ink(rounded(cx-r*.95,cy-r*.96,r*1.9,r*.98,Math.max(4,r*.04)),alpha*.35,1,true,'#e94d25');
ink(path(u=>[cx+Math.sin(-arc+u*2*arc)*r*.78,cy-Math.cos(-arc+u*2*arc)*r*.78],100),alpha*.85,1.6,false,'#ffad56');
for(let j=0;j<=30;j++){
const a=-arc+2*arc*j/30,x=Math.sin(a),y=-Math.cos(a),major=j%5===0,hot=j>20;
ink([[cx+x*r*.78,cy+y*r*.78],[cx+x*r*(major?.65:.72),cy+y*r*(major?.65:.72)]],alpha,major?1.8:.8,false,hot?'#ff4a30':'#ffb35b');
if(major){g.fillStyle=hot?'#ff593a':'#ffaf62';g.shadowColor='#ff431d';g.shadowBlur=5;g.textAlign='center';g.font=`bold ${Math.max(9,r*.085)}px monospace`;label(['20','15','10','7','5','3','0'][j/5],cx+x*r*.55,cy+y*r*.55+3);g.shadowBlur=0}
}
g.textAlign='center';g.fillStyle='#ff9951';g.font=`bold ${Math.max(9,r*.09)}px monospace`;g.shadowColor='#ff4b21';g.shadowBlur=6;label('GAIN REDUCTION',cx,cy-r*.88);g.font=`bold ${Math.max(14,r*.16)}px monospace`;label('GR',cx,cy-r*.23);g.shadowBlur=0;
ink(path(u=>[cx+6*Math.cos(u*TAU),cy+6*Math.sin(u*TAU)],36),alpha,1.7,true,'#ff9251');
}
const angle=arc*(1-2*gr);
ink([[cx,cy],[cx+Math.sin(angle)*r*.81,cy-Math.cos(angle)*r*.81]],alpha,trail?1.3:2.3,false,gr>.55?'#ff5931':'#ffc17b');
}
function morph(w,h,f,a,trail){const p=f.p,t=f.t,sh=p.SHIMMER/100,tx=p.TEXTURE/100,sm=p.SMOOTH/100,rad=Math.min(w*.36,h*.34),cx=w*.5+(f.x-.5)*w*.12,cy=h*.51+(f.y-.5)*h*.1;for(let j=0;j<6+(trail?0:4);j++){const phase=j*.1+t*.23,pts=path(u=>{const v=u*TAU,petals=4+Math.floor(tx*5),r=rad*(.66+.23*Math.cos(v*petals+phase)+.1*sh*Math.cos(v*(petals+4)-t)),jitter=(1-sm)*tx*rad*.07*Math.sin(v*41+j);return[cx+(r+jitter)*Math.cos(v+phase)*1.3,cy+(r+jitter)*Math.sin(v+phase)]},260);trace(pts,a*(.35+.5*sh)*(1-j*.06)*(.3+.7*p.MIX/100),trail?.75:1.2,true)}}
function lofi(w,h,f,a,trail){const p=f.p,t=f.t,age=p.AGE/100,mic=p['MIC SIM']/100,sp=p['SPEAKER SIM']/100,bit=p.BITCRUSHER/100,cas=p.CASSETTE/100,vin=p.VINYL/100,mix=.25+.75*p.MIX/100;trace(path(u=>{const v=u*TAU*2.7+t*.85+cas*.45*Math.sin(u*TAU+t*2);let z=Math.sin(v)+mic*.24*Math.sin(v*4.3)+age*.12*Math.sin(v*13+t*3);z=Math.tanh(z*(1+sp*2))/(1+sp*.55);if(bit>.01){const n=4+Math.floor(42*(1-bit));z=Math.round(z*n)/n}z+=cas*.14*Math.sin(u*721+t*9);return[w*(.055+.89*u),h*.51+z*h*.23]},220),a*mix,trail?1:1.8);if(!trail){g.fillStyle=c.theme[8];for(let j=0;j<Math.floor(160*(cas*.65+vin*.35+age*.2));j++){g.globalAlpha=a*.35*(.6+.4*Math.sin(j*21+t*7));g.fillRect(w*(.05+.9*(.5+.5*Math.sin(j*72.3+t*.2))),h*(.1+.8*(.5+.5*Math.cos(j*11.4+t*.6))),1+vin,1)}g.globalAlpha=1;for(let j=0;j<Math.ceil(vin*8);j++){const u=.08+.84*(.5+.5*Math.sin(j*78+t*.25)),amp=h*vin*(.12+.12*Math.sin(t*3+j));trace([[u*w-2,h*.51],[u*w,h*.51-amp],[u*w+3,h*.51]],a*.65,1)}}}
const painters={filter,cass,comp,morph,lofi};
function snap(){return{meter:s.meter,p:{...s.p},t:s.t,x:s.r.x,y:s.r.y,model:s.model}}
function reel(w,h){window.drawGrimissGestureReel(g,w,h,s.r.x,s.r.y,s.r.x*4+s.r.y*3,c.theme[9]);}
let lastW=0,lastH=0,lastSample=0,lastDraw=0,last=performance.now();
function draw(now){const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;const d=Math.min(2,window.devicePixelRatio||1);if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}g.setTransform(d,0,0,d,0,0);g.globalAlpha=1;g.shadowBlur=0;const bg=g.createRadialGradient(w*.45,h*.45,0,w*.5,h*.5,Math.max(w,h)*.7);if(c.id==='filter'){bg.addColorStop(0,'#345653');bg.addColorStop(.7,'#294743');bg.addColorStop(1,'#1b332f')}else{bg.addColorStop(0,c.theme[7]);bg.addColorStop(1,'#050807')}g.fillStyle=bg;g.fillRect(0,0,w,h);if(['filter','lofi'].includes(c.id))grid(w,h);if(!s.freeze&&s.on&&now-lastSample>65){s.history.push(snap());while(s.history.length>(c.id==='filter'?9:7))s.history.shift();lastSample=now}
const fn=painters[c.id];
if(c.id==='comp'){fn(w,h,snap(),1,false);s.history.forEach((f,i)=>fn(w,h,f,Math.pow((i+1)/s.history.length,2)*.12,true))}
else{s.history.forEach((f,i)=>fn(w,h,f,Math.pow((i+1)/s.history.length,2)*(c.id==='cass'?.07:.18),true));fn(w,h,snap(),1,false)}
reel(w,h);lastW=w;lastH=h}
function frame(now){const dt=Math.min(.04,(now-last)/1000);last=now;if(!host.poll())return;if(s.on&&!s.freeze){s.t+=dt*(.4+s.p.SPEED/100*1.6);const r=s.r;}
if(dirty||window.grimissTrailNeedsPaint(cv)||lastW!==cv.clientWidth||lastH!==cv.clientHeight||(s.on&&!s.freeze&&now-lastDraw>40)){try{draw(now);}catch(e){if(!window._sfDrawReported){window._sfDrawReported=true;window._sfReportError(e.message||String(e));}}dirty=false;lastDraw=now}requestAnimationFrame(frame)}
const host=mountV14Host({root:R,cv,screen,recorder,update:(v,e,on,meter)=>{Object.assign(s.p,v);Object.assign(s.r,e,{y:1-e.y});s.freeze=e.frozen;s.infinite=e.infinite;s.on=on;s.model=v.MODEL||s.model;s.meter=meter;sync();},invalidate:()=>{dirty=true}});requestAnimationFrame(frame);
})();
