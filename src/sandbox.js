// sandbox.j13.dev: a real sandbox. Drag to dig, click a toy to play its game.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeRenderer, reflections, wood, paint, random, block, drum, mesh, resistor, led, chip, capacitor, mats, FONT, calm, small } from './lib.js';

const canvas = document.getElementById('scene'), say = document.getElementById('found');
const TALL = innerWidth / innerHeight < 0.85;
const RIM = 0.42, T = 0.34; // plank height above the sand, and thickness

/* ------------------------------------------------- a box that fits the screen */
// Each game takes one place, [sign, toy], in rows along the back. Add a pair here and everything moves over for it.
const GAMES = [['slowSign', 'turtle'], ['fartSign', 'cushion'], ['sunSign', 'cat'], ['fairSign', 'pizza'], ['sushiSign', 'sushi'], ['fitSign', 'wagon'], ['alarmSign', 'board']];
const PLACE = 2.75, ROW = 4.25; // the least width and depth a game needs
const camera = new THREE.PerspectiveCamera(TALL ? 22 : 16, 1, 4, 220), look = new THREE.Vector3(0, 0, 0), dir = new THREE.Vector3(0, TALL ? 1.7 : 1.45, 1).normalize();
function place(x, y, dist) { camera.position.copy(dir).multiplyScalar(dist).add(look); camera.position.x += x; camera.position.y += y; camera.lookAt(look); camera.updateMatrixWorld(); }
const margins = () => { const short = innerHeight < 500; return [1 - 2 * (short ? 50 : TALL ? 84 : 72) / innerHeight, -1 + 2 * (short ? 50 : TALL ? 80 : 70) / innerHeight]; }; // grass left for the words above and below
/** Backs the camera off until a w by d box fits: [distance, picture shift, whether the box also fills the height]. */
function fit(w, d) {
  const [top, low] = margins(), v = new THREE.Vector3(), pts = [-1, 1].flatMap((z) => [RIM, z > 0 ? -0.35 : 1.2].map((y) => [w / 2 + T, y, z * (d / 2 + T)]));
  camera.clearViewOffset(); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  for (let dist = 8; ; dist += 0.1) { place(0, 0, dist); let x = 0, hi = -9, lo = 9; for (const p of pts) { v.set(...p).project(camera); if (v.z > 1) x = 9; x = Math.max(x, Math.abs(v.x)); hi = Math.max(hi, v.y); lo = Math.min(lo, v.y); } if ((x < 0.99 && hi - lo < top - low) || dist > 150) return [dist, (top + low) / 2 - (hi + lo) / 2, hi - lo > (top - low) * 0.97]; }
}
const W = Math.min(30, Math.max(8.7, innerWidth / (small ? 42 : 58))); // inside of the box
const rows = Math.ceil(GAMES.length / Math.floor((W - 0.3) / PLACE)), across = Math.ceil(GAMES.length / rows);
const D = (() => { let d = rows * ROW + 2.6; while (d < 30 && !fit(W, d)[2]) d += 0.25; return d; })();

/* ------------------------------------------------------------------ sand */
const CELL = Math.max(small ? 0.03 : 0.022, Math.sqrt(W * D / (small ? 170000 : 420000))), NX = Math.round(W / CELL), NZ = Math.round(D / CELL);
const height = new Float32Array(NX * NZ), half = new Uint16Array(NX * NZ);
const at = (x, z) => { const i = Math.max(0, Math.min(NX - 1, Math.round((x / W + 0.5) * (NX - 1)))), j = Math.max(0, Math.min(NZ - 1, Math.round((z / D + 0.5) * (NZ - 1)))); return height[j * NX + i]; };
const heightMap = new THREE.DataTexture(half, NX, NZ, THREE.RedFormat, THREE.HalfFloatType);
heightMap.magFilter = heightMap.minFilter = THREE.LinearFilter;
const upload = (x0 = 0, x1 = NX, z0 = 0, z1 = NZ) => { for (let j = z0; j < z1; j++) for (let i = x0; i < x1; i++) half[j * NX + i] = THREE.DataUtils.toHalfFloat(height[j * NX + i]); heightMap.needsUpdate = true; };

const waves = (() => { const r = random(7); return Array.from({ length: 26 }, () => { const a = r() * 6.283, f = 0.5 + r() * 5; return [Math.cos(a) * f, Math.sin(a) * f, r() * 6.283, 0.045 / (0.6 + f)]; }); })();
const lay = (x, z) => { let h = 0; for (const [a, b, p, k] of waves) h += Math.sin(x * a + z * b + p) * k; return h; };
let mounds = []; // [x, z, radius, lift]
function smooth() {
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = (i / (NX - 1) - 0.5) * W, z = (j / (NZ - 1) - 0.5) * D; let h = lay(x, z);
    for (const [a, b, r, k] of mounds) h += k * Math.exp(-((x - a) ** 2 + (z - b) ** 2) / (r * r));
    const edge = Math.min(W / 2 - Math.abs(x), D / 2 - Math.abs(z)); height[j * NX + i] = h + 0.09 * Math.exp(-edge * 3.5);
  }
}
/** Pushes a hollow along a stroke and piles what it moved on either side. */
const active = { x0: NX, x1: 0, z0: NZ, z1: 0, time: 0 };
function dig(x, z, r = 0.3, depth = 0.09, floor = -0.95) {
  const R = r * 2.1, i0 = Math.max(1, Math.floor(((x - R) / W + 0.5) * (NX - 1))), i1 = Math.min(NX - 1, Math.ceil(((x + R) / W + 0.5) * (NX - 1))), j0 = Math.max(1, Math.floor(((z - R) / D + 0.5) * (NZ - 1))), j1 = Math.min(NZ - 1, Math.ceil(((z + R) / D + 0.5) * (NZ - 1)));
  for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
    const d = Math.hypot((i / (NX - 1) - 0.5) * W - x, (j / (NZ - 1) - 0.5) * D - z) / r; if (d > 2.1) continue;
    const k = j * NX + i; if (d < 1.15) { const cut = depth * Math.exp(-d * d * 2.2) * Math.min(1, (height[k] - floor) * 2); height[k] -= Math.max(0, cut); }
    height[k] += depth * 0.36 * Math.exp(-(((d - 1.4) / 0.32) ** 2)) * Math.max(0, 1 - height[k] * 2.4);
  }
  active.x0 = Math.min(active.x0, i0); active.x1 = Math.max(active.x1, i1); active.z0 = Math.min(active.z0, j0); active.z1 = Math.max(active.z1, j1); active.time = 0.8;
}
/** Anything steeper than sand can hold slides downhill. */
const LIMIT = CELL * 0.78;
function slump(dt) {
  if (active.time <= 0) return; active.time -= dt;
  const x0 = Math.max(1, active.x0 - 6), x1 = Math.min(NX - 1, active.x1 + 6), z0 = Math.max(1, active.z0 - 6), z1 = Math.min(NZ - 1, active.z1 + 6);
  for (let pass = 0; pass < 3; pass++) for (let j = z0; j < z1; j++) for (let i = x0; i < x1; i++) {
    const k = j * NX + i; for (const n of [k + 1, k + NX, k + NX + 1, k + NX - 1]) { const reach = n === k + 1 || n === k + NX ? LIMIT : LIMIT * 1.414, d = height[k] - height[n], over = Math.abs(d) - reach; if (over > 0) { const m = Math.sign(d) * over * 0.24; height[k] -= m; height[n] += m; } }
  }
  upload(Math.max(0, x0 - 1), Math.min(NX, x1 + 1), Math.max(0, z0 - 1), Math.min(NZ, z1 + 1));
  if (active.time <= 0) Object.assign(active, { x0: NX, x1: 0, z0: NZ, z1: 0 });
}

/* ----------------------------------------------------------------- scene */
const renderer = makeRenderer(canvas), scene = new THREE.Scene();
scene.background = new THREE.Color('#2b3a1c'); scene.fog = new THREE.Fog('#2b3a1c', 22, 46);
scene.environment = reflections(renderer, '#7f97ab', [[0, 9, 0, 16, 16, '#cfe4ff', 1.5], [-9, 6, -5, 6, 6, '#ffe2b0', 7], [0, -6, 0, 24, 24, '#4a5a2a', 0.8]]); scene.environmentIntensity = 0.62;
renderer.toneMappingExposure = 1.0;

