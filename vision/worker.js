// Looks at one camera picture at a time and says what is where. Runs beside the page, so the picture never waits for it.
// MediaPipe (Google, Apache 2.0). One kind of look per worker: things (EfficientDet-Lite0, 80 everyday kinds), bodies (Pose Landmarker) and
// shapes (Selfie Segmenter, people's silhouettes). Nothing is sent anywhere, and none of them can tell who somebody is.
import { FilesetResolver, ObjectDetector, PoseLandmarker, ImageSegmenter } from './vision_bundle.mjs';
const here = f => new URL(f, import.meta.url).href, wasm = { wasmLoaderPath: here('vision_wasm_module_internal.js'), wasmBinaryPath: here('vision_wasm_module_internal.wasm') };
const base = f => ({ baseOptions: { modelAssetPath: here(f), delegate: 'CPU' }, runningMode: 'IMAGE' }), tools = {};
const MAKE = {
  things: () => ObjectDetector.createFromOptions(wasm, { ...base('efficientdet_lite0.tflite'), scoreThreshold: .2, maxResults: 20 }),
  bodies: () => PoseLandmarker.createFromOptions(wasm, { ...base('pose_landmarker_lite.task'), numPoses: 4 }),
  shapes: () => ImageSegmenter.createFromOptions(wasm, { ...base('selfie_segmenter.tflite'), outputCategoryMask: false, outputConfidenceMasks: true })
};
const sheet = new OffscreenCanvas(8, 8), pen = sheet.getContext('2d', { willReadFrequently: true });
function addThing(found, n) { // the same thing seen in two looks becomes one square around both
  for (const o of found) {
    if (o.look === n.look || o.kind !== n.kind) continue; const w = Math.min(o.x + o.w, n.x + n.w) - Math.max(o.x, n.x), h = Math.min(o.y + o.h, n.y + n.h) - Math.max(o.y, n.y);
    const cut = o.end && n.begin && w > 0 && h > .6 * Math.min(o.h, n.h); // too wide for one look, cut at the edge of both
    if (cut || w > 0 && h > 0 && w * h > .45 * Math.min(o.w * o.h, n.w * n.h)) { const x = Math.min(o.x, n.x), y = Math.min(o.y, n.y); o.w = Math.max(o.x + o.w, n.x + n.w) - x; o.h = Math.max(o.y + o.h, n.y + n.h) - y; o.x = x; o.y = y; o.sure = Math.max(o.sure, n.sure); o.look = n.look; o.end = n.end; return; }
  }
  found.push(n);
}
function addBody(found, pts, look) { // the same body in two looks: keep the one seen more clearly
  const sure = pts.reduce((s, p) => s + p.v, 0), mid = q => [(q[11].x + q[12].x + q[23].x + q[24].x) / 4, (q[11].y + q[12].y + q[23].y + q[24].y) / 4], a = mid(pts), tall = q => Math.max(...q.map(p => p.y)) - Math.min(...q.map(p => p.y));
  for (const o of found) { const b = mid(o.pts); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < .22 * tall(pts)) { if (sure > o.sure) { o.pts = pts; o.sure = sure; } return; } }
  found.push({ pts, sure, look });
}
onmessage = async e => {
  const m = e.data;
  try {
    const job = m.job; if (!tools[job]) tools[job] = await MAKE[job]();
    const w = m.pic.width, h = m.pic.height, side = Math.min(w, h), looks = Math.ceil(Math.max(w, h) / side - .05), found = []; let mask = null, mw = 0, mh = 0;
    if (job === 'shapes') { mw = Math.round(w * 256 / side); mh = Math.round(h * 256 / side); mask = new Uint8Array(mw * mh); }
    for (let i = 0; i < looks; i++) { // square looks, side by side: these were trained on squares and overlook people in a wide picture
      const f = looks > 1 ? i / (looks - 1) : 0, x = Math.round((w - side) * f), y = Math.round((h - side) * f); if (sheet.width !== side) sheet.width = sheet.height = side; pen.drawImage(m.pic, -x, -y);
      if (job === 'things') tools.things.detect(sheet).detections.forEach(d => { const b = d.boundingBox; addThing(found, { kind: d.categories[0].categoryName, sure: d.categories[0].score, x: (x + b.originX) / w, y: (y + b.originY) / h, w: b.width / w, h: b.height / h, look: i, begin: i > 0 && (w > h ? b.originX : b.originY) < side * .04, end: i < looks - 1 && (w > h ? b.originX + b.width : b.originY + b.height) > side * .96 }); });
      else if (job === 'bodies') { const r = tools.bodies.detect(sheet); r.landmarks.forEach(l => addBody(found, l.map(p => ({ x: (x + p.x * side) / w, y: (y + p.y * side) / h, v: p.visibility ?? 1 })), i)); r.close && r.close(); }
      else { const r = tools.shapes.segment(sheet), c = r.confidenceMasks[0], a = c.getAsFloat32Array(), cw = c.width, ch = c.height, ox = Math.round((mw - 256) * f), oy = Math.round((mh - 256) * f);
        for (let yy = 0; yy < 256; yy++) for (let xx = 0; xx < 256; xx++) { const v = a[(yy * ch >> 8) * cw + (xx * cw >> 8)] * 255, at = (yy + oy) * mw + xx + ox; if (v > mask[at]) mask[at] = v; } r.close(); }
    }
    m.pic.close(); postMessage({ job, at: m.at, found, mask, mw, mh }, mask ? [mask.buffer] : []);
  } catch (err) { m.pic && m.pic.close && m.pic.close(); postMessage({ failed: String(err && err.message || err) }); }
};
