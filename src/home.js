// j13.dev: one long circuit board. Scrolling flies the camera along it, stopping at each part.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeRenderer, reflections, paint, wood, random, block, drum, mesh, resistor, led, chip, capacitor, mats, FONT, calm, small } from './lib.js';

const canvas = document.getElementById('scene'), stops = [...document.querySelectorAll('[data-stop]')];
const GAP = 11, HALF = 7, START = -9, END = (stops.length - 1) * GAP + 5.2; // the board runs along z
const station = (i) => i * GAP;

const renderer = makeRenderer(canvas), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 0.5, 90);
const NIGHT = '#050b09'; scene.background = new THREE.Color(NIGHT); scene.fog = new THREE.Fog(NIGHT, 17, 34);
scene.environment = reflections(renderer, '#1b2324', [[-7, 7, -4, 3, 12, '#ffdfae', 9], [8, 8, 2, 2.2, 10, '#bcd9ff', 6], [0, 10, -9, 14, 2, '#ffffff', 5], [0, 3.5, 11, 18, 6, '#ffdcaa', 3.2], [-10, 2, 6, 5, 5, '#ffe7c4', 2.5], [0, -5, 8, 20, 8, '#ffd694', 2.1]]);
scene.environmentIntensity = 0.75; renderer.toneMappingExposure = 1.12;
const key = new THREE.DirectionalLight('#ffe2b8', 3.1); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 34 }); scene.add(key, key.target);

/* ----------------------------------------------------------- the board */
const TRACK = 0.17, wires = Array.from({ length: 13 }, (_, i) => []); // each pin's wire, as [x, z] corners
const side = (i) => (i % 2 ? -1 : 1); // which half of the board a part sits on
{ // the thirteen wires leave the connector and run the length of the board, swerving round each part
  const pin = (i) => (i - 6) * 0.62;
  for (let w = 0; w < 13; w++) {
    const pts = wires[w], off = (w - 6) * TRACK; let x = pin(w); pts.push([x, 0.55]);
    const go = (nx, z) => { const dx = nx - x; if (Math.abs(dx) < 1e-3) return; const order = (Math.sign(dx) > 0 ? -1 : 1) * off * 0.42, z0 = z + order; pts.push([x, z0], [nx, z0 + Math.abs(dx)]); x = nx; };
    { const nx = off, dx = nx - x, z1 = 5.9 + Math.abs(off) * 0.42; pts.push([x, z1 - Math.abs(dx)], [nx, z1]); x = nx; }
    for (let s = 1; s < stops.length - 1; s++) go(off - side(s) * 1.15, station(s) - 4.1);
    go(off, station(stops.length - 1) - 4.6);
    const fx = (w - 6) * 0.78, last = END - 3.4 - Math.abs(off) * 0.42; pts.push([x, last], [fx, last + Math.abs(fx - x)], [fx, END - 1.5]);
  }
}
const parts = []; // [x, z, half width, half depth]: ground already taken
const clear = (x, z, w, d) => {
  if (Math.abs(x) + w > HALF - 0.35 || z - d < START + 0.4 || z + d > END - 2.2) return false;
  for (const [a, b, c, e] of parts) if (Math.abs(a - x) < c + w && Math.abs(b - z) < e + d) return false;
  for (const line of wires) for (let i = 1; i < line.length; i++) { const [x0, z0] = line[i - 1], [x1, z1] = line[i]; const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.25)); for (let k = 0; k <= n; k++) if (Math.abs(x0 + (x1 - x0) * k / n - x) < w + 0.1 && Math.abs(z0 + (z1 - z0) * k / n - z) < d + 0.1) return false; }
  return true;
};
parts.push([0, 0, 4.9, 1.05], [-3.3, -3.6, 3.4, 2.1]);
for (let i = 1; i < stops.length - 1; i++) parts.push([side(i) * 3.35, station(i) + 0.75, 2.9, 3.3], [-side(i) * 4.6, station(i) + 0.2, 1.9, 1.9]);
parts.push([-3, station(stops.length - 1) - 0.6, 3.2, 2.1]);

