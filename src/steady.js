// How the camera itself moved, so that the remembered empty room can move along: a phone in the hand is never still.
// A tiny grey copy of the picture is laid over an earlier one and moved, turned and scaled until it fits. People are left out of it.
// Lengths are in picture heights, from the middle, y down. move = [x, y, scale, turn]: the point q of now was at q + move(q) before
const STEADY = (() => {
  let key = null, W = 0, H = 0, move = [0, 0, 0, 0], hand = 0, bad = 0; const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  const half = p => { const w = p.w >> 1, h = p.h >> 1, d = new Float32Array(w * h), o = new Float32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * 2 * p.w + i * 2; d[j * w + i] = (p.d[a] + p.d[a + 1] + p.d[a + p.w] + p.d[a + p.w + 1]) / 4; o[j * w + i] = Math.min(p.o[a], p.o[a + 1], p.o[a + p.w], p.o[a + p.w + 1]); } return { w, h, d, o }; };
  function shot(src, sw, sh, mask, folk) {
    const k = 112 / Math.max(sw, sh); W = Math.max(16, Math.round(sw * k / 4) * 4); H = Math.max(16, Math.round(sh * k / 4) * 4); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; key = null; } x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, W, H); const q = x.getImageData(0, 0, W, H).data, g = new Float32Array(W * H), d = new Float32Array(W * H), o = new Float32Array(W * H).fill(1);
    for (let i = 0; i < g.length; i++) g[i] = NIGHT.lift((q[i * 4] * .3 + q[i * 4 + 1] * .59 + q[i * 4 + 2] * .11) / 255); for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const a = j * W + i; d[a] = (g[a] * 4 + (g[a - 1] + g[a + 1] + g[a - W] + g[a + W]) * 2 + g[a - W - 1] + g[a - W + 1] + g[a + W - 1] + g[a + W + 1]) / 16; }
    if (mask) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let m = 0; for (const [u, v] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) { const a = Math.min(mask.w - 1, Math.max(0, Math.round((i + u + .5) / W * mask.w))), b = Math.min(mask.h - 1, Math.max(0, Math.round((j + v + .5) / H * mask.h))); m = Math.max(m, mask.data[b * mask.w + a]); } if (m > 50) o[j * W + i] = 0; }
    if (folk && NIGHT.now.dark > .3 && folk.reduce((s, q) => s + q.w * q.h, 0) < .55) for (const q of folk) for (let j = Math.max(0, Math.floor((q.y - .03) * H)); j < Math.min(H, (q.y + q.h + .03) * H); j++) for (let i = Math.max(0, Math.floor((q.x - .05) * W)); i < Math.min(W, (q.x + q.w + .05) * W); i++) o[j * W + i] = 0; // in the dark the silhouettes can come late
    const p = { w: W, h: H, d, o }, p2 = half(p); return [half(p2), p2, p];
  }
  function fit(was, now, m, rounds) { // least squares, a few rounds; what doesn't fit (somebody nobody recognized) counts less
    const { w, h } = now; let off = 0, err = 1, used = 0;
    for (let n = 0; n < rounds; n++) { const A = new Float64Array(20); let s = 0, e = 0, r0 = 0; for (let j = 2; j < h - 2; j++) for (let i = 2; i < w - 2; i++) { const a = j * w + i; if (!now.o[a]) continue; const qx = (i + .5 - w / 2) / h, qy = (j + .5 - h / 2) / h, u = i + (m[0] + m[2] * qx - m[3] * qy) * h, v = j + (m[1] + m[3] * qx + m[2] * qy) * h, U = Math.floor(u), V = Math.floor(v); if (U < 2 || V < 2 || U > w - 4 || V > h - 4) continue; const fu = u - U, fv = v - V, b = V * w + U; if (!was.o[b]) continue; const at = z => (was.d[z] * (1 - fu) + was.d[z + 1] * fu) * (1 - fv) + (was.d[z + w] * (1 - fu) + was.d[z + w + 1] * fu) * fv;
        const gx = (at(b + 1) - at(b - 1)) / 2 * h, gy = (at(b + w) - at(b - w)) / 2 * h, r = now.d[a] - at(b) - off, k = 1 / (1 + (r / .04) ** 2), J = [gx, gy, gx * qx + gy * qy, gy * qx - gx * qy]; s += k; e += Math.min(.3, Math.abs(r)); r0 += k * r; used = n ? used : used + 1; let z = 0; for (let p = 0; p < 4; p++) { for (let q = p; q < 4; q++) A[z++] += k * J[p] * J[q]; A[10 + p] += k * J[p] * r; } }
      if (s < 30) return { err: 1, used: 0 }; let cnt = 0; for (let i = 0; i < now.o.length; i++) cnt += now.o[i]; err = e / Math.max(1, cnt); off += r0 / s; const M = [[A[0], A[1], A[2], A[3], A[10]], [A[1], A[4], A[5], A[6], A[11]], [A[2], A[5], A[7], A[8], A[12]], [A[3], A[6], A[8], A[9], A[13]]]; for (let i = 0; i < 4; i++) M[i][i] += .002 * s;
      for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) if (k !== i) { const f = M[k][i] / M[i][i]; for (let z = i; z < 5; z++) M[k][z] -= f * M[i][z]; } for (let i = 0; i < 4; i++) m[i] += M[i][4] / M[i][i]; }
    return { err, used: used / (w * h) };
  }
  // → { move or null, lost, hand 0..1 }
  function see(src, w, h, mask, dt, folk) {
    hand = Math.max(0, hand - dt / 2.5); const now = shot(src, w, h, mask, folk); if (!key) { key = now; move = [0, 0, 0, 0]; return { move: null, lost: false, hand }; }
    let m = move.slice(), q = null; for (let l = 0; l < 3; l++) { const r = fit(key[l], now[l], m, l === 2 ? 3 : 5); if (l === 2 || !r.used) q = r; if (!r.used) break; }
    if (!q.used) return { move: null, lost: false, hand }; // people fill the picture: nothing to go by
    const far = Math.hypot(m[0], m[1]) + Math.hypot(m[2], m[3]) * .8, odd = !(far < .3) || q.err > .075; bad = odd ? bad + 1 : 0; if (odd) { if (bad < 3) return { move: null, lost: false, hand }; bad = 0; key = now; move = [0, 0, 0, 0]; hand = 1; return { move: null, lost: true, hand }; } // another view altogether
    move = m; if (far < .0032) return { move: null, lost: false, hand }; key = now; move = [0, 0, 0, 0]; hand = Math.min(1, hand + .3); return { move: m, lost: false, hand };
  }
  return { see, forget() { key = null; hand = 0; bad = 0; } };
})();
