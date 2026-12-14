// wear.js: small things that make the same body read as a different person. Each is built from simple shapes and
// stuck to the head bone, so it follows every pose. Use them through the cast loader:
//   S.person('brother', { height: 1.86, wear: ['glasses', ['cap', { color: '#b23a2a' }]] })
// or later: wear(P, 'beanie', { color: '#2d4a3a' }).
//   glasses  thin dark frames (o.color, o.round: true for round lenses)
//   cap      a baseball cap, brim forward (o.color)
//   beanie   a knit hat (o.color)
//   brace    a foam neck brace fitted to THIS person's neck: it measures the skin at rest and runs from just above the
//            shoulders to just under the jaw, so it never cuts the chin, the skull or the shirt (o.color). Prefer it to
//            props.js neckBrace(), a plain tube that only fits a long neck.
// restScale(P) puts a person back to their own size and build; place/lieAt/sitAt call it every frame.
import * as THREE from 'three';
import { attach } from './rig.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const restScale = (P) => { const sv = P.root.userData.sv; if (sv) P.root.scale.copy(sv); else P.root.scale.setScalar(P.root.userData.s ?? 1); };

// the head's frame at rest, measured from the eyes: centre between the eyes, forward, up, left, and the eye spacing
function headFrame(P) {
  const r0 = [P.root.position.clone(), P.root.quaternion.clone()];
  P.root.position.set(0, 0, 0); P.root.quaternion.identity(); P.reset();
  const eL = P.wp('eye.L'), eR = P.wp('eye.R'), mid = eL.clone().lerp(eR, 0.5), d = eL.distanceTo(eR);
  return { mid, d, f: V(0, 0, 1), u: V(0, 1, 0), l: eL.clone().sub(eR).normalize(), restore: () => { P.root.position.copy(r0[0]); P.root.quaternion.copy(r0[1]); P.root.updateMatrixWorld(true); } };
}
const mat = (c, rough = 0.6, metal = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal });
const shadow = (g) => { g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g; };

function glasses(h, o) {
  const g = new THREE.Group(), m = mat(o.color || '#1d1a18', 0.35, 0.3), s = h.d / 0.064, rim = 0.0022 * s;
  const lens = o.round ? new THREE.TorusGeometry(0.019 * s, rim, 8, 28) : (() => {
    const w = 0.024 * s, ht = 0.016 * s, sh = new THREE.Shape(); sh.absarc(0, 0, 1, 0, Math.PI * 2);
    const c = new THREE.EllipseCurve(0, 0, w, ht, 0, Math.PI * 2), pts = c.getPoints(36).map((p) => V(p.x, p.y, 0));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 48, rim, 6, true); })();
  for (const k of [1, -1]) { const e = new THREE.Mesh(lens, m); e.position.set(k * h.d / 2, -0.002 * s, 0); g.add(e);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.019 * s, 24), new THREE.MeshStandardMaterial({ color: '#cfe0ea', transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.2 }));
    glass.scale.set(o.round ? 1 : 1.25, o.round ? 1 : 0.84, 1); glass.position.copy(e.position); g.add(glass);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(rim * 1.6, rim * 1.6, 0.1 * s), m); arm.position.set(k * (h.d / 2 + 0.024 * s), 0.002 * s, -0.05 * s); g.add(arm); }
  const bridge = new THREE.Mesh(new THREE.CylinderGeometry(rim, rim, h.d - 0.044 * s, 6), m); bridge.rotation.z = Math.PI / 2; bridge.position.set(0, 0.004 * s, 0); g.add(bridge);
  return { g, at: h.mid.clone().addScaledVector(h.f, 0.017 * s) };
}
function cap(h, o) {
  const g = new THREE.Group(), s = h.d / 0.064, m = mat(o.color || '#2b3d5a', 0.85), R = 0.104 * s;
  const crown = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), m); crown.scale.set(1, 0.78, 1.08); g.add(crown);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.085 * s, 0.085 * s, 0.006 * s, 32, 1, false, -Math.PI / 2, Math.PI), m);
  brim.scale.set(1, 1, 0.85); brim.position.set(0, 0.004 * s, R * 0.95); brim.rotation.x = 0.12; g.add(brim);
  const button = new THREE.Mesh(new THREE.SphereGeometry(0.007 * s, 10, 8), m); button.position.y = R * 0.78; g.add(button);
  return { g, at: h.mid.clone().addScaledVector(h.u, 0.035 * s).addScaledVector(h.f, -0.03 * s) };
}
function beanie(h, o) {
  const g = new THREE.Group(), s = h.d / 0.064, c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const x = c.getContext('2d'); x.fillStyle = o.color || '#3c4a3a'; x.fillRect(0, 0, 64, 64); x.fillStyle = 'rgba(0,0,0,0.22)';
  for (let i = 0; i < 64; i += 8) x.fillRect(i, 0, 3, 64);                                          // knit ribs
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 2);
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }), R = 0.108 * s;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), m); dome.scale.set(1, 0.95, 1.08); g.add(dome);
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(R * 0.99, 0.013 * s, 10, 36), m); cuff.rotation.x = Math.PI / 2; cuff.scale.set(1, 1.08, 1); cuff.position.y = -R * 0.12; g.add(cuff);
  return { g, at: h.mid.clone().addScaledVector(h.u, 0.03 * s).addScaledVector(h.f, -0.035 * s) };
}
const MAKE = { glasses, cap, beanie };

