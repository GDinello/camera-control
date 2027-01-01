// The picture engine (WebGL2). Every frame: camera picture, what is known about it (figures, movement, empty scene), memory, effects, readings,
// grade, masks; the result is the composition. present() then shows it, or the mapped output, on the canvas.
function makeEngine(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const FLOAT = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  const HALF = FLOAT ? [gl.RGBA16F, gl.HALF_FLOAT] : [gl.RGBA8, gl.UNSIGNED_BYTE], BYTE = [gl.RGBA8, gl.UNSIGNED_BYTE];
  const compile = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); return s; };
  const FULL = '#version 300 es\nout vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  const P = {}, vs = compile(gl.VERTEX_SHADER, FULL);
  const begin = (name, text, v = vs) => { const p = gl.createProgram(), f = compile(gl.FRAGMENT_SHADER, GLSL_HEAD + text); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p); P[name] = { p, f, v }; };
  const finish = name => { const q = P[name]; if (q.u) return q; if (!gl.getProgramParameter(q.p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(name + ': ' + (gl.getShaderInfoLog(q.f) || gl.getShaderInfoLog(q.v) || gl.getProgramInfoLog(q.p))); q.u = {}; for (let i = 0, n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const a = gl.getActiveUniform(q.p, i); q.u[a.name] = [gl.getUniformLocation(q.p, a.name), a.type]; } return q; };
  const EXTRA = { map: [MAP_PIXEL, MAP_VERTEX], beam: [BEAM_PIXEL, MAP_VERTEX], cover: [VEIL_PIXEL], shine: [SHINE_PIXEL], line: [LINE_PIXEL, LINE_VERTEX] }; for (const k in SHADERS) begin(k, SHADERS[k]); for (const k in EXTRA) begin(k, EXTRA[k][0], EXTRA[k][1] ? compile(gl.VERTEX_SHADER, EXTRA[k][1]) : vs); // all start to compile together; each is asked for when first needed
  const plain = gl.createVertexArray(); gl.bindVertexArray(plain);
  const smooth = (kind, mips) => { gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(kind, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(kind, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };
  function target(w, h, f, mips) {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, f[0], w, h); smooth(gl.TEXTURE_2D, mips);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { tex, fb, w, h };
  }
  const pair = (w, h, f, m) => { const a = [target(w, h, f, m), target(w, h, f, m)]; return { get now() { return a[0]; }, get old() { return a[1]; }, swap() { a.reverse(); }, all: a }; };
  function set(name, v) {
    const { p, u } = finish(name); gl.useProgram(p); let unit = 0;
    for (const k in u) {
      const [loc, type] = u[k], x = v[k];
      if (type === gl.SAMPLER_2D || type === gl.SAMPLER_2D_ARRAY) { if (!x) throw new Error('missing ' + name + '.' + k); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(type === gl.SAMPLER_2D ? gl.TEXTURE_2D : gl.TEXTURE_2D_ARRAY, x.tex || x); gl.uniform1i(loc, unit++); }
      else if (k.endsWith('[0]')) type === gl.FLOAT_VEC4 ? gl.uniform4fv(loc, x) : gl.uniform1fv(loc, x);
      else if (type === gl.FLOAT_VEC2) gl.uniform2f(loc, x[0], x[1]); else if (type === gl.FLOAT_VEC4) gl.uniform4f(loc, x[0], x[1], x[2], x[3] ?? 1);
      else { if (typeof x !== 'number' || x !== x) throw new Error('missing ' + name + '.' + k); gl.uniform1f(loc, x); }
    }
  }
  function draw(name, to, v, at) { set(name, v); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null); gl.viewport(0, 0, to ? to.w : at[0], to ? to.h : at[1]); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  const empty = (f = [gl.RGBA, gl.RGBA]) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); smooth(gl.TEXTURE_2D); gl.texImage2D(gl.TEXTURE_2D, 0, f[0], 1, 1, 0, f[1], gl.UNSIGNED_BYTE, new Uint8Array(4)); return t; };
  const upload = (tex, what, flat) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); if (flat) gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, what); if (flat) gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); };
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const raw = empty(), bus = empty(), over = empty(), shapes = empty([gl.R8, gl.RED]), guestShape = empty([gl.R8, gl.RED]), guestPic = empty(), sheets = new Map();
  const mips = z => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, z.tex); gl.generateMipmap(gl.TEXTURE_2D); };
  function paste(what, to, much = 1) { upload(over, what, true); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE); draw('paste', to, { over, much }); gl.disable(gl.BLEND); } // a painted sheet laid over a picture
  function setGuest(m, pic) { setShapes(m, guestShape); upload(guestPic, pic); M.guest = true; }
  function setShapes(m, into = shapes) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, into); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, m.w, m.h, 0, gl.RED, gl.UNSIGNED_BYTE, m.data); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); }
  function sheet(id, source, stamp) { let q = sheets.get(id); if (!q) sheets.set(id, q = { tex: empty(), stamp: null }); q.seen = M.frames; if (source && q.stamp !== stamp) { upload(q.tex, source); q.stamp = stamp; } return q.tex; }

  let B = null, W = 0, H = 0, N = 0, O = [16, 9];
  // steps and phases are counted up, never worked out from the clock: after hours a small change of a rate would race through hundreds of steps
  const M = { t: 0, steps: 0, boot: 3, was: {}, frames: 0, sceneWait: 0, decay: 1, fade: 0, press: 0, big: 0, clean: 0, sweep: 1, tick: 0, seed: 1, trust: 0 };
  function size(w, h, layers, share) { // a new picture size: everything remembered starts again
    if (B) for (const k in B) { const b = B[k]; if (b.layer) { gl.deleteTexture(b.tex); b.layer.forEach(f => gl.deleteFramebuffer(f.fb)); } else (b.all || [b]).forEach(q => { gl.deleteTexture(q.tex); gl.deleteFramebuffer(q.fb); }); }
    W = w; H = h; N = layers; const long = Math.max(w, h), s = n => [Math.max(2, Math.round(w * n / long)), Math.max(2, Math.round(h * n / long))], t = () => target(w, h, BYTE);
    B = { crop: t(), cam: t(), calm: pair(w, h, HALF), worn: t(), guest: t(), crowd: target(...s(320), HALF), peek: target(...s(320), BYTE), small: pair(...s(160), HALF), scene: pair(w, h, HALF), still: pair(...s(320), HALF), clear: pair(...s(320), HALF, true), open: target(...s(320), HALF, true), gap: target(...s(320), HALF, true), fill: target(...s(112), HALF, true), empty: t(), mask: pair(...s(320), HALF), flow: pair(...s(160), HALF), height: target(...s(480), HALF, true), lift: target(...s(480), HALF, true), near: pair(...s(240), HALF, true), stay: pair(w, h, HALF), now: t(), melt: pair(w, h, HALF), mosh: pair(w, h, BYTE), trails: pair(w, h, HALF), mixed: t(), fb: pair(w, h, HALF), a: t(), b: t(), c: t(), sort: pair(w, h, BYTE), react: pair(...s(420), HALF), heat: pair(...s(320), HALF), veil: t(), soft: pair(...s(640), BYTE, true), stack: pair(w, h, BYTE), stage: target(w, h, BYTE, true), blurred: pair(...s(640), BYTE, true), graded: t(), look: target(w, h, BYTE, true), guard: pair(1, 1, HALF), comp: target(w, h, BYTE, true), stats: target(48, 32, BYTE) };
    const hw = Math.round(w * share), hh = Math.round(h * share), tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, hw, hh, N); smooth(gl.TEXTURE_2D_ARRAY);
    B.hist = { tex, layer: Array.from({ length: N }, (_, i) => { const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, i); return { fb, w: hw, h: hh }; }) };
    Object.assign(M, { head: N - 1, have: 0, since: 1e9, boot: 3, was: {}, phase: 0, frames: 0, trust: 0, ref: 0 }); fit();
  }
  const need = [0, 0]; let whole = null;
  function output(w, h) { O = [w, h]; fit(); }
  const fit = () => { const w = Math.max(W, O[0], need[0]), h = Math.max(H, O[1], need[1]); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } };
  const wipe = b => (b.all || [b]).forEach(q => { gl.bindFramebuffer(gl.FRAMEBUFFER, q.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); });
  const NOBODY = new Float32Array(24), STILL = [0, 0, 0, 0];
  const soften = (from, to, r) => { for (const d of [[1, 0], [0, 1]]) { to.swap(); const src = d[0] ? from : to.old, step = Math.max(1, r / 5) / (d[0] ? to.now.w : to.now.h); mips(src); draw('blur', to.now, { pic: src, dir: [d[0] * step, d[1] * step], lod: Math.max(0, Math.log2(step * (d[0] ? src.w : src.h))) }); } }; // r: in pixels of the target

  // x: { src, fresh, busSrc, busFresh, dt, v (the settings), how, memory, limit, help, night, partners, hub, masks, before(sheet painter), after, flash }
  function frame(x) {
    if (gl.isContextLost() || !B) return; const { dt, v } = x, aspect = W / H; M.t = (M.t + dt) % 4096; M.frames++; const t = M.t, px = [1 / W, 1 / H], on = k => v[k] > .002, h = x.help || {}, known = x.how > .5;
    if (x.fresh) { upload(raw, x.src); draw('copy', B.crop, { pic: raw }); } if (x.busSrc && x.busFresh) upload(bus, x.busSrc);
    const L = x.night, murky = L && (L.noise > 0 || L.gain > 1.02); let pic = B.crop;
    if (murky && L.noise > 0) { if (x.fresh || !M.calmed) { B.calm.swap(); draw('calm', B.calm.now, { cam: B.crop, prev: B.calm.old, px, noise: L.noise }); } pic = B.calm.now; M.calmed = true; } else M.calmed = false;
    if (murky) draw('night', B.cam, { pic, gain: L.gain }); else draw('copy', B.cam, { pic });
    const worn = x.worn && x.worn(W, H); if (worn) paste(worn, B.cam); // expression masks sit on the camera picture itself, so every effect sees them
    if (x.fresh) { B.small.swap(); draw('small', B.small.now, { cam: B.cam, prev: B.small.old, px: [1 / B.small.now.w, 1 / B.small.now.h] }); B.still.swap(); draw('still', B.still.now, { cam: B.cam, prev: B.still.old, px: [1 / B.still.now.w, 1 / B.still.now.h], dt }); }

    // the empty scene and the figures in front of it
    M.boot -= dt; M.sceneWait += dt; const rate = .5 / 45, needFig = on('exchange') || on('frag'); M.trust = known || !x.expects ? Math.min(1, M.trust + dt / .8) : 0; const absent = v.absent * M.trust, behind = absent > .002 || needFig; if (h.lost) M.lost = true;
    if (known) { B.clear.swap(); draw('clear', B.clear.now, { mask: B.mask.now, prev: B.clear.old, aspect, dt, n: h.n || 0, 'a[0]': h.a || NOBODY }); }
    if (M.boot > 0 || rate * M.sceneWait >= .002 || known && (h.move || M.sceneWait > .1)) { B.scene.swap(); draw('scene', B.scene.now, { cam: B.cam, prev: B.scene.old, still: B.still.now, clear: B.clear.now, known: known ? 1 : 0, first: M.frames < 3 ? 1 : 0, soft: M.frames < 3 ? 1 : M.boot > 0 ? 1 - Math.exp(-M.sceneWait / .6) : 0, stepsize: rate * M.sceneWait, wait: Math.min(.5, M.sceneWait), sure: x.expects || x.how > .5 ? .5 : 1, lost: known && M.lost ? 1 : 0, hand: h.hand || 0, mirror: 0, span: [aspect, 1], warp: known && h.move || STILL }); if (known) M.lost = false; M.sceneWait = 0; }
    const small = [1 / B.mask.now.w, 1 / B.mask.now.h]; B.mask.swap(); draw('mask', B.mask.now, { cam: B.cam, scene: B.scene.now, prev: B.mask.old, shapes, fit: [1, 1], mirror: 0, how: x.how > 1.5 && (h.hand > .5 || L && L.dark > .5) ? 1 : x.how, px: small, limit: x.limit, blend: 1 - Math.exp(-dt / .07), ready: Math.min(1, Math.max(0, -M.boot * 2)) });
    if (behind) { draw('open', B.open, { cam: B.cam, mask: B.mask.now, scene: B.scene.now, clear: B.clear.now, known: known ? 1 : 0, aspect }); mips(B.open); draw('gap', B.gap, { open: B.open, scene: B.scene.now }); mips(B.gap); draw('fill', B.fill, { open: B.open, aspect }); mips(B.fill); draw('empty', B.empty, { fill: B.fill, cam: B.cam, scene: B.scene.now, open: B.open, gap: B.gap, tick: M.tock = ((M.tock || 0) + 1) % 997 }); }
    B.flow.swap(); draw('flow', B.flow.now, { small: B.small.now, prev: B.flow.old, px: [1 / B.flow.now.w, 1 / B.flow.now.h], dt: Math.max(dt, .02), fresh: x.fresh ? 1 : 0 });
    draw('height', B.height, { pic: B.cam, mask: B.mask.now, flow: B.flow.now, aspect }); mips(B.height); const near = on('contour') || on('react') || x.masks.some(m => m.kind === 14); if (near) soften(B.height, B.near, on('contour') && v['contour.of'] === 1 ? 4 : 17);

    let cam = B.cam; if (on('exchange')) { const s = x.partners(v); cam = B.worn; draw('swap', cam, { cam: B.cam, mask: B.mask.now, scene: B.empty, film: bus, kind: v['exchange.kind'], head: v['exchange.head'], n: s.n, t, much: Math.min(1, v.exchange * 1.25), aspect, filmfit: aspect, 'a[0]': s.a, 'b[0]': s.b, 'k[0]': s.k, 'what[0]': s.what }); }
    let who = B.mask.now; if (on('transfer') && M.guest) { const g = { cam, mask: who, film: guestPic, shape: guestShape, much: Math.min(1, v.transfer), look: v['transfer.look'], layer: v['transfer.layer'], size: v['transfer.size'], absent, at: [v['transfer.x'], v['transfer.y']] }; draw('guest', B.guest, { ...g, part: 0 }); draw('guest', B.crowd, { ...g, part: 1 }); cam = B.guest; who = B.crowd; } // everything after this treats them like figures of this room

    // memory
    const every = x.memory / (N - 2); M.since += dt; let writes = 0; while (M.since >= every && writes++ < 4) { M.head = (M.head + 1) % N; M.have = Math.min(N, M.have + 1); draw('keep', B.hist.layer[M.head], { cam, mask: who }); M.since -= every; } if (M.since >= every) M.since = 0;
    const got = Math.max(0, (M.have - 2) * every), slow = v.delay, reach = got * v['delay.reach'] * Math.min(1, slow * 4), speed = 1 - .93 * slow; let d1 = 0, d2 = 0, w = 1; // two reading places run through the memory slower than life, one fades in while the other fades out
    if (slow > .002 && reach > .3) { M.phase = (M.phase + dt * (1 - speed) / reach) % 1; const q = (M.phase + .5) % 1; d1 = M.phase * reach; d2 = q * reach; w = Math.sin(Math.PI * M.phase) ** 2; }
    const past = { hist: B.hist.tex, cam, mask: who, head: M.head, layers: N, have: M.have, every, since: M.since }; M.moments = w > .999 ? [[d1, 1]] : [[d1, w], [d2, 1 - w]];
    draw('now', B.now, { ...past, small: B.small.now, flow: B.flow.now, d1, d2, w, t, slices: v.slit ** 1.6 * got * .92, axis: v['slit.axis'], bands: v['slit.steps'] < 1 ? 0 : Math.round(v['slit.steps']), flip: v['slit.flip'], split: v.channel * v['channel.apart'], aspect });

    // traces
    const woke = k => { const a = on(k), r = a && !M.was[k]; M.was[k] = a; return r; };
    if (woke('hold')) { wipe(B.stay); M.press = .3; M.fade = 0; }
    if (M.was.hold) { M.press -= dt; M.fade += dt / v['hold.fade']; const press = M.press <= 0; if (press || M.fade > .006) { B.stay.swap(); draw('stay', B.stay.now, { cam, mask: who, prev: B.stay.old, press: press ? 1 : 0, fade: M.fade }); M.fade = 0; if (press) M.press = v['hold.every']; } }
    const melted = woke('melt'); if (M.was.melt) { B.melt.swap(); draw('melt', B.melt.now, { now: B.now, flow: B.flow.now, prev: B.melt.old, dt, pull: v['melt.pull'], heal: melted ? 1 : 1 - Math.exp(-dt / v['melt.heal']) }); }
    const first = woke('mosh'); M.tick = (M.tick + 1) % 997;
    if (M.was.mosh) { M.clean -= dt; if (first) { M.clean = v['mosh.every']; M.sweep = 1; } if (M.clean <= 0) { if (M.sweep >= 1) M.sweep = 0; M.clean = v['mosh.every']; } const from = M.sweep; M.sweep = Math.min(1, M.sweep + dt / 1.1); // the clean picture comes back block by block within a second, never at once
      B.mosh.swap(); draw('mosh', B.mosh.now, { now: B.now, flow: B.flow.now, prev: B.mosh.old, dt, pull: v['mosh.smear'], leak: v['mosh.leak'], heal: 0, size: Math.max(2, Math.round(v['mosh.size'] * Math.max(W, H) / 1280)), from: first ? 0 : from, to: first ? 1.01 : M.sweep >= 1 && from < 1 ? 1.01 : M.sweep, tick: M.tick }); }
    if (woke('trails')) { wipe(B.trails); M.decay = 1; }
    if (M.was.trails) { M.decay *= Math.exp(-3 * dt / v['trails.length']); const d = M.decay < .99 ? M.decay : 1; if (d < 1) M.decay = 1; B.trails.swap(); draw('trails', B.trails.now, { now: B.now, prev: B.trails.old, decay: d, look: v['trails.look'], t, dt, wind: [v['trails.side'] * .25, v['trails.rise'] * .25] }); }
    const only = who === B.crowd ? 0 : (known && d1 < .001 && !on('slit') && !on('melt') && !on('mosh') ? 1 : 0);
    draw('mix', B.mixed, { ...past, bus, now: B.now, melt: B.melt.now, mosh: B.mosh.now, trails: B.trails.now, stay: B.stay.now, scene: B.empty, clear: B.clear.now, only, d1, d2, w, amelt: on('melt') ? Math.min(1, v.melt * 1.4) : 0, amosh: on('mosh') ? v.mosh : 0, avanish: absent, edge: v['absent.edge'], atrails: on('trails') ? v.trails : 0, tlook: v['trails.look'], astay: on('hold') ? v.hold : 0, aecho: v.echo, copies: v['echo.copies'], apart: v['echo.apart'], elook: v['echo.look'], px: small, cut: v.isolate, behind: v['isolate.behind'], fill: v['isolate.fill'] });
    let now = B.mixed; const turns = [B.a, B.b, B.c]; let held = null; const to = () => turns.find(z => z !== now && z !== held), step = (name, u) => { const z = to(); draw(name, z, { pic: now, ...u }); now = z; };
    if (x.recall) { const r = x.recall(W, H); if (r) paste(r, now); }
    // heat map, then the readings that are to go through the effects
    if (woke('heat')) { wipe(B.heat); M.ref = .3; M.heatage = M.heatwait = 0; } if (on('heat') || x.masks.some(m => m.kind === 13)) { M.heatwait = (M.heatwait || 0) + dt; if (M.heatwait > .1) { B.heat.swap(); draw('heat', B.heat.now, { prev: B.heat.old, mask: who, flow: B.flow.now, dt: M.heatwait, keep: Math.exp(-M.heatwait / v['heat.memory']), of: v['heat.of'], aspect }); M.heatwait = 0; } M.heatage = (M.heatage || 0) + dt; const long = v['heat.memory']; M.ref = Math.max(.3, long * .12 * (1 - Math.exp(-M.heatage / (long * .6)))); } // the scale grows with the time measured, so the map can be read from the start
    const readings = () => { if (v['look.base'] < .999) step('base', { base: v['look.base'] }); if (on('heat')) step('heated', { heat: B.heat.now, look: v['heat.look'], much: v.heat, ref: M.ref }); if (on('contour')) { M.run = (M.run || 0) + dt * v['contour.run'] * .8; if (Math.abs(M.run) > 64) M.run %= 1; step('contour', { near: B.near.now, of: v['contour.of'], many: v['contour.many'], run: M.run, thick: v['contour.thick'] * v['look.weight'] * Math.max(W, H) / 1280, colour: v['contour.colour'], much: v.contour }); } const s = x.readings && x.readings(W, H, M.moments); if (s) paste(s, now); };
    if (v['look.order'] > .5) readings();

    // the chain: each effect takes what the one before has made, in the order that was chosen, everywhere or only in one part of the picture
    const CHAIN = {
      frag() { if (on('frag')) { M.seed = (M.seed + dt / v['frag.change']) % 997; step('frag', { ...past, now: B.now, scene: B.empty, kind: v['frag.kind'], k: v['frag.depth'], show: v.frag, seed: M.seed, aspect, n: x.hub ? x.hub.n : 0, 'a[0]': x.hub ? x.hub.a : NOBODY, hub: x.hub ? x.hub.hub : [.35, .1, .3, .8], px: small }); } },
      feed() { if (on('feed')) { const k = Math.exp(-dt / (.05 + 5 * v.feed ** 2)); B.fb.swap(); draw('feedback', B.fb.now, { pic: now, prev: M.was.feed ? B.fb.old : now, k, look: v['feed.look'], zoom: Math.exp(v['feed.zoom'] * dt * .5), turn: v['feed.turn'] * dt * .5, drift: v['feed.drift'] * dt * 2.5, slide: [v['feed.side'] * dt * .25, 0], aspect }); now = B.fb.now; } M.was.feed = on('feed'); },
      displace() { if (on('displace')) { M.dph = ((M.dph || 0) + dt * v['displace.speed'] * .5) % 512; step('displace', { height: B.height, flow: B.flow.now, bus, by: v['displace.by'], far: v['displace.far'], scale: v['displace.scale'], ph: M.dph, split: v['displace.split'], much: v.displace, aspect }); } },
      relief() { if (on('relief')) { draw('height', B.lift, { pic: now, mask: who, flow: B.flow.now, aspect }); mips(B.lift); step('relief', { height: B.lift, lines: Math.round(v['relief.lines']), rise: v['relief.height'], from: v['relief.from'], soft: v['relief.soft'], thick: v['relief.thick'] * Math.max(W, H) / 1280, ink: v['relief.ink'], much: v.relief, px }); } },
      sort() { const sorted = woke('sort'); if (on('sort')) { const q = { pic: now, mask: who, axis: v['sort.axis'], level: v['sort.level'], where: v['sort.where'], tick: M.tick, renew: 1 - Math.exp(-dt / v['sort.hold']), first: sorted ? 1 : 0 }; B.sort.swap(); draw('sort', B.sort.now, { ...q, prev: B.sort.old, parity: 0, fresh: 1 }); for (let i = 0; i < 16; i++) { B.sort.swap(); draw('sort', B.sort.now, { ...q, prev: B.sort.old, parity: (M.par = ((M.par || 0) + 1) % 2), fresh: 0 }); } const z = to(); draw('copy', z, { pic: now }); gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, v.sort); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); draw('half', z, { pic: B.sort.now, off: v['sort.axis'] < 1.5 ? [0, .5 / H] : [.5 / W, 0] }); gl.disable(gl.BLEND); now = z; } },
      react() { if (on('react') || x.masks.some(m => m.kind === 14)) { const grown = !M.was.react, [feed, kill] = [[.0545, .062], [.029, .057], [.0367, .0649], [.058, .065]][v['react.kind']]; M.was.react = true; for (let i = 0; i < 12; i++) { B.react.swap(); draw('react', B.react.now, { prev: B.react.old, height: B.height, near: B.near.now, px: [1 / B.react.now.w, 1 / B.react.now.h], feed, kill, from: v['react.from'], scale: v['react.scale'], first: grown && i === 0 ? 1 : 0, seed: i === 0 ? M.tick : -1 }); } if (on('react')) step('reacted', { react: B.react.now, look: v['react.look'], much: v.react, px: [1 / B.react.now.w, 1 / B.react.now.h] }); } else M.was.react = false; },
      lines() { if (on('lines')) step('lines', { flow: B.flow.now, span_: v['lines.length'], grain: v['lines.grain'] * Math.max(W, H) / 1280, ink: v['lines.ink'], under: v['lines.under'], much: v.lines, t, aspect, px }); },
      blocks() { if (on('blocks')) { M.steps = (M.steps + dt / Math.max(.5, v['blocks.every'])) % 4096; step('blocks', { ...past, blocks: v.blocks, size: v['blocks.size'], steps: M.steps, tint: v['blocks.tint'], old: v['blocks.old'], on: v['blocks.on'], aspect, memory: got }); } }
    };
    for (const k of x.order) { const where = v[k + '.within'] || 0, was = now; held = where > .5 && on(k) ? now : null; CHAIN[k](); if (held && now !== was) step('only', { was, mask: who, flow: B.flow.now, where, aspect }); held = null; }

    // masks: four results in the four channels of one picture: 0 composition, 1 effects, 2 input B, 3 projection
    const use = [0, 0, 0, 0]; if (x.masks.length) { B.stack.swap(); draw('stack', B.stack.now, { prev: B.stack.old, veil: B.veil, op: 0, much: 0, chan: 0, start: 1, first: 1 });
      for (const m of x.masks) { const img = m.source !== undefined ? sheet(m.id, m.source, m.stamp) : over; draw('veil', B.veil, { img, mask: who, height: B.height, heat: B.heat.now, react: B.react.now, kind: m.kind, scale: m.scale, ph: m.ph, level: m.level, soft: m.soft, angle: m.angle, stretch: m.stretch, invert: m.invert ? 1 : 0, aspect, seed: m.seed, hasimg: m.source ? 1 : 0, ref: M.ref || 1, off: m.off, imgfit: m.fit || [1, 1], place: m.place, reach: m.reach, mid: m.mid, turned: m.to === 1 || m.to === 2 ? 1 : 0 }); let veil = B.veil; if (m.feather > .5) { soften(B.veil, B.soft, m.feather * B.soft.now.w / W * Math.max(W, H) / 1280); veil = B.soft.now; }
        B.stack.swap(); draw('stack', B.stack.now, { prev: B.stack.old, veil, op: m.op, first: use[m.to] ? 0 : 1, much: m.much, chan: m.to, start: 0 }); use[m.to] = 1; } if (M.frames % 120 === 0) for (const [k, q] of sheets) if (M.frames - q.seen > 300) { gl.deleteTexture(q.tex); sheets.delete(k); } }
    M.use = use; if (use[1] || use[2]) step('within', { cam: B.cam, bus, veil: B.stack.now, usefx: use[1], useb: use[2] });
    if (v['look.order'] < .5) readings();

    // grade, masks of the composition, limiter
    draw('copy', B.stage, { pic: now }); const g = k => v[k]; if (g('lens.blur') > .001 || g('lens.glow') > .001) soften(B.stage, B.blurred, 2 + Math.max(g('lens.blur') * 34, g('lens.blur') > .001 ? 0 : 14));
    draw('grade', B.graded, { pic: B.stage, blurred: B.blurred.now, px, exposure: g('light.exposure'), brightness: g('light.brightness'), contrast: g('light.contrast'), gamma: g('light.gamma'), black: g('light.black'), white: g('light.white'), saturation: g('colour.saturation'), hue_: g('colour.hue'), temp: g('colour.temp'), tint: g('colour.tint'), invert: g('colour.invert'), sharpen: g('lens.sharpen'), blur: g('lens.blur'), glow: g('lens.glow'), glowfrom: g('lens.glowfrom'), aberration: g('lens.aberration'), vignette: g('lens.vignette'), grain: g('lens.grain'), map: g('palette.map'), amap: v.palette, repeat: Math.round(g('palette.repeat')), levels: g('palette.steps') < 1.5 ? 0 : Math.round(g('palette.steps')), akey: v.key, level: g('key.level'), soft: g('key.soft'), raster: g('key.raster'), low: g('palette.low'), high: g('palette.high'), t, aspect });
    draw('out', B.look, { pic: B.graded, veil: B.stack.now, use: use[0] }); mips(B.look); B.guard.swap(); draw('guard', B.guard.now, { pic: B.look, prev: B.guard.old, most: .5 * dt }); draw('final', B.comp, { pic: B.look, guard: B.guard.now, t, limiter: x.flash }); if (x.mips) mips(B.comp);
    stats();
  }

  // what the page knows about the picture: a small grid of movement, detail, figures and brightness, read one or two frames late so nothing has to wait
  const GRID = { w: 48, h: 32, data: new Uint8Array(48 * 32 * 4), n: 0 }; let pbo = null, sync = null;
  function stats() { if (!pbo) { pbo = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, GRID.data.length, gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); }
    if (sync) { const s = gl.clientWaitSync(sync, 0, 0); if (s === gl.TIMEOUT_EXPIRED) return; gl.deleteSync(sync); sync = null; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, GRID.data); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); GRID.n++; }
    draw('stats', B.stats, { flow: B.flow.now, mask: B.mask.now, height: B.height }); gl.bindFramebuffer(gl.FRAMEBUFFER, B.stats.fb); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.readPixels(0, 0, 48, 32, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); }

  // ---- onto the canvas: 'comp', 'output' (mapped) or 'mask' with its channel
  const mesh = gl.createVertexArray(), buffer = gl.createBuffer(); gl.bindVertexArray(mesh); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12); gl.bindVertexArray(plain);
  const strip = gl.createVertexArray(), pieces = gl.createBuffer(); gl.bindVertexArray(strip); gl.bindBuffer(gl.ARRAY_BUFFER, pieces); for (const [i, n, at] of [[2, 4, 0], [3, 2, 16]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 24, at); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(plain); let lit = null;
  function shine(lines) { const [w, h] = O; if (!lit || lit.w !== w || lit.h !== h) { if (lit) { gl.deleteTexture(lit.tex); gl.deleteFramebuffer(lit.fb); } lit = target(w, h, BYTE); } gl.bindFramebuffer(gl.FRAMEBUFFER, lit.fb); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(strip); gl.bindBuffer(gl.ARRAY_BUFFER, pieces); for (const l of lines) { set('line', { ...l.v, scale: l.scale }); gl.bufferData(gl.ARRAY_BUFFER, l.data, gl.STREAM_DRAW); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, l.n); } gl.bindVertexArray(plain); gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); }
  function present(what, surfaces, chan = 0, lines = []) {
    if (gl.isContextLost() || !B) return [0, 0, W, H]; if (what !== 'output') { draw('view', null, { pic: what === 'mask' ? B.graded : B.comp, mask: B.stack.now, show: what === 'mask' && M.use[chan] ? 1 : 0, chan }, [W, H]); return [0, canvas.height - H, W, H]; }
    const [w, h] = O; if (lines.length) shine(lines); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND);
    for (const s of surfaces) { const f = s.blend; f === 1 ? gl.blendFunc(gl.ONE, gl.ONE) : f === 2 ? gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR) : f === 3 ? gl.blendFunc(gl.DST_COLOR, gl.ZERO) : gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      set('map', { pic: s.own ? sheet(s.own.id, s.own.c, s.own.at) : [B.comp, B.cam, bus, B.comp][s.source], veil: B.stack.now, crop: s.crop, edges: s.edges, tone: s.tone, flip: s.flip, size: s.size, shape: s.shape, many: s.many, feather: s.feather, gammae: s.gamma, opacity: s.opacity, card: s.card ? 1 : 0, useveil: 0, bright: s.bright, contrast: s.contrast, multiply: f === 3 ? 1 : 0, spin: s.spin, 'pts[0]': s.pts });
      gl.bindVertexArray(mesh); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, s.mesh, gl.STREAM_DRAW); gl.drawArrays(gl.TRIANGLES, 0, s.mesh.length / 5); gl.bindVertexArray(plain); }
    if (lines.length) { gl.blendFunc(gl.ONE, gl.ONE); set('shine', { pic: lit }); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    if (M.use && M.use[3]) { gl.blendFunc(gl.ZERO, gl.SRC_COLOR); set('cover', { veil: B.stack.now }); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.disable(gl.BLEND); return [0, canvas.height - h, w, h];
  }
  // the whole picture, kept as a texture so that each projector (and the lamps) can take its part
  function snap(from) { if (!whole) { whole = { tex: gl.createTexture() }; gl.bindTexture(gl.TEXTURE_2D, whole.tex); smooth(gl.TEXTURE_2D, true); } gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, whole.tex); if (Array.isArray(from)) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGB, 0, canvas.height - from[1] - from[3], from[2], from[3], 0); } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from); gl.generateMipmap(gl.TEXTURE_2D); }
  function beam(v, [w, h]) { if (w > canvas.width || h > canvas.height) { need[0] = Math.max(need[0], w); need[1] = Math.max(need[1], h); fit(); } gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); set('beam', { ...v, pic: whole }); gl.bindVertexArray(mesh); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, v.mesh, gl.STREAM_DRAW); gl.drawArrays(gl.TRIANGLES, 0, v.mesh.length / 5); gl.bindVertexArray(plain); return [0, canvas.height - h, w, h]; }
  function peek() { if (!B) return null; const p = B.peek, data = new Uint8Array(p.w * p.h * 4); draw('peek', p, { cam: B.cam, mask: B.mask.now }); gl.readPixels(0, 0, p.w, p.h, gl.RGBA, gl.UNSIGNED_BYTE, data); return { w: p.w, h: p.h, data }; }
  return { gl, frame, present, snap, beam, peek, setShapes, setGuest, noGuest() { M.guest = false; }, size, output, grid: GRID, state: M, check: () => Object.keys(P).flatMap(k => { try { finish(k); return []; } catch (e) { return [e.message]; } }), get size_() { return [W, H]; }, get out_() { return O; }, learn() { M.boot = 3; M.lost = true; }, forget() { Object.assign(M, { have: 0, since: 1e9, boot: 3, lost: true, trust: 0, frames: 0, was: {} }); }, float: !!FLOAT };
}
