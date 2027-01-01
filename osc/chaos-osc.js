#!/usr/bin/env node
// Chaos Camera, helper for OSC and lights.
// A web page cannot send or receive OSC by itself, because OSC travels over UDP. This small program stands in between, on the same computer:
//   other programs  --OSC over UDP-->  this helper  --WebSocket-->  Chaos Camera in the browser, and back.
// It needs Node.js (nodejs.org) and nothing else:   node chaos-osc.js
// It listens for OSC on port 9000 and passes on what Chaos Camera sends to 127.0.0.1:9001. Both can be changed in Chaos Camera, or here:
//   node chaos-osc.js --in 9000 --to 127.0.0.1:9001
// It also sends lamps over the network, as Art-Net (UDP 6454) or sACN (UDP 5568), once Connect is pressed under Mapping, Lights.
'use strict';
const http = require('http'), dgram = require('dgram'), crypto = require('crypto'), os = require('os');
const PORT = 9129, arg = k => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : ''; };
// only these pages may connect, so that no other website can use this door
const PAGES = [/^https:\/\/gdinello\.github\.io$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];
const port = v => Number.isInteger(+v) && +v > 1023 && +v < 65536 ? +v : 0;
let listen = port(arg('in')) || 9000, [host, to] = (arg('to') || '127.0.0.1:9001').split(':'); to = port(to) || 9001;
let udp = null, open = false; const pages = new Set(), out = dgram.createSocket('udp4'); out.on('error', e => console.log('Sending failed: ' + e.message));
const say = t => console.log(new Date().toTimeString().slice(0, 8) + '  ' + t);

function hear() { // the UDP side
  if (udp) { const old = udp; udp = null; try { old.close(); } catch (e) {} } open = false; const s = udp = dgram.createSocket('udp4');
  s.on('message', m => { if (s === udp && m.length < 60000) for (const p of pages) p.send(2, m); });
  s.on('error', e => { if (s !== udp) return; udp = null; say('Port ' + listen + ' can’t be used: ' + (e.code === 'EADDRINUSE' ? 'another program has it.' : e.message)); tell('Port ' + listen + ' is in use by another program.'); });
  s.bind(listen, () => { if (s !== udp) return; open = true; say('Listening for OSC on port ' + listen + ', sending to ' + host + ':' + to); tell(''); });
}
// ---- lamps: the page sends [1, protocol, universe high, universe low, 512 values]; they are repeated while they stay the same, and put out when the page leaves
const lamps = { on: false, host: '', all: new Map(), seq: 0, cid: crypto.randomBytes(16), end: null, page: null }, sky = dgram.createSocket('udp4'); let told = 0; sky.on('error', e => say('Lights: ' + e.message)); sky.bind(() => { try { sky.setBroadcast(true); sky.setMulticastTTL(4); } catch (e) {} });
function lit(proto, uni, d) { lamps.seq = lamps.seq % 255 + 1; let b, where, door;
  if (proto === 0) { if (uni > 32767) return; b = Buffer.alloc(18 + 512); b.write('Art-Net\0', 'latin1'); b.writeUInt16LE(0x5000, 8); b.writeUInt16BE(14, 10); b[12] = lamps.seq; b.writeUInt16LE(uni, 14); b.writeUInt16BE(512, 16); d.copy(b, 18); where = lamps.host || '255.255.255.255'; door = 6454; }
  else { if (uni < 1 || uni > 63999) return; b = Buffer.alloc(638); b.writeUInt16BE(16, 0); b.write('ASC-E1.17\0\0\0', 4, 'latin1'); b.writeUInt16BE(0x7000 | 622, 16); b.writeUInt32BE(4, 18); lamps.cid.copy(b, 22); b.writeUInt16BE(0x7000 | 600, 38); b.writeUInt32BE(2, 40); b.write('Chaos Camera', 44); b[108] = 100; b[111] = lamps.seq; b.writeUInt16BE(uni, 113); b.writeUInt16BE(0x7000 | 523, 115); b[117] = 2; b[118] = 0xa1; b.writeUInt16BE(1, 121); b.writeUInt16BE(513, 123); d.copy(b, 126); where = lamps.host || '239.255.' + (uni >> 8) + '.' + (uni & 255); door = 5568; }
  sky.send(b, door, where, e => { if (e && Date.now() - told > 10000) { told = Date.now(); say('The lights can’t be reached: ' + e.message); } }); }
