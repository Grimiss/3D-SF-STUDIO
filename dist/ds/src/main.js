import { KitBuilder } from "./kit-builder.js";
import { Mixer } from "./mixer.js";
import { SongState, validateSong, defaultSong, meters, barSteps } from "./song.js";
import { SongEditor } from "./song-editor.js";
import { attachFillButton } from "./fill.js";
import { attachKnobDrag } from "./knob-control.js";
import { mountHardwareViewport } from "./viewport.js";
import { kits } from "./kits.js";
import { names, voices, demo, emptyPattern, clone, slotCount, oldLaneOrder } from "./state.js";
import { Engine } from "./audio.js";
import { Sequencer } from "./sequencer.js";
let patterns = [
    demo(),
    emptyPattern(),
    emptyPattern(),
    emptyPattern()
], slot = 0, selected = 5, lengthMode = false, clipboard = emptyPattern();
const muted = names.map(()=>false), solo = names.map(()=>false), engine = new Engine(), seq = new Sequencer(engine, ()=>patterns[slot], voices, muted, solo);
const root = document.querySelector("#app");
root.innerHTML = `<div class="machine"><header><div class="ga-logo"><svg viewBox="0 0 384 104" xmlns="http://www.w3.org/2000/svg" fill="#e8dcc0" fill-rule="evenodd"><path d="M51.6 0a51.6 51.6 0 1 0 0 103.2 51.6 51.6 0 1 0 0-103.2Z M51.6 37.6a14 14 0 1 0 0 28 14 14 0 1 0 0-28Z M43.2 6.4L59.2 5.8 62.2 9 64.2 31.6 63.2 33.8 53.2 31 47 31.4 41.4 33.6 40 33 41.6 9Z M30 50.4L31.8 58 36.2 65.6 41.4 70.6 40.2 72 19.2 81.8 15 80 8 65.6 9.4 63.8Z M73.2 51L94.6 65.6 95 67.8 87.6 81 83.2 82.2 62.4 72.4 61.2 71 67 65.6 71 59Z M132.2 21.8L130.2 25.8 130.2 47.8 132.6 52.2 136.6 53.8 159 53.8 164.2 51 165.4 48.2 165.4 34.8 151 34.8 151.2 40.8 159 41 158.6 47.6 136.6 47.2 137 26 158.4 26 159 29 165.4 29 165.2 24.6 163.2 21.6 159.8 20 135.8 20Z M176 20H205.2L210 23 211 25.6 210.8 37.4 207.8 41.2 202.4 42.4 210.8 52V53.8H203.8L193.8 42.2H182.4L182.2 53.6H176Z M182.2 26.4L204.6 26.4V35.6L182.6 36Z M220.6 20H226.8V53.8H220.6Z M236.6 20H243.6L256.4 34.6 269.2 20H276.2V53.6H270L269.8 29 256.4 44 243.2 29 243 53.6H236.8Z M286.4 20H292.6V53.8H286.4Z M303.4 22.8L307.8 20H331.8L335 21.4 337.4 25.2V29H331.2L330.6 26H309.2L308.6 33.4 331.6 33.8 335.2 35.4 337.4 39V48.4L335.4 52 331.2 53.8H308.6L304.6 52.2 302.4 48.8V44.8H308.6L309 47.6H330.8L331 40.2 308.8 40 305.2 38.8 302.4 35V25Z M349 22.6L353.2 20H377.4L380.4 21.4 382.6 24.4 382.8 29H376.6L376 26H354.6L354 33.4 377 33.8 379.8 34.8 382.8 39V48.6L380.8 52 376.6 53.8H354L350 52.2 347.8 48.6V44.8H354L354.4 47.6H376.2L376.6 40.8 354.2 40 350.6 38.8 347.8 34.8V25Z M130.2 71L132.4 68.6H144.4L145.6 70.4V83.4H143.2V78.2H132.8L132.6 83.4H130.4Z M132.6 71.4L143 71 143.2 75.6 132.8 75.8Z M152.6 68.6H155.6L161.4 75.2 167.2 68.6H170V83.4H167.6L167.4 72 161.2 78.8 155.2 72 155 83.4H152.8Z M177 68.6H189.6L191.8 70.6 191.6 75.2 192.4 76.6 192 82.2 189.6 83.4H177.2Z M179.6 71.2L189.2 71 189.4 74.4 179.8 74.6Z M179.6 77.2L189.8 77 190 80.8 179.8 81Z M199.2 68.6H201.6V83.4H199.2Z M208.4 68.6H222.4V71H210.8V74.8H220.2V77H211V80.8H222.4V83.4H208.4Z M229.2 68.6H232L242 79.8 242.2 68.6H244.6V83.4H241.8L231.8 72 231.6 83.4H229.4Z M250.8 68.6H266V71H259.6V83.4H257.2V71.2H250.8Z"/></svg></div><div class="main-stripes short"><i></i><i></i><i></i></div><strong class="main-model">DSM9</strong><span class="main-description">DRUM &amp; SAMPLE MACHINE</span><div class="main-stripes long"><i></i><i></i><i></i></div><button id="fill" aria-label="Fill: tap for one bar, hold for temporary fill">FILL</button><button id="mixer-open">MIXER</button><button id="song-open">SONG</button><div class="kit-bank"><label for="kit">KIT</label><select id="kit" aria-label="Factory kit"><option value="classic">DSM9 ORIGINAL</option>${Object.entries(kits).map(([id, k])=>`<option value="${id}">${k.label}</option>`).join("")}</select></div></header><section class="sequencer"><div class="numbers"><span aria-hidden="true"></span><span>INSTRUMENT</span><div class="lane-parameter-head"><span>LEVEL</span><span>TUNE</span><span>DECAY</span><span>TONE</span></div><span class="sample-column-heading" hidden>SAMPLE</span><div class="step-numbers">${Array.from({
    length: 16
}, (_, i)=>`<span>${i + 1}</span>`).join("")}</div><span>LEN</span></div><div id="lanes"></div><div class="legend"><b class="key"></b> = OFF <b class="key amber"></b> = SOUND B <b class="key red"></b> = SOUND A <b class="key alt"></b> = ACCENT<span id="track-status" role="status" aria-live="polite">Sound assignments: KIT BUILDER</span></div></section><section class="editor"><div class="voice-heading"><button id="prev">◀︎</button><div class="display" id="voice-name"></div><button id="next">▶︎</button></div><div class="modes"><button id="analog">ANALOG</button><button id="sample">SAMPLE</button><button id="sample-preview">PREVIEW</button><button id="load-sample">LOAD</button></div><div class="hat-controls"><fieldset><legend>HI-HAT MODE</legend><button id="closed">CLOSED</button><button id="open">OPEN</button></fieldset><fieldset><legend>CHOKE</legend><button class="amber" disabled title="Closed hi-hats always choke open hats">OH → CH</button></fieldset></div><fieldset class="sample-edit"><legend>SAMPLE EDIT</legend><canvas id="wave" width="310" height="80"></canvas><button id="trim">TRIM</button><button id="reverse">REV</button><div class="knobs" id="sample-knobs"></div></fieldset><div id="notice" role="status">SELECT A VOICE • CLICK ITS NAME TO AUDITION</div></section><footer><div class="transport"><button id="play" class="green"><svg class="transport-symbol" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5 20 12 7 19.5Z"/></svg></button><button id="stop"><svg class="transport-symbol" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="1"/></svg></button><button id="record" title="Arm quantized live pad recording" aria-pressed="false"><svg class="transport-symbol" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5"/></svg></button><button id="pause" aria-label="Pause"><svg class="transport-symbol" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx=".7"/><rect x="14" y="4" width="5" height="16" rx=".7"/></svg></button></div><div class="tempo"><label>TEMPO</label><div><button id="slower">◀︎</button><input id="bpm" class="display" type="number" min="30" max="300" value="120.0"><button id="faster">▶︎</button></div></div><div id="tempo-knob"></div><div class="swing"><label>SWING</label><div id="swing-knob"></div></div><div class="pattern"><label>PATTERN</label><div><button id="pattern-prev">◀︎</button><span class="display" id="pattern-name">A</span><button id="pattern-next">▶︎</button></div></div><div id="slots" aria-label="Pattern">${[
    "A",
    "B",
    "C",
    "D"
].map((n, i)=>`<button data-slot="${i}">${n}</button>`).join("")}</div><button id="length">SET LENGTH</button><div class="link"><span>○ LINK SPS-9000</span><div><button disabled title="Future GMC integration">LAYER</button><button disabled title="Future GMC integration">REPLACE</button></div></div><button id="reset">RESET<br>ALL</button><div class="files"><button id="load">LOAD</button><button id="save">SAVE</button><button id="copy">COPY</button><button id="paste">PASTE</button></div><button id="clear">CLEAR</button></footer><section class="trigger-bank">${names.map((name, i)=>`<div class="pad-unit"><button class="trigger-pad" data-pad="${i}" aria-label="Trigger ${name}"><span class="pad-number">${i + 1}</span><span class="pad-name">${[
        "KICK",
        "SNARE",
        "CHH",
        "OHH",
        "CLAP",
        "CLAVES",
        "LOW / HIGH TOM",
        "PERC 1 / PERC 2",
        "CYM 1 / CYM 2"
    ][i]}</span></button></div>`).join("")}</section></div><input id="sample-file" type="file" accept="audio/wav,audio/*" hidden><input id="pattern-file" type="file" accept="application/json" hidden>`;
