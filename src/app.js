// Settings, tiles, scenes, party mode, camera, recording. The pictures themselves are made in engine.js.
const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sec = v => v < 10 ? v.toFixed(1) + ' s' : v < 90 ? Math.round(v) + ' s' : (v / 60).toFixed(1) + ' min', pct = v => Math.round(v * 100) + ' %', sign = v => (v > 0 ? '+' : '') + Math.round(v * 100);
const R = (label, min, max, def, show, curve = 1) => ({ label, min, max, def, show, curve }), C = (label, names, def = 0) => ({ label, names, def });
const INOUT = ['On top', 'In the glitch'], WHERE = ['Everything', 'People', 'Surroundings'];
// The twelve effects. Every setting is a slider (R) or a choice (C).
const crazily = v => v < .01 ? 'serious' : v > .99 ? 'crazy' : Math.round(v * 100) + ' % crazy';
const FX = {
  slow: { name: 'Slow', group: 'time', tip: 'Time runs slower than life. Two moments melt into each other, so it can go on for ever.', set: { reach: R('How far back', .1, 1, .8, pct) } },
  slices: { name: 'Slices', group: 'time', tip: 'Each part of the picture shows another moment. Walking people stretch and bend.', set: { shape: C('Across', ['Columns', 'Rows', 'Centre', 'Light', 'Turning']), bands: R('Bands', 0, 24, 0, v => v < 1 ? 'smooth' : Math.round(v)), flip: C('Start', ['One side', 'Other side']) } },
  echoes: { name: 'Echoes', group: 'time', tip: 'Copies of the people follow them, like one photograph taken many times.', set: { copies: R('Copies', 1, 8, 5, v => Math.round(v)), apart: R('Apart', .15, 3, .6, sec, 2), look: C('Look', ['As they are', 'Light', 'Shadow', 'Colours']) } },
  stay: { name: 'Stay', group: 'time', tip: 'Now and then a passer-by is left standing in the picture. Slowly a crowd gathers.', set: { every: R('One every', .5, 30, 4, sec, 2), fade: R('Gone after', 5, 600, 60, sec, 3) } },
  trails: { name: 'Trails', group: 'traces', tip: 'People paint the picture as they walk.', set: { length: R('Length', 1, 120, 12, sec, 3), look: C('Colour', ['Their own', 'Rainbow', 'Fire', 'Shadow']), side: R('Wind sideways', -1, 1, 0, sign), rise: R('Wind up', -1, 1, 0, sign) } },
  feedback: { name: 'Feedback', group: 'traces', tip: 'The picture films itself, again and again.', set: { look: C('Look', ['Echo', 'Light', 'Shadow', 'People']), zoom: R('Zoom', -1, 1, .3, sign), turn: R('Turn', -1, 1, 0, sign), side: R('Slide', -1, 1, 0, sign), drift: R('Colour drift', 0, 1, .2, pct) } },
  melt: { name: 'Melt', group: 'traces', tip: 'Whoever moves drags the picture along with them.', set: { pull: R('Pull', .3, 4, 1.6, v => 'x ' + v.toFixed(1)), heal: R('Heals in', .5, 40, 8, sec, 2) } },
  vanish: { name: 'Vanish', group: 'traces', tip: 'People disappear and only what they leave behind can be seen. Best together with Trails, Echoes or Stay.', set: { edge: R('Outline', 0, 1, 0, pct) } },
  split: { name: 'Colour delay', group: 'colour', tip: 'Red, green and blue come from different moments. What stands still stays normal.', set: { apart: R('Apart', .04, 2, .3, sec, 2) } },
  mosh: { name: 'Datamosh', group: 'traces', tip: 'The picture stays, but the movement goes on: people push the old picture around in blocks, until a clean one comes back.', set: { smear: R('Smear', .5, 5, 1.8, v => 'x ' + v.toFixed(1)), leak: R('New picture leaks in', 0, 1, .3, pct), size: R('Blocks', 6, 80, 20, v => Math.round(v), 1.6), on: C('Clean picture', ['By time', 'Every 8 hits', 'Every 32 hits']), every: R('Clean every', 2, 120, 12, sec, 2) } },
  acid: { name: 'Acid', group: 'colour', tip: 'Light and dark turn into slowly flowing colours.', set: { colours: C('Colours', ['Rainbow', 'Heat', 'Poison', 'Burnt film']), bands: R('Bands', .6, 6, 1.6, v => v.toFixed(1)), flow: R('Flow', 0, 1, .3, pct), on: C('On', WHERE) } },
  blocks: { name: 'Blocks', group: 'colour', tip: 'Databender’s broken blocks, changing one by one.', set: { size: R('Size', 0, 1, .45, pct), every: R('Change every', 1, 20, 4, sec, 2), tint: R('Colour damage', 0, 1, .5, pct), old: R('From the past', 0, 1, .4, pct), on: C('On', WHERE) } },
  pulse: { name: 'Pulse', group: 'colour', tip: 'The picture burns into the dark and blows out into light, as slowly as breathing. It never flashes.', set: { breath: R('One breath', 4, 60, 12, sec, 2) } },
  ripples: { name: 'Ripples', group: 'shape', tip: 'The picture is water, and whoever moves makes waves in it.', set: { calm: R('Calm again in', 1, 30, 7, sec, 2), shine: R('Shine', 0, 1, .5, pct) } },
  mirrors: { name: 'Mirrors', group: 'shape', tip: 'A kaleidoscope made of the street.', set: { kind: C('Kind', ['Star', 'Two halves', 'Tiles']), pieces: R('Pieces', 2, 10, 3, v => Math.round(v)), turn: R('Turn', -1, 1, .1, sign), near: R('Closer', .5, 3, .9, v => 'x ' + v.toFixed(1)) } },
  drawn: { name: 'Drawn', group: 'shape', tip: 'Only the outlines, as if somebody drew the street by hand.', set: { look: C('With', ['Ink', 'Neon', 'Chalk']), thick: R('Thickness', .6, 4, 1.4, v => v.toFixed(1)), on: C('On', WHERE) } },
  dots: { name: 'Dots', group: 'shape', tip: 'Printed like an old newspaper, or shown on a wall of light bulbs.', set: { look: C('Look', ['Black print', 'Colour print', 'Light bulbs']), size: R('Size', 0, 1, .4, pct), on: C('On', WHERE) } },
  squares: { name: 'Squares', group: 'vision', tip: 'The machine looks for people and 79 other kinds of thing, such as dogs, bicycles, bags and bottles, and writes down what it believes it sees. It can’t tell who somebody is.', set: { crazy: R('Names', 0, 1, .5, crazily), percent: C('How sure', ['Hide', 'Show'], 1), look: C('Look', ['Squares', 'Corners', 'Filled']), colour: C('Colour', ['By kind', 'White', 'Green', 'Red']), sure: R('Only when sure', .2, .9, .35, pct), every: R('A new name after', 3, 60, 10, sec, 1.6), place: C('Where', INOUT) } },
  bodies: { name: 'Bodies', group: 'vision', tip: 'Draws the bones of everybody it finds.', set: { look: C('Look', ['Bones', 'Dots', 'Ribbons', 'Stick figures only']), trail: R('Leaves a trail', 0, 12, 1.5, sec, 1.6), colour: C('Colour', ['Each their own', 'White', 'By speed']), place: C('Where', INOUT) } },
  cutouts: { name: 'Cut-outs', group: 'vision', tip: 'Cuts the people out of the picture and puts them somewhere else.', set: { behind: C('Behind them', ['Black', 'White', 'Slow colours', 'Six seconds ago']), fill: C('People', ['As they are', 'White', 'Colours', 'Shadows']) } },
  crowd: { name: 'Crowd', group: 'vision', tip: 'The more people it sees, the stronger every other effect. An empty street rests.', set: { full: R('Full strength at', 1, 15, 4, v => Math.round(v) + (Math.round(v) === 1 ? ' person' : ' people')) } },
  threads: { name: 'Threads', group: 'vision', tip: 'Ties people together while they are near each other.', set: { who: C('Between', ['People', 'Everything']), look: C('Look', ['Lines', 'Loose strings', 'Distances']), far: R('Reaches', .1, 1.2, .5, pct), place: C('Where', INOUT) } },
  paths: { name: 'Paths', group: 'vision', tip: 'Draws the way everybody moved: their feet, their head when the feet can’t be seen, or their hands like a pen of light.', set: { from: C('Follows', ['By itself', 'Feet', 'Head', 'Hands']), keep: R('Stays for', 3, 300, 40, sec, 2.5), wide: R('Width', 0, 1, .4, pct), look: C('Look', ['Lines', 'Footsteps']), place: C('Where', INOUT) } },
  closeups: { name: 'Close-ups', group: 'vision', tip: 'A wall of little screens, one for everybody in the picture, like in a control room.', set: { crazy: R('Names', 0, 1, .5, crazily), every: R('A new name after', 3, 60, 10, sec, 1.6), many: R('At most', 1, 6, 4, v => Math.round(v)), look: C('Shows', ['The whole figure', 'The upper part']), what: C('Of', ['People', 'Everything']), place2: C('Side', ['One side', 'Other side']), place: C('Where', INOUT) } },
  swap: { name: 'Body swap', group: 'vision', tip: 'People wear each other. Somebody alone swaps with a thing in the room, such as the couch, or stands on their own head.', set: { kind: C('They wear', ['Each other', 'The empty room', 'A film', 'Things in the room']), head: C('Their own head', ['Swap it too', 'Keep it']), change: R('New partners every', 5, 120, 20, sec, 1.6) } },
  masks: { name: 'Masks', group: 'vision', tip: 'Everybody becomes a creature that makes the face they make: smile, laugh, frown, shout, wink, kiss, look up, press your lips, close your eyes. Two heads together fall in love. A costume, not a protection: it can miss somebody.', set: { size: R('Size', .6, 2.5, 1.1, v => 'x ' + v.toFixed(1)), weird: R('How weird', 0, 1, .75, pct), odd: R('Does what it wants', 0, 1, .25, pct), every: R('A new creature every', 5, 180, 30, sec, 1.8) } }
};
const GROUPS = { time: 'Time', traces: 'Traces', colour: 'Colour', shape: 'Shape', vision: 'Machine vision' }, KEYS = Object.keys(FX);
const ALL = []; for (const k of KEYS) for (const s in FX[k].set) ALL.push([k, s, k + '.' + s, FX[k].set[s]]);
const scene = (name, amt, set = {}) => ({ name, amt, set });
// Giovanni's choice: these stay out of the presets, Party and Surprise me, and a few may only be a hint there
const LEFT_OUT = ['feedback', 'dots', 'pulse', 'ripples', 'mirrors'], HINT = { blocks: .06, slow: .12 }, RENAMED = { Tunnel: 'Time tunnel', 'Broken block': 'Broken time', 'Wet street': 'Wet paint', 'Rose window': 'See-through', 'Old paper': 'Chalk street' };
const SCENES = [
  scene('Ghost walk', { echoes: .9, slow: .1 }, { 'echoes.copies': 6, 'echoes.apart': .5 }),
  scene('Only traces', { vanish: 1, trails: 1 }, { 'trails.look': 1, 'trails.length': 9, 'trails.rise': .12 }),
  scene('Time river', { slices: .5, split: .6 }, { 'slices.shape': 1, 'split.apart': .12 }),
  scene('Late colours', { split: 1, trails: .35 }, { 'split.apart': .4, 'trails.length': 5 }),
  scene('The crowd', { stay: 1, slow: .1 }, { 'stay.every': 2.5, 'stay.fade': 90 }),
  scene('Time tunnel', { slices: .75, split: .5 }, { 'slices.shape': 2, 'split.apart': .2 }),
  scene('Street melts', { melt: .7, blocks: .04 }, { 'melt.pull': 1.8, 'melt.heal': 6, 'blocks.on': 1 }),
  scene('Fire people', { trails: 1, acid: .85 }, { 'trails.look': 2, 'trails.length': 7, 'trails.rise': .3, 'acid.colours': 1, 'acid.on': 1 }),
  scene('Broken time', { slices: .6, split: .8, blocks: .04 }, { 'slices.bands': 14, 'split.apart': .25, 'blocks.old': .7, 'blocks.size': .5 }),
  scene('Poison garden', { acid: .8, echoes: .9 }, { 'acid.colours': 2, 'acid.on': 2, 'acid.bands': 2.2, 'echoes.look': 3, 'echoes.apart': .7 }),
  scene('Machine eyes', { squares: 1, split: .9, echoes: .5 }, { 'squares.crazy': .5, 'split.apart': .25, 'echoes.look': 3, 'echoes.apart': .4 }),
  scene('Wet paint', { melt: .9, trails: .7 }, { 'melt.pull': 2.2, 'melt.heal': 12, 'trails.length': 8, 'trails.rise': -.15 }),
  scene('See-through', { swap: 1, trails: .8 }, { 'swap.kind': 1, 'trails.look': 1, 'trails.length': 6 }),
  scene('Neon people', { drawn: 1, echoes: .8 }, { 'drawn.look': 1, 'drawn.thick': 1.8, 'echoes.apart': .4 }),
  scene('Bone dance', { bodies: 1, cutouts: 1 }, { 'bodies.trail': 4, 'cutouts.fill': 3 }),
  scene('Control room', { closeups: 1, squares: .9, paths: .8 }, { 'squares.look': 1, 'squares.colour': 2 }),
  scene('All connected', { threads: 1, echoes: .6, masks: 1 }, { 'threads.look': 1, 'echoes.look': 2 }),
  scene('Paper people', { cutouts: 1, echoes: 1, masks: 1 }, { 'cutouts.behind': 2, 'cutouts.fill': 1, 'echoes.look': 3, 'echoes.apart': .5 }),
  scene('Ribbon street', { bodies: 1, vanish: .8 }, { 'bodies.look': 2, 'bodies.trail': 6 }),
  scene('Strangers', { swap: 1, echoes: .5, slow: .08 }, { 'echoes.apart': .6 }),
  scene('Chalk street', { drawn: 1, stay: .8 }, { 'drawn.look': 2, 'drawn.thick': 1.6, 'stay.every': 3, 'stay.fade': 40 }),
  scene('Lost signal', { mosh: .9 }, {}),
  scene('Moshed strangers', { mosh: .8, swap: 1 }, { 'mosh.smear': 2.2, 'mosh.every': 9 })
];
const HITS = [0, 8, 16, 32, 64, 128];
const MASTER = { night: C('Low light', ['Leave it dark', 'Brighter by itself', 'Much brighter'], 1), strength: R('Strength', 0, 2, 1, v => 'x ' + v.toFixed(1)), memory: R('Memory', 3, 30, 8, sec, 1.6), sense: R('Finds people', 0, 1, .55, pct), forget: R('Forgets what stands still', 8, 300, 45, sec, 2), by: C('Finds people by', ['Movement', 'Recognition', 'Both'], 2) };
const MUSIC = { much: R('How much', 0, 1, .6, pct), drop: C('The drop', ['Nothing special', 'Calms down, then bursts'], 1), jobs: C('Instruments', ['All do the same', 'Each has its own job'], 1), crown: C('Best dancer', ['Nothing', 'Spotlight and crown'], 1), people: C('People', ['Stay as they are', 'One move', 'Two moves at once'], 1), turns: C('Next move after', ['4 hits', '8 hits', '16 hits', '32 hits'], 1), tint: R('Bright colours', 0, 1, .3, pct), wild: R('How wild', 0, 1, .65, pct), sense: R('Sensitivity', 0, 1, .55, pct), gate: R('Gate', 0, 1, .15, pct), smooth: R('Smoothness', 0, 1, .4, pct), follow: C('Follows', ['Bass', 'Everything', 'Highs', 'Voices'], 1), mode: C('Moves with', ['Hits and loudness', 'Loudness', 'Hits', 'A steady beat']), moves: C('Moves', ['All effects', 'Time', 'Traces', 'Colour', 'Shape']), next: C('New look in party mode', ['By time', '8 hits', '16 hits', '32 hits', '64 hits', '128 hits']) };
const THINGS = ['dog', 'cat', 'bird', 'bicycle', 'car', 'motorcycle', 'bus', 'truck', 'skateboard', 'umbrella', 'backpack', 'handbag', 'suitcase', 'bottle', 'wine glass', 'cup', 'cell phone', 'laptop', 'book', 'chair', 'couch', 'potted plant', 'teddy bear', 'pizza', 'cake', 'banana', 'sports ball', 'tie'];
const SIGHTS = { p1: '1 person or more', p2: '2 people or more', p3: '3 people or more', p4: '4 people or more', p6: '6 people or more', p9: '9 people or more', hands: 'both hands up', none: 'nobody for 20 s', none60: 'nobody for 1 min' }; THINGS.forEach(t => SIGHTS['t ' + t] = (/^[aeiou]/.test(t) ? 'an ' : 'a ') + t);
const GHOST = { much: R('How much', .1, 1, .55, pct), look: C('Look', ['As they were', 'Pale', 'Blue light', 'Shadows'], 1), many: R('At the same time', 1, 3, 1, v => Math.round(v)), pause: R('Somebody comes every', 5, 180, 25, sec, 1.8), speed: R('They walk', .2, 1, .6, v => v > .97 ? 'as fast' : 'x ' + v.toFixed(1)), every: R('Remembers people every', 20, 600, 90, sec, 1.8) };
const PHONE = { how: C('Show', ['One phone', 'Change by itself', 'Side by side'], 0), every: R('Changes every', 5, 120, 20, sec), big: C('Code on the picture', ['Hide', 'Show'], 0) };
const PHOTO = { count: R('Counts down from', 2, 10, 3, v => Math.round(v) + ' s'), takes: C('Takes', ['One picture', 'Four in one']), paper: C('Around it', ['Nothing', 'White paper with the date']), hands: C('Both hands up starts it', ['No', 'Yes']) };
const PARTY = { every: R('Changes every', 2, 600, 60, sec, 3), morph: R('Morphs for', 1, 60, 12, sec, 1.7), flow: C('Between two looks', ['Rests a while', 'Never rests']), vision: C('Machine vision', ['Changes too', 'Stays as I set it']), from: C('Chooses from', ['Presets', 'My own', 'Surprises', 'All of them'], 3), wander: R('Wanders in between', 0, 1, .4, pct), most: R('Effects at most', .1, 1, .3, pct), traces: R('Traces at most', .1, 1, .7, pct) };
const FULL = ['squares', 'masks']; // half a square or half a mask looks like a mistake: in Party these are on or off
const topOf = k => FULL.includes(k) ? 1 : k === 'mosh' ? Math.min(.28, S.party.traces) : FX[k].group === 'traces' && k !== 'feedback' ? Math.max(S.party.traces, S.party.most) : S.party.most; // Party's limit; traces may go higher

