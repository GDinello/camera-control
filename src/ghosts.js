// Ghosts of the evening: now and then remembers six seconds of the people in the picture, cut out, and lets them walk through again later,
// slowly and half see-through. Only small pictures in this page's memory: nothing is written down, and closing the page forgets everybody.
const GHOSTS = (() => {
  const FPS = 8, FRAMES = 48, MOST = 50, FIRST = 15; let clips = [], take = null, since = 1e9, tick = 0, quiet = 0, shape = 0, clock = 0, alive = [], round = 0; const two = document.createElement('canvas'), tc = two.getContext('2d', { willReadFrequently: true });
  const forget = () => { round++; clips = []; take = null; since = 1e9; alive = []; };
  function stop() { take = null; alive = []; } // switched off: nobody walks, but they are remembered until the page closes or Forget them is pressed
  // peek(): a small picture of now, with the people's outline as its transparency
  function remember(dt, S, busy, peek) {
    clock += dt; since += dt; const there = busy > .012 && busy < .75;
    if (!take) { if (there && since > S.ghosts.every) { take = { n: 0, frames: [], at: clock, w: 0, h: 0, empty: 0 }; tick = 0; } else return; }
    tick -= dt; if (tick > 0) return; tick += 1 / FPS; if (tick < 0) tick = 0; const p = peek(), t = take, r = round; if (!p) return; if (t.w && (t.w !== p.w || t.h !== p.h)) { take = null; return; } t.w = p.w; t.h = p.h; if (!there) t.empty++;
    if (two.width !== p.w || two.height !== p.h * 2) { two.width = p.w; two.height = p.h * 2; } const img = new ImageData(p.w, p.h * 2), d = img.data, s = p.data, n = p.w * p.h * 4; // colours above, outline below: a JPEG has no transparency
    for (let i = 0; i < n; i += 4) { d[i] = s[i]; d[i + 1] = s[i + 1]; d[i + 2] = s[i + 2]; d[i + 3] = 255; d[n + i] = d[n + i + 1] = d[n + i + 2] = s[i + 3]; d[n + i + 3] = 255; } tc.putImageData(img, 0, 0);
    const k = t.n++; two.toBlob(b => { if (b) t.frames[k] = b; t.got = (t.got || 0) + 1; if (t.got === FRAMES && r === round && t.empty < FRAMES * .5 && t.frames.filter(Boolean).length === FRAMES) { clips.push(t); if (clips.length > MOST) clips.splice(FIRST + Math.floor(Math.random() * (MOST - FIRST - 5)), 1); } }, 'image/jpeg', .72); // when full, somebody from the middle goes: the first hours stay
    if (t.n >= FRAMES) { take = null; since = 0; }
  }
  function frame(g, i) { // turns a remembered frame back into a cut-out
    if (g.pics[i] || g.asked[i]) return; g.asked[i] = 1; const t = g.clip; createImageBitmap(t.frames[i]).then(b => { const c = document.createElement('canvas'), q = document.createElement('canvas'); q.width = t.w; q.height = t.h * 2; const x = q.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); b.close(); const a = x.getImageData(0, 0, t.w, t.h), m = x.getImageData(0, t.h, t.w, t.h).data, d = a.data, look = g.look;
      for (let k = 0; k < d.length; k += 4) { const o = m[k]; if (look) { const l = d[k] * .3 + d[k + 1] * .59 + d[k + 2] * .11; if (look === 1) { d[k] = 150 + l * .4; d[k + 1] = 150 + l * .41; d[k + 2] = 156 + l * .39; } else if (look === 2) { d[k] = l * .35; d[k + 1] = 60 + l * .7; d[k + 2] = 120 + l * .53; } else d[k] = d[k + 1] = d[k + 2] = 8; } d[k + 3] = o < 40 ? 0 : o; } c.width = t.w; c.height = t.h; c.getContext('2d').putImageData(a, 0, 0); g.pics[i] = c; }).catch(() => {});
  }
  // lets them walk; paints onto c
  let wait = 3;
  function paint(c, W, H, dt, S) {
    const set = S.ghosts, old = clips.filter(q => clock - q.at > Math.min(90, set.every + 10) && Math.abs(q.w / q.h - W / H) < .05 && !alive.some(g => g.clip === q)); wait -= dt;
    if (alive.length < set.many && wait <= 0 && old.length) { wait = set.pause * (.6 + Math.random() * .8); const clip = old[Math.floor(Math.random() * old.length)]; alive.push({ clip, t: -.4, pics: [], asked: [], look: set.look }); }
    alive = alive.filter(g => g.t < FRAMES / FPS); c.globalAlpha = 1;
    for (const g of alive) { const at = Math.max(0, g.t) * FPS, i = Math.min(FRAMES - 1, Math.floor(at)), n = Math.min(FRAMES - 1, i + 1), f = at - i; for (let k = i; k < Math.min(FRAMES, i + 5); k++) frame(g, k); if (!g.pics[i]) { if (g.t < 0) g.t = Math.min(-.01, g.t + dt); continue; } if (i > 1) g.pics[i - 2] = null; // keep only what is needed
      const end = FRAMES / FPS, a = set.much * Math.min(1, Math.max(0, g.t) / .9, Math.max(0, end - g.t) / .9); g.t += dt * set.speed; if (a <= 0) continue; c.imageSmoothingQuality = 'high'; c.globalAlpha = a * (g.pics[n] ? 1 - f * f : 1); c.drawImage(g.pics[i], 0, 0, W, H); if (g.pics[n] && n !== i) { c.globalAlpha = a * (1 - (1 - f) * (1 - f)); c.drawImage(g.pics[n], 0, 0, W, H); } } c.globalAlpha = 1; return alive.length;
  }
  return { remember, paint, forget, stop, get count() { return clips.length; }, get taking() { return !!take; }, get walking() { return alive.length; }, get size() { return clips.reduce((s, q) => s + q.frames.reduce((a, b) => a + b.size, 0), 0); } };
})();
