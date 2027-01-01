// The instrument itself: what happens in every frame, and what leaves it (stage, second window, recording, stills, project files).
const $ = id => document.getElementById(id), INCLAUDE = (() => { try { return self !== top || /claude/.test(location.hostname); } catch (e) { return true; } })(), SITE = 'gdinello.github.io/camera-control';
const SHAPES = [['As input A', 0], ['16:9', 16 / 9], ['4:3', 4 / 3], ['1:1', 1], ['3:4', 3 / 4], ['9:16', 9 / 16], ['21:9', 21 / 9]], SIZES = [['960', 960, 60, .5], ['1280', 1280, 80, .56], ['1920', 1920, 80, .45]];
const COMP = { size: [1280, 720], ratio: 16 / 9 };
const say = (t, bad) => { $('say').textContent = t; $('say').className = bad ? 'bad' : ''; };
const glc = document.createElement('canvas'), view = $('view'), vx = view.getContext('2d', { alpha: false }); let engine = null;
let clock = 0, before = 0, rate = 60, busy = 0, lastError = '', recorder = null, recAt = 0, tape = null, tx = null, still = null, paused = false, stageRect = [0, 0, 16, 9], mirrorOff = 0, slowFor = 0, eased = 1; // eased: the part of the chosen resolution that this device manages
let stageView = 'comp', maskChan = 0; // what the stage shows: 'comp', 'mask', 'output'

const even = n => Math.max(2, Math.round(n / 2) * 2);
function resize() { const r = COMP.ratio = SHAPES[S.comp.shape]?.[1] || Math.max(.4, Math.min(2.6, INPUTS.ratio())), [, full, layers, share] = SIZES[S.comp.quality] || SIZES[1], long = even(full * eased); COMP.size = r >= 1 ? [long, even(long / r)] : [even(long * r), long]; engine.size(...COMP.size, layers, share); engine.output(...OUT.size()); SEES.wipe(); forgetRoom(); }
function forgetRoom() { STEADY.forget(); NIGHT.forget(); TRACK.clear(); help = null; }
function newScene() { SEES.wipe(); engine.forget(); forgetRoom(); }

// ---- what the figures are to each other
const boxed = (q, to, i) => { to[i * 4] = q.x; to[i * 4 + 1] = 1 - q.y - q.h; to[i * 4 + 2] = q.w; to[i * 4 + 3] = q.h; };
let help = null; const hub = { n: 0, a: new Float32Array(24), hub: [.35, .1, .3, .8] }, worn = new Map(), dressed = { n: 0, a: new Float32Array(48), b: new Float32Array(48), k: new Float32Array(12), what: new Float32Array(12) }; let shuffled = 0, stepDt = .03;
function roomHelp(src, w, h, dt, mask, folk) { // how the camera has moved, and which of the people found have no outline
  const o = STEADY.see(src, w, h, mask, dt, folk); o.a = new Float32Array(24); o.n = 0; if (!mask) return o;
  for (const q of folk) { if (o.n > 5) break; let s = 0, n = 0; for (let j = 1; j < 12; j++) for (let i = 1; i < 12; i++) { const x = q.x + q.w * i / 12, y = q.y + q.h * j / 12; if (x < 0 || y < 0 || x >= 1 || y >= 1) continue; n++; s += mask.data[Math.floor(y * mask.h) * mask.w + Math.floor(x * mask.w)] > 90; } if (n && s / n < .15) boxed(q, o.a, o.n++); } return o; }
