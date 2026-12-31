// Midnight: the last minute counts down in the picture while the effects grow wilder; at twelve everybody bursts into slow sparks.
// It goes by the clock of this device. A try-out runs the last twenty seconds at once.
const MIDNIGHT = (() => {
  let sparks = [], next = 0, trial = 0, shownFor = -1; const AFTER = 75, small = document.createElement('canvas'), sc = small.getContext('2d', { willReadFrequently: true }), ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const target = (hhmm, from = Date.now()) => { const [h, m] = hhmm.split(':').map(Number), d = new Date(from); d.setHours(h, m, 0, 0); if (d.getTime() < from - 1000 * AFTER) d.setDate(d.getDate() + 1); return d.getTime(); };
  // seconds until twelve (negative afterwards), or null when nothing is happening
  function left(m) { const now = Date.now(); if (trial) { const s = (trial - now) / 1000; if (s > -AFTER * .5) return { s, span: 20, after: AFTER * .5 }; trial = 0; sparks = []; } if (!m.on) return null; const s = (m.when - now) / 1000; return { s, span: 60, after: AFTER }; }
  const busy = m => { const l = left(m); return !!l && l.s < l.span + 8 && l.s > -l.after; };
  // how wild: raises effects that are weak or off, never lowers any
  function wild(v, m) {
    const l = left(m); if (!l || l.s > l.span || l.s < -l.after) return; const w = l.s > 0 ? ease(1 - l.s / l.span) : ease(1 + l.s / (l.after * .55)), end = l.s > 0 ? ease(1 - l.s / 12) : w, up = (k, x) => v[k] = Math.max(v[k], x > .002 ? x : 0);
    up('split', .95 * w); up('echoes', .7 * w); up('feedback', (l.s > 0 ? .8 : .8 - .35 * ease(-l.s / 6)) * w); up('trails', .6 * w); up('ripples', .8 * end); up('blocks', l.s > 0 ? .4 * end : 0); up('acid', .5 * (l.s > 0 ? end : ease(1 + l.s / 9))); v['split.apart'] += .5 * w; v['feedback.zoom'] = Math.min(1, v['feedback.zoom'] + .4 * w);
    if (l.s < 0) up('vanish', ease(1 + (l.s + 1) / 7) * (l.s > -1 ? ease(-l.s / .8) : 1)); // everybody is gone into sparks, and comes back
  }
  // where people are, with their colours: from the silhouettes, else from the squares, else from the ground
  function burst(src, sw, sh, mask, boxes, n, X, Y, W, H) {
    small.width = 96; small.height = Math.max(8, Math.round(96 * sh / sw)); let d = null; try { sc.drawImage(src, 0, 0, small.width, small.height); d = sc.getImageData(0, 0, small.width, small.height).data; } catch (e) {}
    const spots = []; if (mask) for (let i = 0; i < n * 30 && spots.length < n; i++) { const x = Math.random(), y = Math.random(); if (mask.data[Math.floor(y * mask.h) * mask.w + Math.floor(x * mask.w)] > 130) spots.push([x, y]); }
    if (!spots.length && boxes.length) for (let i = 0; i < n; i++) { const b = boxes[Math.floor(Math.random() * boxes.length)], a = Math.random() * 6.3, r = Math.sqrt(Math.random()) * .5; spots.push([b.x + b.w * (.5 + Math.cos(a) * r * .8), b.y + b.h * (.5 + Math.sin(a) * r)]); }
    if (!spots.length) { const cx = .15 + Math.random() * .7, cy = .2 + Math.random() * .35; for (let i = 0; i < n; i++) spots.push([cx, cy]); }
    const u = Math.max(W, H) / 1280, gold = Math.random() * 360; spots.forEach(([x, y], i) => { const at = d ? (Math.min(small.height - 1, Math.max(0, Math.floor(y * small.height))) * 96 + Math.min(95, Math.max(0, Math.floor(x * 96)))) * 4 : 0, a = Math.random() * 6.283, r = Math.pow(Math.random(), .6) * 210 * u, own = d && i % 3, k = own ? 90 / Math.max(40, Math.max(d[at], d[at + 1], d[at + 2])) + .8 : 0;
      sparks.push({ x: X(x), y: Y(y), vx: Math.cos(a) * r, vy: Math.sin(a) * r - 70 * u, age: -Math.random() * .7, life: 3.5 + Math.random() * 4.5, size: (2.6 + Math.random() * 4.4) * u, col: own ? `rgb(${Math.min(255, d[at] * k) | 0},${Math.min(255, d[at + 1] * k) | 0},${Math.min(255, d[at + 2] * k) | 0})` : `hsl(${(i % 2 ? 42 : gold) + Math.random() * 25} 95% 68%)` }); }); if (sparks.length > 2600) sparks.splice(0, sparks.length - 2600);
  }
  function fit(c, text, wide, high) { let s = high; c.font = `800 ${s}px Syne,"Instrument Sans",sans-serif`; const w = c.measureText(text).width; if (w > wide) s *= wide / w; c.font = `800 ${Math.floor(s)}px Syne,"Instrument Sans",sans-serif`; return s; }
  function write(c, text, x, y, s, a) { if (a <= .01) return; c.globalAlpha = a * .5; c.lineWidth = s * .1; c.lineJoin = 'round'; c.strokeStyle = '#120b0a'; c.strokeText(text, x, y); c.globalAlpha = a; c.fillStyle = '#fff3dc'; c.fillText(text, x, y); }
  function paint(c, W, H, dt, m, src, sw, sh, mask, boxes, X, Y) {
    const l = left(m); if (!l || l.s > l.span || l.s < -l.after) { sparks = []; next = 0; return; } c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
    if (l.s > 0) { const n = Math.ceil(l.s), into = n - l.s, last = n <= 10, grow = ease(1 - (l.s - 10) / Math.max(1, l.span - 10)), high = Math.min(W, H) * (last ? .62 : .12 + .16 * grow), a = Math.min(1, into / .22) * Math.min(1, (1 - into) / .22); if (m.numbers !== 1 || last) { const y = last ? H * .5 : H * .86, s = fit(c, String(n), W * .8, high); write(c, String(n), W / 2, y, s * .5, (last ? .92 : .8) * a); } next = 0; }
    else {
      const age = -l.s; if (age >= next && age < l.after - 9) { burst(src, sw, sh, mask, boxes, next ? 260 : 1100, X, Y, W, H); next = age + (next ? 2.4 : 3.5); }
      c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; const drag = Math.exp(-dt * .75), g = 26 * Math.max(W, H) / 1280; for (const p of sparks) { p.age += dt; if (p.age < 0) continue; p.vx *= drag; p.vy = p.vy * drag + g * dt; p.x += p.vx * dt; p.y += p.vy * dt; const k = p.age / p.life; if (k >= 1) continue; c.globalAlpha = Math.min(1, p.age / .25) * (1 - k) * .9; c.strokeStyle = p.col; c.lineWidth = p.size * (1 - k * .5); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * .16, p.y - p.vy * .16 - .5); c.stroke(); } sparks = sparks.filter(p => p.age < p.life);
      c.globalCompositeOperation = 'source-over'; const word = m.word || String(new Date((trial || m.when) + 3600000).getFullYear()), a = ease(age / 1.2) * ease((l.after - age) / 6) * (age > 14 ? .75 : 1), s = fit(c, word, W * (W < H ? .76 : .86), Math.min(W, H) * .5); write(c, word, W / 2, H * .5, s * .5, a);
    }
    c.restore();
  }
  return { target, left, busy, wild, paint, try() { trial = Date.now() + 20500; sparks = []; next = 0; }, stop() { trial = 0; sparks = []; }, get trying() { return !!trial; }, get sparks() { return sparks.length; } };
})();