// Late sun through a tree: the light carries a picture of leaf shadows.
const leaves = paint(1024, 1024, (c, w) => {
  const r = random(21); c.fillStyle = '#fff'; c.fillRect(0, 0, w, w); c.filter = 'blur(7px)';
  for (let b = 0; b < 15; b++) { const x = r() * w, y = r() < 0.72 ? r() * w * 0.4 : r() * w; for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(62,74,92,${0.4 + r() * 0.35})`; c.beginPath(); c.ellipse(x + (r() - 0.5) * 210, y + (r() - 0.5) * 150, 10 + r() * 20, 5 + r() * 9, r() * 6, 0, 7); c.fill(); } }
});
const far = Math.max(1, Math.hypot(W, D) / 18.5); // a bigger box needs the sun further off
const sun = new THREE.SpotLight('#ffe0b0', 3000 * far * far, 0, 0.56, 0.5, 2); sun.position.set(-13, 14, 5).multiplyScalar(far); sun.target.position.set(0, 0, 0); sun.map = leaves;
sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 2048 : 4096); sun.shadow.camera.near = 8 * far; sun.shadow.camera.far = 34 * far; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
scene.add(sun, sun.target);

const grain = paint(256, 256, (c, w) => { const r = random(3), d = c.createImageData(w, w); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = r() * 255; d.data[i + 1] = r() * 255; d.data[i + 2] = r() * 255; d.data[i + 3] = 255; } c.putImageData(d, 0, 0); }, false);
grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
const sandMat = new THREE.MeshStandardMaterial({ color: '#e3bd84', roughness: 0.96 });
sandMat.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, { hMap: { value: heightMap }, grainMap: { value: grain }, size: { value: new THREE.Vector2(W, D) } });
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform sampler2D hMap; varying vec2 vS;').replace('#include <begin_vertex>', 'vS = uv; vec3 transformed = position; transformed.y += texture2D(hMap, uv).r;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D hMap, grainMap; uniform vec2 size; varying vec2 vS; float H(vec2 p){ return texture2D(hMap, p).r; }')
    .replace('#include <map_fragment>', `
      vec3 g1 = texture2D(grainMap, vS * size * 1.7).rgb, g2 = texture2D(grainMap, vS * size * .23).rgb; float here = H(vS), around = 0.;
      for (int i = 0; i < 8; i++) { float a = float(i) * .7854; around += H(vS + vec2(cos(a), sin(a)) * .16 / size); }
      float hollow = clamp((around / 8. - here) * 5., 0., .55);
      diffuseColor.rgb *= mix(.8, 1.16, g1.r) * mix(.94, 1.06, g2.g);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .9, .74), step(.965, g1.g) * .45); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .11, .06), step(.972, g1.b) * .55);
      float damp = smoothstep(-.12, -.5, here); diffuseColor.rgb *= mix(vec3(1.), vec3(.56, .5, .44), damp) * (1. - hollow);`)
    .replace('#include <normal_fragment_maps>', `
      vec2 e = vec2(${(CELL * 1.0).toFixed(4)}) / size; float hx = (H(vS + vec2(e.x, 0.)) - H(vS - vec2(e.x, 0.))) / (2. * e.x * size.x), hz = (H(vS + vec2(0., e.y)) - H(vS - vec2(0., e.y))) / (2. * e.y * size.y);
      normal = normalize((viewMatrix * vec4(normalize(vec3(-hx + (g1.r - .5) * .55, 1., -hz + (g1.g - .5) * .55)), 0.)).xyz);`);
};
const plane = new THREE.PlaneGeometry(W, D, ...(small ? [130, 240] : [340, 220])).rotateX(-Math.PI / 2);
for (let i = 0, u = plane.attributes.uv; i < u.count; i++) u.setY(i, 1 - u.getY(i));
const sand = new THREE.Mesh(plane, sandMat); sand.receiveShadow = true; sand.frustumCulled = false; scene.add(sand);

// Frame: four planks, corner seats, and the name painted on the front.
const plank = (seed) => { const map = wood(seed, '#b98d5d', '#4c2f18'); return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1.4, roughness: 0.78 }); };
const deep = 1.5;
const long = W + T * 2, front = block(long, deep, T, plank(1), 0, RIM - deep / 2, D / 2 + T / 2, 0.05);
scene.add(front, block(long, deep, T, plank(2), 0, RIM - deep / 2, -D / 2 - T / 2, 0.05));
for (const s of [-1, 1]) { const p = block(D, deep, T, plank(3 + s), s * (W / 2 + T / 2), RIM - deep / 2 - 0.005, 0, 0.05); p.rotation.y = Math.PI / 2; scene.add(p); }
for (const x of [-1, 1]) for (const z of [-1, 1]) {
  const shape = new THREE.Shape(), k = 1.25; shape.moveTo(0, 0); shape.lineTo(k, 0); shape.lineTo(0, k); shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.11, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 0.4, u.getY(i) * 0.9);
  g.rotateX(Math.PI / 2); const m = mesh(g, plank(9 + x + z * 2)); m.material.side = THREE.DoubleSide; m.position.set(x * (W / 2 + T * 0.9), RIM + 0.14, z * (D / 2 + T * 0.9)); m.scale.set(-x, 1, -z); scene.add(m);
  for (const [a, b] of [[0.22, 0.8], [0.8, 0.22]]) scene.add(drum(0.035, 0.02, mats.tin, x * (W / 2 + T * 0.9 - a), RIM + 0.18, z * (D / 2 + T * 0.9 - b), 14));
}

// Lawn
const lawn = mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#33451c', roughness: 1 }), 0, -0.98, 0); lawn.castShadow = false; scene.add(lawn);
const clock = { value: 0 };
{
  const n = small ? 16000 : 42000, blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute([-0.028, 0, 0, 0.028, 0, 0, -0.02, 0.5, 0.05, 0.02, 0.5, 0.05, 0, 1, 0.22], 3)); blade.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0.3, 0, 1, 0.3, 0, 1, 0.3, 0, 1, 0.3, 0, 1, 0.3], 3)); blade.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  const m = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => { s.uniforms.clock = clock; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float clock; varying float vUp;').replace('#include <begin_vertex>', 'vec3 transformed = position; vUp = position.y; vec3 root = instanceMatrix[3].xyz; transformed.x += sin(clock * 1.4 + root.x * .6 + root.z * .4) * .09 * position.y * position.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(.28, 1.15, vUp);'); };
  const g = new THREE.InstancedMesh(blade, m, n), r = random(5), o = new THREE.Object3D(), c = new THREE.Color(); let i = 0;
  while (i < n) { const x = (r() - 0.5) * (W + 10), z = (r() - 0.5) * (D + 11) - 1.2; if (Math.abs(x) < W / 2 + T + 0.03 && Math.abs(z) < D / 2 + T + 0.03) continue; o.position.set(x, -1, z); o.rotation.set((r() - 0.5) * 0.5, r() * 6.28, (r() - 0.5) * 0.5); const k = 0.5 + r() * 0.62; o.scale.set(1 + r() * 0.5, k, 1); o.updateMatrix(); g.setMatrixAt(i, o.matrix); g.setColorAt(i++, c.setHSL(0.225 + r() * 0.06, 0.48 + r() * 0.16, 0.3 + r() * 0.13)); }
  g.receiveShadow = true; g.frustumCulled = false; scene.add(g);
}

/* ------------------------------------------------------------------ toys */
const spot = {}, open = -D / 2 + rows * ROW; // everything in front of this line is free sand
GAMES.forEach(([post, thing], n) => {
  const row = Math.floor(n / across), many = Math.min(across, GAMES.length - row * across), gap = Math.min(3.7, (W - 0.3) / across), x = (n % across - (many - 1) / 2) * gap, z = -D / 2 + 0.85 + row * ROW;
  spot[post] = [x, z]; spot[thing] = [x, z + 1.6];
});
const free = (x, t) => [x * (W / 2 - 0.9), open + 0.5 + t * (D / 2 - open - 1.3)]; // x from -1 to 1, t from the games (0) to the front (1)
Object.assign(spot, { castle: free(0.9, 0.42), bucket: free(-0.93, 0.93), ball: free(0.94, 0.95), hide: [free(-0.52, 0.62), free(0.12, 0.9), free(0.52, 0.72), free(-0.2, 0.3), free(-0.85, 0.2)] });
mounds = [...GAMES.flatMap(([post, thing]) => [[...spot[post], 0.45, 0.13], [...spot[thing], 1.0, 0.11]]), [...spot.castle, 0.9, 0.18], [...spot.bucket, 0.6, 0.06], ...spot.hide.map((p) => [...p, 0.6, 0.07])];
smooth(); upload();
// Someone was here before you.
{ const rake = (from, to, bend) => { const [x0, z0] = from, [x1, z1] = to, l = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / l, nz = (x1 - x0) / l; for (let t = 0; t <= 1; t += 0.05 / l) for (let k = -3; k <= 3; k++) { const off = k * 0.2 + Math.sin(t * 3.1) * bend; dig(x0 + (x1 - x0) * t + nx * off, z0 + (z1 - z0) * t + nz * off, 0.1, 0.03); } };
  rake(free(-0.15, 0.66), free(0.38, 0.48), 0.5);
  active.time = 0.3; for (let i = 0; i < 8; i++) slump(0.04); upload(); }

const links = [], loader = new GLTFLoader();
const toy = async (name) => {
  const load = () => loader.loadAsync(`/models/${name}.glb`), g = (await load().catch(load).catch(() => ({ scene: new THREE.Group() }))).scene; // one retry, then do without it
  g.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; const m = o.material; o.material = new THREE.MeshStandardMaterial({ color: m.color, vertexColors: m.vertexColors, roughness: Math.max(0.28, m.roughness), side: THREE.DoubleSide, emissive: m.emissive }); });
  return g;
};
const put = (o, [x, z], scale, sink = 0, turn = 0) => { const g = new THREE.Group(); g.add(o); o.scale.setScalar(scale); g.position.set(x, at(x, z) - sink, z); g.rotation.y = turn; scene.add(g); return g; };

function sign([x, z], draw, lean, base = '#efe3c8', dark = '#8a6a42', w = 2.5) {
  const g = new THREE.Group(), h = 0.78; g.add(block(0.17, 2.3, 0.09, plank(31), 0, 0, -0.07, 0.03));
  const face = wood(33 + w, base, dark, 1024, Math.round(1024 * h / w)), c = face.image.getContext('2d'); try { draw(c, face.image.width, face.image.height); } catch { /* the logo didn't load: a blank sign beats no sandbox */ } face.needsUpdate = true;
  const board = block(w, h, 0.09, new THREE.MeshStandardMaterial({ map: face, roughness: 0.7 }), 0, 0.92, 0, 0.04); g.add(board);
  for (const s of [-1, 1]) { const n = drum(0.026, 0.02, mats.tin, 0, 0.92 + s * 0.24, 0.05, 12); n.rotation.x = Math.PI / 2; g.add(n); }
  g.position.set(x, at(x, z) + 0.08, z); g.rotation.set(-0.42, lean * 0.6, lean); scene.add(g); return g;
}
/** A headset on the corner of a sign: made for VR, but it plays on a PC too. */
const visor = (p, e = 0) => { // the same outline for the solid and the paint on it, e bigger all round
  const x = 0.42 + e, y = 0.25 + e, r = 0.15 + e, n = 0.13 - e * 0.4;
  p.moveTo(-x + r, y); p.lineTo(x - r, y); p.quadraticCurveTo(x, y, x, y - r); p.lineTo(x, -y + r); p.quadraticCurveTo(x, -y, x - r, -y); p.lineTo(n + 0.06, -y); p.quadraticCurveTo(n, -y, n * 0.62, -y + 0.07); p.quadraticCurveTo(0, -y + 0.13, -n * 0.62, -y + 0.07); p.quadraticCurveTo(-n, -y, -n - 0.06, -y); p.lineTo(-x + r, -y); p.quadraticCurveTo(-x, -y, -x, -y + r); p.lineTo(-x, y - r); p.quadraticCurveTo(-x, y, -x + r, y); return p;
};
const slab = (p, e = 0) => { const x = 0.17 + e, y = 0.31 + e, r = 0.05 + e; p.moveTo(-x + r, y); p.lineTo(x - r, y); p.quadraticCurveTo(x, y, x, y - r); p.lineTo(x, -y + r); p.quadraticCurveTo(x, -y, x - r, -y); p.lineTo(-x + r, -y); p.quadraticCurveTo(-x, -y, -x, -y + r); p.lineTo(-x, y - r); p.quadraticCurveTo(-x, y, -x + r, y); return p; };
/** A white plate cut to an outline, with dark glass on it. draw() paints on the glass, 512 to the unit, from the middle. */
function badge(outline, draw) {
  const g = new THREE.Group(), white = mats.std('#fffaf0', 0.5), shell = mesh(new THREE.ExtrudeGeometry(outline(new THREE.Shape(), 0.055), { depth: 0.07, bevelEnabled: false, curveSegments: 10 }), white);
  const art = paint(512, 400, (c, a, b) => { c.translate(a / 2, b / 2); c.scale(a, -a); c.fillStyle = '#15131c'; c.beginPath(); outline(c); c.fill(); c.scale(1 / a, -1 / a); c.fillStyle = '#fffaf0'; draw(c, a); });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1, 400 / 512), new THREE.MeshStandardMaterial({ map: art, transparent: true, roughness: 0.4 })); face.position.z = 0.074; g.add(shell, face); g.userData.white = white; return g;
}
function goggles(post, w) {
  const g = badge(visor, (c, a) => { c.font = `800 ${a * 0.36}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.letterSpacing = '10px'; c.fillText('VR', 5, -a * 0.012); });
  for (const s of [-1, 1]) g.add(block(0.12, 0.2, 0.05, g.userData.white, s * 0.5, 0, 0.03, 0.02)); // where the strap goes
  g.position.set(w / 2 - 0.22, 1.42, 0.05); g.rotation.z = -0.1; g.scale.setScalar(0.92); post.add(g);
}
/** A phone on the corner of a sign: plays well on one. */
function phone(post, w) {
  const g = badge(slab, (c) => { c.beginPath(); c.moveTo(-34, -52); c.lineTo(52, 0); c.lineTo(-34, 52); c.closePath(); c.fill(); c.fillRect(-26, -138, 52, 10); c.fillRect(-34, 126, 68, 10); });
  g.position.set(w / 2 + 0.08, 1.45, 0.05); g.rotation.z = -0.16; g.scale.setScalar(0.95); post.add(g);
}
function alarmBoard() {
  const g = new THREE.Group(), w = 2.3, d = 1.6;
  const art = paint(1024, 712, (c, a, b) => {
    c.fillStyle = '#0d4a35'; c.fillRect(0, 0, a, b); c.strokeStyle = '#1a6b4c'; c.lineWidth = 11; c.lineJoin = c.lineCap = 'round';
    for (const p of [[[120, 150], [330, 150], [430, 250], [430, 420]], [[120, 290], [300, 290], [400, 390]], [[620, 200], [760, 340], [760, 480]], [[610, 420], [690, 500], [690, 640], [200, 640]], [[540, 110], [540, 220]], [[900, 120], [900, 400]], [[120, 440], [240, 560], [430, 560]]]) { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
    c.fillStyle = '#d6b56a'; for (const [x, y] of [[42, 42], [982, 42], [42, 670], [982, 670]]) { c.beginPath(); c.arc(x, y, 24, 0, 7); c.fill(); } c.fillStyle = '#04130d'; for (const [x, y] of [[42, 42], [982, 42], [42, 670], [982, 670]]) { c.beginPath(); c.arc(x, y, 13, 0, 7); c.fill(); }
    c.fillStyle = c.strokeStyle = '#eef0e4'; c.lineWidth = 4; c.font = `600 44px ${FONT}`; c.fillText('TEMP ALARM', 90, 612); c.font = `600 30px ${FONT}`; ['R1', 'R2', 'R3'].forEach((t, i) => c.fillText(t, 352, 130 + i * 132)); c.fillText('LED1', 640, 62); c.fillText('BZ1', 770, 662); c.beginPath(); c.arc(825, 520, 122, 0, 7); c.stroke();
  });
  const top = new THREE.MeshPhysicalMaterial({ map: art, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.25 }), side = mats.std('#8d8a4e', 0.8);
  g.add(mesh(new THREE.BoxGeometry(w, 0.07, d), [side, side, top, side, side, side]));
  const X = (px) => (px / 1024 - 0.5) * w, Z = (py) => (py / 712 - 0.5) * d;
  [['#7a4a22', '#17181b', '#e8762c', '#d2a33c'], ['#c93a2e', '#c93a2e', '#c93a2e', '#d2a33c'], ['#e8c22f', '#7a48b0', '#c93a2e', '#d2a33c']].forEach((b, i) => { const r = resistor(b, 0.62); r.position.set(X(210), 0.045, Z(135 + i * 132)); r.scale.setScalar(1.12); g.add(r); });
  const u = chip(0.36, 0.52, 4, 'LM393'); u.position.set(X(520), 0.035, Z(330)); g.add(u);
  const cap = capacitor(0.1, 0.32); cap.position.set(X(930), 0.035, Z(230)); g.add(cap);
  const buzz = new THREE.Group(); buzz.add(drum(0.25, 0.27, mats.black, 0, 0.135, 0, 48, 0.245), drum(0.05, 0.004, mats.std('#050505', 0.9), 0, 0.271, 0, 24)); buzz.position.set(X(825), 0.035, Z(520)); g.add(buzz);
  const lamp = led('#ff2a14', 0.13); lamp.position.set(X(690), 0.035, Z(105)); g.add(lamp); const glow = new THREE.PointLight('#ff3a1c', 0, 4, 1.8); glow.position.set(X(690), 0.5, Z(105)); g.add(glow);
  g.userData = { lamp, glow }; return g;
}
function duck() {
  const y = mats.std('#f2bd17', 0.3), o = mats.std('#e06a1c', 0.4), g = new THREE.Group(), body = new THREE.SphereGeometry(0.34, 40, 26), p = body.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), b = p.getY(i), z = p.getZ(i), t = Math.max(0, (-z - 0.12) / 0.22); p.setXYZ(i, x * (1 - t * 0.45), b * 0.78 + t * t * 0.24, z * 1.28); } body.computeVertexNormals();
  g.add(mesh(body, y, 0, 0.26, 0), mesh(new THREE.SphereGeometry(0.235, 36, 24), y, 0, 0.66, 0.17), drum(0.22, 0.14, y, 0, 0.47, 0.12, 32, 0.17));
  for (const [b, s, rx] of [[0.625, 1, -0.12], [0.585, 0.9, 0.16]]) { const m = mesh(new THREE.SphereGeometry(0.11, 24, 14), o, 0, b, 0.42); m.scale.set(1.15 * s, 0.36, 1.25 * s); m.rotation.x = rx; g.add(m); }
  for (const s of [-1, 1]) { const w = mesh(new THREE.SphereGeometry(0.2, 24, 16), y, s * 0.325, 0.3, -0.06); w.scale.set(0.3, 0.6, 1.1); g.add(w, mesh(new THREE.SphereGeometry(0.034, 16, 12), mats.std('#0d0c0b', 0.15), s * 0.1, 0.735, 0.372)); }
  return g;
}

