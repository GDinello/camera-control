// A made-up street with people passing, so there is something to see before a camera is on. street(ctx, t) paints second t.
const STREET = (() => {
  const W = 960, H = 540, rnd = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
  const coats = ['#d8492f', '#e9b44c', '#3e6f8e', '#f1e6d6', '#4c7a5a', '#c56f9b', '#2f3140', '#e07b39'], legs = ['#2a2d3a', '#4a3b35', '#25323d', '#6b5a49'], skins = ['#f0c8a6', '#c98d63', '#8a5a3c', '#e2b08a'];
  const walkers = Array.from({ length: 9 }, (_, i) => ({ dir: i % 2 ? -1 : 1, speed: 62 + rnd(i) * 70, size: 215 + rnd(i + 20) * 55, y: 455 + (i % 3) * 26, start: rnd(i + 40) * 1500, coat: coats[i % 8], leg: legs[i % 4], skin: skins[(i * 3) % 4], bag: i % 3 === 0, long: i % 4 === 1, stop: i === 4 })).sort((a, b) => a.y - b.y);
  const limb = (c, x1, y1, x2, y2, x3, y3, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.stroke(); };
  function person(c, x, y, s, p, gait, dir) {
    const u = s / 100, hip = y - 47 * u, neck = y - 82 * u, a = Math.sin(gait), b = Math.sin(gait + Math.PI), leg = (k, col) => { const f = Math.max(0, Math.cos(k === a ? gait : gait + Math.PI)); limb(c, x, hip, x + dir * (k * 9 + 5 * f + 1) * u, y - 24 * u, x + dir * (k * 18 - 3 * f) * u, y - 6 * f * u, 8.5 * u, col); };
    c.fillStyle = 'rgba(20,14,24,.28)'; c.beginPath(); c.ellipse(x, y + 3 * u, 22 * u, 4 * u, 0, 0, 7); c.fill();
    limb(c, x, neck + 6 * u, x + dir * b * 8 * u, hip - 14 * u, x + dir * (b * 14 + 3) * u, hip + 1 * u, 5.5 * u, p.leg);
    leg(b, p.leg); leg(a, p.leg);
    c.fillStyle = p.coat; c.beginPath(); const low = p.long ? hip + 17 * u : hip + 3 * u; c.moveTo(x - 7 * u, neck + 2 * u); c.quadraticCurveTo(x, neck - 3 * u, x + 7 * u, neck + 2 * u); c.lineTo(x + (p.long ? 12 : 9) * u, low); c.lineTo(x - (p.long ? 12 : 9) * u, low); c.closePath(); c.fill();
    limb(c, x, neck + 6 * u, x + dir * a * 8 * u, hip - 14 * u, x + dir * (a * 14 + 3) * u, hip + 1 * u, 5.5 * u, p.coat);
    if (p.bag) { c.fillStyle = p.leg; c.fillRect(x - dir * 12 * u - 5 * u, hip - 14 * u, 11 * u, 15 * u); }
    const foot = k => { const f = Math.max(0, Math.cos(k === a ? gait : gait + Math.PI)); return [[x, hip], [x + dir * (k * 9 + 5 * f + 1) * u, y - 24 * u], [x + dir * (k * 18 - 3 * f) * u, y - 6 * f * u]]; }, arm = k => [[x, neck + 6 * u], [x + dir * k * 8 * u, hip - 14 * u], [x + dir * (k * 14 + 3) * u, hip + u]]; const pt = ([x, y]) => ({ x: x / W, y: y / H, v: 1 }), L = [foot(a), foot(b), arm(a), arm(b)], off = (q, d) => pt([q[0] + d * u, q[1]]), nose = [x + dir * 1.5 * u, neck - 9 * u], P = Array(33).fill(pt(nose)); P[2] = off(nose, 2.5); P[5] = off(nose, -2.5); P[7] = off(nose, 6); P[8] = off(nose, -6); [[11, 2, 0], [13, 2, 1], [15, 2, 2], [12, 3, 0], [14, 3, 1], [16, 3, 2], [23, 0, 0], [25, 0, 1], [27, 0, 2], [24, 1, 0], [26, 1, 1], [28, 1, 2]].forEach(([k, l, j]) => P[k] = off(L[l][j], k === 11 ? 5 : k === 12 ? -5 : k === 23 ? 3 : k === 24 ? -3 : 0)); P[31] = off(L[0][2], dir * 6); P[32] = off(L[1][2], dir * 6); p.pts = P; p.bones = { lines: [foot(a), foot(b), arm(a), arm(b), [[x + dir * 1.5 * u, neck - 9 * u], [x, neck + 6 * u], [x, hip]]] };
    c.fillStyle = p.skin; c.beginPath(); c.ellipse(x + dir * 1.5 * u, neck - 9 * u, 6.2 * u, 7.6 * u, 0, 0, 7); c.fill();
    c.fillStyle = p.leg; c.beginPath(); c.arc(x - dir * .8 * u, neck - 11 * u, 7 * u, Math.PI * (dir > 0 ? .75 : 1.02), Math.PI * (dir > 0 ? 1.98 : 2.25)); c.fill();
  }
  let back = null;
  function backdrop() {
    back = document.createElement('canvas'); back.width = W; back.height = H; const c = back.getContext('2d');
    c.fillStyle = '#b98d74'; c.fillRect(0, 0, W, 400); for (let y = 0; y < 400; y += 16) for (let x = (y / 16 % 2) * 20 - 20; x < W; x += 40) { c.fillStyle = `hsl(${16 + rnd(x + y * 3) * 10} ${26 + rnd(x * 2 + y) * 12}% ${52 + rnd(x + y * 7) * 9}%)`; c.fillRect(x, y, 38, 14); }
    const pane = (x, w, col) => { c.fillStyle = '#3b2a2a'; c.fillRect(x - 10, 60, w + 20, 330); const g = c.createLinearGradient(0, 70, 0, 380); g.addColorStop(0, col[0]); g.addColorStop(1, col[1]); c.fillStyle = g; c.fillRect(x, 72, w, 306); c.fillStyle = '#3b2a2a'; c.fillRect(x + w / 2 - 3, 72, 6, 306); };
    pane(80, 230, ['#ffd98a', '#e8964e']); pane(650, 230, ['#9fd0cf', '#4f8791']);
    c.fillStyle = '#ffe9b8'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(110 + i * 34, 118 + (i % 2) * 16, 9, 0, 7); c.fill(); }
    c.fillStyle = '#7d4f3c'; for (let i = 0; i < 4; i++) c.fillRect(675 + i * 50, 300 - rnd(i) * 70, 32, 78 + rnd(i) * 70);
    c.fillStyle = '#5b2f33'; c.fillRect(400, 90, 150, 310); c.fillStyle = '#7b4045'; c.fillRect(414, 106, 122, 294); c.fillStyle = '#e9b44c'; c.beginPath(); c.arc(520, 262, 6, 0, 7); c.fill();
    c.fillStyle = '#d5482f'; c.beginPath(); c.moveTo(60, 40); c.lineTo(330, 40); c.lineTo(350, 84); c.lineTo(40, 84); c.fill(); c.fillStyle = '#f4e4cf'; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(84 + i * 45, 40); c.lineTo(106 + i * 45, 40); c.lineTo(103 + i * 51, 84); c.lineTo(78 + i * 51, 84); c.fill(); }
    const g = c.createLinearGradient(0, 400, 0, H); g.addColorStop(0, '#8b7f86'); g.addColorStop(1, '#b7a7a2'); c.fillStyle = g; c.fillRect(0, 400, W, 140); c.strokeStyle = 'rgba(60,45,55,.25)'; c.lineWidth = 2; for (let i = -6; i < 18; i++) { c.beginPath(); c.moveTo(480 + (i - 6) * 70, 400); c.lineTo(480 + (i - 6) * 130, H); c.stroke(); } [430, 474].forEach(y => { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); });
  }
  return { W, H, paint(c, t) {
    if (!back) backdrop(); c.drawImage(back, 0, 0); this.people = [];
    for (const p of walkers) {
      let way = t * p.speed + p.start, still = 0; const turn = 1500;
      if (p.stop) { const round = turn / p.speed + 7, q = ((t + p.start / p.speed) % round), mid = 700 / p.speed; way = q < mid ? q * p.speed : q < mid + 7 ? 700 : (q - 7) * p.speed; still = q >= mid && q < mid + 7 ? 1 : 0; }
      const x = way % turn - 270; this.people.push({ get pts() { return p.pts; }, kind: 'person', sure: .62 + .35 * rnd(p.start), x: ((p.dir > 0 ? x : W - x) - p.size * .2) / W, y: (p.y - p.size) / H, w: p.size * .4 / W, h: p.size * 1.03 / H }); person(c, p.dir > 0 ? x : W - x, p.y, p.size, p, still ? .35 : way / (p.size * .098), p.dir);
    }
  } };
})();
