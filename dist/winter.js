// Seasonal geometry uses the same scene, light controls and gear transforms as the studio.
const winter={
 lights:[],colour:false,playing:false,timer:null,voices:new Set(),
 tag(start){for(let i=start;i<scene.length;i++)scene[i].winter=true},
 visible(o){return (o.mug||o.floorLamp)?look!==6:!o.winter||look===6},
 bead(t,x,y,z,r,col,lit=false){
  const ring=(k,h)=>Array.from({length:8},(_,j)=>map(x+r*k*Math.cos(j*Math.PI/4),y+h*r,z+r*k*Math.sin(j*Math.PI/4),t));
  const a=ring(.69,-.74),b=ring(1,0),d=ring(.69,.74);
  for(let i=0;i<8;i++){const j=(i+1)%8;poly([a[i],a[j],b[j],b[i]],col,lit);poly([b[i],b[j],d[j],d[i]],col,lit)}
  poly(a,col,lit);poly(d,col,lit)
 },
 bulb(x,y,z,tree=false){
  const start=scene.length,r=tree?.021:.033;
  const p=[x,y,z],q=[[r,0,0],[0,0,r],[-r,0,0],[0,0,-r]].map(v=>v.map((a,i)=>a+p[i]));
  for(let j=0;j<4;j++)for(const s of [-1,1])poly([q[j],q[(j+1)%4],[x,y+s*r*1.52,z]],'#ffda83',true);
  this.lights.push({p,tree,parts:scene.slice(start)})
 },
 refresh(){
  this.lights.forEach(({parts},i)=>{const col=this.colour?['#ff4645','#ffdb52','#4aff94','#499aff'][i%4]:'#ffcf72';for(const p of parts)p.c=col});
  geometryRevision++;dirty=true
 },
 snow(t,w,top,depth=.194){
  // Rounded cross sections with separate contours for windblown ridges and overhangs.
  const phase=t[0]*2.33+t[2]*4.7,steps=Math.ceil(w*38);
  const shades=['#c9d6e0','#e4edf3','#f7f9fa','#fffdf7','#f2f6fa','#e3edf4','#c7d7e5','#aebfcf','#99afc2'];
  let last;
  for(let i=0;i<=steps;i++){
   const u=i/steps,x=(u-.5)*(w+.042),q=x*15+phase;
   const edge=Math.sqrt(Math.max(0,1-Math.pow(2*u-1,12)));
   const ridge=.052+.015*Math.sin(q)+.009*Math.cos(q*2.15)+.006*Math.sin(q*3.19);
   const lip=.013+.035*Math.pow(.5+.5*Math.sin(1.59*q+1),3)+.008*Math.cos(q*2.4);
   const front=depth/2+.011+.007*Math.cos(q);
   const row=[[-depth/2,-.008],[-depth*.46,ridge*.56],[-depth*.26,ridge*.91],
    [.006,ridge*1.08],[depth*.32,ridge],[front-.012,ridge*.77],
    [front+.004,ridge*.36],[front+.006,-lip*.48],[front-.004,-lip],[front-.036,-lip*.64]]
    .map(([z,y])=>map(x,top+y*edge,.018+z*edge,t));
   if(last)for(let k=0;k<shades.length;k++)poly([last[k],row[k],row[k+1],last[k+1]],shades[k],true);
   last=row
  }
 },
 room(){
  const start=scene.length;
  for(const s of [-1,1]){
   for(const z of [.76,5.65,7,9])this.snow([s*3.63,2.52,z,-s*Math.PI/2],.80,.55);
   for(const z of [-1.52,9.73])this.snow([s*3.42,1.88,z,-s*(z<0?1:3)*Math.PI/4],.49,1.78)
  }
  for(const x of [-1.65,doorCenter])this.snow([x,3.02,9.91,Math.PI],1.10,.455);
  for(const x of [-1.2,0,1.2])this.snow([x,0,2.6,0],1.12,4.2,2.05);
  // Drooping cable runs stay in front of the side rails and clear the instruments.
  for(const [a,b,n] of [[[3.49,-1.47],[3.49,9.66],5],[[3.49,9.66],[-3.49,9.66],3],[[-3.49,9.66],[-3.49,-1.47],5]]){
   let last;
   for(let j=0;j<=n*10;j++){
    const u=j/(n*10),v=(j%10)/10;
    const p=[a[0]+(b[0]-a[0])*u,4.08-(a[1]===9.66&&b[1]===9.66?.72:1.04)*v*(1-v),a[1]+(b[1]-a[1])*u];
    if(last)strut(I,last,p,.008,'#18241e');
    if(j){box(I,p[0],p[1]-.033,p[2],.037,.068,.037,'#1d2822');this.bulb(p[0],p[1]-.095,p[2])}
    last=p
   }
  }
  this.tag(start)
 },
 tree(X,Z){
  const start=scene.length;
  cyl(I,X,.21,Z,.105,.42,'#65432b');cyl(I,X,.097,Z,.286,.19,'#852c2b');
  cyl(I,X,.176,Z,.294,.035,'#c79855');
  const greens=['#164734','#12402f','#1a5239','#23583e','#0f3628'];
  for(let k=0;k<10;k++){
   const y=.32+k*.221,r=.622-k*.049,n=34;
   const at=(a,h,R)=>[X+R*Math.cos(a),h,Z+R*Math.sin(a)];
   for(let j=0;j<n;j++){
    const a=6.283*j/n+k*1.5,b=a+6.283/n;
    const tip=at((a+b)/2,y-.062-.044*Math.sin(j*13+k),r+.034);
    const top=at(a+.1,y+.49,r*.18);
    poly([top,at(a,y+.052,r*.88),tip],greens[(k+j)%5]);
    poly([top,tip,at(b,y+.052,r*.88)],greens[(j+2)%5]);
    poly([at(a,y+.052,r*.88),at(b,y+.052,r*.88),[X,y+.49,Z]],'#103626')
   }
   const count=21-k*1.55;
   for(let j=0;j<count;j++){
    const a=2*Math.PI*j/count+k*1.53;
    const p=at(a,y+.058+.032*Math.sin(3*a),r+.013);
    this.bulb(...p,true);
    if(j%4===1)this.bead(I,...at(a+.17,y+.115,r-.025),.046,(j+k)%3?'#c83232':'#edb951')
   }
  }
  const star=i=>{const a=i*Math.PI/5,r=i%2?.077:.174;return [X+Math.sin(a)*r,2.82+Math.cos(a)*r,Z]};
  for(let i=0;i<10;i++)poly([[X,2.82,Z-.052],star(i),star(i+1)],i%2?'#ffcd52':'#fff1a1',true);
  this.tag(start)
 },
 table(t){
  const start=scene.length;
  // Crimson wax, gold bands and an evergreen wreath.
  const x=.528,z=.167;
  cyl(t,x,.468,z,.112,.031,'#bc9148');
  for(let i=0;i<14;i++)this.bead(t,x+.089*Math.cos(i*.449),.495,z+.089*Math.sin(i*.449),.032,i%4?'#235636':'#ac2521');
  cyl(t,x,.574,z,.068,.19,'#972329');
  for(const y of [.53,.626,.647])cyl(t,x,y,z,.069,.007,'#e7b052');
  cyl(t,x,.671,z,.066,.007,'#ffe0ab','y',true);
  cyl(t,x,.689,z,.004,.03,'#1b1512');
  for(let j=0;j<10;j++){let v=i=>map(x+.019*Math.cos(i*.628),.711,z+.019*Math.sin(i*.628),t);poly([v(j),v(j+1),map(x+.009,.778,z,t)],j%2?'#ffce57':'#fff6bb',true)}
  this.candle=map(x,.721,z,t);
  // A leather handle with five polished brass bells.
  box(t,-.024,.481,-.206,.148,.038,.074,'#853025');
  for(const s of [-1,1])box(t,s*.061-.024,.503,-.206,.015,.01,.078,'#eeca82');
  cord(t,u=>[-.018+Math.cos(Math.PI*u)*.141,.51,-.198+Math.sin(Math.PI*u)*.144],.016,'#962d22');
  for(let j=0;j<5;j++){
   const u=-.018+Math.cos(j*Math.PI/4)*.141,v=-.198+Math.sin(j*Math.PI/4)*.144;
   this.bead(t,u,.518,v,.057,'#d59b37');
   cyl(t,u,.517,v,.059,.009,'#ffe095');
   cyl(t,u,.562,v,.034,.005,'#f5c364');
   for(const a of [-1,1]){
    box(t,u,.567,v,a===1?.061:.006,.004,a===1?.006:.061,'#452d16');
    cyl(t,u+a*.026,.57,v,.007,.004,'#271d11')
   }
   this.bead(t,u-.018,.566,v+.016,.008,'#fff5b4',true)
  }
  listenZone(t,6,-.018,.567,-.125,.43,.305,true);
  listenZone(t,6,-.018,.521,-.249,.43,.16);
  this.tag(start)
 },
 scene(on){
  for(const o of this.phones){
   o.home??=o.base;
   o.base=on?o.home.map(([x,y,z])=>[x-.12,y+.01,z]):o.home;
   o.p=o.base.map(p=>worldGear(o.gear,p))
  }
  document.getElementById("lightControls").children[5].style.display=on?"none":"";
  document.getElementById('fairyRow').hidden=!on;
  if(!on){this.stop();document.getElementById('sleigh').hidden=true}
  this.refresh();updateInstrumentNav()
 },
 glow(){
  if(look!==6)return;
  ctx.save();ctx.globalCompositeOperation='lighter';
  const halo=(p,col,r)=>{
   const q=view(p);if(q[2]<.4)return;
   const [x,y]=project(q),size=r*focal/q[2];if(x<-size||x>W+size||y<-size||y>H+size)return;
   const g=ctx.createRadialGradient(x,y,0,x,y,size);g.addColorStop(0,col+'ad');g.addColorStop(.31,col+'42');g.addColorStop(1,col+'00');ctx.fillStyle=g;ctx.fillRect(x-size,y-size,size*2,size*2)
  };
  const unit=gear.find(g=>g.id==='tree'),{x:tx,z:tz}=unit;
  for(const {p:origin,tree,parts} of this.lights){
   const p=tree?worldGear(unit,origin):origin;
   if(tree&&(camera[0]-tx)*(p[0]-tx)+(camera[2]-tz)*(p[2]-tz)<0)continue;
   halo(p,parts[0].c,tree?.088:.15)
  }
  halo(worldGear(gear.find(g=>g.id==='coffee'),this.candle),'#ff952e',.17);
  ctx.restore()
 }
};
function winterPoster(c,o){
 const k=o.txt==='SILKEN STRINGS'?0:o.txt==='CHORUS WARMTH'?1:2;
 const w=k===2?512:1100;
 c.save();c.scale(512/w,1);
 const paper=['#103748','#842b32','#103c35'][k],snow='#fff0ce',gold='#e8b465';
 const disk=(x,y,r,s)=>{c.fillStyle=s;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
 const shape=(s,...pts)=>{c.fillStyle=s;c.beginPath();for(const a of pts)c.lineTo(...a);c.closePath();c.fill()};
 const fir=(x,y,h,s)=>{for(let j=0;j<3;j++){const v=y-h+j*h*.23,d=h*(.19+j*.052);shape(s,[x,v],[x-d,v+h*.52],[x+d,v+h*.52])}};
 c.fillStyle=paper;c.fillRect(0,0,w,640);c.strokeStyle=gold;c.lineWidth=4;c.strokeRect(21,21,w-42,598);
 for(let i=0;i<110;i++)disk(32+((i*379)% (w-64)),40+((i*73)%375),i%4+1,snow);
 if(!k){
  disk(765,213,122,gold);
  for(let i=0;i<7;i++){const x=i*188;shape('#377583',[x-230,450],[x,140+i%3*46],[x+200,450]);shape(snow,[x-61,223+i%3*46],[x,140+i%3*46],[x+65,237+i%3*46],[x,208+i%3*46])}
  c.fillStyle=snow;c.fillRect(0,416,w,46);
  for(let i=0;i<14;i++)fir(52+77*i,455,96+47*(i%4),paper)
 }else if(k===1){
  for(let i=0;i<5;i++){
   let x=170+i*190,y=160+123*(i%2);c.fillStyle=gold;c.fillRect(x-3,23,6,y-72);c.fillRect(x-18,y-92,36,32);
   disk(x,y,82,snow);disk(x,y,72,i%2?gold:'#174f43');
   for(let j=0;j<8;j++){c.save();c.translate(x,y);c.rotate(j*Math.PI/4);c.fillStyle=snow;c.fillRect(-3,-59,6,60);shape(snow,[0,-33],[-14,-48],[0,-25],[14,-48]);c.restore()}
  }
 }else{
  disk(256,246,188,gold);fir(256,457,343,paper);
  for(let i=0;i<24;i++)disk(256+Math.sin(i*12.23)*(.8+i*3),185+10*i,6,i%2?snow:'#de5343');
  for(let i=0;i<5;i++){c.save();c.translate(256,110);c.rotate(i*2*Math.PI/5);shape(snow,[0,-42],[-12,8],[12,8]);c.restore()}
 }
 c.fillStyle=paper;c.fillRect(0,460,w,180);c.strokeStyle=gold;c.strokeRect(21,21,w-42,598);
 c.fillStyle=snow;c.textAlign='center';c.textBaseline='middle';c.font=k===2?'bold 49px Arial':'bold 62px Georgia';c.fillText(['Silent Night','Deck the Halls','CHRISTMAS TREE'][k],w/2,519,w-75);
 c.font='bold 19px monospace';c.fillStyle=gold;c.fillText('G R I M I S S   /   N O Ë L',w/2,584);c.restore()
}
Object.assign(winter,{
 patterns:[[1,0,.5,0,.8,0,.52,0],[1,.42,.65,.41,.82,.39,.65,.46],[1,0,.5,.75,0,.45,.9,0,.55,.72,0,.5],[1,0,0,.72,0,0,.75,0],[1,.55,.42,0,.85,0,.43,.65,1,0,.55,0,.84,.42,.63,0]],
 // Short, independently detuned strikes excite inharmonic brass modes.
 sample(a){
  const sr=a.sampleRate,b=a.createBuffer(1,Math.ceil(sr*.47),sr),data=b.getChannelData(0);
  for(let n=0;n<11;n++){
   const start=Math.floor(sr*(n*.006+Math.random()*.01)),pitch=.81+Math.random()*.39;
   for(const [f,d,level] of [[1083,.061,.46],[1793,.093,.65],[2567,.10,.65],[3689,.075,.42],[5170,.051,.34],[7714,.027,.19]]){
    const freq=f*pitch*6.283185/sr,decay=Math.exp(-1/(d*sr));let env=level;
    for(let i=start;i<data.length;i++){data[i]+=env*Math.sin(freq*(i-start));env*=decay}
   }
   for(let i=0;i<sr*.026;i++)data[start+i]+=(Math.random()-.5)*Math.exp(-i/(sr*.006))
  }
  let peak=0;for(const v of data)peak=Math.max(peak,Math.abs(v));
  for(let i=0;i<data.length;i++)data[i]*=.69/peak;
  return b
 },
 tick(){
  const p=this.patterns[+this.pattern.value],beat=60/+this.speed.value;
  if(this.next<audio.currentTime)this.next=audio.currentTime+.008;
  while(this.next<audio.currentTime+.11){
   const strength=p[this.step%p.length];
   if(strength){
    const src=audio.createBufferSource(),gain=audio.createGain();
    src.buffer=this.samples[Math.floor(Math.random()*this.samples.length)];
    src.playbackRate.value=.945+Math.random()*.11;gain.gain.value=strength*(.9+.1*Math.random());
    src.connect(gain).connect(this.bus);this.voices.add(src);
    src.onended=()=>{this.voices.delete(src);src.disconnect();gain.disconnect()};
    src.start(this.next+Math.random()*.006)
   }
   this.next+=beat*4/p.length;this.step++
  }
 },
 play(){
  const a=bootAudio();
  if(!this.bus){
   this.bus=a.createGain();this.bus.connect(strips[6].tone);
   this.samples=Array.from({length:5},()=>this.sample(a))
  }
  this.bus.gain.cancelScheduledValues(a.currentTime);this.bus.gain.value=this.volume.value/100;this.step=0;this.next=a.currentTime+.01;
  this.playing=true;this.toggle.textContent='Stop';this.tick();this.timer=setInterval(()=>this.tick(),30)
 },
 stop(){
  clearInterval(this.timer);this.playing=false;
  if(this.bus){
   this.bus.gain.cancelScheduledValues(audio.currentTime);
   this.bus.gain.setTargetAtTime(0,audio.currentTime,.004)
  }
  for(const src of this.voices)try{src.stop(audio.currentTime+.022)}catch{}
  this.toggle.textContent='Play'
 },
 open(){
  document.getElementById('listen').hidden=true;
  document.getElementById('sleigh').hidden=false;
  if(!this.playing)this.play()
 },
 init(){
  const el=id=>document.getElementById(id);
  this.pattern=el('bellPattern');this.volume=el('bellVolume');this.speed=el('bellSpeed');this.toggle=el('bellPlay');
  this.toggle.onclick=()=>this.playing?this.stop():this.play();
  this.pattern.onchange=()=>{this.step=0};
  this.volume.oninput=()=>{el('bellVolText').textContent=this.volume.value+'%';if(this.bus)this.bus.gain.setTargetAtTime(this.volume.value/100,audio.currentTime,.015)};
  this.speed.oninput=()=>el('bellSpeedText').textContent=this.speed.value+' BPM';
  el('bellClose').onclick=()=>el('sleigh').hidden=true;
  const mode=el('fairyMode');
  try{mode.value=localStorage.getItem('sf-fairy')==='four'?'four':'amber'}catch{}
  this.colour=mode.value==='four';
  mode.onchange=()=>{this.colour=mode.value==='four';this.refresh();try{localStorage.setItem('sf-fairy',mode.value)}catch{}};
  el('polyReset').addEventListener('click',()=>this.stop());
  el('saveExit').addEventListener('click',()=>this.stop())
 }
});
