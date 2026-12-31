// Listens to the room through the microphone and turns the music into a few slow and quick numbers. Nothing is played or kept: the
// sound goes only into an analyser, never to the speakers, so it can't howl.
const HEARS = (() => {
  let ctx = null, node = null, stream = null, data = null, wave = null, top = .02, floor = .002, before = null, lastHit = -9, history = [], retry = 0;
  const H = { on: false, level: 0, bass: 0, high: 0, quick: 0, slow: 0, hit: false, hits: 0, open: false, raw: 0 };
  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('no microphone here'); const got = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false });
    stop(); stream = got; ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); await ctx.resume(); node = ctx.createAnalyser(); node.fftSize = 1024; node.smoothingTimeConstant = 0; ctx.createMediaStreamSource(stream).connect(node); data = new Float32Array(node.frequencyBinCount); wave = new Float32Array(node.fftSize); before = new Float32Array(data.length); history = []; H.on = true;
    stream.getAudioTracks()[0].onended = () => { H.on = false; retry = 5; };
  }
  function stop() { H.on = false; retry = 0; if (stream) stream.getTracks().forEach(t => { t.onended = null; t.stop(); }); stream = null; H.level = H.bass = H.high = H.quick = H.slow = H.raw = 0; H.open = H.hit = false; }
  const mix = (a, b, dt, up, down) => a + (b - a) * (1 - Math.exp(-dt / (b > a ? up : down)));
  function hear(dt, t, want, set) { // set: gate 0..1, sense 0..1, follow 0 bass 1 all 2 highs
    H.hit = false; if (want && !H.on && retry > 0) { retry -= dt; if (retry <= 0) { retry = 8; start().catch(() => {}); } }
    if (!H.on) { H.quick = mix(H.quick, 0, dt, .1, .4); H.slow = mix(H.slow, 0, dt, 1, 1); return H; } if (ctx.state === 'suspended') ctx.resume();
    node.getFloatTimeDomainData(wave); let sum = 0; for (const x of wave) sum += x * x; const rms = Math.sqrt(sum / wave.length); node.getFloatFrequencyData(data); const hz = ctx.sampleRate / 1024;
    let lo = 0, hi = 0, all = 0, flux = 0; for (let i = 1; i < data.length; i++) { const f = i * hz, a = data[i] < -120 ? 0 : Math.pow(10, data[i] / 20), up = Math.max(0, a - before[i]); if (f < 160) lo += a; if (f > 3000) hi += a; all += a; if (set.follow === 1 || (set.follow === 0 ? f < 200 : f > 3000)) flux += up; before[i] = a; }
    top = Math.max(.004, rms > top ? mix(top, rms, dt, .3, 1) : mix(top, rms, dt, 1, 20)); H.raw = Math.min(1, rms / top); H.open = rms > .0008 && H.raw > set.gate; const g = H.open ? 1 : 0; // its own volume: learns how loud this room is
    H.peaks = H.peaks || [.001, .001, .001]; [lo, hi, all].forEach((x, i) => H.peaks[i] = Math.max(1e-5, x > H.peaks[i] ? x : mix(H.peaks[i], x, dt, 1, 12)));
    H.bass = mix(H.bass, g * lo / H.peaks[0], dt, .05, .22); H.high = mix(H.high, g * hi / H.peaks[1], dt, .05, .22); H.level = mix(H.level, g * H.raw, dt, .06, .3);
    history.push(flux); if (history.length > 45) history.shift(); const mean = history.reduce((a, b) => a + b, 0) / history.length, need = 1.25 + (1 - set.sense) * 3; // at most three hits a second, so nothing can flash faster
    if (H.open && history.length > 12 && flux > mean * need && t - lastHit > .34) { lastHit = t; H.hit = true; H.hits++; }
    const follow = set.follow === 0 ? H.bass : set.follow === 1 ? H.level : H.high; H.quick = mix(H.quick, Math.max(follow * .6, t - lastHit < .12 ? 1 : 0), dt, .09, .4); H.slow = mix(H.slow, follow, dt, 1.2, 2.2); return H;
  }
  return { start, stop, hear, state: H };
})();