const defaults = () => { const s = {}; ALL.forEach(([, , id, d]) => s[id] = d.def); return s; };
const S = { amt: {}, on: {}, set: defaults(), bw: 0, mine: [null, null, null, null, null, null], open: 'echoes', at: null, party: { on: 0 }, music: { on: 0, mix: Array(16).fill(1).map((x, i) => i === 8 ? 0 : 1) }, ghosts: { on: 0 }, booth: { on: 0 }, phones: {}, midnight: { on: 0, at: '00:00', word: '', numbers: 0, when: 0, sound: 0, volume: .7 }, watch: 0, rules: [{ see: 'p4', show: 'The crowd' }, { see: 'hands', show: 'Bone dance' }, { see: 't dog', show: 'Machine eyes' }, { see: 'none60', show: 'Only traces' }], mic: '', camera: '', shape: 'Auto', known: 7, quality: 'normal', mirror: 0 };
KEYS.forEach(k => { S.amt[k] = .6; S.on[k] = 0; }); for (const k in MASTER) S[k] = MASTER[k].def; for (const k in PHONE) S.phones[k] = PHONE[k].def; for (const k in PARTY) S.party[k] = PARTY[k].def; for (const k in MUSIC) S.music[k] = MUSIC[k].def; for (const k in GHOST) S.ghosts[k] = GHOST[k].def; for (const k in PHOTO) S.booth[k] = PHOTO[k].def;
const STORE = 'slow-street-1';
const num = (v, d, old) => typeof v !== 'number' || !isFinite(v) ? old : d.names ? clamp(Math.round(v), 0, d.names.length - 1) : clamp(v, d.min, d.max);
const older = set => { if (set && 'squares.names' in set) { set['squares.crazy'] = set['squares.names'] === 2 ? 1 : 0; set['squares.percent'] = set['squares.names'] === 1 ? 1 : 0; delete set['squares.names']; } }; // looks kept before the bar
const cleanScene = q => { if (!q || typeof q !== 'object' || !q.amt) return null; older(q.set); const o = { name: String(q.name || ''), amt: {}, set: {}, bw: q.bw ? 1 : 0 }; KEYS.forEach(k => { if (q.amt[k] > 0) o.amt[k] = clamp(+q.amt[k] || 0, 0, 1); }); ALL.forEach(([, , id, d]) => { if (q.set && id in q.set) o.set[id] = num(q.set[id], d, d.def); }); return o; };
try {
  const q = JSON.parse(localStorage.getItem(STORE) || 'null');
  if (q && q.phones) for (const k in PHONE) { const n = Number(q.phones[k]); if (Number.isFinite(n) && (PHONE[k].names ? PHONE[k].names[n] : n >= 5 && n <= 120)) S.phones[k] = n; }
  if (q) { if (q.midnight) { const m = q.midnight; S.midnight = { on: m.on && m.when > Date.now() - 60000 ? 1 : 0, at: /^\d\d:\d\d$/.test(m.at) ? m.at : '00:00', word: String(m.word || '').slice(0, 24), numbers: m.numbers ? 1 : 0, when: +m.when || 0, sound: [0, 1, 2].includes(m.sound) ? m.sound : 0, volume: num(m.volume, { min: 0, max: 1 }, .7) }; } older(q.set); KEYS.forEach(k => { S.amt[k] = num(q.amt?.[k], { min: 0, max: 1 }, .6); S.on[k] = q.on?.[k] ? 1 : 0; }); ALL.forEach(([, , id, d]) => S.set[id] = num(q.set?.[id], d, d.def)); if (!(q.known >= 5)) S.set['masks.odd'] = defaults()['masks.odd']; if (!(q.known >= 4)) for (const k of ['squares.crazy', 'closeups.crazy', 'squares.sure']) S.set[k] = defaults()[k]; for (const k in MASTER) S[k] = num(q[k], MASTER[k], S[k]); if (!(q.known >= 3)) { if (q.party) q.party.every = [15, 30, 60, 120, 300, 600][q.party.every] || 60; if (q.music && q.music.next) q.music.next += 2; } for (const k in PARTY) S.party[k] = num(q.party?.[k], PARTY[k], S.party[k]); if (q.music) { for (const k in MUSIC) S.music[k] = num(q.music[k], MUSIC[k], S.music[k]); if (!(q.known >= 6) && q.music.people > 1) S.music.people = 1; if (Array.isArray(q.music.mix)) S.music.mix = S.music.mix.map((x, i) => q.music.mix[i] === undefined ? x : q.music.mix[i] ? 1 : 0); if (!(q.known >= 7)) S.music.mix[8] = 0; S.music.on = q.music.on ? 1 : 0; S.party.on = q.party?.on ? 1 : 0; } for (const [o, d, s] of [[q.ghosts, GHOST, S.ghosts], [q.booth, PHOTO, S.booth]]) if (o) { for (const k in d) s[k] = num(o[k], d[k], s[k]); s.on = o.on ? 1 : 0; } S.watch = q.watch ? 1 : 0; if (Array.isArray(q.rules)) S.rules = q.rules.filter(r => r && SIGHTS[r.see]).slice(0, 12).map(r => ({ see: r.see, show: RENAMED[r.show] || String(r.show) })); S.bw = q.bw ? 1 : 0; S.mirror = q.mirror ? 1 : 0; if (Array.isArray(q.mine)) S.mine = S.mine.map((_, i) => cleanScene(q.mine[i])); if (FX[q.open]) S.open = q.open; S.at = q.at ?? null; S.camera = String(q.camera || ''); S.mic = String(q.mic || ''); if (q.shape in SHAPES && !(q.shape === '16:9' && !q.known)) S.shape = q.shape; if (['light', 'normal', 'high'].includes(q.quality)) S.quality = q.quality; }
} catch (e) {}
let again = false; try { again = sessionStorage.getItem(STORE) === '1'; sessionStorage.setItem(STORE, '1'); } catch (e) {}
if (!again) { KEYS.forEach(k => S.on[k] = 0); S.bw = S.watch = S.ghosts.on = S.booth.on = S.party.on = S.music.on = 0; S.at = null; S.open = KEYS.includes(S.open) ? S.open : 'echoes'; } // opened anew: the plain picture. Only a reload of the same page goes on where it was, so a party survives one
function load(q) { const o = { amt: {}, on: {}, set: { ...defaults(), ...q.set }, bw: q.bw || 0 }; KEYS.forEach(k => { o.on[k] = q.amt[k] > 0 ? 1 : 0; o.amt[k] = q.amt[k] || .6; }); return o; }
let saving = 0; const save = () => { clearTimeout(saving); saving = setTimeout(() => { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) {} }, 400); };

