export const names = [
    "KICK",
    "SNARE",
    "CLOSED HI-HAT",
    "OPEN HI-HAT",
    "CLAP",
    "CLAVES",
    "TOMS",
    "PERCUSSION",
    "CYMBAL"
];
export const emptyPattern = ()=>names.map(()=>({
            steps: Array(16).fill(0),
            length: 16
        }));
export const demo = ()=>{
    const p = emptyPattern();
    [
        [
            0,
            4,
            8,
            12
        ],
        [
            4,
            12
        ],
        [
            4,
            12
        ],
        [
            0,
            8
        ],
        [
            4,
            12
        ],
        [
            0,
            2,
            4,
            6,
            8,
            10,
            12,
            14
        ],
        [
            2,
            10
        ],
        [
            1,
            5,
            9,
            13
        ],
        [
            4,
            12
        ]
    ].forEach((s, i)=>s.forEach((n)=>p[i].steps[n] = 1));
    [
        16,
        12,
        16,
        7,
        11,
        16,
        9,
        5,
        13
    ].forEach((l, i)=>p[i].length = l);
    return p;
};
export const clone = (x)=>structuredClone(x);
export const position = (tick, length)=>tick % length;
export const interval = (tick, bpm, swing)=>60 / bpm / 4 * (tick % 2 ? 1 - swing : 1 + swing);
export const voices = names.map(()=>({
        level: 0.7,
        tune: 0.5,
        decay: 0.5,
        tone: 0.5,
        mode: "analog",
        start: 0,
        end: 1,
        pitch: 0.5,
        reverse: false
    }));
export const isAudible = (lane, muted, solo)=>!muted[lane] && (!solo.some(Boolean) || !!solo[lane]);
export const slotCount = (lane)=>lane < 6 ? 1 : 2;
export const oldLaneOrder = [
    0,
    1,
    2,
    3,
    5,
    6,
    4,
    7,
    8
];
