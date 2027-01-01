// Listens to the room through the microphone and turns the music into a few smooth numbers. Nothing is played or kept: the
// sound goes only into an analyser, never to the speakers, so it can't howl.
// Nine bands from bass to hiss, each measured in decibels against its own recent quiet and loud, so a small phone microphone, a quiet
// room and a loud party all give the same movement. Hits are sudden rises; the tempo is found from how the hits repeat.
// An iPhone treats sound from a page like the sound of a game and silences it with its switch. Here the page says what it is doing: playing music, or listening as well.
// Under "play" alone the microphone would get nothing, so it has its own word. The silent loop beside it is for iPhones too old to know the words (before iOS 17).
const ALOUD = (() => {
  const now = { song: false, mic: false }, phone = /iP(hone|ad|od)/.test(navigator.userAgent) || /Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1; let loop = null;
  const silence = () => { const n = 4800, b = new ArrayBuffer(44 + n * 2), d = new DataView(b), w = (o, t) => [...t].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0))); w(0, 'RIFF'); d.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 48000, true); d.setUint32(28, 96000, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); w(36, 'data'); d.setUint32(40, n * 2, true); const a = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); a.loop = true; a.setAttribute('playsinline', ''); return a; };
  function face() { const s = navigator.audioSession, want = now.mic ? 'play-and-record' : now.song ? 'playback' : 'auto'; try { if (s && s.type !== want) s.type = want; } catch (e) {} if (!phone) return; try { if (now.song) { loop = loop || silence(); if (loop.paused) loop.play().catch(() => {}); } else loop?.pause(); } catch (e) {} }
  addEventListener('pointerdown', () => { if (now.song) face(); }, true); document.addEventListener('visibilitychange', () => { if (!document.hidden && now.song) face(); }); // a call or another app may have taken the sound away
  return { set(k, v) { now[k] = v; face(); }, get now() { return { ...now, loop: !!loop && !loop.paused }; } };
})();
const HEARS = (() => {
  const EDGES = [35, 90, 160, 280, 500, 900, 1600, 2800, 5000, 11000], N = EDGES.length - 1, PARTS = [[0, 1, 2], [0, 1, 2, 3, 4, 5, 6, 7, 8], [6, 7, 8], [3, 4, 5, 6]]; // bass, everything, highs, voices
  let ctx = null, node = null, stream = null, data = null, wave = null, retry = 0, wantMic = '', top = .01, gain = 0, lastHit = -9, flux = [], thin = 0, pulse = 0, soft = 0, phase = 0, period = .5, nextLook = 0, starting = 0;
  const band = Array.from({ length: N }, () => ({ db: -100, was: -100, low: -90, high: -60, v: 0 })), H = { on: false, quick: 0, slow: 0, hit: false, hits: 0, open: false, raw: 0, tempo: 0, sure: 0, bands: band, bass: 0, bassHit: false, bassAgo: 99, snare: 0, snareHit: false, hat: false, voice: 0, calm: 0, tense: 0, boom: 99, drop: false, get phase() { return phase; } };
  // the instruments: each has its own bands, and a hit is a rise that stands out from that part's last two seconds
  const JOBS = { bass: { of: [0, 1], gap: .34, least: 3 }, snare: { of: [4, 5, 6, 7], gap: .44, least: 5 }, hat: { of: [8], gap: .13, least: 4 } }; for (const k in JOBS) Object.assign(JOBS[k], { list: [], last: -9 });
  let ref = -100, peak = -100, bassFor = 0, calmFor = 0, shut = 0, trial = 0, sung = [], beaten = 0, clapped = 0;
  // the song: when the bass has gone for a while but the music goes on, something is building up; when it comes back, that is the drop
  function song(dt, db) {
    peak = Math.max(db, peak - 9 * dt); if (H.open) shut = 0; else shut += dt; let fell = false;
    if (shut > 2.5) { ref = -100; bassFor = calmFor = 0; } else if (ref < -99) ref = peak;
    else if (peak > ref - 9) { if (calmFor > 2.5 && peak > ref - 7) fell = true; if (peak > ref - 7) calmFor = 0; ref += (peak - ref) * (1 - Math.exp(-dt / (peak > ref ? 1 : 6))); bassFor += dt; }
    else if (bassFor > 7) { calmFor += dt; if (calmFor > 60) { ref = peak; bassFor = calmFor = 0; } } else ref += (peak - ref) * (1 - Math.exp(-dt / 3));
    if (trial > 0) { trial -= dt; if (trial <= 0) fell = true; }
    const still = trial > 0 || calmFor > 1.5; H.drop = false; H.boom += dt; if (fell && H.boom > 8) { H.drop = true; H.boom = 0; calmFor = 0; }
    H.calm = mix(H.calm, still ? 1 : 0, dt, 1.2, H.boom < 2 ? .08 : 1.2); H.tense = still ? Math.min(1, H.tense + dt / 10) : Math.max(0, H.tense - dt / .4);
  }
  function onset(k, t, rise) { const j = JOBS[k], l = j.list; let m = 0, v = 0; for (const q of l) m += q[1] / l.length; for (const q of l) v += (q[1] - m) ** 2 / l.length; const yes = H.open && l.length > 12 && rise > m + 1.7 * Math.sqrt(v) && rise > j.least && t - j.last > j.gap && (k !== 'snare' || rise > .6 * Math.max(...l.map(q => q[1]))); l.push([t, rise]); while (l[0][0] < t - 2) l.shift(); if (yes) j.last = t; return yes; }
  async function start(mic = wantMic) {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('no microphone here'); wantMic = mic; ALOUD.set('mic', true); const mine = ++starting; ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume().catch(() => {}); // asked for while the finger is still on the button: iPhones want that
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
    H.bassHit = H.snareHit = H.hat = H.drop = false; if (!H.on || !node) { H.bass = mix(H.bass, 0, dt, .1, .4); H.voice = mix(H.voice, 0, dt, .1, .3); H.snare = 0; H.calm = mix(H.calm, 0, dt, 1, 1); H.boom += dt; trial = 0; soft = mix(soft, 0, dt, .1, .4); H.quick = mix(H.quick, 0, dt, .1, .4); H.slow = mix(H.slow, 0, dt, 1, 1); return H; } if (ctx.state !== 'running') ctx.resume().catch(() => {});
    node.getFloatTimeDomainData(wave); let sum = 0; for (const x of wave) sum += x * x; const rms = Math.sqrt(sum / wave.length); node.getFloatFrequencyData(data); const hz = ctx.sampleRate / node.fftSize;
    top = Math.max(.003, mix(top, rms, dt, .4, 25)); H.raw = mix(H.raw, Math.min(1, Math.max(0, 1 + 20 * Math.log10(Math.max(1e-6, rms) / top) / 40)), dt, .04, .18); // 40 dB below the loudest is the left end
    H.open = rms > .0004 && H.raw > set.gate * (H.open ? .9 : 1); gain = mix(gain, H.open ? 1 : 0, dt, .08, .5);
    let rise = 0, level = 0; const part = PARTS[set.follow] || PARTS[1];
    band.forEach((b, i) => { let p = 0; for (let k = Math.max(1, Math.ceil(EDGES[i] / hz)); k < EDGES[i + 1] / hz && k < data.length; k++) p += data[k] > -140 ? Math.pow(10, data[k] / 10) : 0; const db = 10 * Math.log10(p + 1e-11);
      b.high = mix(b.high, db, dt, .15, 14); b.low = mix(b.low, db, dt, 9, .5); const span = Math.max(16, b.high - b.low); b.v = Math.min(1, Math.max(0, (db - b.high + span) / span)) * gain * Math.min(1, Math.max(0, (b.high - b.low - 5) / 8)); // a fridge or a fan, always the same, hardly counts
      b.up = db > b.high - 24 ? Math.max(0, db - Math.max(b.db, b.was)) : 0; b.p = p; if (part.includes(i)) { rise += Math.max(0, db - Math.max(b.db, b.was)) / part.length * (db > b.high - 24 ? 1 : 0); level += b.v / part.length; } b.was = b.db; b.db = db; });
    flux.push([t, H.open ? Math.min(12, rise) : 0]); while (flux.length && flux[0][0] < t - 8.2) flux.shift();
    let m = 0, s = 0, n = 0; for (let i = flux.length - 2; i >= 0 && flux[i][0] > t - 2; i--) { m += flux[i][1]; n++; } m /= n || 1; for (let i = flux.length - 2; i >= 0 && flux[i][0] > t - 2; i--) s += (flux[i][1] - m) ** 2; s = Math.sqrt(s / (n || 1));
    if (H.open && n > 12 && rise > m + s * (2.6 - 2.2 * set.sense) && rise > 4.2 - 2.6 * set.sense && t - lastHit > .34) { lastHit = t; H.hit = true; H.hits++; pulse = 1; } // at most three hits a second, so nothing can flash faster
    phase += dt / period; if (phase > 1) phase -= Math.floor(phase); if (t > nextLook) { nextLook = t + .5; beat(t); }
    pulse *= Math.exp(-dt / (.14 + .5 * set.smooth)); const loud = Math.pow(level, 2.2 - 1.4 * set.sense), known = Math.min(1, Math.max(0, (H.sure - .2) * 5)) * gain, steady = Math.pow(.5 + .5 * Math.cos(2 * Math.PI * (phase - .04)), 2.5);
    const up = k => JOBS[k].of.reduce((a, i) => a + band[i].up, 0) / JOBS[k].of.length; H.bassAgo += dt;
    if (onset('bass', t, up('bass'))) { H.bassHit = true; H.bassAgo = 0; beaten = 1; } const clap = onset('snare', t, up('snare')); if (clap) { H.snareHit = true; clapped = 1; } if (onset('hat', t, up('hat')) && !clap) H.hat = true;
    beaten *= Math.exp(-dt / (.12 + .3 * set.smooth)); clapped *= Math.exp(-dt / .11); H.bass = mix(H.bass, beaten, dt, .035, .06 + .2 * set.smooth); H.snare = mix(H.snare, clapped, dt, .025, .05);
    sung.push((band[3].v + band[4].v + band[5].v + band[6].v) / 4); if (sung.length > 5) sung.shift(); H.voice = mix(H.voice, Math.min(...sung) ** 1.4 * gain, dt, .06, .09); // what lasts longer than a drum
    song(dt, 10 * Math.log10(band[0].p + band[1].p + 1e-11));
    const goal = set.mode === 1 ? loud : set.mode === 2 ? pulse : set.mode === 3 ? steady * known + loud * (1 - known) : Math.max(pulse, loud * .35);
    soft = mix(soft, goal, dt, .02 + .1 * set.smooth, .06 + .45 * set.smooth); H.quick = mix(H.quick, soft, dt, .02 + .05 * set.smooth, .03 + .15 * set.smooth); H.slow = mix(H.slow, loud, dt, .9 + set.smooth, 1.5 + 1.8 * set.smooth); return H; // two glides one after the other: no corners in the movement
  }
  return { start, stop, hear, state: H, tryDrop() { trial = 6; H.boom = 99; }, get trying() { return trial > 0; } };
})();