function around(dt) { const list = SEES.folk().slice().sort((p, q) => q.w * q.h - p.w * p.h).slice(0, 6); hub.n = list.length; list.forEach((q, i) => boxed(q, hub.a, i)); if (hub.n) for (let i = 0; i < 4; i++) hub.hub[i] += (hub.a[i] - hub.hub[i]) * (1 - Math.exp(-dt / .35)); }
function partners(v) { // who wears whom; pairs stay together until their time is up or somebody leaves
  const dt = stepDt, kind = [0, 1, 2, 3][v['exchange.kind']], list = SEES.folk().slice().sort((p, q) => q.w * q.h - p.w * p.h).slice(0, 6), now = shuffled += dt, turn = Math.floor(now / v['exchange.change']), wants = kind === 3 || list.length < 2;
  const stuff = wants ? SEES.things.filter(q => q.kind !== 'person' && q.a > .3 && q.sure > .3 && q.w * q.h > .004 && q.w * q.h < .5) : []; let n = 0;
  const put = (a, b, k, what) => { if (n > 11) return; boxed(a, dressed.a, n); boxed(b, dressed.b, n); dressed.k[n] = k * k * (3 - 2 * k); dressed.what[n++] = what; };
  for (const q of list) { let w = worn.get(q.id); if (!w) worn.set(q.id, w = { who: 0, k: 0, turn: -1, seen: 0 }); w.seen = now; const pool = stuff.length ? stuff : wants && kind !== 0 ? [] : list, him = w.who === q.id ? q : pool.find(p => p.id === w.who);
    if (him && w.turn === turn && !(him === q && pool.some(p => p !== q))) w.k = Math.min(1, w.k + dt / .8); else { w.k -= dt / .6; if (w.k <= 0 || !him) { w.k = 0; w.turn = turn; const ids = pool.map(p => p.id).filter(i => i !== q.id).sort((a, b) => a - b), all = [...ids, q.id].sort((a, b) => a - b); w.who = !ids.length ? q.id : stuff.length ? ids[(turn + list.indexOf(q)) % ids.length] : all[(all.indexOf(q.id) + 1 + turn % ids.length) % all.length]; } }
    const it = him || q; put(q, it, him ? w.k : 0, it === q ? 2 : stuff.includes(it) ? 1 : 0); if (him && stuff.includes(it)) put(it, q, w.k, 3); }
  dressed.n = n; for (const [id, w] of worn) if (now - w.seen > 5) worn.delete(id); return dressed;
}
const wants = k => S.set[k] > .004 || V[k] > .002, recallSheet = document.createElement('canvas');
const figureUsers = () => ['echo', 'transfer', 'hold', 'trails', 'absent', 'isolate', 'exchange', 'frag', 'recall', 'posture', 'contour', 'heat'].some(wants) || wants('relief') && V['relief.from'] === 1 || wants('sort') && V['sort.where'] > 0 || wants('blocks') && V['blocks.on'] > 0 || wants('react') && V['react.from'] === 0 || wants('track') && V['track.where'] === 1 || wants('feed') && V['feed.look'] === 3 || WITHIN.some(k => wants(k) && (V[k + '.within'] === 1 || V[k + '.within'] === 2)) || S.maskOn && S.masks.some(m => m.on && (m.kind === 10 || m.kind === 13 || m.kind === 14));

