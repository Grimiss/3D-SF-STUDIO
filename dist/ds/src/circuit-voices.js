const sfCircuitCache=new WeakMap();
export function circuitVoice(c, out, lane, state, time, v, model) {
    const nine = model === "909", pitch = 2 ** ((v.tune - .5) * 2), decay = 2 ** ((v.decay - .4) * 4), tone = 2 ** ((v.tone - .5) * 2);
    const open = state === 2, tau = [
        nine ? .145 : .25,
        .095,
        .11,
        .15,
        .12,
        open ? .32 : .045,
        .075,
        .025,
        1.25
    ][lane] * decay;
    const length = Math.min(12, Math.max(.09, tau * 9 + .06)), sr = c.sampleRate;
    let bank=sfCircuitCache.get(c);if(!bank)sfCircuitCache.set(c,bank=new Map());
    const key=[model,lane,state,v.tune,v.decay,v.tone].join('|');
    let buffer=bank.get(key);
    if(buffer){bank.delete(key);bank.set(key,buffer);}else{
    buffer = c.createBuffer(1, Math.ceil(length * sr), sr); const data = buffer.getChannelData(0);
    let phase = 0, phase2 = 0, lo = 0, hi = 0, metalLo = 0, metalHi = 0, pcm = 0, pcmClock = 0, seed = Math.random() * 2147483647 | 0;
    const exp = (t, d)=>Math.exp(-t / Math.max(.0001, d));
    const a = (f)=>1 - Math.exp(-2 * Math.PI * Math.min(sr * .44, f) / sr);
    const lowA = a(850 * tone), highA = a(4800 * tone), metalA = a((nine ? 3200 : 3900) * tone), metalB = a(7800 * tone);
    const freqs = [
        205.3,
        304.4,
        369.6,
        522.7,
        800,
        1047.6
    ];
    const modes = [
        317,
        487,
        731,
        1091,
        1583,
        2317,
        3371,
        4877,
        6971,
        9137,
        11239
    ];
    const phases = modes.map(()=>Math.random() * Math.PI * 2);
    const offsets = freqs.map(()=>Math.random());
    for(let n = 0; n < data.length; n++){
        const t = n / sr;
        seed = Math.imul(seed, 1664525) + 1013904223 | 0;
        const noise = seed / 2147483648;
        lo += lowA * (noise - lo);
        hi += highA * (noise - hi);
        const band = hi - lo;
        let y = 0;
        if (lane === 0) {
            const f = (nine ? 55 + 145 * exp(t, .013) + 35 * exp(t, .002) : 49.5 + 34 * exp(t, .006)) * pitch;
            phase += 2 * Math.PI * f / sr;
            const body = Math.sin(phase) * exp(t, tau);
            y = nine ? .86 * Math.tanh(1.7 * body) + .22 * band * exp(t, .004) + .12 * Math.sin(phase * 2) * exp(t, .018) : .94 * body + .065 * Math.sin(phase * 2) * exp(t, .023) + .035 * band * exp(t, .002);
            if (!nine && t > .006) y += .055 * Math.sin(2 * Math.PI * 49.5 * pitch * (t - .006)) * exp(t - .006, tau);
        } else if (lane === 1) {
            const f = (nine ? 185 : 180) * pitch;
            phase += 2 * Math.PI * f * (1 + (nine ? .13 : .025) * exp(t, .012)) / sr;
            phase2 += 2 * Math.PI * (nine ? 330 : 330) * pitch / sr;
            y = .39 * Math.sin(phase) * exp(t, tau * .55) + .23 * Math.sin(phase2) * exp(t, tau * .37) + (nine ? .95 : .78) * band * exp(t, tau) + .19 * (noise - hi) * exp(t, tau * .48);
        } else if (lane === 2) {
            let burst = 0;
            for(let k = 0; k < 4; k++){
                const d = t - k * (nine ? .009 : .011);
                if (d >= 0) burst += exp(d, .0035);
            }
            y = band * (.95 * burst + .64 * (t > .032 ? exp(t - .032, tau) : 0));
        } else if (lane === 3 || lane === 4) {
            const f = (lane === 3 ? nine ? 92 : 100 : nine ? 155 : 165) * pitch;
            phase += 2 * Math.PI * f * (1 + (nine ? .85 : .19) * exp(t, .024)) / sr;
            y = .83 * Math.sin(phase) * exp(t, tau) + .12 * Math.sin(phase * 2.03) * exp(t, tau * .42) + (nine ? .12 : lane === 3 ? .28 : .07) * lo * exp(t, tau * .8);
        } else if (lane === 5 || lane === 8) {
            let raw = 0;
            if (nine) {
                pcmClock += (lane === 5 ? 30000 : 28000) * pitch / sr;
                if (n === 0 || pcmClock >= 1) {
                    pcmClock %= 1;
                    for(let k = 0; k < modes.length; k++)raw += Math.sin(2 * Math.PI * modes[k] * pitch * t + phases[k]) * exp(t, (lane === 5 ? .24 : 2.1) / (1 + k * .13)) / (3 + k * .32);
                    raw += noise * .22;
                    pcm = Math.round(Math.max(-1, Math.min(1, raw)) * 127) / 127;
                }
                raw = pcm;
            } else {
                for(let k = 0; k < freqs.length; k++)raw += ((t * freqs[k] * pitch + offsets[k]) % 1 < .5 ? 1 : -1) / 6;
            }
            metalLo += metalA * (raw - metalLo);
            metalHi += metalB * (raw - metalHi);
            y = (lane === 5 ? 2.2 : 1.9) * (metalHi - metalLo) * exp(t, tau) + (lane === 8 ? .12 : .08) * (raw - metalHi) * exp(t, tau * .42);
        } else if (lane === 6) {
            if (nine) y = (.7 * Math.sin(2 * Math.PI * 850 * pitch * t) + .35 * Math.sin(2 * Math.PI * 1640 * pitch * t)) * exp(t, .012 * decay) + .24 * band * exp(t, .006);
            else {
                const raw = (t * 540 * pitch % 1 < .5 ? 1 : -1) + (t * 800 * pitch % 1 < .5 ? 1 : -1);
                metalLo += a(650 * tone) * (raw - metalLo);
                metalHi += a(2400 * tone) * (raw - metalHi);
                y = .65 * (metalHi - metalLo) * exp(t, tau);
            }
        } else y = (.75 * Math.sin(2 * Math.PI * (nine ? 1900 : 2450) * pitch * t) + .17 * Math.sin(2 * Math.PI * 3100 * pitch * t)) * exp(t, tau * .45);
        data[n] = Math.tanh(y * (lane === 0 ? 2.5 : lane === 1 ? 2.1 : lane === 5 || lane === 8 ? 1.35 : 1.8)) / Math.tanh(1.5) * Math.min(1, t / .00035) * Math.min(1, (length - t) / .008);
    }
        bank.set(key,buffer);
        let bytes=0;for(const b of bank.values())bytes+=b.length*4;
        while((bank.size>48||bytes>24*1024*1024)&&bank.size>1){const oldest=bank.keys().next().value;bytes-=bank.get(oldest).length*4;bank.delete(oldest);}
    }
    if(!out)return length;
    const source = c.createBufferSource();
    source.buffer = buffer;
    source.connect(out);
    source.start(time);
    return length;
}