addEventListener('pagehide', () => { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) {} });

// ---- from the settings to what is on the picture: quick glide by hand, long morph between scenes
const cur = {}; KEYS.forEach(k => cur[k] = 0); ALL.forEach(([, , id]) => cur[id] = S.set[id]); cur.bw = S.bw;
let moshHits = 0, morph = null, clock = 0, crowded = 1; const QUICK = ['ripples', 'feedback', 'split', 'melt', 'mosh', 'trails', 'echoes', 'mirrors']; // the rest changes large areas, so it only swells slowly with the music
const wanted = k => S.on[k] ? S.amt[k] : 0, ease = x => x * x * (3 - 2 * x);
function morphTo(q, time, even) { morph = { from: { ...cur }, t: 0, time: Math.max(.6, time), even }; const bw = S.bw; Object.assign(S, load(q)); S.bw = bw; }
// what the empty room needs to stay empty: how the camera itself moved, and who is seen only by the squares, not by the silhouettes
function roomHelp(src, w, h, dt, mask, folk) {
  const o = STEADY.see(src, w, h, mask, dt, folk); o.a = new Float32Array(24); o.n = 0; if (!mask) return o;
  for (const q of folk) { if (o.n > 5) break; let s = 0, n = 0; for (let j = 1; j < 12; j++) for (let i = 1; i < 12; i++) { const x = q.x + q.w * i / 12, y = q.y + q.h * j / 12; if (x < 0 || y < 0 || x >= 1 || y >= 1) continue; n++; s += mask.data[Math.floor(y * mask.h) * mask.w + Math.floor(x * mask.w)] > 90; } if (n && s / n < .15) boxed(q, o.a, o.n++); } return o;
}
function values(dt) {
  clock += dt; const glide = 1 - Math.exp(-dt / .18), to = {};
  let e = 1; if (morph) { morph.t += dt; e = Math.min(1, morph.t / morph.time); if (!morph.even) e = ease(e); }
  for (const k of KEYS) {
    const want = wanted(k), sets = ALL.filter(a => a[0] === k);
    if (!morph) { to[k] = want; sets.forEach(([, , id]) => to[id] = S.set[id]); continue; }
    const f = morph.from, was = f[k] > .01;
    // a choice can't be half one and half the other: fade the effect out, change it in the dark, fade it in again
    const clash = was && want > 0 && sets.some(([, , id, d]) => d.names && f[id] !== S.set[id]);
    if (clash) { const late = e >= .5; to[k] = late ? want * (2 * e - 1) : f[k] * (1 - 2 * e); sets.forEach(([, , id]) => to[id] = late ? S.set[id] : f[id]); }
    else { to[k] = f[k] + (want - f[k]) * e; sets.forEach(([, , id, d]) => to[id] = !want ? f[id] : !was || d.names ? S.set[id] : f[id] + (S.set[id] - f[id]) * e); }
  }
  to.bw = morph ? morph.from.bw + (S.bw - morph.from.bw) * e : S.bw;
  KEYS.forEach(k => cur[k] += (to[k] - cur[k]) * glide); cur.bw += (to.bw - cur.bw) * glide;
  ALL.forEach(([k, , id, d]) => { cur[id] = d.names || cur[k] < .005 ? to[id] : cur[id] + (to[id] - cur[id]) * glide; });
  if (morph && morph.t >= morph.time) morph = null;
  const v = { ...cur, mirror: S.mirror, memory: S.memory, limit: .3 * Math.pow(.12, S.sense), forget: S.forget, show: showPeople ? 1 : 0 };
  const M = S.music, h = HEARS.state, m = M.on && HEARS.state.on ? M.much : 0, n = SEES.count('person'), full = Math.round(cur['crowd.full']); crowded += ((cur.crowd > .002 && source !== 'none' ? Math.min(1, n / full) : 1) - crowded) * (1 - Math.exp(-dt / 1.5)); const many = 1 - clamp(cur.crowd, 0, 1) * (1 - crowded);
  const part = ['', 'time', 'traces', 'colour', 'shape'][M.moves], mm = k => !part || FX[k].group === part ? m : 0, push = k => mm(k) * h.quick;
  v.swapped = v.swap > 0 ? partners(dt, v['swap.change'], v['swap.kind']) : null;
  v.how = made ? 0 : SEES.mask ? S.by : 0; v.expects = !made && S.by > 0 && !SEES.mask && SEES.eyes.shapes.state !== 'failed' ? 1 : 0;
  KEYS.forEach((k, i) => { const sway = S.party.on && !FULL.includes(k) ? 1 + S.party.wander * .45 * Math.sin(clock / (7 + i * 1.7) + i * 2) : 1; v[k] = clamp(cur[k] * S.strength * sway * (FX[k].group === 'vision' ? 1 : many) * (FX[k].group === 'vision' ? 1 : QUICK.includes(k) ? 1 - mm(k) * .75 + mm(k) * 1.1 * h.quick : 1 - mm(k) * .6 + mm(k) * .85 * h.slow), 0, S.party.on && !(S.party.vision && isVision(k)) ? Math.max(topOf(k), cur[k]) : 1);
    if (k === 'mosh' && m) v[k] = Math.min(v[k], cur[k] * S.strength); // the music never lets it cover more
    if (S.party.on && m && k !== 'mosh' && v[k] > .02 && !(S.party.vision && isVision(k))) { const top = topOf(k), fast = QUICK.includes(k); v[k] = Math.min(1, v[k] + (1 - top) * Math.min(1, v[k] / top) * (isVision(k) ? m : mm(k)) * (fast ? .8 * h.quick : .35 * h.slow)); } // only the music may jump over the party's limit; what covers the whole picture rises slowly
    if (v[k] < .002) v[k] = 0; });
  if (m) { const q = part ? 0 : m * h.quick, z = push('feedback'); v['feedback.zoom'] = v['feedback.zoom'] * (1 + 2 * z) + .25 * z; v['split.apart'] *= 1 + 1.6 * push('split'); v['melt.pull'] *= 1 + 1.8 * push('melt'); v['mosh.smear'] *= 1 + .5 * push('mosh'); v['mirrors.near'] *= 1 + .22 * push('mirrors'); v['drawn.thick'] *= 1 + 1.2 * push('drawn'); v['paths.wide'] = Math.min(1, v['paths.wide'] + .6 * q); v['squares.sure'] = Math.max(.2, v['squares.sure'] - .1 * q); if (h.hit) { v.kick = mm('ripples'); v.stamp = mm('stay') > 0 && v.stay > 0 && h.hits % 4 === 0; } }
  v.hears = S.music.on && HEARS.state.on ? 1 : 0; v.clean = false; if (v.hears && h.hit && ++moshHits >= (v['mosh.on'] === 2 ? 32 : 8)) { moshHits = 0; v.clean = true; } if (v.hears && silent > 20) v.hears = 0; // no music for a while: by time again
  v.moshHeal = m || S.party.on ? .9 : 0; // with music and in Party the blocks where nobody moves come back by themselves, so that it stays near the people
  v.dance = dance(dt, m, h); v.drop = null;
  if (m) { const calm = M.drop ? h.calm : 0, ran = h.boom, boom = M.drop && ran < 2.6 ? (1 - ran / 2.6) ** 1.6 * Math.min(1, ran / .1) * Math.min(1, .5 + m * .7) : 0; if (h.snareHit) band.seed = 1 + (band.seed * 7.31 + 1.7) % 89;
    const cut = jobs() ? h.snare * (1 - calm) * m * (.35 + .65 * M.wild) : 0; if (calm > .004 || boom > .004 || cut > .01) v.drop = { calm: calm * Math.min(1, .4 + m), boom, run: Math.min(1.3, ran * .75), cut: cut > .01 ? cut : 0, seed: band.seed };
    if (calm > .004) { KEYS.forEach(k => { if (FX[k].group !== 'vision') v[k] *= 1 - .6 * calm; }); v.slow = Math.max(v.slow, .3 * calm); }
    if (v.masks > 0) { v['masks.sing'] = jobs() ? h.voice * Math.min(1, m * 1.6) : 0; v['masks.bob'] = jobs() ? h.bass * m : 0; if (h.drop && M.drop) SEES.turn(true); else if (jobs() && h.bassHit && ++band.beats % 4 === 0) SEES.turn(false); } } MIDNIGHT.wild(v, S.midnight); return v;
}

