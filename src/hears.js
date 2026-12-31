// Listens to the room through the microphone and turns the music into a few smooth numbers. Nothing is played or kept: the
// sound goes only into an analyser, never to the speakers, so it can't howl.
// Nine bands from bass to hiss, each measured in decibels against its own recent quiet and loud, so a small phone microphone, a quiet
// room and a loud party all give the same movement. Hits are sudden rises; the tempo is found from how the hits repeat.
const HEARS = (() => {
  const EDGES = [35, 90, 160, 280, 500, 900, 1600, 2800, 5000, 11000], N = EDGES.length - 1, PARTS = [[0, 1, 2], [0, 1, 2, 3, 4, 5, 6, 7, 8], [6, 7, 8], [3, 4, 5, 6]]; // bass, everything, highs, voices
  let ctx = null, node = null, stream = null, data = null, wave = null, retry = 0, wantMic = '', top = .01, gain = 0, lastHit = -9, flux = [], thin = 0, pulse = 0, soft = 0, phase = 0, period = .5, nextLook = 0, starting = 0;
  const band = Array.from({ length: N }, () => ({ db: -100, was: -100, low: -90, high: -60, v: 0 })), H = { on: false, quick: 0, slow: 0, hit: false, hits: 0, open: false, raw: 0, tempo: 0, sure: 0, bands: band };
  async function start(mic = wantMic) {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('no microphone here'); wantMic = mic; const mine = ++starting; ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume().catch(() => {}); // asked for while the finger is still on the button: iPhones want that
    const audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: false }; if (mic) audio.deviceId = { ideal: mic }; const got = await navigator.mediaDevices.getUserMedia({ audio, video: false }); if (mine !== starting) { got.getTracks().forEach(t => t.stop()); return; }
    const keep = starting; stop(); starting = keep; stream = got; node = ctx.createAnalyser(); node.fftSize = 2048; node.smoothingTimeConstant = 0; ctx.createMediaStreamSource(stream).connect(node); data = new Float32Array(node.frequencyBinCount); wave = new Float32Array(node.fftSize); flux = []; top = .01; H.on = true;
    stream.getAudioTracks()[0].onended = () => { H.on = false; retry = 5; };
  }
  function stop() { starting++; H.on = false; retry = 0; if (stream) stream.getTracks().forEach(t => { t.onended = null; t.stop(); }); stream = null; if (node) { node.disconnect(); node = null; } H.raw = H.tempo = H.sure = gain = 0; H.open = H.hit = false; band.forEach(b => b.v = 0); }
  const mix = (a, b, dt, up, down) => a + (b - a) * (1 - Math.exp(-dt / (b > a ? up : down)));
  // the tempo: slide the last eight seconds of hits over themselves and see where they fit again
  function beat(t) {
    const step = 1 / 40, n = 320, x = new Float32Array(n); let j = flux.length - 1; if (!flux.length || flux[flux.length - 1][0] - flux[0][0] < 5) return;
    for (let i = n - 1; i >= 0; i--) { const at = t - (n - 1 - i) * step; while (j > 0 && flux[j - 1][0] >= at) j--; if (at < flux[0][0]) break; const a = flux[Math.max(0, j - 1)], b = flux[j], f = b[0] > a[0] ? Math.min(1, Math.max(0, (at - a[0]) / (b[0] - a[0]))) : 0; x[i] = a[1] + (b[1] - a[1]) * f; }
    let m = 0; for (const q of x) m += q / n; let p = 0; for (let i = 0; i < n; i++) { x[i] -= m; p += x[i] * x[i]; } if (p < 1e-6) { H.sure *= .7; return; }
    const fit = lag => { let s = 0; const a = Math.floor(lag), f = lag - a; for (let i = a + 1; i < n; i++) s += x[i] * (x[i - a] * (1 - f) + x[i - a - 1] * f); return s / p * n / (n - lag); };
    let best = 0, at = 0; for (let bpm = 72; bpm <= 160; bpm += .5) { const lag = 60 / bpm / step, s = (fit(lag) + .7 * fit(lag * 2) + .5 * fit(lag * 4)) / 2.2 * Math.exp(-.5 * Math.pow(Math.log2(bpm / 118) / .9, 2)); if (s > best) { best = s; at = bpm; } }
    H.sure += (Math.min(1, best * 2) - H.sure) * .35; if (!at) return; const was = 60 / period; period = Math.abs(at - was) < 4 ? 60 / (was + (at - was) * .3) : 60 / at; H.tempo = 60 / period;
    let big = -1e9, off = 0; const lag = period / step; for (let o = 0; o < 24; o++) { let s = 0; for (let k = 0; k < 8; k++) { const i = Math.round(n - 1 - (o / 24 + k) * lag); if (i > 0) s += Math.max(x[i], x[i - 1]) * (1 - k * .08); } if (s > big) { big = s; off = o / 24; } }
    let d = off - phase; d -= Math.round(d); phase += d * (Math.abs(d) > .25 && H.sure < .5 ? 1 : .35);
  }
  function hear(dt, t, want, set) { // set: gate, sense, smooth 0..1; follow = which part; mode 0 hits and loudness, 1 loudness, 2 hits, 3 steady beat
    H.hit = false; if (want && !H.on && retry > 0) { retry -= dt; if (retry <= 0) { retry = 8; start().catch(() => {}); } }
    if (!H.on || !node) { soft = mix(soft, 0, dt, .1, .4); H.quick = mix(H.quick, 0, dt, .1, .4); H.slow = mix(H.slow, 0, dt, 1, 1); return H; } if (ctx.state !== 'running') ctx.resume().catch(() => {});
    node.getFloatTimeDomainData(wave); let sum = 0; for (const x of wave) sum += x * x; const rms = Math.sqrt(sum / wave.length); node.getFloatFrequencyData(data); const hz = ctx.sampleRate / node.fftSize;
    top = Math.max(.003, mix(top, rms, dt, .4, 25)); H.raw = mix(H.raw, Math.min(1, Math.max(0, 1 + 20 * Math.log10(Math.max(1e-6, rms) / top) / 40)), dt, .04, .18); // 40 dB below the loudest is the left end
    H.open = rms > .0004 && H.raw > set.gate * (H.open ? .9 : 1); gain = mix(gain, H.open ? 1 : 0, dt, .08, .5);
    let rise = 0, level = 0; const part = PARTS[set.follow] || PARTS[1];
    band.forEach((b, i) => { let p = 0; for (let k = Math.max(1, Math.ceil(EDGES[i] / hz)); k < EDGES[i + 1] / hz && k < data.length; k++) p += data[k] > -140 ? Math.pow(10, data[k] / 10) : 0; const db = 10 * Math.log10(p + 1e-11);
      b.high = mix(b.high, db, dt, .15, 14); b.low = mix(b.low, db, dt, 9, .5); const span = Math.max(16, b.high - b.low); b.v = Math.min(1, Math.max(0, (db - b.high + span) / span)) * gain * Math.min(1, Math.max(0, (b.high - b.low - 5) / 8)); // a fridge or a fan, always the same, hardly counts
      if (part.includes(i)) { rise += Math.max(0, db - Math.max(b.db, b.was)) / part.length * (db > b.high - 24 ? 1 : 0); level += b.v / part.length; } b.was = b.db; b.db = db; });
    flux.push([t, H.open ? Math.min(12, rise) : 0]); while (flux.length && flux[0][0] < t - 8.2) flux.shift();
    let m = 0, s = 0, n = 0; for (let i = flux.length - 2; i >= 0 && flux[i][0] > t - 2; i--) { m += flux[i][1]; n++; } m /= n || 1; for (let i = flux.length - 2; i >= 0 && flux[i][0] > t - 2; i--) s += (flux[i][1] - m) ** 2; s = Math.sqrt(s / (n || 1));
    if (H.open && n > 12 && rise > m + s * (2.6 - 2.2 * set.sense) && rise > 4.2 - 2.6 * set.sense && t - lastHit > .34) { lastHit = t; H.hit = true; H.hits++; pulse = 1; } // at most three hits a second, so nothing can flash faster
    phase += dt / period; if (phase > 1) phase -= Math.floor(phase); if (t > nextLook) { nextLook = t + .5; beat(t); }
    pulse *= Math.exp(-dt / (.14 + .5 * set.smooth)); const loud = Math.pow(level, 2.2 - 1.4 * set.sense), known = Math.min(1, Math.max(0, (H.sure - .2) * 5)) * gain, steady = Math.pow(.5 + .5 * Math.cos(2 * Math.PI * (phase - .04)), 2.5);
    const goal = set.mode === 1 ? loud : set.mode === 2 ? pulse : set.mode === 3 ? steady * known + loud * (1 - known) : Math.max(pulse, loud * .35);
    soft = mix(soft, goal, dt, .02 + .1 * set.smooth, .06 + .45 * set.smooth); H.quick = mix(H.quick, soft, dt, .02 + .05 * set.smooth, .03 + .15 * set.smooth); H.slow = mix(H.slow, loud, dt, .9 + set.smooth, 1.5 + 1.8 * set.smooth); return H; // two glides one after the other: no corners in the movement
  }
  return { start, stop, hear, state: H };
})();
