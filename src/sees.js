// What the machine sees: starts the workers and follows each thing, body, face and hand from look to look. overlay.js draws what is found here.
// One worker for each kind of look, because MediaPipe can start only one of its tools in a module worker. Each starts when it is first needed.
const makeSees = () => {
  const eye = () => ({ worker: null, state: 'off', busy: false, asked: 0 }), eyes = { shapes: eye(), things: eye(), bodies: eye(), faces: eye(), hands: eye(), guests: eye(), scout: eye(), watch: eye(), grip: eye() }, guestPic = document.createElement('canvas'), gpc = guestPic.getContext('2d', { alpha: false }); let guest = null, watched = null, gripped = null;
  let nextId = 1, things = [], bodies = [], faces = [], heads = [], hands = [], tips = [], wide = 1.78, past = [], paths = new Map(), mask = null, told = false, empty = 0, clock = 0;
  const small = document.createElement('canvas'), sc = small.getContext('2d'), shown = { x: 0, y: 0 };
  // the category, or with Misreading turned up, what the machine might have said instead
  const roll = n => { const v = Math.sin(n * 91.17 + 3.3) * 43758.5453; return v - Math.floor(v); }, an = s => s.replace(/\ba (?=[aeiou])/g, 'an ');
  function called(q, crazy, t, every = 10) { // everything has its own nerves: at the same setting some names go crazy sooner than others
    const age = Math.max(0, t - (q.born || 0)), turn = Math.floor(age / every), since = age - turn * every, k = crazy <= 0 ? 0 : crazy >= 1 ? 1 : crazy + (roll(q.id + turn * 31) - .5) * .4 * Math.min(1, 4 * Math.min(crazy, 1 - crazy)); if (k < .16) return q.kind;
    const say = NAMING.name(q.id, turn, q.kind, k < .42 ? 1 : k < .72 ? 2 : 3); return turn && since < .7 ? say.slice(0, Math.ceil(say.length * since / .7)) : say; // a fresh name every ten seconds, typed in
  }
  const spots = new Map(); let scale = 1;
  const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32]], ENDS = [0, 15, 16, 27, 28];
  // the number after worker.js goes up whenever that file changes, so that no browser mixes an old one with a new page
  let inPage = false; class Inside { // stands in for a worker, see vision/inpage.html
    constructor() { const f = this.f = document.createElement('iframe'); f.hidden = true; f.src = new URL('vision/inpage.html?1', document.baseURI); this.wait = []; f.onload = () => { const w = f.contentWindow; w.answer = m => this.onmessage && this.onmessage({ data: m }); w.onerror = m => { this.onerror && this.onerror({ message: String(m) }); }; w.begin = () => { this.up = true; this.wait.splice(0).forEach(m => this.postMessage(m)); }; if (w.ready) w.begin(); }; document.body.append(f); }
    postMessage(m) { if (this.up) this.f.contentWindow.onmessage({ data: m }); else this.wait.push(m); } terminate() { this.f.remove(); }
  }
  function open(e, tell) {
    e.state = 'loading'; e.busy = false; if (!told) { told = true; tell('Loading the recognition models. They stay in the browser after the first time.'); }
    try { e.worker = inPage ? new Inside() : new Worker(new URL('vision/worker.js?7', document.baseURI), { type: 'module' }); } catch (err) { fail(e, err.message, tell); return; }
    e.worker.onerror = q => fail(e, q.message || 'its files did not load', tell);
    e.worker.onmessage = q => { const m = q.data; if (m.failed) { fail(e, m.failed, tell); return; } if (e.state !== 'on') { e.state = 'on'; e.tries = 0; tell('Recognition is running on this device. No picture is sent anywhere.'); } e.busy = false; e.took = performance.now() - e.sent; if (e.skip) { e.skip = false; return; }
      if (e === eyes.scout) { if (e.told) e.told(m.found); } else if (e === eyes.watch) watched = { data: m.mask, w: m.mw, h: m.mh, of: e.of }; else if (e === eyes.grip) gripped = { found: m.found, of: e.of }; else if (e === eyes.guests) guest = { data: m.mask, w: m.mw, h: m.mh, fresh: true }; else if (m.job === 'shapes') mask = { data: m.mask, w: m.mw, h: m.mh, fresh: true, at: clock }; else if (m.job === 'things') follow(m.found); else if (m.job === 'faces') { if (m.net) net = m.net; followFaces(m, e.part); } else if (m.job === 'hands') followHands(m.found); else followBodies(m.found); };
  }
  function fail(e, text, tell) { if (e.worker) e.worker.terminate(); e.worker = null; e.state = 'failed'; e.busy = false; e.tries = (e.tries || 0) + 1; console.warn('recognition', text); if (!inPage && /GLctx|webgl|Offscreen/i.test(text)) inPage = true; if (inPage && !e.inside) { e.inside = true; e.state = 'off'; e.tries = 0; return; } tell(/GLctx|webgl|Offscreen/i.test(text) ? 'Recognition can’t start in this browser. Figures are found by what moves instead. Chrome or a newer Safari has it.' : 'Recognition does not run here: ' + text, 1); if (e.tries < 4) setTimeout(() => { if (e.state === 'failed') e.state = 'off'; }, 30000 * e.tries); if (e === eyes.shapes) mask = null; }
  const same = (a, b) => { const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (w <= 0 || h <= 0) return 0; const i = w * h; return i / (a.w * a.h + b.w * b.h - i); };
  // a person seen once as a head and once whole: one square lies in the other and both begin at the same head
  const oneHead = (a, b) => { if (a.kind !== 'person' || b.kind !== 'person') return false; const [s, l] = a.w * a.h < b.w * b.h ? [a, b] : [b, a], w = Math.min(s.x + s.w, l.x + l.w) - Math.max(s.x, l.x), h = Math.min(s.y + s.h, l.y + l.h) - Math.max(s.y, l.y); return w > 0 && h > 0 && w * h > .85 * s.w * s.h && Math.abs(s.y - l.y) < .08 * l.h && Math.abs(s.x + s.w / 2 - l.x - l.w / 2) < .25 * l.w; };
  function follow(found) { // the same thing keeps its number and its made-up name while it can be followed
    const free = found.slice().sort((a, b) => b.sure - a.sure); things.forEach(q => q.miss++);
    for (const t of things) { let best = -1, much = .2; free.forEach((f, i) => { const s = f.kind !== t.kind ? 0 : Math.max(same(f, t.aim), oneHead(f, { ...t.aim, kind: t.kind }) ? .21 : 0); if (s > much) { much = s; best = i; } }); if (best >= 0) { const f = free.splice(best, 1)[0]; t.aim = f; t.sure += (f.sure - t.sure) * .5; t.miss = 0; } }
    free.forEach(f => { if (f.sure > .28 && !things.some(t => t.kind === f.kind && (same(t.aim, f) > .5 || oneHead(f, { ...t.aim, kind: t.kind })))) things.push({ id: nextId++, kind: f.kind, sure: f.sure, born: clock, aim: f, x: f.x, y: f.y, w: f.w, h: f.h, miss: 0, a: 0 }); });
  }
  const centre = p => [(p[11].x + p[12].x + p[23].x + p[24].x) / 4, (p[11].y + p[12].y + p[23].y + p[24].y) / 4];
  function followBodies(found) {
    const free = found.slice(); bodies.forEach(q => q.miss++);
    for (const b of bodies) { const c = centre(b.aim); let best = -1, near = .16; free.forEach((f, i) => { const d = centre(f.pts), r = Math.hypot(d[0] - c[0], d[1] - c[1]); if (r < near) { near = r; best = i; } }); if (best >= 0) { b.aim = free.splice(best, 1)[0].pts; b.miss = 0; } }
    free.forEach(f => bodies.push({ id: nextId++, aim: f.pts, pts: f.pts.map(p => ({ ...p })), speed: 0, miss: 0, a: 0 }));
  }
  // which expression fits a face. It reads what a face does right now (a smile, a frown, a kiss), not what somebody feels.
  // Everybody's resting face is different, so the app learns it: what a face does all the time counts less
  const RAW = { smile: s => two(s, 'mouthSmile'), frown: s => two(s, 'mouthFrown'), down: s => two(s, 'browDown'), up: s => s.browInnerUp, outer: s => two(s, 'browOuterUp'), jaw: s => s.jawOpen, pucker: s => s.mouthPucker, shrug: s => s.mouthShrugLower, squint: s => two(s, 'eyeSquint'), wide: s => two(s, 'eyeWide'), roll: s => ((s.mouthRollLower || 0) + (s.mouthRollUpper || 0)) / 2, press: s => two(s, 'mouthPress'), above: s => two(s, 'eyeLookUp'), lip: s => two(s, 'mouthUpperUp'), sneer: s => two(s, 'noseSneer'), stretch: s => two(s, 'mouthStretch'), droop: s => Math.max(0, Math.min(1, (s.droop + .022) * 13)) }, two = (s, k) => ((s[k + 'Left'] || 0) + (s[k + 'Right'] || 0)) / 2;
  function feel(b, s) {
    const age = Math.min(1, Math.max(0, clock - (b.felt_at ?? clock))), rest = b.rest || (b.rest = {}), q = {}; b.felt_at = clock;
    for (const k in RAW) { const v = RAW[k](s) || 0, o = rest[k] || 0; rest[k] = Math.min(k === 'smile' ? .2 : .4, o + (v - o) * (1 - Math.exp(-age / (v < o ? 1.5 : 25)))); q[k] = Math.max(0, v - rest[k]) / (1 - rest[k]); }
    const calm = 1 - Math.min(1, q.smile * 2.2), l = s.eyeBlinkLeft || 0, r = s.eyeBlinkRight || 0, wink = Math.abs(l - r) > .4 && Math.max(l, r) > .55; b.shut = l > .55 && r > .55 && q.smile < .4 ? (b.shut || 0) + age : 0;
    const now = { neutral: .34, happy: Math.min(1, q.smile * 1.15), silly: wink ? .75 : 0, laugh: q.smile > .4 && q.jaw > .3 ? .6 + q.jaw * .6 : 0, star: q.smile > .4 ? Math.min(1, q.smile * .5 + Math.max(q.up, q.outer) * .75) : 0, roar: Math.min(q.jaw * 1.4, q.down * 2.2) * calm, scared: (q.wide * 1.1 + q.stretch * .7) * calm * (1 - q.jaw), zip: Math.max(q.roll * 1.3, q.press) * calm, think: q.above * .9 * calm * (1 - q.jaw), yuck: Math.max(q.sneer * 1.4, q.lip * 1.2) * calm, wow: Math.min(q.jaw * 1.3, q.up * 1.3 + q.wide + q.outer * .6) * calm, angry: (q.down * 1.15 + q.sneer * .5) * calm * (1 - .7 * q.jaw), sad: (Math.max(q.frown, q.droop - q.down * .8 - q.pucker) * .75 + (q.jaw < .25 ? Math.max(0, q.up - q.outer * .6) * .7 : 0)) * calm, love: q.pucker * 1.3 * calm * (q.jaw < .3 ? 1 : 0) * (s.mouth < .42 ? 1.2 : .8), sleepy: b.shut > .9 ? .8 : 0, sly: calm * Math.max(Math.abs((s.browOuterUpLeft || 0) - (s.browOuterUpRight || 0)) * 1.4, Math.abs((s.mouthLeft || 0) - (s.mouthRight || 0)) * 1.3, q.squint * .9 - q.down * .8) };
    if (now.laugh || now.star > .7) now.happy *= .65; // the bigger smile wins over the small one
    const f = b.felt || (b.felt = now), k = 1 - Math.exp(-age / .3); for (const m in now) f[m] += (now[m] - f[m]) * k;
  }
  const head = (p, X, Y, least) => { const nx = X(p[0].x), ny = Y(p[0].y), sh = Math.hypot(X(p[11].x) - X(p[12].x), Y(p[11].y) - Y(p[12].y)), up = Math.hypot((X(p[11].x) + X(p[12].x)) / 2 - nx, (Y(p[11].y) + Y(p[12].y)) / 2 - ny); return [nx, ny, Math.max(up * .62, sh * .3, Math.abs(X(p[7].x) - X(p[8].x)) * .7, least)]; };
  function followFaces(m, z) { // z: which part of the picture was looked at
    const inside = q => z.w === 1 && z.h === 1 ? q.aim.r > .055 : q.aim.x > z.x + z.w * .15 && q.aim.x < z.x + z.w * .85 && q.aim.y > z.y + z.h * .15 && q.aim.y < z.y + z.h * .85;
    const free = m.found.filter(f => z.w === 1 && z.h === 1 || f.edge > .02).map(f => ({ ...f, x: z.x + f.x * z.w, y: z.y + f.y * z.h, r: f.r * z.h, pts: f.pts && f.pts.map((v, i) => i % 2 ? z.y + v * z.h : z.x + v * z.w) })); faces.forEach(q => { if (inside(q)) q.miss++; });
    for (const q of faces) { let best = -1, near = 1.4 * q.r; free.forEach((f, i) => { const d = Math.hypot((f.x - q.aim.x) * wide, f.y - q.aim.y); if (d < near) { near = d; best = i; } }); if (best >= 0) { q.aim = free.splice(best, 1)[0]; q.miss = 0; feel(q, q.aim.s); } }
    free.forEach(f => { const q = { id: nextId++, aim: f, x: f.x, y: f.y, r: f.r, tilt: f.tilt, miss: 0, a: 0 }; feel(q, f.s); faces.push(q); });
    m.cut.forEach(f => { const b = bodies.find(q => q.id === f.id); if (b) feel(b, f.s); });
  }
  function followHands(found) { const free = found.slice(); hands.forEach(q => q.miss++); for (const q of hands) { let best = -1, near = .15; free.forEach((f, i) => { const d = Math.hypot(f.pts[9].x - q.aim[9].x, f.pts[9].y - q.aim[9].y); if (d < near) { near = d; best = i; } }); if (best >= 0) { const f = free.splice(best, 1)[0]; q.aim = f.pts; q.ask = f.m; q.side = f.side; q.vote += ((f.side === 'Left' ? -1 : 1) - q.vote) * .12; q.miss = 0; } } free.forEach(f => hands.push({ id: nextId++, side: f.side, vote: f.side === 'Left' ? -1 : 1, aim: f.pts, ask: f.m, m: f.m && f.m.slice(), pts: f.pts.map(p => ({ ...p })), trail: [], miss: 0, a: 0 })); }
  let turn = 0, tile = 0; const ALL_OF_IT = { x: 0, y: 0, w: 1, h: 1 };
  function part(w, h) { // every other look is a close one: at a small face that is known already, or somewhere new. So faces across the room are found too
    if (++turn % 2 || want.mesh && faces.some(q => q.aim.r > .09)) return ALL_OF_IT; const few = faces.filter(q => q.aim.r <= .07), box = (cx, cy, side) => { const pw = side * h / w, x = Math.max(0, Math.min(1 - pw, cx - pw / 2)), y = Math.max(0, Math.min(1 - side, cy - side / 2)); return { x, y, w: pw, h: side }; };
    if (few.length && turn % 4) { const q = few[(turn >> 2) % few.length]; return box(q.aim.x, q.aim.y, Math.min(w / h, 1, Math.max(.22, q.aim.r * 7))); }
    const side = Math.min(.6, .6 * w / h), cols = Math.max(1, Math.ceil(w / h / side * 1.12)), rows = Math.ceil(1 / side * 1.12), n = tile++ % (cols * rows); return box((n % cols + .5) / cols, (Math.floor(n / cols) + .5) / rows, side);
  }
  // everybody who wears a mask: each face that is found, and the heads of bodies whose face isn't. A new expression has to last for a moment
  // before the emoji changes; two heads together are in love
  function moods(dt, w, h, known, odd) {
    wide = w / h; const g = 1 - Math.exp(-dt / .1), fade = 1 - Math.exp(-dt / .25); if (known) faces = [];
    faces.forEach(q => { for (const s of ['x', 'y', 'r']) q[s] += (q.aim[s] - q[s]) * g; q.tilt += (q.aim.tilt - q.tilt) * g; q.a += ((q.miss < (q.aim.r > .055 ? 4 : 3) ? 1 : 0) - q.a) * fade; }); faces = faces.filter(q => q.a > .02 || q.miss < 1);
    bodies.forEach(b => { const p = b.pts, [x, y, r] = head(p, x => x * wide, y => y, .01); b.x = x / wide; b.y = y - r * .12; b.r = r; let t = Math.atan2(p[2].y - p[5].y, (p[2].x - p[5].x) * wide); b.tilt = Math.abs(t) > 1.6 ? t - Math.PI * Math.sign(t) : t;
      const own = faces.find(f => f.a > .3 && Math.hypot((f.x - b.x) * wide, f.y - b.y) < 1.1 * Math.max(f.r, r)); b.bare = (b.bare ?? 1) + ((own || p[0].v < .3 ? 0 : 1) - (b.bare ?? 1)) * fade; if (own) { b.mood = own.mood; b.felt = own.felt && { ...own.felt }; b.felt_at = own.felt_at; } });
    heads = [...faces, ...bodies.filter(b => b.bare > .02)];
    heads.forEach(b => { let best = b.mood || 'neutral'; if (known) best = FACES.MOODS[Math.floor(b.id * 1.7 + clock / 6) % FACES.MOODS.length]; else if (b.felt) for (const m in b.felt) if (b.felt[m] > (b.felt[best] ?? 0) + ({ neutral: 0, happy: .02, sad: .14 }[m] ?? .06)) best = m;
      const pair = !known && b.a > .5 && heads.some(o => o !== b && o.a > .5 && (o.bare ?? 1) > .5 && (b.bare ?? 1) > .5 && Math.hypot((o.x - b.x) * wide, o.y - b.y) < .95 * (b.r + o.r) && Math.max(b.r, o.r) < 1.4 * Math.min(b.r, o.r)); b.close = Math.max(0, Math.min(1.5, (b.close || 0) + (pair ? dt : -dt))); if (b.close > .9 && !['angry', 'sad', 'silly'].includes(best)) best = 'love'; const go = Math.floor((clock + b.id * 3.7) / 5); if (roll(b.id * 5.3 + go) < odd) { const p = roll(b.id * 2.9 + go * 1.7), only = ['cool', 'dizzy', 'sick', 'melt', 'drunk', 'music', 'dead', 'robot'], all = p < .7 ? only : FACES.MOODS; best = all[Math.floor(roll(b.id * 7.1 + go * 2.3) * all.length)]; } // now and then a creature does what it wants
      if (!b.mood) { b.mood = best; b.pop = 0; } if (best !== b.mood) { b.wait = (b.wait || 0) + dt; if (b.wait > (best === 'sad' ? 1.2 : best === 'happy' || best === 'neutral' ? .25 : .4)) { b.mood = best; b.wait = 0; b.pop = 0; } } else b.wait = 0; b.pop = Math.min(1, (b.pop || 0) + dt / .45); }); // sad only when it lasts
  }
  const strip = document.createElement('canvas'), stc = strip.getContext('2d');
  const eyeNight = () => NIGHT.now.dark > .05 && NIGHT.now.noise + (NIGHT.now.mid < .2) > 0 ? { noise: NIGHT.now.noise, mid: NIGHT.now.mid } : null;
  function askFaces(e, src, w, h) {
    const who = bodies.filter(b => b.a > .3 && b.bare > .5 && b.pts[0].v > .3).slice(0, 3), z = 224, P = e.part = part(w, h); if (P.w < 1 || P.h < 1) who.length = 0; if (who.length) { strip.width = z * who.length; strip.height = z; }
    who.forEach((b, i) => { const s = b.r * h * 3.4; stc.save(); stc.beginPath(); stc.rect(i * z, 0, z, z); stc.clip(); stc.drawImage(src, b.x * w - s / 2, b.y * h - s / 2, s, s, i * z, 0, z, z); stc.restore(); });
    const pw = P.w * w, ph = P.h * h, k = Math.min(P === ALL_OF_IT ? 1 : 2.5, 560 / Math.min(pw, ph)); small.width = Math.round(pw * k); small.height = Math.round(ph * k); sc.drawImage(src, P.x * w, P.y * h, pw, ph, 0, 0, small.width, small.height);
    e.busy = true; e.asked = clock; e.sent = performance.now(); Promise.all([createImageBitmap(small), who.length ? createImageBitmap(strip) : null]).then(([pic, strip]) => e.worker ? e.worker.postMessage({ job: 'faces', mesh: !!want.mesh, night: eyeNight(), pic, strip, ids: who.map(b => b.id), at: clock }, strip ? [pic, strip] : [pic]) : pic.close()).catch(() => e.busy = false);
  }
  function ask(e, job, src, w, h) {
    e.busy = true; e.asked = clock; e.sent = performance.now(); const k = Math.min(1, (job === 'shapes' ? 256 : job === 'hands' && !eyeNight() ? 720 : 480) / Math.min(w, h)); small.width = Math.round(w * k); small.height = Math.round(h * k); sc.drawImage(src, 0, 0, small.width, small.height);
    createImageBitmap(small).then(pic => e.worker ? e.worker.postMessage({ job, pic, at: clock, night: eyeNight() }, [pic]) : pic.close()).catch(() => e.busy = false);
  }
  // the figures of input B: the picture that was asked about is kept, so that outline and picture always belong together
  // recognition is the hardest work for the processor. Between two looks it rests, longer on a slow machine; hands that play an instrument are followed faster
  const rest = (e, job, least) => { const r = job === 'hands' && PLAY.needs('hands') ? 2 : S.comp.see, took = Math.min(1, (e.took || 0) / 1000); return Math.max(least * [2.6, 1.6, 1][r], took * [4, 2.2, 1][r]); };
  function guests(src, w, h, t, on, tell) { const e = eyes.guests; if (!on) { guest = null; return null; } if (e.state === 'off') open(e, tell); if (e.busy && performance.now() - e.sent > 90000) fail(e, 'it stopped answering', tell);
    if (guest && guest.fresh) { const g = guest; g.fresh = false; g.pic = guestPic; return g; } if (e.worker && !e.busy && src.width > 16) { guestPic.width = w; guestPic.height = h; gpc.drawImage(src, 0, 0, w, h); ask(e, 'shapes', guestPic, w, h); } return null; }
  // the figures of one input alone, for the generated patterns; prepare() paints it and says which one it is
  function watch(src, w, h, t, on, tell, prepare) { const e = eyes.watch; if (!on) { watched = null; return null; } if (e.state === 'off') open(e, tell); if (e.busy && performance.now() - e.sent > 90000) fail(e, 'it stopped answering', tell); if (e.worker && !e.busy && performance.now() - (e.sent || 0) > rest(e, 'shapes', inPage ? .12 : .045) * 1000) { e.of = prepare(); ask(e, 'shapes', src, w, h); } return watched; }
  // the hands of one input alone, likewise
  function grip(src, w, h, t, on, tell, prepare) { const e = eyes.grip; if (!on) { gripped = null; return null; } if (e.state === 'off') open(e, tell); if (e.busy && performance.now() - e.sent > 90000) fail(e, 'it stopped answering', tell); if (e.worker && !e.busy && performance.now() - (e.sent || 0) > rest(e, 'hands', inPage ? .25 : .06) * 1000) { e.of = prepare(); ask(e, 'hands', src, w, h); } return gripped; }
  // looks at the inputs one after the other, for the arrangement that lets the machine choose between them
  function scout(c, t, tell, told) { const e = eyes.scout; if (e.state === 'off') open(e, tell); if (e.busy && performance.now() - e.sent > 90000) fail(e, 'it stopped answering', tell); if (!e.worker || e.busy || t - e.asked < (inPage ? .6 : .15)) return false; e.told = told; ask(e, 'bodies', c, c.width, c.height); return true; }
  // each frame. need: which kinds of look are wanted. known: what the test signal says about itself, or null.
  function look(src, w, h, dt, t, need, known, tell) {
    clock = t; want = need;
    if (known) { if (need.things) follow(known); if (need.bodies) followBodies(known.filter(p => p.pts)); mask = null; }
    else if (w > 16) {
      for (const job in eyes) if (need[job] && job !== 'guests') { const e = eyes[job]; if (e.state === 'off') open(e, tell); if (e.worker && !e.busy && t - e.asked > rest(e, job, inPage ? (job === 'shapes' ? .12 : .5) : job === 'shapes' ? .03 : job === 'hands' ? .025 : .08)) job === 'faces' ? askFaces(e, src, w, h) : ask(e, job, src, w, h); } if (!need.shapes) mask = null;
      for (const q of Object.values(eyes)) if (q.busy && performance.now() - q.sent > 90000) fail(q, 'it stopped answering', tell);
    }
    if (!need.hands) hands = []; if (!need.things) things.forEach(q => q.miss = 9); if (!need.bodies) bodies.forEach(q => q.miss = 9);
    const g = 1 - Math.exp(-dt / .12), gone = known ? 1 : 3, fade = 1 - Math.exp(-dt / .25);
    things.forEach(q => { q.twin = q.kind !== 'person' && things.some(o => o !== q && o.miss < gone && !o.twin && o.sure > q.sure + (q.twin ? -.08 : .015) && same(o.aim, q.aim) > .7); for (const s of 'xywh') q[s] += (q.aim[s] - q[s]) * g; q.a += ((q.miss < gone && !q.twin ? 1 : 0) - q.a) * fade; }); // two names for one thing: only the surer one shows
    things = things.filter(q => q.a > .02 || q.miss < 1); // squares wait for the next look, they never blink
    bodies.forEach(q => { let far = 0; q.pts.forEach((p, i) => { const a = q.aim[i], x = (a.x - p.x) * g, y = (a.y - p.y) * g; p.x += x; p.y += y; p.v += (a.v - p.v) * g; if (ENDS.includes(i)) far += Math.hypot(x, y); }); q.speed += (far / 5 / Math.max(dt, .01) - q.speed) * g; q.a += ((q.miss < gone ? 1 : 0) - q.a) * fade; }); bodies = bodies.filter(q => q.a > .02 || q.miss < 1); if (need.faces) moods(dt, w, h, known, need.odd || 0); else { faces = []; heads = []; }
    if (need.mesh) faces.forEach(q => { if (!q.aim.pts) return; if (!q.pts) q.pts = q.aim.pts.slice(); else for (let i = 0; i < q.pts.length; i++) q.pts[i] += (q.aim.pts[i] - q.pts[i]) * g; });
    hands.forEach(q => { const big = (Math.hypot((q.aim[0].x - q.aim[9].x) * (w / h), q.aim[0].y - q.aim[9].y) + Math.hypot((q.aim[5].x - q.aim[17].x) * (w / h), q.aim[5].y - q.aim[17].y)) / 2 || .1, soft = far => 1 - Math.exp(-dt / (.025 + .11 * Math.exp(-far * 9))); q.size = big; // a resting finger is calmed, a quick one is followed at once
      q.pts.forEach((p, i) => { const x = q.aim[i].x - p.x, y = q.aim[i].y - p.y, k = soft(Math.hypot(x * (w / h), y) / big); p.x += x * k; p.y += y * k; }); if (q.m) q.m.forEach((v, i) => q.m[i] += (q.ask[i] - v) * soft(Math.abs(q.ask[i] - v))); q.a += ((q.miss < 3 ? 1 : 0) - q.a) * fade; q.trail.push({ t, p: [4, 8, 12, 16, 20].map(i => [q.pts[i].x, q.pts[i].y]) }); while (q.trail[0].t < t - 8.2) q.trail.shift(); }); hands = hands.filter(q => q.a > .02 || q.miss < 1);
    past.push({ t, heads: heads.map(q => ({ id: q.id, x: q.x, y: q.y, r: q.r, tilt: q.tilt, a: q.a * (q.bare ?? 1), mood: q.mood, pop: q.pop, flip: q.flip })), things: things.map(q => ({ id: q.id, born: q.born, kind: q.kind, sure: q.sure, x: q.x, y: q.y, w: q.w, h: q.h, a: q.a })), bodies: bodies.map(q => ({ id: q.id, speed: q.speed, a: q.a, pts: q.pts.map(p => ({ x: p.x, y: p.y, v: p.v })) })) }); while (past.length > 1000 || past[0].t < t - 32) past.shift();
    const walk = (key, id, x, y, full, tau, far) => { let l = paths.get(key); if (!l) { paths.set(key, l = []); l.id = id; l.x = x; l.y = y; } const g = 1 - Math.exp(-dt / tau), z = l[l.length - 1]; if (Math.hypot(x - l.x, y - l.y) > .25) { l.x = x; l.y = y; } l.x += (x - l.x) * g; l.y += (y - l.y) * g; if (!z || Math.hypot(l.x - z.x, l.y - z.y) > far) l.push({ x: l.x, y: l.y, t, full }); };
    // everybody leaves a line of their feet and one of their head; the head counts where the feet can't be seen, as in a room. Hands draw when the bodies are looked for
    for (const q of folk(dt, w, h)) if (q.a > .5) { const full = q.y + q.h < .95 && q.h * h > 1.7 * q.w * w; walk(q.id + 'f', q.id, q.x + q.w / 2, Math.min(.995, q.y + q.h), full, .1, .008); walk(q.id + 'h', q.id, q.x + q.w / 2, q.y + q.h * .1, full, .3, .009); }
    if (need.bodies) for (const b of bodies) if (b.a > .4) for (const e of [15, 16]) if (b.pts[e].v > .5 && b.pts[e].y < 1) walk(b.id + 'w' + e, b.id + e, b.pts[e].x, b.pts[e].y, false, .09, .006);
    for (const [id, l] of paths) { while (l.length && l[0].t < t - 305 || l.length > 900) l.shift(); if (!l.length) paths.delete(id); }
    const n = count('person'); empty = n ? 0 : empty + dt;
  }
  // everybody in the picture as a frame. When the squares find nobody but the outline does (sitting, from above, half outside), the outline's own frame is used
  let blob = null, turned = 0, want = {}, net = null; const persons = () => things.filter(q => q.kind === 'person' && q.a > .2);
  function folk(dt) {
    const list = persons(); let x0 = 1, x1 = 0, y0 = 1, y1 = 0, n = 0; if (!list.length && mask) { const sx = Math.max(1, mask.w >> 6), sy = Math.max(1, mask.h >> 6); for (let y = 0; y < mask.h; y += sy) for (let x = 0; x < mask.w; x += sx) if (mask.data[y * mask.w + x] > 150) { n++; x0 = Math.min(x0, x / mask.w); x1 = Math.max(x1, (x + sx) / mask.w); y0 = Math.min(y0, y / mask.h); y1 = Math.max(y1, (y + sy) / mask.h); } n *= sx * sy / mask.w / mask.h; }
    if (n > .015) { if (!blob) blob = { id: nextId++, kind: 'person', x: x0, y: y0, w: x1 - x0, h: y1 - y0, a: 0 }; const g = 1 - Math.exp(-dt / .15); blob.x += (x0 - blob.x) * g; blob.y += (y0 - blob.y) * g; blob.w += (x1 - x0 - blob.w) * g; blob.h += (y1 - y0 - blob.h) * g; blob.a += (1 - blob.a) * g; return [blob]; }
    blob = null; return list;
  }
  const count = kind => things.filter(q => q.kind === kind && q.miss < 3 && q.a > .3 && q.sure > .33).length, handsUp = () => bodies.filter(b => b.miss < 3 && b.a > .4 && b.pts[15].y < b.pts[0].y && b.pts[16].y < b.pts[0].y && b.pts[15].v > .4 && b.pts[16].v > .4).length;
  const then = t => { let lo = 0, hi = past.length - 1; while (lo < hi) { const m = lo + hi >> 1; if (past[m].t < t) lo = m + 1; else hi = m; } return past[lo] || { things: [], bodies: [] }; };
  return { look, guests, watch, grip, scout, called, then, folk: () => blob ? [blob] : persons(), set scale(q) { scale = q; }, get scale() { return scale; }, count, handsUp, get empty() { return empty; }, get mask() { return mask; }, get heads() { return heads; }, get faces() { return faces; }, get hands() { return hands; }, get paths() { return paths; }, get clock() { return clock; }, get net() { return net; }, spots, BONES, ENDS, roll,
    wipe() { things = []; bodies = []; faces = []; heads = []; hands = []; past = []; paths.clear(); mask = null; empty = 0; for (const k in eyes) if (eyes[k].busy) eyes[k].skip = true; }, get things() { return things; }, get bodies() { return bodies; }, eyes };
};
// one looks at the picture, the other at a camera that only plays and isn't shown
const SEES = makeSees(), ASIDE = makeSees();
