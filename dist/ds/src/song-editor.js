import { SongState } from "./song.js";
export class SongEditor {
    options;
    dialog = document.createElement("dialog");
    body;
    history = [];
    selected = "";
    tick = 0;
    drag = "";
    current = "";
    constructor(options){
        this.options = options;
        const d = this.dialog;
        d.id = "song-dialog";
        d.innerHTML = '<div class="se-shell"><div class="se-header"><strong>DSM9</strong><i><s></s><s></s><s></s></i><span>DRUM & SAMPLE MACHINE</span><b>SONG EDITOR</b><button id="song-close">CLOSE</button></div><div class="se-modes"><button id="se-pattern">PATTERN BUILDER</button><button id="se-instrument">INSTRUMENT BUILDER</button><button id="se-rnd">RND</button><select id="se-scope" aria-label="Randomization scope"><option value="all">ENTIRE SONG</option><option value="block">SELECTED BLOCK</option></select></div><div class="se-build"><b>BUILD SONG</b>' + Array.from("ABCD", (p, i)=>'<button data-build="' + i + '">' + p + '</button>').join("") + '<button id="song-undo">↶ UNDO</button></div><div class="se-screen"><div id="song-rows"></div><div id="song-now"></div></div><div class="se-instruments" id="se-instruments"></div><div class="se-bottom"><button id="song-play" aria-label="Play">▶</button><button id="song-pause" aria-label="Pause">❚❚</button><button id="song-duplicate">DUPLICATE</button><button id="song-delete">DELETE</button><button id="song-clear">CLEAR</button><button id="song-save">SAVE</button></div></div>';
        document.body.append(d);
        this.body = this.el("song-rows");
        this.el("se-pattern").onclick = ()=>{
            options.song.data.builder = "PATTERN";
            this.refresh();
        };
        this.el("se-instrument").onclick = ()=>{
            options.song.data.builder = "INSTRUMENT";
            this.refresh();
        };
        this.el("se-rnd").onclick = ()=>this.randomize();
        this.el("song-close").onclick = ()=>d.close();
        this.el("song-play").onclick = options.play;
        this.el("song-pause").onclick = options.pause;
        this.el("song-save").onclick = options.save;
        d.querySelectorAll("[data-build]").forEach((b)=>b.onclick = ()=>{
                const p = Number(b.dataset.build), a = options.song.data.entries, last = a.at(-1);
                if (options.song.data.builder !== "INSTRUMENT" && last?.pattern === p && last.bars < 64 && !last.instruments) this.edit(()=>{
                    last.bars++;
                    this.selected = last.id;
                }, true);
                else if (a.length < 128) this.edit(()=>{
                    const e = {
                        id: crypto.randomUUID(),
                        pattern: p,
                        bars: 1,
                        ...options.song.data.builder === "INSTRUMENT" ? {
                            instruments: options.available(p).flatMap((v, i)=>v ? [
                                    i
                                ] : [])
                        } : {}
                    };
                    a.push(e);
                    this.selected = e.id;
                }, true);
            });
        this.el("song-undo").onclick = ()=>{
            const old = this.history.pop();
            if (old) {
                options.song.data.entries = old;
                options.changed();
                this.refresh();
            }
        };
        this.el("song-duplicate").onclick = ()=>{
            const a = options.song.data.entries, i = a.findIndex((e)=>e.id === this.selected);
            if (i >= 0 && a.length < 128) this.edit(()=>{
                const e = {
                    ...a[i],
                    id: crypto.randomUUID()
                };
                a.splice(i + 1, 0, e);
                this.selected = e.id;
            });
        };
        this.el("song-delete").onclick = ()=>{
            const a = options.song.data.entries, i = a.findIndex((e)=>e.id === this.selected);
            if (i >= 0) this.edit(()=>{
                a.splice(i, 1);
                this.selected = "";
            });
        };
        this.el("song-clear").onclick = ()=>{
            if (options.song.data.entries.length) this.edit(()=>{
                options.song.data.entries = [];
                this.selected = "";
            });
        };
        const header = d.querySelector(".se-header");
        header.addEventListener("pointerdown", (ev)=>{
            if (ev.button !== 0 || ev.target.closest("button")) return;
            ev.preventDefault();
            const rect = d.getBoundingClientRect(), x = ev.clientX - rect.left, y = ev.clientY - rect.top;
            d.style.margin = "0";
            d.style.left = rect.left + "px";
            d.style.top = rect.top + "px";
            header.setPointerCapture(ev.pointerId);
            const move = (p)=>{
                d.style.left = Math.max(0, Math.min(innerWidth - d.offsetWidth, p.clientX - x)) + "px";
                d.style.top = Math.max(0, Math.min(innerHeight - d.offsetHeight, p.clientY - y)) + "px";
            };
            const end = ()=>{
                header.removeEventListener("pointermove", move);
                header.removeEventListener("lostpointercapture", end);
            };
            header.addEventListener("pointermove", move);
            header.addEventListener("lostpointercapture", end);
        });
        window.addEventListener("resize", ()=>this.fit());
        this.refresh();
    }
    randomize() {
        const a = this.options.song.data.entries, one = this.el("se-scope").value === "block";
        if (one && !a.some((e)=>e.id === this.selected)) return;
        this.edit(()=>{
            if (!a.length) a.push({
                id: crypto.randomUUID(),
                pattern: 0,
                bars: 1
            });
            if (!one) for(let i = a.length - 1; i > 0; i--){
                const j = Math.floor(Math.random() * (i + 1));
                [a[i], a[j]] = [
                    a[j],
                    a[i]
                ];
            }
            for (const e of a){
                if (one && e.id !== this.selected) continue;
                e.pattern = Math.floor(Math.random() * 4);
                e.bars = [
                    1,
                    2,
                    4,
                    8
                ][Math.floor(Math.random() * 4)];
                if (this.options.song.data.builder === "INSTRUMENT") {
                    const avail = this.options.available(e.pattern).flatMap((v, i)=>v ? [
                            i
                        ] : []);
                    e.instruments = avail.filter(()=>Math.random() < .6);
                    if (!e.instruments.length && avail.length) e.instruments = [
                        avail[Math.floor(Math.random() * avail.length)]
                    ];
                }
            }
        });
    }
    controls() {
        const inst = this.options.song.data.builder === "INSTRUMENT", panel = this.el("se-instruments"), entry = this.options.song.data.entries.find((e)=>e.id === this.selected);
        this.el("se-pattern").classList.toggle("active", !inst);
        this.el("se-instrument").classList.toggle("active", inst);
        panel.hidden = !inst;
        this.dialog.classList.toggle("instrument-mode", inst);
        if (!inst) return;
        const avail = entry ? this.options.available(entry.pattern) : [];
        const signature = JSON.stringify([
            entry?.id,
            entry?.pattern,
            entry?.instruments,
            avail
        ]);
        if (panel.dataset.signature === signature) return;
        panel.dataset.signature = signature;
        panel.replaceChildren();
        if (!entry) {
            panel.textContent = "SELECT OR ADD A BLOCK";
            return;
        }
        const select = document.createElement("select");
        select.setAttribute("aria-label", "Block pattern");
        for(let i = 0; i < 4; i++){
            const o = document.createElement("option");
            o.value = String(i);
            o.textContent = "PATTERN " + "ABCD"[i];
            select.append(o);
        }
        select.value = String(entry.pattern);
        select.onchange = ()=>this.edit(()=>{
                entry.pattern = Number(select.value);
            });
        panel.append(select);
        this.options.names().forEach((name, i)=>{
            const b = document.createElement("button");
            b.textContent = i + 1 + " " + name;
            b.disabled = !avail[i];
            b.classList.toggle("active", !!avail[i] && (!entry.instruments || entry.instruments.includes(i)));
            b.onclick = ()=>this.edit(()=>{
                    const set = new Set(entry.instruments ?? avail.flatMap((v, j)=>v ? [
                            j
                        ] : []));
                    if (set.has(i)) set.delete(i);
                    else set.add(i);
                    entry.instruments = [
                        ...set
                    ];
                });
            panel.append(b);
        });
    }
    el(id) {
        return this.dialog.querySelector("#" + id);
    }
    fit() {
        const scale = Math.min(innerWidth * 0.68 / 1600, innerHeight * 0.68 / 850, 0.8);
        this.dialog.style.setProperty("--se-scale", String(scale));
        this.dialog.style.width = 1600 * scale + "px";
        this.dialog.style.height = 850 * scale + "px";
    }
    open() {
        this.refresh();
        this.fit();
        if (!this.dialog.open) this.dialog.show();
    }
    edit(fn, scroll = false) {
        this.history.push(structuredClone(this.options.song.data.entries));
        if (this.history.length > 100) this.history.shift();
        fn();
        this.options.changed();
        this.refresh();
        if (scroll) this.body.scrollTop = this.body.scrollHeight;
    }
    refresh() {
        const a = this.options.song.data.entries;
        const scroll = this.body.scrollTop;
        this.body.replaceChildren();
        a.forEach((e)=>{
            const row = document.createElement("div");
            row.className = "se-block";
            row.dataset.songId = e.id;
            row.draggable = true;
            row.innerHTML = '<strong>' + "ABCD"[e.pattern] + '</strong><span>×</span><input aria-label="Repeat count" inputmode="numeric" value="' + e.bars + '"><small>' + this.options.song.meter(e.pattern) + '</small><em></em>';
            const input = row.querySelector("input");
            row.onclick = ()=>{
                this.selected = e.id;
                this.position(this.tick);
            };
            input.onpointerdown = (ev)=>ev.stopPropagation();
            input.ondragstart = (ev)=>ev.preventDefault();
            input.onfocus = ()=>{
                row.draggable = false;
                input.select();
            };
            input.onblur = ()=>{
                row.draggable = true;
                const n = Math.max(1, Math.min(64, Math.floor(Number(input.value) || e.bars)));
                if (n !== e.bars) this.edit(()=>{
                    e.bars = n;
                });
                else input.value = String(e.bars);
            };
            input.onkeydown = (ev)=>{
                if (ev.key === "Escape") {
                    input.value = String(e.bars);
                    input.blur();
                }
                if (ev.key === "Enter") input.blur();
            };
            row.onwheel = (ev)=>{
                if (!ev.deltaY) return;
                ev.preventDefault();
                const n = Math.max(1, Math.min(64, e.bars + (ev.deltaY < 0 ? 1 : -1)));
                if (n !== e.bars) this.edit(()=>{
                    e.bars = n;
                });
            };
            row.ondragstart = (ev)=>{
                this.drag = e.id;
                ev.dataTransfer?.setData("text/plain", e.id);
            };
            row.ondragover = (ev)=>{
                ev.preventDefault();
                row.classList.add("insert");
            };
            row.ondragleave = ()=>row.classList.remove("insert");
            row.ondragend = ()=>{
                this.drag = "";
                this.body.querySelectorAll(".insert").forEach((x)=>x.classList.remove("insert"));
            };
            row.ondrop = (ev)=>{
                ev.preventDefault();
                row.classList.remove("insert");
                const from = a.findIndex((x)=>x.id === this.drag), to = a.indexOf(e);
                if (from >= 0 && from !== to) this.edit(()=>{
                    const [item] = a.splice(from, 1);
                    a.splice(to, 0, item);
                });
            };
            this.body.append(row);
        });
        this.body.scrollTop = scroll;
        this.position(this.tick);
    }
    position(tick) {
        this.tick = Math.max(0, tick);
        const { song } = this.options;
        const p = this.options.playing() && song.data.mode === "SONG" ? song.position(this.tick) : undefined;
        this.body.querySelectorAll(".se-block").forEach((row)=>{
            const active = row.dataset.songId === p?.entry.id;
            row.classList.toggle("selected", row.dataset.songId === this.selected);
            row.classList.toggle("active", active);
            row.querySelector("em").textContent = active && p ? p.bar + "/" + p.entry.bars : "";
            if (active && this.current !== p?.entry.id && this.dialog.open) row.scrollIntoView({
                block: "nearest"
            });
        });
        this.current = p?.entry.id ?? "";
        this.controls();
        this.el("song-now").textContent = "SONG LENGTH: " + song.data.entries.reduce((n, e)=>n + e.bars, 0) + " BARS";
        this.el("song-undo").disabled = !this.history.length;
        this.el("song-play").classList.toggle("active", !!p);
        this.el("song-pause").classList.toggle("active", !this.options.playing() && this.tick > 0);
    }
}
