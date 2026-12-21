/* Studio-only performance coordination. Never suspend the shared audio clock. */
(() => {
 const rooms={synth:'polyRoom',sampler:'sampleRoom',drums:'drumRoom',microseq:'mikroRoom'};
 let late=0,stalls=0,maxStall=0,last=performance.now(),frameCount=0,drawCount=0,drawMs=0,windowStart=last,backend={};
 const visible=id=>{
  if(document.hidden)return false;
  if(id==='fx')return typeof labFull!=='undefined'&&labFull;
  const room=document.getElementById(rooms[id]);return !!room?.classList.contains('open')&&room.style.visibility!=='hidden';
 };
 const scopeVisible=()=>{
  if(visible('fx'))return true;
  if(document.hidden||typeof studioGraphics==='undefined'||!studioGraphics.ambientAllowed())return false;
  try{return typeof labTexture!=='undefined'&&visiblePanel(labTexture.p.map(view)).length>=3&&labTexture.p.map(view).every(p=>p[2]>.1)&&labTexture.p.map(view).map(project).some(([x,y])=>x>=0&&x<=W&&y>=0&&y<=H)}catch{return false}
 };
 const api={visible,scopeVisible,late(n=1){late+=n},backend(id,name){backend[id]=name},frame(){frameCount++},draw(ms){drawCount++;drawMs+=ms},lookahead(){return .22},reset(){late=stalls=maxStall=0},get audioOnly(){return typeof studioGraphics!=='undefined'&&studioGraphics.quality==='audio'}};
 window.sfPerformance=api;
 const button=document.createElement('button');button.textContent='Performance';button.id='sfPerformanceButton';document.querySelector('.headerActions').append(button);
 const panel=document.createElement('dialog');panel.id='sfPerformanceDialog';panel.innerHTML='<h2>Studio performance</h2><p id="sfPerfReadout">Waiting for measurements…</p><p style="color:#aaa;font-size:13px">Frame time is CPU submission time, not audio CPU. Late events and timer stalls are scheduling indicators, not hardware dropout counts.</p><div style="display:flex;gap:8px"><button id="sfPerfReset">Reset counters</button><button id="sfPerfClose">Close</button></div>';document.body.append(panel);
 button.onclick=()=>panel.showModal();panel.querySelector('#sfPerfClose').onclick=()=>panel.close();panel.querySelector('#sfPerfReset').onclick=()=>api.reset();
 const overlay=document.createElement('section');overlay.id='sfAudioOnly';overlay.hidden=true;overlay.innerHTML='<h2>Audio only</h2><p>Room rendering is paused. Instruments, effects, mixer and MIDI remain active.</p><div></div><button id="sfResumeRoom">Return to 3D Studio</button>';document.body.append(overlay);
 for(const [id,title] of [['synth','SF Poly 12'],['sampler','Sampler'],['microseq','mikroSEQ'],['drums','DSM9'],['pedalA','Pedalboard A'],['pedalB','Pedalboard B'],['fx','FX Lab'],['mix','Mixer'],['master','Mastering'],['hifi','Hi-Fi']]){const b=document.createElement('button');b.textContent=title;b.onclick=()=>id==='hifi'?listenClose(id):openPanel(id);overlay.querySelector('div').append(b)}
 overlay.querySelector('#sfResumeRoom').onclick=()=>{document.getElementById('graphicsQuality').value='basic';document.getElementById('graphicsQuality').dispatchEvent(new Event('change'))};
 api.mode=mode=>{overlay.hidden=mode!=='audio';document.body.classList.toggle('sfAudioOnlyMode',mode==='audio');if(mode==='audio'&&typeof immersive!=='undefined'&&immersive.active)immersive.exit(true)};
 const style=document.createElement('style');style.textContent='#sfPerformanceDialog{background:#202425;color:#e5e5dc;border:1px solid #65726b;border-radius:8px;width:min(460px,90vw);padding:20px}#sfPerfReadout{white-space:pre-line;font:14px/1.65 monospace;color:#a8d1b3}#sfAudioOnly{position:fixed;inset:50% auto auto 50%;transform:translate(-50%,-50%);z-index:3;width:min(590px,90vw);background:#171c1e;color:#e8e8df;border:1px solid #58635f;border-radius:10px;padding:24px;text-align:center;box-shadow:0 12px 50px #000b}#sfAudioOnly[hidden]{display:none}#sfAudioOnly div{display:flex;flex-wrap:wrap;justify-content:center;gap:9px;margin:20px 0}#sfAudioOnly button{min-height:38px}body.sfAudioOnlyMode #glScene,body.sfAudioOnlyMode #scene{visibility:hidden}';document.head.append(style);
 setInterval(()=>{const n=performance.now(),gap=n-last-250;last=n;if(gap>50){stalls++;maxStall=Math.max(maxStall,gap)}
  const elapsed=(n-windowStart)/1000;if(elapsed<1)return;
  const fps=Math.round(frameCount/elapsed),draws=Math.round(drawCount/elapsed),cost=drawCount?Math.round(drawMs/drawCount):0;windowStart=n;frameCount=drawCount=drawMs=0;
  if(!panel.open)return;
  const pedals=window.sfPedals?.diagnostics?.(),rack=typeof labRack!=='undefined'?labRack?.controller?.meter?.():null;
  const ctx=typeof audio!=='undefined'?audio:null,lat=ctx?Math.round(((ctx.baseLatency||0)+(ctx.outputLatency||0))*1000):0;
  panel.querySelector('#sfPerfReadout').textContent=['3D draws: '+draws+'/s · '+cost+' ms/draw','Browser frames: '+fps+'/s','Audio: '+(ctx?.state||'not started')+' · '+(ctx?.sampleRate||0)+' Hz','Output latency estimate: '+lat+' ms','Pedal DSP instances: '+(pedals?.active??0),'Pedal routing nodes: '+(pedals?.nodes??0),'FX Lab processors: '+(rack?.active??0)+' active','Late sequencer events: '+late,'Main-thread timer stalls: '+stalls+' · max '+Math.round(maxStall)+' ms',...Object.entries(backend).map(([k,v])=>k+': '+v)].join('\n');
 },250);
})();
