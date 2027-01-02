# Chaos Camera

An instrument for working with live pictures: several cameras at once, machine vision as material, effects, masks, post-processing and projection mapping. It runs in the browser at https://gdinello.github.io/camera-control/. Pictures and sound are processed on the device and are never uploaded.

It opens without any effect. Nothing is recorded until you record it.

## Signal path

Inputs → mixer → effects and computer vision → grade → masks → mapping → output window

**Input.** Cameras, phones, films, images, another window, and a test signal. *From another app* takes the window of Unreal Engine, TouchDesigner, Jitter or any other program (`src/apps.js`): it trims the title bar by itself and can make black see-through over another input. A closed window keeps its settings until it is chosen again. Each input has its own crop, rotation and mirroring. A makes it the main input; the + beside it sends it to a surface, to a new surface, to input B or, for patterns, to a mask. LIVE has the same list under Inputs. The mixer shows one input, a sequence, a grid, interleaved strips or layers; input B serves as a second picture for masks, displacement and isolation.

**LIVE.** The page for a show (`src/live.js` keeps and fades scenes, `src/show.js` draws the page). A scene holds the whole instrument at the moment it was saved and says which parts come back: effects, inputs and mixer, patterns, masks, modulation, sound and grade, if wanted also mapping and lights. Four fades: *Morph* lets every number travel and changes the rest in the middle under a short dissolve, *Dissolve* melts out of the last picture, *Black* goes through black, *Cut* is immediate. Fade times count in seconds, beats or bars, and a start can wait for the next beat or bar. Scenes start by hand, key, MIDI note, program change or controller, OSC (`/chaos/live/scene 4`, `/chaos/live/go`, `/chaos/live/back`, `/chaos/live/knob/1 0.5`), from Chaos Link, by themselves after a time, or when the camera sees something. Eight knobs move up to eight settings each.

Scenes can also be opened, updated and saved in Edit, in the bar below the picture (`src/bank.js`). A dot marks unsaved changes, holding the open scene shows the saved version, and the last six versions of each scene stay in the browser's storage and go along in an exported project. Films, images, 3D models and caught sounds that a scene uses stay there too, even when they are taken out of the list, and come back with the scene.

Also in LIVE (`src/act.js`, `src/peek.js`): a fader that fades by hand and can stop anywhere (`/chaos/live/fade 0.4`); hits that work while held or switch on and off, with velocity as the amount (`/chaos/live/hit/1 1`); set lists with a note for each step (`/chaos/live/set "Name"`); drift, which lets a scene vary slowly around what was saved (`/chaos/live/drift 0.5`); shows, which record what was done and when, never picture or sound, and play it again by time or by bars (`/chaos/live/record 1`, `/chaos/live/play 1`); and a small moving preview of the next scene (`/chaos/live/preview 1`). The preview is the same page in a hidden frame: it borrows the inputs and what the recognition found, opens no camera and stores nothing. Every control also takes MIDI, and its state is sent back over OSC.