const r = random(1313), smd = { r: [], c: [] }, silk = [], routes = [], vias = []; const loose = new THREE.Group(); scene.add(loose);
const count = { R: 0, C: 0, U: 0, L: 0, Y: 0 };
function scatter() {
  const tryPut = (w, d, fn, n, tries = 900) => { for (let t = 0; t < tries && n; t++) { const x = (r() * 2 - 1) * (HALF - 0.4), z = START + r() * (END - START); if (!clear(x, z, w, d)) continue; parts.push([x, z, w + 0.1, d + 0.1]); fn(x, z); n--; } };
  tryPut(0.95, 0.85, (x, z) => { const u = chip(1.25, 1.35, 8, ['STM32', 'J13 REV B', '2652'][count.U % 3]); u.position.set(x, 0, z); loose.add(u); silk.push([`U${++count.U}`, x - 0.55, z - 0.82]); }, 9);
  tryPut(0.6, 0.45, (x, z) => { const u = chip(0.52, 0.66, 4, 'LM358'); u.position.set(x, 0, z); loose.add(u); silk.push([`U${++count.U}`, x - 0.25, z - 0.46]); }, 16);
  tryPut(0.42, 0.42, (x, z) => { const c = capacitor(0.3, 0.75 + r() * 0.3, r() < 0.6 ? '#1b1d22' : '#1d2c52'); c.position.set(x, 0, z); c.rotation.y = r() * 6; loose.add(c); silk.push([`C${++count.C}`, x + 0.3, z - 0.34]); }, 15);
  tryPut(0.42, 0.42, (x, z) => { loose.add(block(0.72, 0.34, 0.72, mats.epoxy, x, 0.17, z, 0.09)); const k = drum(0.24, 0.02, mats.std('#2c2d31', 0.8), x, 0.342, z, 32); loose.add(k); silk.push([`L${++count.L}`, x - 0.3, z - 0.46]); }, 9);
  tryPut(0.55, 0.28, (x, z) => { loose.add(block(0.92, 0.26, 0.36, mats.tin, x, 0.13, z, 0.13)); silk.push([`Y${++count.Y}`, x - 0.4, z - 0.27]); }, 5);
  // small parts sit in tidy rows, the way a layout tool leaves them
  tryPut(0.62, 0.3, (x, z) => { const kind = r() < 0.5 ? 'r' : 'c', n = 3 + (r() < 0.5 ? 1 : 0); for (let i = 0; i < n; i++) smd[kind].push([x + (i - (n - 1) / 2) * 0.3, z, Math.PI / 2]); silk.push([`${kind.toUpperCase()}${(count[kind.toUpperCase()] += n)}`, x - 0.5, z - 0.3, 0.13]); }, small ? 70 : 120, 4000);
  tryPut(0.2, 0.14, (x, z) => { smd[r() < 0.5 ? 'r' : 'c'].push([x, z, r() < 0.5 ? 0 : Math.PI / 2]); }, small ? 90 : 170, 4000);
  for (const [kind, colour] of [['r', '#1c1d20'], ['c', '#a5835c']]) {
    const list = smd[kind], a = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.1, 0.17), mats.std(colour, 0.5), list.length), b = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.11, 0.18), mats.tin, list.length * 2), o = new THREE.Object3D();
    list.forEach(([x, z, t], i) => { o.position.set(x, 0.05, z); o.rotation.y = t; o.updateMatrix(); a.setMatrixAt(i, o.matrix); for (const s of [0, 1]) { const k = s ? 0.115 : -0.115; o.position.set(x + Math.cos(t) * k, 0.052, z - Math.sin(t) * k); o.updateMatrix(); b.setMatrixAt(i * 2 + s, o.matrix); } });
    a.castShadow = b.castShadow = a.receiveShadow = true; a.frustumCulled = b.frustumCulled = false; loose.add(a, b);
  }
  for (let i = 0; i < 420; i++) { // background routing
    let x = (r() * 2 - 1) * (HALF - 0.5), z = START + 0.5 + r() * (END - START - 3.5); if (!clear(x, z, 0.02, 0.02) && r() < 0.8) continue; const p = [[x, z]]; vias.push([x, z]);
    for (let k = 0; k < 3; k++) { const l = 0.5 + r() * 2, s = r() < 0.5 ? -1 : 1; if (k % 2) { x += s * l * 0.5; z += l * 0.5; } else if (r() < 0.6) z += l; else x += s * l; if (Math.abs(x) > HALF - 0.3 || z > END - 2.4) break; p.push([x, z]); }
    const e = p.at(-1); vias.push(e); routes.push(p, ...(r() < 0.45 ? [p.map(([a, b]) => [a + 0.14, b + 0.06])] : []));
  }
}
function drawBoard() {
  const len = END - START, n = Math.ceil(len / 14), step = len / n, S = small ? 76 : 146, w = Math.round(HALF * 2 * S), h = Math.round(step * S);
  for (let t = 0; t < n; t++) {
    const z0 = START + t * step, X = (x) => (x + HALF) * S, Z = (z) => (z - z0) * S;
    const line = (c, p, width, colour) => { c.strokeStyle = colour; c.lineWidth = width * S; c.lineCap = c.lineJoin = 'round'; c.beginPath(); p.forEach(([x, z], i) => (i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z)))); c.stroke(); };
    const dot = (c, x, z, rad, colour) => { c.fillStyle = colour; c.beginPath(); c.arc(X(x), Z(z), rad * S, 0, 7); c.fill(); };
    const near = (p) => p.some(([, z]) => z > z0 - 14 && z < z0 + step + 14), pads = (c, colour) => { c.fillStyle = colour; for (const k of ['r', 'c']) for (const [x, z, a] of smd[k]) for (const s of [-0.13, 0.13]) { const px = x + Math.cos(a) * s, pz = z - Math.sin(a) * s, long = Math.abs(Math.cos(a)) > 0.5; c.fillRect(X(px) - (long ? 0.07 : 0.11) * S, Z(pz) - (long ? 0.11 : 0.07) * S, (long ? 0.14 : 0.22) * S, (long ? 0.22 : 0.14) * S); } };
    const colour = paint(w, h, (c) => {
      c.fillStyle = '#0a2f24'; c.fillRect(0, 0, w, h); c.globalAlpha = 0.5; for (const p of routes) if (near(p)) line(c, p, 0.055, '#15513c'); c.globalAlpha = 1;
      for (const p of wires) line(c, p, 0.085, '#1a6147');
      for (const [x, z] of vias) { dot(c, x, z, 0.065, '#b98f45'); dot(c, x, z, 0.03, '#06120d'); } pads(c, '#b9bcc0');
      for (const [x, z, a, b] of parts) { const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(0.62, 'rgba(0,0,0,.34)'); g.addColorStop(1, 'rgba(0,0,0,0)'); if (a > 1.6) continue; c.save(); c.translate(X(x), Z(z)); c.scale(a * S * 1.15, b * S * 1.15); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); }
      c.fillStyle = '#e9e8dc'; for (const [s, x, z, k = 0.2] of silk) { c.font = `600 ${k * S * 1.3}px ${FONT}`; c.fillText(s, X(x), Z(z)); }
      c.strokeStyle = '#e9e8dc'; c.lineWidth = 0.03 * S; c.strokeRect(X(-4.6), Z(-0.78), 9.2 * S, 1.56 * S); c.font = `800 ${1.05 * S}px ${FONT}`; c.fillText('J13', X(3.25), Z(-0.98)); c.beginPath(); c.moveTo(X(-4.72), Z(0)); c.lineTo(X(-4.98), Z(-0.14)); c.lineTo(X(-4.98), Z(0.14)); c.fill();
      for (let i = 1; i < stops.length - 1; i++) { const x = side(i) * 3.35, z = station(i), L = 0.35, hw = 2.75, hd = 2.15; c.lineWidth = 0.035 * S; for (const a of [-1, 1]) for (const b of [-1, 1]) { c.beginPath(); c.moveTo(X(x + a * hw), Z(z + b * (hd - L))); c.lineTo(X(x + a * hw), Z(z + b * hd)); c.lineTo(X(x + a * (hw - L)), Z(z + b * hd)); c.stroke(); } }
      for (let i = 0; i < 13; i++) { c.fillStyle = '#d9a648'; c.fillRect(X((i - 6) * 0.78 - 0.27), Z(END - 1.75), 0.54 * S, 1.5 * S); }
    });
    const relief = paint(w >> 1, h >> 1, (c) => { c.scale(0.5, 0.5); c.fillStyle = '#555'; c.fillRect(0, 0, w, h); for (const p of routes) if (near(p)) line(c, p, 0.055, '#8a8a8a'); for (const p of wires) line(c, p, 0.085, '#aaa'); for (const [x, z] of vias) dot(c, x, z, 0.065, '#bbb'); c.fillStyle = '#888'; for (let i = 0; i < 13; i++) c.fillRect(X((i - 6) * 0.78 - 0.27), Z(END - 1.75), 0.54 * S, 1.5 * S); }, false);
    const shine = paint(w >> 1, h >> 1, (c) => { c.scale(0.5, 0.5); c.fillStyle = 'rgb(0,138,0)'; c.fillRect(0, 0, w, h); const metal = 'rgb(0,68,255)'; for (const [x, z] of vias) dot(c, x, z, 0.065, metal); pads(c, metal); c.fillStyle = metal; for (let i = 0; i < 13; i++) c.fillRect(X((i - 6) * 0.78 - 0.27), Z(END - 1.75), 0.54 * S, 1.5 * S); }, false);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, step).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ specularIntensity: 0.55, map: colour, bumpMap: relief, bumpScale: 2.2, roughnessMap: shine, metalnessMap: shine, roughness: 1, metalness: 1 }));
    m.position.set(0, 0, z0 + step / 2); m.receiveShadow = true; scene.add(m);
  }
  scene.add(block(HALF * 2, 0.22, END - START, mats.std('#4e5a33', 0.8), 0, -0.1105, (START + END) / 2, 0.01));
}

