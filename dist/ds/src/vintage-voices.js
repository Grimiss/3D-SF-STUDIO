const profiles = {
    cr78: {
        f: [
            62.5,
            340,
            0,
            208,
            400,
            0,
            555,
            2630,
            0
        ],
        d: [
            .1,
            .06,
            .12,
            .15,
            .04,
            .06,
            .06,
            .018,
            .35
        ],
        noise: 2100,
        metal: 0,
        drive: 1.05
    },
    "606": {
        f: [
            58,
            185,
            0,
            110,
            180,
            0,
            780,
            2400,
            0
        ],
        d: [
            .32,
            .19,
            .15,
            .26,
            .21,
            .075,
            .09,
            .04,
            1.3
        ],
        noise: 3600,
        metal: 1,
        drive: 1.4
    },
    kr55: {
        f: [
            65,
            170,
            0,
            145,
            240,
            0,
            680,
            2100,
            0
        ],
        d: [
            .21,
            .13,
            .10,
            .18,
            .13,
            .065,
            .09,
            .025,
            .7
        ],
        noise: 1800,
        metal: 0,
        drive: 1.15
    },
    sr88: {
        f: [
            58,
            200,
            0,
            155,
            250,
            0,
            740,
            2300,
            0
        ],
        d: [
            .22,
            .15,
            .12,
            .20,
            .14,
            .075,
            .09,
            .035,
            .85
        ],
        noise: 2600,
        metal: 0,
        drive: 1.12
    }
};
const caches = new WeakMap();
export function vintageVoice(c, out, lane, state, time, v, model) {
    const p = profiles[model], pitch = 2 ** ((v.tune - .5) * 2), tone = 2 ** ((v.tone - .5) * 2), scale = 2 ** ((v.decay - .4) * 4), sr = c.sampleRate;
    const duration = (lane === 5 && state === 2 ? p.d[5] * 5 : p.d[lane]) * scale;
    const key = [
        model,
        lane,
        state,
        v.tune.toFixed(2),
        v.decay.toFixed(2),
        v.tone.toFixed(2)
    ].join(":");
    let cache = caches.get(c);
    if (!cache) {
        cache = new Map();
        caches.set(c, cache);
    }
    let buffer = cache.get(key);
    if (!buffer) {
        buffer = c.createBuffer(1, Math.ceil(sr * Math.max(.025, duration * 1.6)), sr);
        const data = buffer.getChannelData(0), tau = duration / 4.6;
        const a = (f)=>1 - Math.exp(-2 * Math.PI * Math.min(f, sr * .44) / sr);
        const low = a(400 * tone), mid = a(p.noise * tone), upper = a(8500 * tone), metal = a(4400 * tone);
        let l = 0, m = 0, h = 0, z = 0, phase = 0, seed = 12345678 + lane * 123;
        const E = (t, d)=>Math.exp(-t / Math.max(.0001, d));
        for(let i = 0; i < data.length; i++){
            const t = i / sr;
            seed = Math.imul(seed, 1664525) + 1013904223 | 0;
            const n = seed / 2147483648;
            l += low * (n - l);
            m += mid * (n - m);
            h += upper * (n - h);
            const e = E(t, tau);
            phase += 2 * Math.PI * p.f[lane] * pitch * (1 + (model === "606" ? .22 : .055) * E(t, .008)) / sr;
            let y = 0;
            switch(lane){
                case 0:
                    y = .91 * Math.sin(phase) * e + .08 * Math.sin(phase * 2) * E(t, tau * .35) + .035 * (m - l) * E(t, .002);
                    break;
                case 1:
                    y = .46 * Math.sin(phase) * E(t, tau * .55) + .13 * Math.sin(phase * 1.73) * E(t, tau * .32) + 1.2 * (m - l) * e;
                    break;
                case 2:
                    {
                        let bursts = 0;
                        for(let j = 0; j < 3; j++)if (t >= j * .011) bursts += E(t - j * .011, .003);
                        y = (m - l) * (.75 * bursts + .55 * e);
                        break;
                    }
                case 3:
                case 4:
                    y = .75 * Math.sin(phase) * e + .12 * Math.sin(phase * 2.04) * E(t, tau * .35) + (model === "606" ? .32 : .08) * l * e;
                    break;
                case 5:
                case 8:
                    {
                        let raw = n;
                        if (p.metal) {
                            raw = 0;
                            for (const f of [
                                205.3,
                                304.4,
                                369.6,
                                522.7,
                                800,
                                1047.6
                            ])raw += (t * f * pitch % 1 < .5 ? 1 : -1) / 6;
                        }
                        z += metal * (raw - z);
                        y = (p.metal ? 2.1 : 1.3) * (raw - z) * e + .32 * (h - m) * E(t, tau * .65);
                        break;
                    }
                case 6:
                    y = model === "cr78" ? (.45 * Math.sin(2 * Math.PI * 555 * pitch * t) + .45 * Math.sin(2 * Math.PI * 800 * pitch * t)) * e : .75 * Math.sin(phase) * e + .17 * Math.sin(phase * 1.5) * E(t, tau * .4);
                    break;
                case 7:
                    y = .8 * Math.sin(phase) * e;
                    break;
            }
            data[i] = Math.tanh(y * p.drive) * Math.min(1, t / .0003) * Math.min(1, (data.length - i) / (sr * .004));
        }
        if (cache.size >= 48) cache.delete(cache.keys().next().value);
        cache.set(key, buffer);
    }
    const s = c.createBufferSource();
    s.buffer = buffer;
    s.connect(out);
    s.start(time);
}
