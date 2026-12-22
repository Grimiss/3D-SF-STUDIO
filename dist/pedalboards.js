/* Two shared-control, independent-stereo insert boards, upstream of the desk. */
(() => {
 'use strict';
 const COUNT=6,ids=['pedalA','pedalB'], channels=[[1,2],[3,4]], names=[['SF Poly 12','Sampler'],['MikroSEQ','DSM9']];
 const defaults=[['CHORUS','TAPE SYNTH SIMULATION','MULTI-DELAY','DREAM DATTORRO','FILTOSCILL','FLANGER'],['COMPRESSOR','TAPE SATURATION','MIKROSEQ DELAY','PHASER','SPRING REVERB','LO-FI']];
 const fallbackKeys=['MULTI-DELAY','DELOMETER','MIKROSEQ DELAY','MODULATED HALL','SPRING REVERB','GLOBAL HALL IR','DREAM DATTORRO','CHORUS','PHASER','FLANGER','TREMOLO','FILTOSCILL','TAPE SATURATION','COMPRESSOR','MORPHOSCOPE','TAPE SYNTH SIMULATION','LO-FI'];
 const storage='sf-studio-pedalboards-v1';
 const clone=v=>JSON.parse(JSON.stringify(v));
 const defaultBoard=b=>defaults[b].map(algorithm=>({algorithm,enabled:false,routes:['OFF','OFF'],parameters:{MIX:50}}));
 let state=ids.map((_,b)=>defaultBoard(b)),presets=[{},{}], library, factory, fxWindow, ready=false, host={}, openBoard=-1, loadError='';
 const chains=new Map(),modeOptions=['OFF','L','R','STEREO'];
 // Migrate old four-slot saved boards and presets without changing existing routing.
 function upgrade(b,slots){return defaultBoard(b).map((base,j)=>{
  const s=slots?.[j];return s?{algorithm:fallbackKeys.includes(s.algorithm)?s.algorithm:base.algorithm,enabled:!!s.enabled,routes:[0,1].map(i=>modeOptions.includes(s.routes?.[i])?s.routes[i]:'OFF'),parameters:s.parameters||{MIX:50}}:base
 })}
 try{const saved=JSON.parse(localStorage.getItem(storage));if(saved){for(let b=0;b<2;b++){state[b]=upgrade(b,saved.state?.[b]);for(const [name,slots] of Object.entries(saved.presets?.[b]||{}))Object.defineProperty(presets[b],name,{value:upgrade(b,slots),writable:true,enumerable:true,configurable:true})}}}catch{}
 function persist(){try{localStorage.setItem(storage,JSON.stringify({state,presets}))}catch{}}
 function normalized(s){return library?library.norm(s.algorithm,s.parameters):s.parameters}
 function scalar(ctx,p,v){p.cancelScheduledValues(ctx.currentTime);p.setTargetAtTime(v,ctx.currentTime,.012)}
 function stereo(ctx){const n=ctx.createGain();n.channelCount=2;n.channelCountMode='explicit';n.channelInterpretation='speakers';return n}
 // Each stage keeps the untouched side separate. Only selected sides are fed
 // into DSP and only their processed outputs replace that side. The two
 // instruments never share an audio sum, just a pedal's settings.
 function stage(ctx,input){
  const out=stereo(ctx),direct=stereo(ctx);input.connect(direct).connect(out);
  let graph=null,idleTimer=null,signature='';
  function release(){
   if(!graph)return;const g=graph;graph=null;
   try{input.disconnect(g.split)}catch{}
   for(const n of g.nodes)try{n.disconnect()}catch{}
   try{g.proc?.output.disconnect();g.proc?.dispose()}catch(e){console.warn('Pedal disposal',e)}
  }
  function apply(s,route){
   const active=ready&&s.enabled&&route!=='OFF',params=normalized(s),sig=JSON.stringify([active,s.algorithm,route,params]);
   if(sig===signature)return;signature=sig;clearTimeout(idleTimer);
   if(graph&&graph.algorithm!==s.algorithm){direct.gain.value=1;release()}
   if(active&&!graph){
    const nodes=[],add=n=>(nodes.push(n),n);
    try{
     const split=add(ctx.createChannelSplitter(2)),merged=add(ctx.createChannelMerger(2)),feed=add(ctx.createChannelMerger(2)),processedSplit=add(ctx.createChannelSplitter(2)),activeOut=add(stereo(ctx)),dry=[],to=[],wet=[];
     graph={nodes,split,activeOut,dry,to,wet,algorithm:s.algorithm,proc:null};
     activeOut.gain.value=0;input.connect(split);merged.connect(activeOut).connect(out);
     for(let k=0;k<2;k++){
      dry[k]=add(ctx.createGain());to[k]=add(ctx.createGain());wet[k]=add(ctx.createGain());dry[k].gain.value=1;to[k].gain.value=wet[k].gain.value=0;
      split.connect(dry[k],k);dry[k].connect(merged,0,k);split.connect(to[k],k);to[k].connect(feed,0,k);processedSplit.connect(wet[k],k);wet[k].connect(merged,0,k);
     }
     const proc=graph.proc=factory(ctx,s.algorithm,false,host);feed.connect(proc.input);proc.output.connect(processedSplit);
    }catch(e){console.warn('Pedal DSP creation',e);release();signature=''}
   }
   if(graph){
    try{graph.proc.set(active,params)}catch(e){console.warn('Pedal DSP settings',e);release();signature=''}
   }
   if(graph){
    for(let k=0;k<2;k++){const on=active&&(route==='STEREO'||route===(k?'R':'L'));scalar(ctx,graph.dry[k].gain,on?0:1);scalar(ctx,graph.to[k].gain,on?1:0);scalar(ctx,graph.wet[k].gain,on?1:0)}
    scalar(ctx,graph.activeOut.gain,active?1:0);
   }
   scalar(ctx,direct.gain,active&&graph?0:1);
   if(!active&&graph){const old=graph;idleTimer=setTimeout(()=>{if(graph===old)release()},250)}
  }
  return {out,apply,stats:()=>({active:+!!graph?.proc,nodes:2+(graph?.nodes.length||0)})};
 }
 function insert(ctx,i,input){
  const b=channels.findIndex(c=>c.includes(i));if(b<0)return input;
  const source=stereo(ctx);input.connect(source);let node=source;
  const stages=Array.from({length:COUNT},()=>{const s=stage(ctx,node);node=s.out;return s});
  chains.set(i,{b,k:channels[b].indexOf(i),stages});sync(b);return node
 }
 function sync(b){for(const c of chains.values())if(c.b===b)c.stages.forEach((stage,j)=>stage.apply(state[b][j],state[b][j].routes[c.k]))}
 async function configure(f,L,create){
  fxWindow=f;library=L;factory=create;
  const ctx=audio||bootAudio();
  // Decode the original bundled FX Lab character samples and IR. Loading
  // fails open: no instrument is muted if any FX assets cannot be decoded.
  const paths={age:'Assets/audio/character/Age Noise Loop.wav',hiss:'Assets/audio/character/Tape Hiss Loop.wav',reverb:'Assets/audio/irs/04_ST_Hall_05.wav'};
  let media;try{media=await f.SoundFactoryFXLab.loadAssets(ctx)}catch{}
  if(!media){media={};await Promise.all(Object.entries(paths).map(async ([k,p])=>{try{const r=await fetch(new URL(p,f.document.baseURI));if(!r.ok)throw Error(r.status);media[k]=await ctx.decodeAudioData(await r.arrayBuffer())}catch(e){console.warn('Pedal asset',k,e);loadError='Some FX assets unavailable'}}));}
  host={hallIR:()=>media.reverb,characterAsset:k=>media[k],createLegacyEffect:f.SFFXLegacy.createLegacyEffect};
  ready=true;for(let b=0;b<2;b++){state[b].forEach(s=>s.parameters=normalized(s));sync(b);paint(b)}
  if(openBoard>=0)render(openBoard);
 }
 function change(b){sync(b);persist();paint(b)}
 // Palette and printed artwork inspired by Mike's own GA Audio pedal designs.
 // These are static DSP identity graphics, not gesture recorders or animations.
 const designs={
 'MULTI-DELAY':['MULTI-DELAY','#343b40','#f3a691','#f58e77','dots'],
 'DELOMETER':['DELOMETER','#494538','#f2e7cb','#efbe76','rings'],
 'MIKROSEQ DELAY':['mikroDELAY','#104b50','#e4f6ed','#81e5d7','dual'],
 'MODULATED HALL':['MODhall','#233a64','#eef2ff','#6699ef','hall'],
 'SPRING REVERB':['Spring Reverb','#272928','#eac78d','#f2bd6d','spring'],
 'GLOBAL HALL IR':['GLOBEhall','#925b4b','#f2e1cf','#f3be6c','globe'],
 'DREAM DATTORRO':['Dream Verb','#3c336b','#eee3ff','#d7adff','dream'],
 'CHORUS':['Chorus','#1596a4','#f2fffc','#b1ffff','chorus'],
 'PHASER':['PHASER','#cc872a','#372c1e','#fff0ad','phase'],
 'FLANGER':['FLANGER','#245238','#d3f49e','#b3ed75','flange'],
 'TREMOLO':['Tremolo','#167e72','#dcf9ed','#9cebdd','trem'],
 'FILTOSCILL':['Oscillifilter','#c5d6d5','#374b4c','#5a9c92','filter'],
 'TAPE SATURATION':['Tape Saturation','#784631','#f8e6cc','#edbb81','sat'],
 'COMPRESSOR':['Compressor','#e3d3b3','#79513b','#a25f3e','meter'],
 'MORPHOSCOPE':['Morphoscope','#9881b3','#f8eefc','#e7dafa','morph'],
 'TAPE SYNTH SIMULATION':['Tape Sim','#244d5c','#dbecef','#b2d5db','cass'],
 'LO-FI':['Lo-Fi','#4b533d','#eaf1d5','#b8d77f','lofi']};
 const shortLabel=k=>({'WOW & FLUTTER':'WOW/FLUT','SATURATION':'SAT','COMPRESSION':'COMP','RESONANCE':'RES','FEEDBACK':'F.BACK','MIC SIM':'MIC','SPEAKER SIM':'SPKR','BITCRUSH':'CRUSH','BITCRUSHER':'CRUSH','MODULATION':'MOD'}[k]||k);
 const design=key=>designs[key]||[key,'#40474a','#ededdf','#bbe5ce','dual'];
 const tint=(hex,f)=>'#'+hex.slice(1).match(/../g).map(v=>Math.max(0,Math.min(255,Math.round(parseInt(v,16)*f))).toString(16).padStart(2,'0')).join('');
 function rounded(c,x,y,w,h,r,fill){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill()}
 function text(c,t,x,y,size,ink,align='center',weight='600'){c.font=weight+' '+size+'px Arial,sans-serif';c.fillStyle=ink;c.textAlign=align;c.fillText(t,x,y)}
 function motif(c,kind,ink,w,h){
  c.save();c.scale(w/280,h/132);c.strokeStyle=ink;c.fillStyle=ink;c.lineWidth=2.2;c.lineCap='round';c.lineJoin='round';
  const curve=(fn,n=150)=>{c.beginPath();for(let i=0;i<=n;i++){let p=fn(i/n);i?c.lineTo(...p):c.moveTo(...p)}c.stroke()};
  const wave=(u,f,p=0)=>Math.sin(u*Math.PI*2*f+p);
  const ellipse=(x,y,rx,ry,r=0)=>{c.beginPath();c.ellipse(x,y,rx,ry,r,0,Math.PI*2);c.stroke()};
  if(kind==='dots'){c.globalAlpha=.23;for(let i=0;i<7;i++)curve(u=>[20+i*40,10+u*110]);for(let i=0;i<5;i++)curve(u=>[10+u*260,10+i*27]);c.globalAlpha=1;for(let i=0;i<6;i++){let x=26+i*45,y=65+Math.sin(i*1.9)*36;c.shadowColor=ink;c.shadowBlur=14;c.beginPath();c.arc(x,y,5.5,0,Math.PI*2);c.fill()}c.shadowBlur=0}
  else if(kind==='rings'){for(let i=0;i<9;i++)ellipse(140,32+i*5,25+i*12,6+i*5)}
  else if(kind==='hall'){for(let j=0;j<2;j++)for(let i=0;i<6;i++)ellipse(93+j*85,65,21+i*12,12+i*7)}
  else if(kind==='spring'){for(let j=0;j<3;j++)curve(u=>[9+u*262+4*wave(u,24),23+j*43+9*wave(u,24,.8)],500)}
  else if(kind==='globe'){ellipse(140,66,59,59);for(let i=-2;i<=2;i++){ellipse(140,66,59,Math.max(8,59*Math.cos(i*.48)));ellipse(140,66,Math.max(8,59*Math.cos(i*.48)),59,Math.PI/11)}}
  else if(kind==='dream'){for(let i=0;i<3;i++)ellipse(140,66,65,25,i*Math.PI/3)}
  else if(kind==='phase'){for(let j=0;j<3;j++)curve(u=>{const a=u*Math.PI*2+j*.64,r=49*(.8+.2*Math.cos(a*3));return[140+r*Math.cos(a+j*.64),66+r*Math.sin(a+j*.64)]})}
  else if(kind==='flange'){for(let i=0;i<2;i++)curve(u=>[10+260*u,66+36*wave(u,2,i*Math.PI)]);c.globalAlpha=.35;for(let i=1;i<17;i++){let u=i/17;curve(v=>[10+260*u,66+(v*2-1)*36*wave(u,2)])}}
  else if(kind==='trem'||kind==='chorus'||kind==='dual'||kind==='lofi'||kind==='sat'){const n=kind==='dual'?2:kind==='chorus'?4:kind==='trem'?5:kind==='sat'?3:1;
   for(let j=0;j<n;j++){c.globalAlpha=1-j*.11;curve(u=>[10+260*u,kind==='dual'?35+j*62+18*wave(u,3):66+((kind==='sat'?Math.tanh(2.5*wave(u,1.8,j*.12)):wave(u,kind==='lofi'?1.7:2.2,j*.36))*44*(kind==='trem'?1-j*.13:1))])}}
  else if(kind==='filter'){c.globalAlpha=.24;for(let i=0;i<7;i++)curve(u=>[16+i*41,10+u*110]);for(let i=0;i<5;i++)curve(u=>[10+u*260,10+i*27]);c.globalAlpha=1;curve(u=>[10+u*260,100-48/(1+Math.exp((u-.48)*44))-23*Math.exp(-(((u-.43)/.055)**2))])}
  else if(kind==='meter'){c.beginPath();c.arc(140,118,99,Math.PI*1.15,Math.PI*1.85);c.stroke();for(let j=0;j<11;j++){let a=Math.PI*(1.15+.7*j/10);curve(u=>[140+(88+u*11)*Math.cos(a),118+(88+u*11)*Math.sin(a)]);if(j%2===0)text(c,String(20-j*2),140+116*Math.cos(a),121+116*Math.sin(a),10,ink)}curve(u=>[140-70*u,118-76*u]);text(c,'GAIN REDUCTION',140,92,11,ink)}
  else if(kind==='cass'){rounded(c,63,26,154,82,8,'#00000018');c.strokeRect(63,26,154,82);c.strokeRect(84,42,112,39);for(let i=0;i<2;i++){ellipse(103+i*74,61,17,17);ellipse(103+i*74,61,7,7)}curve(u=>[100+80*u,61]);curve(u=>[63+u*154,108]);curve(u=>[94+u*92,94]);}
  else if(kind==='morph'){for(let j=0;j<8;j++){c.globalAlpha=.25+j*.09;curve(u=>{const a=u*Math.PI*2,r=39+13*Math.cos(a*5+j*.23);return[140+r*1.2*Math.cos(a+j*.045),66+r*Math.sin(a+j*.045)]})}}
  c.restore()
 }
 const columns=n=>n<=3?n:Math.ceil(n/2);
 const paramLayout=s=>{
  const params=Object.entries(normalized(s)),perRow=columns(params.length),gap=276/perRow;
  return params.map(([k,v],i)=>{const row=Math.floor(i/perRow),col=i%perRow,count=Math.min(perRow,params.length-row*perRow);return{k,v,x:150+(col-(count-1)/2)*gap,y:67+row*87}})
 };
 const sub=(a,b)=>a.map((v,i)=>v-b[i]),len=a=>Math.hypot(...a),unit=a=>a.map(v=>v/len(a));
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const ledColour=(s)=>({
  'COMPRESSOR':'#ffc36d','TAPE SATURATION':'#ffb66d','TAPE SYNTH SIMULATION':'#75d9f6','CHORUS':'#70ffff','FILTOSCILL':'#bdfaf0',
  'MULTI-DELAY':'#ff7770','MORPHOSCOPE':'#ecb3ff','DREAM DATTORRO':'#d498ff','FLANGER':'#9dfb68','PHASER':'#ffd36b',
  'LO-FI':'#cbf478','DELOMETER':'#ffd185','GLOBAL HALL IR':'#ffb674','SPRING REVERB':'#ffd068',
  'MODULATED HALL':'#7ba8ff','MIKROSEQ DELAY':'#7af7e5','TREMOLO':'#78ffe1'
 }[s.algorithm]||design(s.algorithm)[3]);
 function placeHardware(h,position,value,ringColor,on){
  h.hidden=!position;for(const {o} of h.parts)o.hidden=h.hidden;if(h.hidden)return;
  h.px=position.x;h.py=position.y;
  const [A,B,C]=h.top.base,U=sub(B,A),V=sub(C,A),u=unit(U),v=unit(V),n=unit(cross(v,u)),
   origin=A.map((x,i)=>x+U[i]*position.x/300+V[i]*position.y/480);
  const a=(value/100*1.5-.75)*Math.PI,cs=Math.cos(a),sn=Math.sin(a);
  for(const {o,pts,tag} of h.parts){
   o.base=pts.map(([x,z,y])=>{if(tag==='pointer'){const x0=x;x=x*cs-z*sn;z=x0*sn+z*cs}return origin.map((q,i)=>q+x*u[i]+z*v[i]+y*n[i])});
   o.p=o.base.map(p=>worldGear(h.top.gear,p,o.tilt,o.supportTier));
   if(tag==='led'){o.c=on?ringColor:'#28332d';o.em=on}
  }
 }
 function updateHardware(unit,s){
  const params=paramLayout(s);
  unit.knobs.forEach((h,i)=>{
   const p=params[i],choices=p&&library?.C[s.algorithm]?.choices?.[p.k];
   const numeric=p&&typeof p.v==='number',value=numeric?p.v:choices?100*choices.indexOf(p.v)/Math.max(1,choices.length-1):0;
   h.key=p?.k;h.value=value;h.choices=choices;placeHardware(h,p&&{x:p.x,y:p.y},value);
  });
  placeHardware(unit.sw,{x:150,y:409},0,ledColour(s),s.enabled);
 }
 function paintFace(face,s){
  const c=face.pic.getContext('2d'),[name,bg,ink,art,kind]=design(s.algorithm),p=normalized(s),params=Object.entries(p);
  const W=300,H=480;c.clearRect(0,0,W,H);const g=c.createLinearGradient(0,0,W,H);g.addColorStop(0,tint(bg,1.12));g.addColorStop(.45,bg);g.addColorStop(1,tint(bg,.86));rounded(c,0,0,W,H,13,g);
  c.strokeStyle='#ffffff30';c.lineWidth=1.3;c.beginPath();c.roundRect(2,2,W-4,H-4,12);c.stroke();
  text(c,'GA AUDIO',W*.48,24,16,ink);text(c,'SF III',272,24,15,ink,'right');
  const rows=params.length>3?2:1;
  for(const {k,v,x,y} of paramLayout(s)){
   const label=shortLabel(k);text(c,label,x,y+39,label.length>10?10:12,ink);
   if(typeof v==='string')text(c,v,x,y+50,9,ink)
  }
  const ya=rows>1?210:137;c.save();c.translate(10,ya);motif(c,kind,art,280,Math.min(145,345-ya));c.restore();
  text(c,name,150,365,name.length>17?26:32,ink,'center','700');
  text(c,'BYPASS / ENGAGE',150,455,14,ink);
  face.revision++;
 }
 // Project the same enclosure centres and widths onto the patch texture.
 const patchScale=1500/(2.06-.065),routeWidth=.230*patchScale;
 const routeCenter=j=>750+(.135+(j-2.5)*.284)*patchScale;
 function paint(b){
  const board=pedalFaces[ids[b]],face=board.matrix,c=face.pic.getContext('2d'),W=1500,H=142;
  rounded(c,0,0,W,H,7,'#171a1c');c.strokeStyle='#494e50';c.lineWidth=2;c.strokeRect(2,2,W-4,H-4);
  text(c,'PEDALBOARD '+(b?'B':'A'),16,23,19,'#e1dfd4','left');text(c,'PATCH BAY',16,43,12,'#8e9c97','left');
  rounded(c,10,57,123,66,5,'#32383a');text(c,'CONFIGURE',71,82,15,'#e6e5db');text(c,'BOARD',71,103,15,'#e6e5db');
  text(c,b?'MIKRO':'POLY',171,57,14,'#c8d6ce');text(c,b?'DSM9':'SAMP',171,107,14,'#c8d6ce');
  state[b].forEach((s,j)=>{
   const textX=routeCenter(j),x=textX-routeWidth/2;
   text(c,'FX '+(j+1),textX,20,16,'#d7dad3');for(let k=0;k<2;k++){
    const r=s.routes[k];rounded(c,x,30+k*50,routeWidth,42,4,r==='OFF'?'#272c2d':'#315540');text(c,r,textX,57+k*50,22,r==='OFF'?'#a1aaa5':'#bcffce')
   }
   const unit=board.pedals[j],bg=design(s.algorithm)[1];
   unit.body.forEach((o,i)=>o.c=tint(bg,i%2?1.12:.69));paintFace(unit.top,s);updateHardware(unit,s)
  });
  face.revision++;geometryRevision++;dirty=true;
 }
 const dialog=document.createElement('dialog');dialog.id='sfPedalDialog';dialog.setAttribute('aria-label','Stereo pedalboard');document.body.append(dialog);
 const css=document.createElement('style');css.textContent=`
 #sfPedalDialog{width:min(1360px,96vw);max-height:92vh;padding:14px;border:1px solid #676b6a;border-radius:8px;background:linear-gradient(155deg,#303336,#181a1b);color:#e5e6e1;box-shadow:0 12px 70px #000b;overflow:auto;font:14px system-ui}
 #sfPedalDialog::backdrop{background:#060809a0}#sfPedalDialog h2{margin:0;font:800 21px system-ui;letter-spacing:.07em}#sfPedalDialog button,#sfPedalDialog select,#sfPedalDialog input{font:inherit;color:inherit}#sfPedalDialog button,#sfPedalDialog select{background:#222628;border:1px solid #606665;border-radius:5px;padding:8px;min-height:34px}
 #sfPedalDialog button{cursor:pointer}#sfPedalDialog button:focus-visible,#sfPedalDialog [role=slider]:focus-visible{outline:2px solid #f1d8a4;outline-offset:3px}
 #sfPedalDialog .pbHeader,#sfPedalDialog .pbPresets{display:flex;align-items:center;gap:8px;flex-wrap:wrap}#sfPedalDialog .pbHeader>div{flex:1}#sfPedalDialog .pbSub{font-size:13px;color:#b9c3c1;margin-top:3px}
 #sfPedalDialog .pbGrid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:13px;grid-auto-rows:1fr;padding:16px 9px 22px;background:#1a1d1e;border:1px solid #404546;border-radius:5px;box-shadow:inset 0 2px 6px #0009}
 #sfPedalDialog .pbPedal{position:relative;background:linear-gradient(145deg,var(--light),var(--pedal) 42%,var(--dark));color:var(--ink);border:1px solid var(--light);border-radius:8px;box-shadow:0 7px 0 var(--side),0 9px 3px #000b,2px 12px 9px #0008,inset 0 0 1px #fff7;display:flex;flex-direction:column;align-items:center;gap:7px;min-width:0;padding:9px 6px 12px;min-height:290px}
 #sfPedalDialog .pbBrand{width:100%;display:flex;justify-content:space-between;align-items:center;font-size:10px;font-weight:700;letter-spacing:.02em;opacity:.95}
 #sfPedalDialog .pbParams{width:100%;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px 1px;align-content:start;min-height:76px}
 #sfPedalDialog .pbParam{display:flex;align-items:center;flex-direction:column;gap:2px;min-width:0;font-size:8px;text-align:center;line-height:1.15;font-weight:650;letter-spacing:-.02em}
 #sfPedalDialog .pbParam b{font-size:8px;max-width:100%;overflow-wrap:anywhere;min-height:14px}#sfPedalDialog .pbParam output{font-size:8px;opacity:.9}
 #sfPedalDialog .pbDial{display:block;width:min(30px,95%);aspect-ratio:1;border:1px solid #272b28;border-radius:50%;background:conic-gradient(from 25deg,#666b67,#b9bdb6 22%,#636963 45%,#202423 70%,#9fa39b 88%,#666b67);box-shadow:0 3px 4px #0008;position:relative;cursor:ns-resize;touch-action:none}
 #sfPedalDialog .pbDial:after{content:'';position:absolute;inset:2px;transform:rotate(var(--angle));background:linear-gradient(#efeddf,#efeddf) center top/2px 42% no-repeat}
 #sfPedalDialog .pbParam select{font-size:9px;width:100%;padding:1px;min-height:24px;color:var(--ink);background:#0002;border-color:#0004}
 #sfPedalDialog .pbArt{width:100%;aspect-ratio:280/132;object-fit:contain;display:block;margin:auto 0 0}#sfPedalDialog .pbName{text-align:center;font-weight:750;font-size:clamp(12px,1.6vw,19px);line-height:1.05;min-height:24px}
 #sfPedalDialog .pbSwitchRow{display:flex;align-items:center;justify-content:center;width:53px;height:53px;border:2px solid #838984;border-radius:50%;background:#29312d;box-shadow:0 3px 5px #0008,inset 0 0 0 3px #353d37;position:relative}
 #sfPedalDialog .pbSwitchRow.on{background:var(--led);box-shadow:0 3px 5px #0008,0 0 10px var(--led)}
 #sfPedalDialog .pbSwitch{border-radius:50%;width:35px;height:35px;min-height:0;background:radial-gradient(circle at 42% 33%,#e0e1d8,#a0a59d 48%,#626863 51%,#c0c3bb 68%,#5f6662 75%);box-shadow:0 4px 0 #515752,0 5px 4px #0009;border:1px solid #3c413f;color:#151c18;font-weight:800;font-size:9px;padding:0;transform:translateY(-2px)}
 #sfPedalDialog .pbSwitch:active{transform:translateY(1px);box-shadow:0 1px 0 #515752}
 #sfPedalDialog .pbBypass{font-size:9px;font-weight:700;letter-spacing:.02em}
 #sfPedalDialog .pbPresets{margin-top:12px}#sfPedalDialog .pbPresets input{min-width:100px;max-width:180px;background:#16191a;border:1px solid #666;padding:8px;border-radius:4px}#sfPedalDialog .pbStatus{font-size:12px;color:#c5cfca}
 @media(max-width:1100px){#sfPedalDialog .pbGrid{grid-template-columns:repeat(3,minmax(0,1fr))}#sfPedalDialog .pbPedal{min-height:275px}#sfPedalDialog .pbDial{width:34px}#sfPedalDialog .pbArt{max-height:95px}}
 @media(max-width:620px){#sfPedalDialog .pbGrid{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;padding:8px 5px 17px}#sfPedalDialog{padding:9px}}
 #sfPedalDialog .pbSlot{display:flex;flex-direction:column;gap:6px;min-width:0}
 #sfPedalDialog .pbSlot>label{display:grid;gap:4px;font-size:11px;min-width:0}
 #sfPedalDialog .pbSlot>label select{box-sizing:border-box;width:100%;min-width:0;font-size:12px;padding:7px 2px}
 #sfPedalDialog .pbRoute{display:flex;align-items:center;justify-content:space-between;font-size:11px;gap:2px}
 #sfPedalDialog .pbRoute button{width:53%;padding:6px 0;font-size:11px;font-weight:bold}
 #sfPedalDialog .pbRoute button.on{background:#315540;color:#bcffce}
 #sfPedalDialog .pbPedal{flex:1;touch-action:none;cursor:grab;user-select:none;}
 #sfPedalDialog .pbDial{box-sizing:border-box;width:min(46px,98%);background:#000;box-shadow:none}
 #sfPedalDialog .pbDial:after{background:linear-gradient(white,white) center top/3px 42% no-repeat}
 #sfPedalDialog .pbSlot.target .pbPedal{outline:3px solid #bcffce;outline-offset:3px}
 #sfPedalDialog .moving{z-index:3;opacity:.82;pointer-events:none}
 @media(max-width:920px){#sfPedalDialog .pbGrid{grid-template-columns:repeat(3,minmax(0,1fr))}}
 @media(min-width:921px){#sfPedalDialog .pbGrid{grid-template-columns:repeat(6,minmax(0,1fr))}}
 @media(max-width:540px){#sfPedalDialog .pbGrid{grid-template-columns:repeat(2,minmax(0,1fr))}}
 `;document.head.append(css);

 function el(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n}
 function btn(text,fn){const n=el('button','',text);n.type='button';n.onclick=fn;return n}
 function select(values,value,fn){const n=el('select');for(const v of values){const o=el('option','',v);o.value=v;n.append(o)}n.value=value;n.onchange=()=>fn(n.value);return n}
 function enableMove(pedal,grid,b,j){
  let drag;
  pedal.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0||e.target.closest('button,select,input,[role=slider]'))return;
   pedal.setPointerCapture(e.pointerId);
   drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  };
  pedal.onpointermove=e=>{
   if(!drag||drag.id!==e.pointerId)return;
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(!drag.active&&Math.hypot(dx,dy)<6)return;
   drag.active=true;pedal.classList.add('moving');
   pedal.style.transform='translate('+dx+'px,'+dy+'px)';
   drag.target?.classList.remove('target');
   drag.target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.pbSlot');
   drag.target?.classList.add('target');
  };
  pedal.onpointerup=pedal.onpointercancel=pedal.onlostpointercapture=e=>{
   if(!drag||drag.id!==e.pointerId)return;
   const to=Array.from(grid.children).indexOf(drag.target);
   drag.target?.classList.remove('target');drag=null;
   pedal.classList.remove('moving');pedal.style.transform='';
   if(e.type!=='pointerup'||to<0||to===j)return;
   const [moved]=state[b].splice(j,1);state[b].splice(to,0,moved);
   change(b);render(b);
  };
 }
 function render(b){
  dialog.replaceChildren();const header=el('div','pbHeader'),h=el('div');
  h.append(el('h2','', 'PEDALBOARD '+(b?'B':'A')),el('div','pbSub',names[b].join(' / ')+' · Stereo inserts before the mixing desk'));
  header.append(h,btn('All bypass',()=>{state[b].forEach(s=>s.enabled=false);change(b);render(b)}),btn('Done',()=>dialog.close()));dialog.append(header);

  header.querySelector('.pbSub').textContent+=' · Drag a pedal body to move it';
  const grid=el('div','pbGrid');
  state[b].forEach((s,j)=>{
   const slot=el('div','pbSlot');grid.append(slot);
   for(let k=0;k<2;k++){
   const n=btn(s.routes[k],()=>{s.routes[k]=modeOptions[(modeOptions.indexOf(s.routes[k])+1)%4];change(b);n.textContent=s.routes[k];n.setAttribute('aria-label',names[b][k]+' FX '+(j+1)+' routing: '+s.routes[k]);n.classList.toggle('on',s.routes[k]!=='OFF')});n.title=names[b][k]+' · OFF / L / R / STEREO';n.setAttribute('aria-label',names[b][k]+' FX '+(j+1)+' routing: '+s.routes[k]);n.classList.toggle('on',s.routes[k]!=='OFF');const route=el('div','pbRoute');route.append(el('span','',names[b][k]),n);slot.append(route)
   }
   {const label=el('label','','FX '+(j+1)),picker=select(library?Object.keys(library.C):fallbackKeys,s.algorithm,v=>{s.algorithm=v;s.parameters=library?library.norm(v,{MIX:50}):{MIX:50};change(b);render(b)});picker.setAttribute('aria-label','FX '+(j+1)+' effect');for(const opt of picker.options)opt.textContent=design(opt.value)[0];label.append(picker);slot.append(label)}
   const [name,bg,ink,art,kind]=design(s.algorithm),pedal=el('section','pbPedal');
   for(const [k,v] of Object.entries({pedal:bg,light:tint(bg,1.15),dark:tint(bg,.88),side:tint(bg,.61),ink,art,led:ledColour(s)}))pedal.style.setProperty('--'+k,v);
   const brand=el('div','pbBrand');brand.append(el('span','','GA AUDIO'),el('span','','SF III'));pedal.append(brand);
   const params=el('div','pbParams'),p=normalized(s);const entries=Object.entries(p);params.style.gridTemplateColumns='repeat('+2*columns(entries.length)+',minmax(0,1fr))';
   for(const [i,[k,v]] of entries.entries()){
    const label=el('div','pbParam');
    label.style.gridColumn=(entries.length>3&&entries.length%2&&i===columns(entries.length)?'2 / ':'')+'span 2';
    if(typeof v==='number'){
     const out=el('output','',Math.round(v)+'%'),dial=el('div','pbDial'),step=k==='FREEZE'?100:1;dial.tabIndex=0;dial.setAttribute('role','slider');dial.setAttribute('aria-label','FX '+(j+1)+' '+k);dial.setAttribute('aria-valuemin','0');dial.setAttribute('aria-valuemax','100');
     const show=value=>{dial.style.setProperty('--angle',(-135+value*2.7)+'deg');dial.setAttribute('aria-valuenow',Math.round(value));out.textContent=Math.round(value)+'%'};
     const set=value=>{value=Math.round(Math.max(0,Math.min(100,value))/step)*step;s.parameters[k]=value;show(value);change(b)};
     show(v);let drag=null;
     dial.onpointerdown=e=>{e.preventDefault();dial.focus();dial.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,v:s.parameters[k]??v}};
     dial.onpointermove=e=>{if(drag?.id===e.pointerId)set(drag.v+(e.clientX-drag.x+drag.y-e.clientY)*.7)};
     dial.onpointerup=dial.onpointercancel=()=>{drag=null};dial.onkeydown=e=>{let d=['ArrowUp','ArrowRight'].includes(e.key)?1:['ArrowDown','ArrowLeft'].includes(e.key)?-1:0;if(d||['Home','End'].includes(e.key)){e.preventDefault();set(e.key==='Home'?0:e.key==='End'?100:(s.parameters[k]??v)+d*step)}};
     label.append(dial,el('b','',shortLabel(k)),out);
    }else if(library?.C[s.algorithm]?.choices?.[k]){const n=select(library.C[s.algorithm].choices[k],v,value=>{s.parameters[k]=value;change(b)});n.setAttribute('aria-label','FX '+(j+1)+' '+k);label.append(n,el('b','',k))}
    params.append(label);
   }
   const artCanvas=el('canvas','pbArt');artCanvas.width=280;artCanvas.height=132;motif(artCanvas.getContext('2d'),kind,art,280,132);artCanvas.setAttribute('aria-hidden','true');
   const row=el('div','pbSwitchRow'+(s.enabled?' on':'')),sw=btn(s.enabled?'ON':'OFF',()=>{s.enabled=!s.enabled;change(b);sw.textContent=s.enabled?'ON':'OFF';sw.setAttribute('aria-pressed',String(s.enabled));row.classList.toggle('on',s.enabled)});sw.className='pbSwitch';sw.setAttribute('aria-label','FX '+(j+1)+' footswitch');sw.setAttribute('aria-pressed',String(s.enabled));row.append(sw);
   pedal.append(params,artCanvas,el('div','pbName',name),row,el('div','pbBypass','BYPASS / ENGAGE'));slot.append(pedal);enableMove(pedal,grid,b,j);
  });dialog.append(grid);
  const bar=el('div','pbPresets'),name=el('input');name.placeholder='Preset name';name.maxLength=50;name.setAttribute('aria-label','Pedalboard preset name');const pick=select(['Select preset',...Object.keys(presets[b])],'Select preset',()=>{});
  bar.append(name,btn('Save preset',()=>{const key=name.value.trim();if(!key||key==='Select preset')return;Object.defineProperty(presets[b],key,{value:clone(state[b]),writable:true,enumerable:true,configurable:true});persist();render(b)}),pick,btn('Recall',()=>{if(Object.hasOwn(presets[b],pick.value)){state[b]=upgrade(b,clone(presets[b][pick.value]));change(b);render(b)}}));dialog.append(bar,el('p','pbStatus',ready?(loadError||'FX Lab DSP ready · OFF leaves the instrument dry; L/R process only that side.'):'FX Lab DSP loading · instruments remain dry.'));
 }
 dialog.addEventListener('close',()=>{openBoard=-1;dirty=true;cv.focus()});
 function open(id){const b=ids.indexOf(id);if(b<0)return;bootAudio();openBoard=b;render(b);if(!dialog.open)dialog.showModal()}
 ids.forEach((_,b)=>paint(b));
 function faceUV(face,x,y){
  const [a,u0,v0]=face.p,sub=(p,q)=>p.map((n,i)=>n-q[i]),dot=(p,q)=>p.reduce((t,n,i)=>t+n*q[i],0),cross=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]];
  const u=sub(u0,a),v=sub(v0,a),n=cross(u,v),r=rayFrom(x,y),den=dot(r,n);if(Math.abs(den)<1e-8)return null;
  const t=dot(sub(a,camera),n)/den;if(t<0)return null;const p=sub(camera.map((n,i)=>n+t*r[i]),a);
  const px=dot(p,u)/dot(u,u),py=dot(p,v)/dot(v,v);return px>=0&&px<=1&&py>=0&&py<=1?[px,py]:null
 }
 function hit(id,x,y){
  const b=ids.indexOf(id);if(currentPanel!==id||b<0||referenceHit(x,y)?.panel!==id)return false;
  const board=pedalFaces[id],uv=faceUV(board.matrix,x,y);
  if(uv){const px=uv[0]*1500,py=uv[1]*142;if(px>=10&&px<=133&&py>=57&&py<=123){open(id);return true}
   for(let j=0;j<COUNT;j++)for(let k=0;k<2;k++)if(Math.abs(px-routeCenter(j))<=routeWidth/2&&py>=30+k*50&&py<=72+k*50){const s=state[b][j];s.routes[k]=modeOptions[(modeOptions.indexOf(s.routes[k])+1)%4];bootAudio();change(b);return true}
  }
  for(let j=0;j<COUNT;j++){const v=faceUV(board.pedals[j].top,x,y);if(v&&Math.hypot(v[0]*300-150,v[1]*480-409)<35){state[b][j].enabled=!state[b][j].enabled;bootAudio();change(b);return true}}
  return false
 }
 function controlAt(x,y){
  const ref=referenceHit(x,y),b=ids.indexOf(ref?.panel);if(b<0||currentPanel!==ids[b])return null;
  let best=null,depth=Infinity;const board=pedalFaces[ids[b]];
  for(let j=0;j<COUNT;j++){
   const p=board.pedals[j],s=state[b][j];
   for(const h of [...p.knobs,p.sw]){
    if(h.hidden)continue;
    const [A,B,C]=h.top.p,U=sub(B,A),V=sub(C,A),n=unit(cross(unit(V),unit(U))),height=h.kind==='switch'?.025:.035;
    const center=A.map((v,i)=>v+U[i]*h.px/300+V[i]*h.py/480+n[i]*height),P=view(center);if(P[2]<.055)continue;
    const q=project(P),radius=Math.max(5,Math.min(27,focal*(h.kind==='switch'?.024:.022)/P[2]));
    if(Math.hypot(x-q[0],y-q[1])<=radius&&P[2]<depth){depth=P[2];best={b,j,kind:h.kind,key:h.key,initial:h.value,choices:h.choices}}
   }
  }return best
 }
 function showPedal(d,v){readout.textContent='FX '+(d.j+1)+' · '+d.key+' · '+(typeof v==='number'?Math.round(v)+'%':v);readout.hidden=false;clearTimeout(readoutTimer);readoutTimer=setTimeout(()=>readout.hidden=true,1200)}
 function dragControl(d,delta){
  const s=state[d.b][d.j],v=Math.max(0,Math.min(100,d.initial+delta*.7)),value=d.choices?d.choices[Math.round(v/100*(d.choices.length-1))]:d.key==='FREEZE'?(v>=50?100:0):Math.round(v);
  if(s.parameters[d.key]!==value){s.parameters[d.key]=value;change(d.b)}showPedal(d,value)
 }
 function tapControl(d){
  const s=state[d.b][d.j];bootAudio();
  if(d.kind==='switch'){s.enabled=!s.enabled;change(d.b);return}
  if(d.choices){const current=normalized(s)[d.key];s.parameters[d.key]=d.choices[(d.choices.indexOf(current)+1)%d.choices.length];change(d.b)}
  else if(d.key==='FREEZE'){s.parameters[d.key]=normalized(s)[d.key]>=50?0:100;change(d.b)}
  showPedal(d,normalized(s)[d.key])
 }
 window.sfPedals={diagnostics:()=>{let active=0,nodes=chains.size;for(const c of chains.values())for(const s of c.stages){const v=s.stats();active+=v.active;nodes+=v.nodes}return {active,nodes}},insert,configure,open,hit,controlAt,dragControl,tapControl};
})();
