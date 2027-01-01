// Looks at one camera picture at a time and says what is where. Runs beside the page, so the picture never waits for it.
// MediaPipe (Google, Apache 2.0). One kind of look per worker: things (EfficientDet-Lite0, 80 everyday kinds), bodies (Pose Landmarker),
// shapes (Selfie Segmenter, people's silhouettes), hands (Hand Landmarker) and faces (Face Landmarker: how far a mouth smiles or eyebrows go down). Nothing is sent anywhere, and none of them can tell who somebody is.
import { FilesetResolver, ObjectDetector, PoseLandmarker, ImageSegmenter, FaceLandmarker, HandLandmarker } from './vision_bundle.mjs';
const here = f => new URL(f, import.meta.url).href, wasm = { wasmLoaderPath: here('vision_wasm_module_internal.js'), wasmBinaryPath: here('vision_wasm_module_internal.wasm') };
const base = f => ({ baseOptions: { modelAssetPath: here(f), delegate: 'CPU' }, runningMode: 'IMAGE' }), tools = {};
const MAKE = {
  things: () => ObjectDetector.createFromOptions(wasm, { ...base('efficientdet_lite0.tflite'), scoreThreshold: .2, maxResults: 20 }),
  bodies: () => PoseLandmarker.createFromOptions(wasm, { ...base('pose_landmarker_lite.task'), numPoses: 4 }),
  shapes: () => ImageSegmenter.createFromOptions(wasm, { ...base('selfie_segmenter.tflite'), outputCategoryMask: false, outputConfidenceMasks: true }),
  faces: () => FaceLandmarker.createFromOptions(wasm, { ...base('face_landmarker.task'), numFaces: 6, outputFaceBlendshapes: true, minFaceDetectionConfidence: .4, minFacePresenceConfidence: .4 })
};
// Hands are followed from picture to picture, one tool for each square look: the points then sit about twice as close on small hands (measured). Every further tool needs the engine loaded anew, hence the number
const grips = []; let lastTime = 0, turn = 0; const gripOf = async i => grips[i] ||= await HandLandmarker.createFromOptions(i ? { ...wasm, wasmLoaderPath: wasm.wasmLoaderPath + '?' + i } : wasm, { ...base('hand_landmarker.task'), runningMode: 'VIDEO', numHands: 4, minHandDetectionConfidence: .4, minHandPresenceConfidence: .4 }), held = [];
// what fingers do, from the points in space, so that turning the hand changes little: thumb to each finger, spread, open. In parts of the size of the palm
function measure(l) { const d = (a, b) => Math.hypot(l[a].x - l[b].x, l[a].y - l[b].y, l[a].z - l[b].z), palm = (d(0, 9) + d(5, 17)) / 2 || 1; return [d(4, 8), d(4, 12), d(4, 16), d(4, 20), (d(8, 12) + d(12, 16) + d(16, 20)) / 3, (d(0, 8) + d(0, 12) + d(0, 16) + d(0, 20)) / 4].map(v => v / palm); }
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
// low light: pictures in a row are averaged where nothing moves, so the noise goes; brightening helps only silhouettes and faces (measured), and only after that
const desk = new OffscreenCanvas(8, 8), ink = desk.getContext('2d', { willReadFrequently: true }), before = {};
function calm(m, w, h, key, at) {
  if (desk.width !== w || desk.height !== h) { desk.width = w; desk.height = h; } ink.drawImage(m.pic, 0, 0); const im = ink.getImageData(0, 0, w, h), d = im.data, n = w * h; let b = before[key];
  const g = new Float32Array(n); for (let i = 0; i < n; i++) g[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
  const s = new Float32Array(n); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; s[i] = (g[i - w - 1] + g[i - w] + g[i - w + 1] + g[i - 1] + g[i] + g[i + 1] + g[i + w - 1] + g[i + w] + g[i + w + 1]) / 9; }
  if (!b || b.w !== w || b.h !== h || at - b.at > 1) b = before[key] = { w, h, c: new Float32Array(n * 3), s, n: new Float32Array(n) }; b.at = at; const low = .3 + m.night.noise * 100, high = low * 2 + 1;
  for (let i = 0; i < n; i++) { const go = Math.min(1, Math.max(0, (Math.abs(s[i] - b.s[i]) - low) / (high - low))), a = Math.min(6, b.n[i] * (1 - go) + 1), k = 1 / a; b.n[i] = a; for (let q = 0; q < 3; q++) b.c[i * 3 + q] += (d[i * 4 + q] - b.c[i * 3 + q]) * k; b.s[i] += (s[i] - b.s[i]) * k; }
  const mid = Math.max(.012, m.night.mid), G = key === 'shapes' || key === 'faces' ? Math.min(8, Math.max(1, .24 * (1 - mid) / (mid * .76))) : 1;
  for (let i = 0; i < n; i++) { const r = b.c[i * 3], e = b.c[i * 3 + 1], f = b.c[i * 3 + 2], k = G > 1 ? G / (1 + (r * .3 + e * .59 + f * .11) / 255 * (G - 1)) : 1; d[i * 4] = r * k; d[i * 4 + 1] = e * k; d[i * 4 + 2] = f * k; } ink.putImageData(im, 0, 0); m.pic.close(); m.pic = desk; m.pic.close = () => {};
}
let told = false; // which points of a face belong together is said once
onmessage = async e => {
  const m = e.data;
  try {
    const job = m.job; if (m.night) calm(m, m.pic.width, m.pic.height, job, m.at); else delete before[job]; if (job !== 'hands' && !tools[job]) tools[job] = await MAKE[job]();
    if (job === 'faces') { // the whole picture in square looks, then a strip of cut-out heads, one square for each body: faces across the room are only large enough there
      const scores = (b, l) => { const s = {}; b.categories.forEach(c => s[c.categoryName] = c.score); const a = l[61], z = l[291], L = l[234], R = l[454], w = Math.hypot(R.x - L.x, R.y - L.y), ux = (R.x - L.x) / w, uy = (R.y - L.y) / w, mx = (l[13].x + l[14].x) / 2, my = (l[13].y + l[14].y) / 2, low = q => -(q.x - mx) * uy + (q.y - my) * ux; s.droop = (low(a) + low(z)) / 2 / w; s.mouth = Math.hypot(z.x - a.x, z.y - a.y) / w; const n = l[1], along = (n.x - (L.x + R.x) / 2) * ux + (n.y - (L.y + R.y) / 2) * uy, ex = (l[33].x + l[263].x) / 2, ey = (l[33].y + l[263].y) / 2, down = q => -(q.x - ex) * uy + (q.y - ey) * ux; s.turn = along / w; s.nod = down(n) / (down({ x: mx, y: my }) || 1); return s; }, w = m.pic.width, h = m.pic.height, side = Math.min(w, h), looks = Math.ceil(Math.max(w, h) / side - .05), found = [], cut = [];
      for (let i = 0; i < looks; i++) { const f = looks > 1 ? i / (looks - 1) : 0, x = Math.round((w - side) * f), y = Math.round((h - side) * f); if (sheet.width !== side) sheet.width = sheet.height = side; pen.drawImage(m.pic, -x, -y); const r = tools.faces.detect(sheet);
        r.faceLandmarks.forEach((l, k) => { const top = l[10], chin = l[152], a = l[33], b = l[263], tall = Math.hypot(top.x - chin.x, top.y - chin.y) * side, X = (x + (top.x + chin.x) / 2 * side) / w, Y = (y + (top.y + chin.y) / 2 * side) / h, edge = Math.min(...[l[234], l[454]].map(q => Math.min(q.x, 1 - q.x)));
          const o = { x: X, y: Y, r: tall * .56 / h, tilt: Math.atan2(b.y - a.y, b.x - a.x), s: scores(r.faceBlendshapes[k], l), edge, pts: m.mesh ? l.flatMap(p => [(x + p.x * side) / w, (y + p.y * side) / h]) : null }, twin = found.findIndex(q => Math.hypot((q.x - X) * w, (q.y - Y) * h) < tall * .5); if (twin < 0) found.push(o); else if (edge > found[twin].edge) found[twin] = o; }); }
      if (m.strip) { const z = m.strip.height; if (sheet.width !== z) sheet.width = sheet.height = z; m.ids.forEach((id, i) => { pen.fillRect(0, 0, z, z); pen.drawImage(m.strip, -i * z, 0); const r = tools.faces.detect(sheet); if (r.faceLandmarks[0]) cut.push({ id, s: scores(r.faceBlendshapes[0], r.faceLandmarks[0]) }); }); m.strip.close(); }
      const pairs = l => l.flatMap(c => [c.start, c.end]), net = m.mesh && !told ? { contours: pairs(FaceLandmarker.FACE_LANDMARKS_CONTOURS), mesh: pairs(FaceLandmarker.FACE_LANDMARKS_TESSELATION) } : null; if (net) told = true;
      m.pic.close(); postMessage({ job, at: m.at, found, cut, net }); return;
    }
    const w = m.pic.width, h = m.pic.height, side = Math.min(w, h), looks = Math.ceil(Math.max(w, h) / side - .05), found = []; let mask = null, mw = 0, mh = 0;
    if (job === 'shapes') { mw = Math.round(w * 256 / side); mh = Math.round(h * 256 / side); mask = new Uint8Array(mw * mh); }
    turn++; const none = !held.slice(0, looks).some(Boolean); for (let i = 0; i < looks; i++) { // square looks, side by side: these were trained on squares and overlook people in a wide picture
      if (job === 'hands' && !none && !held[i] && (turn + i) % 4) continue; // where no hand was, every fourth time is enough
      const f = looks > 1 ? i / (looks - 1) : 0, x = Math.round((w - side) * f), y = Math.round((h - side) * f); if (sheet.width !== side) sheet.width = sheet.height = side; pen.drawImage(m.pic, -x, -y);
      if (job === 'things') tools.things.detect(sheet).detections.forEach(d => { const b = d.boundingBox; addThing(found, { kind: d.categories[0].categoryName, sure: d.categories[0].score, x: (x + b.originX) / w, y: (y + b.originY) / h, w: b.width / w, h: b.height / h, look: i, begin: i > 0 && (w > h ? b.originX : b.originY) < side * .04, end: i < looks - 1 && (w > h ? b.originX + b.width : b.originY + b.height) > side * .96 }); });
      else if (job === 'hands') { const tool = await gripOf(i), r = tool.detectForVideo(sheet, lastTime = Math.max(lastTime + 1, Math.round(performance.now()))); held[i] = r.landmarks.length; r.landmarks.forEach((l, k) => { const mid = looks > 1 ? Math.abs((w > h ? l[9].x : l[9].y) - .5) : 0, pts = l.map(p => ({ x: (x + p.x * side) / w, y: (y + p.y * side) / h })); const n = { pts, m: measure(r.worldLandmarks[k]), side: r.handedness[k][0].categoryName, look: i, mid }, at = found.findIndex(o => o.look !== i && Math.hypot((o.pts[9].x - pts[9].x) * w, (o.pts[9].y - pts[9].y) * h) < side * .1); if (at < 0) found.push(n); else if (mid < found[at].mid) found[at] = n; }); }
      else if (job === 'bodies') { const r = tools.bodies.detect(sheet); r.landmarks.forEach(l => addBody(found, l.map(p => ({ x: (x + p.x * side) / w, y: (y + p.y * side) / h, v: p.visibility ?? 1 })), i)); r.close && r.close(); }
      else { const r = tools.shapes.segment(sheet), c = r.confidenceMasks[0], a = c.getAsFloat32Array(), cw = c.width, ch = c.height, ox = Math.round((mw - 256) * f), oy = Math.round((mh - 256) * f);
        for (let yy = 0; yy < 256; yy++) for (let xx = 0; xx < 256; xx++) { const v = a[(yy * ch >> 8) * cw + (xx * cw >> 8)] * 255, at = (yy + oy) * mw + xx + ox; if (v > mask[at]) mask[at] = v; } r.close(); }
    }
    m.pic.close(); postMessage({ job, at: m.at, found, mask, mw, mh }, mask ? [mask.buffer] : []);
  } catch (err) { m.pic && m.pic.close && m.pic.close(); postMessage({ failed: String(err && err.message || err) }); }
};
