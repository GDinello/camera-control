# Chaos Camera

Its address and repository are still called camera-control.

A camera watches people pass by, and the picture answers slowly: slow time, echoes, trails, video feedback, melting, colour glitches, ripples, mirrors and machine vision. For a window on the street, or a party at home.

Everything runs in your browser. No picture or sound ever leaves your device, and the app never tells who somebody is.

## Using it
- **Camera**, a **Film** of your own, or the **Made-up street** to try things out. Keep the camera still and stay out of the picture for the first three seconds: the app learns the empty scene and counts whatever differs from it as people. It also recognizes people by their shape, so standing still doesn't hide them.
- **Tiles**: drag one for its amount, press it to switch it on or off. Its settings appear beside the picture.
- **Scenes** are ready mixtures. **Keep**, then a number, stores your own in this browser. **Surprise me** rolls one.
- **Party** changes and morphs from look to look by itself, for hours.
- **Music** listens to the room through the microphone and lets the effects move with it. Nothing is played or kept.
- **When it sees** lets the street choose the look: four people, a dog, both hands up, or nobody at all.
- **Machine vision**: squares with names (from serious to crazy), bones, cut-outs, threads, paths, close-ups, masks, and effects that grow with the crowd. It loads 15 to 35 MB the first time.
- **Record** saves a video, **Save picture** a PNG. Keys: F full screen, R record, S save picture, P party, M music, D surprise.

There is no strobe, and the brightness of the whole picture can't jump. Small spots can still flicker where somebody moves quickly.

## Running it
`index.html` and the folder `vision` are all it needs. Serve them from a web address that starts with https (GitHub Pages does); a camera doesn't work otherwise, except on localhost. Needs a browser with WebGL 2.

The source is in `src`: `node src/build.js` puts the parts into `index.html`.

## Made with
[MediaPipe](https://github.com/google-ai-edge/mediapipe) by Google, Apache License 2.0, and its models. The licence is in `vision`.

## Midnight, and full screen on an iPhone

- **Midnight** counts down the last minute in the picture while soft echoes and trails grow (everybody stays recognizable, stronger effects step back), then everybody bursts into slow sparks. "Try the last 20 seconds now" shows it at any time. The page has to stay open.
- Safari on an iPhone keeps its bars in full screen. Share, then Add to Home Screen, opens the app without them.
- **Clear** takes all effects away, and stops Party and When it sees.

## Photo booth, Ghosts and Body swap

- **Photo booth** counts down and takes one picture, or four in one, with the effects on. The last twelve stay in the page until it is closed; you save or delete each by hand.
- **Ghosts of the evening** remembers a few seconds of whoever is there and lets them walk through again later. It is off until you switch it on, and closing or reloading the page forgets everybody. Tell your guests when you use it.
- **Body swap** lets people wear each other, the empty room, or a film.
- **Midnight** has a quiet countdown sound (bells or drums). Browsers allow sound only after the page was touched once.

## Party without a pause

- **Changes every** goes from 2 seconds to 10 minutes. **Never rests** makes each morph last until the next one begins. With Music on, the look can also change every 8 to 128 hits.
- **Machine vision: Stays as I set it** leaves Squares, Bodies and the other machine vision tiles alone while everything else morphs.

## Second screen and phones

- **Second screen** opens a window with only the picture, for a projector. Its page finds the controls again after a reload.
- **Phones** folds out under the picture. A phone takes over from the main camera and the camera comes back when the phone leaves. It shows a QR code, and a second one that joins the Wi-Fi when its name and password are filled in (they stay in the browser). `phone.html` sends a phone's camera to the page over WebRTC, without sound; up to six phones, shown one at a time, in turn or side by side. [PeerJS](https://peerjs.com) and its public server help the two find each other. The code is random and "New code" ends the old one.

## Datamosh

The old picture stays and the measured movement pushes it around in blocks, by whole pixels, so it stays sharp. A clean picture returns block by block, by time or every 8 or 32 hits of the music.

## Gentle party, phones in the corner

- **Effects at most** (30 % at first) limits what Party chooses. **Traces at most** (70 % at first) is the higher limit for Trails, Melt, Vanish and Datamosh. Only hits of the music may jump above it, and what covers the whole picture rises slowly. Machine vision set to "Stays as I set it" and the last minute of Midnight are not limited.
- **Phones** is the small QR code in the top right corner. Press it to unfold the large code, the Wi-Fi and the list of phones. Folding it keeps the phones connected; "Switch off" disconnects them.

## The music plays the people

With Music on, every hit moves the people themselves, also when no effect is on. Sixteen moves (shaders `dance` and `moves`): double, drag, grow, waves, slices, pieces, statues, rewind, jelly, jump, little army, big pixels, flower, the room bends, swap sides, stage light. They come from a shuffled deck, one or two at once; **Moves in the mix** chooses which. At most about two pushes a second, and the guard at the end limits how fast the average brightness of the whole picture can change.

## Masks: faces that match

**Masks** turns everybody into a creature of their own (drawn in `faces.js`) that makes the face its person makes: happy, in love (a kiss, or two heads together), sad, angry, surprised, neutral, silly (a wink), sleepy, sly, laughing, starry-eyed, shouting, scared, disgusted, thinking (looking up) or with the lips zipped. Now and then it does what it wants: cool, dizzy, sick, melting, drunk, listening to music, dead or a robot. MediaPipe Face Landmarker (3.7 MB more) reads expressions, not feelings, on the device. The app learns each resting face, and every other look is a close one, for faces across the room. In Party, Squares and Masks are fully on or off.

## The whole song

- **The drop** (`song` in hears.js): when the bass has gone for a while but the music goes on, the picture gets slow, dark and pale; when the bass comes back, everybody bursts (shader `drop`). At most once in eight seconds.
- **Instruments**: bass moves the bodies, the snare cuts the picture, hi-hats make sparks, voices open the masks' mouths. Without an audible bass, every hit moves the people.
- **Best dancer** (star.js): compares a tiny copy of the picture with the one before and gives the crown to whoever moves most in time. Nothing is kept and nobody is recognized.

## Vanish with a phone in the hand

- `steady.js` measures how the camera itself moves (shift, turn, zoom, people left out), and the remembered room moves with it.
- Nothing is learnt where people are recognized, or close to them. Until recognition is ready, Vanish waits.
- What nobody has seen yet is filled from its surroundings: colours flow in from the edges, sideways most of all (`fill` in `engine.js`). It becomes the real room as soon as the person or the camera moves.

## Low light

- `night.js` measures how dark and how noisy the camera is. In the dark, the picture is averaged where nothing moves and then made brighter (**Low light**: Leave it dark, Brighter by itself, Much brighter). In good light nothing changes.
- The machine's eyes get their own cleaned picture (`calm` in `vision/worker.js`). Brightening alone made recognition worse, because it brightens the noise too.
- In the dark only recognition decides who is a person, because changing lamps look like movement everywhere.