// Each instrument has its own job: bass moves the bodies, the snare cuts the picture, hi-hats make sparks, voices make the masks sing.
// Music without a bass that can be heard: everything moves everybody again
const band = { seed: 1, beats: 0 }, jobs = () => S.music.jobs && (HEARS.state.bassAgo < 4 || HEARS.state.calm > .1);
// ---- the music plays the people. Every hit is a push that falls back; the next one goes the other way. The moves come from a shuffled
// deck, so none comes back before the others had their turn. The first four are in the shader `dance`, the others in `moves`
const STEPS = ['Double', 'Drag', 'Grow', 'Waves', 'Slices', 'Pieces', 'Statues', 'Rewind', 'Jelly', 'Jump', 'Little army', 'Big pixels', 'Flower', 'Room bends', 'Swap sides', 'Stage light'];
const steps = { on: false, beat: 0, low: 0, up: false, k: 0, two: 0, drag: 0, grow: 0, wave: 0, run: 1, side: 1, lift: 0, tone: 0, tint: 0, punch: 0, n: 0, a: new Float32Array(24), kind: -1, show: 0, push: 0, much: 0, seed: 1, since: 9, flip: 0, ago: [99, 99, 99, 99], hub: [.35, .1, .3, .7], now: [-1, -1], left: 0, deck: [], last: -1 };
function dealStep(D, first) { // the next move; first: which family it must not be from (0 the old four, 1 the others)
  const mix = STEPS.map((_, i) => i).filter(i => S.music.mix[i]), ok = i => mix.includes(i) && (first === undefined || (i > 3 ? 1 : 0) !== first); D.deck = D.deck.filter(i => mix.includes(i));
  if (!D.deck.some(ok)) D.deck = [...D.deck, ...mix.filter(i => ok(i) && (i !== D.last || mix.filter(ok).length < 2)).sort(() => Math.random() - .5)]; const at = D.deck.findIndex(ok); return at < 0 ? -1 : D.last = D.deck.splice(at, 1)[0];
}
function dance(dt, m, h) {
  const D = steps, M = S.music, burst = M.drop && h.boom < 5, much = m && M.people ? (burst ? Math.max(M.wild, .9) : M.wild) * (.4 + .6 * m) * (M.drop ? 1 - .92 * h.calm : 1) : 0, pair = M.people === 2 || burst; let k = Math.min(1, (jobs() ? h.bass : h.quick) * 1.35); if (!D.up && k > D.k && D.since < .44) k = D.k; // at most about two pushes a second, so that no spot flickers fast
  if (m) { const list = SEES.folk.slice().sort((p, q) => q.w * q.h - p.w * p.h).slice(0, 6); D.n = list.length; list.forEach((q, i) => boxed(q, D.a, i)); if (D.n) for (let i = 0; i < 4; i++) D.hub[i] += (D.a[i] - D.hub[i]) * (1 - Math.exp(-dt / .35)); }
  if (!much) { D.on = false; D.k = D.show = 0; D.kind = -1; return D; }
  D.since += dt; for (let i = 0; i < 4; i++) D.ago[i] += dt;
  if (D.up ? k < D.k - .002 : k > D.low + .16) { D.up = !D.up; if (D.up) { D.beat++; D.run = D.since = 0; D.seed = 1 + D.beat * 7.31 % 89; if (D.beat % 2) D.ago = [0, D.ago[0], D.ago[1], D.ago[2]]; D.left--; } D.low = k; } D.low = Math.min(D.low, k); D.k = k; D.run = Math.min(1, D.run + dt / .8); D.tone = (D.tone + dt * .03) % 1; D.tint = M.tint;
  if (D.left <= 0 || D.now.some(i => i >= 0 && !M.mix[i]) || D.now[0] < 0 && M.mix.some(Boolean) || (D.now[1] >= 0) !== pair && D.left > 1 && M.mix.slice(0, 4).some(Boolean) && M.mix.slice(4).some(Boolean)) { const a = dealStep(D), b = pair && a >= 0 ? dealStep(D, a > 3 ? 1 : 0) : -1; D.now = [a, b]; D.left = [4, 8, 16, 32][M.turns]; }
  if (h.drop && M.drop) D.left = 0;
  const glide = 1 - Math.exp(-dt / .07), way = D.beat % 2 ? 1 : -1, has = i => D.now.includes(i);
  D.side += (way - D.side) * glide; D.lift += (((D.beat >> 1) % 3 - 1) * .35 - D.lift) * glide; D.flip += ((D.beat % 2) - D.flip) * glide;
  const set = (name, id, x) => { D[name] += ((has(id) ? x : 0) - D[name]) * (1 - Math.exp(-dt / .03)); if (D[name] < .0015) D[name] = 0; };
  set('two', 0, .2 * much * k); set('drag', 1, .75 * much * k); set('grow', 2, .7 * much * k); set('wave', 3, Math.min(1, much * 1.4) * (1 - D.run)); set('punch', 2, .05 * much * k);
  const want = D.now.map(i => i - 4).find(i => i >= 0) ?? -1; if (want !== D.kind) { D.show = Math.max(0, D.show - dt / .3); if (!D.show) D.kind = want; } else if (want >= 0) D.show = Math.min(1, D.show + dt / (want === 11 ? 1.2 : .3)); if (D.kind === 11 && want !== 11) D.show = Math.max(0, D.show + dt / .3 - dt / 1.2); // the light goes on and off slowly
  D.push = k; D.much = Math.min(1, much * 1.15);
  D.on = D.two + D.drag + D.grow + D.wave > 0; return D;
}

// ---- body swap: who wears whom. Pairs stay together for a while and fade over to the next one. Somebody alone swaps with a thing in the room,
// and when there is none, wears themselves upside down
const worn = new Map(), dressed = { n: 0, a: new Float32Array(48), b: new Float32Array(48), k: new Float32Array(12), what: new Float32Array(12), film: null }; let shuffled = 0, fitted = [1, 1];
const boxed = (q, to, i) => { const x = x => { x = (x - .5) / fitted[0]; return S.mirror ? .5 - x : .5 + x; }, y = y => .5 - (y - .5) / fitted[1], a = x(q.x), b = x(q.x + q.w); to[i * 4] = Math.min(a, b); to[i * 4 + 1] = y(q.y + q.h); to[i * 4 + 2] = Math.abs(b - a); to[i * 4 + 3] = q.h / fitted[1]; };
function partners(dt, change, kind) {
  const list = SEES.folk.slice().sort((p, q) => q.w * q.h - p.w * p.h).slice(0, 6), now = shuffled = shuffled + dt, turn = Math.floor(now / change), wants = kind === 3 || list.length < 2;
  const stuff = wants ? SEES.things.filter(q => q.kind !== 'person' && q.a > .3 && q.sure > .3 && q.w * q.h > .004 && q.w * q.h < .5) : []; let n = 0;
  const put = (a, b, k, what) => { if (n > 11) return; boxed(a, dressed.a, n); boxed(b, dressed.b, n); dressed.k[n] = k * k * (3 - 2 * k); dressed.what[n++] = what; };
  for (const q of list) { let w = worn.get(q.id); if (!w) worn.set(q.id, w = { who: 0, k: 0, turn: -1, seen: 0 }); w.seen = now; const pool = stuff.length ? stuff : wants && kind !== 0 ? [] : list, him = w.who === q.id ? q : pool.find(p => p.id === w.who); // together until the time is up or somebody leaves
    if (him && w.turn === turn && !(him === q && pool.some(p => p !== q))) w.k = Math.min(1, w.k + dt / .8); else { w.k -= dt / .6; if (w.k <= 0 || !him) { w.k = 0; w.turn = turn; const ids = pool.map(p => p.id).filter(i => i !== q.id).sort((a, b) => a - b), all = [...ids, q.id].sort((a, b) => a - b); w.who = !ids.length ? q.id : stuff.length ? ids[(turn + list.indexOf(q)) % ids.length] : all[(all.indexOf(q.id) + 1 + turn % ids.length) % all.length]; } }
    const it = him || q; put(q, it, him ? w.k : 0, it === q ? 2 : stuff.includes(it) ? 1 : 0); if (him && stuff.includes(it)) put(it, q, w.k, 3); }
  dressed.n = n; for (const [id, w] of worn) if (now - w.seen > 5) worn.delete(id); return dressed;
}

// ---- party mode: a new scene every now and then, by itself
let left = 0, lastPick = -1;
function surprise() {
  const some = (a, b) => a + Math.random() * (b - a), n = 2 + (Math.random() < .5), pool = KEYS.filter(k => k !== 'crowd' && !(S.party.on && S.party.vision && isVision(k)) && !LEFT_OUT.includes(k) && !HINT[k]).sort(() => Math.random() - .5).slice(0, 12).sort(() => Math.random() - .5), q = { name: 'Surprise', amt: {}, set: {} };
  [...pool.slice(0, n), ...Object.keys(HINT).filter(() => Math.random() < .25)].forEach(k => { q.amt[k] = HINT[k] ? some(HINT[k] * .4, HINT[k]) : some(.4, .95); for (const s in FX[k].set) { const d = FX[k].set[s]; q.set[k + '.' + s] = d.names ? Math.floor(Math.random() * d.names.length) : clamp(d.def + (d.max - d.min) * some(-.22, .22), d.min, d.max); } });
  if (q.amt.vanish && !q.amt.trails && !q.amt.echoes && !q.amt.stay) { q.amt.trails = .9; q.set['trails.look'] = Math.floor(Math.random() * 3); }
  if (q.amt.acid) q.amt.acid *= .85; return q;
}
const isVision = k => FX[k].group === 'vision', plainPart = q => Object.keys(q.amt).some(k => !isVision(k) && q.amt[k] > 0);
// with "Stays as I set it" the tiles of the machine vision are left alone and only the rest of the look changes
function keepVision(q) { if (!S.party.vision) return q; const o = { ...q, amt: {}, set: { ...q.set } }; KEYS.forEach(k => { if (!isVision(k)) { if (q.amt[k]) o.amt[k] = q.amt[k]; } else { if (S.on[k]) o.amt[k] = S.amt[k]; for (const s in FX[k].set) o.set[k + '.' + s] = S.set[k + '.' + s]; } }); return o; }
// at a party nothing gets too strong: every effect lands between two thirds of the limit and the limit, and one that is weaker stays as it is
const gentle = q => { const o = { ...q, amt: {} }; for (const k in q.amt) o.amt[k] = FULL.includes(k) && q.amt[k] > 0 ? 1 : Math.min(q.amt[k], topOf(k) * (2 + q.amt[k]) / 3); return o; };
function nextByItself() {
  const own = S.mine.map((q, i) => q && { q, at: 'm' + i }).filter(Boolean), sc = SCENES.map((q, i) => ({ q, at: i })), from = S.party.from;
  let list = from === 0 ? sc : from === 1 ? (own.length ? own : sc) : from === 2 ? [] : [...sc, ...own];
  list = list.filter(x => x.at !== lastPick && x.at !== S.at && (!S.party.vision || plainPart(x.q)));
  if (from === 1 && !list.length) { left = S.party.every; return; }
  const pick = from === 2 || (from === 3 && Math.random() < .25) ? { q: surprise(), at: null } : list[Math.floor(Math.random() * list.length)];
  const hits = S.music.on && HEARS.state.on ? HITS[S.music.next] : 0, wait = S.party.every, real = hits ? clamp(hits * 60 / (HEARS.state.tempo || 120), 2, 90) : wait; morphTo(keepVision(gentle(pick.q)), S.party.flow ? real : Math.min(S.party.morph, real * .8), S.party.flow); S.at = lastPick = pick.at; left = wait; face(); save();
}
function setParty(on) { S.party.on = on ? 1 : 0; left = on ? 3 : 0; awake(); face(); save(); }

// ---- when it sees: the street chooses the look
let beats = 0, silent = 0, held = 0, ruled = -1; const since = [];
const seesIt = r => r.see[0] === 'p' ? SEES.count('person') >= +r.see.slice(1) : r.see === 'hands' ? SEES.handsUp() > 0 : r.see === 'none' ? SEES.empty > 20 : r.see === 'none60' ? SEES.empty > 60 : SEES.count(r.see.slice(2)) > 0;
const byName = name => { if (name === 'Surprise') return { q: surprise(), at: null }; const i = SCENES.findIndex(q => q.name === name); if (i >= 0) return { q: SCENES[i], at: i }; const m = /^Own (\d)$/.exec(name); return m && S.mine[m[1] - 1] ? { q: S.mine[m[1] - 1], at: 'm' + (m[1] - 1) } : null; };
function watch(dt) {
  if (!S.watch) return; held -= dt; S.rules.forEach((r, i) => since[i] = seesIt(r) ? (since[i] || 0) + dt : Math.max(0, (since[i] || 0) - dt * 2)); if (held > 0) return;
  const i = S.rules.findIndex((r, i) => since[i] > .8); if (i < 0) { ruled = -1; return; } if (i === ruled) return; const pick = byName(S.rules[i].show); ruled = i; if (!pick) return; // one look at a time, for at least 20 seconds
  morphTo(S.party.on ? keepVision(gentle(pick.q)) : pick.q, Math.min(S.party.morph, 8)); S.at = pick.at; held = 20; if (S.party.on) { left = Math.max(20, S.party.every); beats = 0; } face(); save();
}