const $ = (id)=>document.getElementById(id);
const click = (id, fn)=>$(id).addEventListener("click", fn);
let recordArmed = false;
click("record", ()=>{
    recordArmed = !recordArmed;
    $("record").classList.toggle("armed", recordArmed);
    $("record").setAttribute("aria-pressed", String(recordArmed));
    if (recordArmed && !seq.timer) $("play").click();
});
async function hitPad(pad, openHat = false) {
    const lane = Number(pad.dataset.pad);
    const state = engine.assigned[lane][1] && (openHat || !engine.assigned[lane][0]) ? 2 : 1;
    pad.classList.add("hit");
    setTimeout(()=>pad.classList.remove("hit"), 120);
    await engine.unlock();
    const now = engine.context.currentTime;
    engine.trigger(lane, state, now, voices[lane]);
    if (recordArmed && seq.timer && song.data.mode === "PATTERN") {
        const target = patterns[slot][lane];
        const nearest = seq.queued.reduce((best, q)=>Math.abs(q.time - now) < Math.abs(best.time - now) ? q : best, {
            tick: seq.tick,
            time: seq.next
        });
        target.steps[nearest.tick % target.length] = state;
        renderPatternGrid();
    }
}
root.querySelectorAll(".trigger-pad").forEach((pad)=>{
    pad.addEventListener("pointerdown", (e)=>{
        if (e.button !== 0) return;
        e.preventDefault();
        void hitPad(pad, e.shiftKey);
    });
    pad.addEventListener("click", (e)=>{
        if (e.detail === 0) void hitPad(pad, e.shiftKey);
    });
});
for (const id of [
    "play",
    "stop",
    "record",
    "pause"
])$(id).setAttribute("aria-label", id);
const audioReset = document.createElement("button");
audioReset.id = "audio-reset";
audioReset.textContent = "AUDIO RESET";
audioReset.title = "Restart audio without clearing patterns or mixer settings";
audioReset.style.cssText = "position:absolute;right:24px;top:12px;z-index:5;font-size:10px;padding:4px 8px;min-height:24px";
root.querySelector(".machine").append(audioReset);
audioReset.onclick = async ()=>{
    if (audioReset.disabled) return;
    audioReset.disabled = true;
    audioReset.textContent = "RESETTING";
    try {
        $("stop").click();
        await engine.resetAudio();
        audioReset.textContent = engine.context?.state === "running" ? "AUDIO RESET" : "AUDIO RETRY";
        $("track-status").textContent = "Audio engine: " + engine.context?.state;
    } catch (e) {
        audioReset.textContent = "AUDIO RETRY";
        $("track-status").textContent = "Audio reset failed: " + String(e);
    } finally{
        audioReset.disabled = false;
    }
};
const topControls = document.createElement("section");
topControls.className = "top-controls";
root.querySelector(".machine").append(topControls);
const modeGroup = document.createElement("div");
modeGroup.className = "mode-group";
modeGroup.innerHTML = '<span>MODE</span>';
topControls.append(modeGroup);
for (const id of [
    "song-open",
    "mixer-open"
])modeGroup.append($(id));
for (const selector of [
    ".pattern",
    ".tempo",
    ".kit-bank",
    "#fill"
])topControls.append(root.querySelector(selector));
const kitSelect = $("kit");
for (const delta of [
    -1,
    1
]){
    const key = document.createElement("button");
    key.textContent = delta < 0 ? "◀" : "▶";
    key.className = "kit-arrow";
    key.setAttribute("aria-label", delta < 0 ? "Previous kit" : "Next kit");
    key.onclick = ()=>{
        kitSelect.selectedIndex = (kitSelect.selectedIndex + delta + kitSelect.options.length) % kitSelect.options.length;
        kitSelect.dispatchEvent(new Event("change"));
    };
    if (delta < 0) kitSelect.after(key);
    else kitSelect.parentElement.append(key);
}
const numbers = root.querySelector(".numbers");
numbers.insertBefore(numbers.querySelector(".step-numbers"), numbers.querySelector(".lane-parameter-head"));
const actionHead = document.createElement("span");
actionHead.className = "lane-action-head";
numbers.insertBefore(actionHead, numbers.querySelector(".lane-parameter-head"));
const song = new SongState();
const meterSelect = document.createElement("select");
meterSelect.id = "pattern-meter";
meterSelect.title = "Saved pattern time signature";
meterSelect.setAttribute("aria-label", "Pattern time signature");
for (const meter of meters)meterSelect.append(new Option(meter, meter));
const meterLabel = document.createElement("label");
meterLabel.className = "pattern-meter";
meterLabel.append("TIME SIG ", meterSelect);
meterSelect.hidden = true;
const meterButtons = document.createElement("div");
meterButtons.className = "meter-buttons";
for (const meter of [
    "4/4",
    "3/4"
]){
    const button = document.createElement("button");
    button.textContent = meter;
    button.dataset.meter = meter;
    button.onclick = ()=>{
        meterSelect.value = meter;
        meterSelect.dispatchEvent(new Event("change"));
    };
    meterButtons.append(button);
}
meterLabel.append(meterButtons);
topControls.insertBefore(meterLabel, $("fill"));
const lowerStrip = root.querySelector("footer");
const playbackModes = document.createElement("div");
playbackModes.className = "playback-modes";
playbackModes.innerHTML = '<button id="pattern-mode">PATTERN</button><button id="song-mode-main">SONG</button><button id="song-loop-main">SONG LOOP</button>';
lowerStrip.append(playbackModes);
for (const mode of [
    "PATTERN",
    "SONG"
])click(mode === "PATTERN" ? "pattern-mode" : "song-mode-main", ()=>{
    if (song.data.mode !== mode) {
        seq.stop();
        song.data.mode = mode;
        render();
    }
});
click("song-loop-main", ()=>{
    song.data.loop = !song.data.loop;
    transportUI();
});
$("song-open").textContent = "SONG EDITOR";
const oldPattern = topControls.querySelector(".pattern");
oldPattern.hidden = true;
oldPattern.style.display = "none";
lowerStrip.insertBefore(topControls.querySelector(".tempo"), lowerStrip.querySelector(".swing"));
const fillControl = $("fill");
topControls.insertBefore($("length"), fillControl);
lowerStrip.insertBefore(fillControl, lowerStrip.querySelector(".link"));
lowerStrip.insertBefore($("slots"), lowerStrip.querySelector(".tempo"));
lowerStrip.insertBefore($("tempo-knob"), lowerStrip.querySelector(".swing"));
const laneClear = document.createElement("button");
laneClear.id = "lane-clear";
laneClear.textContent = "CLR";
laneClear.title = "Clear steps of selected instrument in current pattern";
laneClear.onclick = ()=>{
    patterns[slot][selected].steps.fill(0);
    render();
};
lowerStrip.insertBefore(laneClear, fillControl.nextSibling);
const clearIndicator = document.createElement("output");
clearIndicator.id = "clear-indicator";
clearIndicator.title = "Selected instrument for CLR";
laneClear.after(clearIndicator);
audioReset.hidden = true;
audioReset.style.display = "none";
let accentMode = false;
const accentButton = document.createElement("button");
accentButton.id = "accent-mode";
accentButton.textContent = "ACCENT";
accentButton.setAttribute("aria-pressed", "false");
accentButton.onclick = ()=>{
    accentMode = !accentMode;
    accentButton.setAttribute("aria-pressed", String(accentMode));
};
lowerStrip.insertBefore(accentButton, $("reset"));
const builderButton = document.createElement("button");
builderButton.textContent = "KIT BUILDER";
modeGroup.append(builderButton);
lowerStrip.insertBefore(meterLabel, $("reset"));
lowerStrip.insertBefore($("length"), $("reset"));
const builder = document.createElement("dialog");
builder.id = "kit-builder";
builder.innerHTML = `<div class="window-heading"><strong>DSM9 · KIT BUILDER</strong><button id="kit-builder-close">CLOSE</button></div><p>Assign any factory voice or import an audio file for each sound slot. Shift-click a trigger pad to audition B.</p><div id="kit-builder-rows"></div>`;
document.body.append(builder);
builder.querySelector("#kit-builder-close").onclick = ()=>builder.close();
const padSampleNames = new Map();
function refreshPadNames() {
    names.forEach((name, lane)=>{
        const label = root.querySelector(`.trigger-pad[data-pad="${lane}"] .pad-name`);
        if (!label) return;
        const full = Array.from({
            length: slotCount(lane)
        }, (_, j)=>{
            if (!engine.assigned[lane][j]) return "UNASSIGNED";
            const sound = engine.customSounds[lane][j];
            return padSampleNames.get(lane + ":" + j) ?? (sound?.sample ? "SAMPLE" : sound ? names[sound.lane] : lane === 6 ? j ? "HIGH TOM" : "LOW TOM" : name + (slotCount(lane) > 1 ? " " + (j + 1) : ""));
        });
        label.title = full.join(" / ");
        label.replaceChildren(...full.map((s)=>{
            const el = document.createElement("span");
            el.textContent = s.slice(0, 14);
            return el;
        }));
    });
}
function abbreviatePadNames() {
    refreshPadNames();
}
builder.addEventListener("close", ()=>{
    refreshPadNames();
    root.querySelectorAll(".pad-name").forEach((l)=>delete l.dataset.fullName);
    abbreviatePadNames();
});
requestAnimationFrame(abbreviatePadNames);
window.addEventListener("resize", abbreviatePadNames);
const kitBuilder = new KitBuilder(builder, engine, voices, names, ()=>{
    refreshPadNames();
    root.querySelectorAll(".pad-name").forEach((l)=>delete l.dataset.fullName);
    abbreviatePadNames();
    render();
    controls();
}, padSampleNames);
builderButton.onclick = ()=>kitBuilder.open();
window.setTimeout(()=>void kitBuilder.restoreDefault().catch(console.warn), 0);
meterSelect.onchange = ()=>{
    const previous = barSteps(song.meter(slot));
    const meter = meterSelect.value;
    if (!meters.includes(meter)) return;
    seq.stop();
    (song.data.patternMeters ??= [
        "4/4",
        "4/4",
        "4/4",
        "4/4"
    ])[slot] = meter;
    const count = Math.min(16, barSteps(meter));
    for (const lane of patterns[slot])if (lane.length === Math.min(16, previous)) lane.length = count;
    songEditor.refresh();
    render();
};
function syncMeter() {
    meterSelect.value = song.meter(slot);
    meterSelect.disabled = false;
    const count = Math.min(16, barSteps(song.meter(slot)));
    root.style.setProperty("--meter-steps", String(count));
    root.querySelectorAll(".step-numbers span").forEach((el, i)=>el.hidden = i >= count);
    root.querySelectorAll(".step").forEach((el)=>el.hidden = Number(el.dataset.step) >= count);
    meterButtons.querySelectorAll("button").forEach((el)=>{
        el.classList.toggle("lit", el.dataset.meter === song.meter(slot));
        el.setAttribute("aria-pressed", String(el.dataset.meter === song.meter(slot)));
    });
    updateBar(Math.max(0, lastVisualTick));
}
const randomLanes = Array.from({
    length: 4
}, ()=>Array(9).fill(false));
function randomizeLane(p, i, length) {
    const l = patterns[p][i];
    const a = engine.assigned[i][0], b = engine.assigned[i][1];
    for(let n = 0; n < length; n++)l.steps[n] = Math.random() < 0.35 ? a && b ? Math.random() < 0.5 ? 1 : 2 : a ? 1 : b ? 2 : 0 : 0;
}
const barDisplay = document.createElement("output");
barDisplay.className = "master-bar-display";
barDisplay.setAttribute("aria-label", "Master bar and beat");
lowerStrip.insertBefore(barDisplay, $("reset"));
function masterPosition(tick) {
    if (song.data.mode === "SONG") {
        const p = song.position(tick);
        return p ? {
            start: p.barStart,
            length: barSteps(p.meter),
            meter: p.meter,
            bar: p.globalBar
        } : undefined;
    }
    const meter = song.meter(slot), length = barSteps(meter);
    return {
        start: Math.floor(tick / length) * length,
        length,
        meter,
        bar: Math.floor(tick / length) + 1
    };
}
seq.fill.barAt = masterPosition;
seq.laneTick = (tick)=>song.data.mode === "SONG" && song.data.phase === "RESTART" ? tick - (song.position(tick)?.entryStart ?? 0) : tick;
function updateBar(tick) {
    const p = masterPosition(Math.max(0, tick));
    if (!p) {
        barDisplay.textContent = "END";
        return;
    }
    const beat = Math.floor((Math.max(0, tick) - p.start) / (16 / Number(p.meter.split("/")[1]))) + 1;
    barDisplay.textContent = `BAR ${String(p.bar).padStart(2, "0")}${song.data.mode === "SONG" ? " OF " + song.data.entries.reduce((n, e)=>n + e.bars, 0) : ""} · BEAT ${beat} · ${p.meter} · ${song.data.mode === "SONG" && song.data.loop ? "SONG LOOP" : song.data.mode} MODE`;
}
updateBar(0);
seq.laneEnabled = (tick, i)=>{
    const entry = song.data.mode === "SONG" ? song.position(tick)?.entry : undefined;
    return !entry?.instruments || entry.instruments.includes(i);
};
seq.patternAtTick = (tick)=>{
    const p = song.data.mode === "SONG" ? song.position(tick) : undefined;
    if (song.data.mode === "SONG" && !p) return null;
    const index = p?.entry.pattern ?? slot, meter = p?.meter ?? song.meter(index);
    return patterns[index].map((l, i)=>{
        const length = Math.min(l.length, barSteps(meter));
        if (randomLanes[index][i] && tick > 0 && seq.laneTick(tick) % length === 0) randomizeLane(index, i, length);
        return {
            ...l,
            length
        };
    });
};
let sampleReturn;
let lastVisualTick = -1;
const sampleDialog = document.createElement("dialog");
sampleDialog.id = "sample-dialog";
sampleDialog.setAttribute("aria-labelledby", "sample-dialog-title");
sampleDialog.innerHTML = '<div class="sample-dialog-heading"><strong id="sample-dialog-title">SAMPLE LOAD / EDIT</strong><button id="sample-close">CLOSE</button></div>';
sampleDialog.append(root.querySelector(".editor"));
document.body.append(sampleDialog);
click("sample-close", ()=>sampleDialog.close());
function backgroundA11y() {
    const hidden = sampleDialog.open || songEditor.dialog.open;
    const status = $("track-status");
    if (hidden) status.setAttribute("aria-hidden", "true");
    else status.removeAttribute("aria-hidden");
}
sampleDialog.addEventListener("close", ()=>{
    backgroundA11y();
    const target = sampleReturn?.isConnected ? sampleReturn : root.querySelector(`[data-sample="${selected}"]`);
    target?.focus({
        preventScroll: true
    });
});
function openSample(index, origin) {
    sampleReturn = origin;
    select(index);
    if (!sampleDialog.open) sampleDialog.showModal();
    backgroundA11y();
    $("notice").textContent = voices[index].sample ? "Loaded sample ready: preview, trim, reverse or adjust its playback region" : "Load an audio file for this instrument; no audio recording is enabled";
}
const voiceParams = [
    "level",
    "tune",
    "decay",
    "tone"
];
function setVoiceValue(index, key, value) {
    if (key === "start") value = Math.max(0, Math.min(value, voices[index].end - 0.01));
    if (key === "end") value = Math.min(1, Math.max(value, voices[index].start + 0.01));
    voices[index][key] = value;
    if (key === "level") engine.setTrackLevel(index, value);
    document.querySelectorAll(`input[data-control-voice="${index}"][data-param="${key}"]`).forEach((input)=>{
        input.value = String(value);
        const wrap = input.closest(".knob-wrap");
        if (wrap) {
            wrap.style.setProperty("--angle", `${-135 + value * 270}deg`);
            wrap.dataset.value = `${Math.round(value * 100)}%`;
        }
        const output = input.closest(".mixer-fader")?.querySelector("output");
        if (output) output.textContent = `${Math.round(value * 100)}%`;
    });
    if (index === selected) drawWave();
    if (document.getElementById("mixer-dialog")) mixer.sync();
}
new MutationObserver(()=>{
    $("track-status").textContent = $("notice").textContent;
}).observe($("notice"), {
    childList: true,
    subtree: true,
    characterData: true
});
click("sample-preview", async ()=>{
    const index = selected;
    if (!voices[index].sample) return;
    try {
        await engine.unlock();
        engine.trigger(index, 1, engine.context.currentTime, {
            ...voices[index],
            mode: "sample"
        });
    } catch (error) {
        $("notice").textContent = error.message;
    }
});
attachFillButton($("fill"), {
    fill: seq.fill,
    tick: ()=>seq.tick,
    playing: ()=>!!seq.timer,
    prepare: ()=>engine.unlock(),
    start: ()=>{
        $("play").click();
    },
    message: (text)=>{
        $("notice").textContent = text;
    }
});
const mixer = new Mixer({
    engine,
    soundName: (i, j)=>{
        const s = engine.customSounds[i][j];
        return s?.sample ? padSampleNames.get(i + ":" + j) ?? "SAMPLE" : s ? names[s.lane] + " " + s.kit.toUpperCase() : i === 6 ? j ? "HIGH TOM" : "LOW TOM" : names[i] + (slotCount(i) === 2 ? " " + (j + 1) : "");
    },
    names,
    voices,
    muted,
    solo,
    knob,
    set: setVoiceValue,
    mute: (index)=>{
        muted[index] = !muted[index];
        render();
    },
    soloToggle: (index)=>{
        solo[index] = !solo[index];
        render();
    },
    sample: openSample
});
const songEditor = new SongEditor({
    song,
    available: (p)=>patterns[p].map((l)=>l.steps.slice(0, Math.min(l.length, barSteps(song.meter(p)))).some(Boolean)),
    names: ()=>names,
    playing: ()=>!!seq.timer,
    selected: ()=>slot,
    reset: ()=>seq.stop(),
    changed: ()=>render(),
    save: ()=>$("save").click(),
    play: ()=>{
        if (song.data.mode !== "SONG") {
            seq.stop();
            song.data.mode = "SONG";
            render();
        }
        $("play").click();
    },
    pause: ()=>{
        $("pause").click();
    },
    stop: ()=>{
        $("stop").click();
    },
    mixer: ()=>{
        mixer.open();
        backgroundA11y();
    }
});
click("mixer-open", ()=>{
    mixer.open();
    backgroundA11y();
});
click("song-open", ()=>{
    songEditor.open();
    backgroundA11y();
});
mixer.dialog.addEventListener("close", backgroundA11y);
songEditor.dialog.addEventListener("close", backgroundA11y);
mixer.dialog.addEventListener("wheel", wheelFromMixer, {
    passive: false
});
function wheelFromMixer(e) {
    wheelControl(e);
}
function transportUI() {
    syncMeter();
    const playing = !!seq.timer, arranging = song.data.mode === "SONG";
    $("play").classList.toggle("active", playing);
    $("pattern-mode").classList.toggle("active", !arranging);
    $("song-mode-main").classList.toggle("active", arranging);
    $("song-loop-main").classList.toggle("active", arranging && song.data.loop);
    updateBar(Math.max(0, lastVisualTick));
    const empty = arranging && !song.data.entries.length;
    $("play").disabled = empty;
    $("fill").disabled = empty;
    document.querySelectorAll("[data-slot],#pattern-prev,#pattern-next").forEach((b)=>b.disabled = playing && arranging);
    songEditor.position(lastVisualTick);
}
let preMemoryMute;
$("kit").addEventListener("change", ()=>{
    engine.silence();
    kitBuilder.factoryReset();
    engine.kit = $("kit").value;
    if (engine.kit === "sr88") {
        preMemoryMute ??= muted.slice();
        muted.forEach((_, i)=>muted[i] = ![
                0,
                1,
                2,
                8
            ].includes(i));
    } else if (preMemoryMute) {
        muted.splice(0, muted.length, ...preMemoryMute);
        preMemoryMute = undefined;
    }
    engine.setAudibility(muted, solo);
    render();
    voices.forEach((v)=>{
        v.mode = "analog";
        v.tune = 0.5;
        v.decay = 0.5;
        v.tone = 0.5;
    });
    render();
    controls();
    $("notice").textContent = engine.kit === "classic" ? "DS-9 ORIGINAL SYNTHESIS" : kits[engine.kit].description;
    $("kit").title = $("notice").textContent;
});
function renderPatternGrid() {
    syncMeter();
    patterns[slot].forEach((lane, index)=>{
        const row = $("lanes").children[index];
        const rnd = row.querySelector("[data-rnd]");
        rnd?.classList.toggle("lit", randomLanes[slot][index]);
        rnd?.setAttribute("aria-pressed", String(randomLanes[slot][index]));
        row.querySelector("[data-length]").textContent = String(lane.length);
        row.querySelectorAll(".step").forEach((step, n)=>{
            step.classList.toggle("amber", [
                2,
                4
            ].includes(lane.steps[n]));
            step.classList.toggle("red", [
                1,
                3
            ].includes(lane.steps[n]));
            step.classList.toggle("accented", lane.steps[n] > 2);
            step.classList.toggle("outside", n >= lane.length);
            step.setAttribute("aria-pressed", String(!!lane.steps[n]));
        });
    });
    $("pattern-name").textContent = "ABCD"[slot];
    document.querySelectorAll("[data-slot]").forEach((b)=>b.classList.toggle("amber", Number(b.dataset.slot) === slot));
}
function render() {
    const indicator = document.getElementById("clear-indicator");
    if (indicator) indicator.textContent = String(selected + 1).padStart(2, "0");
    $("lanes").innerHTML = patterns[slot].map((l, i)=>`<div class="lane ${i === selected ? "selected" : ""}"><div class="track-switches"><button class="mute ${muted[i] ? "engaged" : ""}" data-mute="${i}" aria-label="Mute ${names[i]}" aria-pressed="${muted[i]}">M</button><button class="solo ${solo[i] ? "engaged" : ""}" data-solo="${i}" aria-label="Solo ${names[i]}" aria-pressed="${solo[i]}">S</button></div><button class="display name" data-voice="${i}">${names[i]}</button><div id="track-knobs-${i}" class="track-knobs"></div><button aria-haspopup="dialog" aria-controls="sample-dialog" class="track-sample ${voices[i].mode === "sample" ? "amber" : ""}" data-sample="${i}" aria-label="Sample load and edit for ${names[i]}">SAMPLE</button><div class="steps">${l.steps.map((s, n)=>`<button aria-label="${names[i]} step ${n + 1}" aria-pressed="${!!s}" data-lane="${i}" data-step="${n}" class="step ${s === 2 ? "amber" : s ? "red" : ""} ${n >= l.length ? "outside" : ""}"></button>`).join("")}</div><div class="lane-actions"><button data-all="${i}" title="Fill active steps">ALL</button><button data-rnd="${i}" class="${randomLanes[slot][i] ? "lit" : ""}" aria-pressed="${randomLanes[slot][i]}">RND</button><button data-clr="${i}" title="Clear instrument steps">CLR</button></div><button class="length" data-length="${i}" title="Click to increase; right click to decrease">${l.length}</button></div>`).join("");
    $("lanes").querySelectorAll(".lane").forEach((row)=>row.insertBefore(row.querySelector(".steps"), row.querySelector(".track-knobs")));
    $("lanes").querySelectorAll(".lane").forEach((row, i)=>{
        row.insertBefore(row.querySelector(".lane-actions"), row.querySelector(".track-knobs"));
        row.querySelector("[data-rnd]").onclick = ()=>{
            randomLanes[slot][i] = !randomLanes[slot][i];
            if (randomLanes[slot][i]) randomizeLane(slot, i, Math.min(patterns[slot][i].length, barSteps(song.meter(slot))));
            renderPatternGrid();
        };
        row.querySelector("[data-all]").onclick = ()=>{
            randomLanes[slot][i] = false;
            const l = patterns[slot][i];
            for(let n = 0; n < Math.min(l.length, barSteps(song.meter(slot))); n++)l.steps[n] = engine.assigned[i][0] ? 1 : engine.assigned[i][1] ? 2 : 0;
            renderPatternGrid();
        };
        row.querySelector("[data-clr]").onclick = ()=>{
            randomLanes[slot][i] = false;
            patterns[slot][i].steps.fill(0);
            renderPatternGrid();
        };
    });
    syncMeter();
    for(let i = 0; i < voices.length; i++)for (const key of voiceParams)knob(`track-knobs-${i}`, key.toUpperCase(), voices[i][key], (n)=>setVoiceValue(i, key, n), {
        voice: i,
        key
    });
    $("sample-dialog-title").textContent = `${names[selected]} · SAMPLE LOAD / EDIT`;
    sampleDialog.querySelector(".hat-controls").hidden = true;
    $("voice-name").textContent = `VOICE: ${names[selected]}`;
    $("pattern-name").textContent = "ABCD"[slot];
    document.querySelectorAll("[data-slot]").forEach((b)=>b.classList.toggle("amber", +b.dataset.slot === slot));
    $("length").classList.toggle("amber", lengthMode);
    $("analog").classList.toggle("amber", voices[selected].mode === "analog");
    $("sample").classList.toggle("amber", voices[selected].mode === "sample");
    $("reverse").classList.toggle("amber", voices[selected].reverse);
    for (const id of [
        "sample-preview",
        "trim",
        "reverse"
    ])$(id).disabled = !voices[selected].sample;
    for(let i = 0; i < 9; i++)for (const key of voiceParams)setVoiceValue(i, key, voices[i][key]);
    engine.setAudibility(muted, solo);
    mixer.sync();
    transportUI();
    drawWave();
}
function knob(container, label, value, change, binding) {
    const wrap = document.createElement("label");
    wrap.className = "knob-wrap";
    wrap.innerHTML = `<span>${label}</span><input type="range" min="0" max="1" step="0.01" value="${value}" aria-label="${label || "Swing"}"><b class="knob"><i></i></b>`;
    const input = wrap.querySelector("input");
    if (binding) {
        input.dataset.controlVoice = String(binding.voice);
        input.dataset.param = binding.key;
        input.setAttribute("aria-label", `${names[binding.voice]} ${label}`);
    }
    const update = ()=>{
        change(Number(input.value));
        wrap.style.setProperty("--angle", `${-135 + Number(input.value) * 270}deg`);
    };
    input.oninput = update;
    attachKnobDrag(wrap, input);
    wrap.style.setProperty("--angle", `${-135 + value * 270}deg`);
    $(container).append(wrap);
}
function controls() {
    const index = selected;
    $("sample-knobs").innerHTML = "";
    for (const key of [
        "start",
        "end",
        "pitch",
        "decay"
    ])knob("sample-knobs", key.toUpperCase(), voices[index][key], (n)=>setVoiceValue(index, key, n), {
        voice: index,
        key
    });
    $("sample-knobs").querySelectorAll("input").forEach((input)=>{
        input.disabled = input.dataset.param !== "decay" && !voices[index].sample;
    });
}
function drawWave() {
    const c = $("wave").getContext("2d");
    c.clearRect(0, 0, 310, 80);
    c.strokeStyle = "#d5e793";
    c.lineWidth = 1;
    c.beginPath();
    const sample = voices[selected].sample?.getChannelData(0);
    for(let x = 0; x < 310; x++){
        const amplitude = sample ? sample[Math.floor(x / 310 * sample.length)] * 32 : Math.sin(x * 2.8) * Math.exp(-x / 55) * 32;
        c.lineTo(x, 40 + amplitude);
    }
    c.stroke();
    if (!sample) {
        c.font = "10px monospace";
        c.fillStyle = "#d5e793";
        c.fillText("ANALOG ENVELOPE PREVIEW", 110, 72);
    }
    c.fillStyle = "#d5e79311";
    c.fillRect(voices[selected].start * 310, 0, (voices[selected].end - voices[selected].start) * 310, 80);
}
function select(i) {
    selected = (i + 9) % 9;
    render();
    controls();
}
function editStep(button) {
    const lane = Number(button.dataset.lane), step = Number(button.dataset.step);
    const l = patterns[slot][lane];
    if (lengthMode) l.length = step + 1;
    else if (accentMode) {
        if (l.steps[step]) l.steps[step] = l.steps[step] > 2 ? l.steps[step] - 2 : l.steps[step] + 2;
    } else {
        const available = [
            0,
            ...Array.from({
                length: slotCount(lane)
            }, (_, j)=>j + 1).filter((j)=>engine.assigned[lane][j - 1])
        ];
        l.steps[step] = available[(available.indexOf(l.steps[step] > 2 ? l.steps[step] - 2 : l.steps[step]) + 1) % available.length];
    }
    const row = button.closest(".lane");
    row.querySelector("[data-length]").textContent = String(l.length);
    row.querySelectorAll(".step").forEach((b, n)=>{
        b.classList.toggle("amber", [
            2,
            4
        ].includes(l.steps[n]));
        b.classList.toggle("red", [
            1,
            3
        ].includes(l.steps[n]));
        b.classList.toggle("accented", l.steps[n] > 2);
        b.classList.toggle("outside", n >= l.length);
        b.setAttribute("aria-pressed", String(!!l.steps[n]));
    });
}
let dragPointer;
const visited = new Set();
function paintStep(target) {
    const b = target?.closest(".step");
    if (!b) return;
    const key = `${b.dataset.lane}:${b.dataset.step}`;
    if (visited.has(key)) return;
    visited.add(key);
    editStep(b);
}
root.addEventListener("pointerdown", (e)=>{
    if (e.button !== 0 || !e.target.closest(".step")) return;
    e.preventDefault();
    dragPointer = e.pointerId;
    visited.clear();
    paintStep(e.target);
    root.setPointerCapture(e.pointerId);
});
root.addEventListener("pointermove", (e)=>{
    if (e.pointerId !== dragPointer) return;
    const distance = Math.hypot(e.movementX, e.movementY);
    const count = Math.max(1, Math.ceil(distance / 6));
    for(let n = 1; n <= count; n++)paintStep(document.elementFromPoint(e.clientX - e.movementX * (1 - n / count), e.clientY - e.movementY * (1 - n / count)));
});
function endDrag(e) {
    if (e.pointerId === dragPointer) {
        dragPointer = undefined;
        visited.clear();
        if (root.hasPointerCapture(e.pointerId)) root.releasePointerCapture(e.pointerId);
    }
}
root.addEventListener("pointerup", endDrag);
root.addEventListener("pointercancel", endDrag);
root.addEventListener("lostpointercapture", ()=>{
    dragPointer = undefined;
    visited.clear();
});
const wheelControl = (e)=>{
    const el = e.target.closest("input, .knob-wrap");
    const input = el instanceof HTMLInputElement ? el : el?.querySelector("input");
    if (!(input instanceof HTMLInputElement) || input.disabled || ![
        "range",
        "number"
    ].includes(input.type) || e.deltaY === 0) return;
    e.preventDefault();
    const min = Number(input.min || 0), max = Number(input.max || 1), step = Number(input.step === "any" ? "0.01" : input.step || 1);
    input.value = String(Math.max(min, Math.min(max, Number(input.value) + (e.deltaY < 0 ? step : -step))));
    input.dispatchEvent(new Event("input", {
        bubbles: true
    }));
    input.dispatchEvent(new Event("change", {
        bubbles: true
    }));
};
root.addEventListener("wheel", wheelControl, {
    passive: false
});
sampleDialog.addEventListener("wheel", wheelControl, {
    passive: false
});
addEventListener("keydown", (e)=>{
    if (e.code !== "Space" || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    const target = e.target;
    if (target.closest('input,textarea,select,[contenteditable="true"]')) return;
    e.preventDefault();
    $(seq.timer ? "pause" : "play").click();
});
root.addEventListener("click", async (e)=>{
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.step !== undefined && e.detail === 0) editStep(b);
    if (d.sample !== undefined) openSample(+d.sample, b);
    if (d.voice !== undefined) {
        select(+d.voice);
        await engine.unlock();
        engine.trigger(selected, 1, engine.context.currentTime, voices[selected]);
    }
    if (d.mute !== undefined) {
        muted[+d.mute] = !muted[+d.mute];
        render();
    }
    if (d.solo !== undefined) {
        solo[+d.solo] = !solo[+d.solo];
        render();
    }
    if (d.length !== undefined) {
        const l = patterns[slot][+d.length];
        l.length = l.length % Math.min(16, barSteps(song.meter(slot))) + 1;
        render();
    }
    if (d.slot !== undefined) {
        slot = +d.slot;
        render();
    }
});
$("lanes").addEventListener("wheel", (e)=>{
    const button = e.target.closest("[data-length]");
    if (!button || !e.deltaY) return;
    e.preventDefault();
    const lane = patterns[slot][Number(button.dataset.length)];
    const max = Math.min(16, barSteps(song.meter(slot)));
    lane.length = Math.max(1, Math.min(max, lane.length + (e.deltaY < 0 ? 1 : -1)));
    render();
}, {
    passive: false
});
$("lanes").addEventListener("contextmenu", (e)=>{
    const b = e.target.closest("[data-length]");
    if (b) {
        e.preventDefault();
        const l = patterns[slot][+b.dataset.length];
        const max = Math.min(16, barSteps(song.meter(slot)));
        l.length = (Math.min(l.length, max) + max - 2) % max + 1;
        render();
    }
});
click("play", ()=>{
    if (song.data.mode === "SONG" && !song.data.entries.length) {
        $("notice").textContent = "Add a song row before playing";
        return;
    }
    void seq.play().catch((e)=>$("notice").textContent = e.message);
    $("play").classList.add("active");
});
click("pause", ()=>{
    seq.pause();
    $("play").classList.remove("active");
    document.querySelectorAll(".playing").forEach((e)=>e.classList.remove("playing"));
});
click("stop", ()=>{
    seq.stop();
    $("play").classList.remove("active");
    document.querySelectorAll(".playing").forEach((e)=>e.classList.remove("playing"));
});
seq.onEvent = (e)=>{
    if (e.type !== "trigger") window.parent.sfAudio.drumState(e.type);
    if (e.type === "start") {
        transportUI();
        return;
    }
    if (e.type === "pause" || e.type === "stop" || e.type === "end") {
        if (e.type !== "pause") {
            lastVisualTick = -1;
            updateBar(0);
        }
        transportUI();
        document.querySelectorAll(".playing").forEach((n)=>n.classList.remove("playing"));
        if (e.type === "end") $("notice").textContent = "Song finished; press Play to restart";
        return;
    }
    if (e.type === "trigger") setTimeout(()=>{
        if (!seq.timer || e.generation !== seq.generation) return;
        if (e.tick !== undefined && e.tick !== lastVisualTick) {
            lastVisualTick = e.tick;
            if (randomLanes[slot].some(Boolean)) renderPatternGrid();
            updateBar(e.tick);
            const p = song.data.mode === "SONG" ? song.position(e.tick) : undefined;
            if (p && slot !== p.entry.pattern) {
                slot = p.entry.pattern;
                renderPatternGrid();
            }
            songEditor.position(e.tick);
        }
        document.querySelectorAll(`[data-lane="${e.lane}"].playing`).forEach((n)=>n.classList.remove("playing"));
        document.querySelector(`[data-lane="${e.lane}"][data-step="${e.step}"]`)?.classList.add("playing");
    }, Math.max(0, (e.time - engine.context.currentTime) * 1000));
};
const tempo = (delta)=>{
    const input = $("bpm");
    seq.bpm = Math.max(30, Math.min(300, Number(input.value) + delta));
    input.value = seq.bpm.toFixed(1);
};
$("bpm").onchange = ()=>tempo(0);
click("slower", ()=>tempo(-1));
click("faster", ()=>tempo(1));
knob("tempo-knob", "Tempo", (seq.bpm - 30) / 270, (n)=>{
    seq.bpm = Math.round(30 + n * 270);
    $("bpm").value = seq.bpm.toFixed(1);
});
knob("swing-knob", "", 0, (n)=>seq.swing = n * 0.65);
click("prev", ()=>select(selected - 1));
click("next", ()=>select(selected + 1));
click("analog", ()=>{
    voices[selected].mode = "analog";
    render();
});
click("sample", ()=>{
    voices[selected].mode = "sample";
    render();
    $("notice").textContent = voices[selected].sample ? "SAMPLE READY" : "LOAD AN AUDIO FILE TO PLAY SAMPLE MODE";
});
click("load-sample", ()=>$("sample-file").click());
$("sample-file").onchange = async (e)=>{
    try {
        const file = e.target.files?.[0];
        if (!file) return;
        const index = selected;
        await engine.unlock();
        const decoded = await engine.context.decodeAudioData(await file.arrayBuffer());
        if (decoded.duration > 10) throw Error("Sample exceeds 10 seconds");
        voices[index].sample = decoded;
        Object.assign(voices[index], {
            mode: "sample",
            start: 0,
            end: 1,
            pitch: 0.5,
            reverse: false
        });
        render();
        controls();
        $("notice").textContent = `LOADED: ${file.name}`;
    } catch  {
        $("notice").textContent = "COULD NOT DECODE AUDIO FILE";
    } finally{
        e.target.value = "";
    }
};
click("trim", ()=>{
    const v = voices[selected];
    if (!v.sample || !engine.context) {
        $("notice").textContent = "LOAD A SAMPLE BEFORE TRIMMING";
        return;
    }
    const first = Math.floor(v.start * v.sample.length), last = Math.floor(v.end * v.sample.length);
    if (last <= first) {
        $("notice").textContent = "END MUST FOLLOW START";
        return;
    }
    const b = engine.context.createBuffer(v.sample.numberOfChannels, last - first, v.sample.sampleRate);
    for(let ch = 0; ch < b.numberOfChannels; ch++)b.copyToChannel(v.sample.getChannelData(ch).slice(first, last), ch);
    v.sample = b;
    v.start = 0;
    v.end = 1;
    render();
    controls();
    $("notice").textContent = "SAMPLE TRIMMED IN MEMORY";
});
click("reverse", ()=>{
    voices[selected].reverse = !voices[selected].reverse;
    render();
});
[
    "closed",
    "open"
].forEach((id, i)=>click(id, async ()=>{
        select(5);
        await engine.unlock();
        engine.trigger(5, i + 1, engine.context.currentTime, voices[5]);
        $("notice").textContent = `AUDITION: ${id.toUpperCase()} HI-HAT`;
    }));
