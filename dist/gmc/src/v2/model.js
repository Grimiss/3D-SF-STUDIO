export const modeOf = (p)=>p.mode ?? (p.loop ? "CYCLE" : "ONE SHOT");
export const padDefaults = {
    pitch: 0,
    stretch: 1,
    fadeIn: 0,
    fadeOut: 0,
    crossfade: 0,
    pan: 0,
    probability: 1,
    every: 1,
    retrigger: "layer"
};
export const defaultFX = ()=>({
        characterAmount: 1,
        characterBypass: false,
        filterBypass: false,
        bandwidth: 22000,
        saturation: 0,
        filter: 22000,
        resonance: 0.707,
        stutter: false,
        stutterSeconds: 0.125,
        reverse: false,
        pitch: 0,
        delayTime: 0.31,
        delayFeedback: 0.32
    });
export const studio = {
    fx: defaultFX(),
    automation: {
        length: 8,
        events: [],
        enabled: true
    },
    scenes: [],
    arrangement: [],
    loopSong: false,
    loopScene: false
};
export function replaceStudio(s) {
    Object.assign(studio, s);
}
export function sceneSeconds(s) {
    return s.units === "bars" ? s.duration * 4 * 60 / s.midi.bpm : s.duration;
}
export function songSeconds(state) {
    return state.arrangement.reduce((n, step)=>{
        const s = state.scenes.find((s)=>s.id === step.scene);
        if (!s) throw new Error("Arrangement references a missing scene");
        return n + sceneSeconds(s) * step.repeat;
    }, 0);
}
export function cycleAllowed(p, cycle, random = Math.random) {
    return cycle % (p.every ?? 1) === 0 && random() < (p.probability ?? 1);
}
