const keys = [
    "level",
    "pan",
    "tone",
    "compression",
    "reverb",
    "delay",
    "tune",
    "decay"
];
const clamp = (v)=>Math.max(0, Math.min(1, v));
export class Motion {
    e;
    voices;
    state = {
        on: false,
        x: "pan",
        y: "level",
        lanes: Array(9).fill(false),
        speed: .35,
        softness: .6,
        rate: 1,
        loop: true,
        frames: []
    };
    recording = false;
    playing = false;
    start = 0;
    last = 0;
    phase = 0;
    pos = [
        .5,
        .5
    ];
    previous = {};
    touched = new Set();
    effective = {};
    panel;
    constructor(e, voices, parent){
        this.e = e;
        this.voices = voices;
        this.panel = parent;
        this.build();
        requestAnimationFrame(this.tick);
    }
    base() {
        const v = {};
        for(let i = 0; i < 9; i++)for (const k of keys){
            if (k === "pan") v[i + ":" + k] = (this.e.pan[i] + 1) / 2;
            else if (k === "compression" || k === "reverb" || k === "delay") v[i + ":" + k] = this.e.channelFX[i][k];
            else {
                v[i + ":" + k + ":0"] = this.voices[i][k];
                if (i >= 6) v[i + ":" + k + ":1"] = this.e.secondary[i][k];
            }
        }
        return v;
    }
    build() {
        const p = this.panel;
        p.innerHTML = '<section><h3>XY MORPH PAD</h3><div class="motion-field"><div class="motion-reel">◉</div></div><div class="motion-axes"><label>X <select data-axis="x"></select></label><label>Y <select data-axis="y"></select></label></div><div class="motion-lanes"></div><label>SPEED <input data-range="speed" type="range" min="0" max="1" step=".01"></label><label>SOFTNESS <input data-range="softness" type="range" min="0" max="1" step=".01"></label><button data-act="on">MODULATION</button></section><section><h3>MOTION RECORDER</h3><div class="motion-display"><output></output><div class="motion-progress"><i></i></div></div><div class="motion-actions"><button data-act="rec">REC</button><button data-act="play">PLAY / STOP</button><button data-act="loop">LOOP</button></div><label>SPEED <input data-range="rate" type="range" min=".25" max="4" step=".25"><span class="motion-rate"></span></label></section>';
        p.querySelectorAll("select").forEach((s)=>{
            for (const k of keys){
                const o = document.createElement("option");
                o.value = k;
                o.textContent = k.toUpperCase();
                s.append(o);
            }
            const axis = s.dataset.axis;
            s.value = this.state[axis];
            s.onchange = ()=>this.state[axis] = s.value;
        });
        for(let i = 0; i < 9; i++){
            const b = document.createElement("button");
            b.textContent = String(i + 1);
            b.onclick = ()=>{
                this.state.lanes[i] = !this.state.lanes[i];
            };
            p.querySelector(".motion-lanes").append(b);
        }
        p.querySelectorAll("input").forEach((n)=>{
            const k = n.dataset.range;
            n.value = String(this.state[k]);
            n.oninput = ()=>this.state[k] = Number(n.value);
        });
        p.querySelectorAll("[data-act]").forEach((b)=>b.onclick = ()=>{
                const t = performance.now();
                switch(b.dataset.act){
                    case "on":
                        this.state.on = !this.state.on;
                        break;
                    case "loop":
                        this.state.loop = !this.state.loop;
                        break;
                    case "rec":
                        if (this.recording) {
                            this.recording = false;
                            this.state.frames.push({
                                t: (t - this.start) / 1000,
                                values: Object.fromEntries([
                                    ...this.touched
                                ].map((id)=>[
                                        id,
                                        this.effective[id] ?? this.base()[id]
                                    ]))
                            });
                        } else {
                            this.playing = false;
                            this.recording = true;
                            this.start = t;
                            this.state.frames = [];
                            this.touched.clear();
                            this.previous = this.base();
                            this.last = 0;
                        }
                        break;
                    case "play":
                        if (this.recording) return;
                        this.playing = !this.playing && this.state.frames.length > 1;
                        this.start = t;
                        break;
                }
            });
    }
    load(v) {
        if (!v || typeof v !== "object") return;
        const s = v;
        if (!keys.includes(s.x) || !keys.includes(s.y) || !Array.isArray(s.lanes) || s.lanes.length !== 9 || !Array.isArray(s.frames) || s.frames.length > 20000) return;
        if (!s.frames.every((f)=>Number.isFinite(f.t) && f.t >= 0 && f.values && Object.values(f.values).every((n)=>Number.isFinite(n) && n >= 0 && n <= 1))) return;
        this.state = {
            ...this.state,
            ...s,
            speed: clamp(s.speed),
            softness: clamp(s.softness),
            rate: Math.max(.25, Math.min(4, s.rate))
        };
        this.recording = this.playing = false;
        this.build();
    }
    tick = (now)=>{
        const dt = Math.min(.1, (now - (this.last || now)) / 1000);
        this.last = now;
        const base = this.base(), out = {};
        this.phase += dt * (.1 + this.state.speed * 2);
        const target = [
            .5 + .46 * Math.sin(this.phase),
            .5 + .46 * Math.sin(this.phase * 1.37 + 1)
        ];
        this.pos = this.pos.map((v, i)=>v + (target[i] - v) * (1 - Math.exp(-dt / (.025 + this.state.softness * .7))));
        if (this.state.on) for(const id in base){
            const [i, k] = id.split(":");
            if (!this.state.lanes[+i]) continue;
            let delta = 0;
            if (k === this.state.x) delta += this.pos[0] - .5;
            if (k === this.state.y) delta += this.pos[1] - .5;
            if (k === this.state.x || k === this.state.y) out[id] = clamp(base[id] + delta);
        }
        const frames = this.state.frames, duration = frames[frames.length - 1]?.t ?? 0;
        let time = (now - this.start) / 1000;
        if (this.recording) {
            for(const id in base)if (Math.abs(base[id] - (this.previous[id] ?? base[id])) > .0001 || id in out) this.touched.add(id);
            if (frames.length === 0 || time - frames[frames.length - 1].t >= .04) {
                const values = {};
                for (const id of this.touched)values[id] = out[id] ?? base[id];
                frames.push({
                    t: time,
                    values
                });
                if (frames.length >= 19999) this.recording = false;
            }
            this.previous = base;
        }
        if (this.playing) {
            time *= this.state.rate;
            if (duration <= 0 || !this.state.loop && time >= duration) this.playing = false;
            else {
                time %= duration;
                let j = frames.findIndex((f)=>f.t >= time);
                if (j < 0) j = frames.length - 1;
                const a = frames[Math.max(0, j - 1)], b = frames[j], mix = clamp((time - a.t) / Math.max(.001, b.t - a.t));
                for(const id in b.values){
                    const v = a.values[id] ?? base[id];
                    if (Number.isFinite(v)) out[id] = v + (b.values[id] - v) * mix;
                }
            }
        }
        this.effective = out;
        this.e.motionValues = out;
        this.e.applyMotion();if(parent.sfPerformance?.visible("drums")===false){requestAnimationFrame(this.tick);return;}
        const p = this.panel;
        p.querySelector(".motion-reel").style.transform = "translate(" + (this.pos[0] - .5) * 210 + "px," + (this.pos[1] - .5) * 130 + "px) rotate(" + this.phase * 90 + "deg)";
        p.querySelectorAll(".motion-lanes button").forEach((b, i)=>b.classList.toggle("lit", this.state.lanes[i]));
        for (const [k, v] of Object.entries({
            on: this.state.on,
            rec: this.recording,
            play: this.playing,
            loop: this.state.loop
        }))p.querySelector('[data-act="' + k + '"]')?.classList.toggle("lit", v);
        p.querySelector("output").textContent = (this.recording ? "REC" : this.playing ? "PLAY" : "READY") + "  " + (this.recording || this.playing ? time : duration).toFixed(1) + "s";
        p.querySelector(".motion-progress i").style.width = (this.playing && duration ? 100 * time / duration : this.recording ? 100 : 0) + "%";
        p.querySelector(".motion-rate").textContent = this.state.rate + "×";
        requestAnimationFrame(this.tick);
    };
}