/* ---------------------------------------------- light running down the wires */
const signal = { value: 0 }, pulses = { value: new Float32Array(13).fill(-99) }, now = { value: 0 };
function drawWires() {
  const pos = [], along = [], who = [], idx = [];
  wires.forEach((line, w) => { let run = 0; for (let i = 1; i < line.length; i++) { const [x0, z0] = line[i - 1], [x1, z1] = line[i], l = Math.hypot(x1 - x0, z1 - z0); if (l < 1e-4) continue; const nx = (z1 - z0) / l * 0.045, nz = -(x1 - x0) / l * 0.045, ex = (x1 - x0) / l * 0.02, ez = (z1 - z0) / l * 0.02, b = pos.length / 3; pos.push(x0 - ex + nx, 0.012, z0 - ez + nz, x0 - ex - nx, 0.012, z0 - ez - nz, x1 + ex + nx, 0.012, z1 + ez + nz, x1 + ex - nx, 0.012, z1 + ez - nz); along.push(run, run, run + l, run + l); who.push(w, w, w, w); idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); run += l; } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('along', new THREE.Float32BufferAttribute(along, 1)); g.setAttribute('who', new THREE.Float32BufferAttribute(who, 1)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { signal, pulses, now },
    vertexShader: 'attribute float along, who; varying float a, w, z; void main(){ a = along; w = who; vec4 p = modelViewMatrix * vec4(position, 1.); z = -p.z; gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform float signal, now, pulses[13]; varying float a, w, z; void main(){ int k = int(w + .5); float t = 0.; for (int i = 0; i < 13; i++) if (i == k) t = pulses[i];
      float head = (now - t) * 15., d = head - a, hit = d > 0. ? exp(-d * .9) : exp(d * 9.);
      float idle = (k == 6 || k == 2 || k == 10) ? smoothstep(0., .4, signal - a) * (.32 + .9 * exp(-max(0., signal - a) * 1.1)) : 0.;
      float v = (hit * 1.7 + idle) * smoothstep(34., 17., z); gl_FragColor = vec4(vec3(1., .66, .24) * v, v); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; scene.add(o);
}

/* ------------------------------------------------------- J13, playable */
const NOTES = ['C', 'C sharp', 'D', 'D sharp', 'E', 'F', 'F sharp', 'G', 'G sharp', 'A', 'A sharp', 'B', 'high C'], pins = [], keys = document.getElementById('pins'); let audio;
function sound(i) {
  audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); const t = audio.currentTime, f = 261.63 * 2 ** (i / 12);
  for (const [ratio, level, fade] of [[1, 0.2, 1.5], [2.01, 0.06, 0.8], [5.4, 0.018, 0.25]]) { const o = audio.createOscillator(), g = audio.createGain(); o.type = ratio === 1 ? 'triangle' : 'sine'; o.frequency.value = f * ratio; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + fade); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + fade); }
}
function press(i, quiet) { if (!quiet) sound(i); pins[i].push = 1; pulses.value[i] = now.value; wake(); }
function connector() {
  const g = new THREE.Group(), wall = mats.std('#141517', 0.5);
  g.add(block(8.9, 0.16, 1.24, wall, 0, 0.08, 0, 0.03), block(8.9, 0.72, 0.13, wall, 0, 0.36, -0.6, 0.04), block(8.9, 0.5, 0.13, wall, 0, 0.25, 0.6, 0.04)); for (const s of [-1, 1]) g.add(block(0.14, 0.72, 1.3, wall, s * 4.42, 0.36, 0, 0.04));
  for (const s of [-1, 0, 1]) g.add(block(0.5, 0.12, 0.2, wall, s * 2.9, 0.68, -0.62, 0.03));
  const post = new THREE.BoxGeometry(0.25, 1.15, 0.25, 1, 1, 1), tip = new THREE.ConeGeometry(0.177, 0.16, 4, 1).rotateY(Math.PI / 4), p = tip.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) + 0); }
  for (let i = 0; i < 13; i++) { const pin = new THREE.Group(), gold = mats.gold.clone(); gold.emissive.set('#ff9a2e'); gold.emissiveIntensity = 0; pin.add(mesh(post, gold, 0, 0.6, 0), mesh(tip, gold, 0, 1.255, 0)); pin.position.x = (i - 6) * 0.62; g.add(pin, block(0.13, 0.03, 0.34, mats.tin, (i - 6) * 0.62, 0.02, 0.72, 0.01)); pins.push({ o: pin, gold, push: 0 }); }
  scene.add(g);
  NOTES.forEach((n, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `Pin ${i + 1}, ${n}`); b.addEventListener('click', (e) => { if (e.detail === 0) press(i); }); keys.append(b); });
  let held = -1; const under = (e) => [...keys.children].indexOf(document.elementFromPoint(e.clientX, e.clientY));
  keys.addEventListener('pointerdown', (e) => { const i = under(e); if (i < 0) return; if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId); held = i; press(i); });
  addEventListener('pointermove', (e) => { if (held < 0) return; const i = under(e); if (i >= 0 && i !== held) { held = i; press(i); } }); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { held = -1; });
}

