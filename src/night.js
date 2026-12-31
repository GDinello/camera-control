// Low light: how dark is the camera picture, and how much does it rustle? From that: how strongly the picture is calmed (engine.js, shader night),
// how much brighter it gets, and what the machine's eyes are told (vision/worker.js). In good light nothing changes.
const NIGHT = (() => {
  const N = 40, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), out = { gain: 1, noise: 0, dark: 0, mid: .5 }, AT = [[.2, .25], [.7, .2], [.25, .7], [.75, .72], [.5, .45]];
  c.width = N * AT.length; c.height = N * 2; let wait = 1, was = null, first = true, asks = 1, rough = 0;
  // brighter(l): dark tones rise the most, bright ones stay below white
  const lift = l => l * out.gain / (1 + l * (out.gain - 1));
  function see(src, w, h, dt, how) {
    wait += dt; if (w > 32 && (was ? wait > .03 : wait > .3)) { // small pieces at full size, twice in a row: what changes between them is noise (the middle one of five pieces: people move in some, and black ones have none)
      AT.forEach(([u, v], i) => x.drawImage(src, Math.round((w - N) * u), Math.round((h - N) * v), N, N, i * N, 0, N, N)); if (!was) { x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h, 0, N, N, N); }
      const d = x.getImageData(0, 0, c.width, N * 2).data, l = i => (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255, now = d.slice(0, c.width * N * 4); if (!was) { const all = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) all.push(l(((j + N) * c.width + i) * 4)); all.sort((a, b) => a - b); const mid = Math.max(.012, all[all.length * .6 | 0]); out.mid += (mid - out.mid) * (first ? 1 : .25); first = false; was = now; wait = 0; }
      else { const all = []; AT.forEach((_, i) => { let e = 0, n = 0; for (let j = 0; j < N; j++) for (let k = i * N; k < (i + 1) * N; k += 2) { const z = (j * c.width + k) * 4; for (let q = 0; q < 3; q++) { e += Math.abs(now[z + q] - was[z + q]); n++; } } if (e) all.push(e / n / 255); }); // the same picture twice says nothing
        if (all.length) { all.sort((a, b) => a - b); rough += (Math.min(.05, all[all.length >> 1] * 1.1) - rough) * .3; } was = null; wait = 0; }
    }
    asks = how === 0 ? 0 : how === 2 ? .38 : .27; const m = out.mid, G = asks && m < asks ? Math.min(how === 2 ? 10 : 7, asks * (1 - m) / (m * (1 - asks))) : 1, k = 1 - Math.exp(-dt / 1.2); // slowly, so that party lamps don't pump the picture
    out.gain += (G - out.gain) * k; out.dark = Math.max(0, Math.min(1, (.3 - m) / .12)); out.noise = how === 0 ? 0 : rough * out.gain > .012 && rough > .0008 && out.dark > 0 ? Math.max(.004, rough) : 0; return out;
  }
  return { see, lift, now: out, forget() { was = null; wait = 1; first = true; rough = 0; } };
})();
