# Camera-control

A camera watches people pass by, and the picture answers slowly: slow time, echoes, trails, video feedback, melting, colour glitches, ripples, mirrors and machine vision. For a window on the street, or a party at home.

Everything runs in your browser. No picture ever leaves your device, and the app never tells who somebody is.

## Using it
- **Camera**, a **Film** of your own, or the **Made-up street** to try things out. Keep the camera still and stay out of the picture for the first three seconds: the app learns the empty scene and counts whatever differs from it as people.
- **Tiles**: drag one for its amount, press it to switch it on or off. Its settings appear beside the picture.
- **Scenes** are ready mixtures. **Keep**, then a number, stores your own in this browser. **Surprise me** rolls one.
- **Party** changes and morphs from look to look by itself, for hours.
- **Record** saves a video, **Save picture** a PNG. Keys: F full screen, R record, S save picture, P party, D surprise.
- **Squares** loads the machine's eyes the first time, about 21 MB.

There is no strobe, and the brightness of the whole picture can't jump. Small spots can still flicker where somebody moves quickly.

## Running it
`index.html` and the folder `vision` are all it needs. Serve them from a web address that starts with https (GitHub Pages does); a camera doesn't work otherwise, except on localhost. Needs a browser with WebGL 2.

The source is in `src`: `node src/build.js` puts the parts into `index.html`.

## Made with
[MediaPipe](https://github.com/google-ai-edge/mediapipe) by Google, Apache License 2.0, and its models. The licence is in `vision`.
