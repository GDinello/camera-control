// What the machine sees: starts the worker, follows each thing from look to look, and paints the squares.
const SEES = (() => {
  let worker = null, state = 'off', busy = false, lastAsk = 0, nextId = 1, things = [], past = [], why = '';
  const over = document.createElement('canvas'), c = over.getContext('2d'), small = document.createElement('canvas'), sc = small.getContext('2d', { willReadFrequently: false });
  const NAMES = ['a late train', 'soft weather', 'almost music', 'a good idea', 'yesterday', 'two pigeons', 'the wrong door', 'a small opera', 'warm bread', 'someone else’s song', 'half a poem', 'an old promise', 'slow lightning', 'a quiet planet', 'the last tram', 'a borrowed coat'];
  const tone = s => { let h = 0; for (const q of s) h = (h * 31 + q.charCodeAt(0)) % 360; return s === 'person' ? '#ff7a45' : `hsl(${h} 95% 65%)`; };
  function start(tell) {
    if (state !== 'off') return; state = 'loading'; tell('Loading the machine’s eyes (about 21 MB, only the first time)…');
    try { worker = new Worker(new URL('vision/worker.js', document.baseURI), { type: 'module' }); } catch (e) { fail(e.message, tell); return; }
    worker.onerror = e => fail(e.message || 'the files did not load', tell);
    worker.onmessage = e => { const m = e.data; if (m.failed) fail(m.failed, tell); else if (m.ready) { state = 'on'; tell('The machine is looking. Nothing leaves this device.'); } else { busy = false; follow(m.found, m.at); } };
    worker.postMessage({ start: true, model: 'efficientdet_lite0.tflite' });
  }
  function fail(text, tell) { why = text; state = 'failed'; busy = false; if (worker) worker.terminate(); worker = null; tell('The machine can’t look here: ' + text, 1); setTimeout(() => state === 'failed' && (state = 'off'), 60000); }
  const same = (a, b) => { const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (w <= 0 || h <= 0) return 0; const i = w * h; return i / (a.w * a.h + b.w * b.h - i); };
  function follow(found, at) { // the same thing keeps its number and its made-up name while it can be followed
    const free = found.slice().sort((a, b) => b.sure - a.sure); things.forEach(q => q.miss++);
    for (const t of things) { let best = -1, much = .2; free.forEach((f, i) => { const s = f.kind === t.kind ? same(f, t.aim) : 0; if (s > much) { much = s; best = i; } }); if (best >= 0) { const f = free.splice(best, 1)[0]; t.aim = f; t.sure += (f.sure - t.sure) * .5; t.miss = 0; } }
    free.forEach(f => { if (f.sure > .28 && !things.some(t => t.kind === f.kind && same(t.aim, f) > .5)) things.push({ id: nextId++, kind: f.kind, sure: f.sure, aim: f, x: f.x, y: f.y, w: f.w, h: f.h, miss: 0, a: 0 }); });
  }
  // each frame: ask for a new look when the last one is done, let the squares glide after their things
  function look(src, w, h, dt, t, known) {
    if (known) follow(known, t);
    else if (state === 'on' && !busy && t - lastAsk > .1 && w > 16) { busy = true; lastAsk = t; const k = Math.min(1, 480 / Math.min(w, h)); small.width = Math.round(w * k); small.height = Math.round(h * k); sc.drawImage(src, 0, 0, small.width, small.height); createImageBitmap(small).then(pic => worker ? worker.postMessage({ pic, at: t }, [pic]) : pic.close()).catch(() => busy = false); }
    const g = 1 - Math.exp(-dt / .12);
    things.forEach(q => { for (const s of 'xywh') q[s] += (q.aim[s] - q[s]) * g; q.a += ((q.miss < (known ? 1 : 3) ? 1 : 0) - q.a) * (1 - Math.exp(-dt / .25)); }); things = things.filter(q => q.a > .02 || q.miss < 1); // a slow computer looks seldom: squares wait for the next look, they never blink
    past.push({ t, list: things.map(q => ({ id: q.id, kind: q.kind, sure: q.sure, x: q.x, y: q.y, w: q.w, h: q.h, a: q.a })) }); while (past.length > 1000 || past[0].t < t - 32) past.shift();
  }
  const then = t => { let lo = 0, hi = past.length - 1; while (lo < hi) { const m = lo + hi >> 1; if (past[m].t < t) lo = m + 1; else hi = m; } return past[lo]?.list || []; };
  // moments: [[seconds ago, how strongly]]; fit and mirror as in the camera crop
  function paint(W, H, moments, t, fit, mirror, v) {
    if (over.width !== W || over.height !== H) { over.width = W; over.height = H; } c.clearRect(0, 0, W, H); const u = Math.max(W, H) / 1280, look = v['squares.look'], text = v['squares.names'], tint = v['squares.colour'];
    c.font = `500 ${Math.round(19 * u)}px "DM Mono",monospace`; c.textBaseline = 'middle'; c.lineJoin = 'miter';
    for (const [ago, much] of moments) for (const q of then(t - ago)) {
      if (q.sure < v['squares.sure'] || much < .02) continue; let x = (q.x - .5) / fit[0] + .5; const w = q.w / fit[0] * W, h = q.h / fit[1] * H, y = ((q.y - .5) / fit[1] + .5) * H; if (mirror) x = 1 - x - q.w / fit[0]; x *= W;
      if (x + w < W * .02 || x > W * .98 || y + h < 0 || y > H) continue; const col = tint === 0 ? tone(q.kind) : ['', '#ffffff', '#5dff7a', '#ff3b30'][tint], L = Math.max(1.5, 3 * u); c.globalAlpha = q.a * much; c.strokeStyle = c.fillStyle = col; c.lineWidth = L;
      if (look === 1) { const s = Math.min(w, h) * .22; c.beginPath(); [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(([a, b, i, j]) => { c.moveTo(a + i * s, b); c.lineTo(a, b); c.lineTo(a, b + j * s); }); c.stroke(); }
      else { if (look === 2) { c.globalAlpha *= .8; c.fillRect(x, y, w, h); c.globalAlpha = q.a * much; } c.strokeRect(x, y, w, h); }
      const name = text === 2 ? NAMES[(q.id * 7) % NAMES.length] : text === 1 ? q.kind + ' ' + Math.round(q.sure * 100) + '%' : q.kind, tw = c.measureText(name).width + 14 * u, th = 27 * u, ty = y - th < 0 ? Math.max(0, y) : y - th, tx = Math.max(0, Math.min(W - tw, x - L / 2));
      c.fillRect(tx, ty, tw, th); c.fillStyle = '#120b0a'; c.fillText(name, tx + 7 * u, ty + th / 2 + u);
    }
    c.globalAlpha = 1; return over;
  }
  return { start, look, paint, wipe() { things = []; past = []; busy = busy && state === 'on'; }, get state() { return state; }, get things() { return things; }, get why() { return why; } };
})();
