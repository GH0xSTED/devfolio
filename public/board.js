// J13: thirteen pins, one per semitone from C to C. Each press sounds a note and
// sends a signal down that pin's trace to the game it is wired to.
const NOTES = ['C', 'C sharp', 'D', 'D sharp', 'E', 'F', 'F sharp', 'G', 'G sharp', 'A', 'A sharp', 'B', 'high C'];
const housing = document.getElementById('pins'), svg = document.getElementById('traces');
const tiles = [...document.querySelectorAll('.tile')], calm = matchMedia('(prefers-reduced-motion: reduce)');
let audio, signals = [];

const pins = NOTES.map((note, i) => {
  const b = document.createElement('button');
  b.className = 'pin'; b.type = 'button'; b.setAttribute('aria-label', `Pin ${i + 1}, ${note}`);
  housing.append(b);
  return b;
});

// Routes traces the way a board does: straight, one 45 degree run, straight, never crossing.
function route() {
  const box = svg.getBoundingClientRect(), stacked = tiles[1].offsetTop > tiles[0].offsetTop, pitch = stacked ? 9 : 16;
  const groups = stacked ? [[0, 12, tiles[0]]] : [[0, 6, tiles[0]], [7, 12, tiles[1]]];
  const lines = [];
  for (const [from, to, tile] of groups) {
    const t = tile.getBoundingClientRect(), centre = t.left + t.width / 2 - box.left, mid = (from + to) / 2;
    for (let i = from; i <= to; i++) {
      const p = pins[i].getBoundingClientRect(), x = p.left + p.width / 2 - box.left, end = centre + (i - mid) * pitch;
      lines.push({ x, end, tile, late: Math.abs(i - mid) * pitch * 0.41 });
    }
  }
  const bend = 14 + Math.max(...lines.map((l) => Math.abs(l.end - l.x) - l.late)), height = Math.ceil(bend + pitch * 6 * 0.41 + 22);
  svg.setAttribute('height', height);
  svg.innerHTML = lines.map((l) => {
    const y2 = bend + l.late, y1 = y2 - Math.abs(l.end - l.x), d = `M${l.x} 0V${y1}L${l.end} ${y2}V${height}`;
    return `<path class="cu" d="${d}"/><path class="sig" d="${d}"/>`;
  }).join('');
  signals = [...svg.querySelectorAll('.sig')].map((path, i) => ({ path, tile: lines[i].tile, length: path.getTotalLength() }));
}

function sound(i) {
  audio ??= new (window.AudioContext || window.webkitAudioContext)();
  audio.resume();
  const t = audio.currentTime, f = 261.63 * 2 ** (i / 12);
  for (const [ratio, level, fade] of [[1, 0.22, 1.1], [2, 0.07, 0.5], [4, 0.03, 0.18]]) {
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = 'triangle'; o.frequency.value = f * ratio;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + fade);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + fade);
  }
}

function light(tile) {
  tile.classList.add('lit'); clearTimeout(tile.timer);
  tile.timer = setTimeout(() => tile.classList.remove('lit'), 350);
}

function press(i) {
  sound(i);
  pins[i].classList.add('on'); setTimeout(() => pins[i].classList.remove('on'), 160);
  const { path, tile, length } = signals[i];
  if (calm.matches) return light(tile);
  path.style.strokeDasharray = `60 ${length + 60}`;
  path.animate([{ strokeDashoffset: 60, opacity: 1 }, { strokeDashoffset: -length, opacity: 1 }], { duration: 420, easing: 'linear' }).onfinish = () => light(tile);
}

// Press a pin, or hold and slide across them.
let last = -1;
const under = (e) => pins.indexOf(document.elementFromPoint(e.clientX, e.clientY));
housing.addEventListener('pointerdown', (e) => { const i = under(e); if (i < 0) return; last = i; press(i); });
addEventListener('pointermove', (e) => { if (last < 0) return; const i = under(e); if (i >= 0 && i !== last) { last = i; press(i); } });
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { last = -1; });
housing.addEventListener('click', (e) => { if (e.detail === 0) { const i = pins.indexOf(e.target); if (i >= 0) press(i); } }); // keyboard

route();
new ResizeObserver(route).observe(housing);
