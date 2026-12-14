// US police vehicles for the realistic Shorts: a black-and-white patrol car and a dark SWAT van.
// Each is a side silhouette extruded across its width (wheel arches cut into the outline), tinted glass laid on the
// sides and screens, white door panels with POLICE, a roof light bar (one red lens, one blue), and four wheels that roll.
// Origin: on the ground, centred under the car; the car points along +x (its front), its left side faces -z.
import * as THREE from 'three';
import { std, rbox, cyl } from './street.js';

const glassM = new THREE.MeshStandardMaterial({ color: '#0c1118', roughness: 0.06, metalness: 0.85 });
const rubber = std({ color: '#151516', roughness: 0.9 }), alloy = std({ color: '#b9bec4', roughness: 0.3, metalness: 0.9 });

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// the white door panel of a black-and-white: POLICE in black across it, a thin black pinstripe under the text
function doorPanel() {
  return canvasTex(1024, 256, (g, w, h) => { g.fillStyle = '#f4f5f6'; g.fillRect(0, 0, w, h);
    g.font = `900 ${h * 0.42}px 'Helvetica Neue', Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#121315'; g.fillText('POLICE', w / 2, h * 0.46);
    g.fillRect(w * 0.12, h * 0.74, w * 0.76, h * 0.03); });
}
function textTex(text, fg, bg, w = 512, h = 128) {
  return canvasTex(w, h, (g) => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    g.font = `900 ${h * 0.72}px 'Helvetica Neue', Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg; g.fillText(text, w / 2, h / 2 + 4); });
}

// outline (x along the length, y up) with two wheel arches cut into the bottom edge
function silhouette(pts, arches, bottom, R) {
  const s = new THREE.Shape(); const [p0, ...rest] = pts; s.moveTo(...p0); for (const p of rest) s.lineTo(...p);
  // back along the bottom from the front to the rear, arch by arch (arches given front first)
  for (const ax of arches) { s.lineTo(ax + R, bottom); s.absarc(ax, bottom, R, 0, Math.PI, false); s.lineTo(ax - R, bottom); }
  s.closePath(); return s;
}
function extrude(shape, width, mat, bevel = 0.05) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: width - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 24 });
  g.translate(0, 0, -(width - 2 * bevel) / 2); return new THREE.Mesh(g, mat);
}
// a flat panel following a polygon (x, y), placed on a side at z
function sidePanel(poly, z, mat, parent, flip = false) {
  const s = new THREE.Shape(); s.moveTo(...poly[0]); for (const p of poly.slice(1)) s.lineTo(...p); s.closePath();
  const g = new THREE.ShapeGeometry(s); const m = new THREE.Mesh(g, mat); m.position.z = z; if (flip) m.rotation.y = Math.PI; if (flip) m.scale.x = -1;
  parent.add(m); return m;
}
// a decal quad on a side: x0..x1, y0..y1 at z (faces outward: -z side if z < 0)
function decal(tex, x0, x1, y0, y1, z, parent, o = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), new THREE.MeshStandardMaterial({ map: tex, roughness: o.rough ?? 0.35, metalness: 0.1, transparent: !!o.alpha, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); if (z < 0) m.rotation.y = Math.PI; parent.add(m); return m;
}
function wheels(parent, xs, R, z, w) {
  const out = [];
  for (const x of xs) for (const sz of [-1, 1]) {
    const wg = new THREE.Group(); wg.position.set(x, R, sz * z); parent.add(wg);
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(R, R, w, 32), rubber); tyre.rotation.x = Math.PI / 2; wg.add(tyre);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.62, R * 0.62, 0.02, 24), alloy); rim.rotation.x = Math.PI / 2; rim.position.z = sz * (w / 2 + 0.002); wg.add(rim);
    for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.04, R * 0.5, 0.012), rubber); sp.position.set(Math.sin(k * 1.2566) * R * 0.3, Math.cos(k * 1.2566) * R * 0.3, sz * (w / 2 + 0.014)); sp.rotation.z = -k * 1.2566; wg.add(sp); }
    out.push(wg);
  }
  return out;
}
// a roof light bar: dark base, two blue lenses that flash, a white "POLICE" sign front and back
function lightBar(parent, x, y, len, wid) {
  const g = new THREE.Group(); g.position.set(x, y, 0); parent.add(g);
  rbox(0.28, 0.05, wid, 0.015, std({ color: '#18191b', roughness: 0.5 }), g, 0, 0.025, 0);
  const lenses = [];
  for (const sz of [-1, 1]) { const red = sz < 0, m = new THREE.MeshStandardMaterial({ color: red ? '#4a0d0d' : '#0d1a4a', emissive: red ? '#ff2a1a' : '#3060ff', emissiveIntensity: 0, roughness: 0.2, transparent: true, opacity: 0.92 });
    const l = rbox(0.24, 0.085, wid * 0.42, 0.02, m, g, 0, 0.09, sz * wid * 0.27); lenses.push(m); void l; }
  void len; return lenses;
}

