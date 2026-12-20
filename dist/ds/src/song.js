export const meters = [
    "2/4",
    "3/4",
    "4/4",
    "5/4",
    "6/8",
    "7/8",
    "9/8",
    "12/8"
];
export const barSteps = (meter)=>{
    const [n, d] = meter.split("/").map(Number);
    return n * 16 / d;
};
export const defaultSong = ()=>({
        mode: "PATTERN",
        loop: false,
        phase: "CONTINUE",
        patternMeters: [
            "4/4",
            "4/4",
            "4/4",
            "4/4"
        ],
        entries: [
            {
                id: "first",
                pattern: 0,
                bars: 1
            }
        ]
    });
export function validateSong(value) {
    const data = value;
    if (!data || ![
        "PATTERN",
        "SONG"
    ].includes(data.mode) || typeof data.loop !== "boolean" || !Array.isArray(data.entries) || data.entries.length > 128) throw Error("Invalid song arrangement");
    if (data.patternMeters !== undefined && (!Array.isArray(data.patternMeters) || data.patternMeters.length !== 4 || data.patternMeters.some((m)=>!meters.includes(m)))) throw Error("Invalid pattern meters");
    if (data.phase !== undefined && ![
        "CONTINUE",
        "RESTART"
    ].includes(data.phase)) throw Error("Invalid lane phase");
    if (data.builder !== undefined && ![
        "PATTERN",
        "INSTRUMENT"
    ].includes(data.builder)) throw Error("Invalid builder");
    const ids = new Set();
    for (const e of data.entries){
        if (!e || typeof e.id !== "string" || !e.id.length || e.id.length > 100 || ids.has(e.id) || !Number.isInteger(e.pattern) || e.pattern < 0 || e.pattern > 3 || e.meter !== undefined && !meters.includes(e.meter) || e.instruments !== undefined && (!Array.isArray(e.instruments) || e.instruments.some((i)=>!Number.isInteger(i) || i < 0 || i > 8) || new Set(e.instruments).size !== e.instruments.length) || !Number.isInteger(e.bars) || e.bars < 1 || e.bars > 64) throw Error("Invalid song row");
        ids.add(e.id);
    }
    return structuredClone(data);
}
export class SongState {
    data = defaultSong();
    meter(pattern) {
        return this.data.patternMeters?.[pattern] ?? "4/4";
    }
    entryMeter(entry) {
        return this.meter(entry.pattern);
    }
    position(tick) {
        const total = this.data.entries.reduce((sum, e)=>sum + e.bars * barSteps(this.entryMeter(e)), 0);
        if (!total || tick < 0 || !this.data.loop && tick >= total) return;
        const local = (tick % total + total) % total;
        let start = 0;
        for(let index = 0; index < this.data.entries.length; index++){
            const entry = this.data.entries[index], steps = barSteps(this.entryMeter(entry)), end = start + entry.bars * steps;
            if (local < end) return {
                meter: this.entryMeter(entry),
                entryStart: Math.floor(tick / total) * total + start,
                barStart: tick - (local - start) % steps,
                globalBar: this.data.entries.slice(0, index).reduce((n, e)=>n + e.bars, 0) + Math.floor((local - start) / steps) + 1,
                index,
                entry,
                bar: Math.floor((local - start) / steps) + 1,
                iteration: Math.floor(tick / total)
            };
            start = end;
        }
    }
}
