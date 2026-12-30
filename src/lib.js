// Shared by both pages: renderer, lighting, textures and small electronic parts.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const FONT = '"Saira Condensed", "Arial Narrow", sans-serif';
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const small = Math.min(innerWidth, innerHeight) < 700;

export function random(seed) { // repeatable random numbers, so the scene is the same every visit
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function makeRenderer(canvas) {
  let r; try { r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { document.body.classList.add('flat'); throw e; } // no 3D: the pages still work as plain links
  r.setPixelRatio(Math.min(devicePixelRatio, small ? 1.6 : 2));
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  return r;
}

/** Turns a list of glowing panels into reflections. Each is [x, y, z, width, height, colour, strength]. */
export function reflections(renderer, base, panels) {
  const s = new THREE.Scene(); s.background = new THREE.Color(base);
  for (const [x, y, z, w, h, colour, power] of panels) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  }
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.02).texture; p.dispose(); return t;
}

export function paint(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Weathered timber: long wavering grain, a few knots, faded edges. */
export function wood(seed, base, dark, w = 1024, h = 160) {
  return paint(w, h, (c) => {
    const r = random(seed); c.fillStyle = base; c.fillRect(0, 0, w, h);
    const knots = Array.from({ length: 2 }, () => [r() * w, r() * h, 8 + r() * 12]);
    for (let i = 0; i < 170; i++) {
      const y0 = r() * h, ph = r() * 9, amp = 1 + r() * 3; c.strokeStyle = r() < 0.72 ? dark : '#fff2d8'; c.globalAlpha = 0.05 + r() * 0.16; c.lineWidth = 0.5 + r() * 1.8; c.beginPath();
      for (let x = 0; x <= w; x += 12) { let y = y0 + Math.sin(x / 170 + ph) * amp; for (const [kx, ky, kr] of knots) { const d = Math.hypot(x - kx, (y - ky) * 2.2); y += (Math.sign(y - ky) || 1) * kr * Math.exp(-((d / (kr * 2.6)) ** 2)); } x ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.stroke();
    }
    c.globalAlpha = 0.45; for (const [x, y, k] of knots) { c.fillStyle = dark; c.beginPath(); c.ellipse(x, y, k * 0.8, k * 0.4, 0, 0, 7); c.fill(); }
    c.globalAlpha = 1;
  });
}

const std = (color, roughness = 0.5, metalness = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
export const mats = {
  gold: std('#e2ad4a', 0.24, 1), tin: std('#c9ccd0', 0.28, 1), black: std('#17181b', 0.42), epoxy: std('#1b1c1f', 0.62), tan: std('#c7a06c', 0.5),
  std,
};
export const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
export const block = (w, h, d, mat, x, y, z, r = 0.02) => mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), mat, x, y, z);
export const drum = (r, h, mat, x, y, z, n = 32, top = r) => mesh(new THREE.CylinderGeometry(top, r, h, n), mat, x, y, z);

/** A through-hole resistor lying along x, `len` between its legs. */
export function resistor(bands, len = 0.62) {
  const g = new THREE.Group(), pts = [[0, -0.2], [0.05, -0.195], [0.072, -0.17], [0.072, -0.12], [0.056, -0.09], [0.056, 0.09], [0.072, 0.12], [0.072, 0.17], [0.05, 0.195], [0, 0.2]].map(([x, y]) => new THREE.Vector2(x, y));
  const body = mesh(new THREE.LatheGeometry(pts, 28), mats.tan, 0, 0.09, 0); body.rotation.z = Math.PI / 2; g.add(body);
  bands.forEach((c, i) => { const x = [-0.145, -0.055, 0.015, 0.145][i], b = drum(i % 3 ? 0.058 : 0.0735, 0.032, std(c, 0.45), x, 0.09, 0, 28); b.rotation.z = Math.PI / 2; g.add(b); });
  for (const s of [-1, 1]) g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.19, 0.09], [len / 2 - 0.03, 0.09], [len / 2, 0.07], [len / 2, -0.02]].map(([x, y]) => new THREE.Vector3(s * x, y, 0)), false, 'catmullrom', 0.2), 16, 0.011, 8), mats.tin));
  return g;
}
export function led(colour, r = 0.12) {
  const pts = [[r * 1.18, 0], [r * 1.18, r * 0.3], [r, r * 0.32], [r, r * 1.5], [r * 0.87, r * 2], [r * 0.55, r * 2.36], [0, r * 2.5]].map(([x, y]) => new THREE.Vector2(x, y));
  return mesh(new THREE.LatheGeometry(pts, 32), new THREE.MeshPhysicalMaterial({ color: colour, emissive: colour, emissiveIntensity: 0, roughness: 0.12, clearcoat: 1 }));
}
export function chip(w, d, pins, label) {
  const g = new THREE.Group(); g.add(block(w, 0.16, d, mats.epoxy, 0, 0.13, 0, 0.025));
  const leg = new THREE.BoxGeometry(0.1, 0.025, 0.055), foot = new THREE.BoxGeometry(0.025, 0.12, 0.055), m = new THREE.InstancedMesh(leg, mats.tin, pins * 2), n = new THREE.InstancedMesh(foot, mats.tin, pins * 2), t = new THREE.Matrix4();
  for (let i = 0; i < pins * 2; i++) { const s = i < pins ? -1 : 1, z = ((i % pins) - (pins - 1) / 2) * (d * 0.88 / Math.max(1, pins - 1)); m.setMatrixAt(i, t.makeTranslation(s * (w / 2 + 0.09), 0.015, z)); n.setMatrixAt(i, t.makeTranslation(s * (w / 2 + 0.035), 0.07, z)); }
  m.castShadow = n.castShadow = true; g.add(m, n);
  if (label) {
    const tex = paint(512, Math.round(512 * d / w), (c, W, H) => { c.fillStyle = 'rgba(214,214,206,.72)'; c.textAlign = 'center'; c.textBaseline = 'middle'; const L = [].concat(label), s = Math.min(W / 4.4, H / (L.length * 1.5)); c.font = `600 ${s}px ${FONT}`; L.forEach((l, i) => c.fillText(l, W / 2, H / 2 + (i - (L.length - 1) / 2) * s * 1.15, W * 0.86)); c.beginPath(); c.arc(W * 0.09, H * 0.1, W * 0.03, 0, 7); c.fill(); });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.94, d * 0.94).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.9 })); p.position.y = 0.2115; g.add(p);
  }
  return g;
}
export function capacitor(r, h, sleeve = '#1d2c52') {
  const g = new THREE.Group(), pts = [[r, 0], [r * 1.02, h * 0.06], [r * 0.95, h * 0.1], [r, h * 0.15], [r, h * 0.95], [r * 0.93, h]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(mesh(new THREE.LatheGeometry(pts, 40), std(sleeve, 0.35)), drum(r * 0.92, 0.012, mats.tin, 0, h - 0.004, 0, 40));
  const stripe = mesh(new THREE.CylinderGeometry(r * 1.004, r * 1.004, h * 0.78, 12, 1, true, 0, 0.7), std('#c9cdd2', 0.4), 0, h * 0.55, 0); g.add(stripe);
  for (const a of [0, Math.PI / 2]) { const k = mesh(new THREE.BoxGeometry(r * 1.5, 0.006, 0.014), mats.black, 0, h + 0.001, 0); k.rotation.y = a; g.add(k); }
  return g;
}