// ---- the camera, a film, or the made-up street
const video = document.createElement('video'); video.muted = true; video.playsInline = true; video.loop = true; video.setAttribute('playsinline', '');
const streetCanvas = document.createElement('canvas'); streetCanvas.width = STREET.W; streetCanvas.height = STREET.H; const streetCtx = streetCanvas.getContext('2d');
let source = 'street', made = true, stream = null, wantCamera = false, retry = 0, lastTime = -1, lastMoved = 0, filmUrl = '';
const say = (text, bad) => { $('say').textContent = text; $('say').className = bad ? 'bad' : ''; };
function stopStream() { if (stream) { stream.getTracks().forEach(t => { t.onended = null; t.stop(); }); stream = null; } }
const real = () => { if (source === 'street') GHOSTS.forget(); }; // the people of the made-up street are not guests
async function camera(again) {
  if (!navigator.mediaDevices?.getUserMedia) { wantCamera = false; say('This page may not use a camera here. Open it from a web address that starts with https, or use a film.', 1); return; }
  wantCamera = true; if (!again) say('Asking for the camera…'); stopStream(); face();
  const big = S.quality === 'high', a = big ? 1920 : 1280, b = big ? 1080 : 720;
  const ask = { width: { ideal: a }, height: { ideal: b }, frameRate: { ideal: 30 } }; if (S.camera) ask.deviceId = { ideal: S.camera }; else ask.facingMode = { ideal: 'environment' };
  try {
    const got = await navigator.mediaDevices.getUserMedia({ video: ask, audio: false }); if (!wantCamera) { got.getTracks().forEach(t => t.stop()); return; }
    stream = got; const track = got.getVideoTracks()[0]; track.onended = lost; if (filmUrl) { URL.revokeObjectURL(filmUrl); filmUrl = ''; }
    video.removeAttribute('src'); video.srcObject = got; await video.play(); real(); source = 'camera'; SEES.wipe(); lastMoved = performance.now(); engine.forget(); STEADY.forget(); NIGHT.forget(); retry = 0;
    const id = track.getSettings?.().deviceId; if (id) S.camera = id; if (PHONES.open) stay(1); await cameras(); say('Learning the empty scene. Stay out of the picture for three seconds.'); setTimeout(() => { if (source === 'camera') say('Camera is on. Nothing leaves this device.'); }, 4000);
  } catch (e) {
    if (again && e.name !== 'NotAllowedError') { lost(); return; }
    wantCamera = false; source = source === 'camera' ? 'street' : source;
    say(e.name === 'NotAllowedError' ? 'The camera was not allowed. Allow it in the browser’s address bar, then press Camera again.' : e.name === 'NotFoundError' ? 'No camera found. Plug one in, or use a film.' : 'The camera did not start (' + e.name + '). Is another program using it?', 1);
  }
  face(); save();
}
function lost() { // unplugged or asleep: keep the last picture alive and try again by itself
  stopStream(); if (!wantCamera) return; const wait = Math.min(60, 3 * 2 ** retry++); say('The camera went away. Trying again in ' + wait + ' s.', 1); clearTimeout(lost.timer); lost.timer = setTimeout(() => wantCamera && camera(true), wait * 1000);
}
async function cameras() { try { const list = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput' && d.deviceId); $('which').replaceChildren(...list.map((d, i) => new Option(d.label || 'Camera ' + (i + 1), d.deviceId, false, d.deviceId === S.camera))); $('which').hidden = list.length < 2; } catch (e) {} }
function film(file) {
  if (!file) return; if (!file.type.startsWith('video/')) { say('That is not a film.', 1); return; }
  wantCamera = false; stopStream(); if (filmUrl) URL.revokeObjectURL(filmUrl); video.srcObject = null; filmUrl = video.src = URL.createObjectURL(file);
  video.play().then(() => { real(); source = 'film'; SEES.wipe(); engine.forget(); STEADY.forget(); NIGHT.forget(); say('Playing ' + file.name + ', round and round.'); face(); }).catch(() => { source = 'street'; say('This browser can’t play that film. Try an MP4.', 1); face(); });
}
// ---- phones as cameras
{ const g = $('mini').getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 30, 30); g.fillStyle = '#000'; [[3, 3], [18, 3], [3, 18]].forEach(([x, y]) => { g.fillRect(x, y, 9, 9); g.fillStyle = '#fff'; g.fillRect(x + 2, y + 2, 5, 5); g.fillStyle = '#000'; g.fillRect(x + 3, y + 3, 3, 3); }); [[15, 15], [21, 15], [18, 18], [24, 18], [15, 21], [21, 21], [18, 24], [24, 24], [13, 4], [14, 9], [4, 14], [9, 15]].forEach(([x, y]) => g.fillRect(x, y, 3, 3)); } // a little drawing of a code until there is a real one
const elsewhere = () => inClaude || !location.protocol.startsWith('http');
const stay = on => { try { on ? sessionStorage.setItem('camera-control-phones', source === 'camera' ? 'camera' : 'street') : sessionStorage.removeItem('camera-control-phones'); } catch (e) {} };
function leavePhones() { stay(0); unfolded = false; PHONES.stop(); say(source === 'camera' ? 'Phones are off. The camera goes on.' : 'Phones are off.'); face(); awake(); }
let unfolded = false;
async function phones(quiet) {
  if (PHONES.open) { unfolded = !unfolded; facePhones(); return; } if (elsewhere()) { say('Phones work on the website: gdinello.github.io/camera-control', 1); return; }
  unfolded = quiet !== true; say('Making a code for the phones…'); const go = PHONES.start(say, facePhones); face(); awake(); try { await go; stay(1); } catch (e) { PHONES.stop(); say('Phones did not start: ' + e.message + '.', 1); face(); }
}
let codeMade = '', stageMade = ''; const wifi = { name: '', pass: '' }; try { Object.assign(wifi, JSON.parse(localStorage.getItem('camera-control-wifi') || '{}')); } catch (e) {} for (const [i, k] of [['wifiname', 'name'], ['wifipass', 'pass']]) { wifi[k] = String(wifi[k] || ''); $(i).value = wifi[k]; $(i).oninput = e => { wifi[k] = e.target.value; try { localStorage.setItem('camera-control-wifi', JSON.stringify(wifi)); } catch (e) {} }; }
function facePhones() {
  const on = PHONES.open; $('phoneset').hidden = !on || !unfolded; $('phones').setAttribute('aria-expanded', on && unfolded); $('phones').classList.toggle('on', on); $('phones').querySelector('b').textContent = !on ? 'off' : PHONES.scene.length ? PHONES.scene.length === 1 ? 'phone ' + PHONES.scene[0].n : PHONES.scene.length + ' phones' : 'scan'; if (!on) return; const ready = PHONES.ready, l = PHONES.list, n = PHONES.live().length;
  $('scan').style.opacity = ready ? 1 : .35; if (ready && codeMade !== PHONES.link()) { codeMade = PHONES.link(); PHONES.code($('code')); PHONES.code($('mini')); } if (ready) { const word = n ? n === 1 ? 'One phone is sending its picture.' : n + ' phones are sending their pictures.' : 'Scan the code with a phone, then press Start there.'; if (facePhones.word !== word) say(facePhones.word = word); }
  $('blocked').hidden = !PHONES.trouble; if (PHONES.trouble) $('blocked').textContent = 'A phone found this page, but the two can’t reach each other. On a Mac, open System Settings > Privacy & Security > Local Network, switch this browser off and on, then restart it. Turn off any VPN. A guest network may keep devices apart. (' + PHONES.trouble + ')';
  $('scantip').textContent = ready ? 'Scan it with the phone’s camera and press Start there. Best in the same Wi-Fi. Up to six phones. The picture goes straight to this computer; a public service (PeerJS) only helps the phone find this page.' : 'Getting ready…';
  const sign = l.map(q => q.n + (q.ready ? 1 : 0) + (q.away ? 1 : 0) + (q.lost ? 1 : 0) + (PHONES.scene.includes(q) ? 1 : 0)).join() + S.phones.how + PHONES.scene.length; if (facePhones.sign !== sign) { facePhones.sign = sign; $('phonelist').replaceChildren(...l.map(q => { const d = el('div', 'aphone'), t = el('span', '', 'Phone ' + q.n + ' '), a = el('button', '', 'Show'), b = el('button', '', 'Let go'), shows = PHONES.scene.includes(q); t.append(el('small', '', !q.ready ? 'connecting' : q.lost ? 'coming back?' : q.away ? 'asleep' : shows ? 'on the picture' : 'ready')); a.type = b.type = 'button'; a.disabled = !q.ready || q.away; a.setAttribute('aria-pressed', shows && q.ready && !q.away); a.onclick = () => { if (S.phones.how === 2) S.phones.how = 0; PHONES.pick(q); masters.forEach(m => m.draw()); save(); }; b.onclick = () => PHONES.drop(q); d.append(t, a, b); return d; })); if (l.length) { const d = el('div', 'aphone'), a = el('button', '', 'Show'), main = !PHONES.scene.length; a.type = 'button'; a.setAttribute('aria-pressed', main); a.onclick = () => PHONES.pick(null); d.append(el('span', '', source === 'street' ? 'Made-up street' : source === 'film' ? 'Film' : 'Main camera'), a); $('phonelist').append(d); } }
}
function street() { SEES.wipe(); wantCamera = false; clearTimeout(lost.timer); stopStream(); video.pause(); source = 'street'; engine.forget(); STEADY.forget(); NIGHT.forget(); say('A made-up street, to try things out.'); face(); }

// ---- the picture size
let ratio = 16 / 9; const sourceRatio = () => source === 'street' ? 16 / 9 : video.videoWidth ? clamp(video.videoWidth / video.videoHeight, .5, 2) : ratio;
const SHAPES = { '16:9': 16 / 9, '4:3': 4 / 3, '1:1': 1, '4:5': .8, '9:16': 9 / 16 }, phone = matchMedia('(pointer:coarse) and (max-width:900px)').matches;
const SIZES = { light: [854, 60, .56], normal: [1280, phone ? 64 : 96, phone ? .4 : .5], high: [1920, 110, .5] };
function resize() { const [long, layers, share] = SIZES[S.quality], r = ratio = SHAPES[S.shape] || sourceRatio(), even = n => Math.round(n / 2) * 2; engine.size(r >= 1 ? long : even(long * r), r >= 1 ? even(long / r) : long, layers, share); $('stage').style.setProperty('--shape', r); setTimeout(framed, 50); $('stage').classList.toggle('tall', r < 1); fill(); }
// as the camera sees, also after the phone is turned; in full screen a picture of nearly the same shape fills the whole screen
// how large the picture shows, and how much of it full screen cuts off at the sides
function framed() { const a = canvas.clientWidth / canvas.width, b = canvas.clientHeight / canvas.height, cut = getComputedStyle(canvas).objectFit === 'cover', k = cut ? Math.max(a, b) : Math.min(a, b); SEES.scale = Math.max(.1, k); if (!(k > 0)) return; // the notch and the bar of a phone count as cut off too
  const css = getComputedStyle(document.documentElement), safe = q => document.body.classList.contains('full') ? parseFloat(css.getPropertyValue('--safe-' + q)) || 0 : 0, side = (box, long, p, q) => Math.max(0, (Math.max(safe(p), safe(q)) - (box - long * k) / 2) / (long * k));
  SEES.edge = [side(canvas.clientWidth, canvas.width, 'l', 'r'), side(canvas.clientHeight, canvas.height, 't', 'b')]; MIDNIGHT.cut = SEES.edge[0]; }
const fill = () => { const q = ratio / (innerWidth / innerHeight); $('stage').classList.toggle('fill', S.shape === 'Auto' && Math.max(q, 1 / q) < 1.4); };
new ResizeObserver(() => $('stage').style.setProperty('--stageh', $('stage').clientHeight + 'px')).observe($('stage')); addEventListener('resize', () => fill());

// ---- every frame
const canvas = $('picture'); let engine = null, showPeople = false, before = 0, slowFor = 0, shot = null, ticks = 0, streetTime = 12, seen = 0, covered = false; const topSheet = document.createElement('canvas'), ghostSheet = document.createElement('canvas');
function step(dt, now) {
  let src = streetCanvas, w = STREET.W, h = STREET.H, fresh = true;
  if (source === 'street') { streetTime += dt; STREET.paint(streetCtx, streetTime); }
  else {
    src = video; w = video.videoWidth; h = video.videoHeight; fresh = video.readyState >= 2 && video.currentTime !== lastTime; if (fresh) { lastTime = video.currentTime; lastMoved = now; }
    if (source === 'camera' && stream && now - lastMoved > 8000) { lastMoved = now; lost(); }
    if (!w) { w = 16; h = 9; fresh = false; }
  }
  made = source === 'street'; // the made-up street knows its own people; as soon as a phone covers it, the machine has to look
  if (PHONES.open || PHONES.over) { const r = PHONES.draw(dt, S.phones, ratio, { src, w, h, fresh }); if (r.over) { if (made) GHOSTS.forget(); made = false; src = PHONES.sheet; w = src.width; h = src.height; fresh = r.news; } if (r.over !== covered) { covered = r.over; if (source === 'street') SEES.wipe(); } if (r.cut) { SEES.wipe(); engine.learn(); } }
  const heard = HEARS.hear(dt, seen, S.music.on, S.music), byHits = S.party.on && heard.on && S.music.next > 0; if (heard.hit && byHits && ++beats >= HITS[S.music.next]) left = 0;
  const twelve = MIDNIGHT.busy(S.midnight); if (twelve) { left = Math.max(left, 5); held = Math.max(held, 5); beats = 0; } else if (S.midnight.on && S.midnight.when < MIDNIGHT.clock() - 80000) { S.midnight.on = 0; face(); save(); } // nothing else changes the look meanwhile
  if (S.party.on) { left -= dt; if (byHits && beats < HITS[S.music.next] && left <= 0 && silent < 45) left = .5; if (left <= 0) { beats = 0; nextByItself(); } } silent = heard.hit ? 0 : silent + dt;
  MIDNIGHT.sound(S.midnight); watch(dt);
  if (heard.drop && S.music.on && S.music.drop && S.party.on && !twelve) left = 0; // the party's look changes at the drop too
  const v = values(dt); seen += dt; const crowned = !!(S.music.on && heard.on && S.music.crown), sparkle = !!(S.music.on && heard.on && jobs() && heard.calm < .5);
  const need = { things: ['vanish', 'swap', 'squares', 'crowd', 'threads', 'paths', 'closeups'].some(k => S.on[k] || v[k] > 0) || S.music.on && (S.music.people || S.music.jobs || S.music.crown) > 0 || (S.watch && S.rules.some(r => r.see !== 'hands')), bodies: ['bodies', 'masks'].some(k => S.on[k] || v[k] > 0) || (S.on.paths || v.paths > 0) && S.set['paths.from'] === 3 || (S.watch && S.rules.some(r => r.see === 'hands')) || !!(S.booth.on && S.booth.hands) || crowned, faces: !!(S.on.masks || v.masks > 0), odd: v['masks.odd'], shapes: S.by > 0 || twelve || S.on.swap || v.swap > 0 };
  const night = NIGHT.see(src, w, h, fresh ? dt : 0, made ? 0 : S.night); v.night = made ? null : night;
  if (fresh || made) SEES.look(src, w, h, dt, seen, need, made ? STREET.people : null, say); if (SEES.mask?.fresh) { engine.setShapes(SEES.mask); SEES.mask.fresh = false; }
  if (crowned || sparkle || STAR.busy) { const folk = SEES.folk; if (crowned && (fresh || made)) STAR.watch(src, w, h, dt, folk, heard); STAR.step(dt, folk, heard, { crown: crowned, sparks: sparkle, headOf: SEES.headOf, wide: w / h }); }
  v.help = v.how > .5 && (fresh || !roomHelp.last) ? roomHelp.last = roomHelp(src, w, h, dt, SEES.mask, SEES.things.filter(q => q.kind === 'person' && q.a > .3)) : v.how > .5 ? { ...roomHelp.last, move: null, lost: false } : null;
  engine.frame(src, w, h, fresh, dt, v, (where, W, H, moments, fit) => { fitted = fit; let c = SEES.paint(where, W, H, moments, fit, S.mirror, v, src, w, h); if (where === 'top' && STAR.busy) { if (!c) { c = topSheet; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } c.getContext('2d').clearRect(0, 0, W, H); } STAR.paint(c.getContext('2d'), W, H, x => { x = (x - .5) / fit[0]; return (S.mirror ? .5 - x : .5 + x) * W; }, y => ((y - .5) / fit[1] + .5) * H, seen, heard, SEES.edge); } if (where === 'glitch' && S.ghosts.on) { if (!c) { c = ghostSheet; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } c.getContext('2d').clearRect(0, 0, W, H); } const x = c.getContext('2d'); x.save(); const n = GHOSTS.paint(x, W, H, dt, S); x.restore(); if (!n && c === ghostSheet) c = null; } if (where === 'top' && twelve) { if (!c) { c = topSheet; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } c.getContext('2d').clearRect(0, 0, W, H); } MIDNIGHT.paint(c.getContext('2d'), W, H, dt, S.midnight, src, w, h, SEES.mask, made ? STREET.people : SEES.things.filter(q => q.kind === 'person'), x => { x = (x - .5) / fit[0]; return (S.mirror ? .5 - x : .5 + x) * W; }, y => ((y - .5) / fit[1] + .5) * H); } return c; });
  if (S.ghosts.on && source !== 'none') GHOSTS.remember(dt, S, engine.state.boot > 0 ? 0 : engine.state.busy, engine.peek);
  BOOTH.after(dt, S, canvas, SEES.handsUp() > 0, developed);
}
// the second window keeps the picture going when it covers this one
function loop2() { if (!SCREEN.on) { loop2.on = false; return; } try { SCREEN.win.requestAnimationFrame(loop2); } catch (e) { loop2.on = false; return; } if (performance.now() - before > 60) picture(performance.now()); }
function loop(now) { requestAnimationFrame(loop); picture(now); }
function picture(now) {
  const gap = now - before; if (gap < 30) return; before = now;
  if (engine.gl.isContextLost()) return;
  try { step(Math.min(.12, gap / 1000), now); } catch (e) { console.error(e); if (!loop.told) { loop.told = 1; say('Something went wrong in the picture: ' + e.message, 1); } }
  const code = PHONES.open && S.phones.big === 1 && PHONES.ready; net = code ? PHONES.wifi(wifi.name, wifi.pass) : ''; SCREEN.show(canvas, BOOTH.number, code, net); if ($('stagecode').hidden === code) $('stagecode').hidden = !code; if (code && stageMade !== PHONES.link() + net) { stageMade = PHONES.link() + net; twoCodes($('stagecode'), net); }
  if (shot) { const f = shot; shot = null; canvas.toBlob(f, 'image/png'); }
  if (S.shape === 'Auto' && !recorder && Math.abs(sourceRatio() - ratio) > .02) { resize(); SEES.wipe(); }
  faceBooth(); if (++ticks % 12 === 0) { $('ghostsnow').textContent = !S.ghosts.on ? 'off' : GHOSTS.count ? GHOSTS.count + ' remembered' : GHOSTS.taking ? 'remembering' : 'waiting for people'; framed(); $('midnightleft').textContent = MIDNIGHT.trying ? 'trying it' : S.midnight.on ? 'in ' + long((S.midnight.when - MIDNIGHT.clock()) / 1000) : 'off'; $('watchset').hidden || [...document.querySelectorAll('.rule b')].forEach((b, i) => { const r = S.rules[i]; if (r) b.textContent = !S.watch ? '' : i === ruled ? 'shows' : r.see[0] === 'p' ? 'now: ' + SEES.count('person') : since[i] > .3 ? 'sees it' : 'waits'; }); if (!$('musicset').hidden) { const h = HEARS.state; $('loud').style.width = h.raw * 100 + '%'; $('loud').style.opacity = h.open ? 1 : .35; $('gateline').style.left = S.music.gate * 100 + '%'; $('hit').classList.toggle('lit', h.quick > .55); $('hit').textContent = h.on && h.sure > .35 ? Math.round(h.tempo) + ' bpm' : 'hit'; [...$('bars').children].forEach((b, i) => b.style.transform = 'scaleY(' + (.04 + .96 * h.bands[i].v).toFixed(2) + ')'); } $('busy').style.width = Math.min(100, engine.state.busy * 160) + '%'; if (S.party.on) $('left').textContent = morph ? 'morphing' : 'next in ' + sec(Math.max(0, left)); if (recorder) $('rec').textContent = 'Stop ' + clockText((now - recStart) / 1000); }
  // too heavy for this computer (or it got hot): go one size down rather than stutter all night
  slowFor = gap > 75 && gap < 1000 ? slowFor + gap : Math.max(0, slowFor - gap * .5); if (slowFor > 9000 && S.quality !== 'light' && !recorder && !self.noAuto) { slowFor = 0; S.quality = S.quality === 'high' ? 'normal' : 'light'; resize(); face(); save(); say('Picture made smaller so that it runs smoothly.'); }
}
const long = s => s < 0 ? '0:00' : s < 3600 ? clockText(s) : Math.floor(s / 3600) + ' h ' + String(Math.floor(s % 3600 / 60)).padStart(2, '0');
const clockText = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