export function buildPoliceCar() {
  const car = new THREE.Group(), body = new THREE.Group(); car.add(body);
  const W = 1.86, R = 0.34, bottom = 0.3;
  const paint = new THREE.MeshPhysicalMaterial({ color: '#111214', roughness: 0.3, metalness: 0.25, clearcoat: 0.9, clearcoatRoughness: 0.12 });
  const pts = [[4.62, 0.3], [4.7, 0.5], [4.68, 0.78], [4.5, 0.93], [3.25, 1.06], [2.6, 1.47], [2.4, 1.5], [0.45, 1.5], [0.12, 1.43], [0.03, 1.05], [0, 0.6], [0.06, 0.3]];
  // shape: front-bottom first, round the top to the rear, then the bottom edge back to the front through the arches
  const s = new THREE.Shape(); s.moveTo(0.06, bottom);
  for (const p of [[0, 0.6], [0.03, 1.05], [0.12, 1.43], [0.45, 1.5], [2.4, 1.5], [2.6, 1.47], [3.25, 1.06], [4.5, 0.93], [4.68, 0.78], [4.7, 0.5], [4.62, bottom]]) s.lineTo(...p);
  for (const ax of [3.78, 0.9]) { s.lineTo(ax + R + 0.06, bottom); s.absarc(ax, bottom, R + 0.06, 0, Math.PI, false); s.lineTo(ax - R - 0.06, bottom); }
  s.closePath(); void pts;
  const shell = extrude(s, W, paint); shell.position.x = -2.35; body.add(shell);
  shell.castShadow = shell.receiveShadow = true;
  // dark lower trim + bumpers
  const trim = std({ color: '#2a2c2f', roughness: 0.6 });
  rbox(0.18, 0.22, W - 0.04, 0.05, trim, body, 2.3, 0.42, 0); rbox(0.16, 0.22, W - 0.04, 0.05, trim, body, -2.3, 0.42, 0);
  // glass: side windows (both sides), windscreen, rear screen
  const win = [[0.22, 1.02], [0.3, 1.38], [2.38, 1.39], [2.98, 1.04]];
  for (const sz of [-1, 1]) { const m = sidePanel(win.map(([x, y]) => [x - 2.35, y]), sz * (W / 2 + 0.004), glassM, body); if (sz < 0) m.rotation.y = Math.PI, m.scale.x = -1;
    // the B-pillar
    const pil = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.38), std({ color: '#111', roughness: 0.4 })); pil.position.set(1.35 - 2.35, 1.2, sz * (W / 2 + 0.006)); if (sz < 0) pil.rotation.y = Math.PI; body.add(pil); }
  // a screen laid along the roof line between two outline points (the plane is horizontal, then tilted about z)
  const screen = (a, b, wd, out) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.hypot(b[0] - a[0], b[1] - a[1]) - 0.06, wd), glassM); m.geometry.rotateX(-Math.PI / 2);
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = -Math.sin(ang), ny = Math.cos(ang);
    m.position.set((a[0] + b[0]) / 2 - 2.35 + nx * out, (a[1] + b[1]) / 2 + ny * out, 0); m.rotation.z = ang; body.add(m); return m; };
  screen([2.6, 1.47], [3.25, 1.06], W - 0.2, 0.012); screen([0.03, 1.05], [0.12, 1.43], W - 0.24, 0.012);
  // black-and-white: both doors white with POLICE across them
  const dp = doorPanel();
  for (const sz of [-1, 1]) decal(dp, 0.55 - 2.35, 3.0 - 2.35, 0.42, 1.0, sz * (W / 2 + 0.008), body);
  // headlights / tail lights
  const head = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff2d8', emissiveIntensity: 2.2 });
  const tail = new THREE.MeshStandardMaterial({ color: '#5a0000', emissive: '#ff1a10', emissiveIntensity: 1.2 });
  for (const sz of [-1, 1]) { rbox(0.06, 0.1, 0.3, 0.02, head, body, 4.66 - 2.35, 0.8, sz * 0.62); rbox(0.06, 0.24, 0.12, 0.02, tail, body, 0.02 - 2.35, 1.0, sz * 0.82); }
  const bonnet = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.18), new THREE.MeshStandardMaterial({ map: textTex('POLICE', '#f4f5f6', null), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }));
  bonnet.rotation.set(-Math.PI / 2 + 0.1, 0, -Math.PI / 2); bonnet.position.set(4.05 - 2.35, 1.0, 0); body.add(bonnet);
  const lenses = lightBar(body, 1.25 - 2.35, 1.5, 1.2, 1.3);
  const wh = wheels(car, [3.78 - 2.35, 0.9 - 2.35], R, W / 2 - 0.13, 0.24);
  car.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  car.userData = { body, lenses, wheels: wh, R };
  return car;
}

