import { FillState } from "./fill.js";
import { interval, position, isAudible } from "./state.js";
import { Engine } from "./audio.js";
export class Sequencer {
    engine;
    pattern;
    voices;
    muted;
    solo;
    fill = new FillState();
    laneEnabled = (_tick, _lane)=>true;
    laneTick = (tick)=>tick;
    patternAtTick;
    generation = 0;
    endTimer;
    tick = 0;
    next = 0;
    queued = [];
    timer;
    bpm = 120;
    swing = 0;
    onEvent = (e)=>{};
    constructor(engine, pattern, voices, muted, solo = []){
        this.engine = engine;
        this.pattern = pattern;
        this.voices = voices;
        this.muted = muted;
        this.solo = solo;
    }
    external = false;
    pulses = 0;
    transportId = 0;
    clock(time, bpm) {
        if (!this.external) return;
        if (Number.isFinite(bpm)) this.bpm = bpm;
        if (!this.timer) return;
        if (this.pulses++ % 6 === 0) {
            const now = this.engine.context.currentTime;
            const delay = Number.isFinite(time) ? (time - window.parent.performance.now()) / 1000 : 0;
            this.next = now + Math.max(.006, delay) + (this.tick % 2 ? 15 * this.swing / this.bpm : 0);
            if (delay < -.12) { this.tick++; window.parent.sfPerformance?.late();return; }
            this.schedule();
        }
    }
    async play() {
        const id = ++this.transportId;
        await this.engine.unlock();
        if (this.timer || id !== this.transportId) return;
        this.next = this.engine.context.currentTime + 0.05;
        this.generation++;
        this.pulses = 0;
        this.timer = setInterval(()=>{
            if (!this.external) this.schedule();
        }, 20);
        this.onEvent({
            type: "start",
            time: this.next
        });
    }
    schedule() {
        const c = this.engine.context;
        if (this.endTimer) return;
        while(this.external || this.next < c.currentTime + 0.22){
            const t = this.next;const late=t<c.currentTime-.035;if(late)window.parent.sfPerformance?.late();
            this.queued = this.queued.filter((q)=>q.time >= c.currentTime);
            this.queued.push({
                tick: this.tick,
                time: t
            });
            const pattern = this.patternAtTick ? this.patternAtTick(this.tick) : this.pattern();
            if (!pattern) {
                this.endTimer = setTimeout(()=>{
                    clearInterval(this.timer);
                    this.timer = undefined;
                    this.endTimer = undefined;
                    this.tick = 0;
                    this.queued = [];
                    this.fill.reset();
                    this.generation++;
                    this.onEvent({
                        type: "end",
                        time: t
                    });
                }, Math.max(0, (t - c.currentTime) * 1000));
                return;
            }
            pattern.forEach((l, i)=>{
                const step = position(this.laneTick(this.tick), l.length);
                const state = this.fill.step(i, l.steps[step], this.tick);
                if (!late && state && this.laneEnabled(this.tick, i) && isAudible(i, this.muted, this.solo)) this.engine.trigger(i, state, t, this.voices[i]);
                this.onEvent({
                    type: "trigger",
                    time: t,
                    lane: i,
                    step,
                    tick: this.tick,
                    generation: this.generation
                });
            });
            this.next += interval(this.tick, this.bpm, this.swing);
            this.tick++;
            if (this.external) break;
        }
    }
    pause() {
        this.transportId++;
        if (this.endTimer) {
            clearTimeout(this.endTimer);
            this.endTimer = undefined;
        }
        this.generation++;
        this.fill.reset();
        const pending = this.queued.find((q)=>q.time > (this.engine.context?.currentTime ?? 0));
        if (pending) this.tick = pending.tick;
        this.queued = [];
        this.engine.silence();
        clearInterval(this.timer);
        this.timer = undefined;
        this.onEvent({
            type: "pause",
            time: this.engine.context?.currentTime ?? 0
        });
    }
    stop() {
        this.pause();
        this.tick = 0;
        this.onEvent({
            type: "stop",
            time: this.engine.context?.currentTime ?? 0
        });
    }
}
