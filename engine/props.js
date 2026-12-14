// Props for "How you invented the garage door": every stage of the door, the springs, the opener, the car, the injuries.
// Units metres. Each builder returns a THREE.Group whose origin is noted; moving parts are exposed in userData.
import * as THREE from 'three';
import { std, rbox, cyl, tbox, phMat, white } from './street.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const shadow = (g) => { g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };
const steel = std({ color: '#8d9298', roughness: 0.35, metalness: 0.85 });
const dark = std({ color: '#222326', roughness: 0.5, metalness: 0.4 });
const black = std({ color: '#141416', roughness: 0.55, metalness: 0.3 });
export const MAT = { steel, dark, black };

// ------------------------------------------------------------ the opening this whole Short is about (world coords)
export const GX = 3.6, GW = 2.7, GH = 2.25;
export const DW = GW + 0.02;                                    // the lift doors sit inside the garage, about the opening wide (the left wall is flush with the opening)

// ------------------------------------------------------------ lawn mower: origin on the ground under the deck centre, nose +z
export function mower() {
  const g = new THREE.Group(), red = std({ color: '#b3231c', roughness: 0.4, metalness: 0.2 });
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.29, 0.14, 32), red); deck.position.y = 0.17; g.add(deck);
  rbox(0.5, 0.05, 0.58, 0.02, red, g, 0, 0.12, 0);
  const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.2, 24), black); eng.position.set(0, 0.34, 0.02); g.add(eng);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 16), std({ color: '#e8c21a', roughness: 0.5 })); cap.position.set(0.06, 0.46, 0.06); g.add(cap);
  const wheels = [];
  for (const [x, z] of [[-0.27, 0.2], [0.27, 0.2], [-0.27, -0.22], [0.27, -0.22]]) {
    const w = new THREE.Group(); w.position.set(x, 0.09, z); g.add(w);
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 24), black); tyre.rotation.z = Math.PI / 2; w.add(tyre);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.055, 12), std({ color: '#d0d0d0', roughness: 0.4, metalness: 0.6 })); hub.rotation.z = Math.PI / 2; w.add(hub);
    wheels.push(w);
  }
  // handle: two tubes up and back to a cross bar at hand height
  const tube = (a, b, r = 0.014) => { const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 10), black);
    m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); g.add(m); return m; };
  const bar = [V(-0.22, 0.95, -0.82), V(0.22, 0.95, -0.82)];
  tube(V(-0.24, 0.2, -0.22), bar[0]); tube(V(0.24, 0.2, -0.22), bar[1]); tube(bar[0], bar[1], 0.016);
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.34), std({ color: '#3b3f35', roughness: 0.95 })); bag.position.set(0, 0.3, -0.42); g.add(bag);
  g.userData = { wheels, grips: [V(-0.15, 0.95, -0.82), V(0.15, 0.95, -0.82)], R: 0.09 };
  return shadow(g);
}
// ------------------------------------------------------------ cooler: origin on its base centre; handles at +-x
export function cooler() {
  const g = new THREE.Group();
  rbox(0.62, 0.34, 0.38, 0.04, std({ color: '#c8322b', roughness: 0.45 }), g, 0, 0.17, 0);
  rbox(0.64, 0.08, 0.4, 0.03, std({ color: '#f2f0ea', roughness: 0.4 }), g, 0, 0.37, 0);
  for (const s of [-1, 1]) rbox(0.04, 0.05, 0.16, 0.015, std({ color: '#f2f0ea', roughness: 0.4 }), g, s * 0.33, 0.28, 0);
  g.userData = { handles: [V(-0.34, 0.28, 0), V(0.34, 0.28, 0)] };
  return shadow(g);
}
// ------------------------------------------------------------ coffee mug: origin at its centre; handle on +x
export function mug() {
  const g = new THREE.Group(), cm = std({ color: '#2f5d8a', roughness: 0.3 });
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.039, 0.1, 24, 1, true), cm); b.material.side = THREE.DoubleSide; g.add(b);
  const bot = new THREE.Mesh(new THREE.CircleGeometry(0.039, 24), cm); bot.rotation.x = -Math.PI / 2; bot.position.y = -0.05; g.add(bot);
  const cof = new THREE.Mesh(new THREE.CircleGeometry(0.04, 24), std({ color: '#3a2212', roughness: 0.1 })); cof.rotation.x = -Math.PI / 2; cof.position.y = 0.032; g.add(cof);
  const h = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.008, 8, 16), cm); h.position.x = 0.05; g.add(h);
  return shadow(g);
}
// ------------------------------------------------------------ the tarp: two blue halves hung from a batten across the top of the
// opening (outside face). update(t, push, amt): push = world point of the body pushing through (or null)
export function tarp() {
  const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: '#2c63b6', roughness: 0.55, side: THREE.DoubleSide });
  const halves = [];
  for (const s of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(GW / 2 + 0.08, GH + 0.04, 24, 30), m = new THREE.Mesh(geo, mat);
    m.userData.rest = geo.attributes.position.array.slice(); m.userData.s = s; m.position.set(s * (GW / 4 - 0.02), GH / 2 - 0.02, 0.07);
    g.add(m); halves.push(m);
  }
  const batten = new THREE.Mesh(new THREE.BoxGeometry(GW + 0.2, 0.08, 0.04), std({ color: '#b08a5a', roughness: 0.8 })); batten.position.set(0, GH + 0.01, 0.09); g.add(batten);
  const staples = new THREE.Group(); g.add(staples);
  for (let i = 0; i < 14; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.006, 0.004), steel); st.position.set(-GW / 2 + 0.08 + i * (GW - 0.16) / 13, GH + 0.01, 0.112); st.rotation.z = (i % 3 - 1) * 0.08; staples.add(st); }
  for (let i = 0; i < 8; i++) { const gr = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.004, 6, 12), steel); gr.position.set(-GW / 2 + 0.12 + i * (GW - 0.24) / 7, GH - 0.06, 0.08); staples.add(gr); }
  const tmp = new THREE.Vector3();
  g.userData.update = (t, push = null, amt = 0, wind = 1) => {
    g.updateMatrixWorld(true);
    for (const m of halves) {
      const pa = m.geometry.attributes.position, r = m.userData.rest, s = m.userData.s;
      const lp = push ? m.worldToLocal(push.clone()) : null;
      for (let i = 0; i < pa.count; i++) {
        const x = r[i * 3], y = r[i * 3 + 1], hang = (GH / 2 - y) / GH;            // 0 at the top, 1 at the bottom
        let z = wind * 0.025 * hang * Math.sin(t * 2.1 + x * 3 + y * 1.5) + 0.012 * hang * Math.sin(t * 4.3 + y * 6);
        let dx = 0;
        if (lp && amt > 0) {
          const ddx = x - lp.x, ddy = y - lp.y, f = Math.exp(-(ddx * ddx) / 0.09 - (ddy * ddy) / 0.5) * hang ** 0.6;
          z += amt * 0.5 * f; dx += amt * 0.35 * Math.sign(s) * f;                       // bulge out and part to the sides
        }
        pa.setXYZ(i, x + dx, y, z);
      }
      pa.needsUpdate = true; m.geometry.computeVertexNormals();
    }
  };
  void tmp; g.userData.update(0);
  g.userData.staples = staples;
  return shadow(g);
}
// ------------------------------------------------------------ two wooden swing doors, hinged on the jambs, opening outward.
// Group origin at the opening's bottom centre on the wall face. userData.leaves[0] = left (hinge x = -GW/2), [1] = right; set .rotation.y
export function woodDoors() {
  const g = new THREE.Group(), wood = phMat('brown_planks_05', { color: '#c9a77c' }), brace = phMat('brown_planks_05', { color: '#9c7a52' });
  const leaves = [], hinges = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * GW / 2, 0, 0.05); g.add(pivot);
    const leaf = new THREE.Group(); pivot.add(leaf); const w = GW / 2 - 0.01, cx = -s * w / 2;
    for (let i = 0; i < 6; i++) { const pw = w / 6; tbox(pw - 0.008, GH - 0.03, 0.045, wood, 1.2, leaf, cx - w / 2 + pw / 2 + i * pw, GH / 2, 0); }
    for (const y of [0.35, GH - 0.35]) tbox(w - 0.06, 0.14, 0.03, brace, 1.2, leaf, cx, y, 0.037);
    { const len = Math.hypot(w - 0.2, GH - 0.84), b = tbox(len, 0.13, 0.03, brace, 1.2, leaf, cx, GH / 2, 0.037); b.rotation.z = s * Math.atan2(GH - 0.84, w - 0.2); }
    for (const y of [0.35, GH - 0.35]) {   // black strap hinges with bolts
      const h = new THREE.Group(); h.position.set(0, y, 0.058); leaf.add(h);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.008), black); strap.position.x = -s * 0.25; h.add(strap);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.008, 16), black); tip.rotation.x = Math.PI / 2; tip.position.x = -s * 0.53; h.add(tip);
      const knuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 12), black); knuckle.position.set(0, 0, -0.03); pivot.add(knuckle); knuckle.position.y = y;
      for (let k = 0; k < 4; k++) { const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), dark); bolt.position.set(-s * (0.06 + k * 0.13), 0, 0.006); h.add(bolt); }
      hinges.push(h);
    }
    if (s < 0) { const latch = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.03), black); latch.position.set(-s * (w - 0.05), 1.1, 0.06); leaf.add(latch); g.userData.latch = latch; }
    leaves.push(pivot);
  }
  g.userData.leaves = leaves; g.userData.hinges = hinges;
  return shadow(g);
}
// ------------------------------------------------------------ one-piece door that lifts straight up in two jamb tracks.
// Origin: opening bottom centre on the wall face; userData.slab.position.y = lift height. Handle at the bottom centre.
export function oneDoor() {
  const g = new THREE.Group(), paint = std({ color: '#ece9e1', roughness: 0.45 }), trim = std({ color: '#dcd8cf', roughness: 0.5 });
  const slab = new THREE.Group(); g.add(slab);
  rbox(DW, GH + 0.06, 0.06, 0.012, paint, slab, 0, GH / 2 + 0.02, -0.04);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) rbox(GW / 4 - 0.14, GH / 2 - 0.2, 0.018, 0.006, trim, slab, -GW / 2 + GW / 8 + c * GW / 4, GH / 4 + r * GH / 2, -0.005);
  const handle = new THREE.Group(); handle.position.set(0, 0.22, 0.0); slab.add(handle);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 12), steel); bar.rotation.z = Math.PI / 2; bar.position.z = 0.05; handle.add(bar);
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.05), steel); leg.position.set(s * 0.14, 0, 0.025); handle.add(leg); }
  const brackets = [];
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.14), dark); b.position.set(s * (DW / 2 - 0.3), 0.12, -0.14); slab.add(b); brackets.push(b); }
  // the jamb tracks run up inside the garage, past the ceiling (the garage is double-height in these stages)
  const tracks = [];
  for (const s of [-1, 1]) { const tr = new THREE.Mesh(new THREE.BoxGeometry(0.05, 4.9, 0.06), steel); tr.position.set(s * (DW / 2 + 0.03), 4.9 / 2, -0.04); g.add(tr); tracks.push(tr); }
  g.userData = { slab, handle, brackets, tracks };
  return shadow(g);
}
// ------------------------------------------------------------ an extension spring: a helix of unit length along +y (scale.y = length),
// a hook loop at each end. Its wire thickens a little when squashed, which reads fine at Short size.
export function spring(R = 0.07, turns = 88, wire = 0.0135, col = '#aeb4bb') {
  // the coil is rebuilt at its real length (cached per cm), so the wire keeps its thickness however far it stretches
  class Helix extends THREE.Curve { constructor(L) { super(); this.L = L; } getPoint(u, o = new THREE.Vector3()) { const a = u * turns * Math.PI * 2; return o.set(R * Math.cos(a), u * this.L, R * Math.sin(a)); } }
  const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.28, metalness: 0.95 });
  const coil = new THREE.Mesh(new THREE.BufferGeometry(), m); coil.castShadow = true; coil.receiveShadow = true;
  const g = new THREE.Group(); g.add(coil);
  const hookT = new THREE.Mesh(new THREE.TorusGeometry(R * 0.85, wire, 8, 24), m), hookB = hookT.clone();
  hookT.rotation.y = Math.PI / 2; hookB.rotation.y = Math.PI / 2;
  g.add(hookT, hookB);
  let lastL = -1;
  // set(a, b): stretch from point a (top anchor) to b (bottom anchor); a closed loop sits at each end
  g.userData.set = (a, b) => {
    const d = b.clone().sub(a), L = d.length(), h = R * 1.7, Lc = Math.max(turns * wire * 2.05, L - 2 * h), key = Math.round(Lc * 100);
    g.position.copy(a); g.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
    if (key !== lastL) { lastL = key; coil.geometry.dispose(); coil.geometry = new THREE.TubeGeometry(new Helix(key / 100), turns * 16, wire, 7, false); }
    coil.position.set(0, h, 0); hookT.position.set(0, R * 0.85, 0); hookB.position.set(0, h + Lc + R * 0.85, 0);
  };
  g.userData.coil = coil; g.userData.mat = m;
  return shadow(g);
}
// ------------------------------------------------------------ sectional door: 4 panels with rollers in tracks that run up the jambs
// and bend back under the ceiling. Origin = opening bottom centre on the wall face. userData.pose(open 0..1)
export function sectional(trackY = 2.45, bendR = 0.38, runBack = 3.0) {
  const g = new THREE.Group(), paint = std({ color: '#f1efe9', roughness: 0.38, metalness: 0.08 });
  const n = 4, ph = GH / n, panels = [];
  for (let i = 0; i < n; i++) {
    const p = new THREE.Group(); g.add(p);
    rbox(DW, ph - 0.012, 0.045, 0.01, paint, p, 0, 0, 0);
    for (let k = 0; k < 4; k++) rbox(GW / 4 - 0.12, ph - 0.16, 0.01, 0.004, paint, p, -GW / 2 + GW / 8 + k * GW / 4, 0, 0.026);
    for (const s of [-1, 1]) {   // a roller on a stem at each side, riding in the track
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 8), steel); stem.rotation.z = Math.PI / 2; stem.position.set(s * (DW / 2 + 0.0), -ph / 2 + 0.06, -0.0); p.add(stem);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 16), std({ color: '#2a2b2e', roughness: 0.4 })); wheel.rotation.z = Math.PI / 2; wheel.position.set(s * (DW / 2 + 0.035), -ph / 2 + 0.06, 0.0); p.add(wheel);
      const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.012), steel); hinge.position.set(s * (DW / 2 - 0.25), ph / 2 - 0.01, -0.03); p.add(hinge);
    }
    p.userData.i = i; panels.push(p);
  }
  // the track path (in the door's y/z plane): straight up from y=0 to trackY - bendR, a quarter bend, then back along -z
  const yS = trackY - bendR, arc = Math.PI * bendR / 2, Ltot = yS + arc + runBack;
  const at = (s) => {                                      // position (y, z) and tangent angle along the track
    if (s <= yS) return { y: s, z: -0.04, a: 0 };
    if (s <= yS + arc) { const th = (s - yS) / bendR; return { y: yS + bendR * Math.sin(th), z: -0.04 - bendR * (1 - Math.cos(th)), a: th }; }
    return { y: trackY, z: -0.04 - bendR - (s - yS - arc), a: Math.PI / 2 };
  };
  const tracks = new THREE.Group(); g.add(tracks);
  for (const s of [-1, 1]) {
    const pts = []; for (let i = 0; i <= 60; i++) { const q = at(Ltot * i / 60); pts.push(V(s * (DW / 2 + 0.035), q.y, q.z - 0.0)); }
    const curve = new THREE.CatmullRomCurve3(pts), tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.022, 6, false), std({ color: '#b5b9be', roughness: 0.35, metalness: 0.8 }));
    tube.scale.set(1, 1, 1); tracks.add(tube);
  }
  // split: 0 = one solid slab look (seams hidden), 1 = panels apart by a gap (the "chop" beat)
  g.userData.pose = (open, split = 1) => {
    const travel = open * (Ltot - GH - 0.15);
    for (const p of panels) {
      const sc = p.userData.i * ph + ph / 2 + travel, q = at(sc);
      p.position.set(0, q.y, q.z + 0.04 + 0.04 * (1 - split) * 0); p.rotation.set(-q.a, 0, 0);
      p.scale.y = 1 - 0.0 * split;
    }
  };
  g.userData.panels = panels; g.userData.tracks = tracks; g.userData.at = at; g.userData.trackY = trackY; g.userData.Ltot = Ltot;
  g.userData.pose(0);
  return shadow(g);
}
// ------------------------------------------------------------ the opener: motor head on the ceiling at the back, a T-rail to the door,
// a chain with a carriage, and the arm down to the top panel. Origin: the door end of the rail (under the ceiling), rail along -z.
export function opener(len = 3.0) {
  const g = new THREE.Group();
  const head = new THREE.Group(); head.position.set(0, -0.04, -len - 0.2); g.add(head);
  rbox(0.42, 0.2, 0.5, 0.04, std({ color: '#e7e6e2', roughness: 0.45 }), head, 0, 0, 0);
  rbox(0.36, 0.06, 0.3, 0.02, new THREE.MeshStandardMaterial({ color: '#fff7e0', emissive: '#fff1c8', emissiveIntensity: 0.0, roughness: 0.3 }), head, 0, -0.12, 0.05);
  rbox(0.3, 0.04, 0.06, 0.01, std({ color: '#2c5aa0', roughness: 0.5 }), head, 0, 0.01, 0.255);    // a blue brand strip
  for (const s of [-1, 1]) { const strap = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.03), steel); strap.position.set(s * 0.18, 0.2, 0); head.add(strap); }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, len), steel); rail.position.set(0, 0, -len / 2); g.add(rail);
  // chain: instanced links along the rail's underside and back over the top
  const linkG = new THREE.TorusGeometry(0.016, 0.0055, 6, 10), links = new THREE.InstancedMesh(linkG, std({ color: '#55585c', roughness: 0.4, metalness: 0.9 }), 260);
  g.add(links);
  const carriage = new THREE.Group(); g.add(carriage);
  rbox(0.08, 0.06, 0.16, 0.01, dark, carriage, 0, -0.04, 0);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.4, 0.03), steel); carriage.add(arm);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  // pose(z): carriage at rail position z (0 = door end, -len = motor end); shift = chain travel (m); armTo = world-ish point of the top panel bracket (parent space)
  g.userData.pose = (cz, shift, armTo = null) => {
    carriage.position.set(0, 0, cz);
    if (armTo) { const a = V(0, -0.06, cz), d = armTo.clone().sub(a); arm.position.copy(a).addScaledVector(d, 0.5); arm.scale.y = d.length() / 0.4; arm.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); }
    const pitch = 0.03, n = links.count;
    for (let i = 0; i < n; i++) {
      let s = ((i * pitch + shift) % (2 * len)); if (s < 0) s += 2 * len;
      const top = s > len, z = top ? -(2 * len - s) : -s, y = top ? 0.03 : -0.03;
      e.set(0, Math.PI / 2, (i % 2) * Math.PI / 2); q.setFromEuler(e); m4.compose(V(0.0, y, z), q, V(1, 1, 1)); links.setMatrixAt(i, m4);
    }
    links.instanceMatrix.needsUpdate = true;
  };
  g.userData.head = head; g.userData.carriage = carriage; g.userData.light = head.children[1].material; g.userData.len = len;
  g.userData.pose(0, 0);
  return shadow(g);
}
// ------------------------------------------------------------ remote: origin at its centre, button on +z face (long axis y)
export function remote(col = '#1d1e22') {
  const g = new THREE.Group();
  rbox(0.038, 0.07, 0.016, 0.006, std({ color: col, roughness: 0.4 }), g, 0, 0, 0);
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 16), std({ color: '#c9302c', roughness: 0.4 })); btn.rotation.x = Math.PI / 2; btn.position.set(0, 0.012, 0.009); g.add(btn);
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.003, 10), new THREE.MeshStandardMaterial({ color: '#300', emissive: '#ff2010', emissiveIntensity: 0 })); led.position.set(0, -0.022, 0.0085); g.add(led);
  g.userData = { btn, led: led.material };
  return shadow(g);
}
// ------------------------------------------------------------ injuries that stay: a nose bandage and a foam neck brace (parent to bones)
export function noseBandage() {
  const g = new THREE.Group(), w = std({ color: '#f4f1ea', roughness: 0.9 });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.032, 0.008), w); g.add(pad);
  const tape = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.013, 0.004), std({ color: '#e9d8bf', roughness: 0.9 })); tape.position.z = 0.003; tape.rotation.z = 0.2; g.add(tape);
  const t2 = tape.clone(); t2.rotation.z = -0.2; g.add(t2);
  return shadow(g);
}
export function swollenNose() {                   // the door to the face: a huge red throbbing nose (later scenes: the bandage)
  const g = new THREE.Group(), geo = new THREE.SphereGeometry(1, 40, 28), pos = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i);           // a slightly lumpy bulb, heavier at the tip
    const k = 1 + 0.06 * Math.sin(v.x * 7 + v.y * 5) * Math.cos(v.z * 6) + 0.12 * Math.max(0, v.z) * Math.max(0, -v.y);
    pos.setXYZ(i, v.x * k, v.y * k, v.z * k); }
  geo.computeVertexNormals();
  const col = [], skin = new THREE.Color('#d8957f'), red = new THREE.Color('#c22a33'), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i);           // skin-coloured where it meets the face, angry red at the tip
    c.copy(skin).lerp(red, THREE.MathUtils.smoothstep(v.z, -0.6, 0.5)); col.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.2, clearcoatRoughness: 0.5, sheen: 0.5, sheenColor: new THREE.Color('#ff9a88') }));
  m.rotation.x = -0.35; g.add(m); g.userData.bulb = m;
  return shadow(g);
}
export function neckBrace() {
  const g = new THREE.Group(), foam = std({ color: '#d8ccb4', roughness: 0.95 });
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.09, 0.095, 28, 1, true), foam); ring.material.side = THREE.DoubleSide; g.add(ring);
  for (const y of [0.0475, -0.0475]) { const lip = new THREE.Mesh(new THREE.TorusGeometry(y > 0 ? 0.078 : 0.09, 0.01, 6, 28), foam); lip.rotation.x = Math.PI / 2; lip.position.y = y; g.add(lip); }
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.01), std({ color: '#9a8f7a', roughness: 0.9 })); strap.position.set(0, 0, -0.088); g.add(strap);
  return shadow(g);
}
// ------------------------------------------------------------ rain: streaks in a box around a centre point, falling, wind-slanted
export function rain(n = 2600, box = V(9, 7, 9)) {
  const geo = new THREE.CylinderGeometry(0.0022, 0.0022, 0.28, 3); geo.translate(0, 0.14, 0);
  const mat = new THREE.MeshBasicMaterial({ color: '#d7e1ea', transparent: true, opacity: 0.38, depthWrite: false });
  const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false;
  const seed = []; let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) seed.push([r(), r(), r(), 0.8 + 0.4 * r()]);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0, 0.06)), sc = V(1, 1, 1);
  m.userData.update = (t, c) => {
    for (let i = 0; i < n; i++) {
      const [a, b, cc, sp] = seed[i], fall = (b * box.y - t * 9 * sp) % box.y, y = (fall < 0 ? fall + box.y : fall);
      m4.compose(V(c.x + (a - 0.5) * box.x + 0.06 * y, c.y - box.y / 2 + y, c.z + (cc - 0.5) * box.z + 0.12 * y), q, sc); m.setMatrixAt(i, m4);
    }
    m.instanceMatrix.needsUpdate = true;
  };
  return m;
}
// ------------------------------------------------------------ a family sedan (the kit's police-car silhouette, civilian): origin on the
// ground under its centre, front along +x. Clear-ish glass and a real cabin (seats, dash, wheel, door cards, headliner) so a camera
// can sit inside behind the driver (local -z side) and look out through the windscreen.
const glassM = new THREE.MeshPhysicalMaterial({ color: '#8fa3b3', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
const tintM = new THREE.MeshStandardMaterial({ color: '#0c1118', roughness: 0.06, metalness: 0.85, transparent: true, opacity: 0.8 });
export function sedan(col = '#6e1d22') {
  const car = new THREE.Group(), body = new THREE.Group(); car.add(body);
  const W = 1.86, R = 0.34, bottom = 0.3, X0 = -2.35;
  const paint = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.3, metalness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.12 });
  const s = new THREE.Shape(); s.moveTo(0.06, bottom);
  for (const p of [[0, 0.6], [0.03, 1.05], [0.12, 1.43], [0.45, 1.5], [2.4, 1.5], [2.6, 1.47], [3.25, 1.06], [4.5, 0.93], [4.68, 0.78], [4.7, 0.5], [4.62, bottom]]) s.lineTo(...p);
  for (const ax of [3.78, 0.9]) { s.lineTo(ax + R + 0.06, bottom); s.absarc(ax, bottom, R + 0.06, 0, Math.PI, false); s.lineTo(ax - R - 0.06, bottom); }
  s.closePath();
  const bev = 0.05, gg = new THREE.ExtrudeGeometry(s, { depth: W - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 4, curveSegments: 24 });
  gg.translate(X0, 0, -(W - 2 * bev) / 2); const shell = new THREE.Mesh(gg, paint); body.add(shell);
  const trim = std({ color: '#2a2c2f', roughness: 0.6 });
  rbox(0.18, 0.22, W - 0.04, 0.05, trim, body, 2.3, 0.42, 0); rbox(0.16, 0.22, W - 0.04, 0.05, trim, body, -2.3, 0.42, 0);
  // side glass (tinted from outside) on both sides, split by the B-pillar
  const win = [[0.22, 1.02], [0.3, 1.38], [2.38, 1.39], [2.98, 1.04]];
  for (const sz of [-1, 1]) {
    const sh = new THREE.Shape(); sh.moveTo(win[0][0] + X0, win[0][1]); for (const p of win.slice(1)) sh.lineTo(p[0] + X0, p[1]); sh.closePath();
    const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), tintM); m.position.z = sz * (W / 2 + 0.004); if (sz < 0) { m.rotation.y = Math.PI; m.scale.x = -1; } body.add(m);
    const pil = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.38), std({ color: '#111', roughness: 0.4 })); pil.position.set(1.35 + X0, 1.2, sz * (W / 2 + 0.006)); if (sz < 0) pil.rotation.y = Math.PI; body.add(pil);
  }
  const screen = (a, b, wd, out, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.hypot(b[0] - a[0], b[1] - a[1]) - 0.06, wd), mat); m.geometry.rotateX(-Math.PI / 2);
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = -Math.sin(ang), ny = Math.cos(ang);
    m.position.set((a[0] + b[0]) / 2 + X0 + nx * out, (a[1] + b[1]) / 2 + ny * out, 0); m.rotation.z = ang; body.add(m); return m; };
  const wind = screen([2.6, 1.47], [3.25, 1.06], W - 0.2, 0.012, tintM); screen([0.03, 1.05], [0.12, 1.43], W - 0.24, 0.012, tintM);
  // cabin (seen from inside): seats, dash, wheel, door cards and headliner, double-sided so they read from either side
  const cab = new THREE.Group(); body.add(cab);
  const seatM = std({ color: '#2a2a2d', roughness: 0.9 }), cardM = new THREE.MeshStandardMaterial({ color: '#3a3936', roughness: 0.9, side: THREE.DoubleSide });
  for (const z of [-0.42, 0.42]) { rbox(0.5, 0.14, 0.5, 0.04, seatM, cab, 2.0 + X0, 0.62, z); const back = rbox(0.12, 0.62, 0.5, 0.04, seatM, cab, 1.72 + X0, 0.98, z); back.rotation.z = -0.22;
    rbox(0.1, 0.16, 0.26, 0.04, seatM, cab, 1.62 + X0, 1.34, z); }
  rbox(0.5, 0.14, 1.4, 0.04, seatM, cab, 0.95 + X0, 0.62, 0);
  rbox(0.4, 0.24, W - 0.24, 0.06, std({ color: '#1f1f22', roughness: 0.8 }), cab, 2.95 + X0, 0.98, 0);
  const sw = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 8, 28), std({ color: '#151515', roughness: 0.5 })); sw.position.set(2.62 + X0, 1.04, -0.42); sw.rotation.set(0, Math.PI / 2, 0); sw.rotateX(-0.45); cab.add(sw);
  for (const sz of [-1, 1]) { const card = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.62), cardM); card.position.set(1.6 + X0, 0.72, sz * (W / 2 - 0.07)); cab.add(card); }
  const liner = new THREE.Mesh(new THREE.PlaneGeometry(2.2, W - 0.16), new THREE.MeshStandardMaterial({ color: '#cfc9bd', roughness: 1, side: THREE.DoubleSide })); liner.rotation.x = Math.PI / 2; liner.position.set(1.45 + X0, 1.43, 0); cab.add(liner);
  const head = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff2d8', emissiveIntensity: 0.6 });
  const tail = new THREE.MeshStandardMaterial({ color: '#5a0000', emissive: '#ff1a10', emissiveIntensity: 0.8 });
  for (const sz of [-1, 1]) { rbox(0.06, 0.1, 0.3, 0.02, head, body, 4.66 + X0, 0.8, sz * 0.62); rbox(0.06, 0.24, 0.12, 0.02, tail, body, 0.02 + X0, 1.0, sz * 0.82);
    rbox(0.1, 0.09, 0.14, 0.02, paint, body, 3.1 + X0, 1.1, sz * (W / 2 + 0.07)); }
  const rubber = std({ color: '#151516', roughness: 0.9 }), alloy = std({ color: '#b9bec4', roughness: 0.3, metalness: 0.9 }), wheels = [];
  for (const x of [3.78 + X0, 0.9 + X0]) for (const sz of [-1, 1]) {
    const wg = new THREE.Group(); wg.position.set(x, R, sz * (W / 2 - 0.13)); car.add(wg);
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.24, 32), rubber); tyre.rotation.x = Math.PI / 2; wg.add(tyre);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.62, R * 0.62, 0.02, 24), alloy); rim.rotation.x = Math.PI / 2; rim.position.z = sz * 0.122; wg.add(rim);
    wheels.push(wg);
  }
  shadow(car);
  car.userData = { body, shell, wind, wheels, R, W, seat: V(2.0 + X0, 0.69, -0.42), wheel: sw, glassClear: (on) => { wind.material = on ? glassM : tintM; } };
  return car;
}
void cyl; void white; void V;