/** A whoopee cushion: one rubber skin, drawn as slices from the back of the bag to the lips of the neck. */
const MOUTH = 1.62;
function whoopee(turn) {
  const g = new THREE.Group(), R = 0.9, ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const wide = (z) => { const bag = Math.sqrt(Math.max(0, R * R - z * z)), neck = 0.19 + 0.13 * ease(1.15, MOUTH, z); return z < 0.5 ? bag : bag + (Math.max(neck, bag) - bag) * ease(0.5, 0.86, z); };
  const high = (z) => { const bag = 0.4 * Math.max(0, 1 - (z / R) ** 2) ** 0.55; return z < 0.4 ? bag : Math.max(bag, 0.085 * ease(0.4, 0.85, z)) + 0.03 * ease(1.25, MOUTH, z); };
  const skin = (grow, flat, m) => {
    const N = 90, M = 48, pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) { const s = i / N, z = -R + (MOUTH + R) * (s < 0.3 ? s * s / 0.6 + s * 0.5 : s) * 1, w = Math.max(0.002, wide(z) + grow), h = flat ?? Math.max(0.002, high(z)); for (let j = 0; j < M; j++) { const a = j / M * 6.2832, c = Math.cos(a), n = Math.sin(a), x = w * c, y = h * Math.sign(n) * Math.abs(n) ** 1.15; pos.push(x, y, z + (flat && z < 0 ? -grow * (z / R) ** 2 : 0)); uv.push(x / 2 + 0.5, 0.5 - z / 2); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M; idx.push(a, b, a + M, b, b + M, a + M); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(idx); q.computeVertexNormals(); return mesh(q, m);
  };
  const print = paint(1024, 1024, (c, w) => {
    c.fillStyle = '#e8587f'; c.fillRect(0, 0, w, w); c.translate(w / 2, w / 2); c.rotate(turn); c.fillStyle = c.strokeStyle = '#8d1238'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.translate(0, 34); c.font = `800 216px ${FONT}`; c.fillText('WHOOPEE', 0, -104, 700); c.fillText('CUSHION', 0, 104, 700); c.lineWidth = 15; for (const y of [-240, 236]) { c.beginPath(); c.moveTo(-210, y); c.lineTo(210, y); c.stroke(); }
  });
  const rubber = (o) => new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4, side: THREE.DoubleSide, ...o });
  g.add(skin(0, undefined, rubber({ map: print })), skin(0.06, 0.028, rubber({ color: '#cf3f68' }))); for (const m of g.children) m.position.y = 0.3; return g;
}
/** Green clouds that drift off the end of the cushion. */
function gas(from) {
  const ball = new THREE.SphereGeometry(1, 20, 14), puffs = Array.from({ length: small ? 9 : 14 }, () => { const m = new THREE.Mesh(ball, new THREE.MeshStandardMaterial({ color: '#a9cf2c', emissive: '#7fa318', emissiveIntensity: 0.35, roughness: 1, transparent: true, opacity: 0, depthWrite: false })); m.visible = false; m.userData.age = 9; scene.add(m); return m; }), start = new THREE.Vector3(), way = new THREE.Vector3();
  let next = 0;
  return { blow() { const m = puffs[next++ % puffs.length], u = m.userData; from.updateMatrixWorld(); start.set(0, 0.3, MOUTH); from.localToWorld(start); way.set(0, 0.25, 1).transformDirection(from.matrixWorld); m.position.copy(start); u.age = 0; u.v = way.clone().multiplyScalar(0.9 + Math.random() * 0.5).add(new THREE.Vector3((Math.random() - 0.5) * 0.35, 0, (Math.random() - 0.5) * 0.35)); u.k = 0.75 + Math.random() * 0.5; m.visible = true; },
    move(dt) { for (const m of puffs) { const u = m.userData; if (!m.visible) continue; u.age += dt; if (u.age > 1.9) { m.visible = false; continue; } u.v.multiplyScalar(Math.exp(-dt * 1.7)); u.v.y += dt * 0.55; m.position.addScaledVector(u.v, dt); m.scale.setScalar(u.k * (0.07 + 0.29 * (1 - Math.exp(-u.age * 1.8)))); m.material.opacity = 0.62 * Math.min(1, u.age * 12) * (1 - u.age / 1.9); } } };
}

