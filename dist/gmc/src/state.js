const names = [
    "Forest Ambience",
    "Rain Texture",
    "Wind Drones",
    "Chimes",
    "Tape Hiss",
    "Distant Voices",
    "Space Hum",
    "Pianos",
    "Textures"
];
const counts = [
    [
        8,
        12
    ],
    [
        4,
        6
    ],
    [
        16,
        3
    ],
    [
        2,
        18
    ],
    [
        10,
        10
    ],
    [
        7,
        20
    ],
    [
        12,
        4
    ],
    [
        6,
        16
    ],
    [
        14,
        8
    ]
];
export const pads = names.map((name, i)=>({
        id: i,
        name,
        buffer: null,
        start: 0,
        end: 1,
        speed: 1,
        reverse: false,
        level: 0.75,
        play: counts[i][0],
        rest: counts[i][1],
        loop: true,
        armed: false
    }));
export function randomCounts(random = Math.random) {
    return {
        play: 1 + Math.floor(random() * 20),
        rest: Math.floor(random() * 21)
    };
}
export function regionDuration(p, duration) {
    return Math.max(0.001, (p.end - p.start) * duration * (p.stretch ?? 1) / p.speed);
}
export function phaseAt(elapsed, duration, play, rest) {
    const interval = Math.floor(Math.max(0, elapsed) / duration);
    const cycle = play + rest;
    return {
        audible: interval % cycle < play,
        interval,
        position: Math.max(0, elapsed) % duration / duration,
        remaining: cycle - interval % cycle
    };
}
export const settings = (p)=>{
    const { buffer, ...s } = p;
    return s;
};
