// The short guide: the way of the picture through the instrument, three ways to begin, and what each panel is for.
const GUIDE = (() => {
  const d = document.createElement('dialog'); d.id = 'guide'; d.setAttribute('aria-labelledby', 'guidehead'); let made = false; const close = () => d.close(), to = (tab, then) => () => { close(); UI.go(tab); then?.(); };
  const PATH = [['input', 'Input', 'Cameras, phones, films'], ['gen', 'Generative', 'Patterns without a camera'], ['vision', 'Computer vision', 'What the machine sees'], ['effects', 'Effects', 'Time, traces, material, figure'], ['mask', 'Masks', 'Where it applies'], ['grade', 'Grade', 'Light, colour, lens'], ['map', 'Mapping', 'Onto real surfaces']];
  const START = [
    ['Look', 'Open a camera. Then go through the studies. Each one is a starting point whose settings you can change.', 'Open the studies', 'sequence'],
    ['Combine', 'Open a second camera, or open the card of the first and duplicate it one second later. Then choose Grid, Strips or Layers as the arrangement.', 'Open the inputs', 'input'],
    ['Project', 'Start the mapping and drag the corners of the surface onto a wall or an object. Send it out with Second window.', 'Open the mapping', 'map']];
  const MORE = [
    ['Modulation', 'Connects sound, movement, hands, zones, a MIDI controller or OSC to any setting. Zones are areas of the picture that react to people.'],
    ['Studies', 'Starting points, your own states and an automatic sequence that morphs between them. Triggers call up a state when something is seen. Save the whole setup here as a project file.'],
    ['A and B', 'A is the picture you work on. B is a second input held ready: Transfer puts its people into the room of A, and masks, Isolate and Displace can use it too.'],
    ['Several cameras', 'With the arrangement One at a time, the machine can choose: the most people, the nearest person, who faces the camera, or a raised hand.'],
    ['Posture memory', 'In Effects, under Figure. An earlier picture with the same posture takes a person’s place. Add Absence to see only the past.'],
    ['Order and limits', 'Several effects at once form a chain. At the end of Effects you can change its order. Under the plus of an effect, “Within” limits it to figures, surroundings or movement.'],
    ['Generative', 'Forty generators in five groups make patterns, up to three in layers. “Line and edge” makes the marks spiky, square, rough or torn. “Shaped by” lets brightness, figures, movement or sound decide where the marks are. A layer can also bend, cut or grow the one below. “Evolve” shows eight variations: tap the one you like. “Goes to” turns a pattern into an input, a surface or a mask.'],
    ['Light lines', 'In Mapping, + Light line lets you click along a real edge, such as a door frame. Light then moves along it, set off by time, sound, somebody in a zone, MIDI or OSC.'],
    ['In front of an audience', 'Hold keeps the second window and full screen still while you prepare the next look. Black fades them out and in. In Mapping, Lock protects the surfaces from a wrong touch.'],
    ['Undo', 'The two arrows under the picture step through your looks. A double press on a slider sets it back.'],
    ['People', 'Everything is computed on this device. The machine finds people, it does not identify them. Recall, Posture memory and recordings keep pictures of them: tell the people you film.']];
  function open() { const h = UI.h; if (!made) { made = true; d.append(h('div', { class: 'gtop' }, h('h2', { id: 'guidehead' }, 'Short guide'), h('button', { class: 'icon', 'aria-label': 'Close', onclick: close }, '×')), h('p', {}, 'The picture passes through the panels from left to right. What comes later works on what came before.'), h('div', { class: 'path' }, PATH.map(([k, n, t]) => h('button', { onclick: to(k) }, h('b', {}, n), h('span', {}, t)))), h('h3', {}, 'Three ways to begin'), h('div', { class: 'begin' }, START.map(([n, t, b, k]) => h('div', {}, h('b', {}, n), h('p', {}, t), h('button', { class: 'small', onclick: to(k) }, b)))), h('h3', {}, 'Good to know'), h('dl', {}, MORE.map(([n, t]) => [h('dt', {}, n), h('dd', {}, t)])), h('p', { class: 'keys2' }, 'A click on the name of a setting resets it. Keys: F full screen, S still, R record, C clear, X chance, B computer vision alone, 1 to 9 own states, H this guide.')); document.body.append(d); d.addEventListener('click', e => { if (e.target === d) close(); }); } if (!d.open) d.showModal(); d.scrollTop = 0; }
  return { open, close, get on() { return d.open; } };
})();