/** Gary's wagon from It'll Fit, lid up, packed by someone sure of themselves. Drives towards +x. */
function wagon() {
  const g = new THREE.Group(), body = new THREE.Group(), std = mats.std, paintwork = new THREE.MeshPhysicalMaterial({ color: '#ee5d1c', roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3 }), glass = new THREE.MeshPhysicalMaterial({ color: '#a9dcec', roughness: 0.12, clearcoat: 1 }), lining = std('#4a3f63', 0.9), timber = plank(41), add = (...m) => body.add(...m);
  add(block(2.4, 0.3, 1.0, paintwork, 0, 0.4, 0, 0.08), block(2.32, 0.13, 1.04, timber, 0, 0.37, 0, 0.03), block(1.2, 0.06, 0.9, lining, -0.55, 0.56, 0));
  for (const s of [-1, 1]) add(block(1.24, 0.34, 0.07, paintwork, -0.56, 0.7, s * 0.465, 0.03)); add(block(0.07, 0.34, 1.0, paintwork, -1.155, 0.7, 0, 0.03));
  add(block(0.86, 0.62, 0.98, paintwork, 0.45, 0.83, 0, 0.12), block(0.42, 0.2, 0.94, paintwork, 0.98, 0.6, 0, 0.08), block(0.9, 0.3, 0.76, glass, 0.45, 0.93, 0, 0.05));
  for (const x of [0.25, 0.64]) add(block(0.33, 0.29, 1.0, glass, x, 0.93, 0, 0.05));
  add(block(0.06, 0.98, 0.94, paintwork, 0.0, 1.5, 0, 0.03)); // the lid
  for (const x of [-1.22, 1.22]) add(block(0.08, 0.1, 0.98, mats.tin, x, 0.32, 0, 0.04)); for (const s of [-1, 1]) { const l = drum(0.075, 0.04, std('#fff3c4', 0.2), 1.2, 0.52, s * 0.33, 20); l.rotation.z = Math.PI / 2; add(l, block(0.04, 0.16, 0.08, std('#c4202c', 0.3), -1.195, 0.62, s * 0.42)); }
  for (const x of [-0.72, 0.74]) for (const s of [-1, 1]) for (const [r, h, m, z] of [[0.25, 0.16, std('#2b2733', 0.8), 0.47], [0.14, 0.17, mats.tin, 0.475], [0.05, 0.185, std('#d6333f', 0.4), 0.48]]) { const w = drum(r, h, m, x, 0.25, s * z, 36); w.rotation.x = Math.PI / 2; g.add(w); }
  const ball = (r, m, x, y, z, a = 1, b = 1, c = 1) => { const o = mesh(new THREE.SphereGeometry(r, 28, 18), m, x, y, z); o.scale.set(a, b, c); return o; }, load = [];
  const pack = (parts, x, y, z, turn, tilt = 0, k = 1) => { const o = new THREE.Group(); o.add(...parts); o.position.set(x, y, z); o.rotation.set(0, turn, tilt); o.scale.setScalar(k); o.userData.y = y; load.push(o); body.add(o); };
  const fur = std('#a5662f', 0.95), pale = std('#ecc994', 0.95), ink = std('#17120f', 0.25), red = std('#d6262f', 0.5);
  const bear = [ball(0.24, fur, 0, 0.22, 0), ball(0.17, pale, 0, 0.21, 0.1), ball(0.2, fur, 0, 0.56, 0.02), ball(0.1, pale, 0, 0.51, 0.17), ball(0.03, ink, 0, 0.545, 0.265), ball(0.06, red, -0.06, 0.385, 0.18), ball(0.06, red, 0.06, 0.385, 0.18)];
  for (const s of [-1, 1]) bear.push(ball(0.075, fur, s * 0.15, 0.72, 0), ball(0.09, fur, s * 0.25, 0.36, 0.08, 1.5, 0.8, 0.9), ball(0.11, fur, s * 0.17, 0.09, 0.2, 0.9, 0.9, 1.5), ball(0.026, ink, s * 0.075, 0.6, 0.195));
  const teal = std('#1f9c97', 0.5), strap = std('#f0b429', 0.6);
  pack([block(0.62, 0.42, 0.3, teal, 0, 0.21, 0, 0.06), block(0.07, 0.44, 0.32, strap, -0.17, 0.21, 0), block(0.07, 0.44, 0.32, strap, 0.17, 0.21, 0), block(0.2, 0.05, 0.05, std('#2b2733', 0.6), 0, 0.46, 0)], -0.72, 0.59, 0.24, 0.06);
  pack([block(0.5, 0.5, 0.42, std('#c9995c', 0.85), 0, 0.25, 0, 0.02), block(0.51, 0.51, 0.08, std('#e8d3a4', 0.6), 0, 0.25, 0, 0.02)], -0.78, 0.59, -0.2, -0.05);
  pack(bear, -0.27, 0.62, 0.2, 0.15, 0, 1.0); pack([duck()], -0.74, 1.05, 0.14, 0.7, 0.08, 0.72);
  const outline = new THREE.Shape(); outline.moveTo(-0.95, 0); outline.bezierCurveTo(-0.7, 0.23, 0.5, 0.23, 0.95, 0); outline.bezierCurveTo(0.5, -0.23, -0.7, -0.23, -0.95, 0);
  const flat = (from, to) => { const s = new THREE.Shape(); s.moveTo(from, -0.15); s.lineTo(to, -0.15); s.lineTo(to + 0.12, 0.15); s.lineTo(from + 0.12, 0.15); s.closePath(); return mesh(new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false }), std('#fff6e2', 0.4), 0, 0, 0.056); };
  const board = new THREE.Group(); board.add(mesh(new THREE.ExtrudeGeometry(outline, { depth: 0.03, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 24 }), std('#ff5d8f', 0.35)), flat(-0.35, -0.2), flat(-0.1, -0.04)); board.rotation.x = -0.35;
  pack([board], -0.42, 1.18, -0.3, 0, 1.2, 0.92);
  g.add(body); g.userData = { body, load }; return g;
}

