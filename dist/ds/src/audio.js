import { vintageVoice } from "./vintage-voices.js";
import { circuitVoice } from "./circuit-voices.js";
import { synthesizeCymbal } from "./cymbal.js";
import { kits } from "./kits.js";
import { synthesizeKit } from "./synthesis.js";
import { isAudible, slotCount, voices } from "./state.js";
export class Engine {
    fx = {
        compression: .5,
        reverb: .5,
        delay: .5
    };
    fxEnabled = {
        compression: false,
        reverb: false,
        delay: false
    };
    setFXEnabled(key, enabled) {
        this.fxEnabled[key] = enabled;
        this.setFX(key, this.fx[key]);
    }
    motionValues = {};
    motionPrevious = new Set();
    applyMotion() {
        const ids = new Set([
            ...this.motionPrevious,
            ...Object.keys(this.motionValues)
        ]);
        for (const id of ids){
            const [i, k] = id.split(":");
            const n = Number(i), v = this.motionValues[id];
            if (k === "pan") {
                const p = v === undefined ? this.pan[n] : v * 2 - 1;
                this.soundNodes[n]?.forEach((s, j)=>s.pan.pan.setTargetAtTime(p * (j === 1 && this.mirror[n] ? -1 : 1), this.context.currentTime, .025));
            } else if (k === "compression" || k === "reverb" || k === "delay") {
                const base = this.channelFX[n][k];
                this.setChannelFX(n, k, v ?? base);
                this.channelFX[n][k] = base;
            }
        }
        this.motionPrevious = new Set(Object.keys(this.motionValues));
    }
    pan = Array(9).fill(0);
    aux = Array.from({
        length: 9
    }, ()=>[
            0,
            0,
            0
        ]);
    setPan(i, v) {
        this.pan[i] = Math.max(-1, Math.min(1, v));
        const n = this.channelNodes[i];
        if (n) n.pan.pan.setTargetAtTime(0, this.context.currentTime, .01);
        this.soundNodes[i]?.forEach((s, j)=>s.pan.pan.setTargetAtTime(this.pan[i] * (j === 1 && this.mirror[i] ? -1 : 1), this.context.currentTime, .01));
    }
    setAux(i, k, v) {
        this.aux[i][k] = Math.max(0, Math.min(1, v));
    }
    channelFX = Array.from({
        length: 9
    }, ()=>({
            compression: .5,
            drive: 0,
            reverb: .5,
            delay: .5
        }));
    channelFXEnabled = Array.from({
        length: 9
    }, ()=>({
            compression: false,
            drive: false,
            reverb: false,
            delay: false
        }));
    setChannelFXEnabled(i, key, enabled) {
        this.channelFXEnabled[i][key] = enabled;
        this.setChannelFX(i, key, this.channelFX[i][key]);
    }
    channelNodes = [];
    setChannelFX(i, key, value) {
        const v = Math.max(0, Math.min(1, value));
        this.channelFX[i][key] = v;
        const n = this.channelNodes[i];
        if (!n) return;
        const amount = this.channelFXEnabled[i][key] ? v : 0;
        if (key === "compression") {
            n.comp.threshold.value = -5 - amount * 30;
            n.comp.ratio.value = 1 + amount * 11;
        } else if (key === "drive") {
            if (!amount) n.drive.curve = null;
            else {
                const curve = new Float32Array(1024), k = 1 + amount * 12;
                for(let j = 0; j < curve.length; j++){
                    const x = j * 2 / (curve.length - 1) - 1;
                    curve[j] = Math.tanh(k * x) / Math.tanh(k);
                }
                n.drive.curve = curve;
            }
        } else n[key === "reverb" ? "verb" : "echo"].gain.setTargetAtTime(amount, this.context.currentTime, .008);
    }
    fxInputs;
    fxNodes;
    setFX(key, value) {
        this.fx[key] = Math.max(0, Math.min(1, value));
        if (this.master) {
            const amount = this.fxEnabled.compression ? this.fx.compression : 0;
            this.master.threshold.value = -6 - amount * 22;
            this.master.ratio.value = 1 + amount * 7;
        }
        if (this.fxNodes) {
            this.fxNodes.verb.gain.value = this.fxEnabled.reverb ? this.fx.reverb : 0;
            this.fxNodes.echo.gain.value = this.fxEnabled.delay ? this.fx.delay : 0;
        }
    }
    customSounds = Array.from({
        length: 9
    }, ()=>[
            undefined,
            undefined
        ]);
    onSoundActivity;
    assigned = Array.from({
        length: 9
    }, (_, i)=>[
            true,
            slotCount(i) === 2
        ]);
    setAssigned(i, j, on) {
        this.assigned[i][j] = on;
        if (!this.assigned[i].every(Boolean)) this.setMirror(i, false);
    }
    secondary = voices.map((v)=>({
            ...v
        }));
    masterLevel = .5;
    outputGain;
    soundNodes = [];
    setMasterLevel(v) {
        this.masterLevel = v;
        if (this.outputGain) this.outputGain.gain.setTargetAtTime(v, this.context.currentTime, .01);
    }
    setMirror(i, v) {
        this.mirror[i] = v && slotCount(i) === 2 && this.assigned[i].every(Boolean);
        this.setPan(i, this.pan[i]);
    }
    setSoundDrive(i, j, v) {
        this.soundDrive[i][j] = v;
        const n = this.soundNodes[i]?.[j];
        if (!n) return;
        if (!v) {
            n.drive.curve = null;
            return;
        }
        const curve = new Float32Array(1024), k = 1 + v * 12;
        for(let x = 0; x < curve.length; x++)curve[x] = Math.tanh(k * (x * 2 / 1023 - 1)) / Math.tanh(k);
        n.drive.curve = curve;
    }
    mirror = Array(9).fill(false);
    soundDrive = Array.from({
        length: 9
    }, ()=>[
            0,
            0
        ]);
    choke = Array.from({
        length: 9
    }, (_, i)=>Array.from({
            length: 2
        }, ()=>({
                group: i === 2 || i === 3 ? 1 : 0,
                self: false
            })));
    sounding = new Set();
    kit = "classic";
    context;
    master;
    hat;
    active = new Set();
    trackLevels = Array(9).fill(0.7);
    trackAudible = Array(9).fill(true);
    trackBuses = [];
    setTrackLevel(index, level) {
        if (!Number.isFinite(level)) return;
        level = Math.max(0, Math.min(1, level));
        if (level === this.trackLevels[index]) return;
        this.trackLevels[index] = level;
        this.updateBus(index);
    }
    setAudibility(muted, solo) {
        for(let i = 0; i < 9; i++){
            const audible = isAudible(i, muted, solo);
            if (audible !== this.trackAudible[i]) {
                this.trackAudible[i] = audible;
                this.updateBus(i);
            }
        }
    }
    updateBus(index) {
        const bus = this.trackBuses[index], c = this.context;
        if (!bus || !c) return;
        bus.gain.cancelScheduledValues(c.currentTime);
        bus.gain.setTargetAtTime(this.trackAudible[index] ? 1 : 0, c.currentTime, 0.006);
    }
    silence() {
        const t = this.context?.currentTime ?? 0;
        for (const g of this.active){
            g.gain.cancelScheduledValues(t);
            g.gain.setValueAtTime(0, t);
        }
        this.active.clear();
        this.sounding.clear();
    }
    async resetAudio() {
        this.silence();
        this.outputGain?.disconnect();this.master?.disconnect();for(const n of this.trackBuses)n.disconnect();Object.values(this.fxInputs||{}).forEach(n=>n.disconnect());
        this.context = undefined;
        this.master = undefined;
        this.hat = undefined;
        this.trackBuses = [];
        this.channelNodes = [];
        this.soundNodes = [];
        this.outputGain = undefined;
        this.fxInputs = undefined;
        this.fxNodes = undefined;
        await this.unlock();
    }
    async unlock() {
        this.context ??= window.parent.sfAudio.context();
        if (!this.master) {
            this.master = this.context.createDynamicsCompressor();
            this.master.threshold.value = -12;
            this.master.ratio.value = 8;
            const gain = this.context.createGain();
            gain.gain.value = this.masterLevel;
            this.outputGain = gain;
            const c = this.context, dry = c.createGain(), verb = c.createGain(), echo = c.createGain(), conv = c.createConvolver(), delay = c.createDelay(2), feedback = c.createGain(), damp = c.createBiquadFilter();
            const ir = c.createBuffer(2, Math.floor(c.sampleRate * 2.8), c.sampleRate);
            for(let ch = 0; ch < 2; ch++){
                const a = ir.getChannelData(ch);
                for(let n = 0; n < a.length; n++)a[n] = (Math.random() * 2 - 1) * Math.exp(-n / (c.sampleRate * .48)) * .25;
            }
            conv.buffer = ir;
            delay.delayTime.value = .375;
            feedback.gain.value = .36;
            damp.type = "lowpass";
            damp.frequency.value = 3200;
            this.master.connect(dry).connect(gain);
            conv.connect(verb).connect(gain);
            delay.connect(echo).connect(gain);
            delay.connect(damp).connect(feedback).connect(delay);
            gain.connect(window.parent.sfAudio.drums());
            this.fxInputs = {
                verb: conv,
                echo: delay
            };
            this.fxNodes = {
                dry,
                verb,
                echo
            };
            for (const k of [
                "compression",
                "reverb",
                "delay"
            ])this.setFX(k, this.fx[k]);
        }
        if (!this.trackBuses.length) this.trackBuses = Array.from({
            length: 9
        }, (_, i)=>{
            const bus = this.context.createGain();
            bus.gain.setValueAtTime(this.trackAudible[i] ? 1 : 0, this.context.currentTime);
            const c = this.context, comp = c.createDynamicsCompressor(), verb = c.createGain(), echo = c.createGain();
            comp.attack.value = .003;
            comp.release.value = .12;
            const pan = c.createStereoPanner(), drive = c.createWaveShaper();
            pan.pan.value = 0;
            drive.oversample = "2x";
            bus.connect(drive).connect(comp).connect(pan);
            pan.connect(this.master);
            pan.connect(verb).connect(this.fxInputs.verb);
            pan.connect(echo).connect(this.fxInputs.echo);
            this.channelNodes[i] = {
                comp,
                verb,
                echo,
                pan,
                drive
            };
            for (const k of [
                "compression",
                "reverb",
                "delay"
            ])this.setChannelFX(i, k, this.channelFX[i][k]);
            this.soundNodes[i] = Array.from({
                length: slotCount(i)
            }, (_, j)=>{
                const input = c.createGain(), p = c.createStereoPanner(), d = c.createWaveShaper();
                p.pan.value = this.pan[i] * (j === 1 && this.mirror[i] ? -1 : 1);
                d.oversample = "2x";
                input.connect(d).connect(p).connect(bus);
                return {
                    input,
                    pan: p,
                    drive: d
                };
            });
            this.soundNodes[i].forEach((_, j)=>this.setSoundDrive(i, j, this.soundDrive[i][j]));
            return bus;
        });
        await this.context.resume();
    }
    trigger(i, state, time, v, context = this.context, output = this.master) {
        if (!state) return;
        const accent = state >= 3;
        state = state >= 3 ? state - 2 : state;
        if (slotCount(i) === 1) state = 1;
        if (state === 2) v = this.secondary[i];
        const physical = i, slot = state - 1;
        if (!this.assigned[i][slot]) return;
        if (context === this.context) {
            v = {
                ...v
            };
            for (const k of [
                "level",
                "tone",
                "tune",
                "decay"
            ]){
                const n = this.motionValues[i + ":" + k + ":" + slot];
                if (n !== undefined) v[k] = n;
            }
        }
        const custom = this.customSounds[i]?.[slot];
        if (custom?.sample) v = {
            ...v,
            mode: "sample",
            sample: custom.sample,
            start: 0,
            end: 1,
            reverse: false
        };
        else if (custom) v = {
            ...v,
            mode: "analog"
        };
        if (v.level <= 0) return;
        if (context === this.context && output === this.master && this.trackBuses[i]) {
            v = {
                ...v,
                level: v.level
            };
            output = this.soundNodes[i]?.[slot]?.input ?? this.trackBuses[i];
        }
        if (accent) v = {
            ...v,
            level: v.level * 1.45
        };
        const lane = custom?.lane ?? i;
        if (custom) state = custom.variant;
        i = [
            0,
            1,
            5,
            5,
            2,
            7,
            state === 2 ? 4 : 3,
            6,
            8
        ][lane];
        if (lane === 3) state = 2;
        else if (lane === 2) state = 1;
        const kit = custom?.kit ?? this.kit;
        const recipe = kit === "classic" ? undefined : kits[kit];
        const circuit = v.mode === "analog" && (kit === "808" || kit === "909") ? kit : undefined;
        const vintage = v.mode === "analog" && [
            "cr78",
            "606",
            "kr55",
            "sr88"
        ].includes(kit) ? kit : undefined;
        const c = context, g = c.createGain(), dur = (i === 8 && v.mode === "sample" ? 0.65 : recipe && v.mode === "analog" ? i === 5 && state === 2 ? recipe.openHat : recipe.durations[i] : i === 5 ? state === 2 ? 0.45 : 0.065 : [
            0.4,
            0.17,
            0.16,
            0.3,
            0.22,
            0.1,
            0.13,
            0.08,
            2.8
        ][i]) * (0.3 + v.decay * 2), pitch = 2 ** ((v.tune - 0.5) * 2);
        g.gain.setValueAtTime(Math.max(0.001, v.level * (circuit || vintage ? 0.65 : 0.18)), time);
        if (v.mode === "sample" || circuit || vintage) {} else if (i === 8 && v.mode === "analog") g.gain.setValueAtTime(0, time + dur);
        else g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
        const gate = c.createGain();
        g.connect(gate).connect(output);
        if (context === this.context && (v.mode !== "sample" || v.sample)) this.onSoundActivity?.(physical, slot, Math.max(0, (time - context.currentTime) * 1000));
        if (context === this.context) {
            const config = this.choke[physical][slot];
            for (const old of this.sounding){
                if (config.group > 0 && old.group === config.group || config.self && old.lane === physical && old.slot === slot) {
                    old.gain.gain.cancelScheduledValues(time);
                    old.gain.gain.setTargetAtTime(0, time, .0013);
                    this.sounding.delete(old);
                }
            }
            const entry = {
                gain: gate,
                lane: physical,
                slot,
                group: config.group
            };
            this.sounding.add(entry);
            setTimeout(()=>this.sounding.delete(entry), Math.max(0, time - c.currentTime + 25) * 1000);
        }
        if (context === this.context) {
            this.active.add(g);
            setTimeout(()=>this.active.delete(g), (time - c.currentTime + (v.mode === "sample" ? 25 : circuit ? 13 : dur + 1)) * 1000);
        }
        if (v.mode === "sample") {
            if (!v.sample) return;
            const s = c.createBufferSource();
            let b = v.sample;
            if (v.reverse) {
                b = c.createBuffer(b.numberOfChannels, b.length, b.sampleRate);
                for(let ch = 0; ch < b.numberOfChannels; ch++)b.copyToChannel(v.sample.getChannelData(ch).slice().reverse(), ch);
            }
            s.buffer = b;
            s.playbackRate.value = pitch * 2 ** ((v.pitch - 0.5) * 2);
            const filter = c.createBiquadFilter();
            filter.type = "lowpass";
            filter.frequency.value = 200 + v.tone * 18000;
            s.connect(filter).connect(g);
            const start = v.start * b.duration, end = Math.max(start + 0.001, v.end * b.duration);
            s.start(time, start, end - start);
            return;
        }
        if (i === 8 && !recipe) {
            synthesizeCymbal(c, g, time, dur, v);
            return;
        }
        if (circuit) {
            circuitVoice(c, g, i, state, time, v, circuit);
            return;
        }
        if (vintage) {
            vintageVoice(c, g, i, state, time, v, vintage);
            return;
        }
        if (recipe) {
            synthesizeKit(c, g, i, time, dur, v, recipe);
            return;
        }
        const tone = c.createBiquadFilter();
        tone.type = i === 0 || i === 3 || i === 4 || i === 7 ? "lowpass" : "highpass";
        tone.frequency.value = i === 5 ? 4000 + v.tone * 7000 : 150 + v.tone * 6500;
        tone.connect(g);
        const osc = (freq, type = "sine", drop = false)=>{
            const o = c.createOscillator();
            o.type = type;
            o.frequency.setValueAtTime(freq * pitch, time);
            if (drop) o.frequency.exponentialRampToValueAtTime(Math.max(25, freq * 0.22 * pitch), time + dur * 0.8);
            o.connect(tone);
            o.start(time);
            o.stop(time + dur);
        };
        const noise = ()=>{
            const b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), a = b.getChannelData(0);
            for(let n = 0; n < a.length; n++)a[n] = Math.random() * 2 - 1;
            const s = c.createBufferSource();
            s.buffer = b;
            s.connect(tone);
            s.start(time);
            s.stop(time + dur);
        };
        if (i === 0) osc(175, "sine", true);
        else if (i === 1) {
            osc(180, "triangle");
            noise();
        } else if (i === 2) {
            noise();
            for(let n = 1; n < 4; n++){
                g.gain.setValueAtTime(v.level * 0.18, time + n * 0.012);
                g.gain.exponentialRampToValueAtTime(0.02, time + n * 0.012 + 0.009);
            }
        } else if (i === 3 || i === 4) osc(i === 3 ? 150 : 260, "sine", true);
        else if (i === 5 || i === 8) {
            noise();
            [
                317,
                521,
                843,
                1171
            ].forEach((f)=>osc(f * (i === 5 ? 8 : 4), "square"));
        } else if (i === 6) {
            osc(680, "triangle", true);
            noise();
        } else osc(2100, "sine");
    }
}