// ---- saving
let recorder = null, recStart = 0, downloads = null, inClaude = false;
if (self.claude?.use) { inClaude = true; claude.use('downloads').then(d => downloads = d).catch(() => {}); }
const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + '.' + p(d.getMinutes()) + '.' + p(d.getSeconds()); };
async function keepFile(blob, name) {
  if (inClaude) { if (!downloads) { say('Saving does not work in this view.', 1); return; } try { await downloads.save({ filename: name, data: blob }); say('Saved ' + name); } catch (e) { say(e.code === 'declined' ? 'Not saved.' : 'Could not save (' + (e.code || e.message) + ').', 1); } return; }
  if (phone && navigator.canShare) { const f = new File([blob], name, { type: blob.type }); if (navigator.canShare({ files: [f] })) try { await navigator.share({ files: [f] }); say('Done with ' + name); return; } catch (e) { if (e.name === 'AbortError' && blob.type.startsWith('image/')) { say('Not saved.'); return; } } } // the phone's own sheet, with Save to Photos
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); say('Saved ' + name);
}
const snapshot = () => shot = b => b && keepFile(b, 'Chaos Camera ' + stamp() + '.png');
function record() {
  if (recorder) { recorder.stop(); return; }
  const type = self.MediaRecorder && ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)); if (!type || !canvas.captureStream) { say('This browser can’t record. Try Chrome or Safari.', 1); return; }
  const parts = [], tape = canvas.captureStream(30); let r; try { r = new MediaRecorder(tape, { mimeType: type, videoBitsPerSecond: S.quality === 'high' ? 16e6 : 9e6 }); } catch (e) { say('Recording did not start.', 1); return; }
  r.ondataavailable = e => e.data.size && parts.push(e.data); r.onerror = () => say('The recording broke off.', 1);
  r.onstop = () => { recorder = null; tape.getTracks().forEach(t => t.stop()); face(); if (parts.length) keepFile(new Blob(parts, { type: type.split(';')[0] }), 'Chaos Camera ' + stamp() + (type.includes('mp4') ? '.mp4' : '.webm')); };
  r.start(1000); recorder = r; recStart = performance.now(); face();
}

// ---- full screen, and staying awake
let lock = null; async function awake() { const need = S.party.on || S.midnight.on || MIDNIGHT.trying || SCREEN.on || PHONES.open || document.body.classList.contains('full'); try { if (need && !lock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.onrelease = () => lock = null; } else if (!need && lock) { await lock.release(); lock = null; } } catch (e) {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { awake(); if (source !== 'street') video.play().catch(() => {}); } });
async function full(on) { document.body.classList.toggle('full', on); try { if (on) await document.documentElement.requestFullscreen?.(); else if (document.fullscreenElement) await document.exitFullscreen(); } catch (e) {} awake(); if (on) idle(); else canvas.focus?.(); if (!on && phone && !document.documentElement.requestFullscreen && !navigator.standalone && !inClaude) say('To lose the browser’s bars too: Share, then Add to Home Screen, and open it from there.'); }
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) { document.body.classList.remove('full'); awake(); } });
let idler; function idle() { document.body.classList.remove('idle'); clearTimeout(idler); if (document.body.classList.contains('full')) idler = setTimeout(() => document.body.classList.add('idle'), 2500); }
['pointermove', 'pointerdown', 'keydown'].forEach(n => addEventListener(n, idle));