/** Fair Share's pizza, cut in six. One slice is leaving and the cheese won't let go: pull(0) is snug, pull(1) is well out. */
function pizza() {
  const g = new THREE.Group(), std = mats.std, R = 1, step = Math.PI / 3, gloss = (o) => new THREE.MeshPhysicalMaterial({ roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.35, ...o });
  const melt = paint(1024, 1024, (c, w) => {
    const r = random(12), blob = (n, colour, a, k) => { c.fillStyle = colour; for (let i = 0; i < n; i++) { c.globalAlpha = a * (0.5 + r()); c.beginPath(); c.ellipse(r() * w, r() * w, k * (0.4 + r()), k * (0.3 + r() * 0.7), r() * 3, 0, 7); c.fill(); } };
    c.fillStyle = '#ffc53a'; c.fillRect(0, 0, w, w); c.filter = 'blur(9px)'; blob(70, '#ffe08a', 0.5, 60); blob(45, '#f08a1e', 0.35, 38); c.filter = 'blur(3px)'; blob(34, '#b9571a', 0.35, 13);
    c.globalAlpha = 1; c.filter = 'blur(5px)'; c.strokeStyle = '#c5301c'; c.lineWidth = 46; c.beginPath(); c.arc(w / 2, w / 2, w * 0.462, 0, 7); c.stroke();
  }); melt.repeat.set(0.5, 0.5); melt.offset.set(0.5, 0.5);
  const cheese = gloss({ map: melt }), goo = gloss({ color: '#ffd257' }), dough = std('#dc9a4c', 0.75), toast = std('#cf8236', 0.7), sausage = gloss({ color: '#c42a20' }), edge = gloss({ color: '#962018' }), leaf = std('#3f8f35', 0.5), olive = std('#2c2433', 0.3);
  g.add(drum(1.2, 0.06, std('#7d4a2b', 0.6), 0, 0.03, 0, 64, 1.24));
  const wedge = (r, h, m, y) => { const s = new THREE.Shape(), a = step / 2 - 0.035; s.moveTo(0.045, 0); s.lineTo(Math.cos(a) * r, -Math.sin(a) * r); s.absarc(0, 0, r, -a, a, false); s.closePath(); const o = mesh(new THREE.ExtrudeGeometry(s, { depth: h, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 14 }).rotateX(-Math.PI / 2), m, 0, y, 0); return o; };
  const slices = Array.from({ length: 6 }, (_, i) => {
    const o = new THREE.Group(), a = step / 2 - 0.05, r = random(60 + i), top = 0.225;
    o.add(wedge(R - 0.02, 0.05, dough, 0.085), wedge(R - 0.06, 0.03, cheese, 0.17));
    const rim = mesh(new THREE.TorusGeometry(R, 0.115, 14, 20, a * 2).rotateX(-Math.PI / 2), toast, 0, 0.175, 0); rim.rotation.y = -a; o.add(rim); for (const e of [-a, a]) o.add(mesh(new THREE.SphereGeometry(0.115, 18, 14), toast, Math.cos(e) * R, 0.175, Math.sin(e) * R));
    for (const [d, t] of [[0.4, (r() - 0.5) * 0.25], [0.72, -0.27 + r() * 0.05], [0.72, 0.25 + r() * 0.05]].slice(0, i % 2 ? 2 : 3)) o.add(drum(0.125, 0.03, edge, Math.cos(t) * d, top, Math.sin(t) * d, 28), drum(0.108, 0.034, sausage, Math.cos(t) * d, top + 0.003, Math.sin(t) * d, 28));
    const b = mesh(new THREE.SphereGeometry(0.1, 18, 10), leaf, 0.56, top + 0.012, i % 2 ? 0.19 : 0.02); b.scale.set(1.15, 0.16, 0.6); b.rotation.y = r() * 3; o.add(b);
    const n = mesh(new THREE.TorusGeometry(0.05, 0.022, 10, 20).rotateX(Math.PI / 2), olive, i % 2 ? 0.8 : 0.24, top + 0.01, i % 2 ? 0.03 : 0.02); o.add(n);
    o.rotation.y = -(i + 0.5) * step; g.add(o); return o; // slice 1 points at whoever is looking
  });
  const mine = slices[1], strand = new THREE.CylinderGeometry(1, 1, 1, 10, 8), q = strand.attributes.position; // thick where it grips, thin in the middle
  for (let i = 0; i < q.count; i++) { const k = 0.42 + 0.58 * (2 * q.getY(i)) ** 2; q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } strand.computeVertexNormals();
  const ends = [[0.1, -1], [0.1, 1], [0.34, -1], [0.38, 1], [0.6, -1], [0.66, 1], [0.86, 1]].map(([d, side]) => { const m = mesh(strand, goo), out = (e) => new THREE.Vector3(Math.cos(e) * d, 0.19, Math.sin(e) * d); g.add(m); return { m, near: out(side * (step / 2 - 0.07)), far: out(side * (step / 2 + 0.07)).applyAxisAngle(new THREE.Vector3(0, 1, 0), mine.rotation.y) }; });
  const from = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  g.userData.pull = (k) => {
    mine.position.set(0, 0.1 + k * 0.2, 0.2 + k * 0.32); mine.rotation.z = 0.1 + k * 0.1; mine.updateMatrix();
    for (const { m, near, far } of ends) { from.copy(near).applyMatrix4(mine.matrix); m.position.copy(from).add(far).multiplyScalar(0.5); from.sub(far); const long = from.length(); m.scale.set(0.062 - long * 0.045, long, 0.062 - long * 0.045); m.quaternion.setFromUnitVectors(up, from.normalize()); }
  };
  g.userData.pull(0.35); return g;
}

