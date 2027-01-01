// Phones as cameras. A phone scans the code, opens phone.html and sends its camera straight to this page (WebRTC).
// PeerJS and its public server only help the two find each other; pictures don't stay there. Everything here is off until Phones is pressed.
const PHONES = (() => {
  const MOST = 6;
  let peer = null, id = '', list = [], open = false, tell = () => {}, changed = () => {}, tries = 0, timer = 0, seen = 0, libs = null, trouble = '';
  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('a part of the page could not be loaded')); document.head.append(s); });
  const fresh = () => 'cc-' + [...crypto.getRandomValues(new Uint8Array(16))].map(n => 'abcdefghjkmnpqrstuvwxyz23456789'[n % 31]).join('');
  const note = on => { try { on ? sessionStorage.setItem('phones-open', '1') : sessionStorage.removeItem('phones-open'); } catch (e) {} }; // after a reload the phones come back by themselves
  const live = () => list.filter(q => q.ready && !q.away);
  const send = (q, m) => { try { if (q.conn?.open) q.conn.send(m); } catch (e) {} };
  function link() { const u = new URL('phone.html', location.href.split('#')[0]); u.search = '8'; u.hash = id; return u.href; }
  // what a phone understands as "join this Wi-Fi"; signs with a meaning of their own get a \ in front
  const wifi = (name, pass) => { const e = s => s.replace(/([\\;,:"])/g, '\\$1'); return name ? 'WIFI:T:' + (pass ? 'WPA' : 'nopass') + ';S:' + e(name) + ';' + (pass ? 'P:' + e(pass) + ';' : '') + ';' : ''; };
  function code(c, text) { qrcode.stringToBytes = s => [...new TextEncoder().encode(s)]; const q = qrcode(0, 'M'); q.addData(text || link(), 'Byte'); q.make(); const n = q.getModuleCount(), s = 8, g = c.getContext('2d'); c.width = c.height = (n + 8) * s; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000'; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (q.isDark(i, j)) g.fillRect((j + 4) * s, (i + 4) * s, s, s); }
  async function start(say, change) {
    tell = say; changed = change; if (open) return; open = true; note(1); libs = libs || Promise.all([load('phones/peerjs.min.js'), load('phones/qrcode.js'), load('phones/ways.js')]);
    try { await libs; await meet(); } catch (e) { libs = null; open = false; throw e; } if (!open) return;
    try { id = sessionStorage.getItem('camera-control-code') || ''; } catch (e) {} if (!/^cc-[a-z2-9]{16}$/.test(id)) id = fresh(); tries = 0; join();
  }
  function join() { // meet the go-between; phones already here stay here even if it goes away
    if (!open) return; try { sessionStorage.setItem('camera-control-code', id); } catch (e) {} if (peer) { const p = peer; peer = null; p.destroy(); }
    const p = peer = new Peer(id, { debug: 0, config: WAYS.config, ...(self.PEERAT || {}) }), again = () => { if (p !== peer || !open) return; clearTimeout(timer); timer = setTimeout(() => { if (p !== peer) return; if (p.destroyed) { list = list.filter(q => { if (q.call?.open) return true; q.video.srcObject = null; q.video.remove(); return false; }); join(); } else if (p.disconnected) p.reconnect(); }, Math.min(8, 2 * 2 ** tries++) * 1000); };
    p.on('open', () => { tries = 0; changed(); }); p.on('disconnected', () => { changed(); again(); });
    p.on('error', e => { if (p !== peer) return; if (e.type === 'unavailable-id') { if (tries > 4) id = fresh(); } else if (e.type === 'browser-incompatible') tell('This browser can’t receive phones.', 1); else if (/network|server|socket/.test(e.type) && !live().length) tell('The service that helps phones find this page does not answer. Trying again by itself.', 1); again(); changed(); });
    p.on('connection', c => { setTimeout(async () => { if (p !== peer || c.open || live().length || !c.peerConnection) return; trouble = await WAYS.tell(c.peerConnection); changed(); }, 9000); c.on('open', () => { trouble = ''; try { c.send({ hi: 1 }); } catch (e) {} const q = list.find(q => q.token === c.metadata?.phone); if (q) { if (q.conn !== c) send(q, { moved: 1 }); q.conn = c; told = ''; } else c.waiting = true; waiting.set(c.metadata?.phone, c); }); c.on('data', m => { const q = list.find(q => q.conn === c); if (q && m?.bye) drop(q); }); });
    p.on('call', c => { const token = String(c.metadata?.phone || c.peer).slice(0, 40); let q = list.find(q => q.token === token);
      if (!q && list.length >= MOST) { const w = waiting.get(token); try { w?.send({ no: 'full' }); } catch (e) {} c.close(); return; }
      if (!q) { const used = list.map(q => q.n); let n = 1; while (used.includes(n)) n++; const v = document.createElement('video'); v.muted = v.playsInline = v.autoplay = true; q = { token, n, video: v, ready: false, away: false, at: -1, still: 0, lost: 0, drawn: 0 }; if (v.requestVideoFrameCallback) { const p = q, again = () => { p.drawn++; v.requestVideoFrameCallback(again); }; v.requestVideoFrameCallback(again); } v.style.cssText = 'position:fixed;right:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none'; document.body.append(v); list.push(q); list.sort((a, b) => a.n - b.n); } else if (q.call && q.call !== c) { const old = q.call; q.call = null; setTimeout(() => old.close(), 400); }
      q.lost = 0; q.still = 0; q.call = c; q.conn = waiting.get(token) || q.conn; c.answer(); c.on('stream', s => { if (q.call !== c || q.video.srcObject === s) return; q.video.srcObject = s; q.video.play().catch(() => {}); }); const gone = () => { if (q.call !== c) return; q.call = null; q.away = true; q.lost = performance.now(); changed(); }; c.on('close', gone); c.on('error', gone); changed(); }); // it may come back: its place is kept for a while
  }
  const waiting = new Map(); let told = '';
  // with leave to use a camera, a browser shows its address in the home network instead of hiding it, and the two meet more easily
  async function meet() { try { const p = await navigator.permissions.query({ name: 'camera' }); if (p.state === 'granted') return; } catch (e) {} try { (await navigator.mediaDevices.getUserMedia({ video: true })).getTracks().forEach(t => t.stop()); } catch (e) {} }
  function drop(q, quiet) { if (!quiet) send(q, { bye: 1 }); list = list.filter(o => o !== q); waiting.delete(q.token); const c = q.call, d = q.conn; q.call = null; setTimeout(() => { c?.close(); d?.close(); q.video.srcObject = null; q.video.remove(); }, quiet ? 0 : 300); changed(); }
  function stop() { open = false; note(0); trouble = ''; clearTimeout(timer); [...list].forEach(q => drop(q)); const p = peer; peer = null; setTimeout(() => p?.destroy(), 500); }
  function renew() { [...list].forEach(q => drop(q)); waiting.clear(); id = fresh(); tries = 0; setTimeout(join, 400); } // the old code stops working
  // on(q): is this phone in the picture now? Each phone is told, and its page says so
  const tellAll = on => { list.forEach(q => send(q, { on: on(q) ? 1 : 0, n: q.n, other: 0, main: on(q) ? 0 : 1 })); };
  // how many pictures have come. The clock of a live video goes on without pictures, so it only counts where nothing else does
  const pictures = q => { const n = q.drawn + (q.video.getVideoPlaybackQuality?.().totalVideoFrames || 0); return n || q.video.currentTime; };
  function tick(on) { // each frame: who is sending, who has gone
    const t = performance.now(), gone = Math.min(1, (t - seen) / 1000); seen = t;
    for (const q of [...list]) { const v = q.video, at = pictures(q); q.news = false; if (v.readyState >= 2 && at !== q.at && !q.lost) { q.at = at; q.still = 0; q.news = true; if (!q.ready || q.away) { q.ready = true; q.away = false; changed(); } } else if ((q.still += gone) > 4 && !q.away && q.ready) { q.away = true; changed(); } if (q.lost ? t - q.lost > 25000 : q.still > 600) drop(q, true); } // counted while the picture runs: a hidden page is not the phone's fault
    const say = list.map(q => q.n + (on(q) ? 'x' : '') + (q.conn?.open ? 'o' : '') + (q.away ? 'a' : '')).join(); if (say !== told) { told = say; tellAll(on); }
  }
  return { was() { try { return !!sessionStorage.getItem('phones-open'); } catch (e) { return false; } }, start, stop, tick, drop, renew, code, wifi, link, live, get list() { return list; }, get ready() { return !!peer?.open; }, get open() { return open; }, get trouble() { return trouble; } };
})();
