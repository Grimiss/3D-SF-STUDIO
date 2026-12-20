import { Engine } from "./audio.js";
import { kits } from "./kits.js";
import { slotCount, oldLaneOrder } from "./state.js";
const categories = [
    "KICK",
    "SNARE",
    "CLAP",
    "HAT",
    "TOM",
    "CYMBAL",
    "PERC",
    "FX"
];
const types = [
    "KICK",
    "SNARE",
    "HAT",
    "HAT",
    "CLAP",
    "PERC",
    "TOM",
    "PERC",
    "CYMBAL"
];
const db = ()=>new Promise((resolve, reject)=>{
        const r = indexedDB.open("DSM9-library", 1);
        r.onupgradeneeded = ()=>r.result.createObjectStore("data");
        r.onsuccess = ()=>resolve(r.result);
        r.onerror = ()=>reject(r.error);
    });
async function store(key, value) {
    const d = await db();
    return new Promise((resolve, reject)=>{
        const tx = d.transaction("data", value === undefined ? "readonly" : "readwrite");
        const s = tx.objectStore("data"), r = value === undefined ? s.get(key) : s.put(value, key);
        tx.oncomplete = ()=>{
            d.close();
            resolve(r.result);
        };
        tx.onerror = ()=>{
            d.close();
            reject(tx.error);
        };
    });
}
export class KitBuilder {
    dialog;
    engine;
    voices;
    names;
    changed;
    padNames;
    libraryChoke = {};
    aliases = [];
    chosen;
    defaultKit = "";
    activeKit = "";
    nextPadSlot = Array(9).fill(0);
    lane = 0;
    slot = 0;
    refs = Array.from({
        length: 9
    }, ()=>[
            null,
            null
        ]);
    samples = [];
    saved = [];
    cats = [
        ...categories
    ];
    category = "KICK";
    user = false;
    sort = "NAME";
    asc = true;
    view = "LIBRARY";
    draft;
    stream;
    recorder;
    timer;
    started = 0;
    ready;
    selectedUser;
    constructor(dialog, engine, voices, names, changed, padNames){
        this.dialog = dialog;
        this.engine = engine;
        this.voices = voices;
        this.names = names;
        this.changed = changed;
        this.padNames = padNames;
        dialog.innerHTML = '<div class="kb-shell"><header class="kb-head"><strong>DSM9</strong><i class="kb-stripes"><em></em><em></em><em></em></i><span>DRUM &amp; SAMPLE MACHINE</span><b>KIT BUILDER</b><button data-act="close">×</button></header><div class="kb-kit"><strong>KIT MEMORY</strong><div class="kb-kit-picker"><select id="kb-kits" aria-label="Kit selection"></select><button id="kb-kit-display" aria-haspopup="listbox" aria-expanded="false"></button><div id="kb-kit-menu" role="listbox" hidden></div></div><button data-act="prevkit">◀</button><button data-act="nextkit">▶</button><input id="kb-kit-name" placeholder="NEW KIT NAME"><button data-act="savekit">SAVE KIT</button><button data-act="loadkit">LOAD KIT</button><button data-act="rhythmplay">▶</button><button data-act="rhythmpause" aria-label="Pause"><i class="kb-pause-icon" aria-hidden="true"></i></button><button data-act="userkit">USER KIT</button><button data-act="setdefault">SET DEFAULT</button></div><div class="kb-body"><div class="kb-left"><div id="kb-pads"></div><div class="kb-choke"><strong>CHOKE</strong><div id="kb-groups"></div><nav><button data-act="audition">AUDITION SLOT</button><button data-act="empty">UNASSIGN</button><button data-act="default">DEFAULT SOUND</button></nav></div></div><div class="kb-right"><nav><button data-act="library">LIBRARY</button><button data-act="sampler">SAMPLER</button></nav><div id="kb-panel"></div></div></div><output id="kb-status"></output></div>';
        dialog.addEventListener("click", (e)=>{
            const b = e.target.closest("button[data-act]");
            if (b) void this.action(b.dataset.act).catch((err)=>this.status(String(err)));
        });
        const fit = ()=>{
            const s = Math.min((innerWidth - 24) / 1600, (innerHeight - 24) / 850, 1);
            dialog.style.width = 1600 * s + "px";
            dialog.style.height = 850 * s + "px";
            dialog.style.setProperty("--kb-scale", String(s));
            dialog.style.left = (innerWidth - 1600 * s) / 2 + "px";
            dialog.style.top = (innerHeight - 850 * s) / 2 + "px";
        };
        window.addEventListener("resize", fit);
        fit();
        const header = dialog.querySelector(".kb-head");
        header.onpointerdown = (e)=>{
            if (e.button !== 0 || e.target.closest("button")) return;
            const r = dialog.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
            header.setPointerCapture(e.pointerId);
            header.onpointermove = (p)=>{
                dialog.style.left = Math.max(0, Math.min(innerWidth - r.width, p.clientX - dx)) + "px";
                dialog.style.top = Math.max(0, Math.min(innerHeight - r.height, p.clientY - dy)) + "px";
            };
            header.onpointerup = header.onpointercancel = ()=>{
                header.onpointermove = null;
            };
        };
        this.el("kb-kits").onchange = ()=>this.syncDefault();
        const display = this.el("kb-kit-display"), menu = this.el("kb-kit-menu");
        const close = ()=>{
            menu.hidden = true;
            display.setAttribute("aria-expanded", "false");
        };
        display.onclick = ()=>{
            if (!menu.hidden) {
                close();
                return;
            }
            this.syncDefault();
            menu.hidden = false;
            display.setAttribute("aria-expanded", "true");
        };
        dialog.addEventListener("pointerdown", (e)=>{
            if (!e.target.closest(".kb-kit-picker")) close();
        });
        display.onkeydown = (e)=>{
            if (e.key === "Escape") close();
        };
        menu.onkeydown = (e)=>{
            if (e.key === "Escape") {
                close();
                display.focus();
            }
        };
        const previous = engine.onSoundActivity;
        engine.onSoundActivity = (i, j, d)=>{
            previous?.(i, j, d);
            if (!dialog.open) return;
            window.setTimeout(()=>{
                const led = dialog.querySelector('[data-kbled="' + i + ':' + j + '"]');
                if (!led) return;
                led.classList.add("active");
                window.setTimeout(()=>led.classList.remove("active"), 100);
            }, d);
        };
        new MutationObserver(()=>this.syncTransport()).observe(document.getElementById("play"), {
            attributes: true,
            attributeFilter: [
                "class"
            ]
        });
        dialog.addEventListener("close", ()=>{
            this.stop();
            this.stream?.getTracks().forEach((t)=>t.stop());
            this.changed();
        });
        this.ready = Promise.all([
            store("samples"),
            store("kits"),
            store("categories"),
            store("aliases"),
            store("defaultKit"),
            store("libraryChoke")
        ]).then(([s, k, c, a, d, g])=>{
            this.samples = s ?? [];
            this.saved = k ?? [];
            this.cats = c ?? categories;
            this.aliases = a ?? [];
            this.defaultKit = d ?? "";
            this.libraryChoke = g ?? {};
        }).catch((e)=>this.status("Storage unavailable: " + e));
    }
    syncTransport() {
        const playing = document.getElementById("play")?.classList.contains("active");
        this.dialog.querySelector('[data-act="rhythmplay"]')?.classList.toggle("lit", !playing);
        this.dialog.querySelector('[data-act="rhythmpause"]')?.classList.toggle("lit", !!playing);
    }
    syncDefault() {
        const select = this.el("kb-kits"), display = this.el("kb-kit-display"), menu = this.el("kb-kit-menu");
        display.textContent = select.selectedOptions[0]?.textContent ?? "SELECT KIT";
        menu.replaceChildren(...Array.from(select.options, (o)=>{
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = o.textContent;
            button.setAttribute("role", "option");
            button.setAttribute("aria-selected", String(o.selected));
            button.onclick = ()=>{
                select.value = o.value;
                menu.hidden = true;
                display.setAttribute("aria-expanded", "false");
                this.syncDefault();
                display.focus();
            };
            return button;
        }));
        this.dialog.querySelector('[data-act="setdefault"]')?.classList.toggle("lit", this.el("kb-kits").value === this.defaultKit);
    }
    async restoreDefault() {
        await this.ready;
        if (!this.defaultKit) return;
        this.render();
        this.el("kb-kits").value = this.defaultKit;
        await this.action("loadkit");
    }
    el(id) {
        return this.dialog.querySelector("#" + id);
    }
    status(s) {
        this.el("kb-status").textContent = s;
    }
    button(text, fn) {
        const b = document.createElement("button");
        b.textContent = text;
        b.onclick = fn;
        return b;
    }
    name(r, lane, slot) {
        if (!this.engine.assigned[lane][slot]) return "EMPTY";
        return r?.alias ?? (r?.user ? this.samples.find((s)=>s.id === r.user)?.name ?? "MISSING SAMPLE" : r ? this.names[r.lane] + " " + r.kit.toUpperCase() : lane === 6 ? slot ? "HIGH TOM" : "LOW TOM" : this.names[lane] + (slotCount(lane) === 1 ? "" : " " + (slot + 1)));
    }
    buffer(s) {
        const c = this.engine.context;
        const b = c.createBuffer(s.channels.length, s.channels[0].length, s.rate);
        s.channels.forEach((v, i)=>b.copyToChannel(new Float32Array(v), i));
        return b;
    }
    apply(lane, slot, r) {
        this.refs[lane][slot] = r;
        const sample = r?.user ? this.samples.find((s)=>s.id === r.user) : undefined;
        this.engine.customSounds[lane][slot] = r ? {
            kit: r.kit,
            lane: r.lane,
            variant: r.variant,
            ...sample ? {
                sample: this.buffer(sample)
            } : {}
        } : undefined;
        if (r?.alias || sample) this.padNames.set(lane + ":" + slot, r?.alias ?? sample.name);
        else this.padNames.delete(lane + ":" + slot);
    }
    factoryReset() {
        this.engine.secondary = this.voices.map((v)=>({
                ...v,
                tune: .5,
                decay: .5,
                tone: .5
            }));
        for(let i = 0; i < 9; i++){
            for(let j = 0; j < 2; j++)this.engine.setSoundDrive(i, j, 0);
            for (const key of [
                "compression",
                "reverb",
                "delay"
            ]){
                this.engine.setChannelFXEnabled(i, key, false);
                this.engine.setChannelFX(i, key, .5);
            }
        }
        this.engine.assigned = Array.from({
            length: 9
        }, (_, i)=>[
                true,
                slotCount(i) === 2
            ]);
        this.engine.mirror.forEach((_, i)=>this.engine.setMirror(i, false));
        this.refs = Array.from({
            length: 9
        }, ()=>[
                null,
                null
            ]);
        this.engine.customSounds = Array.from({
            length: 9
        }, ()=>[
                undefined,
                undefined
            ]);
        this.engine.choke = Array.from({
            length: 9
        }, (_, i)=>Array.from({
                length: 2
            }, ()=>({
                    group: i === 2 || i === 3 ? 1 : 0,
                    self: false
                })));
        this.changed();
    }
    async open() {
        await this.ready;
        this.render();
        if (!this.dialog.open) this.dialog.show();
        this.syncTransport();
    }
    render() {
        const pads = this.el("kb-pads");
        pads.replaceChildren();
        this.refs.forEach((row, i)=>{
            const p = document.createElement("section");
            p.classList.add("kb-trigger-pad");
            p.tabIndex = 0;
            p.setAttribute("aria-label", "Audition channel " + (i + 1));
            const hit = ()=>{
                const slots = Array.from({
                    length: slotCount(i)
                }, (_, j)=>j).filter((j)=>this.engine.assigned[i][j]);
                if (!slots.length) return;
                const j = slots.includes(this.nextPadSlot[i]) ? this.nextPadSlot[i] : slots[0];
                this.nextPadSlot[i] = slots[(slots.indexOf(j) + 1) % slots.length];
                this.lane = i;
                this.slot = j;
                this.render();
                void this.audition(i, j).catch((e)=>this.status(String(e)));
            };
            p.onclick = (e)=>{
                if (!e.target.closest("button")) hit();
            };
            p.onkeydown = (e)=>{
                if (e.target === p && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    hit();
                }
            };
            const n = document.createElement("strong");
            n.textContent = String(i + 1).padStart(2, "0");
            p.append(n);
            const leds = document.createElement("div");
            leds.className = "kb-leds";
            row.slice(0, slotCount(i)).forEach((_, j)=>{
                if (this.engine.assigned[i][j]) {
                    const led = document.createElement("i");
                    led.dataset.kbled = i + ":" + j;
                    leds.append(led);
                }
            });
            p.append(leds);
            const choke = document.createElement("span");
            choke.className = "kb-pad-choke";
            choke.textContent = "CHOKE: " + row.slice(0, slotCount(i)).map((_, j)=>this.engine.assigned[i][j] ? this.engine.choke[i][j].group || "OFF" : "—").join(" / ");
            p.append(choke);
            const strips = document.createElement("div");
            strips.className = "kb-pad-strips";
            row.slice(0, slotCount(i)).forEach((r, j)=>{
                const b = this.button(j + 1 + "  " + this.name(r, i, j), ()=>{
                    this.lane = i;
                    this.slot = j;
                    this.render();
                });
                b.className = i === this.lane && j === this.slot ? "selected" : "";
                strips.append(b);
            });
            p.append(strips);
            pads.append(p);
        });
        const groups = this.el("kb-groups");
        groups.replaceChildren(...[
            0,
            1,
            2,
            3,
            4
        ].map((g)=>{
            const b = this.button(g ? String(g) : "OFF", ()=>{
                this.engine.choke[this.lane][this.slot].group = g;
                this.render();
            });
            b.classList.toggle("lit", this.engine.choke[this.lane][this.slot].group === g);
            return b;
        }));
        const select = this.el("kb-kits");
        const old = select.value;
        select.replaceChildren(...[
            "classic",
            ...Object.keys(kits)
        ].map((id)=>new Option(id === "classic" ? "DSM9 ORIGINAL" : kits[id].label, "factory:" + id)), ...this.saved.map((k)=>new Option(k.name, k.name)));
        select.value = old || this.activeKit || "factory:" + this.engine.kit;
        this.syncDefault();
        this.dialog.querySelectorAll(".kb-right>nav button").forEach((b)=>b.classList.toggle("lit", b.textContent === this.view));
        if (this.view === "LIBRARY") this.library();
        else this.sampler();
    }
    async audition(lane = this.lane, slot = this.slot) {
        await this.engine.unlock();
        this.engine.trigger(lane, slot + 1, this.engine.context.currentTime, this.voices[lane]);
    }
    async preview(r) {
        await this.engine.unlock();
        const lane = this.lane, slot = this.slot, old = this.refs[lane][slot], assigned = this.engine.assigned[lane][slot];
        this.engine.assigned[lane][slot] = true;
        this.apply(lane, slot, r);
        try {
            this.engine.trigger(lane, slot + 1, this.engine.context.currentTime, this.voices[lane]);
        } finally{
            this.apply(lane, slot, old);
            this.engine.assigned[lane][slot] = assigned;
        }
    }
    chokeKey(r) {
        return r.user ? "user:" + r.user : r.alias ? "alias:" + JSON.stringify([
            r.kit,
            r.lane,
            r.variant,
            r.alias
        ]) : JSON.stringify([
            r.kit,
            r.lane,
            r.variant
        ]);
    }
    async assign(r) {
        await this.engine.unlock();
        this.engine.setAssigned(this.lane, this.slot, true);
        this.apply(this.lane, this.slot, r);
        this.engine.choke[this.lane][this.slot].group = this.libraryChoke[this.chokeKey(r)] ?? 0;
        this.changed();
        this.render();
    }
    library() {
        const panel = this.el("kb-panel");
        panel.replaceChildren();
        const nav = document.createElement("nav");
        for (const cat of [
            ...this.cats,
            "USER"
        ]){
            const b = this.button(cat, ()=>{
                this.user = cat === "USER";
                if (!this.user) this.category = cat;
                this.chosen = undefined;
                this.library();
            });
            b.classList.toggle("lit", this.user ? cat === "USER" : cat === this.category);
            nav.append(b);
        }
        panel.append(nav);
        const list = document.createElement("div");
        list.className = "kb-list";
        panel.append(list);
        const heading = document.createElement("div");
        heading.className = "kb-columns";
        heading.innerHTML = "<span>KIT NAME</span><span>INSTRUMENT</span><span>INSTRUMENT NAME</span><span>CHOKE</span><span></span>";
        list.append(heading);
        const row = (type, name, r)=>{
            const line = document.createElement("div");
            const kit = document.createElement("span"), t = document.createElement("span"), n = document.createElement("span");
            kit.textContent = r.user || r.alias ? "USER KIT" : r.kit === "classic" ? "DSM9 ORIGINAL" : kits[r.kit].label;
            t.textContent = type;
            n.textContent = name;
            const choose = ()=>{
                this.chosen = r;
                this.selectedUser = r.user;
                list.querySelectorAll(".selected").forEach((x)=>x.classList.remove("selected"));
                line.classList.add("selected");
            };
            line.onclick = choose;
            line.ondblclick = ()=>{
                choose();
                void this.preview(r);
            };
            const group = document.createElement("select");
            group.className = "kb-library-choke";
            group.setAttribute("aria-label", "Default choke for " + name);
            for(let g = 0; g <= 4; g++)group.append(new Option(g ? String(g) : "OFF", String(g)));
            const key = this.chokeKey(r);
            group.value = String(this.libraryChoke[key] ?? 0);
            group.onclick = (e)=>e.stopPropagation();
            group.ondblclick = (e)=>e.stopPropagation();
            group.onchange = ()=>{
                this.libraryChoke[key] = Number(group.value);
                void store("libraryChoke", this.libraryChoke).catch((e)=>this.status(String(e)));
            };
            line.append(kit, t, n, group, this.button("▶", ()=>{
                choose();
                void this.preview(r);
            }));
            if (JSON.stringify(this.chosen) === JSON.stringify(r)) line.classList.add("selected");
            list.append(line);
        };
        if (this.user) {
            this.aliases.forEach((r)=>row(types[r.lane], r.alias, r));
            const head = document.createElement("div");
            for (const key of [
                "TYPE",
                "NAME"
            ])head.append(this.button(key + (this.sort === key ? this.asc ? " ▲" : " ▼" : ""), ()=>{
                this.asc = this.sort === key ? !this.asc : true;
                this.sort = key;
                this.library();
            }));
            list.append(head);
            [
                ...this.samples
            ].sort((a, b)=>(this.asc ? 1 : -1) * (this.sort === "TYPE" ? a.types.join(",").localeCompare(b.types.join(",")) : a.name.localeCompare(b.name))).forEach((s)=>row(s.types.join(", "), s.name, {
                    kit: "classic",
                    lane: this.lane,
                    variant: 1,
                    user: s.id
                }));
        } else for (const kit of [
            "classic",
            ...Object.keys(kits)
        ])this.names.forEach((name, lane)=>{
            if (types[lane] !== this.category) return;
            if (kit === "sr88" && ![
                0,
                1,
                2,
                8
            ].includes(lane)) return;
            for (const variant of lane === 6 ? [
                1,
                2
            ] : [
                1
            ])row(this.category, (kit === "classic" ? "DSM9" : kits[kit].label) + " " + (lane === 6 ? variant === 1 ? "LOW TOM" : "HIGH TOM" : name), {
                kit,
                lane,
                variant
            });
        });
        const controls = document.createElement("nav");
        for (const [label, act] of [
            [
                "IMPORT",
                "import"
            ],
            [
                "NEW CATEGORY",
                "category"
            ],
            [
                "RENAME",
                "rename"
            ],
            [
                "CATEGORIES",
                "categorize"
            ]
        ])controls.append(this.button(label, ()=>void this.action(act).catch((e)=>this.status(String(e)))));
        controls.append(this.button("AUDITION", ()=>{
            if (this.chosen) void this.preview(this.chosen);
        }), this.button("ASSIGN", ()=>{
            if (this.chosen) void this.assign(this.chosen);
        }));
        panel.append(controls);
    }
    sampler() {
        const p = this.el("kb-panel");
        p.innerHTML = '<div class="kb-counter" id="kb-counter">00.000 / 05.000</div><canvas id="kb-wave" width="680" height="160"></canvas><label>START <input id="kb-start" type="range" min="0" max="1000" value="0"></label><label>END <input id="kb-end" type="range" min="0" max="1000" value="1000"></label><label>INPUT <select id="kb-input"><option value="">DEFAULT INPUT</option></select></label><nav><button data-act="rec">REC</button><button data-act="stop">STOP</button><button data-act="play">PLAY</button><button data-act="import">IMPORT</button><button data-act="normalise">NORMALISE</button><button data-act="savesample">SAVE</button></nav>';
        const max = this.draft ? Math.min(1000, Math.floor(5000 / this.draft.duration)) : 1000;
        this.el("kb-end").value = String(max);
        this.el("kb-start").oninput = ()=>this.wave();
        this.el("kb-end").oninput = ()=>this.wave();
        void navigator.mediaDevices?.enumerateDevices().then((ds)=>{
            const select = this.dialog.querySelector("#kb-input");
            if (select) ds.filter((d)=>d.kind === "audioinput").forEach((d, i)=>select.append(new Option(d.label || "INPUT " + (i + 1), d.deviceId)));
        }).catch(()=>{});
        this.wave();
    }
    wave() {
        const b = this.draft, canvas = this.el("kb-wave"), g = canvas.getContext("2d");
        g.fillStyle = "#130909";
        g.fillRect(0, 0, canvas.width, canvas.height);
        if (!b) return;
        const data = b.getChannelData(0);
        g.strokeStyle = "#ff5b50";
        g.beginPath();
        for(let x = 0; x < canvas.width; x++){
            let peak = 0;
            const start = Math.floor(x * data.length / canvas.width), end = Math.floor((x + 1) * data.length / canvas.width);
            for(let i = start; i < end; i++)peak = Math.max(peak, Math.abs(data[i]));
            g.moveTo(x, 80 - peak * 75);
            g.lineTo(x, 80 + peak * 75);
        }
        g.stroke();
        g.strokeStyle = "#ffe1b9";
        for (const id of [
            "kb-start",
            "kb-end"
        ]){
            const x = Number(this.el(id).value) * canvas.width / 1000;
            g.beginPath();
            g.moveTo(x, 0);
            g.lineTo(x, 160);
            g.stroke();
        }
        this.el("kb-counter").textContent = b.duration.toFixed(3).padStart(6, "0") + " / 05.000";
    }
    async decode(blob) {
        await this.engine.unlock();
        const b = await this.engine.context.decodeAudioData(await blob.arrayBuffer());
        let start = 0;
        const ch = b.getChannelData(0);
        while(start < ch.length - 1 && Math.abs(ch[start]) < .003)start++;
        const out = this.engine.context.createBuffer(b.numberOfChannels, b.length - start, b.sampleRate);
        for(let i = 0; i < b.numberOfChannels; i++)out.copyToChannel(b.getChannelData(i).slice(start), i);
        this.draft = out;
        this.view = "SAMPLER";
        this.render();
        if (out.duration > 5) this.status("Select a region of 5 seconds or less.");
    }
    trim() {
        if (!this.draft) throw Error("No sample");
        const b = this.draft, start = Math.floor(Number(this.el("kb-start").value) * b.length / 1000), end = Math.min(b.length, Math.floor(Number(this.el("kb-end").value) * b.length / 1000));
        if (end <= start || end - start > 5 * b.sampleRate) throw Error("Select a region of 0–5 seconds");
        const out = this.engine.context.createBuffer(b.numberOfChannels, end - start, b.sampleRate);
        for(let i = 0; i < b.numberOfChannels; i++)out.copyToChannel(b.getChannelData(i).slice(start, end), i);
        return out;
    }
    stop() {
        if (this.timer !== undefined) window.clearInterval(this.timer);
        this.timer = undefined;
        if (this.recorder?.state === "recording") this.recorder.stop();
    }
    async action(act) {
        await this.ready;
        switch(act){
            case "rhythmplay":
                document.getElementById(document.getElementById("play")?.classList.contains("active") ? "pause" : "play")?.click();
                break;
            case "rhythmpause":
                document.getElementById("pause")?.click();
                break;
            case "prevkit":
            case "nextkit":
                {
                    const s = this.el("kb-kits");
                    s.selectedIndex = (s.selectedIndex + (act === "nextkit" ? 1 : s.length - 1)) % s.length;
                    this.syncDefault();
                    break;
                }
            case "userkit":
                this.user = true;
                this.view = "LIBRARY";
                this.render();
                break;
            case "setdefault":
                this.defaultKit = this.el("kb-kits").value;
                await store("defaultKit", this.defaultKit);
                this.syncDefault();
                break;
            case "close":
                this.dialog.close();
                break;
            case "library":
                this.stop();
                this.view = "LIBRARY";
                this.render();
                break;
            case "sampler":
                this.view = "SAMPLER";
                this.render();
                break;
            case "audition":
                await this.audition();
                break;
            case "empty":
                if (this.lane < 6) throw Error("Single-sound channels require one sound");
                if (!this.engine.assigned[this.lane][1 - this.slot]) throw Error("Keep at least one sound assigned");
                this.engine.setAssigned(this.lane, this.slot, false);
                this.apply(this.lane, this.slot, null);
                this.changed();
                this.render();
                break;
            case "default":
                this.engine.setAssigned(this.lane, this.slot, true);
                this.apply(this.lane, this.slot, null);
                this.changed();
                this.render();
                break;
            case "import":
                {
                    const f = document.createElement("input");
                    f.type = "file";
                    f.accept = "audio/*";
                    f.onchange = ()=>{
                        if (f.files?.[0]) void this.decode(f.files[0]).catch((e)=>this.status(String(e)));
                    };
                    f.click();
                    break;
                }
            case "category":
                {
                    const n = prompt("New category")?.trim();
                    if (n && !this.cats.includes(n)) {
                        this.cats.push(n);
                        await store("categories", this.cats);
                    }
                    break;
                }
            case "rename":
                if (this.chosen && !this.chosen.user) {
                    const n = prompt("User sound name", this.chosen.alias ?? this.names[this.chosen.lane])?.trim();
                    if (n) {
                        this.aliases.push({
                            ...this.chosen,
                            alias: n
                        });
                        await store("aliases", this.aliases);
                        this.user = true;
                        this.render();
                    }
                    break;
                }
            case "categorize":
                {
                    const s = this.samples.find((s)=>s.id === this.selectedUser);
                    if (!s) throw Error("Audition or assign a USER sample first");
                    if (act === "rename") {
                        const n = prompt("Sample name", s.name)?.trim();
                        if (n) s.name = n;
                    } else {
                        const n = prompt("Categories, comma separated: " + this.cats.join(", "), s.types.join(", "));
                        if (n !== null) s.types = n.split(",").map((x)=>x.trim()).filter(Boolean);
                    }
                    await store("samples", this.samples);
                    this.render();
                    break;
                }
            case "rec":
                {
                    if (this.recorder?.state === "recording") break;
                    await this.engine.unlock();
                    const id = this.el("kb-input").value;
                    this.stream = await navigator.mediaDevices.getUserMedia({
                        audio: {
                            deviceId: id ? {
                                exact: id
                            } : undefined,
                            sampleRate: 44100,
                            echoCancellation: false,
                            noiseSuppression: false,
                            autoGainControl: false
                        }
                    });
                    const r = new MediaRecorder(this.stream), chunks = [];
                    this.recorder = r;
                    r.ondataavailable = (e)=>chunks.push(e.data);
                    r.onstop = ()=>{
                        this.stream?.getTracks().forEach((t)=>t.stop());
                        void this.decode(new Blob(chunks, {
                            type: r.mimeType
                        })).catch((e)=>this.status(String(e)));
                    };
                    r.start();
                    this.started = performance.now();
                    this.timer = window.setInterval(()=>{
                        const t = Math.min(5, (performance.now() - this.started) / 1000);
                        const counter = this.dialog.querySelector("#kb-counter");
                        if (counter) counter.textContent = t.toFixed(3).padStart(6, "0") + " / 05.000";
                        if (t >= 5) this.stop();
                    }, 30);
                    break;
                }
            case "stop":
                this.stop();
                break;
            case "play":
                {
                    await this.engine.unlock();
                    const s = this.engine.context.createBufferSource();
                    s.buffer = this.trim();
                    s.connect(window.parent.sfAudio.drums());
                    s.start();
                    break;
                }
            case "normalise":
                {
                    const b = this.trim();
                    let peak = 0;
                    for(let i = 0; i < b.numberOfChannels; i++)for (const x of b.getChannelData(i))peak = Math.max(peak, Math.abs(x));
                    if (peak > 0) for(let i = 0; i < b.numberOfChannels; i++){
                        const ch = b.getChannelData(i);
                        for(let j = 0; j < ch.length; j++)ch[j] /= peak;
                    }
                    this.draft = b;
                    this.sampler();
                    break;
                }
            case "savesample":
                {
                    const b = this.trim(), name = prompt("Sample name")?.trim();
                    if (!name) break;
                    const cat = prompt("Categories, comma separated: " + this.cats.join(", "), this.category);
                    if (cat === null) break;
                    const s = {
                        id: crypto.randomUUID(),
                        name,
                        types: cat.split(",").map((x)=>x.trim()).filter(Boolean),
                        rate: b.sampleRate,
                        channels: Array.from({
                            length: b.numberOfChannels
                        }, (_, i)=>b.getChannelData(i).slice())
                    };
                    this.samples.push(s);
                    await store("samples", this.samples);
                    await this.assign({
                        kit: "classic",
                        lane: this.lane,
                        variant: 1,
                        user: s.id
                    });
                    this.status("Saved and assigned");
                    break;
                }
            case "savekit":
                {
                    const name = this.el("kb-kit-name").value.trim();
                    if (!name) throw Error("Enter kit name");
                    if (this.saved.some((k)=>k.name === name && k.version !== 2)) throw Error("Use a new name to preserve the original legacy kit");
                    this.saved = this.saved.filter((k)=>k.name !== name);
                    this.saved.push({
                        version: 2,
                        name,
                        assigned: structuredClone(this.engine.assigned),
                        pan: [
                            ...this.engine.pan
                        ],
                        aux: structuredClone(this.engine.aux),
                        channelFX: structuredClone(this.engine.channelFX),
                        enabled: structuredClone(this.engine.channelFXEnabled),
                        fx: {
                            ...this.engine.fx
                        },
                        fxEnabled: {
                            ...this.engine.fxEnabled
                        },
                        masterLevel: this.engine.masterLevel,
                        primary: this.voices.map(({ sample, ...v })=>v),
                        secondary: this.engine.secondary.map(({ sample, ...v })=>v),
                        drive: structuredClone(this.engine.soundDrive),
                        mirror: [
                            ...this.engine.mirror
                        ],
                        refs: structuredClone(this.refs),
                        choke: structuredClone(this.engine.choke),
                        kit: this.engine.kit
                    });
                    await store("kits", this.saved);
                    this.render();
                    this.status("Kit saved");
                    break;
                }
            case "loadkit":
                {
                    const selection = this.el("kb-kits").value;
                    if (selection.startsWith("factory:")) {
                        const select = document.getElementById("kit");
                        select.value = selection.slice(8);
                        select.dispatchEvent(new Event("change"));
                        this.activeKit = selection;
                        this.render();
                        break;
                    }
                    const k = this.saved.find((k)=>k.name === this.el("kb-kits").value);
                    if (!k) break;
                    await this.engine.unlock();
                    this.activeKit = k.name;
                    if (k.version !== 2) {
                        if (!confirm("Legacy 18-sound kit: load a converted copy? Six alternate assignments will remain in the original saved kit. Save under a new name.")) break;
                        this.engine.kit = k.kit;
                        this.engine.assigned = Array.from({
                            length: 9
                        }, (_, i)=>[
                                true,
                                slotCount(i) === 2
                            ]);
                        this.engine.choke = oldLaneOrder.map((i)=>structuredClone(k.choke[i]));
                        oldLaneOrder.forEach((old, i)=>k.refs[old].forEach((r, j)=>this.apply(i, j, j >= slotCount(i) ? null : r ? {
                                    ...r,
                                    lane: oldLaneOrder.indexOf(r.lane)
                                } : null)));
                    } else {
                        this.engine.kit = k.kit;
                        this.engine.assigned = k.assigned ? structuredClone(k.assigned) : Array.from({
                            length: 9
                        }, (_, i)=>[
                                true,
                                slotCount(i) === 2
                            ]);
                        this.engine.choke = structuredClone(k.choke);
                        k.refs.forEach((row, i)=>row.forEach((r, j)=>this.apply(i, j, r)));
                        if (k.primary) k.primary.forEach((v, i)=>Object.assign(this.voices[i], v));
                        if (k.secondary) this.engine.secondary = structuredClone(k.secondary);
                        if (k.drive) k.drive.forEach((row, i)=>row.forEach((v, j)=>this.engine.setSoundDrive(i, j, v)));
                        if (k.pan) k.pan.forEach((v, i)=>this.engine.setPan(i, v));
                        if (k.mirror) k.mirror.forEach((v, i)=>this.engine.setMirror(i, v));
                        else this.engine.mirror.forEach((_, i)=>this.engine.setMirror(i, false));
                        if (k.aux) k.aux.forEach((row, i)=>row.forEach((v, j)=>this.engine.setAux(i, j, v)));
                        if (k.channelFX) k.channelFX.forEach((row, i)=>{
                            for (const key of [
                                "compression",
                                "reverb",
                                "delay"
                            ]){
                                this.engine.setChannelFX(i, key, row[key]);
                                this.engine.setChannelFXEnabled(i, key, k.enabled?.[i]?.[key] ?? true);
                            }
                        });
                        if (k.fx) for (const key of [
                            "compression",
                            "reverb",
                            "delay"
                        ]){
                            this.engine.setFX(key, k.fx[key]);
                            this.engine.setFXEnabled(key, k.fxEnabled?.[key] ?? true);
                        }
                        if (k.masterLevel !== undefined) this.engine.setMasterLevel(k.masterLevel);
                    }
                    this.el("kb-kit-name").value = k.version === 2 ? k.name : k.name + " (12 SOUND)";
                    document.getElementById("kit").value = this.engine.kit;
                    this.changed();
                    this.render();
                    break;
                }
        }
    }
}