/* ------------------------------------------------------------- the parts */
const lively = []; // things that move each frame
const pictures = new THREE.TextureLoader();
function display(i, file) { // an LCD module on standoffs, tipped up to face you
  const g = new THREE.Group(), w = 4.3, h = w * 0.625, t = pictures.load(file, wake); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const head = new THREE.Group(); head.add(block(w + 0.42, h + 0.62, 0.1, mats.std('#0d3a63', 0.45), 0, 0, -0.1, 0.05), block(w + 0.16, h + 0.2, 0.16, mats.std('#08090a', 0.25), 0, 0.06, 0, 0.05));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshPhysicalMaterial({ color: '#000', emissive: '#fff', emissiveMap: t, emissiveIntensity: 0.86, roughness: 0.16, clearcoat: 0.4 })); glass.position.set(0, 0.06, 0.082); head.add(glass);
  for (const x of [-1, 1]) for (const y of [-1, 1]) { const s = drum(0.085, 0.05, mats.gold, x * (w / 2 + 0.11), y * (h / 2 + 0.2), -0.03, 24); s.rotation.x = Math.PI / 2; head.add(s); }
  for (let k = 0; k < 14; k++) { const s = drum(0.045, 0.03, mats.gold, (k - 6.5) * 0.2, -h / 2 - 0.2, -0.04, 12); s.rotation.x = Math.PI / 2; head.add(s); }
  const lean = 0.86; head.rotation.x = -lean; head.position.set(0, 0.42 + Math.cos(lean) * h / 2, -0.25); g.add(head);
  for (const x of [-1, 1]) g.add(drum(0.08, 1.95, mats.gold, x * (w / 2 - 0.1), 0.98, -1.16, 6), drum(0.08, 0.3, mats.gold, x * (w / 2 - 0.1), 0.15, 0.62, 6));
  const curve = new THREE.CatmullRomCurve3([[0, 0.3, 0.75], [0, 0.24, 1.15], [0, 0.03, 1.45], [0, 0.03, 1.72]].map((p) => new THREE.Vector3(...p))), rib = new THREE.PlaneGeometry(1.7, 1, 1, 24), q = rib.attributes.position; for (let k = 0; k < q.count; k++) { const at = curve.getPoint(0.5 - q.getY(k)); q.setXYZ(k, q.getX(k), at.y, at.z); } rib.computeVertexNormals();
  const flex = mesh(rib, mats.std('#a8662b', 0.35, 0.3)); flex.material.side = THREE.DoubleSide; g.add(flex, block(2, 0.14, 0.3, mats.std('#e8e2d0', 0.5), 0, 0.07, 1.78, 0.03));
  g.position.set(side(i) * 3.35, 0, station(i)); g.rotation.y = -side(i) * 0.13; scene.add(g); return g;
}
const beside = (i, x, z) => [side(i) * (3.35 - 0) + x, 0, station(i) + z];
function segments(i) { // Clean Set: the weight going up
  const c = document.createElement('canvas'); c.width = 512; c.height = 200; const t = new THREE.CanvasTexture(c), k = c.getContext('2d'); t.colorSpace = THREE.SRGBColorSpace;
  const MAP = ['1110111', '0010010', '1011101', '1011011', '0111010', '1101011', '1101111', '1010010', '1111111', '1111011'];
  const show = (n) => { k.fillStyle = '#0a0705'; k.fillRect(0, 0, 512, 200); [...String(n)].forEach((d, j) => { const x = 46 + j * 152, S = [[x + 14, 20, 72, 15], [x, 32, 15, 62], [x + 85, 32, 15, 62], [x + 14, 91, 72, 15], [x, 104, 15, 62], [x + 85, 104, 15, 62], [x + 14, 163, 72, 15]]; S.forEach((s, m) => { k.fillStyle = MAP[d][m] === '1' ? '#a6f03c' : '#1c2110'; k.fillRect(...s); }); }); t.needsUpdate = true; };
  const g = new THREE.Group(); g.add(block(1.7, 0.42, 0.82, mats.std('#101113', 0.5), 0, 0.21, 0, 0.04)); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.61).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: t, emissiveIntensity: 1.5, roughness: 0.3 })); f.position.y = 0.422; g.add(f); g.position.set(...beside(i, -side(i) * 0.1 - 1.55, 2.95)); scene.add(g);
  let n = 185, wait = 0; show(n); lively.push([i, (dt) => { wait += dt; if (wait > 1.6) { wait = 0; n = n >= 225 ? 185 : n + 5; show(n); } }]);
}
function lens(i) { // HYPERGHOST: a camera module
  const g = new THREE.Group(), blk = mats.std('#0e0f11', 0.36, 0.4); g.add(block(1.5, 0.3, 1.5, blk, 0, 0.15, 0, 0.05), drum(0.62, 0.62, blk, 0, 0.58, 0, 64), drum(0.68, 0.16, mats.std('#1a1b1e', 0.3, 0.6), 0, 0.92, 0, 64));
  for (let k = 0; k < 40; k++) { const a = k / 40 * 6.283, b = mesh(new THREE.BoxGeometry(0.035, 0.34, 0.05), blk, Math.cos(a) * 0.63, 0.62, Math.sin(a) * 0.63); b.rotation.y = -a; g.add(b); }
  const ring = mesh(new THREE.TorusGeometry(0.55, 0.035, 16, 64).rotateX(Math.PI / 2), mats.std('#c23a2c', 0.4), 0, 1.0, 0), hole = mesh(new THREE.CylinderGeometry(0.5, 0.3, 0.3, 48, 1, true), mats.std('#050506', 0.6), 0, 0.88, 0); hole.material.side = THREE.BackSide;
  const glass = mesh(new THREE.SphereGeometry(0.78, 48, 20, 0, 6.283, 0, 0.7), new THREE.MeshPhysicalMaterial({ color: '#0a0716', roughness: 0.03, metalness: 0.2, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [240, 480] }), 0, 0.3, 0); g.add(ring, hole, glass); g.position.set(...beside(i, 0.9, 2.95)); g.scale.setScalar(0.82); scene.add(g);
}
function speaker(i) { // Melodoodle: a speaker and one light for each of the seven friends
  const g = new THREE.Group(), cone = new THREE.Group(); g.add(drum(0.95, 0.3, mats.tin, 0, 0.15, 0, 64), mesh(new THREE.TorusGeometry(0.86, 0.09, 16, 64).rotateX(Math.PI / 2), mats.std('#1c1d20', 0.8), 0, 0.33, 0));
  cone.add(mesh(new THREE.LatheGeometry([[0.24, -0.16], [0.45, -0.08], [0.8, 0.05]].map(([x, y]) => new THREE.Vector2(x, y)), 64), mats.std('#26272b', 0.9)), mesh(new THREE.SphereGeometry(0.3, 32, 16, 0, 6.3, 0, 1.1), mats.std('#3a3b40', 0.4), 0, -0.29, 0)); cone.children[0].material.side = THREE.DoubleSide; cone.position.y = 0.34; g.add(cone); g.position.set(...beside(i, -1.7, 3.05)); g.scale.setScalar(0.8); scene.add(g);
  const lamps = ['#f0286a', '#ff8a1f', '#ffd02e', '#5cc84a', '#2fb7f0', '#3d62f2', '#9a4be0'].map((c, k) => { const l = led(c, 0.11); l.position.set(...beside(i, -0.35 + k * 0.38, 2.95)); scene.add(l); return l; });
  let t = 0; lively.push([i, (dt) => { t += dt; cone.position.y = 0.34 + Math.sin(t * 40) * 0.012 * (0.5 + 0.5 * Math.sin(t * 5)); lamps.forEach((l, k) => { l.material.emissiveIntensity = 0.1 + 2.4 * Math.max(0, Math.sin(t * 3 - k * 0.75)) ** 3; }); }]);
}
function faders(i) { // the portfolio: film, photo, music, code
  const g = new THREE.Group(), caps = []; g.add(block(3.1, 0.24, 1.5, mats.std('#17181b', 0.45, 0.3), 0, 0.12, 0, 0.04));
  for (let k = 0; k < 4; k++) { const x = (k - 1.5) * 0.72; g.add(block(0.08, 0.02, 1.18, mats.std('#020202', 0.9), x, 0.243, 0, 0.005)); const f = new THREE.Group(); f.add(block(0.4, 0.2, 0.3, mats.std('#d8d6cd', 0.45), 0, 0.36, 0, 0.05), block(0.41, 0.015, 0.03, mats.std('#c23a2c', 0.5), 0, 0.463, 0, 0.004)); f.position.x = x; g.add(f); caps.push(f); }
  g.position.set(...beside(i, 0, 2.98)); scene.add(g); let t = 0; lively.push([i, (dt) => { t += dt; caps.forEach((f, k) => { f.position.z = Math.sin(t * (0.55 + k * 0.13) + k * 1.9) * 0.4; }); }]);
}
async function sandpit(i) { // the sandbox, small enough to solder down
  const g = new THREE.Group(), w = 4.5, d = 3.1, map = wood(4, '#b98d5d', '#4c2f18'), m = new THREE.MeshStandardMaterial({ map, roughness: 0.75 });
  for (const s of [-1, 1]) { g.add(block(w + 0.4, 0.62, 0.2, m, 0, 0.31, s * (d / 2 + 0.1), 0.04)); const p = block(d, 0.62, 0.2, m, s * (w / 2 + 0.1), 0.31, 0, 0.04); p.rotation.y = Math.PI / 2; g.add(p); }
  const geo = new THREE.PlaneGeometry(w, d, 120, 84).rotateX(-Math.PI / 2), p = geo.attributes.position, R = random(2), top = (x, z) => 0.42 + Math.sin(x * 2.1 + z) * 0.035 + Math.sin(z * 3.2 - x * 1.4) * 0.03 + 0.1 * Math.exp(-((x + 1) ** 2 + (z - 0.1) ** 2)) + 0.1 * Math.exp(-((x - 1.25) ** 2 + (z - 0.1) ** 2)); for (let k = 0; k < p.count; k++) p.setY(k, top(p.getX(k), p.getZ(k)) + (R() - 0.5) * 0.008); geo.computeVertexNormals();
  const grain = paint(512, 360, (c, a, b) => { c.fillStyle = '#e3bd84'; c.fillRect(0, 0, a, b); for (let k = 0; k < 26000; k++) { c.fillStyle = ['#c79a5f', '#f6dcae', '#8d6238', '#fff1cf'][k & 3]; c.globalAlpha = 0.35; c.fillRect(R() * a, R() * b, 1.3, 1.3); } }); g.add(mesh(geo, new THREE.MeshStandardMaterial({ map: grain, roughness: 1 })));
  const loader = new GLTFLoader(), load = async (n, x, z, k, turn, sink) => { const o = (await loader.loadAsync(`/models/${n}.glb`)).scene; o.traverse((c) => { if (c.isMesh) { c.castShadow = c.receiveShadow = true; const v = c.material; c.material = new THREE.MeshStandardMaterial({ color: v.color, vertexColors: v.vertexColors, roughness: Math.max(0.3, v.roughness), side: THREE.DoubleSide }); } }); o.position.set(x, top(x, z) - sink, z); o.scale.setScalar(k); o.rotation.y = turn; g.add(o); return o; };
  g.position.set(side(i) * 3.35, 0, station(i)); g.rotation.y = -side(i) * 0.1; scene.add(g);
  const [turtle] = await Promise.all([load('turtle', -1.05, 0.15, 0.46, 0.25, 0.04), load('castle', 1.0, -0.65, 1.05, -0.2, 0.04), load('ball', 1.75, 0.75, 0.45, 0.4, 0.04), load('bucket', 0.45, 0.85, 0.75, 0.5, 0.04)]); const y = turtle.position.y; let t = 0; lively.push([i, (dt) => { t += dt; turtle.position.y = y + Math.max(0, Math.sin(t * 2.2)) ** 6 * 0.16; turtle.rotation.z = Math.sin(t * 2.2) * 0.04; }]); wake();
}