**Instrument.** In Computer vision, fingers (each one's distance to the thumb, left and right apart), spread, open hand, height, tilt, the distance between the hands, face (mouth, smile, eyebrows, eyes, head) and body (arms, crouch, speed) become values from 0 to 1. Each has a range that can be learned by moving once, calm, curve and a rule for when it is lost. They move any setting and go to Ableton Live by OSC, MIDI (controllers 20 to 31 and 102 to 119) or Chaos Link. Code: `src/play.js`. Nobody is identified.

**Computer vision.** What the machine measures, drawn as material: detection with 80 categories, pose, hands, face mesh, expression masks, contours, motion vectors, feature tracking, presence, trajectories, relations, inspection, readout. With "Picture under the readings" at 0 they stand alone on black. Recognition works with shapes and categories and never identifies anybody. Each model is loaded the first time it is used.

**Effects.** Time (delay, slit scan, channel delay, echo), trace (hold, trails, feedback, melt, datamosh), material (relief, pixel sort, reaction, flow lines, displace, macroblocks, strips, dither) and figure (absence, isolate, exchange, fragment, recall).

**Masks.** Up to twelve layers: smoke, clouds, cells, static, bands, liquid, gradients, a loaded image or film, a drawing, the figures, brightness, movement, presence, reaction. A mask limits the composition, only the effects, reveals input B, or lies over the projection. Noise starts as a **frame** around the picture; the Placement menu moves it inwards, to the centre, to one side, into the corners or over the whole picture. A layer adds to the ones above it, cuts them away, or shows the difference, always only where it lies itself; a fourth choice keeps only the overlap. Drawing tools: polygon, freehand, rectangle, ellipse, line, brush, eraser, and point editing.

**Grade.** Exposure, brightness, contrast, gamma, levels, saturation, hue, temperature, tint, invert, false colour, threshold, sharpen, blur, glow, chromatic aberration, vignette, grain.

**Time.** Every input can run up to eight seconds late, and can be duplicated, so that one camera shows several moments at once in a grid, in strips or in layers.

**Two places.** Transfer puts the people seen by a second camera into the room of the first, in front of or behind the people there. With Absence, the room is emptied for them.

**Posture memory.** Keeps a cut-out of every new posture and, when somebody takes a similar one, puts the earlier picture in their place, whoever it was and whichever camera saw it. It compares joints, never faces. Composed of three, a body gets its head, trunk and legs from three different people. Off until you turn it on; the cut-outs stay in the page's memory and are gone when it closes.

**The machine chooses the camera.** In the arrangement One at a time, the picture can go to the input with the most movement, the most people, the nearest person, whoever faces the camera, or a raised hand.

**Browsers.** Where a browser gives its workers no WebGL, recognition runs inside the page instead, more slowly. If a device falls below 20 pictures a second, the working resolution goes down by itself (Input, Automatic resolution).

**Chain.** Ten effects work one after the other. Their order can be changed, and seven of them can be limited to figures, surroundings, movement, bright or dark parts.

**Mapping.** Up to sixteen surfaces (rectangle, ellipse, polygon, triangle) with four corners in true perspective or a mesh up to 8 × 8, their own part of the picture or a single input shown directly, blending, colour, and soft edges with an adjustable curve for overlapping projectors. Handles move by mouse or, pixel by pixel, with the arrow keys. A test card helps to align them. "Second window" opens the output for a projector. *Keep aspect ratio* lets a corner resize the whole surface around the opposite one; *Match content* makes it an upright rectangle in the proportions of its content. *Show projectors* and *Show lights* lay their places behind the surfaces while these are edited, only in this window.

**Generative.** Patterns made without a camera: 49 generators in five groups (signs and type: Binary, Square wave, Register, Barcode, Glyphs, Type, Subdivision, Halftone, Flip discs, Cascade; lines: Signals, Contours, Stripes, Moiré, Grid, Tiles, Ridges, Rings, Scope, Engraving, Beams, Weave, Seed head, Quasicrystal, Compass; matter: Smoke, Liquid, Ink, Metal, Currents, Cells, Gradient, Interference; systems: Reaction, Colony, Particles, Attractor, Life, Automaton, Network; space: Cloud, Blocks, Terrain, Sphere, Corridor, Folds, Seeds, Bulge, Hexagons), up to three in layers, with own colours, warp, feedback and five forms of wave. “Line and edge” shapes the marks: corners from spiky over round to square, spikes, rough edges, tearing, contrast and posterise. Brightness, figures or movement of a chosen input, or the sound, can shape them. A pattern can be an input of the mixer, lie on a surface of the mapping or be a mask. Up to eight patterns are kept with the project.

**Layers that work on each other.** In Generative, a layer can cover the one below, bend it like glass, cut it out, or make it grow where it is light itself; it can be hidden while it does so. Any layer can also feed on its own last picture. OSC: `/chaos/pattern/<n>/<layer>/works` (0 covers, 1 bends, 2 cuts, 3 grows), `.../strength`, `.../visible`, `.../feedback`. **Evolve** shows the pattern with eight variations around it. Tap one and it becomes the next middle; only “Keep this one” changes the pattern itself.

**What can shape a pattern.** Besides brightness, figures, movement and sound of a camera: the *memory of the room* (the pattern grows where people walk or stand; only a map of places is kept, never a picture of anybody), *hands* (pull, push or whirl), *between people* (a bridge grows between two who come close), *your picture* (loaded or drawn) and *notes* (each MIDI note plants a shape; OSC: `/chaos/note <pitch 0-127> <velocity>`). Type can use a font of your own.

**Journey.** Up to eight saved moments of a pattern. Play lets it travel between them, in ten seconds or four hours.

**Stray.** One random value after the other with a smooth way between them, like the wave of that name in Ableton's LFO. It is a signal in Modulation (Period is the time from one value to the next), a wave in Generative and a kind of light for Light lines.

**3D.** Generative, 3D opens FBX, GLB, glTF, OBJ, STL, PLY (meshes, point clouds, Gaussian splats as points) and XYZ. A model shows as a surface, lines, points or level lines, several at once; it turns, is cut open, or is walked through from the inside. Files stay in the browser. Reading happens in `space/reader.js`, a worker built from `src/reader/` with esbuild (`npm install && npm run build` there; it contains [three.js](https://threejs.org), MIT licence).

**Projectors.** Up to six windows, each with its part of the whole picture (`src/beams.js`): side by side, stacked or free, soft edges that add up evenly in light, corners, mesh, brightness, colour and black level for each, and a grid and a grey as test cards.

**Modulation at the setting.** The wave beside a slider opens a connection in place: 11 time signals (shape, phase, seconds or beats, a drawn sequence of 4 to 16 steps), 11 sound signals, what the camera sees, MIDI and OSC; each with amount, direction, curve, slower fall, threshold and a second signal that limits it. The clock (`TEMPO` in `src/control.js`) follows a typed or tapped tempo, the music, or MIDI clock.

**Space and Tone.** One more pass over a finished pattern layer (`GEN_TUNE` in `src/patterns.js`): size, stretch, twist, lens, ripple, polar, repeat, symmetry, slipped rows; brightness, contrast, invert, outlines, hue, colour split, glow, grain.

**Materials.** A model wears up to six of 43 materials, one for each part or group of parts (tap the part in the picture): realistic (plaster, marble, steel, glass, velvet…), abstract (wire, X-ray, contours, dot screen, binary…) and made of a live input or another pattern. All are calculated in one shader (`src/skin.js`), with reflected surroundings, cast shadows, refraction and iridescence. The shape can be twisted, bent, broken into blocks or parts and repeated in rows; the lens has bloom and depth of field. Every one of these settings can be modulated.

**Particles.** Generative, Particles: clouds of up to a million points (a quarter of that on phones), born from an algorithm (Swarm, Attractor, Vortex, Growth, Lattice, Field), from a loaded model or from a camera. Twelve movements (Flow, Orbit, Dissolve, Fall, Break, Slices, Wave, Web, Hand, Morph, Burst, Twist), two at a time; a model can stay solid where its points haven't left yet. `src/dust.js`.

**Light lines.** Lines drawn point by point along real edges (a door frame, a shelf), straight or curved, open or closed. Light stays steady, runs along, fills them up, marches in dashes, breathes or sparks. It is set off by time, hits of the sound, somebody in a zone, a MIDI note or OSC, at most three times a second. Lines and surfaces share one list of sixteen.

**Sound.** The picture as an instrument, up to eight voices: Scan (a line across, down or around plays what it touches), People (a voice for everybody, pitch from hand, head or size, place as stereo), Particles (tiny notes from bright or moving places) and Raw (rows of the picture as a waveform), Drone (a chord that opens with the light, adds a tone for each person, with wavefolding and distortion), Main voice (six timbres, sings where light, movement or a hand is) and Beat (the data of the picture in 8, 16 or 32 steps, hits where it has edges, melodic, noisy like a torn drum machine, or both) and Pixels (up to 48 points, in a grid, scattered or placed by hand; colour, brightness or height is the note). Nine glitches (stutter, roll, skip, chop, pitch madness, tape stop, crush, data rot, freeze) tear the voices that are switched to them, on beats, movement or zones, and when Datamosh, Macroblocks or Slit scan tear the picture; Hold freezes the sound and Black fades it out. One key, scale, tempo and space for all; every setting can be modulated; notes leave as MIDI, one channel for each voice; recordings keep the sound. It is silent until switched on, and a limiter in the audio worklet holds all voices together below a peak of 0.25 and an average of -24 dB.

**Ableton Live.** With the Max for Live device Chaos Link, each track's low, middle, high, level and hit become modulation signals, Live's tempo drives everything in time, and knobs in Live hold on to settings here. It speaks through the same local door as the OSC helper (port 9129).

**Sound, further.** Each row of a Beat (thump, crack, burst, tick) has its own level and glitch, and is a signal that can move any setting. Every other voice can duck under the hits. Catch plays pieces of a sound recorded with the microphone (up to four seconds, kept on the device only) or loaded from a file. Record writes 24 bit WAV files of 4, 8 or 16 bars, sample-exact, as a mix or one file for each voice. Each voice has its own amount of space.

**A camera in the background.** The instrument in Computer vision can watch a camera that isn't in the picture. A tracking view over the stage shows what it sees; it is part of the controls and never reaches an output or a recording.

**Synth.** A voice with two oscillators (sine, triangle, saw, square, pulse, supersaw, noise, and the picture as a wave), frequency modulation, a filter with its own envelope, and eight presets; played by movement, as an arpeggio, as a chord or by hands (`src/synth.js`).

**Several loudspeakers.** With an interface of four, six or eight outputs, voices move between the speakers after the people or marks that play them, or stay on a pair of their own. Every channel has its own limiter and a test tone.

**Matrix, search, DMX monitor.** The matrix in Modulation shows every mapping as a number between a signal and a destination. The magnifying glass (or `/`) finds every tool. The DMX monitor opens in its own window.

**Load.** The composition runs at 30 pictures a second by default (24, 30 or 60), recognition rests between looks, and steps that change nothing are skipped.

**Without the internet.** A service worker keeps the page; "Save for offline use" (Input) or installing it as an app also keeps the recognition models, about 40 MB. Phones as cameras still need the internet. The fonts Syne, Instrument Sans and DM Mono are included under the SIL Open Font License (`fonts/`).

**In front of an audience.** Hold keeps the second window and full screen still while the next look is prepared. Black fades them out and in. Lock, in Mapping, protects the surfaces from being moved. The browser asks before the page is closed while the second window or a recording is running.

**Lights.** Under Mapping, Lights: up to 64 DMX lamps and LED strips (dimmer, RGB, RGBW, with or without a dimmer channel; strips of up to 680 points that run on into the next universe). Each takes the mean colour of its place in the output, or follows a signal, a zone or one colour; strength, smoothing and a ceiling for each, and strength can be moved by any signal, MIDI or OSC (`/chaos/lamp/<n>/strength`, `/on`). Through a DMX USB Pro or compatible box directly from Chrome or Edge on a computer (Web Serial, universe 1), or as Art-Net or sACN through the helper in `osc/`. All lamps together become clearly brighter at most three times a second while the flash limiter is on. When the page closes, the helper puts the lamps out after five seconds; a USB box may keep its last values, so press Disconnect first. Tested with a simulated box and simulated network packets only.

**Modulation.** Time, sound from the microphone, what the camera sees, or a MIDI controller can move any setting. **Zones** are areas drawn on the picture that react to figures or movement: they move settings, call up states and play notes. **MIDI out** sends zones as notes and any signal as a controller, for example to Ableton Live. **OSC** works in both directions, see below.

**States.** Your own states (effects, computer vision and grade), 29 studies as starting points, automatic morphing between them, and triggers that call up a state when something is seen. Export project makes one file (`.chaos`, `src/parcel.js`) with everything in it: scenes and their earlier versions, mapping, films, images, 3D models, fonts, caught sounds and recorded shows. Import opens it on another device. It doesn't hold recorded figures or the map of movement in a room, and phones and captured windows have to be connected again. Settings only makes a small `.json` without the files. In the same browser films, images and the whole setup come back after a reload.

## Keys

K black, M mute, P hold, F full screen, S still, R record, C clear all, X chance, B computer vision alone, 1 to 9 scenes, Ctrl or Cmd S updates the open scene (with Shift: new scene), H short guide, Ctrl or Cmd Z undo, with Shift redo. Undo (`src/past.js`) covers the whole project: every tab, deletions, replaced files and scenes. One gesture is one step; what the app does by itself isn't a step.

In LIVE: L switches between Edit and LIVE, Space is GO, Backspace goes back, the arrows choose the next scene, 1 to 9 start a scene. Z Y U I O N J play the seven hits while held.

## Notes

- **Flash limiter** (Input, Composition) keeps the brightness of the whole picture from jumping. It is on at the start. Small areas can still flicker, and light that is switched off on purpose in the mapping is not limited.
- **Phones** scan the code in the top right corner and send their camera over WebRTC, without sound, up to six at once. The public [PeerJS](https://peerjs.com) service helps them find the page. If a direct connection is impossible there is no relay.
- **Recall**, **Posture memory** and recordings hold pictures of people. The first two are off until they are switched on and are forgotten when the page closes. Tell the people you film.
- A camera that is unplugged comes back by itself when it is connected again.
- Cameras need an https address or localhost. WebGL 2 is required. Chrome and Edge offer the most: MIDI, window capture and several cameras.

## Building

`node src/build.js` joins the parts in `src` into `index.html`. There are no dependencies.

The version made for New Year's Eve 2026, with its party mode, is commit `2e37799`.

## Made with

[MediaPipe](https://github.com/google-ai-edge/mediapipe) and its models by Google, Apache License 2.0 (see `vision/LICENSE`), [PeerJS](https://github.com/peers/peerjs), MIT (see `phones`), and qrcode-generator by Kazuhiko Arase, MIT.

A click on the name of a setting returns it to its starting value; on sliders a second click brings the last value back.

## OSC

A web page cannot send or receive OSC by itself, because OSC travels over UDP. `osc/chaos-osc.js` is a small helper that passes it on. It has to run on the computer that shows Chaos Camera, and needs only Node.js:

```
node chaos-osc.js
```

Then press Connect under Modulation, OSC, and allow access to this device if the browser asks. The helper listens on UDP port 9000 and sends to 127.0.0.1:9001; both can be changed in the app. Other devices in the same network can send to the computer's address. Only Chaos Camera's own page may connect to the helper. Use Chrome on a computer; Safari and phones may refuse the connection.

| Address | Values |
| --- | --- |
| `/chaos/set/<setting>` such as `/chaos/set/echo` or `/chaos/set/echo/copies` | 0 to 1 over the range of the slider; the number of the choice for named choices; `#rrggbb` for colours |
| `/chaos/study`, `/chaos/state` | number from 1, or name; then seconds of transition |
| `/chaos/mask/<n>/on`, `opacity`, `level`, `reach`, `placement`, `speed`, … | 0 to 1; placement 0 to 7: whole picture, frame, centre, top, bottom, left, right, corners |
| `/chaos/pattern/<n>/<layer>/number`, `first`, `second`, `warp`, `speed`, `shaped`, `opacity`, `third`, `fourth`, `corners`, `spikes`, `density`, `rough`, `tears`, `contrast`, `tones` | 0 to 1 (`corners`: 0 is spiky, 0.5 round, 1 square); `generator` takes 0 to 39, `text` takes words for Type |
| `/chaos/line/<n>` | sets off the n-th light line, when it is set to OSC |
| `/chaos/lamp/<n>/on`, `strength`, `smooth`, `top`, `x`, `y` | 0 to 1 |
| `/chaos/surface/<n>/input` | number of an input, 0 for the composition |
| `/chaos/surface/<n>/on`, `/chaos/hold`, `/chaos/black`, `/chaos/automatic` | 0 or 1 |
| `/chaos/a`, `/chaos/b` | number of the input |
| `/chaos/clear`, `/chaos/chance`, `/chaos/undo`, `/chaos/redo`, `/chaos/still` | none, or 1 |

Any other address can move a setting: choose the signal "OSC control" in a connection and press Learn. Sent: `/chaos/movement`, `/chaos/brightness`, `/chaos/zone/<n>`, `/chaos/zone/<n>/in`, and with "People too" `/chaos/people`, `/chaos/area`, `/chaos/figure` (across, down, size). The instrument in Computer vision sends `/chaos/play/left/index` and its other values (`left` and `right`: index, middle, ring, little, spread, open, height, across, tilt; `hands/apart`; `face`: mouth, smile, brows, eyes, turn, nod, tilt; `body`: raised, wide, crouch, speed), each from 0 to 1. Any signal can also be sent to an address of its own, as the target "OSC out: value".

**Phones, near and far.** A phone that changes network or loses its connection makes a new one while the old picture still stands; its place among the inputs is kept for ten minutes. Devices in one network meet directly. Far apart they go directly if their networks allow it, otherwise encrypted through a relay (TURN): the free public one of PeerJS, or one's own, entered under Phones. Its address, user and password stay in the browser of the computer (`phones/ways.js`).