// ---- controls
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const toPlace = (d, v) => Math.pow((v - d.min) / (d.max - d.min), 1 / d.curve), fromPlace = (d, p) => d.min + (d.max - d.min) * Math.pow(p, d.curve);
function dragger(e, get, set, click) { // drag sideways to set 0..1; a press without a drag is a click; arrow keys work too
  let x0 = null, v0 = 0, moved = false;
  e.addEventListener('pointerdown', q => { if (q.button) return; x0 = q.clientX; v0 = get(); moved = false; e.setPointerCapture(q.pointerId); });
  e.addEventListener('pointermove', q => { if (x0 == null) return; const dx = q.clientX - x0; if (!moved && Math.abs(dx) < 5) return; if (!moved) { moved = true; x0 = q.clientX; return; } set(clamp(v0 + (q.clientX - x0) / (e.clientWidth * .9), 0, 1)); });
  e.addEventListener('pointerup', q => { if (x0 != null && !moved) click(q); x0 = null; }); e.addEventListener('pointercancel', () => x0 = null);
  e.addEventListener('keydown', q => { const d = { ArrowRight: .05, ArrowUp: .05, ArrowLeft: -.05, ArrowDown: -.05 }[q.key]; if (d) { set(clamp(get() + d, 0, 1)); q.preventDefault(); } else if (q.key === 'Enter' || q.key === ' ') { click(null); q.preventDefault(); q.stopPropagation(); } });
}
function control(id, d, get, set) {
  if (d.names) { const w = el('div', 'choice'); w.append(el('span', '', d.label)); const g = el('div', 'seg'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', d.label); d.names.forEach((n, i) => { const b = el('button', '', n); b.type = 'button'; b.onclick = () => { set(i); w.draw(); }; g.append(b); }); w.append(g); w.draw = () => [...g.children].forEach((b, i) => b.setAttribute('aria-pressed', i === get())); w.draw(); return w; }
  const w = el('div', 'bar'); w.id = 'bar-' + id.replace('.', '-'); w.tabIndex = 0; w.setAttribute('role', 'slider'); w.setAttribute('aria-label', d.label); w.setAttribute('aria-valuemin', 0); w.setAttribute('aria-valuemax', 100); const f = el('i'), v = el('b'); w.append(f, el('span', '', d.label), v);
  w.draw = () => { const p = toPlace(d, get()); f.style.width = p * 100 + '%'; v.textContent = d.show(get()); w.setAttribute('aria-valuenow', Math.round(p * 100)); w.setAttribute('aria-valuetext', d.show(get())); };
  dragger(w, () => toPlace(d, get()), p => { set(fromPlace(d, p)); w.draw(); }, q => { if (q) { set(fromPlace(d, clamp((q.clientX - w.getBoundingClientRect().left) / w.clientWidth, 0, 1))); w.draw(); } });
  w.addEventListener('dblclick', () => { set(d.def); w.draw(); }); w.draw(); return w;
}
const touched = () => { S.at = null; morph = null; face(); save(); };
const tiles = {}, clearers = {};
for (const g in GROUPS) {
  const box = el('section', 'group ' + g); const top = el('div', 'grouptop'), none = clearers[g] = el('button', '', 'Clear'); none.type = 'button'; none.setAttribute('aria-label', 'Clear ' + GROUPS[g]); none.title = 'Takes away only the effects under ' + GROUPS[g] + '.'; none.onclick = () => { KEYS.forEach(k => { if (FX[k].group === g) S.on[k] = 0; }); touched(); }; top.append(el('h2', '', GROUPS[g]), none); box.append(top); const row = el('div', 'tiles');
  KEYS.filter(k => FX[k].group === g).forEach(k => {
    const t = el('div', 'tile'); t.tabIndex = 0; t.setAttribute('role', 'slider'); t.setAttribute('aria-label', FX[k].name); t.setAttribute('aria-valuemin', 0); t.setAttribute('aria-valuemax', 100); t.title = FX[k].tip;
    const c = el('canvas'); c.width = 132; c.height = 84; const f = el('i'), n = el('span', '', FX[k].name), v = el('b'); t.append(f, c, n, v); tiles[k] = { t, c, f, v };
    dragger(t, () => S.on[k] ? S.amt[k] : 0, p => { S.amt[k] = Math.max(p, .01); S.on[k] = p > .015 ? 1 : 0; S.open = k; touched(); }, () => { if (S.on[k] && S.open !== k) S.open = k; else { S.on[k] = S.on[k] ? 0 : 1; S.open = k; } touched(); });
    row.append(t);
  }); box.append(row); $('groups').append(box);
}
let shown = '';
function settings() { if (shown !== S.open) { shown = S.open; const f = FX[S.open]; $('settings').className = 'panel ' + f.group; $('setname').textContent = f.name; $('settip').textContent = f.tip; $('innerfilm').hidden = S.open !== 'swap'; $('sets').replaceChildren(...Object.keys(f.set).map(s => control(S.open + '.' + s, f.set[s], () => S.set[S.open + '.' + s], v => { S.set[S.open + '.' + s] = v; S.at = null; morph = null; faceScenes(); save(); }))); } else [...$('sets').children].forEach(c => c.draw()); }
let keeping = false, midOpen = true;
const take = (q, at) => { morphTo(q, 1.2); S.at = at; if (S.party.on) left = S.party.every; const first = KEYS.find(k => S.on[k]); if (first && !S.on[S.open]) S.open = first; face(); save(); };
SCENES.forEach((q, i) => { const b = el('button', '', q.name); b.type = 'button'; b.onclick = () => take(q, i); $('scenes').append(b); });
S.mine.forEach((_, i) => { const b = el('button', '', i + 1); b.type = 'button'; b.onclick = () => { if (keeping) { const q = { name: 'Own ' + (i + 1), amt: {}, set: { ...S.set }, bw: S.bw }; KEYS.forEach(k => { if (S.on[k]) q.amt[k] = S.amt[k]; }); S.mine[i] = q; keeping = false; S.at = 'm' + i; rules(); say('Kept as ' + (i + 1) + ', in this browser.'); face(); save(); } else if (S.mine[i]) take(S.mine[i], 'm' + i); else say('Number ' + (i + 1) + ' is empty. Press Keep, then a number.'); }; $('mine').append(b); });
function faceScenes() { $('preset').textContent = typeof S.at === 'number' && SCENES[S.at] ? SCENES[S.at].name : ''; [...$('scenes').children].forEach((b, i) => b.setAttribute('aria-pressed', S.at === i)); [...$('mine').children].forEach((b, i) => { b.setAttribute('aria-pressed', S.at === 'm' + i); b.classList.toggle('empty', !S.mine[i]); b.setAttribute('aria-label', 'My own ' + (i + 1) + (S.mine[i] ? '' : ', empty')); }); $('keep').setAttribute('aria-pressed', keeping); $('mine').classList.toggle('keeping', keeping); }
function face() {
  KEYS.forEach(k => { const { t, c, f, v } = tiles[k], on = S.on[k], a = S.amt[k], key = on + '|' + Math.round(a * 50) + '|' + (S.set[k + '.look'] ?? S.set[k + '.colours'] ?? S.set[k + '.shape'] ?? ''); t.classList.toggle('on', !!on); t.classList.toggle('open', S.open === k); f.style.width = on ? a * 100 + '%' : 0; v.textContent = on ? Math.round(a * 100) : 'off'; t.setAttribute('aria-valuenow', on ? Math.round(a * 100) : 0); t.setAttribute('aria-valuetext', v.textContent); if (t.key !== key) { t.key = key; drawTile(c.getContext('2d'), k, on ? a : .6, S.set); } });
  for (const g in clearers) clearers[g].style.visibility = KEYS.some(k => FX[k].group === g && S.on[k]) ? '' : 'hidden';
  settings(); faceScenes();
  [['camera', source === 'camera' || (wantCamera && !!lost.timer && source === 'camera')], ['film', source === 'film'], ['street', source === 'street']].forEach(([i, on]) => $(i).setAttribute('aria-pressed', on));
  $('party').setAttribute('aria-pressed', !!S.party.on); $('left').textContent = S.party.on ? $('left').textContent : 'off'; $('partyset').hidden = !S.party.on;
  $('watch').setAttribute('aria-pressed', !!S.watch); $('watchset').hidden = !S.watch; $('watch').querySelector('b').textContent = S.watch ? 'on' : 'off'; $('midnight').setAttribute('aria-pressed', !!S.midnight.on); $('midnightset').hidden = !S.midnight.on && !MIDNIGHT.trying && !midOpen; $('trymidnight').textContent = MIDNIGHT.trying ? 'Stop trying' : 'Try the last 20 seconds now'; for (const k of ['ghosts', 'booth']) { $(k).setAttribute('aria-pressed', !!S[k].on); $(k + 'set').hidden = !S[k].on; } $('booth').querySelector('b').textContent = S.booth.on ? 'open' : 'off'; $('snap').hidden = !S.booth.on; $('music').setAttribute('aria-pressed', !!S.music.on); $('musicset').hidden = !S.music.on; $('music').querySelector('b').textContent = S.music.on ? 'listening' : 'off'; $('bw').setAttribute('aria-pressed', !!S.bw); $('mirror').setAttribute('aria-pressed', !!S.mirror); $('show').setAttribute('aria-pressed', showPeople); $('shape').value = S.shape; $('quality').value = S.quality; $('shape').disabled = $('quality').disabled = !!recorder;
  $('rec').textContent = recorder ? 'Stop' : 'Record'; $('rec').classList.toggle('going', !!recorder); if (masters) masters.forEach(m => m.draw());
}
let masters = null;
function start() {
  try { engine = makeEngine(canvas); } catch (e) { console.error(e); $('nogl').hidden = false; $('nogl').textContent = 'The picture could not start: ' + e.message; return; }
  if (!engine) { $('nogl').hidden = false; return; }
  resize();
}
start();
masters = [];
const add = (to, o, defs, k) => { const c = control(to + '-' + k, defs[k], () => o[k], v => { o[k] = v; if (k === 'every' && S.party.on) left = Math.min(left, v); save(); }); masters.push(c); $(to).append(c); };
add('master', S, MASTER, 'strength'); add('master', S, MASTER, 'night'); ['by', 'memory', 'sense', 'forget'].forEach(k => add('deep', S, MASTER, k)); ['most', 'traces', 'every', 'flow', 'morph', 'vision', 'from', 'wander'].forEach(k => add('partyset', S.party, PARTY, k));
Object.keys(PHONE).forEach(k => add('phonectl', S.phones, PHONE, k)); masters.push({ draw: () => { facePhones.word = PHONES.open ? facePhones.word : ''; facePhones(); } });
Object.keys(MUSIC).forEach(k => { add('musicset', S.music, MUSIC, k); if (k === 'drop') { const b = el('button', '', 'Try the drop now'); b.type = 'button'; b.id = 'trydrop'; b.onclick = () => { if (!HEARS.state.on) { say('Switch Music on first.', 1); return; } S.music.drop = 1; HEARS.tryDrop(); masters.forEach(m => m.draw()); save(); say('Calm for six seconds, then the drop.'); }; $('musicset').append(b); } if (k !== 'turns') return; // which moves are in the mix: press one to take it out or put it back
  const w = el('div', 'choice'), g = el('div', 'seg'); w.append(el('span', '', 'Moves in the mix'), g); g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Moves in the mix'); STEPS.forEach((n, i) => { const b = el('button', '', n); b.type = 'button'; b.onclick = () => { S.music.mix[i] = S.music.mix[i] ? 0 : 1; if (S.music.mix[i]) { steps.now = [i, -1]; steps.left = [4, 8, 16, 32][S.music.turns]; } w.draw(); save(); }; g.append(b); }); w.draw = () => [...g.children].forEach((b, i) => b.setAttribute('aria-pressed', !!S.music.mix[i])); w.draw(); masters.push(w); $('musicset').append(w); });
async function mics() { try { const list = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId); $('mic').replaceChildren(...list.map((d, i) => new Option(d.label || 'Microphone ' + (i + 1), d.deviceId, false, d.deviceId === S.mic))); $('microw').hidden = list.length < 2; } catch (e) {} }
$('mic').onchange = e => { S.mic = e.target.value; setMusic(true); };
Object.keys(GHOST).forEach(k => add('ghostctl', S.ghosts, GHOST, k)); Object.keys(PHOTO).forEach(k => add('boothctl', S.booth, PHOTO, k));
$('ghosts').onclick = () => { S.ghosts.on = S.ghosts.on ? 0 : 1; if (!S.ghosts.on) GHOSTS.stop(); face(); save(); }; $('forget').onclick = () => { GHOSTS.forget(); say('Everybody is forgotten.'); };
$('booth').onclick = () => { S.booth.on = S.booth.on ? 0 : 1; if (!S.booth.on) { BOOTH.cancel(); $('fresh').hidden = true; } face(); save(); };
const snap = () => { $('fresh').hidden = true; if (BOOTH.going) BOOTH.cancel(); else BOOTH.begin(S); }; $('snap').onclick = $('snap2').onclick = snap;
const photoName = q => { const p = n => String(n).padStart(2, '0'), d = q.at; return 'Photo booth ' + d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + '.' + p(d.getMinutes()) + '.' + p(d.getSeconds()) + '.jpg'; };
let newest = null, showFor = 0; const savePhoto = q => { q.saved = true; keepFile(q.blob, photoName(q)); strip(); }, binPhoto = q => { BOOTH.drop(q); if (q === newest) { newest = null; $('fresh').hidden = true; } strip(); };
function strip() { $('strip').replaceChildren(...BOOTH.kept.map(q => { const d = el('div', 'photo' + (q.saved ? ' saved' : '')), i = el('img'), s = el('button', '', q.saved ? 'Save again' : 'Save'), x = el('button', '', 'Delete'); i.src = q.url; i.alt = 'Picture of ' + q.at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); s.type = x.type = 'button'; s.onclick = () => savePhoto(q); x.onclick = () => binPhoto(q); d.append(i, s, x); return d; })); $('stripnote').textContent = BOOTH.kept.length ? 'The last twelve stay here until this page is closed. Save the ones you like.' : 'No pictures yet.'; }
function developed(q) { newest = q; showFor = performance.now() + 12000; $('freshpic').src = q.url; $('fresh').hidden = false; strip(); }
$('freshsave').onclick = () => { if (newest) savePhoto(newest); $('fresh').hidden = true; }; $('freshbin').onclick = () => { if (newest) binPhoto(newest); }; $('freshlater').onclick = () => $('fresh').hidden = true; strip();
function faceBooth() { const n = BOOTH.number, c = $('count'); if (c.hidden === !!n) c.hidden = !n; if (n) { if (c.textContent !== String(n)) c.textContent = n; c.style.opacity = Math.min(1, 1.6 - BOOTH.part * 1.3); } const s = BOOTH.going ? 'Stop' : 'Take a picture'; if ($('snap').textContent !== s) $('snap').textContent = $('snap2').textContent = s; if (!$('fresh').hidden && performance.now() > showFor) $('fresh').hidden = true; }
async function setMusic(on) { if (on) { try { await HEARS.start(S.mic); S.music.on = 1; mics(); say('Listening. The sound stays on this device and nothing is played.'); } catch (e) { S.music.on = 0; say(e.name === 'NotAllowedError' ? 'The microphone was not allowed. Allow it in the browser’s address bar, then press Music again.' : 'No microphone could be used (' + (e.name || e.message) + ').', 1); } } else { S.music.on = 0; HEARS.stop(); } face(); save(); }
function setMidnight(on) { const m = S.midnight; m.on = on ? 1 : 0; MIDNIGHT.wake(); if (on) clockCheck(); if (on) { m.when = MIDNIGHT.target(m.at); say('Midnight is ready. Leave this page open and the computer or phone plugged in.'); } else MIDNIGHT.stop(); awake(); face(); save(); }
$('midnight').onclick = () => setMidnight(!S.midnight.on); $('trymidnight').onclick = () => { if (MIDNIGHT.trying) MIDNIGHT.stop(); else { MIDNIGHT.wake(); MIDNIGHT.try(); $('stage').scrollIntoView({ block: 'nearest' }); } awake(); face(); }; $('midat').value = S.midnight.at; $('midword').value = S.midnight.word;
$('midat').onchange = e => { S.midnight.at = e.target.value || '00:00'; if (S.midnight.on) S.midnight.when = MIDNIGHT.target(S.midnight.at); save(); }; $('midword').oninput = e => { S.midnight.word = e.target.value.slice(0, 24); save(); };
{ const c = control('midnight-numbers', C('Counts from', ['60', '10']), () => S.midnight.numbers, v => { S.midnight.numbers = v; save(); }); $('midnumbers').append(c); const m = S.midnight; $('midnumbers').append(control('midnight-sound', C('Sound', ['Bells', 'Drums', 'Off']), () => m.sound, v => { m.sound = v; save(); }), control('midnight-volume', R('Volume', 0, 1, .7, pct), () => m.volume, v => { m.volume = v; save(); })); }
const clockCheck = () => MIDNIGHT.checkClock().then(off => { if (off) { S.midnight.when = MIDNIGHT.target(S.midnight.at); say('This device’s clock is ' + Math.round(Math.abs(off) / 1000) + ' seconds ' + (off > 0 ? 'late' : 'early') + '. Midnight goes by the right time.'); } });
addEventListener('pointerdown', () => { if (S.midnight.on && S.midnight.sound < 2) MIDNIGHT.wake(); }); if (S.midnight.on) { clockCheck(); if (S.midnight.sound < 2) say('Midnight is on. Touch the page once so that it may sound.'); }
$('music').onclick = () => setMusic(!S.music.on); $('watch').onclick = () => { S.watch = S.watch ? 0 : 1; ruled = -1; held = 0; since.length = 0; face(); save(); };
function rules() {
  const pick = (names, now, f, name) => { const s = el('select'); s.setAttribute('aria-label', name); names.forEach(([v, t]) => s.append(new Option(t, v, false, v === now))); s.onchange = () => { f(s.value); ruled = -1; save(); }; return s; };
  $('rules').replaceChildren(...S.rules.map((r, i) => { const d = el('div', 'rule'), x = el('button', '', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Remove'); x.onclick = () => { S.rules.splice(i, 1); since.length = 0; ruled = -1; rules(); save(); }; d.append(pick(Object.entries(SIGHTS), r.see, v => r.see = v, 'When it sees'), el('span', '', 'show'), pick([...SCENES.map(q => [q.name, q.name]), ...S.mine.map((q, j) => q && ['Own ' + (j + 1), 'My own ' + (j + 1)]).filter(Boolean), ['Surprise', 'A surprise']], r.show, v => r.show = v, 'Show'), el('b'), x); return d; }));
}
$('addrule').onclick = () => { if (S.rules.length < 12) S.rules.push({ see: 'p2', show: 'Surprise' }); rules(); save(); }; rules();
$('camera').onclick = () => { retry = 0; clearTimeout(lost.timer); camera(); }; $('film').onclick = () => $('file').click(); $('file').onchange = e => { film(e.target.files[0]); e.target.value = ''; }; $('street').onclick = street; $('phones').onclick = () => phones(); $('phonesoff').onclick = leavePhones; $('phonesfold').onclick = () => { unfolded = false; facePhones(); $('phones').focus(); }; addEventListener('keydown', e => { if (e.key === 'Escape' && unfolded && !document.body.classList.contains('full')) { unfolded = false; facePhones(); $('phones').focus(); } }); $('newcode').onclick = () => { PHONES.renew(); say('Making a new code. The old one no longer works.'); }; $('copylink').onclick = () => navigator.clipboard.writeText(PHONES.link()).then(() => say('Link copied.'), () => say(PHONES.link())); $('second').onclick = async () => { if (SCREEN.on) { SCREEN.close(); return; } if (inClaude) { say('The second screen works on the website: gdinello.github.io/camera-control', 1); return; } if (await SCREEN.open()) say('Move the new window to the projector and click in it to fill the screen.'); else say('The browser blocked the new window. Allow pop-ups for this page, then press again.', 1); }; SCREEN.changed = () => { $('second').setAttribute('aria-pressed', SCREEN.on); if (SCREEN.on && !loop2.on) { loop2.on = true; loop2(); } }; SCREEN.wake = awake; $('innerfilm').onclick = () => $('file2').click(); $('file2').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const q = dressed.film || document.createElement('video'); q.muted = q.loop = q.playsInline = true; q.setAttribute('playsinline', ''); if (q.src) URL.revokeObjectURL(q.src); q.src = URL.createObjectURL(f); q.play().then(() => { dressed.film = q; S.set['swap.kind'] = 2; S.at = null; say('People are now a window onto ' + f.name + '.'); face(); save(); }).catch(() => say('This browser can’t play that film. Try an MP4.', 1)); }; $('which').onchange = e => { S.camera = e.target.value; camera(); };
$('rec').onclick = record; $('shot').onclick = snapshot; $('fullb').onclick = () => full(true); $('leave').onclick = () => full(false); $('party').onclick = () => setParty(!S.party.on); $('dice').onclick = () => take(surprise(), null); $('alloff').onclick = () => { S.watch = 0; S.bw = 0; if (S.ghosts.on) { S.ghosts.on = 0; GHOSTS.stop(); } if (S.party.on) setParty(false); if (MIDNIGHT.trying) MIDNIGHT.stop(); morphTo({ amt: {}, set: { ...S.set }, bw: 0 }, .6); S.at = null; face(); save(); };
$('keep').onclick = () => { keeping = !keeping; faceScenes(); if (keeping) say('Now press a number to keep this look there.'); };
$('bw').onclick = () => { S.bw = S.bw ? 0 : 1; face(); save(); }; $('mirror').onclick = () => { S.mirror = S.mirror ? 0 : 1; engine.forget(); STEADY.forget(); NIGHT.forget(); face(); save(); }; $('show').onclick = () => { showPeople = !showPeople; face(); }; $('learn').onclick = () => { engine.learn(); say('Learning the empty scene. Stay out of the picture for three seconds.'); };
$('shape').onchange = e => { S.shape = e.target.value; resize(); save(); }; $('quality').onchange = e => { S.quality = e.target.value; slowFor = 0; resize(); save(); };
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; const k = e.key.toLowerCase(); if (k === 'escape' && document.body.classList.contains('full')) full(false); else if (k === 'f') full(!document.body.classList.contains('full')); else if (k === 'r') record(); else if (k === 's') snapshot(); else if (k === 'p') setParty(!S.party.on); else if (k === 'm') setMusic(!S.music.on); else if (k === 'd') $('dice').click(); });
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); film(e.dataTransfer.files[0]); });
canvas.addEventListener('dblclick', () => full(!document.body.classList.contains('full')));
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); say('The graphics card took a break. Starting again…', 1); }); canvas.addEventListener('webglcontextrestored', () => { start(); say('Running again.'); });
if (S.party.on) left = 5;
if (engine) { if (S.music.on) { S.music.on = 0; navigator.permissions?.query({ name: 'microphone' }).then(p => p.state === 'granted' && setMusic(true)).catch(() => {}); } face(); awake(); requestAnimationFrame(loop); $('second').hidden = phone; let had = 0; try { had = sessionStorage.getItem('camera-control-phones'); } catch (e) {} if (had && !elsewhere()) phones(true); if (!inClaude && navigator.permissions) navigator.permissions.query({ name: 'camera' }).then(p => p.state === 'granted' && (S.party.on || S.midnight.on || had) && source === 'street' && had !== 'street' && camera()).catch(() => {}); }
