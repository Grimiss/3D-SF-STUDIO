import { defaults, clampParam, initialMusic } from "../parameters.js?v=20261201-final-hold";
import { Envelope, Model, Effects, midiHz, TAU, clamp } from "./dsp.js?v=20261201-final-hold";
class Voice {
  constructor(sr, i) {
    this.index = i;
    this.models = [0, 1, 2].map((k) => new Model(sr, i, k));
    this.amp = new Envelope(sr);
    this.env = new Envelope(sr);
    this.owner = null;
    this.kind = 0;
    this.note = 60;
    this.velocity = 1;
    this.born = 0;
    this.down = false;
    this.fade = 1;
    this.tailL = 0;
    this.tailR = 0;
    this.lastL = 0;
    this.lastR = 0;
  }
  on(owner, note, velocity, frame, kind = 0) {
    this.kind = kind;
    this.tailL = this.lastL;
    this.tailR = this.lastR;
    this.fade = 0;
    this.owner = owner;
    this.note = note;
    this.velocity = velocity;
    this.born = frame;
    this.down = true;
    this.amp.on();
    this.env.on();
    // Fresh note inherits the hardware card's current drift. Only a tiny
    // transient is added, then naturally settles without a tuning jump.
    for (const model of this.models) model.ageNoteTransient = model.agePitch * 0.4;
  }
  off() {
    this.down = false;
    this.amp.off();
    this.env.off();
  }
}
export class SynthEngine {
  constructor(sr = 48000) {
    this.sr = sr;
    this.frame = 0;
    this.p = { ...defaults };
    this.target = { ...defaults };
    this.keys = Object.keys(defaults);
    this.smooth = 1 - Math.exp(-8 / (sr * 0.012));
    this.voices = Array.from({ length: 12 }, (_, i) => new Voice(sr, i));
    this.fx = new Effects(sr);
    this.events = [];
    this.held = new Map();
    this.latched = new Map();
    this.sustain = false;
    this.lfoPhase = 0;
    this.lfoHold = 0;
    this.lfoHoldReady = false;
    this.seed = 1234567;
    this.music = initialMusic();
    this.arpIndex = 0;
    this.nextArp = 0;
    this.arpOwner = null;
    this.arpGateEnd = 0;
    this.arpStep = 0;
    this.arpWalkIndex = 0;
    this.arpSyncUntil = 0;
    this.arpVisualTick = 0;
    this.arpVisualPosition = 0;
    this.arpVisualCount = 0;
    this.seqPlaying = false;
    this.seqIndex = 0;
    this.seqCount = 0;
    this.nextSeq = 0;
    this.seqOwner = null;
    this.autoPlaying = false;
    this.autoRecording = false;
    this.autoStart = 0;
    this.recordStart = 0;
    this.autoPosition = 0;
    this.autoLast = 0;
    this.autoTouched = new Set();
    this.left = 0;
    this.right = 0;
    this.steals = 0;
    this.serial = 0;
    this.autoTracks = new Map();
    this.morphLanes = new Map();
    this.autoClipTracks = new Map();
    this.tracksDirty = true;
    this.recordWasPlaying = false;
    this.autoBaseline = {};
    this.voiceCursor = [0, 0, 0];
  }
  now() {
    return this.frame / this.sr;
  }
  schedule(event) {
    const at = Number.isFinite(event.at)
      ? Math.max(this.now(), event.at)
      : this.now();
    this.events.push({ ...event, frame: Math.round(at * this.sr) });
    this.events.sort((a, b) => a.frame - b.frame);
  }
  param(k, v, record = true) {
    v = clampParam(k, v);
    if (v === undefined) return;
    const before = this.target[k];
    this.target[k] = v;
    if (k === "arpRate") this.music.arp.rate = v;
    if (k.startsWith("seqStep"))
      this.music.seq.steps[+k.slice(7)] = Math.round(v);
    if (record && this.autoRecording && k !== "autoSpeed" && k !== "autoMorph") {
      const t = this.autoPlaying
        ? this.autoPosition
        : (this.frame - this.recordStart) / this.sr;
      if (t > 0 && !this.music.automation.events.some((e) => e.k === k))
        this.music.automation.events.push({
          t: 0,
          k,
          v: this.autoBaseline[k] ?? before,
          order: this.serial++,
        });
      this.music.automation.events.push({ t, k, v, order: this.serial++ });
      this.tracksDirty = true;
      this.autoTouched.add(k);
    }
  }
  enabledKinds() {
    return [this.target.enableP5, this.target.enableP6, this.target.enableJuno]
      .map((on, kind) => on >= 0.5 ? kind : -1).filter(k => k >= 0);
  }
  noteOn(owner, note, velocity = 1) {
    if (!Number.isFinite(note) || !Number.isFinite(velocity)) return null;
    note = clamp(note, 0, 127);
    const kinds = this.enabledKinds();
    if (!kinds.length) return null;
    const mode = Math.round(this.target.voiceMode);
    if (mode < 2) for (const v of this.voices) if (v.down) v.off();
    const size = 12 / kinds.length;
    let last = null;
    for (let group = 0; group < kinds.length; group++) {
      const pool = this.voices.slice(group * size, (group + 1) * size);
      const choices = mode === 1 ? pool : [pool.find(v => !v.amp.stage) ||
        pool.filter(v => !v.down).sort((a,b) => a.amp.value-b.amp.value)[0] ||
        pool.reduce((a,b) => a.born < b.born ? a : b)];
      for (const v of choices) {
        if (v.amp.stage) this.steals++;
        v.on(owner, note, clamp(velocity, 0, 1), this.frame, kinds[group]);
        last = v;
      }
    }
    return last;
  }
  noteOff(owner) {
    for (const v of this.voices)
      if (v.owner === owner) {
        if (this.sustain && owner.startsWith("input:")) v.down = false;
        else v.off();
      }
  }
  releaseSource(prefix) {
    for (const v of this.voices) if (v.owner?.startsWith(prefix)) v.off();
  }
  stopAutomation() {
    if (this.autoRecording) {
      this.music.automation.duration = Math.max(
        this.music.automation.duration,
        this.recordWasPlaying ? 0 : (this.frame - this.recordStart) / this.sr,
        0.02,
      );
      this.music.automation.events.sort(
        (a, b) => a.t - b.t || (a.order || 0) - (b.order || 0),
      );
    }
    this.autoRecording = false;
    this.autoPlaying = false;
    this.autoTouched.clear();
    this.morphLanes.clear();
    this.tracksDirty = true;
  }
  panic() {
    for (const v of this.voices) {
      v.off();
      v.amp.value = 0;
      v.amp.stage = 0;
      v.env.stage = 0;
      v.lastL = v.lastR = v.tailL = v.tailR = 0;
    }
    this.events = [];
    this.held.clear();
    this.latched.clear();
    this.sustain = false;
    this.seqPlaying = false;
    this.arpOwner = this.seqOwner = null;
    this.lfoPhase = 0;
    this.lfoHold = 0;
    this.lfoHoldReady = false;
    this.fx.clear();
    for (const v of this.voices)
      for (const m of v.models) {
        for (const f of m.filters) {
          if (f.z) f.z.fill(0);
          f.s1=f.s2=f.feedback=0;
          f.hp=f.lp=f.bp=f.low=f.band=0;
          f.g=f.G=f.hpG=0;f.hz=-1;
          if(f.buffer)f.buffer.fill(0);
          f.pos=f.delay=f.damped=f.oscPhase=f.oscLevel=0;
        }
        m.filterFade=0;
        m.hpIn = m.hpOut = 0;
      }
  }
  handle(e) {
    switch (e.type) {
      case "param":
        this.param(e.k, e.v);
        break;
      case "on": {
        if (!Number.isFinite(e.note)) break;
        const id = "input:" + e.id;
        this.noteOff(id);
        this.held.set(id, e.note);
        if (this.music.arp.on) {
          // Keyboard HOLD owns note latching; ARP reads the held note map.
          this.latched.set(id, e.note);
        } else this.noteOn(id, e.note, e.velocity);
        break;
      }
      case "off": {
        const id = "input:" + e.id;
        this.held.delete(id);
        this.latched.delete(id);
        this.noteOff(id);
        break;
      }
      case "sustain":
        this.sustain = !!e.on;
        if (!e.on) for (const v of this.voices) if (!v.down) v.off();
        break;
      case "panic":
        this.panic();
        this.stopAutomation();
        break;
      case "syncPulse":
        if(Number.isFinite(e.bpm) && e.bpm>=15 && e.bpm<=300){
          const reset=e.reset || this.frame>=this.arpSyncUntil;
          this.param("arpRate",e.bpm/15,false);
          this.arpSyncUntil=this.frame+Math.round(this.sr*2.5);
          if(reset){this.nextArp=this.frame+Math.round(this.sr*Math.max(0,Math.min(.5,e.delay||0)));this.arpStep=0;}
        }
        break;
      case "syncStop":
        this.arpSyncUntil=0;
        this.releaseSource("arp:");this.arpOwner=null;
        break;
      case "arp": {
        const before = this.music.arp.on;
        Object.assign(this.music.arp, e.value);
        this.music.arp.hold=false; // legacy patches cannot re-enable hidden ARP HOLD
        if (e.value.rate !== undefined) this.param("arpRate", e.value.rate);
        this.latched = new Map(this.held);
        if(e.value.clock!==undefined && e.value.clock!=="midi")this.arpSyncUntil=0;
        if (before !== this.music.arp.on || e.value.clock !== undefined) {
          if (this.music.arp.on) this.latched = new Map(this.held);
          this.releaseSource("input:");
          this.releaseSource("arp:");
          this.nextArp = this.frame;
          this.arpIndex = 0;
          this.arpStep = 0;
          this.arpGateEnd = 0;
          if (!this.music.arp.on)
            for (const [id, n] of this.held) this.noteOn(id, n);
        }
        break;
      }
      case "seq":
        Object.assign(this.music.seq, e.value);
        if (e.value.steps)
          e.value.steps.forEach((v, i) => {
            if (i < 16 && v !== this.target["seqStep" + i])
              this.param("seqStep" + i, v);
          });
        break;
      case "seqPlay":
        this.seqPlaying = true;
        this.nextSeq = this.frame;
        break;
      case "seqPause":
        this.seqPlaying = false;
        this.releaseSource("seq:");
        break;
      case "seqStop":
        this.seqPlaying = false;
        this.seqCount = 0;
        this.seqIndex = 0;
        this.releaseSource("seq:");
        break;
      case "autoRec":
        if (this.autoRecording) {
          this.stopAutomation();
          break;
        }
        if (!this.music.automation.overdub) {
          this.autoPlaying = false;
          this.music.automation.events = [];
          this.music.automation.duration = 0;
          this.music.automation.clips = [];
        }
        this.autoBaseline = { ...this.target };
        this.recordWasPlaying = this.autoPlaying;
        this.autoTouched.clear();
        this.autoRecording = true;
        this.recordStart = this.frame;
        this.tracksDirty = true;
        break;
      case "autoPlay":
        this.stopAutomation();
        this.autoPlaying = true;
        this.autoStart = this.frame;
        this.autoPosition = this.music.automation.loop && this.music.automation.loopEnd > this.music.automation.loopStart ? this.music.automation.loopStart : 0;
        this.autoLast = this.frame;
        this.morphLanes.clear();
        break;
      case "autoStop":
        this.stopAutomation();
        break;
      case "autoOptions":
        Object.assign(this.music.automation, e.value);
        break;
      case "autoEdit":
        // Clip edits are committed at once on the audio thread, without
        // resetting held notes or disrupting the current synth patch.
        this.music.automation.clips = Array.isArray(e.value?.clips)
          ? JSON.parse(JSON.stringify(e.value.clips)) : [];
        this.music.automation.duration = Math.max(.02,Number(e.value?.duration)||.02);
        this.music.automation.loopStart = Math.max(0,Number(e.value?.loopStart)||0);
        this.music.automation.loopEnd = Math.min(this.music.automation.duration,Number(e.value?.loopEnd)||0);
        if(e.value?.loop!==undefined)this.music.automation.loop=!!e.value.loop;
        this.tracksDirty=true;
        this.morphLanes.clear();
        break;
      case "autoClear":
        this.stopAutomation();
        this.music.automation.events = [];
        this.music.automation.clips = [];
        this.music.automation.duration = 0;
        this.tracksDirty = true;
        break;
      case "patch":
        this.panic();
        this.stopAutomation();
        for (const k of this.keys)
          this.param(k, e.patch.params?.[k] ?? defaults[k], false);
        this.music = initialMusic();
        for (const k of ["arp", "seq", "automation"])
          Object.assign(
            this.music[k],
            JSON.parse(JSON.stringify(e.patch[k] || {})),
          );
        this.music.arp.hold=false;
        this.param("arpRate", this.music.arp.rate, false);
        this.music.seq.steps.forEach((v, i) =>
          this.param("seqStep" + i, v, false),
        );
        this.tracksDirty = true;
        this.morphLanes.clear();
        this.serial = this.music.automation.events.reduce(
          (n, e) => Math.max(n, (e.order || 0) + 1),
          0,
        );
        break;
    }
  }
  random() {
    let x = this.seed;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.seed = x;
    return (x >>> 0) / 4294967296;
  }
  clocks() {
    const a = this.music.arp;
    if(this.arpOwner && this.arpGateEnd && this.frame>=this.arpGateEnd){
      this.noteOff(this.arpOwner);this.arpGateEnd=0;
    }
    const syncReady=a.clock!=="midi" || this.frame<this.arpSyncUntil;
    if(a.clock==="midi" && !syncReady && this.arpOwner){
      this.noteOff(this.arpOwner);this.arpOwner=null;
    }
    if(a.on && syncReady && this.frame>=this.nextArp){
      if(this.arpOwner)this.noteOff(this.arpOwner);
      this.arpOwner=null;
      const notes=[...new Set(this.held.values())];
      if(a.mode!=="played")notes.sort((x,y)=>x-y);
      const expanded=[];
      for(let oct=0;oct<a.range;oct++)for(const n of notes)expanded.push(n+oct*12);
      const step=this.arpStep++;
      const div=[4,8,16,32].includes(a.division)?a.division:16;
      // Dotted increases step duration by 50%; triplets use 2/3 duration.
      // Timing remains derived from internal BPM or incoming MIDI-clock BPM.
      const timingFactor=a.timing==="dotted"?1.5:a.timing==="triplet"?2/3:1;
      const period=(this.sr/clamp(a.rate*div/16,.05,40))*timingFactor;
      const swing=clamp(this.p.arpSwing,0,.75);
      const stepLength=period*(step%2?1-swing*.45:1+swing*.45);
      if(expanded.length){
        const N=expanded.length;let i=this.arpIndex++;
        if(a.mode==="random")i=Math.floor(this.random()*N);
        else if(a.mode==="walk"){
          this.arpWalkIndex=clamp(this.arpWalkIndex+(this.random()<.5?-1:1),0,N-1);
          i=this.arpWalkIndex;
        }else if(a.mode==="down")i=N-1-(i%N);
        else if(a.mode==="pendulum"){
          const cycle=Math.max(1,2*N-2);i%=cycle;i=i<N?i:cycle-i;
        }else i%=N;
        let note=expanded[i],gate=clamp(this.p.arpGate,.1,1);
        const evolve=clamp(this.p.arpEvolve,0,1);
        if(evolve>0 && this.random()<clamp(this.p.arpChance,0,1)){
          const span=Math.max(1,Math.round(evolve*Math.min(4,N-1)));
          note=expanded[clamp(i+Math.round((this.random()*2-1)*span),0,N-1)];
          gate=clamp(gate*(1+(this.random()*2-1)*evolve*.35),.1,1);
        }
        // Compact display follows actual chosen arp voice, including evolution.
        this.arpVisualPosition=N>1?clamp((note-expanded[0])/(expanded[N-1]-expanded[0]||1),0,1):0.5;
        this.arpVisualCount=N;
        this.arpVisualTick++;
        this.arpOwner="arp:"+this.frame;
        this.noteOn(this.arpOwner,note,.8);
        this.arpGateEnd=this.frame+Math.round(stepLength*gate);
      }
      this.nextArp+=Math.max(32,Math.round(stepLength));
    }
    if (this.seqPlaying && this.frame >= this.nextSeq) {
      if (this.seqOwner) this.noteOff(this.seqOwner);
      const s = this.music.seq,
        N = clamp(Math.round(s.length), 1, 16);
      let i = this.seqCount++;
      if (s.direction === "reverse") i = N - 1 - (i % N);
      else if (s.direction === "pendulum") {
        const period = Math.max(1, 2 * N - 2);
        i %= period;
        i = i < N ? i : period - i;
      } else i %= N;
      this.seqIndex = i;
      this.seqOwner = "seq:" + this.frame;
      this.noteOn(this.seqOwner, s.root + (s.steps[i] || 0), 0.8);
      this.nextSeq += Math.round(this.sr / clamp(s.rate, 0.05, 40));
    }
    // ARP gate is now an adjustable sample-frame deadline.
    if (
      this.seqPlaying &&
      this.seqOwner &&
      this.frame >=
        this.nextSeq - (this.sr / clamp(this.music.seq.rate, 0.05, 40)) * 0.2
    )
      this.noteOff(this.seqOwner);
    if (this.autoPlaying) {
      const au=this.music.automation,D=Math.max(.02,au.duration||0);
      if(!au.duration){this.autoPlaying=false;return;}
      const delta=((this.frame-this.autoLast)/this.sr)*this.target.autoSpeed;
      this.autoLast=this.frame;
      this.autoPosition+=delta;
      const loopStart=au.loopEnd>au.loopStart?Math.max(0,au.loopStart||0):0;
      const loopEnd=au.loopEnd>au.loopStart?Math.min(D,au.loopEnd):D;
      if(this.autoPosition>loopEnd){
        if(au.loop){
          this.autoPosition=loopStart+(this.autoPosition-loopStart)%(loopEnd-loopStart);
          this.autoTouched.clear();
        }else if(this.autoPosition>D){
          this.autoPosition=D;this.autoPlaying=false;
        }
      }
      if(this.tracksDirty){
        this.autoTracks.clear();
        this.autoClipTracks.clear();
        for(const ev of au.events||[]){
          if(!this.autoTracks.has(ev.k))this.autoTracks.set(ev.k,[]);
          this.autoTracks.get(ev.k).push(ev);
        }
        for(const track of this.autoTracks.values())
          track.sort((a,b)=>a.t-b.t||(a.order||0)-(b.order||0));
        for(const clip of au.clips||[]){
          if(!this.autoClipTracks.has(clip.k))this.autoClipTracks.set(clip.k,[]);
          this.autoClipTracks.get(clip.k).push(clip);
        }
        for(const track of this.autoClipTracks.values())
          track.sort((a,b)=>a.start-b.start);
        this.tracksDirty=false;
      }
      const usingClips=this.autoClipTracks.size>0;
      // Preserve recording of additional lanes even after a clip edit.
      // Clip lanes own their parameter; unedited raw lanes still play.
      const tracks=usingClips
        ?new Map([...this.autoTracks,...this.autoClipTracks]):this.autoTracks;
      const morph=Math.max(0,Math.min(1,this.target.autoMorph||0));
      for(const [k,track] of tracks){
        if(this.autoRecording&&this.autoTouched.has(k))continue;
        let pos=this.autoPosition;
        if(morph>0){
          let state=this.morphLanes.get(k);
          if(!state){
            let h=0;for(let i=0;i<k.length;i++)h=((h*31+k.charCodeAt(i))>>>0);
            state={pos,rate:1,phase:h%628/100,frequency:.018+(h%41)/900};
            this.morphLanes.set(k,state);
          }
          // Independent slow, bounded rate modulation per lane.
          // 10% MORPH ≈ ±5%, 100% MORPH ≈ ±45%.
          const depth=.45*morph;
          const time=this.frame/this.sr;
          const targetRate=1+depth*(.72*Math.sin(time*state.frequency*6.283+state.phase)+
            .28*Math.sin(time*state.frequency*2.7*6.283+state.phase*1.73));
          state.rate+=(targetRate-state.rate)*.007;
          state.pos+=delta*state.rate;
          if(au.loop&&state.pos>loopEnd)
            state.pos=loopStart+(state.pos-loopStart)%(loopEnd-loopStart);
          pos=state.pos;
        }else this.morphLanes.delete(k);
        let value=null;
        if(usingClips&&this.autoClipTracks.has(k)){
          // Blend overlapping clips over their intersection. Each clip
          // preserves its original recorded points and local timing.
          let sum=0,weight=0;
          for(let i=0;i<track.length;i++){
            const c=track[i],start=c.start,end=start+c.duration;
            if(pos<start||pos>end||!c.points?.length)continue;
            const sourceTime=(pos-start)/Math.max(.001,c.duration)*c.sourceDuration;
            const points=c.points;
            let lo=0,hi=points.length;
            while(lo<hi){const mid=(lo+hi)>>>1;if(points[mid].t<=sourceTime)lo=mid+1;else hi=mid;}
            const prev=points[Math.max(0,lo-1)],next=points[lo];
            const v=next&&prev!==next&&next.t>prev.t
              ?prev.v+(next.v-prev.v)*(sourceTime-prev.t)/(next.t-prev.t):prev.v;
            let w=1;
            // Equal-gain crossfade in a region shared with another clip.
            for(let j=0;j<track.length;j++){
              if(i===j)continue;
              const other=track[j],a=Math.max(start,other.start),b=Math.min(end,other.start+other.duration);
              if(b>a&&pos>=a&&pos<=b){
                const fraction=(pos-a)/(b-a);
                w*=i<j?1-fraction:fraction;
              }
            }
            sum+=v*w;weight+=w;
          }
          if(weight>0)value=sum/weight;
        }else{
          let lo=0,hi=track.length;
          while(lo<hi){const mid=(lo+hi)>>>1;if(track[mid].t<=pos)lo=mid+1;else hi=mid;}
          const prev=track[lo-1],next=track[lo];
          if(prev)value=next&&next.t>prev.t
            ?prev.v+(next.v-prev.v)*(pos-prev.t)/(next.t-prev.t):prev.v;
        }
        if(value!==null)this.param(k,value,false);
      }
    }
  }
  tick() {
    while (this.events.length && this.events[0].frame <= this.frame)
      this.handle(this.events.shift());
    if (this.frame % 32 === 0) this.clocks();
    if ((this.frame & 7) === 0)
      for (const k of this.keys)
        this.p[k] = k === "filterModel" ? this.target[k] :
          this.p[k] + (this.target[k] - this.p[k]) * this.smooth;
    const p = this.p;
    // Keep original waveform indices 0-2; new bipolar ramps are 3/4,
    // sample-and-hold is 5, with a new random value only at cycle wrap.
    const deltaLfo=p.lfoRate/this.sr;
    const wrappedLfo=this.lfoPhase+deltaLfo>=1;
    this.lfoPhase=(this.lfoPhase+deltaLfo)%1;
    const lw=Math.round(p.lfoWave);
    if(lw!==5)this.lfoHoldReady=false;
    if(lw===5 && (wrappedLfo||!this.lfoHoldReady)){
      this.lfoHold=this.random()*2-1;
      this.lfoHoldReady=true;
    }
    const lfo=lw===0?Math.sin(TAU*this.lfoPhase):
      lw===1?1-4*Math.abs(this.lfoPhase-.5):
      lw===2?(this.lfoPhase<.5?1:-1):
      lw===3?(2*this.lfoPhase-1):
      lw===4?(1-2*this.lfoPhase):this.lfoHold;
    const noise = this.random() * 2 - 1;
    const levels = this._sfLevels ||= new Float64Array(3);
    const enabled = this._sfEnabled ||= new Float64Array(3);
    levels[0]=p.levelP5;levels[1]=p.levelP6;levels[2]=p.levelJuno;
    enabled[0]=p.enableP5;enabled[1]=p.enableP6;enabled[2]=p.enableJuno;
    const total=(enabled[0]>=.5?levels[0]*levels[0]:0)+(enabled[1]>=.5?levels[1]*levels[1]:0)+(enabled[2]>=.5?levels[2]*levels[2]:0);
    const gain = total > 1 ? 1/Math.sqrt(total) : 1;
    let l = 0, r = 0;
    for (const v of this.voices) {
      if (!v.amp.stage) continue;
      const age = (this.frame - v.born) / this.sr,
        lf = lfo * (p.lfoDelay ? Math.min(1, age / p.lfoDelay) : 1),
        card = v.models[v.kind],
        wear = Math.pow(clamp(p.analogDetune, 0, 1), 1.05),
        timing = 1 + card.ageEnvelope * wear * 0.23,
        amp = v.amp.tick(p.ampA * timing, p.ampD * timing, p.ampS, p.ampR * timing),
        env = v.env.tick(
          p.filterA * timing,
          p.filterD * timing,
          p.filterS,
          p.filterR * timing,
        ),
        freq = midiHz(
          v.note + p.tune + p.bend + lf * ((p.lfoInvertPitch>=.5?-1:1)*p.lfoPitch + p.mod * 1.2),
        );
      const kind = v.kind;
      const sample = enabled[kind] >= 0.5 && levels[kind] > 0.0001
        ? v.models[kind].tick(freq, p, env, lf, noise) : 0;
      const voiceGain = 10 ** ((card.ageLevel * wear * 2.8) / 20);
      const tremolo = Math.max(.06,1+lf*(p.lfoInvertAmp>=.5?-1:1)*p.lfoAmp*.95);
      const x = sample * levels[kind] * gain * amp * voiceGain * v.velocity * 0.14 * tremolo;
      const pan = clamp(((v.index % 6) / 5 - 0.5) * p.width * 0.85
         + lf * (p.lfoInvertPan>=.5?-1:1)*p.lfoPan*.46,-.49,.49);
      // Original 4 ms voice-reassignment overlap avoids clicks when long pad tails steal voices.
      v.fade = Math.min(1, v.fade + 1 / (this.sr * 0.004));
      const vl = x * Math.sqrt(0.5 - pan) * v.fade + v.tailL * (1 - v.fade),
        vr = x * Math.sqrt(0.5 + pan) * v.fade + v.tailR * (1 - v.fade);
      v.lastL = vl;
      v.lastR = vr;
      l += vl;
      r += vr;
    }
    this.fx.tick(l, r, p, lfo);
    this.left = Number.isFinite(this.fx.left) ? this.fx.left : 0;
    this.right = Number.isFinite(this.fx.right) ? this.fx.right : 0;
    this.frame++;
  }
  render(left, right) {
    for (let i = 0; i < left.length; i++) {
      this.tick();
      left[i] = this.left;
      right[i] = this.right;
    }
  }
  snapshot() {
    return {
      params: { ...this.target },
      ...JSON.parse(JSON.stringify(this.music)),
      automation: {
        ...JSON.parse(JSON.stringify(this.music.automation)),
        duration:
          this.autoRecording && !this.recordWasPlaying
            ? Math.max(
                this.music.automation.duration,
                (this.frame - this.recordStart) / this.sr,
              )
            : this.music.automation.duration,
      },
      frame: this.frame,
      voices: this.voices.filter((v) => v.amp.stage).length,
      voiceActivity: this.voices.map(v => v.amp.stage ? Math.max(0.08, Math.min(1, v.amp.value)) : 0),
      seqPlaying: this.seqPlaying,
      seqIndex: this.seqIndex,
      autoPlaying: this.autoPlaying,
      autoRecording: this.autoRecording,
      autoPosition: this.autoPosition,
      steals: this.steals,
    };
  }
}