let brought = false, looked = 0, sureFor = 0; // a still image is looked at as well, ten times a second
function step(dt) {
  clock += dt; stepDt = dt; const [W, H] = COMP.size, heard = HEARS.hear(dt, clock, S.sound.on, { gate: S.sound.gate, sense: S.sound.sense, smooth: S.sound.smooth, follow: 1, mode: 0 });
  CONTROL.tick(dt); OSC.tick(dt); SEQ.tick(dt); CONTROL.rules(dt); runMorph(dt); glide(dt);
  const got = INPUTS.tick(dt, W, H); if (got.cut) { SEES.wipe(); engine.learn(); forgetRoom(); } const known = INPUTS.known(W, H), src = INPUTS.A;
  const sensed = wants('readout') || S.zones.some(z => !z.by) || CONTROL.wants('people'), need = { shapes: S.comp.figures !== 1 && (figureUsers() || sensed), things: ['boxes', 'links', 'crops', 'readout', 'exchange', 'frag', 'absent'].some(wants) || wants('paths') && V['paths.from'] !== 3 || sensed, bodies: wants('pose') || wants('posture') || wants('creature') || wants('paths') && V['paths.from'] === 3, hands: wants('hands') || CONTROL.wants('hands'), faces: wants('creature') || wants('mesh'), mesh: wants('mesh'), odd: V['creature.odd'] };
  const night = known || !got.any ? null : NIGHT.see(src, W, H, got.fresh ? dt : 0, S.comp.light);
  if (got.fresh || known || got.any && clock - looked > .1) { SEES.look(src, W, H, Math.min(.2, clock - looked), clock, need, known, say); looked = clock; } if (SEES.mask?.fresh) { engine.setShapes(SEES.mask); SEES.mask.fresh = false; }
  const bring = wants('transfer'); if (bring && !brought) { if (!INPUTS.hasB) { const q = INPUTS.list().find(o => !INPUTS.visible.includes(o.id)); if (q) { S.mix.b = q.id; save(); UI.all(); } else say('Transfer needs a second input as B.', 1); } engine.noGuest(); } brought = bring;
  { const g = SEES.guests(INPUTS.B, W, H, clock, bring && INPUTS.hasB, say); if (g) engine.setGuest(g, g.pic); else if (bring && !INPUTS.hasB) engine.noGuest(); }
  const own = known && figureUsers(); if (own) engine.setShapes(INPUTS.outline()); const how = own ? 1 : known || !SEES.mask ? 0 : [1, 0, 2][S.comp.figures], expects = !known && need.shapes && !SEES.mask && SEES.eyes.shapes.state !== 'failed';
  if (how > .5 && !own) { if (got.fresh || !help) help = roomHelp(src, W, H, dt, SEES.mask, SEES.things.filter(q => q.kind === 'person' && q.a > .3)); else help = { ...help, move: null, lost: false }; } else help = null;
  SENSE.tick(dt, engine.grid); if (wants('track')) TRACK.tick(dt, V['track.many'], V['track.where'] === 1, V['track.trail']); else TRACK.clear(); around(dt); ZONES.tick(dt);
  sureFor = engine.state.boot > 0 || expects ? 0 : sureFor + dt; busy = SENSE.now.raw?.n || 0; if (wants('posture')) POSTURE.keep(dt, W, H, SEES.bodies, sureFor > 1 ? engine.peek : () => null); if (wants('recall')) RECALL.remember(dt, { every: V['recall.every'] }, sureFor > 1 ? busy : 0, engine.peek);
  engine.frame({ src, fresh: got.fresh, busSrc: INPUTS.B, busFresh: got.bFresh, dt, v: V, how, expects, order: order(), memory: S.comp.memory, limit: .2, help, night, hub, partners, flash: S.comp.flash, mips: S.out.on, masks: MASKS.layers(dt, W, H),
    worn: (w, h) => OVERLAY.paint('worn', w, h, [[0, 1]], src, engine.grid), readings: (w, h, moments) => OVERLAY.paint('readings', w, h, moments, src, engine.grid),
    recall: wants('recall') || wants('posture') ? (w, h) => { const c = recallSheet, x = c.getContext('2d'); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } else x.clearRect(0, 0, w, h); const n = wants('posture') && POSTURE.paint(x, w, h, dt, SEES.bodies, { near: V['posture.near'], age: V['posture.age'], hold: V['posture.hold'], place: V['posture.place'], of: V['posture.of'], look: V['posture.look'], much: V.posture }); return (wants('recall') && RECALL.paint(x, w, h, dt, { every: V['recall.every'], many: V['recall.many'], pause: V['recall.pause'], speed: V['recall.speed'], look: V['recall.look'], much: V.recall }) || n) ? c : null; } : null });
  return got;
}
// ---- where it goes: the second window, the recording and the stills get the output; the stage gets what is being worked on
// what the audience sees can be held still or faded to black, while work goes on here
const AIR = { black: false, k: 1, hold: false, pic: null, take: false };
function air(c, w, h) { if (AIR.hold && AIR.pic) { c.globalAlpha = 1; c.drawImage(AIR.pic, 0, 0, w, h); } if (AIR.k < .999) { c.globalAlpha = 1 - AIR.k; c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.globalAlpha = 1; } }
function send() {
  AIR.k = Math.max(0, Math.min(1, AIR.k + (AIR.black ? -1 : 1) * stepDt / 1.5));
  const out = S.out.on ? 'output' : 'comp', surf = S.out.on ? OUT.surfaces() : [], lines = S.out.on ? (LINES.tick(stepDt), LINES.list(OUT.size())) : [], sinks = SCREEN.on || recorder || still, code = S.out.code && PHONES.open && PHONES.ready; let r = null;
  const size = OUT.size(); if (engine.out_[0] !== size[0] || engine.out_[1] !== size[1]) engine.output(...size);
  if (sinks || AIR.take || stageView === 'output' && S.out.on) { r = engine.present(out, surf, 0, lines); if (AIR.take) { AIR.take = false; const c = AIR.pic = document.createElement('canvas'); c.width = r[2]; c.height = r[3]; c.getContext('2d').drawImage(glc, ...r, 0, 0, r[2], r[3]); } SCREEN.show(glc, r, code, code ? UI.net() : '', air); if (recorder) { tx.drawImage(glc, ...r, 0, 0, tape.width, tape.height); } if (still) { const f = still, c = document.createElement('canvas'); still = null; c.width = r[2]; c.height = r[3]; c.getContext('2d').drawImage(glc, ...r, 0, 0, r[2], r[3]); c.toBlob(f, 'image/png'); } }
  const full = document.body.classList.contains('full'), want = full ? out : stageView === 'output' ? out : stageView; if (!r || want !== out) r = engine.present(want, surf, maskChan, lines);
  if (view.width !== r[2] || view.height !== r[3]) { view.width = r[2]; view.height = r[3]; UI.fit(); } vx.drawImage(glc, ...r, 0, 0, r[2], r[3]); if (full) air(vx, r[2], r[3]); stageRect = r;
  const box = $('stagecodes'); if (box.hidden === !!code) box.hidden = !code; if (code && box.made !== PHONES.link() + UI.net()) { box.made = PHONES.link() + UI.net(); twoCodes(box, UI.net()); }
}
// below 20 pictures a second for six seconds, the picture is worked out smaller. Never while recording, and never back up by itself, so that nothing swings
function ease(gap) {
  if (!S.comp.auto || self.NOAUTO || document.hidden || gap > 3000 || recorder || Math.max(...COMP.size) <= 480) { slowFor = 0; return; }
  slowFor = gap > 50 ? slowFor + Math.min(gap, 500) : Math.max(0, slowFor - gap * 2); if (slowFor < 6000) return; slowFor = -6000; eased = Math.max(480 / SIZES[S.comp.quality][1], eased * .75); resize(); UI.all(); say('The picture is now worked out at ' + Math.max(...COMP.size) + ' pixels, to stay fluid on this device.');
}
function picture(now) {
  const gap = now - before; if (gap < 15) return; before = now; if (!engine || engine.gl.isContextLost()) return; rate += (1000 / Math.max(1, gap) - rate) * .05; if (paused) return; ease(gap);
  try { step(Math.min(.12, gap / 1000)); send(); if (lastError) { lastError = ''; } } catch (e) { if (lastError !== e.message) { lastError = e.message; console.error(e); say('Error in the picture: ' + e.message, 1); } }
  if (S.comp.shape === 0 && !recorder && Math.abs(Math.max(.4, Math.min(2.6, INPUTS.ratio())) - COMP.ratio) > .02) resize(); UI.tick();
}
function loop(now) { requestAnimationFrame(loop); picture(now); }
function loop2() { if (!SCREEN.on) { loop2.on = false; return; } try { SCREEN.win.requestAnimationFrame(loop2); } catch (e) { loop2.on = false; return; } if (performance.now() - before > 60) picture(performance.now()); } // the second window keeps the picture going when it covers this one