/** Omakas-yay!'s tuna nigiri on its wooden stand. lift(0) rests, lift(1) is on its way to someone's mouth. */
function nigiri() {
  const g = new THREE.Group(), cedar = new THREE.MeshStandardMaterial({ map: wood(71, '#d9a566', '#9a6430', 1024, 512), roughness: 0.65 }), bite = new THREE.Group(), r = random(17);
  g.add(block(2.3, 0.13, 1.25, cedar, 0, 0.29, 0, 0.04)); for (const x of [-0.7, 0.7]) g.add(block(0.16, 0.24, 1.1, cedar, x, 0.12, 0, 0.03));
  const tuna = paint(1024, 512, (c, w, h) => {
    c.fillStyle = '#c3202b'; c.fillRect(0, 0, w, h); c.filter = 'blur(10px)'; for (let i = 0; i < 60; i++) { c.fillStyle = i % 2 ? '#a5121f' : '#d83a3e'; c.globalAlpha = 0.35; c.beginPath(); c.ellipse(r() * w, r() * h, 30 + r() * 70, 14 + r() * 26, 0.9, 0, 7); c.fill(); }
    c.globalAlpha = 0.92; c.strokeStyle = '#f6b7a4'; c.lineCap = 'round'; c.filter = 'blur(1.5px)'; for (let i = -1; i < 9; i++) { c.lineWidth = 9 + r() * 7; c.beginPath(); const x = i * 135 + r() * 20; c.moveTo(x, h + 20); c.bezierCurveTo(x + 40, h * 0.7, x + 90, h * 0.3, x + 170, -20); c.stroke(); }
  });
  const long = new THREE.BoxGeometry(1.86, 0.2, 0.86, 40, 4, 20), q = long.attributes.position, t = long.attributes.uv;
  for (let i = 0; i < q.count; i++) { let x = q.getX(i), y = q.getY(i), z = q.getZ(i); const e = 0.09, cx = Math.max(-0.93 + e, Math.min(0.93 - e, x)), cy = Math.max(-0.1 + e, Math.min(0.1 - e, y)), cz = Math.max(-0.43 + e, Math.min(0.43 - e, z)), l = Math.hypot(x - cx, y - cy, z - cz) || 1; x = cx + (x - cx) / l * e; y = cy + (y - cy) / l * e; z = cz + (z - cz) / l * e; t.setXY(i, x / 1.86 + 0.5, z / 0.86 + 0.5 + y * 0.4); q.setXYZ(i, x, y - 0.36 * x * x - 0.42 * z * z, z); }
  long.computeVertexNormals(); const fish = mesh(long, new THREE.MeshPhysicalMaterial({ map: tuna, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.18 }), 0, 0.62, 0); bite.add(fish);
  const grain = new THREE.SphereGeometry(1, 8, 6).scale(0.082, 0.036, 0.036), rice = new THREE.InstancedMesh(grain, new THREE.MeshPhysicalMaterial({ color: '#fbf6ea', roughness: 0.35, clearcoat: 0.4 }), 620), M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < 620; i++) { const y = 1 - 2 * (i + 0.5) / 620, w = Math.sqrt(1 - y * y), a = i * 2.39996, v = [Math.cos(a) * w, y, Math.sin(a) * w], l = v.reduce((n, k) => n + Math.abs(k) ** 3.2, 0) ** (1 / 3.2), k = (0.94 + r() * 0.1) / l; P.set(v[0] * k * 0.7, 0.3 + v[1] * k * 0.26, v[2] * k * 0.34); rice.setMatrixAt(i, M.compose(P, Q.setFromEuler(E.set(r() * 6, r() * 6, r() * 6)), one)); }
  rice.castShadow = rice.receiveShadow = true; bite.add(rice, block(1.24, 0.44, 0.56, mats.std('#efe8d8', 0.8), 0, 0.3, 0, 0.12)); bite.position.y = 0.355; g.add(bite);
  const lacquer = new THREE.MeshPhysicalMaterial({ color: '#1c2f5c', roughness: 0.25, clearcoat: 1 }), sticks = [-1, 1].map((side) => { const o = new THREE.Group(); o.add(drum(0.026, 1.95, lacquer, 0, 0.975, 0, 16, 0.055), drum(0.0555, 0.12, mats.std('#d9a441', 0.3), 0, 1.7, 0, 16, 0.057)); o.userData.side = side; g.add(o); return o; });
  g.userData.lift = (k, s = 0) => {
    bite.position.y = 0.355 + k * 0.42; bite.rotation.set(0, 0, k * 0.1 + Math.sin(s * 9) * 0.02 * k); // from behind and to the right, one stick on each side of the fish
    for (const o of sticks) { o.position.set(0.12, 0.72 + k * 0.42 + (1 - k) * 0.16, o.userData.side * (0.43 + (1 - k) * 0.14)); o.rotation.set(-o.userData.side * 0.1, 0, -0.95 + k * 0.08); }
  };
  g.userData.lift(0); return g;
}

