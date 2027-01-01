// Control without hands: signals that move settings (modulation), rules that answer to what is seen, and the sequence of states.
const CONTROL = (() => {
  const SIGNALS = { 'Time': ['Slow wave', 'Triangle', 'Steps', 'Drift', 'Random on beat'], 'Sound': ['Level', 'Bass', 'Middle', 'High', 'Onset', 'Beat phase'], 'Picture': ['People', 'Movement', 'Area covered', 'Brightness', 'Figure across', 'Figure down', 'Figure size', 'Hand height', 'Hand across'], 'Device': ['MIDI control'] }, LIST = Object.values(SIGNALS).flat(), clamp = v => Math.max(0, Math.min(1, v));
  const noise = (x, s) => { const h = n => { const v = Math.sin((n + s * 57.3) * 127.1) * 43758.5453; return v - Math.floor(v); }, i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f); return h(i) * (1 - k) + h(i + 1) * k; };
  const EXTRA = { 'mask.level': 'Masks: level', 'mask.speed': 'Masks: speed', 'map.opacity': 'Mapping: opacity' }; let changed = () => {}, midi = null, cc = {}, learning = null, lastNote = -1; const live = new Map();
  const targets = () => [...LOOK.filter(k => !PARAM[k].options && !PARAM[k].colour).map(k => [k, MODULES[PARAM[k].module].name + (PARAM[k].amount ? '' : ': ' + PARAM[k].name.toLowerCase()), MODULES[PARAM[k].module].group]), ...Object.entries(EXTRA).map(([k, n]) => [k, n, 'place'])];
  function add(to = 'echo', from = 'Slow wave') { if (S.mods.length >= 16) return; S.mods.push({ id: uid(), from, to, much: .4, rate: 8, smooth: .2, floor: 0, on: 1, cc: -1, seed: Math.floor(Math.random() * 99) }); save(); changed(); }
  function signal(m, l, dt) { const H = HEARS.state, N = SENSE.now; l.ph = ((l.ph || 0) + dt / Math.max(.1, m.rate)); if (l.ph > 1e5) l.ph = 0; const p = l.ph % 1; switch (m.from) { case 'Slow wave': return .5 - .5 * Math.cos(6.2832 * p); case 'Triangle': return 1 - Math.abs(1 - 2 * p); case 'Steps': return noise(Math.floor(l.ph * 4), m.seed); case 'Drift': return noise(l.ph * 2, m.seed); case 'Random on beat': if (H.hit || !H.on && Math.floor(l.ph) !== l.at) { l.at = Math.floor(l.ph); l.v = Math.random(); } return l.v ?? .5; case 'Level': return H.quick; case 'Bass': return Math.max(H.bass, (H.bands[0].v + H.bands[1].v) / 2); case 'Middle': return (H.bands[3].v + H.bands[4].v + H.bands[5].v) / 3; case 'High': return (H.bands[7].v + H.bands[8].v) / 2; case 'Onset': if (H.hit) l.v = 1; l.v = (l.v || 0) * Math.exp(-dt / .22); return l.v; case 'Beat phase': return H.on ? 1 - H.phase : 1 - p; case 'People': return clamp(N.people / 5); case 'Movement': return clamp(N.motion * 2.5); case 'Area covered': return clamp(N.area * 2); case 'Brightness': return clamp(N.light); case 'Figure across': return clamp(N.x); case 'Figure down': return clamp(N.y); case 'Figure size': return clamp(N.size); case 'Hand height': return clamp(N.handy); case 'Hand across': return clamp(N.handx); case 'MIDI control': return cc[m.cc] ?? 0; } return 0; }
  function tick(dt) { for (const k in MOD) delete MOD[k]; for (const m of S.mods) { const l = live.get(m.id) || { v: undefined, out: 0 }; live.set(m.id, l); const z = signal(m, l, dt), x = m.invert ? 1 - z : z, want = Math.max(0, (x - m.floor) / Math.max(.05, 1 - m.floor)); l.out += (want - l.out) * (1 - Math.exp(-dt / Math.max(.005, m.smooth * .6))); if (!m.on) continue; const p = PARAM[m.to], gate = p && !p.amount && !MODULES[p.module].fixed && !(S.set[p.module] > .002) ? 0 : 1; if (gate) MOD[m.to] = (MOD[m.to] || 0) + m.much * l.out; } }
  // does anything need the figures, the hands or the sound?
  const wants = k => S.mods.some(m => m.on && (k === 'hands' ? /^Hand/.test(m.from) : k === 'people' ? /^(People|Figure)/.test(m.from) : k === 'sound' ? SIGNALS.Sound.includes(m.from) : false)) || S.ruleOn && S.rules.some(r => r.on !== 0 && (k === 'hands' ? r.see === 'Both hands raised' : k === 'people' ? /people|Nobody|object/i.test(r.see) : k === 'sound' ? r.see === 'A sound onset' : false));
  async function openMidi() { if (!navigator.requestMIDIAccess) throw new Error('This browser has no MIDI. Chrome, Edge and Firefox on a computer do.'); midi = midi || await navigator.requestMIDIAccess(); const hook = () => { for (const i of midi.inputs.values()) i.onmidimessage = e => { const [a, b, c] = e.data, t = a & 240; if (t === 176) { cc[b] = c / 127; if (learning) { learning.cc = b; learning = null; save(); changed(); } } else if (t === 144 && c > 0) lastNote = b; }; }; hook(); midi.onstatechange = () => { hook(); changed(); }; changed(); return [...midi.inputs.values()].map(i => i.name); }

  // ---- rules: when this is seen, go to that state
  const SEE = ['At least this many people', 'Nobody', 'This object', 'Both hands raised', 'Much movement', 'Stillness', 'A sound onset'], ready = new Map(); let hold = 0;
  function rules(dt) { hold -= dt; if (!S.ruleOn) return; for (const r of S.rules) { const st = ready.get(r.id) || { t: 0, was: true }; ready.set(r.id, st); const N = SENSE.now, yes = r.see === SEE[0] ? SEES.count('person') >= (r.n || 1) : r.see === SEE[1] ? SEES.empty > 3 : r.see === SEE[2] ? SEES.count(r.what || 'dog') > 0 : r.see === SEE[3] ? SEES.handsUp() > 0 : r.see === SEE[4] ? N.motion > .22 : r.see === SEE[5] ? N.motion < .012 : HEARS.state.hit; st.t = yes ? st.t + dt : 0; const fire = r.see === SEE[6] ? yes : st.t > .8; if (fire && !st.was && hold <= 0) { const q = SEQ.find(r.go); if (q) { SEQ.go(q, r.morph ?? 4); hold = 2; } } st.was = fire; } }
  const num = (v, a, b, d) => Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : d;
  const mend = m => LIST.includes(m.from) && (PARAM[m.to] && !PARAM[m.to].options && !PARAM[m.to].colour || EXTRA[m.to]) ? { id: String(m.id || uid()).slice(0, 12), from: m.from, to: m.to, much: num(m.much, -1, 1, .4), rate: num(m.rate, .2, 120, 8), smooth: num(m.smooth, 0, 1, .2), floor: num(m.floor, 0, .9, 0), on: m.on ? 1 : 0, cc: num(m.cc, -1, 127, -1), seed: num(m.seed, 0, 99, 1), invert: m.invert ? 1 : 0 } : null;
  const mendRule = r => SEE.includes(r.see) ? { id: String(r.id || uid()).slice(0, 12), see: r.see, n: num(r.n, 1, 9, 1), what: String(r.what || 'chair').slice(0, 30), go: String(r.go || '').slice(0, 60), morph: num(r.morph, 0, 60, 4), on: r.on === 0 ? 0 : 1 } : null;
  return { SIGNALS, LIST, SEE, EXTRA, targets, mend, mendRule, add, tick, rules, wants, openMidi, learn(m) { learning = m; changed(); }, get learning() { return learning; }, get midi() { return !!midi; }, out: id => live.get(id)?.out || 0, remove(id) { S.mods = S.mods.filter(m => m.id !== id); live.delete(id); save(); changed(); }, note() { const n = lastNote; lastNote = -1; return n; }, set changed(f) { changed = f; } };
})();