/* --------------------------------------------------------------- camera */
let wide = true, spots = [];
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); wide = w / h > 1.05; camera.aspect = w / h; camera.fov = wide ? 26 : 30;
  spots = stops.map((s) => { const b = s.getBoundingClientRect(); return b.top + scrollY + b.height / 2 - h / 2; }); spots[0] = 0; spots[spots.length - 1] = Math.min(spots.at(-1), document.documentElement.scrollHeight - h); goal = progress(); wake();
}
const progress = () => { const y = scrollY; for (let i = 1; i < spots.length; i++) if (y < spots[i]) { const t = Math.max(0, (y - spots[i - 1]) / (spots[i] - spots[i - 1])); return i - 1 + t; } return spots.length - 1; };
const ease = (t) => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
/** Where the camera looks at stop i: [target x, target z, distance, height angle, sideways angle, picture shift x, y]. */
function pose(i) {
  const end = stops.length - 1, a = camera.aspect;
  if (i === 0) return wide ? [0, 0.2, Math.max(15.5, 26 / a), 0.62, -0.16, 0, -0.42] : [0, 0.4, 18.6 / a, 0.72, -0.05, 0, -0.3];
  if (i === end) return wide ? [0, END - 2.6, Math.max(14, 22 / a), 0.74, 0.12, 0, -0.36] : [0, END - 3, Math.max(20, 13 / a), 0.85, 0.06, 0, -0.42];
  return wide ? [side(i) * 3.35, station(i) + 0.5, Math.max(13.2, 20.5 / a), 0.72, side(i) * 0.2, side(i) * 0.44, 0.02] : [side(i) * 3.35, station(i) + 0.55, Math.max(17, 10.6 / a), 0.8, side(i) * 0.1, 0, 0.36];
}
let goal = 0, here = 0; const sway = new THREE.Vector2(), want = new THREE.Vector2(), eye = new THREE.Vector3(), v = new THREE.Vector3();
function aim() {
  const i = Math.min(stops.length - 2, Math.floor(here)), t = ease(here - i), a = pose(i), b = pose(i + 1), [x, z, d, up, turn, sx, sy] = a.map((n, k) => mix(n, b[k], t)), lift = Math.sin(t * Math.PI) * 1.4;
  const u = up + sway.y * 0.03, s = turn + sway.x * 0.05; eye.set(x + Math.sin(s) * Math.cos(u) * (d + lift), Math.sin(u) * (d + lift), z + Math.cos(s) * Math.cos(u) * (d + lift)); camera.position.copy(eye); camera.lookAt(x, 0.35, z);
  camera.setViewOffset(innerWidth, innerHeight, -sx * innerWidth / 2, sy * innerHeight / 2, innerWidth, innerHeight); camera.updateMatrixWorld();
  key.position.set(x - 7, 11, z - 4.5); key.target.position.set(x, 0, z); scene.fog.near = d + 3; scene.fog.far = d + 19;
  signal.value = 4 + here * (GAP + 0.55);
  if (here < 0.6) { [...keys.children].forEach((k, n) => { const px = (n - 6) * 0.62; v.set(px - 0.31, 1.3, -0.1).project(camera); const x0 = v.x, y0 = v.y; v.set(px + 0.31, 0, 0.75).project(camera); Object.assign(k.style, { left: `${(x0 + 1) * 50}%`, top: `${(1 - y0) * 50}%`, width: `${(v.x - x0) * 50}%`, height: `${(y0 - v.y) * 50}%` }); }); } keys.style.display = here < 0.6 ? '' : 'none';
}
let awake = 0; const wake = () => { awake = 2; };
let last = 0;
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (t - last) / 1000); last = t; now.value += dt;
  const d = goal - here; if (Math.abs(d) > 1e-4) { here = calm ? goal : here + d * (1 - Math.exp(-dt * 7)); wake(); }
  if (!calm) { sway.lerp(want, 1 - Math.exp(-dt * 3)); if (sway.distanceTo(want) > 1e-3) wake(); for (const [i, fn] of lively) if (Math.abs(here - i) < 0.75) { fn(dt); wake(); } }
  for (const p of pins) if (p.push > 0.001) { p.push *= Math.exp(-dt * 6); p.o.position.y = -0.2 * p.push; p.gold.emissiveIntensity = p.push * 0.9; wake(); }
  if ((awake -= dt) <= 0) return; aim(); renderer.render(scene, camera);
}
addEventListener('scroll', () => { goal = progress(); wake(); }, { passive: true }); addEventListener('resize', resize);
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { want.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); } }, { passive: true });

/* ---------------------------------------------------------------- start */
await Promise.all([document.fonts.load(`800 40px ${FONT}`), document.fonts.load(`600 40px ${FONT}`)]).catch(() => {});
scatter(); drawBoard(); drawWires(); connector();
stops.forEach((s, i) => { if (s.dataset.picture) display(i, s.dataset.picture); ({ segments, lens, speaker, faders, sandpit })[s.dataset.part]?.(i); });
document.documentElement.classList.add('three'); resize(); here = goal; now.value = 100; requestAnimationFrame(frame);
if (!calm && scrollY < 40) for (let i = 0; i < 13; i++) setTimeout(() => press(i, true), 500 + i * 70); // a run of light says "these are keys"
new ResizeObserver(resize).observe(document.body);
