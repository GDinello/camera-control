// Phones as cameras. A phone scans the code, opens phone.html and sends its camera straight to this page (WebRTC).
// PeerJS and its public server only help the two find each other; pictures don't stay there. Everything here is off until Phones is pressed.
const PHONES = (() => {
  const MOST = 6, sheet = document.createElement('canvas'), x = sheet.getContext('2d'), dim = document.createElement('canvas'), dx = dim.getContext('2d'); dim.width = dim.height = 24; sheet.width = 1280; sheet.height = 720;
  let peer = null, id = '', list = [], open = false, tell = () => {}, changed = () => {}, tries = 0, timer = 0, now = null, was = null, k = 1, turn = 0, key = '', settle = 0, libs = null, trouble = '', form = 16 / 9;
  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('a part of the page could not be loaded')); document.head.append(s); });
  const fresh = () => 'cc-' + [...crypto.getRandomValues(new Uint8Array(16))].map(n => 'abcdefghjkmnpqrstuvwxyz23456789'[n % 31]).join('');
  const live = () => list.filter(q => q.ready && !q.away);
  const send = (q, m) => { try { if (q.conn?.open) q.conn.send(m); } catch (e) {} };
  function link() { const u = new URL('phone.html', location.href.split('#')[0]); u.search = '4'; u.hash = id; return u.href; }
  // what a phone understands as "join this Wi-Fi"; signs with a meaning of their own get a \ in front
  const wifi = (name, pass) => { const e = s => s.replace(/([\\;,:"])/g, '\\$1'); return name ? 'WIFI:T:' + (pass ? 'WPA' : 'nopass') + ';S:' + e(name) + ';' + (pass ? 'P:' + e(pass) + ';' : '') + ';' : ''; };
  function code(c, text) { qrcode.stringToBytes = s => [...new TextEncoder().encode(s)]; const q = qrcode(0, 'M'); q.addData(text || link(), 'Byte'); q.make(); const n = q.getModuleCount(), s = 8, g = c.getContext('2d'); c.width = c.height = (n + 8) * s; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000'; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (q.isDark(i, j)) g.fillRect((j + 4) * s, (i + 4) * s, s, s); }
  async function start(say, change) {
    tell = say; changed = change; if (open) return; open = true; libs = libs || Promise.all([load('phones/peerjs.min.js'), load('phones/qrcode.js'), load('phones/ways.js')]);
    try { await libs; await meet(); } catch (e) { libs = null; open = false; throw e; } if (!open) return;
    try { id = sessionStorage.getItem('camera-control-code') || ''; } catch (e) {} if (!/^cc-[a-z2-9]{16}$/.test(id)) id = fresh(); tries = 0; join();
  }
  function join() { // meet the go-between; phones already here stay here even if it goes away
    if (!open) return; try { sessionStorage.setItem('camera-control-code', id); } catch (e) {} if (peer) { const p = peer; peer = null; p.destroy(); }
    const p = peer = new Peer(id, { debug: 0, config: WAYS.config, ...(self.PEERAT || {}) }), again = () => { if (p !== peer || !open) return; clearTimeout(timer); timer = setTimeout(() => { if (p !== peer) return; if (p.destroyed) { list = list.filter(q => { if (q.call?.open) return true; q.video.srcObject = null; q.video.remove(); return false; }); join(); } else if (p.disconnected) p.reconnect(); }, Math.min(30, 2 * 2 ** tries++) * 1000); };
    p.on('open', () => { tries = 0; changed(); }); p.on('disconnected', () => { changed(); again(); });
    p.on('error', e => { if (p !== peer) return; if (e.type === 'unavailable-id') { if (tries > 4) id = fresh(); } else if (e.type === 'browser-incompatible') tell('This browser can’t receive phones.', 1); else if (/network|server|socket/.test(e.type) && !live().length) tell('The service that helps phones find this page does not answer. Trying again by itself.', 1); again(); changed(); });
    p.on('connection', c => { setTimeout(async () => { if (p !== peer || c.open || live().length || !c.peerConnection) return; trouble = await WAYS.tell(c.peerConnection); changed(); }, 9000); c.on('open', () => { trouble = ''; try { c.send({ hi: 1 }); } catch (e) {} const q = list.find(q => q.token === c.metadata?.phone); if (q) { if (q.conn !== c) send(q, { moved: 1 }); q.conn = c; told = ''; } else c.waiting = true; waiting.set(c.metadata?.phone, c); }); c.on('data', m => { const q = list.find(q => q.conn === c); if (q && m?.bye) drop(q); }); });
    p.on('call', c => { const token = String(c.metadata?.phone || c.peer).slice(0, 40); let q = list.find(q => q.token === token);
      if (!q && list.length >= MOST) { const w = waiting.get(token); try { w?.send({ no: 'full' }); } catch (e) {} c.close(); return; }
      if (!q) { const used = list.map(q => q.n); let n = 1; while (used.includes(n)) n++; const v = document.createElement('video'); v.muted = v.playsInline = v.autoplay = true; q = { token, n, video: v, ready: false, away: false, at: -1, still: 0, lost: 0 }; v.style.cssText = 'position:fixed;right:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none'; document.body.append(v); list.push(q); list.sort((a, b) => a.n - b.n); } else if (q.call && q.call !== c) { const old = q.call; q.call = null; setTimeout(() => old.close(), 400); }
      q.lost = 0; q.still = 0; q.call = c; q.conn = waiting.get(token) || q.conn; c.answer(); c.on('stream', s => { if (q.call !== c || q.video.srcObject === s) return; q.video.srcObject = s; q.video.play().catch(() => {}); }); const gone = () => { if (q.call !== c) return; q.call = null; q.away = true; q.lost = performance.now(); changed(); }; c.on('close', gone); c.on('error', gone); changed(); }); // it may come back: its place is kept for a while
  }
  const waiting = new Map(); let told = '';
  // with leave to use a camera, a browser shows its address in the home network instead of hiding it, and the two meet more easily
  async function meet() { try { const p = await navigator.permissions.query({ name: 'camera' }); if (p.state === 'granted') return; } catch (e) {} try { (await navigator.mediaDevices.getUserMedia({ video: true })).getTracks().forEach(t => t.stop()); } catch (e) {} }
  function drop(q, quiet) { if (!quiet) send(q, { bye: 1 }); list = list.filter(o => o !== q); waiting.delete(q.token); const c = q.call, d = q.conn; q.call = null; setTimeout(() => { c?.close(); d?.close(); q.video.srcObject = null; q.video.remove(); }, quiet ? 0 : 300); if (was === q) was = null; if (now === q) { now = null; } changed(); }
  function stop() { open = false; trouble = ''; clearTimeout(timer); [...list].forEach(q => drop(q)); const p = peer; peer = null; setTimeout(() => p?.destroy(), 500); now = was = null; }
  function renew() { [...list].forEach(q => drop(q)); waiting.clear(); id = fresh(); tries = 0; setTimeout(join, 400); } // the old code stops working
  function pick(q) { if (!q || q === now) return; was = now; now = q; k = was ? 0 : 1; turn = 0; }
  function put(v, X, Y, W, H) { // fills its place; a picture of a very different shape stands whole before a blurred copy of itself
    const w = v.videoWidth, h = v.videoHeight; if (!w) return; const a = w / h, b = W / H, off = Math.max(a / b, b / a), s = off < 1.6 ? Math.max(W / w, H / h) : Math.min(W / w, H / h), big = Math.max(W / w, H / h); x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip();
    if (off >= 1.6) { const al = x.globalAlpha; dx.drawImage(v, 0, 0, 24, 24); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(dim, X + (W - w * big) / 2, Y + (H - h * big) / 2, w * big, h * big); x.globalAlpha = al * .55; x.fillStyle = '#0b0709'; x.fillRect(X, Y, W, H); x.globalAlpha = al; }
    x.drawImage(v, X + (W - w * s) / 2, Y + (H - h * s) / 2, w * s, h * s); x.restore();
  }
  // how many columns: the one where the phones' pictures lose least
  function columns(n, W, H, a) { let best = 1, least = 1e9; for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c), b = (W / c) / (H / r), off = Math.max(a / b, b / a) * (1 + (r * c - n) * .15); if (off <= least + 1e-6) { least = off; best = c; } } return best; }
  const tellAll = (l, many) => { list.forEach(q => send(q, { on: (many || q === now) && l.includes(q) ? 1 : 0, n: q.n, other: !many && l.some(o => o !== q && o === now) ? 1 : 0 })); changed(); };
  // draws the phones into one picture. Gives back [something new, the scene has changed]
  function draw(dt, S, ratio) {
    const t = performance.now(), W = ratio >= 1 ? 1280 : Math.round(1280 * ratio / 2) * 2, H = ratio >= 1 ? Math.round(1280 / ratio / 2) * 2 : 1280; let fresh = false; if (sheet.width !== W || sheet.height !== H) { sheet.width = W; sheet.height = H; fresh = true; }
    for (const q of [...list]) { const v = q.video; if (v.readyState >= 2 && v.currentTime !== q.at) { q.at = v.currentTime; q.still = 0; fresh = true; if (!q.ready || q.away) { q.ready = true; q.away = false; changed(); } } else if ((q.still += dt) > 5 && !q.away && q.ready) { q.away = true; changed(); } if (q.lost ? t - q.lost > 25000 : q.still > 600) drop(q, true); } // counted while the picture runs: a hidden page is not the phone's fault
    const l = live(), n = l.length, many = S.how === 2; turn += dt; const all = l.map(q => q.n + (many || q === now ? '+' : '-')).join() + '/' + list.map(q => q.n + (q.conn?.open ? 'o' : '') + (q.away ? 'a' : '')).join(); if (!n && all !== told) { told = all; tellAll(l, many); } if (!n && list.some(q => q.ready)) return [false, false]; if (!n) now = null; // everybody is away for a moment: the last picture stays
    if (!l.includes(now)) { const next = l[0]; if (next) pick(next); } else if (S.how === 1 && n > 1 && turn > S.every) pick(l[(l.indexOf(now) + 1) % n]);
    if (k < 1) { k = Math.min(1, k + dt / 1.2); fresh = true; }
    const sign = many ? 'all' + l.map(q => q.n) : 'one' + (now?.n || 0); let cut = false; if (sign !== key) { key = sign; settle = 1.4; fresh = true; } if (settle > 0 && (settle -= dt) <= 0) cut = true;
    const say = l.map(q => q.n + (many || q === now ? '+' : '-')).join() + '/' + list.map(q => q.n + (q.conn?.open ? 'o' : '') + (q.away ? 'a' : '')).join(); if (say !== told) { told = say; tellAll(l, many); }
    if (!fresh) return [false, cut]; x.globalAlpha = 1; x.fillStyle = '#0e0909'; x.fillRect(0, 0, W, H); if (!n) return [true, cut];
    if (many) { const c = columns(n, W, H, l.reduce((s, q) => s + q.video.videoWidth / q.video.videoHeight, 0) / n), r = Math.ceil(n / c); l.forEach((q, i) => { const row = Math.floor(i / c), inRow = row === r - 1 ? n - c * (r - 1) : c, w = W / inRow; put(q.video, (i % c) * w, row * H / r, w, H / r); }); }
    else { if (was && k < 1) put(was.video, 0, 0, W, H); if (now) { x.globalAlpha = was ? k * k * (3 - 2 * k) : 1; put(now.video, 0, 0, W, H); x.globalAlpha = 1; } }
    return [true, cut];
  }
  return { start, stop, draw, pick, drop, renew, code, wifi, link, sheet, live, get list() { return list; }, get now() { return now; }, get ready() { return !!peer?.open; }, get open() { return open; }, get trouble() { return trouble; }, shape() { const l = live(), v = l.length === 1 ? l[0].video : null; if (v?.videoWidth) form = Math.max(.5, Math.min(2, v.videoWidth / v.videoHeight)); else if (l.length || !list.some(q => q.ready)) form = 16 / 9; return form; } };
})();
