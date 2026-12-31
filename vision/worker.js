// Looks at one camera picture at a time and says which things are where. Runs beside the page, so the picture never waits for it.
// MediaPipe (Google, Apache 2.0) with EfficientDet-Lite0: 80 everyday kinds of thing. Nothing is sent anywhere, and it can't tell who somebody is.
import { FilesetResolver, ObjectDetector } from './vision_bundle.mjs';
let finder = null; const sheet = new OffscreenCanvas(8, 8), pen = sheet.getContext('2d', { willReadFrequently: true });
function add(found, n) { // the same thing seen in two looks becomes one square around both
  for (const o of found) {
    if (o.look === n.look || o.kind !== n.kind) continue; const w = Math.min(o.x + o.w, n.x + n.w) - Math.max(o.x, n.x), h = Math.min(o.y + o.h, n.y + n.h) - Math.max(o.y, n.y);
    const cut = o.end && n.begin && w > 0 && h > .6 * Math.min(o.h, n.h); // too wide for one look, cut at the edge of both
    if (cut || w > 0 && h > 0 && w * h > .45 * Math.min(o.w * o.h, n.w * n.h)) { const x = Math.min(o.x, n.x), y = Math.min(o.y, n.y); o.w = Math.max(o.x + o.w, n.x + n.w) - x; o.h = Math.max(o.y + o.h, n.y + n.h) - y; o.x = x; o.y = y; o.sure = Math.max(o.sure, n.sure); o.look = n.look; return; }
  }
  found.push(n);
}
const here = f => new URL(f, import.meta.url).href;
onmessage = async e => {
  const m = e.data;
  try {
    if (m.start) {
      finder = await ObjectDetector.createFromOptions({ wasmLoaderPath: here('vision_wasm_module_internal.js'), wasmBinaryPath: here('vision_wasm_module_internal.wasm') }, { baseOptions: { modelAssetPath: here(m.model), delegate: 'CPU' }, runningMode: 'IMAGE', scoreThreshold: .2, maxResults: 20 });
      postMessage({ ready: true });
    } else if (m.pic) {
      const w = m.pic.width, h = m.pic.height, side = Math.min(w, h), looks = Math.ceil(Math.max(w, h) / side - .05), found = [];
      for (let i = 0; i < looks; i++) { // square looks, side by side: it was trained on squares and overlooks people in a wide picture
        const f = looks > 1 ? i / (looks - 1) : 0, x = Math.round((w - side) * f), y = Math.round((h - side) * f); if (sheet.width !== side) sheet.width = sheet.height = side; pen.drawImage(m.pic, -x, -y);
        finder.detect(sheet).detections.forEach(d => { const b = d.boundingBox; add(found, { kind: d.categories[0].categoryName, sure: d.categories[0].score, x: (x + b.originX) / w, y: (y + b.originY) / h, w: b.width / w, h: b.height / h, look: i, begin: i > 0 && b.originX < side * .04, end: i < looks - 1 && b.originX + b.width > side * .96 }); });
      }
      m.pic.close(); postMessage({ at: m.at, found });
    }
  } catch (err) { postMessage({ failed: String(err && err.message || err) }); }
};