export function buildPoliceVan() {
  const van = new THREE.Group(), body = new THREE.Group(); van.add(body);
  const W = 2.02, R = 0.37, bottom = 0.34, X0 = -2.95;
  const paint = new THREE.MeshPhysicalMaterial({ color: '#1e2228', roughness: 0.38, metalness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const s = new THREE.Shape(); s.moveTo(0.05, bottom);
  for (const p of [[0, 0.55], [0, 2.5], [0.1, 2.6], [4.55, 2.6], [4.75, 2.52], [5.2, 1.62], [5.72, 1.3], [5.88, 1.05], [5.9, 0.5], [5.82, bottom]]) s.lineTo(...p);
  for (const ax of [4.95, 1.05]) { s.lineTo(ax + R + 0.06, bottom); s.absarc(ax, bottom, R + 0.06, 0, Math.PI, false); s.lineTo(ax - R - 0.06, bottom); }
  s.closePath();
  const shell = extrude(s, W, paint, 0.06); shell.position.x = X0; body.add(shell);
  const trim = std({ color: '#121416', roughness: 0.6 });
  rbox(0.16, 0.26, W - 0.04, 0.05, trim, body, 5.86 + X0, 0.48, 0); rbox(0.14, 0.26, W - 0.04, 0.05, trim, body, 0.02 + X0, 0.48, 0);
  // cab windows + windscreen
  for (const sz of [-1, 1]) { const m = sidePanel([[4.62, 1.55], [4.62, 2.38], [4.78, 2.4], [5.12, 1.6]].map(([x, y]) => [x + X0, y]), sz * (W / 2 + 0.005), glassM, body); if (sz < 0) m.rotation.y = Math.PI, m.scale.x = -1; }
  { const a = [4.75, 2.52], b = [5.2, 1.62], m = new THREE.Mesh(new THREE.PlaneGeometry(Math.hypot(b[0] - a[0], b[1] - a[1]) - 0.06, W - 0.2), glassM); m.geometry.rotateX(-Math.PI / 2);
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]); m.position.set((a[0] + b[0]) / 2 + X0 - Math.sin(ang) * 0.012, (a[1] + b[1]) / 2 + Math.cos(ang) * 0.012, 0); m.rotation.z = ang; body.add(m); }
  // livery: SWAT big and white, POLICE under it, a thin white stripe low, both sides
  for (const sz of [-1, 1]) {
    decal(textTex('SWAT', '#ffffff', null, 1024, 220), 0.6 + X0, 3.9 + X0, 1.5, 2.2, sz * (W / 2 + 0.008), body, { alpha: true });
    decal(textTex('POLICE', '#d9dde2', null, 1024, 120), 0.9 + X0, 3.6 + X0, 1.17, 1.42, sz * (W / 2 + 0.008), body, { alpha: true });
    decal(canvasTex(64, 8, (g, w, h) => { g.fillStyle = '#e8eaec'; g.fillRect(0, 0, w, h); }), 0.1 + X0, 5.8 + X0, 0.8, 0.84, sz * (W / 2 + 0.008), body);
  }
  const head = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff2d8', emissiveIntensity: 2.2 });
  const tail = new THREE.MeshStandardMaterial({ color: '#5a0000', emissive: '#ff1a10', emissiveIntensity: 1.2 });
  for (const sz of [-1, 1]) { rbox(0.06, 0.14, 0.3, 0.02, head, body, 5.88 + X0, 0.95, sz * 0.7); rbox(0.06, 0.4, 0.14, 0.02, tail, body, 0.0 + X0, 1.0, sz * 0.9); }
  const lenses = lightBar(body, 4.4 + X0, 2.6, 1.4, 1.5);
  const wh = wheels(van, [4.95 + X0, 1.05 + X0], R, W / 2 - 0.14, 0.26);
  van.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  van.userData = { body, lenses, wheels: wh, R };
  return van;
}

// drive a vehicle along x (heading -x when dir = -1): it brakes to a stop at xStop at time tStop over `dur` seconds,
// dips its nose as it stops, wheels rolling with the distance. k = the light bar's flash (0/1 per lens)
export function driveTo(v, t, xStop, z, tStop, dur, dist, dir = -1) {
  const u = Math.min(1, Math.max(0, 1 - (tStop - t) / dur));       // 0 -> 1 over the approach
  const left = dist * (1 - u) * (1 - u);                              // decelerating: distance still to go
  v.position.set(xStop - dir * left, 0, z); v.rotation.y = dir < 0 ? Math.PI : 0;
  const a = t > tStop ? Math.exp(-6 * (t - tStop)) * Math.sin(14 * (t - tStop)) : 0;   // the settle after braking
  v.userData.body.rotation.z = -0.025 * a - (u < 1 ? 0.012 * u : 0);
  const rot = (dist - left) / v.userData.R; for (const w of v.userData.wheels) w.rotation.z = rot;
  v.visible = true;
}
export function flashBar(v, t, phase = 0) {
  // a slow soft swell, the two lenses taking turns (no strobing)
  const f = (p) => { const x = 0.5 + 0.5 * Math.sin(2 * Math.PI * (0.7 * t + p)); return x * x; };
  v.userData.lenses.forEach((m, i) => { m.emissiveIntensity = 0.5 + 2.5 * f(phase + i * 0.5); });
}
