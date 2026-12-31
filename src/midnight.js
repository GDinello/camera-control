// Midnight: the last minute counts down in the picture while soft echoes and trails grow; at twelve everybody bursts into slow sparks.
// It goes by the clock of this device. A try-out runs the last twenty seconds at once.
const MIDNIGHT = (() => {
  let sparks = [], next = 0, trial = 0, shift = 0; const AFTER = 75, small = document.createElement('canvas'), sc = small.getContext('2d', { willReadFrequently: true }), ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const clock = () => Date.now() + shift, year = t => new Date(t + 182 * 864e5).getFullYear(); // the new year that is nearest: 2027 all through New Year's Eve, and in the first months of 2027
  const target = (hhmm, from = clock()) => { const [h, m] = hhmm.split(':').map(Number), d = new Date(from); d.setHours(h, m, 0, 0); if (d.getTime() < from - 1000 * AFTER) d.setDate(d.getDate() + 1); return d.getTime(); };
  // seconds until twelve (negative afterwards), or null when nothing is happening
  function left(m) { const now = clock(); if (trial) { const s = (trial - now) / 1000; if (s > -AFTER * .5) return { s, span: 20, after: AFTER * .5 }; trial = 0; sparks = []; } if (!m.on) return null; const s = (m.when - now) / 1000; return { s, span: 60, after: AFTER }; }
  const busy = m => { const l = left(m); return !!l && l.s < l.span + 8 && l.s > -l.after; };
  // the build-up: soft echoes, trails and coloured edges grow, but everybody stays recognizable. Whatever else is on steps back meanwhile,
  // and most of all what breaks the picture up
  const LOUD = ['feedback', 'blocks', 'ripples', 'mirrors', 'dots', 'pulse', 'melt', 'mosh', 'acid', 'slices', 'drawn'];
  function wild(v, m) {
    const l = left(m); if (!l || l.s > l.span || l.s < -l.after) return; const w = l.s > 0 ? ease(1 - l.s / l.span) : ease(1 + l.s / (l.after * .55)), calm = Math.min(1, (l.s > 0 ? l.span - l.s : l.after * .55 + l.s) / 4), up = (k, x) => v[k] = Math.max(v[k], x > .002 ? x : 0);
    if (calm > 0) { for (const k of KEYS) if (FX[k].group !== 'vision') v[k] += (Math.min(v[k], k === 'blocks' ? 0 : LOUD.includes(k) ? .1 : .35) - v[k]) * calm; v['split.apart'] += (Math.min(v['split.apart'], .3) - v['split.apart']) * calm; v.drop = null; const D = v.dance, q = 1 - .7 * calm; if (D) v.dance = { ...D, two: D.two * q, drag: D.drag * q, grow: D.grow * q, wave: D.wave * q, punch: D.punch * q, show: D.show * q }; }
    up('split', .4 * w); up('echoes', .35 * w); up('trails', .3 * w);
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
  let cut = 0; // the share of the width that full screen cuts off at each side
  function fit(c, text, wide, high) { let s = high; c.font = `800 ${s}px Syne,"Instrument Sans",sans-serif`; const w = c.measureText(text).width; if (w > wide) s *= wide / w; c.font = `800 ${Math.floor(s)}px Syne,"Instrument Sans",sans-serif`; return s; }
  function write(c, text, x, y, s, a) { if (a <= .01) return; c.globalAlpha = a * .5; c.lineWidth = s * .1; c.lineJoin = 'round'; c.strokeStyle = '#120b0a'; c.strokeText(text, x, y); c.globalAlpha = a; c.fillStyle = '#fff3dc'; c.fillText(text, x, y); }
  function paint(c, W, H, dt, m, src, sw, sh, mask, boxes, X, Y) {
    const l = left(m); if (!l || l.s > l.span || l.s < -l.after) { sparks = []; next = 0; return; } c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
    if (l.s > 0) { const n = Math.ceil(l.s), into = n - l.s, last = n <= 10, grow = ease(1 - (l.s - 10) / Math.max(1, l.span - 10)), high = Math.min(W, H) * (last ? .62 : .12 + .16 * grow), a = Math.min(1, into / .15) * Math.min(1, (1 - into) / .12); if (m.numbers !== 1 || last) { const y = last ? H * .5 : H * .86, s = fit(c, String(n), W * .8 * (1 - 2 * cut), high); write(c, String(n), W / 2, y, s * .5, (last ? .92 : .8) * a); } next = 0; }
    else {
      const age = -l.s; if (age >= next && age < l.after - 9) { burst(src, sw, sh, mask, boxes, next ? 260 : 1100, X, Y, W, H); next = age + (next ? 2.4 : 3.5); }
      c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; const drag = Math.exp(-dt * .75), g = 26 * Math.max(W, H) / 1280; for (const p of sparks) { p.age += dt; if (p.age < 0) continue; p.vx *= drag; p.vy = p.vy * drag + g * dt; p.x += p.vx * dt; p.y += p.vy * dt; const k = p.age / p.life; if (k >= 1) continue; c.globalAlpha = Math.min(1, p.age / .25) * (1 - k) * .9; c.strokeStyle = p.col; c.lineWidth = p.size * (1 - k * .5); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * .16, p.y - p.vy * .16 - .5); c.stroke(); } sparks = sparks.filter(p => p.age < p.life);
      c.globalCompositeOperation = 'source-over'; const word = m.word || String(year(trial || m.when)), a = ease(age / 1.2) * ease((l.after - age) / 6) * (age > 14 ? .75 : 1), s = fit(c, word, W * (W < H ? .76 : .86) * (1 - 2 * cut), Math.min(W, H) * .5); write(c, word, W / 2, H * .5, s * .5, a);
    }
    c.restore();
  }
  // ---- the sound: made here, never loud. Whatever is played goes through a soft ceiling at 0.25, and the voices are so quiet that their average stays under -24 dB
  let ctx = null, out = null, last = null; const NOTES = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
  function chain(c, volume) { const g = c.createGain(), lim = c.createWaveShaper(), n = 2049, curve = new Float32Array(n); for (let i = 0; i < n; i++) curve[i] = .245 * Math.tanh((i / 1024 - 1) / .245); lim.curve = curve; g.gain.value = Math.min(1, volume); g.connect(lim); lim.connect(c.destination); return g; }
  function tone(c, to, f, at, len, a, bend = 1, soft = .004) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f, at); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(f * bend, at + Math.min(len, .16)); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(a, at + soft); g.gain.exponentialRampToValueAtTime(.0001, at + len); o.connect(g); g.connect(to); o.start(at); o.stop(at + len + .02); }
  let hiss = null; function noise(c, to, at, len, a, f, q, swell, f2) { if (!hiss || hiss.sampleRate !== c.sampleRate) { hiss = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = hiss; s.loop = true; b.type = 'bandpass'; b.frequency.setValueAtTime(f, at); if (f2) b.frequency.exponentialRampToValueAtTime(f2, at + len); b.Q.value = q; g.gain.setValueAtTime(.0001, at); if (swell) { g.gain.exponentialRampToValueAtTime(a, at + len - .05); g.gain.linearRampToValueAtTime(0, at + len); } else { g.gain.linearRampToValueAtTime(a, at + .003); g.gain.exponentialRampToValueAtTime(.0001, at + len); } s.connect(b); b.connect(g); g.connect(to); s.start(at); s.stop(at + len + .02); }
  const bell = (c, to, f, at, len, a) => { tone(c, to, f, at, len, a); tone(c, to, f * 2.01, at, len * .6, a * .4); tone(c, to, f * 3.9, at, len * .3, a * .22); };
  // the sound of one second: k = the number that appears, 0 = twelve o'clock. kind 0 bells, 1 drums
  function voice(c, to, kind, k, at) {
    if (k > 10) { if (kind) noise(c, to, at, .05, .2, k % 2 ? 5200 : 3800, 2); else bell(c, to, k % 10 ? 988 : 1319, at, .22, k % 10 ? .07 : .1); return; }
    if (k > 0) { const near = (10 - k) / 9, f = 220 * Math.pow(2, NOTES[10 - k] / 12); if (k === 10) noise(c, to, at, 10, .07, 300, 1.2, true, 4200);
      if (kind) { const hit = (t, a) => { tone(c, to, 150, t, .28, a, .36); noise(c, to, t, .09, a * .5, 1900, .8); }; hit(at, .18 + .07 * near); if (k <= 4) hit(at + .5, .11); if (k <= 2) { hit(at + .25, .08); hit(at + .75, .08); } } else { bell(c, to, f * 2, at, .9, .105 + .045 * near); tone(c, to, 110, at, .22, .09, .5); } return; }
    tone(c, to, 120, at, 1.1, .17, .33); noise(c, to, at, 2.6, .07, 2600, .5); [220, 277.2, 329.6, 440, 554.4, 659.3, 987.8].forEach((f, i) => tone(c, to, f, at + i * .035, 7.5 - i * .5, .026, 1, .05));
    for (let i = 0; i < 46; i++) { const f = 880 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][Math.floor(Math.random() * 8)] / 12), t = at + .2 + 12 * Math.pow(Math.random(), 1.4); bell(c, to, f * (Math.random() < .3 ? 2 : 1), t, .7, .016); } // sparks
  }
  // browsers let a page sound only after a touch, so every touch while Midnight is on wakes it
  function wake() { try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); } catch (e) {} return ctx; }
  function hush() { last = null; if (out) { const g = out; out = null; g.gain.setTargetAtTime(0, ctx.currentTime, .03); setTimeout(() => g.disconnect(), 400); } }
  function sound(m) { const l = left(m); if (!l || l.s > l.span + 1 || l.s < -14) { if (out) hush(); return; } if (m.sound === 2 || !ctx) { if (out) hush(); return; } if (ctx.state !== 'running') { ctx.resume().catch(() => {}); return; }
    if (!out) out = chain(ctx, m.volume); out.gain.setTargetAtTime(m.volume, ctx.currentTime, .05); const k = Math.floor(l.s); if (k < 0 || k === last || k > l.span) return; last = k; if (k > 10 && m.numbers === 1) return; voice(ctx, out, m.sound, k, ctx.currentTime + l.s - k); }
  // a device's clock can be off: ask the server this page came from what time it is, and go by that if they differ by more than two seconds
  async function checkClock() { try { const a = Date.now(), r = await fetch(location.href.split('#')[0], { method: 'HEAD', cache: 'no-store' }), b = Date.now(), d = Date.parse(r.headers.get('date')); if (d && b - a < 4000) { const off = d + 500 - (a + b) / 2; shift = Math.abs(off) > 2000 && Math.abs(off) < 36e5 ? off : 0; return shift; } } catch (e) {} return 0; }
  return { target, left, busy, wild, paint, chain, voice, sound, wake, year, clock, checkClock, try() { trial = clock() + 20500; sparks = []; next = 0; last = null; }, stop() { trial = 0; sparks = []; hush(); }, set cut(q) { cut = q; }, get trying() { return !!trial; }, get sparks() { return sparks.length; } };
})();
