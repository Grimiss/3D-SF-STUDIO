# Sound Factory 3D Studio

Build 27, 21 December 2026. The complete static application lives in dist. No build step is required.

From this directory run `python -m http.server 8080 --directory dist` and open http://localhost:8080/ in a browser. On Windows use `py` if needed. Allow audio and MIDI access when prompted. Internet access is needed for live instrument updates.

Room layouts, settings and other browser storage stay with the original browser and site address. Export your layout in Edit studio before moving to another host.

The live ChatGPT Site remains separately deployed. GitHub commits do not automatically publish it.

## GA Audio

Open the Hi-Fi view. Click the platter or a tape well to start or stop it. Vinyl surface noise starts when the stylus lands. Drag the lit FM scale horizontally or drag the tuning knob vertically. FM simulates reception on the studio mix. Drag the amplifier knobs vertically or use the panel sliders. Open audio accepts local MP3 and WAV files. The player runs through the Hi-Fi strip on channel 7. The listening effects process the studio mix independently of the local player.

## MC-01

Click SYNC above FX Lab or use MC-01 in the toolbar. Choose the DSM9 sequencer and/or Poly 12 arpeggiator after those instruments load. Christmas also offers sleigh bells. Set the tempo and press Start. The clock uses 24 pulses per quarter note. Connect MIDI lists external clock input and output ports in browsers with Web MIDI. MIDI settings opens the existing Poly 12 device and channel panel. Avoid routing the same clock output back to its input.

Build 15 remains in Git history at f0ce3fd4ca5110de2ec85c5430390de620576edb.

## Build 17

Central Station is the main view. Turning away from the desk smoothly blends to the seated camera. The front Drone Machine is 4.85 m wide with a ceiling gap. Each speaker moves in 5.5 cm and turns towards the seat once on layout migration. Lighting closes via ×, Escape or an outside press. Build 16 remains available at c548572c874930895378a030e8a047db49f8ea84.


### Build 18
- Flush Drone Machine wall without the oversized backing panel.
- Charcoal console with angled solo/mute bank, DESK AUTOMATION, colour-coded controls, cylindrical legs and backlit track labels.
- Live instrument interfaces projected onto their equipment faces in close-up; 2D editor retains the same mounted iframe. Drone Machine and microSEQ remain reference-only.
- Black GA Audio Hi-Fi with an independent MP-16 media player shelf and transport.
- Existing Build 17 remains the parent commit for rollback.


### Build 19
- Wider charcoal desk, engraved side legends, backlit channel names, steeper M/S controls and centered rounded automation module.
- Damped scroll zoom, rear camera repositioning and legacy lounge overlap correction.
- MIDI Follow Focus, Lock Focus, fixed channel routing and learn profiles for integrated engines and desk. Clock unchanged; note-off routing follows initial note destination. Configure Omni receive for multichannel fixed routing. Drone Machine and microSEQ remain visual references.
- Build 18 retained as parent for rollback. Browser preview verified mixer controls and routing menus; simulated MIDI tests passed; physical hardware not tested.

### Build 20
- Widen room shell by 0.8 m; move acoustic treatment, wall instruments, lighting and Christmas decorations with the walls. Reposition monitors and racks for unobstructed central sightlines; preserve previous room layout in separate local storage.
- Extrude the user’s GA reel silhouette into real coplanar aluminium flange geometry with concentric hub and tape packs; preserve independent reel rotation and Canvas fallback.
- Validate central and mastering views, reel play/stop and syntax before deployment. Build 19 remains the parent commit.

### Build 21 — audio recovery
Adds shared audio context startup and resume handling, audio status, sound check and explicit output restoration. Tested the Hi-Fi sound check and DSM9 playback at the master output in the preview. Build 20 retained in history.

### Build 22 — tablet audio and close controls
Optional media-stream output, direct WAV speaker check, peak-hold diagnostics and consistent close controls on studio windows and same-origin native instrument dialogs. Preview validated output switching, signal peak of -29 dB, X and backdrop dismiss. Tablet speaker playback requires device validation.

### Build 23 — optional High Realism graphics
Separate material and lighting shader plus enhanced Canvas fallback, persistent graphics quality, FPS/render timing, adaptive resolution. Basic retains its rendering and geometry. No audio, MIDI, camera, or instrument source modifications. Both shaders compiled/linked in GLES2; in Canvas browser preview DSM9 master output remained active during repeated switching, and reported browser latency estimate remained 42 ms. Physical-device audio latency and GPU performance still need real-device testing. No Space Mix implementation exists in Build 22 checkout, so no changes to Space Mix.

### Build 24 — MC-01 clock, rotary direction, focused mixer and sticky menus
- Timestamped MIDI clock lookahead and direct master BPM for linked Poly 12/DSM9; independent target linking; Poly arp phase no longer resets on each heartbeat.
- Correct clockwise 3D rotary markers; focused instrument strip mirrors existing desk pan, tone, send/return parameter, mute, solo, level and stereo meters.
- Top and bottom menus stay open after edge reveal until closed with ×.
- Verified live instrument preview at 60 and 180 BPM; DSP/scheduling checks at 60/120/180 BPM. Physical audio/MIDI hardware not tested.

### Build 25 — Restore live instrument updates
- Local bundled TypeScript transformer removes CDN dependency for DSM9 and GMC-9000.
- Fix duplicated tick statement during DSM9 clock bridge injection. Preserve MIDI clock routing.
- Focused channel strip displays loaded GitHub revision or explicit local backup.
- Verified live DSM9 eea95ea with factory presets, Next, and mixer signal; sampler live source also loaded. Existing backup retained.

### Build 26 — Audio priority and clock defaults
- Suppress heavy ambient room redraws while audio is running and renderer is slow or an instrument editor is focused; adaptive resolution and frame cap. Functional audio/automation kept active.
- DSM9 and Poly 12 follow MC-01 by default; opt-out persists. Local playback can start a free-running clock without launching other transports. Christmas bells remain opt-in.
- Preview verified default links, output signal and graphics mode switching; physical audio still needs device testing.

### Build 27 — FX Lab gain correction
- Active FX Lab uses unity return trim, linear send up to unity, and existing desk return fader; no obsolete tape-echo attenuation. Legacy fallback unchanged.
- Gain logic and JavaScript syntax verified. Actual listening and tablet validation remain outstanding.