function glow(b, page) { if (!lamps.on || b.length !== 516 || b[1] > 1) return; clearTimeout(lamps.end); lamps.end = null; lamps.page = page; const uni = b.readUInt16BE(2), key = b[1] + ':' + uni; if (!lamps.all.has(key) && lamps.all.size >= 64) return; const d = Buffer.from(b.subarray(4)); lamps.all.set(key, { proto: b[1], uni, d, at: Date.now() }); lit(b[1], uni, d); }
function darken() { clearTimeout(lamps.end); lamps.end = null; lamps.on = false; lamps.page = null; if (!lamps.all.size) return; for (let i = 0; i < 3; i++) for (const q of lamps.all.values()) lit(q.proto, q.uni, Buffer.alloc(512)); lamps.all.clear(); say('Lights are dark.'); }
setInterval(() => { for (const q of lamps.all.values()) if (Date.now() - q.at > 750) { q.at = Date.now(); lit(q.proto, q.uni, q.d); } }, 250);
function lights(q, page) { if (!q.on) { if (!lamps.page || lamps.page === page) darken(); return; } const h = typeof q.host === 'string' && /^[a-z0-9.-]{1,80}$/i.test(q.host) ? q.host : ''; if (h !== lamps.host) for (const o of lamps.all.values()) lit(o.proto, o.uni, Buffer.alloc(512)); lamps.host = h; if (!lamps.on) say('Lights: sending to ' + (h || 'the whole network')); lamps.on = true; lamps.page = page; clearTimeout(lamps.end); lamps.end = null; }
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { darken(); setTimeout(() => process.exit(0), 120); });
const here = () => Object.values(os.networkInterfaces()).flat().filter(i => i.family === 'IPv4' && !i.internal).map(i => i.address);
const tell = error => { for (const p of pages) p.send(1, Buffer.from(JSON.stringify({ kind: 'chaos-osc', in: listen, host, to, open, error, here: here(), lights: 1 }))); };
function asked(q) { // the page sets the ports
  const a = port(q.in) || listen, b = port(q.to) || to, h = typeof q.host === 'string' && /^[a-z0-9.-]{1,80}$/i.test(q.host) ? q.host : host; if (b !== to || h !== host) { to = b; host = h; say('Sending to ' + host + ':' + to); } if (a !== listen || !open) { listen = a; hear(); } else tell('');
}

// the WebSocket side, just enough of it
const server = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }); r.end('The OSC helper of Chaos Camera is running.\n'); });
server.on('upgrade', (q, s) => {
  const key = q.headers['sec-websocket-key'], from = q.headers.origin || ''; if (!key || !PAGES.some(p => p.test(from))) { say('Refused a connection from ' + (from || 'an unknown page')); s.end('HTTP/1.1 403 Forbidden\r\n\r\n'); return; }
  s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n'); s.setNoDelay(true);
  const page = { send(kind, b) { if (s.destroyed || s.writableLength > 1e6) return; const n = b.length, h = n < 126 ? Buffer.from([128 | kind, n]) : n < 65536 ? Buffer.from([128 | kind, 126, n >> 8, n & 255]) : null; if (h) s.write(Buffer.concat([h, b])); } }; pages.add(page); say('Chaos Camera is connected.');
  let got = Buffer.alloc(0); const gone = () => { if (pages.delete(page)) say('Chaos Camera has left.'); if (lamps.page === page) { clearTimeout(lamps.end); lamps.end = setTimeout(darken, 5000); } };
  s.on('data', d => { got = Buffer.concat([got, d]); for (;;) { if (got.length < 2) return; const kind = got[0] & 15; let n = got[1] & 127, at = 2; if (!(got[1] & 128) || n === 127 || !(got[0] & 128)) { s.destroy(); return; } if (n === 126) { if (got.length < 4) return; n = got.readUInt16BE(2); at = 4; } if (got.length < at + 4 + n) return; const mask = got.subarray(at, at + 4), b = Buffer.from(got.subarray(at + 4, at + 4 + n)); for (let i = 0; i < n; i++) b[i] ^= mask[i & 3]; got = got.subarray(at + 4 + n);
      if (kind === 8) { s.end(Buffer.from([136, 0])); return; } if (kind === 9) page.send(10, b); else if (kind === 2 && b[0] === 1) glow(b, page); else if (kind === 2) { if (!(to === listen && /^(127\.|localhost$)/.test(host))) out.send(b, to, host, () => {}); } else if (kind === 1) { try { const q = JSON.parse(b.toString()); if (q.lights) lights(q.lights, page); else asked(q); } catch (e) {} } } });
  s.on('end', () => s.destroy()); s.on('close', gone); s.on('error', gone);
});
server.on('error', e => { console.log(e.code === 'EADDRINUSE' ? 'The helper is already running in another window.' : e.message); process.exit(1); });
server.listen(PORT, '127.0.0.1', () => { console.log('\nChaos Camera, helper for OSC and lights. Leave this window open; Ctrl C ends it.\nIn Chaos Camera: Modulation, OSC, Connect.\n' + (here().length ? 'Other devices in this network reach it at ' + here().join(' or ') + '.\n' : '')); hear(); });