// ------------------------------------------------------------ the fitted neck brace
// At rest (standing at the origin) the skin round the neck is measured in thin slices: for each direction round the
// neck, how far out the skin reaches at each height. The brace wall sits a little outside the neck; its top stops
// where the jaw or skull starts to reach past the wall, its bottom where the shoulders or chest do.
function brace(P, o = {}) {
  const r0 = [P.root.position.clone(), P.root.quaternion.clone()];
  P.root.position.set(0, 0, 0); P.root.quaternion.identity(); P.reset(); P.root.updateMatrixWorld(true);
  const n0 = P.wp('neck01'), hd = P.wp('head'), NA = 36, DY = 0.004, y0 = n0.y - 0.08, NY = Math.ceil((hd.y + 0.04 - y0) / DY);
  const prof = Array.from({ length: NY }, () => new Float32Array(NA)), v = V(0, 0, 0);
  P.root.traverse((m) => { if (!m.isSkinnedMesh || !m.visible) return; const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) { m.getVertexPosition(i, v); m.localToWorld(v); const yi = Math.floor((v.y - y0) / DY); if (yi < 0 || yi >= NY) continue;
      const dx = v.x - n0.x, dz = v.z - n0.z, r = Math.hypot(dx, dz); if (r > 0.25) continue;
      const ai = Math.round(((Math.atan2(dx, dz) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI / NA)) % NA; if (r > prof[yi][ai]) prof[yi][ai] = r; } });
  // the neck's own radius in each direction: the narrowest slice between 2 cm under neck01 and the head bone
  const iA = Math.floor((n0.y - 0.02 - y0) / DY), iB = Math.floor((hd.y - y0) / DY), gap = o.gap ?? 0.008;
  const smooth = (a, w = 2) => a.map((_, i) => { let s = 0; for (let k = -w; k <= w; k++) s += a[(i + k + NA) % NA]; return s / (2 * w + 1); });
  const neckR = smooth(Array.from({ length: NA }, (_, a) => { let m = 1; for (let i = iA; i <= iB; i++) if (prof[i][a] > 0.01) m = Math.min(m, prof[i][a]); return m; }));
  // per direction: from the narrowest slice, go up while the skin rises smoothly (stop where the jaw or skull juts
  // out), and down while it does too (stop where the shirt collar or shoulders jut out). The wall then follows the
  // skin slice by slice, `gap` outside it, so it hugs a neck that slopes or leans.
  const JUMP = 0.01, top = new Float32Array(NA), bot = new Float32Array(NA);
  for (let a = 0; a < NA; a++) {
    let ic = iA; for (let i = iA; i <= iB; i++) if (prof[i][a] > 0.01 && prof[i][a] <= neckR[a] + 0.004) { ic = i; break; }
    let i = ic; while (i + 1 < NY && prof[i + 1][a] > 0.01 && prof[i + 1][a] - prof[i][a] < JUMP * DY / 0.004 && prof[i + 1][a] < neckR[a] + 0.035) i++; top[a] = y0 + i * DY;
    i = ic; while (i - 1 >= 0 && prof[i - 1][a] > 0.01 && prof[i - 1][a] - prof[i][a] < JUMP * DY / 0.004 && prof[i - 1][a] < neckR[a] + 0.03) i--; bot[a] = y0 + i * DY;
  }
  const minF = (arr, w) => arr.map((_, i) => { let m = 9; for (let k = -w; k <= w; k++) m = Math.min(m, arr[(i + k + NA) % NA]); return m; });
  const maxF = (arr, w) => arr.map((_, i) => { let m = -9; for (let k = -w; k <= w; k++) m = Math.max(m, arr[(i + k + NA) % NA]); return m; });
  const T = smooth(minF(Array.from(top), 2), 3).map((t) => t - 0.003), B = smooth(maxF(Array.from(bot), 2), 3).map((b) => b + 0.002);
  // the skin radius at height y in direction a: the most over this slice, its neighbours above and below, and the
  // directions beside it (so the wall never dips into a fold)
  const NV = 7, skinR = (a, y) => { const i = Math.round((y - y0) / DY); let m = 0;
    for (let di = -2; di <= 2; di++) for (let da = -1; da <= 1; da++) { const ii = i + di; if (ii >= 0 && ii < NY) m = Math.max(m, prof[ii][(a + da + NA) % NA]); } return m; };
  const RR = []; for (let a = 0; a < NA; a++) { const row = []; for (let k = 0; k < NV; k++) row.push(skinR(a, B[a] + (T[a] - B[a]) * k / (NV - 1)) + gap); RR.push(row); }
  for (let k = 0; k < NV; k++) { const col = smooth(RR.map((r) => r[k]), 2); col.forEach((v, a) => { RR[a][k] = v; }); }
  // one closed foam band: per direction a section up the inner wall, over the top, down the outer wall
  const TH = o.thick ?? 0.012, pos = [], idx = []; let S6 = 0;
  for (let a = 0; a < NA; a++) { const th = a * 2 * Math.PI / NA, sx = Math.sin(th), cz = Math.cos(th), sec = [];
    for (let k = 0; k < NV; k++) sec.push([RR[a][k], B[a] + (T[a] - B[a]) * k / (NV - 1)]);
    sec.push([RR[a][NV - 1] + TH * 0.5, T[a] + 0.004]);
    for (let k = NV - 1; k >= 0; k--) sec.push([RR[a][k] + TH, B[a] + (T[a] - B[a]) * k / (NV - 1)]);
    sec.push([RR[a][0] + TH * 0.5, B[a] - 0.004]);
    S6 = sec.length; for (const [r, y] of sec) pos.push(sx * r, y - n0.y, cz * r); }
  for (let a = 0; a < NA; a++) { const a2 = (a + 1) % NA; for (let k = 0; k < S6; k++) { const k2 = (k + 1) % S6;
    const p = a * S6 + k, q = a * S6 + k2, r = a2 * S6 + k, s2 = a2 * S6 + k2; idx.push(p, r, q, q, r, s2); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const g = new THREE.Group(), foam = mat(o.color || '#d8ccb4', 0.95); foam.side = THREE.DoubleSide;
  const band = new THREE.Mesh(geo, foam); g.add(band); g.userData.solid = true;
  const back = Math.round(NA / 2), kb = Math.floor(NV / 2), strap = new THREE.Mesh(new THREE.BoxGeometry(0.05, Math.max(0.015, (T[back] - B[back]) * 0.6), 0.004), mat('#9a8f7a', 0.9));
  strap.position.set(0, (T[back] + B[back]) / 2 - n0.y, -(RR[back][kb] + TH + 0.006)); g.add(strap);
  shadow(g); attach(P, 'neck01', g, n0.clone(), new THREE.Quaternion());
  P.root.position.copy(r0[0]); P.root.quaternion.copy(r0[1]); P.root.updateMatrixWorld(true);
  return g;
}

export function wear(P, what, o = {}) {
  if (what === 'brace') { const g = brace(P, o); (P.worn ||= {}).brace = g; return g; }
  if (!MAKE[what]) throw new Error(`wear: no "${what}" (have: ${Object.keys(MAKE).join(', ')}, brace)`);
  const h = headFrame(P), { g, at } = MAKE[what](h, o);
  if (o.offset) at.add(V(...o.offset));                                                             // nudge it if a head shape needs it
  shadow(g); attach(P, 'head', g, at, new THREE.Quaternion()); h.restore(); (P.worn ||= {})[what] = g; return g;
}
