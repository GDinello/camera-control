// Photo booth: counts down on the page, takes the picture with its effects, and keeps the last twelve in this page's memory.
// Nothing is saved by itself: every picture is saved or thrown away by hand. The numbers are laid over the page, so they are never in a picture.
const BOOTH = (() => {
  let going = 0, wait = 0, shots = [], want = 1, busy = false, rest = 0, seenFor = 0; const kept = [], MOST = 12;
  const ready = () => !going && !busy;
  function begin(S) { if (!ready()) return false; want = S.booth.takes ? 4 : 1; shots = []; going = want; wait = S.booth.count; return true; }
  const cancel = () => { going = 0; shots = []; };
  const grab = canvas => { const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0); return c; };
  function develop(list, paper) { // one picture, or four in a strip, with or without white paper around
    const a = list[0], tall = a.height > a.width, n = list.length, k = n > 1 ? Math.min(1, 900 / Math.max(a.width, a.height)) : 1, w = Math.round(a.width * k), h = Math.round(a.height * k), cols = n > 1 ? 2 : 1, rows = n > 1 ? 2 : 1, g = paper ? Math.round(Math.max(w, h) * .035) : n > 1 ? 6 : 0, foot = paper ? g * 2.6 : 0;
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = cols * w + (cols + (paper ? 1 : -1)) * g; c.height = Math.round(rows * h + (rows + (paper ? 1 : -1)) * g + foot); x.fillStyle = paper ? '#fbf6ee' : '#0b0709'; x.fillRect(0, 0, c.width, c.height); const o = paper ? g : 0;
    list.forEach((q, i) => x.drawImage(q, o + i % cols * (w + g), o + Math.floor(i / cols) * (h + g), w, h));
    if (paper) { x.fillStyle = '#4a3732'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${Math.round(g * 1.15)}px Syne,"Instrument Sans",sans-serif`; x.fillText(new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), c.width / 2, c.height - foot / 2 - g * .35); } return c;
  }
  // after each picture is on the screen, in the same turn, because the canvas is empty later
  function after(dt, S, canvas, hands, done) {
    rest = Math.max(0, rest - dt); if (S.booth.on && S.booth.hands && ready() && !rest) { seenFor = hands ? seenFor + dt : 0; if (seenFor > .7) { seenFor = 0; begin(S); } }
    if (!going) return; wait -= dt; if (wait > 0) return; shots.push(grab(canvas)); going--; if (going) { wait = 2.2; return; }
    busy = true; const c = develop(shots, S.booth.paper); shots = []; rest = 8; c.toBlob(b => { busy = false; if (!b) return; const q = { blob: b, url: URL.createObjectURL(b), at: new Date(), saved: false }; kept.unshift(q); while (kept.length > MOST) URL.revokeObjectURL(kept.pop().url); done(q); }, 'image/jpeg', .93);
  }
  function drop(q) { const i = kept.indexOf(q); if (i >= 0) { kept.splice(i, 1); URL.revokeObjectURL(q.url); } }
  return { begin, cancel, after, drop, kept, get number() { return going ? Math.ceil(wait) : 0; }, get part() { return wait > 0 ? 1 - (wait - Math.floor(wait)) : 1; }, get left() { return want > 1 ? going : 0; }, get going() { return !!going; } };
})();
