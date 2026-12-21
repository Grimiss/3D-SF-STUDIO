# mikroSEQ integration
Source: https://github.com/Grimiss/mikroSEQ
Branch: main
Bundled commit: 8055da9a741291e7a1ddfc529921cb070f221262
Artifact: dist/GRIMISS_mAMB_v0_7.html (instrument reports v0.5.1)
SHA-256: 228d373a924dbd8ae50c55ef2a08c0e92683d5c29b7edee308d305447a62fe8c

The upstream artifact is unmodified. At runtime the studio resolves main to a commit and loads the single HTML file from GitHub, adapting its shared-context, worklet, stereo output and MIDI hooks. It uses this bundled verified revision if the live fetch or integration fails. The adapter retains the standalone instrument's sequencer and preset system rather than activating the Drone Machine-specific multitrack host mode.