const hidden = [], beat = [];
async function build() {
  await Promise.all([document.fonts.load(`800 40px ${FONT}`), document.fonts.load(`600 40px ${FONT}`)]).catch(() => {});
  const name = paint(2048, 220, (c, w, h) => { c.font = `800 190px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.letterSpacing = '34px'; c.fillStyle = '#fff4dc'; c.fillText('SANDBOX', w / 2 + 17, h / 2 + 8); const r = random(4); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 1500; i++) { c.globalAlpha = r() * 0.7; c.fillRect(r() * w, r() * h, 4 + r() * 60, 1 + r() * 1.6); } });
  const lw = Math.min(long * 0.62, 5.4), lettering = new THREE.Mesh(new THREE.PlaneGeometry(lw, lw * 220 / 2048), new THREE.MeshStandardMaterial({ map: name, transparent: true, roughness: 0.8, emissive: '#fff4dc', emissiveMap: name, emissiveIntensity: 0.28 })); lettering.position.set(0, RIM - 0.4, D / 2 + T + 0.004); lettering.receiveShadow = true; scene.add(lettering);

  const [turtle, castle, bucket, ball, chest, star, clam, crab, cat] = await Promise.all(['turtle', 'castle', 'bucket', 'ball', 'chest', 'starfish', 'clam', 'crab', 'cat'].map(toy));
  const logo = new Image(); logo.src = '/img/slowdoku-logo.webp'; const who = new Image(); who.src = '/img/who-farted-logo.webp'; const fit = new Image(); fit.src = '/img/it-will-fit-logo.webp'; const sol = new Image(); sol.src = '/img/sunspot-logo.webp'; const fair = new Image(); fair.src = '/img/fair-share-logo.webp'; const oma = new Image(); oma.src = '/img/omakas-yay-logo.webp'; await Promise.all([logo.decode(), who.decode(), fit.decode(), sol.decode(), fair.decode(), oma.decode()]).catch(() => {});
  const t = put(turtle, spot.turtle, 0.66, 0.06, 0.22), a = alarmBoard(), b = put(a, spot.board, TALL ? 1.0 : 0.96, -0.12, -0.26); a.rotation.set(0.42, 0, 0.1);
  const wide = 2.35, s1 = sign(spot.slowSign, (c, w, h) => c.drawImage(logo, w * 0.07, h / 2 - w * 0.86 * 0.142 / 2, w * 0.86, w * 0.86 * 0.142), 0.035, '#0f6472', '#06323a', wide);
  const s2 = sign(spot.alarmSign, (c, w, h) => { c.fillStyle = '#b3261c'; c.font = `800 ${h * 0.5}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ALARM SIMULATOR', w / 2, h * 0.54, w * 0.9); }, -0.04, undefined, undefined, wide);
  const s3 = sign(spot.fartSign, (c, w, h) => { const k = Math.min(w * 0.88 / who.width, h * 0.74 / who.height); c.drawImage(who, (w - who.width * k) / 2, (h - who.height * k) / 2, who.width * k, who.height * k); }, 0.02, '#4a3460', '#1c1227', wide);
  const s4 = sign(spot.fitSign, (c, w, h) => { const k = Math.min(w * 0.88 / fit.width, h * 0.84 / fit.height); c.drawImage(fit, (w - fit.width * k) / 2, (h - fit.height * k) / 2, fit.width * k, fit.height * k); }, -0.025, '#e8702a', '#8a3410', wide);
  const s5 = sign(spot.sunSign, (c, w, h) => { const k = Math.min(w * 0.88 / sol.width, h * 0.86 / sol.height); c.drawImage(sol, (w - sol.width * k) / 2, (h - sol.height * k) / 2, sol.width * k, sol.height * k); }, 0.03, '#58b4e8', '#1f6ea6', wide);
  const s6 = sign(spot.fairSign, (c, w, h) => { const k = Math.min(w * 0.88 / fair.width, h * 0.8 / fair.height); c.drawImage(fair, (w - fair.width * k) / 2, (h - fair.height * k) / 2, fair.width * k, fair.height * k); }, -0.03, '#f7d774', '#b07a1c', wide);
  const pie = pizza(), dish = put(pie, spot.pizza, TALL ? 0.86 : 0.82, -0.2, 0.12), eater = { el: document.getElementById('go-fair'), parts: [dish, s6], move: dish }; pie.rotation.x = 0.4;
  let tug = 0.35; beat.push((s, dt) => { if (calm) return; const goal = eater.on ? 1 : 0.35 + Math.max(0, Math.sin(s * 0.9)) ** 3 * 0.45; tug += (goal - tug) * Math.min(1, dt * 6); pie.userData.pull(tug); }); // a slow tug, and a proper one when you reach for it
  const s7 = sign(spot.sushiSign, (c, w, h) => { const k = Math.min(w * 0.88 / oma.width, h * 0.72 / oma.height); c.drawImage(oma, (w - oma.width * k) / 2, (h - oma.height * k) / 2, oma.width * k, oma.height * k); }, 0.025, '#24447c', '#0e1d3c', wide);
  for (const s of [s2, s7]) goggles(s, wide); for (const s of [s1, s3, s4, s5, s6]) phone(s, wide);
  const roll = nigiri(), tray = put(roll, spot.sushi, TALL ? 0.92 : 0.8, -0.12, TALL ? -0.16 : 0.42), chef = { el: document.getElementById('go-omakase'), parts: [tray, s7], move: tray }; roll.rotation.x = 0.3;
  let bite = 0; beat.push((s, dt) => { if (calm) return; const goal = chef.on ? 1 : Math.max(0, Math.sin(s * 0.75 + 2)) ** 4 * 0.35; bite += (goal - bite) * Math.min(1, dt * 6); roll.userData.lift(bite, s); }); // the chopsticks can't wait
  const nap = put(cat, spot.cat, 1.65, 0.05, 0.08), sleeper = { el: document.getElementById('go-sunspot'), parts: [nap, s5], move: nap }, wag = cat.getObjectByName('tail');
  beat.push((s) => { if (calm) return; const b = Math.sin(s * 1.6) * 0.022; cat.scale.set(1.65 * (1 - b * 0.4), 1.65 * (1 + b), 1.65); if (wag) wag.rotation.y = Math.sin(s * (sleeper.on ? 5 : 1.3)) * (sleeper.on ? 0.3 : 0.14); }); // fast asleep; the tail isn't
  const car = wagon(), ride = put(car, spot.wagon, 0.84, 0.06, TALL ? -0.22 : -0.16), driver = { el: document.getElementById('go-fit'), parts: [ride, s4], move: ride };
  let bump = 9, wait = 4.2; // every few seconds it hits a bump, and the luggage goes up
  beat.push((s, dt) => {
    if (calm) return; bump += dt; wait -= dt; if (wait < 0 || (driver.on && bump > 0.75)) { bump = 0; wait = 7; }
    const t = Math.min(1, bump / 0.6), up = Math.sin(t * Math.PI) * (1 - t * 0.3), u = car.userData; u.body.position.y = up * 0.07; u.body.rotation.z = Math.sin(t * Math.PI * 2) * 0.045;
    u.load.forEach((o, i) => { const q = Math.max(0, Math.min(1, (bump - 0.05 - i * 0.025) / 0.62)); o.position.y = o.userData.y + Math.sin(q * Math.PI) * (0.1 + (i % 3) * 0.05); });
  });
  const turn = 0.75, bag = whoopee(turn), cushion = put(bag, spot.cushion, 0.92, 0.1, turn), cloud = gas(bag), farter = { el: document.getElementById('go-farted'), parts: [cushion, s3], move: cushion };
  let rest = 2.5, toot = 0, due = 0; // now and then it lets one go by itself
  beat.push((s, dt) => {
    if (calm) return; rest -= dt; if (toot <= 0 && (farter.on ? rest < 5.6 : rest < 0)) { toot = farter.on ? 0.9 : 0.4; rest = 6.5; }
    const go = toot > 0; toot -= dt; due -= dt; if (go && due <= 0) { due = 0.07; cloud.blow(); } cloud.move(dt);
    const press = (bag.userData.press = (bag.userData.press ?? 0) + ((go ? 1 : 0) - (bag.userData.press ?? 0)) * Math.min(1, dt * 10)), shake = go ? Math.sin(s * 95) * 0.03 : 0; bag.scale.set(0.92 * (1 + press * 0.06 + shake), 0.92 * (1 - press * 0.42 - shake), 0.92 * (1 + press * 0.04)); bag.rotation.y = shake * 0.6;
  });
  put(castle, spot.castle, 1.3, 0.05, TALL ? -0.12 : 0.25).traverse((o) => { if (o.isMesh && o.material.color.getHex() === new THREE.Color('#EFC77E').getHex()) o.material.color.set('#d9b078'); });
  put(bucket, spot.bucket, 1.35, 0.07, 0.5); if (D / 2 - open > 5) put(ball, spot.ball, 0.85, 0.08, 0.4); // no room beside the castle on a short screen
  beat.push((s) => { const on = calm ? 0.6 : (s % 1.5) < 0.75 ? 1 : 0; a.userData.lamp.material.emissiveIntensity = 0.15 + on * 3.2; a.userData.glow.intensity = on * 5; });

  links.push({ el: document.getElementById('go-slowdoku'), parts: [t, s1], move: t }, { el: document.getElementById('go-alarm'), parts: [b, s2], move: b }, farter, driver, sleeper, eater, chef);
  for (const l of links) { l.y = l.move.position.y; l.hop = 0; for (const e of ['pointerenter', 'focus']) l.el.addEventListener(e, () => { l.on = true; }); for (const e of ['pointerleave', 'blur']) l.el.addEventListener(e, () => { l.on = false; }); }

  [[duck(), 0.72, 'a rubber duck'], [star, 0.62, 'a starfish'], [crab, 0.24, 'a crab'], [chest, 0.95, 'a treasure chest'], [clam, 0.6, 'a clam with a pearl']].forEach(([o, k, label], i) => {
    const p = spot.hide[i], g = put(o, p, k, 0, [0.4, 0, -0.3, 0.5, -0.4][i]), tall = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()).y; g.position.y = -0.16 - tall; g.visible = false; hidden.push({ g, p, label, tall, top: -0.16, rest: 0, t: -1 });
  });
  // The duck gives the game away: its head is already showing.
  hidden[0].g.visible = true; hidden[0].g.position.y = at(...hidden[0].p) - hidden[0].tall * 0.56; hidden[0].top = -0.16;
  resize(); document.body.classList.add('ready'); requestAnimationFrame(frame);
}

/* --------------------------------------------------------------- camera */
const drift = new THREE.Vector2(), want = new THREE.Vector2(), shape = innerWidth / innerHeight; let dist = 20, turned = 0;
function resize() {
  const w = innerWidth, h = innerHeight; let shift; renderer.setSize(w, h, false); [dist, shift] = fit(W, D); scene.fog.near = dist + 5; scene.fog.far = dist + 32;
  camera.setViewOffset(w, h, 0, shift * h / 2, w, h); place(0, 0, dist); track();
  clearTimeout(turned); if (Math.abs(Math.log(w / h / shape)) > 0.35) turned = setTimeout(() => location.reload(), 500); // turned the phone: build a box for the new shape
}
/** Keeps the real links sitting on top of their toys. */
const box3 = new THREE.Box3(), corner = new THREE.Vector3();
function track() {
  for (const l of links) {
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const o of l.parts) { box3.setFromObject(o); box3.min.y = Math.max(box3.min.y, 0.05); for (let i = 0; i < 8; i++) { corner.set(i & 1 ? box3.max.x : box3.min.x, i & 2 ? box3.max.y : box3.min.y, i & 4 ? box3.max.z : box3.min.z).project(camera); x0 = Math.min(x0, corner.x); x1 = Math.max(x1, corner.x); y0 = Math.min(y0, corner.y); y1 = Math.max(y1, corner.y); } }
    Object.assign(l.el.style, { left: `${(x0 + 1) * 50}%`, top: `${(1 - y1) * 50}%`, width: `${(x1 - x0) * 50}%`, height: `${(y1 - y0) * 50}%` });
  }
}