click("length", ()=>{
    lengthMode = !lengthMode;
    render();
    $("notice").textContent = lengthMode ? "CLICK A STEP TO SET ITS LANE LENGTH" : "STEP EDIT MODE";
});
click("pattern-prev", ()=>{
    slot = (slot + 3) % 4;
    render();
});
click("pattern-next", ()=>{
    slot = (slot + 1) % 4;
    render();
});
click("copy", ()=>{
    clipboard = clone(patterns[slot]);
    $("notice").textContent = "PATTERN COPIED";
});
click("paste", ()=>{
    patterns[slot] = clone(clipboard);
    render();
});
click("clear", ()=>{
    patterns[slot] = emptyPattern();
    render();
});
click("reset", ()=>{
    seq.stop();
    song.data = defaultSong();
    songEditor.refresh();
    patterns = [
        emptyPattern(),
        emptyPattern(),
        emptyPattern(),
        emptyPattern()
    ];
    render();
});
click("save", ()=>{
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([
        JSON.stringify({
            version: 2,
            patterns,
            arrangement: song.data,
            motion: mixer.motion.state
        })
    ], {
        type: "application/json"
    }));
    a.download = "DS-9-patterns.json";
    a.click();
    URL.revokeObjectURL(a.href);
});
click("load", ()=>$("pattern-file").click());
$("pattern-file").onchange = async (e)=>{
    try {
        const f = e.target.files?.[0];
        if (!f) return;
        const fileData = JSON.parse(await f.text());
        const p = fileData.patterns;
        const arrangement = validateSong(fileData.arrangement ?? defaultSong());
        if (!Array.isArray(p) || p.length !== 4 || p.some((p)=>!Array.isArray(p) || p.length !== 9 || p.some((l)=>!Number.isInteger(l.length) || l.length < 1 || l.length > 16 || !Array.isArray(l.steps) || l.steps.length !== 16 || l.steps.some((s)=>![
                        0,
                        1,
                        2,
                        3,
                        4
                    ].includes(s))))) throw Error();
        seq.stop();
        if (fileData.version !== 2) {
            if (!confirm("Legacy pattern: convert lane order and map alternate hits on single-sound channels to Sound 1? Original file remains unchanged.")) return;
            patterns = p.map((row)=>oldLaneOrder.map((old, i)=>({
                        ...row[old],
                        steps: row[old].steps.map((v)=>i < 6 ? v === 2 ? 1 : v === 4 ? 3 : v : v)
                    })));
        } else patterns = p;
        song.data = arrangement;
        mixer.motion.load(fileData.motion);
        songEditor.refresh();
        render();
    } catch  {
        $("notice").textContent = "INVALID PATTERN FILE";
    }
};
render();
controls();
mountHardwareViewport(root);
let lastBeat = 0, pulses = 0, pendingClock = [], starting = false, epoch = 0;
window.parent.sfAudio.drumLoaded({
    prepare: ()=>engine.unlock(),
    pad: (id)=>{const p=Array.from(document.querySelectorAll(".trigger-pad")).find(p=>Number(p.dataset.pad)===id);if(p)return hitPad(p);},
    stop: ()=>$("stop").click(),
    sync (enabled) {
        $("stop").click();
        seq.external = enabled;
        lastBeat = pulses = 0; pendingClock = []; starting = false; epoch++;
    },
    midi (code, time, masterBpm) {
        if (!seq.external) return;
        if (code === 250 || code === 251) {
            if (code === 250) $("stop").click();
            lastBeat = pulses = 0;
            pendingClock = []; starting = true;
            const token = ++epoch, startedAt = performance.now();
            $("play").click();
            const check = () => {
                if(token !== epoch || !starting) return;
                if(seq.timer) { starting = false; for(const [t,b] of pendingClock) seq.clock(t,b); pendingClock = []; }
                else if(performance.now()-startedAt<6000) setTimeout(check, 10); else {starting=false;pendingClock=[];}
            };
            check();
        } else if (code === 252) { epoch++; starting = false; pendingClock = []; $("pause").click(); }
        else if (code === 248) {
            if (Number.isFinite(masterBpm)) {
                if(seq.bpm!==masterBpm) {seq.bpm = masterBpm; $("bpm").value = String(masterBpm);}
            } else if (pulses++ % 24 === 0) {
                const bpm = 60000 / (time - lastBeat);
                if (lastBeat && bpm >= 30 && bpm <= 300) {
                    seq.bpm = bpm;
                    $("bpm").value = bpm.toFixed(1);
                }
                lastBeat = time;
            }
            if(starting) { if(pendingClock.length<192) pendingClock.push([time,masterBpm]); } else seq.clock(time, masterBpm);
        }
    }
});
document.addEventListener("keydown", (e)=>{
    if (e.key === "Escape" && !document.querySelector("dialog[open]")) window.parent.sfAudio.leaveDrums();
});