// ---- states and their sequence
const SEQ = (() => {
  let left = 0, at = '', changed = () => {}, hits = 0; const st = (name, set) => ({ id: 'study:' + name, name, set });
  const STUDIES = [
    st('Chronophotography', { echo: .9, 'echo.copies': 7, 'echo.apart': .35, 'echo.look': 0, 'colour.saturation': .25, 'light.contrast': .15 }),
    st('Observation', { boxes: 1, 'boxes.look': 1, 'boxes.colour': 1, links: .8, 'links.look': 1, readout: 1, 'colour.saturation': 0, 'look.base': .7 }),
    st('Absence', { absent: 1, trails: .9, 'trails.length': 14, 'trails.look': 0 }),
    st('Slit', { slit: .8, 'slit.axis': 0, channel: .4, 'channel.apart': .1 }),
    st('Terrain', { relief: 1, 'relief.lines': 84, 'relief.height': .17, 'relief.ink': 0 }),
    st('Kinesphere', { pose: 1, 'pose.look': 2, 'pose.trail': 5, 'pose.colour': 1, 'look.base': 0 }),
    st('Isobars', { contour: 1, 'contour.many': 12, 'contour.run': .15, 'look.base': .25, 'colour.saturation': 0 }),
    st('Withheld', { mosh: 1, 'mosh.smear': 1.8, 'mosh.leak': .15, 'mosh.every': 24 }),
    st('Sediment', { hold: 1, 'hold.every': 3, 'hold.fade': 120, delay: .1 }),
    st('Growth', { react: 1, 'react.kind': 0, 'react.look': 0, 'colour.saturation': .2, 'light.contrast': .1 }),
    st('Current', { lines: 1, 'lines.ink': 0, 'lines.under': .18, 'lines.length': 1.3, 'colour.saturation': .3 }),
    st('Ordered', { sort: 1, 'sort.axis': 0, 'sort.level': .32, 'sort.hold': 4 }),
    st('Presence', { heat: 1, 'heat.memory': 120, 'look.base': .5, 'colour.saturation': 0 }),
    st('Constellation', { track: 1, 'track.many': 220, 'track.link': .6, 'track.trail': 1.2, 'look.base': .12 }),
    st('Exchange', { exchange: 1, echo: .5, 'echo.apart': .6 }),
    st('Partition', { frag: 1, 'frag.kind': 0, 'frag.depth': .45, channel: .5, 'channel.apart': .15 }),
    st('Thermal', { palette: 1, 'palette.map': 1, echo: .7, 'echo.apart': .5, 'echo.look': 1 }),
    st('Cyanotype', { palette: 1, 'palette.map': 4, isolate: .8, 'isolate.behind': 1, hold: .8, 'hold.every': 4 }),
    st('Raster', { key: 1, 'key.level': .5, 'key.raster': 1, trails: .8, 'trails.look': 3, 'trails.length': 6 }),
    st('Expression', { creature: 1, echo: .5, 'echo.apart': .7, 'echo.copies': 3 }),
    st('Night watch', { flow: 1, 'flow.look': 0, palette: .9, 'palette.map': 3, boxes: 1, 'boxes.colour': 3, 'boxes.look': 1, 'lens.grain': .35, 'lens.vignette': .5 }),
    st('Turbulence', { displace: .8, 'displace.by': 0, 'displace.far': .07, 'displace.scale': 2.4, trails: .6, 'trails.rise': .3 })
  ];
  const keepVision = m => S.seq.vision === 1 && (MODULES[m].group === 'vision' || MODULES[m].group === 'vision base');
  function go(q, seconds, by) { at = q.id; morphTo(q.set, seconds, by === 'sequence' ? keepVision : undefined); left = S.seq.every; hits = 0; changed(); }
  // a new combination, made by chance from a few rules: one or two processes, sometimes a reading and a palette
  function chance() { const some = (a, b) => a + Math.random() * (b - a), of = (...g) => { const l = Object.keys(MODULES).filter(m => g.includes(MODULES[m].group) && !MODULES[m].fixed && m !== 'recall' && m !== 'creature'); return l[Math.floor(Math.random() * l.length)]; }, set = {}, put = (m, a, b) => { set[m] = some(a, b); for (const k in MODULES[m].set) { const p = PARAM[m + '.' + k]; if (p.colour) continue; set[m + '.' + k] = p.options ? Math.floor(Math.random() * p.options.length) : clampP(m + '.' + k, p.def + (p.max - p.min) * some(-.2, .2)); } }; put(of('time', 'trace'), .5, 1); put(of('material', 'figure', 'trace'), .5, 1); if (Math.random() < .5) put(of('vision'), .7, 1); if (Math.random() < .3) put('palette', .6, 1); if (set['isolate.behind'] === 2 && !INPUTS.hasB) set['isolate.behind'] = 0; set['colour.saturation'] = Math.random() < .35 ? 0 : some(.5, 1.1); return { id: 'chance', name: 'Chance', set }; }
  const pool = () => S.seq.from === 1 && S.states.length ? S.states : S.seq.from === 2 ? [] : STUDIES;
  function next() { const l = pool(); let q; if (!l.length) q = chance(); else if (S.seq.order === 0) q = l[(l.findIndex(s => s.id === at) + 1) % l.length]; else { const o = l.filter(s => s.id !== at); q = o[Math.floor(Math.random() * o.length)] || l[0]; } if (S.seq.limit < .99) q = { ...q, set: Object.fromEntries(Object.entries(q.set).map(([k, v]) => [k, PARAM[k]?.amount && MODULES[k].group !== 'vision' ? Math.min(v, S.seq.limit) : v])) }; go(q, Math.min(S.seq.morph, S.seq.every), 'sequence'); }
  function tick(dt) { if (!S.seq.on) return; left -= dt; const every = [0, 8, 16, 32, 64][S.seq.hit]; if (every && HEARS.state.on) { if (HEARS.state.hit) hits++; if (hits >= every) next(); } else if (left <= 0) next(); }
  return { STUDIES, go, find: id => S.states.find(s => s.id === id) || STUDIES.find(s => s.id === id), next, tick, chance, get left() { return left; }, get at() { return at; }, set at(v) { at = v; }, start() { S.seq.on = 1; left = 0; changed(); }, set changed(f) { changed = f; } };
})();