// ---- files
const stamp = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + ' ' + z(d.getHours()) + '.' + z(d.getMinutes()) + '.' + z(d.getSeconds()); };
async function keepFile(blob, name) { const f = new File([blob], name, { type: blob.type }); if (/iPhone|iPad|Android/.test(navigator.userAgent) && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } } const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); say('Saved: ' + name); }
function takeStill() { still = b => b && keepFile(b, 'Chaos Camera ' + stamp() + '.png'); }
function record() {
  if (recorder) { recorder.stop(); return; } const type = self.MediaRecorder && ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)); tape = document.createElement('canvas'); if (!type || !tape.captureStream) { say('This browser can’t record. Chrome, Edge and Safari can.', 1); return; }
  [tape.width, tape.height] = S.out.on ? OUT.size() : COMP.size; tx = tape.getContext('2d', { alpha: false }); tx.fillRect(0, 0, 2, 2); const parts = [], flow = tape.captureStream(30); let r; try { r = new MediaRecorder(flow, { mimeType: type, videoBitsPerSecond: [6e6, 12e6, 24e6][S.comp.quality] }); } catch (e) { say('The recording did not start.', 1); return; }
  r.ondataavailable = e => e.data.size && parts.push(e.data); r.onerror = () => say('The recording broke off.', 1); r.onstop = () => { recorder = null; flow.getTracks().forEach(t => t.stop()); UI.face(); if (parts.length) keepFile(new Blob(parts, { type: type.split(';')[0] }), 'Chaos Camera ' + stamp() + (type.includes('mp4') ? '.mp4' : '.webm')); }; r.start(1000); recorder = r; recAt = performance.now(); UI.face();
}
function saveProject() { const b = new Blob([JSON.stringify({ kind: 'chaos-camera-project', ...project(true), last: {}, inputs: S.inputs.filter(q => /^(camera|test|film|image)$/.test(q.kind) || q.kind === 'copy' && /^(camera|test|film|image)$/.test(INPUTS.get(q.of)?.kind)) }, null, 1)], { type: 'application/json' }); keepFile(b, 'Chaos Camera ' + stamp() + '.json'); }
const tidy = s => { s.masks = s.masks.map(MASKS.mend).slice(0, 12); s.surfaces = s.surfaces.slice(0, 16).map(q => OUT.mend({ id: uid(), name: 'Surface', on: 1, input: '', source: 0, shape: 0, flipx: 0, flipy: 0, spin: 0, blend: 0, ...q, name: String(q.name || 'Surface').slice(0, 30) })); if (!/^[a-z0-9.-]{1,80}$/i.test(s.osc.host)) s.osc.host = '127.0.0.1'; s.zones = s.zones.map(ZONES.mend).slice(0, 12); s.mods = s.mods.map(CONTROL.mend).filter(Boolean).slice(0, 16); s.rules = s.rules.map(CONTROL.mendRule).filter(Boolean).slice(0, 12); s.inputs = s.inputs.filter(q => INPUTS.KINDS[q.kind]).map(q => ({ id: String(q.id || uid()).slice(0, 12), kind: q.kind, name: String(q.name || '').slice(0, 40), device: typeof q.device === 'string' ? q.device : '', face: q.face === 'user' ? 'user' : undefined, mirror: q.mirror ? 1 : 0, turn: (q.turn | 0) & 3, zoom: clampN(q.zoom, .2, 6, 1), x: clampN(q.x, -1, 1, 0), y: clampN(q.y, -1, 1, 0), whole: q.whole ? 1 : 0, delay: clampN(q.delay, 0, INPUTS.LATE, 0), speed: clampN(q.speed, .1, 3, 1), ...(q.kind === 'copy' ? { of: String(q.of || '') } : {}) })).slice(0, 12); return s; }, clampN = (v, a, b, d) => Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : d;
async function openProject(file) { try { const q = JSON.parse(await file.text()); if (q.kind !== 'chaos-camera-project') throw new Error('this is not a Chaos Camera project'); const keep = S.inputs; for (const i of keep) if (i.kind === 'camera' || i.kind === 'test') INPUTS.remove(i.id); const rest = S.inputs; CONTROL.silence(); const osc = S.osc; S = tidy(adopt(q)); S.osc = osc; S.inputs.push(...rest.filter(q => !S.inputs.some(o => o.id === q.id))); morph = null; MASKS.wipe(); OUT.wipe(); resize(); await INPUTS.restore(true); save(); UI.all(); say('Project opened: ' + file.name); } catch (e) { say(e instanceof SyntaxError ? 'This file is not a project of Chaos Camera.' : 'This project could not be opened: ' + e.message, 1); } }
function files(list, tab) { for (const f of list) { if (/json$/i.test(f.name) || f.type === 'application/json') openProject(f); else if (/^(image|video)\//.test(f.type)) { const m = MASKS.cur; if (tab === 'mask') MASKS.file(m && m.kind === 8 ? m : MASKS.add(8), f).then(UI.all, () => say('This file can’t be used as a mask.', 1)); else { const q = INPUTS.film(f); S.mix.a = q.id; UI.all(); } } else say('This kind of file can’t be used: ' + f.name, 1); } }

// ---- full screen, staying awake
let lock = null; async function awake() { const need = S.seq.on || SCREEN.on || PHONES.open || recorder || INPUTS.list().length > 0; try { if (need && !lock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.onrelease = () => lock = null; } else if (!need && lock) { await lock.release(); lock = null; } } catch (e) {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { awake(); for (const l of INPUTS.live.values()) l.el?.play?.().catch(() => {}); } });
async function full(on) { document.body.classList.toggle('full', on); try { if (on) await document.documentElement.requestFullscreen?.(); else if (document.fullscreenElement) await document.exitFullscreen(); } catch (e) {} idle(); UI.fit(); }
addEventListener('beforeunload', e => { if (SCREEN.on || recorder) e.preventDefault(); }); // a reload by mistake would interrupt the show or lose the recording
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) { document.body.classList.remove('full'); UI.fit(); } }); let idler; function idle() { document.body.classList.remove('idle'); clearTimeout(idler); if (document.body.classList.contains('full')) idler = setTimeout(() => document.body.classList.add('idle'), 2200); } ['pointermove', 'pointerdown', 'keydown'].forEach(n => addEventListener(n, idle));

function start() {
  let q = null; try { q = JSON.parse(localStorage.getItem(KEPT)); } catch (e) {} S = tidy(adopt(q)); const old = snapshot(); for (const k of LOOK) S.set[k] = PARAM[k].def; UI.last = Object.keys(old).length ? old : null; // opens without any effect; the look of the last session is one press away
  engine = makeEngine(glc); if (!engine) { $('nogl').hidden = false; UI.start(); return; } resize(); MASKS.wipe(); OUT.wipe(); UI.start(); INPUTS.restore(); if (S.osc.on) OSC.open(); KEEP.tidy(new Set([...S.inputs.map(q => q.id), ...S.masks.map(m => 'm' + m.id)])); glc.addEventListener('webglcontextlost', e => { e.preventDefault(); say('The graphics processor was interrupted. Reloading.', 1); setTimeout(() => location.reload(), 1500); }); if (!self.noAuto) requestAnimationFrame(loop);
}
