export function samplerSource(path,code,worklet){
  function replace(a,b){
    if(code.split(a).length!==2)throw Error('Sampler integration changed: '+path);
    code=code.replace(a,()=>b);
  }
  if(path==='src/main.ts'){
    replace('import "./style.css";','');
    code="const sfVisualInterval=(fn,ms)=>setInterval(()=>{if(parent.sfPerformance?.visible('sampler')!==false)fn()},ms);\n"+code.replaceAll('setInterval(','sfVisualInterval(');
    // New projects start with all 16 steps enabled, on all nine lanes.
    // The existing step editor can still clear, randomise or toggle any step.
    code=code.replace(/(steps\s*:\s*Array(?:<boolean>)?\(16\)\.fill\()false(\))/g,'$1true$2');
    code=code.replace(/(b\.className\s*=\s*"seq-step";)/g,'$1 b.classList.toggle("on", lane.steps[j]);');
    code=code.replaceAll('import.meta.env.PROD','false').replaceAll('import.meta.env.BASE_URL','""');
    code+='\nwindow.addEventListener("keydown",e=>{if(e.key==="Escape"&&!document.querySelector("dialog[open]"))parent.sfAudio.leaveSampler()});\ngmcHost.studioPad=async(id,value,key,time)=>{await ready();select(id);if(midiEditor.timeline.armed)await midiEditor.perform(id,value,key,midiEditor.audioTime(time));else await engine.trigger(id,true,value);render();};\ngmcHost.studioRelease=(key,time)=>midiEditor?.release(key,midiEditor.audioTime(time));\nparent.sfAudio.samplerLoaded(gmcHost);';
    replace('!output.setSinkId','true');
    replace('output.setSinkId\n    ?', 'false\n    ?');
  }
  if(path==='src/audio/engine.ts'){
    code=routeEngine(code,JSON.stringify(worklet));
  }
  if(path==='src/v2/song.ts')code=routeSong(code);
  if(path==='src/midi-editor.ts')code=routeMidi(code);
  if(path==='src/audio/input.ts')replace('`\${import.meta.env.BASE_URL}capture.js`',JSON.stringify(worklet));
  return code;
}

// Studio adapter: all instruments share one AudioContext. Sampler pause must
// never suspend the whole desk. Stop just sampler voices and restore its clock.
export function routeEngine(code,worklet){
 const replace=(pattern,value)=>{if(!pattern.test(code))throw Error('Sampler audio integration changed: '+pattern);code=code.replace(pattern,()=>value)};
 replace(/this\.context\s*=\s*new AudioContext\(\);/,'this.context = parent.sfAudio.context();');
 replace(/await (?:this\.context|\(this\.context[^)]*\))\?\.close\(\);/,'/* shared Studio context remains open */');
 replace(/await this\.context\.audioWorklet\.addModule\([^;]+\);/,'await parent.sfAudio.samplerWorklet('+worklet+');');
 replace(/new AudioWorkletNode\(c,\s*"gmc-crusher"\)/,'new parent.AudioWorkletNode(c, "gmc-crusher")');
 replace(/this\.output\.connect\(c\.destination\);|const feed\s*=\s*c\.createMediaStreamDestination\(\);\s*this\.output\.connect\(feed\);\s*parent\.sfAudio\.samplerFeed\(feed\.stream\);/,code.includes('pedalSendDestination')?'if(parent.sfAudio.samplerDryBus && parent.sfAudio.samplerPedalBus){this.output.connect(parent.sfAudio.samplerDryBus());this.pedalSendDestination=parent.sfAudio.samplerPedalBus();}else{this.output.connect(parent.sfAudio.samplerBus());}':'this.output.connect(parent.sfAudio.samplerBus());');
 replace(/if\s*\(this\.status\s*===\s*"paused"\)\s*\{\s*await this\.context\.resume\(\);\s*this\.status\s*=\s*"playing";\s*return;\s*\}/,'if (this.status === "paused") { await this.resumeStudioPause(); return; }');
 replace(/async pause\(\)\s*\{\s*if\s*\(this\.status\s*!==\s*"playing"\)\s*return;\s*await this\.context\.suspend\(\);\s*this\.status\s*=\s*"paused";\s*\}/,`pausedAt = 0;
    async pause() {
        if (this.status !== "playing") return;
        this.pausedAt = this.context.currentTime;
        this.status = "paused";
        for (const p of pads) this.cancel(p.id);
    }
    async resumeStudioPause() {
        if (this.status !== "paused") return 0;
        await this.context.resume();
        const dt = this.context.currentTime - this.pausedAt;
        this.epoch += dt;
        if (Number.isFinite(this.songEnd)) this.songEnd += dt;
        for (const [id, at] of this.origins) this.origins.set(id, at + dt);
        for (const clock of this.overlapClock.values()) clock.time += dt;
        this.sequenceMarks.clear();
        // Recreate loop sources at the paused phase on the next schedule.
        this.status = "playing";
        this.schedule();
        return dt;
    }`);
 code=code.replace(/source\.buffer\s*=\s*([^;]+);\s*source\.buffer\s*=\s*this\.colour\(source\.buffer!?\s*,\s*id\);/g,(_match,buffer)=>'source.buffer = this.colour(('+buffer+'), id);');
 return code.replaceAll('now + 0.12','now + 0.22').replaceAll('now + .12','now + .22').replace('if (origin + n * d < now - 0.1) n = Math.floor((now - origin) / d);','if (origin + n * d < now - 0.1) {parent.sfPerformance?.late();n = Math.floor((now - origin) / d);}');
}
export function routeSong(code){
 return code.replace(/await engine\.context\.resume\(\);\s*engine\.status\s*=\s*"playing";/g,
 'const dt = await engine.resumeStudioPause(); this.started += dt; this.boundary += dt; this.automationStart += dt;')
 .replace(/await engine\.context\.suspend\(\);\s*engine\.status\s*=\s*"paused";/g,'await engine.pause();');
}
export function routeMidi(code){
 return code.replace(/if\s*\(engine\.status\s*===\s*"paused"\)\s*this\.timeline\.play\(\);/g,'if (engine.status === "paused") { await engine.resumeStudioPause(); this.timeline.play(); }')
 .replace(/if\s*\(engine\.context\.state\s*===\s*"suspended"\)\s*await engine\.context\.resume\(\);\s*engine\.status\s*=\s*"playing";/g,'if (engine.status === "paused") await engine.resumeStudioPause(); if (engine.context.state === "suspended") await engine.context.resume(); engine.status = "playing";');
}