/* ---------------------------------------------------------------- hands */
const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), mouse = new THREE.Vector2(); let hand = null;
const reachFor = (e) => { mouse.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); ray.setFromCamera(mouse, camera); return ray.ray.intersectPlane(floor, hit) && Math.abs(hit.x) < W / 2 - 0.06 && Math.abs(hit.z) < D / 2 - 0.06 ? hit : null; };
canvas.addEventListener('pointerdown', (e) => { const p = reachFor(e); hand = p ? p.clone() : null; if (p) { canvas.setPointerCapture(e.pointerId); dig(p.x, p.z, 0.33, 0.13); document.body.classList.add('digging'); } });
canvas.addEventListener('pointermove', (e) => {
  want.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5); if (!hand) { canvas.style.cursor = reachFor(e) ? 'grab' : ''; return; }
  const p = reachFor(e); if (!p) return; const d = Math.hypot(p.x - hand.x, p.z - hand.z), n = Math.floor(d / 0.07); for (let i = 1; i <= n; i++) dig(hand.x + (p.x - hand.x) * i / n, hand.z + (p.z - hand.z) * i / n); if (n) hand.copy(p);
});
for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { hand = null; document.body.classList.remove('digging'); });
document.getElementById('smooth').addEventListener('click', () => {
  smooth(); upload(); for (const h of hidden) { h.t = -1; h.g.visible = h === hidden[0]; h.g.position.y = h === hidden[0] ? at(...h.p) - h.tall * 0.56 : -0.16 - h.tall; } say.textContent = HINT;
});
const HINT = say.textContent;
const NEAR = [[0, 0], ...Array.from({ length: 10 }, (_, i) => [Math.cos(i * 0.628) * 0.4, Math.sin(i * 0.628) * 0.4])]; // digging close by counts
function uncover(dt) {
  for (const h of hidden) {
    if (h.t < 0) { if (NEAR.every(([a, b]) => at(h.p[0] + a, h.p[1] + b) > h.top)) continue; h.t = 0; h.from = h.g.position.y; h.g.visible = true; h.rest = Math.max(-0.25, at(...h.p)) - 0.04; const n = hidden.filter((x) => x.t >= 0).length; say.textContent = n === hidden.length ? `You found ${h.label}. That's all five!` : `You found ${h.label}. ${hidden.length - n} still buried.`; }
    if (h.t < 1) { h.t = Math.min(1, h.t + dt * 1.7); const t = h.t, s = 1 + 1.9 * (t - 1) ** 3 + 0.9 * (t - 1) ** 2; h.g.position.y = h.from + (h.rest - h.from) * s; h.g.rotation.z = Math.sin(t * 14) * 0.13 * (1 - t); }
  }
}

let last = performance.now(), seconds = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now; seconds += dt; if (!calm) clock.value = seconds;
  slump(dt); uncover(dt); for (const f of beat) f(seconds, dt);
  for (const l of links) { l.hop += ((l.on ? 1 : 0) - l.hop) * Math.min(1, dt * 9); l.move.position.y = l.y + l.hop * (0.12 + (calm ? 0 : Math.sin(seconds * 7) * 0.03)); }
  if (!calm) { drift.lerp(want, Math.min(1, dt * 2.5)); place(drift.x * 0.9, -drift.y * 0.5, dist); sun.position.x = -13 * far + Math.sin(seconds * 0.5) * 0.12; }
  renderer.render(scene, camera);
}
addEventListener('resize', () => { if (links.length) resize(); });
build().catch((e) => { document.body.classList.add('flat'); throw e; });
