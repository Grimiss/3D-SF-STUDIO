import { Motion } from "./motion.js";
import { slotCount } from "./state.js";
export class Mixer {
    o;
    motion;
    dialog = document.createElement("dialog");
    updates = [];
    signature = "";
    fit() {
        const scale = Math.min((window.innerWidth - 24) / 1900, (window.innerHeight - 24) / 850, 1);
        this.dialog.style.setProperty("--mx-scale", String(scale));
        this.dialog.style.width = 1900 * scale + "px";
        this.dialog.style.height = 850 * scale + "px";
        this.dialog.style.left = Math.max(0, (window.innerWidth - 1900 * scale) / 2) + "px";
        this.dialog.style.top = Math.max(0, (window.innerHeight - 850 * scale) / 2) + "px";
    }
    leds = new Map();
    pulses = new Map();
    constructor(o){
        this.o = o;
        this.dialog.id = "mixer-dialog";
        this.dialog.innerHTML = '<div class="mx-shell"><div class="mx-header"><strong>DSM9</strong><i class="mx-stripes" aria-hidden="true"><em></em><em></em><em></em></i><span>DRUM & SAMPLE MACHINE</span><b>MIXER</b><button id="mixer-close" aria-label="Close mixer">×</button></div><div id="mixer-channels"></div><div class="mx-master"></div><aside class="mx-motion"></aside></div>';
        document.body.append(this.dialog);
        window.addEventListener("resize", ()=>this.fit());
        this.fit();
        this.dialog.querySelector("#mixer-close").onclick = ()=>this.dialog.close();
        const header = this.dialog.querySelector(".mx-header");
        header.onpointerdown = (ev)=>{
            if (ev.button !== 0 || ev.target.closest("button")) return;
            ev.preventDefault();
            const r = this.dialog.getBoundingClientRect(), dx = ev.clientX - r.left, dy = ev.clientY - r.top;
            header.setPointerCapture(ev.pointerId);
            header.onpointermove = (p)=>{
                const left = Math.max(0, Math.min(window.innerWidth - r.width, p.clientX - dx)), top = Math.max(0, Math.min(window.innerHeight - r.height, p.clientY - dy));
                this.dialog.style.left = left + "px";
                this.dialog.style.top = top + "px";
                this.dialog.style.right = "auto";
                this.dialog.style.bottom = "auto";
                this.dialog.style.margin = "0";
            };
            header.onpointerup = header.onpointercancel = ()=>{
                header.onpointermove = null;
            };
        };
        this.build();
        this.motion = new Motion(this.o.engine, this.o.voices, this.dialog.querySelector(".mx-motion"));
        const previousActivity = this.o.engine.onSoundActivity;
        this.o.engine.onSoundActivity = (i, j, delay)=>{
            previousActivity?.(i, j, delay);
            if (!this.dialog.open) return;
            const key = i + ":" + j;
            window.setTimeout(()=>{
                if (!this.dialog.open) return;
                const led = this.leds.get(key);
                if (!led) return;
                window.clearTimeout(this.pulses.get(key));
                led.classList.add("active");
                this.pulses.set(key, window.setTimeout(()=>{
                    led.classList.remove("active");
                    this.pulses.delete(key);
                }, 100));
            }, delay);
        };
    }
    button(label, fn) {
        const b = document.createElement("button");
        b.textContent = label;
        b.onclick = fn;
        return b;
    }
    dial(label, get, set, format = (v)=>Math.round(v * 100) + "%", toggle) {
        const wrap = document.createElement("div");
        wrap.className = "mx-dial";
        const cap = document.createElement("span");
        cap.textContent = label;
        const b = this.button("", ()=>{});
        b.className = "mx-knob";
        b.setAttribute("role", "slider");
        b.setAttribute("aria-label", label);
        b.setAttribute("aria-valuemin", "0");
        b.setAttribute("aria-valuemax", "100");
        const out = document.createElement("output");
        const sync = ()=>{
            const v = get();
            b.style.setProperty("--angle", -135 + 270 * v + "deg");
            b.setAttribute("aria-valuenow", String(Math.round(v * 100)));
            out.textContent = format(v);
        };
        const update = (v)=>{
            set(Math.max(0, Math.min(1, v)));
            sync();
        };
        b.ondblclick = (e)=>{
            e.preventDefault();
            const defaults = {
                PAN: .5,
                TUNE: .5,
                DECAY: .5,
                TONE: .5,
                DRIVE: 0,
                AUX1: 0,
                AUX2: 0,
                "FX LAB": 0,
                COMP: .5,
                COMPRESSION: .5,
                REVERB: .5,
                DELAY: .5,
                "MASTER LEVEL": .5
            };
            update(defaults[label] ?? .5);
        };
        b.onpointerdown = (e)=>{
            e.preventDefault();
            b.setPointerCapture(e.pointerId);
            const y = e.clientY, v = get();
            b.onpointermove = (p)=>update(v + (y - p.clientY) / 150);
            b.onpointerup = b.onpointercancel = ()=>{
                b.onpointermove = null;
            };
        };
        b.onkeydown = (e)=>{
            if ([
                "ArrowUp",
                "ArrowRight",
                "ArrowDown",
                "ArrowLeft"
            ].includes(e.key)) {
                e.preventDefault();
                update(get() + ([
                    "ArrowUp",
                    "ArrowRight"
                ].includes(e.key) ? .02 : -.02));
            }
        };
        b.onwheel = (e)=>{
            e.preventDefault();
            e.stopPropagation();
            update(get() + (e.deltaY < 0 ? .02 : -.02));
        };
        wrap.append(cap, b, out);
        if (toggle) {
            const t = this.button("ON", ()=>{
                toggle.set(!toggle.get());
                refresh();
            });
            const refresh = ()=>{
                t.textContent = "ON";
                t.setAttribute("aria-pressed", String(toggle.get()));
                t.classList.toggle("lit", toggle.get());
            };
            this.updates.push(refresh);
            wrap.append(t);
            refresh();
        }
        this.updates.push(sync);
        sync();
        return wrap;
    }
    build() {
        this.signature = JSON.stringify(this.o.engine.assigned);
        this.updates = [];
        this.leds.clear();
        const e = this.o.engine, channels = this.dialog.querySelector("#mixer-channels");
        channels.replaceChildren();
        const panText = (p)=>Math.abs(p) < .005 ? "C" : (p < 0 ? "L" : "R") + Math.round(Math.abs(p) * 100);
        this.o.names.forEach((name, i)=>{
            const ch = document.createElement("section");
            const slots = Array.from({
                length: slotCount(i)
            }, (_, j)=>j).filter((j)=>e.assigned[i][j]);
            ch.className = "mx-channel " + (slots.length === 2 ? "dual" : "single") + (slotCount(i) === 2 ? " wide" : "");
            const title = document.createElement("strong");
            title.textContent = String(i + 1);
            title.title = name;
            const activity = document.createElement("div");
            activity.className = "mx-activity";
            for (const j of slots){
                const led = document.createElement("span");
                led.className = "mx-led";
                led.title = "Sound " + (j + 1) + " activity";
                this.leds.set(i + ":" + j, led);
                activity.append(led);
            }
            const display = document.createElement("div");
            display.className = "mx-display";
            this.updates.push(()=>{
                display.replaceChildren();
                for (const j of slots){
                    const line = document.createElement("div");
                    line.textContent = (slotCount(i) === 2 ? j + 1 + ": " : "") + this.o.soundName(i, j);
                    display.append(line);
                }
            });
            const ms = document.createElement("div");
            ms.className = "mx-ms";
            for (const kind of [
                "mute",
                "solo"
            ]){
                const b = this.button(kind === "mute" ? "M" : "S", ()=>kind === "mute" ? this.o.mute(i) : this.o.soloToggle(i));
                b.classList.add("mx-" + kind);
                b.setAttribute("aria-label", kind === "mute" ? "Mute" : "Solo");
                this.updates.push(()=>{
                    const on = (kind === "mute" ? this.o.muted : this.o.solo)[i];
                    b.classList.toggle("lit", on);
                    b.setAttribute("aria-pressed", String(on));
                });
                ms.append(b);
            }
            const pan = document.createElement("div");
            pan.className = "mx-pan";
            pan.append(this.dial("PAN", ()=>(e.pan[i] + 1) / 2, (v)=>{
                e.setPan(i, v * 2 - 1);
                this.sync();
            }, (v)=>panText(v * 2 - 1)));
            if (slotCount(i) === 2) {
                const mir = document.createElement("div");
                mir.className = "mx-mirror";
                const b = this.button("MIRROR", ()=>{
                    e.setMirror(i, !e.mirror[i]);
                    this.sync();
                });
                const out = document.createElement("output");
                this.updates.push(()=>{
                    b.disabled = slots.length !== 2;
                    b.classList.toggle("lit", e.mirror[i]);
                    b.setAttribute("aria-pressed", String(e.mirror[i]));
                    out.textContent = slots.length === 2 ? panText(e.pan[i] * (e.mirror[i] ? -1 : 1)) : "—";
                });
                mir.append(b, out);
                pan.append(mir);
            }
            const sends = document.createElement("div");
            sends.className = "mx-three";
            [
                "AUX1",
                "AUX2",
                "FX LAB"
            ].forEach((label, j)=>sends.append(this.dial(label, ()=>e.aux[i][j], (v)=>e.setAux(i, j, v))));
            const sounds = document.createElement("div");
            sounds.className = "mx-sounds";
            for (const j of slots){
                const section = document.createElement("div");
                section.className = "mx-sound";
                const voice = ()=>j ? e.secondary[i] : this.o.voices[i];
                const set = (key, v)=>{
                    if (j) voice()[key] = v;
                    else this.o.set(i, key, v);
                };
                const f = document.createElement("label");
                f.className = "mx-fader";
                f.textContent = slotCount(i) === 2 ? String(j + 1) : "LEVEL";
                const input = document.createElement("input");
                input.type = "range";
                input.min = "0";
                input.max = "1";
                input.step = ".01";
                input.setAttribute("aria-label", name + " sound " + (j + 1) + " level");
                input.ondblclick = (ev)=>{
                    ev.preventDefault();
                    input.value = "0.7";
                    input.dispatchEvent(new Event("input", {
                        bubbles: true
                    }));
                };
                input.oninput = ()=>{
                    input.style.setProperty("--level", Number(input.value) * 100 + "%");
                    set("level", Number(input.value));
                    out.textContent = Math.round(voice().level * 100) + "%";
                };
                const out = document.createElement("output");
                this.updates.push(()=>{
                    input.value = String(voice().level);
                    input.style.setProperty("--level", voice().level * 100 + "%");
                    out.textContent = Math.round(voice().level * 100) + "%";
                });
                const track = document.createElement("div");
                track.className = "mx-fader-track";
                track.append(input);
                f.append(track, out);
                const knobs = document.createElement("div");
                knobs.className = "mx-shape";
                for (const key of [
                    "tune",
                    "decay",
                    "tone"
                ])knobs.append(this.dial(key.toUpperCase(), ()=>voice()[key], (v)=>set(key, v)));
                knobs.append(this.dial("DRIVE", ()=>e.soundDrive[i][j], (v)=>e.setSoundDrive(i, j, v)));
                section.append(f, knobs);
                sounds.append(section);
            }
            const fx = document.createElement("div");
            fx.className = "mx-three mx-effects";
            for (const key of [
                "compression",
                "reverb",
                "delay"
            ])fx.append(this.dial(key === "compression" ? "COMP" : key.toUpperCase(), ()=>e.channelFX[i][key], (v)=>e.setChannelFX(i, key, v), undefined, {
                get: ()=>e.channelFXEnabled[i][key],
                set: (v)=>e.setChannelFXEnabled(i, key, v)
            }));
            ch.append(title, activity, display, ms, pan, sends, sounds, fx);
            channels.append(ch);
        });
        const master = this.dialog.querySelector(".mx-master");
        master.replaceChildren();
        const title = document.createElement("strong");
        title.textContent = "MASTER EFFECTS";
        master.append(title);
        for (const key of [
            "compression",
            "reverb",
            "delay"
        ])master.append(this.dial(key.toUpperCase(), ()=>e.fx[key], (v)=>e.setFX(key, v), undefined, {
            get: ()=>e.fxEnabled[key],
            set: (v)=>e.setFXEnabled(key, v)
        }));
        master.append(this.dial("MASTER LEVEL", ()=>e.masterLevel, (v)=>e.setMasterLevel(v), (v)=>v === 0 ? "−∞ dB" : (20 * Math.log10(v / .5)).toFixed(1) + " dB"));
        this.sync();
    }
    sync() {
        if (this.signature !== JSON.stringify(this.o.engine.assigned)) {
            this.build();
            return;
        }
        this.updates.forEach((fn)=>fn());
    }
    open() {
        this.fit();
        this.sync();
        if (!this.dialog.open) this.dialog.show();
    }
}
