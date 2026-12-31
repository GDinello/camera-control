// The best dancer: who moves most in time with the music gets a spotlight and a crown. A tiny copy of the picture is compared with the one
// before, so it needs no recognition of its own; nothing of it is kept. Also here: the sparks of the hi-hats.
const STAR = (() => {
  const W = 64, H = 36, small = document.createElement('canvas'); small.width = W; small.height = H; const x = small.getContext('2d', { willReadFrequently: true });
  let was = null, wait = 0, held = 0, top = .02, show = 0, at = null, spot = null, calm = 0; const people = new Map(), sparks = [];
  // moving in time: movement that comes back at the same place of every beat (or half beat) points one way when it is added up around a circle
  function watch(src, w, h, dt, folk, ear) {
    wait += dt; if (wait > .075 && w > 16) { const step = Math.min(.3, wait); wait = 0; x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data, now = new Float32Array(W * H), move = new Float32Array(W * H); for (let i = 0; i < W * H; i++) now[i] = NIGHT.lift((d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255); if (was) for (let i = 0; i < W * H; i++) move[i] = Math.abs(now[i] - was[i]); was = now;
      const boxes = folk.map(q => [Math.max(0, Math.floor(q.x * W)), Math.max(0, Math.floor(q.y * H)), Math.min(W, Math.ceil((q.x + q.w) * W)), Math.min(H, Math.ceil((q.y + q.h) * H))]); let rest = 0, n = 0; // the room itself: a camera in the hand or a changing light moves everything
      for (let j = 0; j < H; j += 2) for (let i = 0; i < W; i += 2) if (!boxes.some(b => i >= b[0] && i < b[2] && j >= b[1] && j < b[3])) { rest += move[j * W + i]; n++; } rest = n ? rest / n : 0;
      const beat = ear.sure > .3 ? ear.phase : null, fade = Math.exp(-step / 5);
      folk.forEach((q, k) => { const b = boxes[k]; let s = 0, m = 0; for (let j = b[1]; j < b[3]; j++) for (let i = b[0]; i < b[2]; i++) { s += move[j * W + i]; m++; } s = Math.max(0, (m ? s / m : 0) - rest * 1.5 - .002); let p = people.get(q.id); if (!p) people.set(q.id, p = { sum: 0, a: 0, b: 0, c: 0, d: 0, score: 0, gone: 0 }); p.gone = 0; const mid = q.x + q.w / 2; p.out = mid < .06 || mid > .94;
        for (const z of ['sum', 'a', 'b', 'c', 'd']) p[z] *= fade; p.sum += s * step; if (beat !== null) { const u = beat * 2 * Math.PI; p.a += s * step * Math.cos(u); p.b += s * step * Math.sin(u); p.c += s * step * Math.cos(2 * u); p.d += s * step * Math.sin(2 * u); }
        const time = p.sum > 1e-6 && beat !== null ? Math.max(Math.hypot(p.a, p.b), Math.hypot(p.c, p.d)) / p.sum : .3, much = p.sum / 5; top = Math.max(top, much); p.time = time; p.score += (Math.min(1, much / top) * (.3 + .7 * Math.min(1, time * 1.6)) - p.score) * (1 - Math.exp(-step / 1.5)); });
      top = Math.max(.006, top * Math.exp(-step / 20)); people.forEach((p, id) => { if (!folk.some(q => q.id === id)) { p.gone += step; p.score *= Math.exp(-step / 1); if (p.gone > 3) people.delete(id); } }); }
  }
  // the crown stays at least eight seconds and goes to somebody else only when they are clearly better
  function choose(dt, folk, on) {
    held += dt; let best = null, most = .42; people.forEach((p, id) => { if (p.score > most && !p.gone && !p.out) { most = p.score; best = id; } }); const mine = at !== null && people.get(at), stays = on && mine && mine.gone < 1.5 && !mine.out && mine.score > .2 && !(held > 8 && best !== null && best !== at && most > mine.score * 1.25);
    show = Math.max(0, Math.min(1, show + dt / (stays ? .9 : -.7))); if (!stays && show <= 0) { at = on ? best : null; held = 0; spot = null; }
    return at === null ? null : folk.find(q => q.id === at);
  }
  function crown(c, X, Y, r, t, bass) {
    c.save(); c.translate(X, Y - bass * r * .3); c.rotate(Math.sin(t * 1.7) * .07); c.scale(r / 100, r / 100); c.lineJoin = 'round'; c.beginPath(); c.moveTo(-88, 0); c.lineTo(-104, -82); c.lineTo(-52, -40); c.lineTo(0, -108); c.lineTo(52, -40); c.lineTo(104, -82); c.lineTo(88, 0); c.quadraticCurveTo(0, 22, -88, 0); c.closePath(); const g = c.createLinearGradient(0, -100, 0, 10); g.addColorStop(0, '#fff0a0'); g.addColorStop(.5, '#ffc928'); g.addColorStop(1, '#d98300'); c.fillStyle = g; c.fill(); c.lineWidth = 8; c.strokeStyle = '#3b1d05'; c.stroke();
    [[-104, -82], [0, -108], [104, -82]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 13, 0, 7); c.fillStyle = '#fff3c4'; c.fill(); c.lineWidth = 6; c.stroke(); }); [[-54, '#ff4f7b'], [0, '#39c6ff'], [54, '#7be04a']].forEach(([x, col]) => { c.beginPath(); c.ellipse(x, -14 + Math.abs(x) * -.08 + 4, 12, 15, 0, 0, 7); c.fillStyle = col; c.fill(); c.lineWidth = 5; c.stroke(); }); c.restore();
  }
  // o: folk, ear, crown (on or off), sparks (on or off), headOf(q) → [x, y, r] in the camera picture or null, edge [left, top]
  const busy = () => sparks.length > 0 || show > 0;
  function step(dt, folk, ear, o) {
    const q = choose(dt, folk, o.crown); if (q) { const h = o.headOf(q), goal = h ? [h[0], h[1] - h[2] * 1.15, h[2], q.x + q.w / 2, q.y + q.h, q.w] : [q.x + q.w / 2, q.y, Math.min(q.h * .12, q.w * .3 * o.wide), q.x + q.w / 2, q.y + q.h, q.w]; if (!spot) spot = goal; else goal.forEach((v, i) => spot[i] += (v - spot[i]) * (1 - Math.exp(-dt / .16))); }
    if (ear.hat && o.sparks && folk.length) for (let k = 0; k < Math.min(3, folk.length); k++) { const f = folk[Math.floor(Math.random() * folk.length)]; for (let i = 0; i < 5 && sparks.length < 160; i++) { const a = Math.random() * 2 * Math.PI; sparks.push({ x: f.x + f.w * (.5 + .42 * Math.cos(a)), y: f.y + f.h * (.42 + .4 * Math.sin(a)), u: Math.cos(a) * (.1 + .2 * Math.random()), v: Math.sin(a) * .2 - .12, t: 0, n: .6 + .5 * Math.random(), h: Math.random() }); } }
    for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]; p.t += dt; if (p.t > p.n) { sparks.splice(i, 1); continue; } p.x += p.u * dt; p.y += p.v * dt; p.v += .45 * dt; }
  }
  function paint(c, w, h, X, Y, t, ear, edge) {
    const u = Math.max(w, h) / 1280; c.save();
    if (show > 0 && spot) { const s = show * show * (3 - 2 * show), x = X(spot[0]), r = Math.max(16 * u, Math.min(h * .16, Math.abs(Y(spot[2]) - Y(0)))), fx = X(spot[3]), fy = Math.min(h * 1.02, Y(spot[4])), wide = Math.max(r * 1.6, Math.abs(X(spot[5]) - X(0)) * .75), y = Math.max(edge[1] * h + r * 1.5, Y(spot[1]));
      c.globalAlpha = s; const mid = (y + fy) / 2, far = Math.max(wide * 1.5, (fy - y) * .72), g = c.createRadialGradient(fx, mid, far * .55, fx, mid, far * 1.7); g.addColorStop(0, 'rgba(8,4,14,0)'); g.addColorStop(1, 'rgba(8,4,14,.38)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      const beam = c.createLinearGradient(0, 0, 0, fy); beam.addColorStop(0, 'rgba(255,238,190,.34)'); beam.addColorStop(1, 'rgba(255,238,190,.1)'); c.fillStyle = beam; c.beginPath(); c.moveTo(fx - wide * .22, -4); c.lineTo(fx + wide * .22, -4); c.lineTo(fx + wide, fy); c.ellipse(fx, fy, wide, wide * .16, 0, 0, Math.PI); c.closePath(); c.fill(); crown(c, x, y, r, t, ear.bass); }
    c.lineCap = 'round'; for (const p of sparks) { const f = p.t / p.n, x = X(p.x), y = Y(p.y), lx = X(p.x - p.u * .07), ly = Y(p.y - p.v * .07); c.globalAlpha = Math.min(1, p.t * 20) * (1 - f * f); c.strokeStyle = p.h < .5 ? '#fff4cf' : p.h < .8 ? '#ffb84d' : '#ff7a59'; c.lineWidth = (3.4 - 2 * f) * u; c.beginPath(); c.moveTo(lx, ly); c.lineTo(x, y); c.stroke(); }
    c.restore();
  }
  return { watch, step, paint, get busy() { return busy(); }, get at() { return show > .5 ? at : null; }, people, wipe() { people.clear(); sparks.length = 0; at = null; show = 0; was = null; spot = null; } };
})();
