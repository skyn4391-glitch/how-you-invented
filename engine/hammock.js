// "How you invented the hammock": the test run of the free skill on a fresh object (12-07).
// The world (backyard, two trees, props, the hammock at every stage) is here; the shots are in hammock-shots.js.
// hammock.html?view=<name> test stills;  hammock.html?film=1 + window.renderAt(t) renders the Short at time t.
import * as THREE from 'three';
import { makeStage, V, E, ss, clamp01, lerp, lerpV, HAIR, attach } from './stage.js';
import { makeMoves } from './moves.js';
import * as life from './life.js';
import * as PR from './props.js';
import { wear } from './wear.js';
import { ratchet } from './tools.js';
import { phMat, std, tbox, rbox, cyl, foliage, grass, hedge, windowAt, door, rnd } from './street.js';
import { TIMING } from '../shorts/hammock/timing.js';
import LOOK from '../shorts/hammock/look.js';

const QP = new URLSearchParams(location.search);   // ?grade=golden&sun=x,y,z try a look without editing look.js
const S = await makeStage({ sun: QP.get('sun') ? QP.get('sun').split(',').map(Number) : LOOK.sun, grade: QP.get('grade') || LOOK.grade });
const { scene, q } = S;
const PI = Math.PI;
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const shadowAll = (g) => { g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };

// ------------------------------------------------------------ the set: a fenced backyard behind a white house
const yard = new THREE.Group(); scene.add(yard);
{
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), phMat('leafy_grass', { color: '#a9c486' }));
  lawn.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * 40 / 2.5; }); lawn.rotation.x = -PI / 2; lawn.receiveShadow = true; yard.add(lawn);
    // a worn dirt patch under the hammock (the face plant lands in it): soft, ragged edge
  const dirtTex = canvasTex(512, 512, (g, w, h) => { const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (x - w / 2) / (w / 2), dy = (y - h / 2) / (h / 2), r = Math.hypot(dx, dy) + 0.18 * Math.sin(Math.atan2(dy, dx) * 5) * 0.5 + (rnd() - 0.5) * 0.12;
      const k = (y * w + x) * 4, n = 0.75 + rnd() * 0.5; img.data[k] = 112 * n; img.data[k + 1] = 84 * n; img.data[k + 2] = 58 * n; img.data[k + 3] = r < 0.82 ? 255 : 0; }
    g.putImageData(img, 0, 0); });
  const dirt = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.5), new THREE.MeshStandardMaterial({ map: dirtTex, alphaTest: 0.5, roughness: 1 }));
  dirt.rotation.x = -PI / 2; dirt.position.set(0, 0.006, 0.05); dirt.receiveShadow = true; yard.add(dirt);
  // the back of the house
  const wallM = phMat('white_stucco'), roofM = phMat('grey_roof_tiles');
  const HZ = -12; tbox(16, 6.2, 0.3, wallM, 2, yard, 0, 3.1, HZ - 0.15);
  tbox(16.6, 0.25, 1.6, roofM, 2, yard, 0, 6.3, HZ + 0.4);
  door(yard, -2.6, 0, HZ + 0.01, '#3d5b74');
  windowAt(yard, 1.2, 1.0, HZ + 0.01, 1.8, 1.3, { curtain: '#b8a58a' });
  windowAt(yard, 4.6, 1.0, HZ + 0.01, 1.4, 1.3, {});
  windowAt(yard, -2.4, 3.8, HZ + 0.01, 1.2, 1.2, {}); windowAt(yard, 1.8, 3.8, HZ + 0.01, 1.2, 1.2, {});
  tbox(5.5, 0.18, 2.4, phMat('brown_planks_05'), 1.2, yard, -1.8, 0.09, HZ + 1.2);   // a low deck by the back door
  // wooden fence round the yard
  const fM = phMat('brown_planks_05', { color: '#c8a882' });
  for (const [x0, z0, x1, z1] of [[-8.5, -12, -8.5, 9], [8.5, -12, 8.5, 9], [-8.5, 9, 8.5, 9]]) {
    const L = Math.hypot(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ry = Math.atan2(x1 - x0, z1 - z0) - PI / 2;
    tbox(L, 1.8, 0.04, fM, 1.6, yard, cx, 0.9, cz, ry);
    for (let s = 0; s <= L; s += 2.4) tbox(0.1, 1.9, 0.1, fM, 1, yard, x0 + (x1 - x0) * s / L, 0.95, z0 + (z1 - z0) * s / L);
  }
  hedge(yard, -8.2, -5.0, -11.9, -11.1, 0, 1.2); hedge(yard, 4.2, 8.2, -11.9, -11.1, 0, 1.1); hedge(yard, 7.3, 8.3, -9, -2, 0, 1.3);
  hedge(yard, -8.3, -7.3, 2, 8.6, 0, 1.4);
  // a few far trees over the fence, so the sky is not empty
  for (const [x, z, h] of [[-11, -3, 9], [11.5, 2, 10], [-6, 13, 9], [7, 13.5, 8]]) {
    const bark = std({ color: '#4d3f33', roughness: 0.95 }); cyl(0.2, 0.3, h * 0.6, bark, yard, x, h * 0.3, z);
    for (let i = 0; i < 4; i++) foliage(yard, V(x + (rnd() - 0.5) * 2, h * (0.65 + rnd() * 0.2), z + (rnd() - 0.5) * 2), V(2.2, 1.6, 2.2), 700, 5, 0.5);
  }
}

// ------------------------------------------------------------ the two hammock trees (B cracks in half on "cracks")
const TA = V(-1.7, 0, 0), TB = V(1.7, 0, 0), TIE = 1.55, CRACK = 1.05;
const bark = std({ color: '#5a4636', roughness: 0.96 });
function trunkTex() {   // vertical bark grooves, drawn once
  const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#5c4838'; g.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(${20 + rnd() * 30},${15 + rnd() * 20},${10 + rnd() * 15},${0.5 + rnd() * 0.4})`; g.lineWidth = 1 + rnd() * 4;
    g.beginPath(); let x = rnd() * 128; g.moveTo(x, 0); for (let y = 0; y <= 512; y += 32) { x += (rnd() - 0.5) * 8; g.lineTo(x, y); } g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t;
}
bark.map = trunkTex(); bark.color.set('#ffffff');
function makeTree(p, split) {
  const g = new THREE.Group(); g.position.copy(p); scene.add(g);
  const r0 = 0.2, r1 = 0.15, H = 4.2;
  const lower = cyl(r0 * 0.98, r0 * 1.12, split ? CRACK : H, bark, g, 0, (split ? CRACK : H) / 2, 0);
  const top = new THREE.Group(); top.position.set(0, split ? CRACK : 0, 0); g.add(top);
  if (split) cyl(r1, r0 * 0.98, H - CRACK, bark, top, 0, (H - CRACK) / 2, 0);
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + rnd(); cyl(0.04, 0.09, 1.6, bark, top, Math.cos(a) * 0.4, H - (split ? CRACK : 0) - 0.1, Math.sin(a) * 0.4, Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); }
  for (let i = 0; i < 6; i++) { const a = rnd() * 6.3, d = rnd() * 0.9;
    foliage(top, V(Math.cos(a) * d, H + 0.6 + rnd() * 1.0 - (split ? CRACK : 0), Math.sin(a) * d), V(1.5, 1.0, 1.5), 800, 5, 0.4); }
  // splinters at the break (hidden until it cracks)
  const spl = new THREE.Group(); if (split) { const wood = std({ color: '#d9c39a', roughness: 0.9 });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 2 * PI; const m = cyl(0.002, 0.03, 0.16 + rnd() * 0.12, wood, spl, Math.cos(a) * 0.15, CRACK + 0.05, Math.sin(a) * 0.15, (rnd() - 0.5) * 0.4, 0, (rnd() - 0.5) * 0.4); void m; } g.add(spl); spl.visible = false; }
  shadowAll(g); return { g, top, lower, spl };
}
const treeA = makeTree(TA, false), treeB = makeTree(TB, true);

// ------------------------------------------------------------ the hammock bed: one cloth, reshaped every frame
// A, B = tie points. o: W width, sag (m), load {u, d} a dip where someone lies, roll (radians about the A-B line),
// bars (spreader bars at u = ub), rip 0..1 (the sheet tears in the middle and each half drops from its tree)
const sheetTex = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#f1efe9'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) { g.fillStyle = '#9db8d6'; g.fillRect(0, y, w, 12); } });
const netTex = canvasTex(512, 512, (g, w, h) => { g.clearRect(0, 0, w, h); g.lineCap = 'round';
  for (const [col, lw] of [['#b9a57c', 15], ['#eadbb6', 9]]) { g.strokeStyle = col; g.lineWidth = lw;   // a cord with a darker edge
    for (let k = -h; k < w + h; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h, h); g.stroke(); g.beginPath(); g.moveTo(k, h); g.lineTo(k + h, 0); g.stroke(); } } });
netTex.wrapS = netTex.wrapT = THREE.RepeatWrapping; netTex.repeat.set(7, 2);
function makeBed(kind) {
  const net = kind === 'net', mat = new THREE.MeshStandardMaterial({ map: net ? netTex : sheetTex, side: THREE.DoubleSide, roughness: 0.92, alphaTest: net ? 0.5 : 0 });
  const NU = 26, NV = 12, halves = [];
  const g = new THREE.Group(); scene.add(g);
  for (let h = 0; h < 2; h++) { const geo = new THREE.PlaneGeometry(1, 1, NU, NV); const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); halves.push(m); }
  const ropeM = std({ color: '#d8c79e', roughness: 0.9 });
  const ropes = []; for (let i = 0; i < 14; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 5), ropeM); r.castShadow = true; g.add(r); ropes.push(r); }
  const barM = phMat('kitchen_wood', { color: '#d6b48a' });
  const bars = [0, 1].map(() => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 12), barM); b.castShadow = true; g.add(b); return b; });
  const wraps = [0, 1].map(() => { const w = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.018, 8, 28), ropeM); w.rotation.x = PI / 2; w.castShadow = true; g.add(w); return w; });
  const knots = [0, 1].map(() => { const k = new THREE.Mesh(new THREE.TorusKnotGeometry(0.03, 0.017, 48, 8, 2, 3), net ? ropeM : new THREE.MeshStandardMaterial({ map: sheetTex, roughness: 0.92 })); k.scale.set(1, 0.85, 0.9);   /* a tied knot, not a ball */ k.castShadow = true; g.add(k); return k; });
  const link = (m, a, b) => { const d = b.clone().sub(a), L = d.length(); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); m.scale.set(1, Math.max(1e-3, L), 1); m.visible = true; };
  const st = { W: net ? 1.2 : 1.0, sag: 0.55, load: { u: 0.5, d: 0 }, roll: 0, bars: false, ub: 0.16, rip: 0, cross: 0.16 };
  let A = V(), B = V(), dir = V(), side = V(), L = 1;
  const centre = (u) => { const dip = st.sag * 4 * u * (1 - u) + st.load.d * Math.exp(-(((u - st.load.u) / 0.22) ** 2)); return A.clone().addScaledVector(dir, u * L).add(V(0, -dip, 0)); };
  const width = (u) => (st.bars ? st.W : st.W * Math.pow(Math.max(0, Math.sin(PI * u)), 0.55));
  const rollAbout = (p, u) => { const ax = A.clone().addScaledVector(dir, u * L), r = p.clone().sub(ax).applyAxisAngle(dir, st.roll); return ax.add(r); };
  // a point on the bed: u along (0 = A), v across (-0.5..0.5), lifted `n` off the surface
  const at = (u, v = 0, n = 0) => {
    const uu = st.bars ? lerp(st.ub, 1 - st.ub, u) : u;
    const c = centre(uu), w = width(uu), cr = st.cross * Math.sin(PI * uu) * (1 - 4 * v * v) * (st.bars ? 0.35 : 1);
    return rollAbout(c.addScaledVector(side, v * w).add(V(0, -cr + n, 0)), uu);
  };
  function update(a, b, o = {}) {
    Object.assign(st, { W: net ? 1.2 : 1.0, sag: 0.55, load: { u: 0.5, d: 0 }, roll: 0, bars: false, rip: 0, cross: 0.16 }, o);
    A = a.clone(); B = b.clone(); dir = B.clone().sub(A); L = dir.length(); dir.normalize(); side = dir.clone().cross(V(0, 1, 0)).normalize();
    g.visible = true;
    for (let h = 0; h < 2; h++) {
      const pos = halves[h].geometry.attributes.position, uv = halves[h].geometry.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const u = h * 0.5 + 0.5 * uv.getX(i), v = uv.getY(i) - 0.5;
        let p = at(u, v);
        if (st.rip > 0) {     // each half falls from its own tree, swinging down
          const fromA = h === 0, root = fromA ? A : B, s = fromA ? u : 1 - u, hw = st.W * 0.45 * Math.pow(Math.sin(PI * Math.min(0.5, s)), 0.55);
          const hang = root.clone().add(V(0, -s * L * 0.85, 0)).addScaledVector(dir, (fromA ? 1 : -1) * 0.12 * Math.sin(PI * s)).addScaledVector(side, v * hw)
            .add(V(0, 0, 0.05 * Math.sin(s * 9 + st.rip * 12) * st.rip));
          p = p.lerp(hang, E.in2(clamp01(st.rip)));
        }
        pos.setXYZ(i, p.x, p.y, p.z);
      }
      pos.needsUpdate = true; halves[h].geometry.computeVertexNormals(); halves[h].geometry.computeBoundingSphere();
    }
    // end hardware: rope wraps round the trunks, knots, bars + rope triangles
    for (const [i, p] of [[0, A], [1, B]]) { wraps[i].position.set(i ? TB.x : TA.x, p.y + 0.02, 0); wraps[i].visible = !o.noWraps; knots[i].position.copy(p).addScaledVector(dir, i ? -0.2 : 0.2).add(V(0, -0.03, 0)); knots[i].visible = !st.bars && !o.noWraps; }
    for (const r of ropes) r.visible = false;
    bars.forEach((b) => { b.visible = false; });
    if (st.bars) {
      for (const [i, u] of [[0, 0], [1, 1]]) {
        const e0 = at(u, -0.5), e1 = at(u, 0.5); bars[i].visible = true; link(bars[i], e0.clone().addScaledVector(side, -0.06), e1.clone().addScaledVector(side, 0.06));
        const tie = i ? B : A; for (let k = 0; k < 7; k++) link(ropes[i * 7 + k], tie, at(u, -0.5 + k / 6));
      }
    }
    if (o.ropes) { for (const [i, p] of [[0, A], [1, B]]) link(ropes[i * 7], p, at(i, 0)); }   // short rope from a frame hook to the gathered end
  }
  return { g, update, at, halves, knots, wraps, st };
}
const SHEET = makeBed('sheet'), NET = makeBed('net');

// ------------------------------------------------------------ props
// folding lawn chair (aluminium tubes + green/white webbing). Origin on the ground under the seat centre, faces +z.
// fold 0..1: the seat swings up against the back and the legs scissor shut.
const alu = std({ color: '#c9ccd0', metalness: 0.9, roughness: 0.32 });
const webTex = canvasTex(256, 256, (g) => { g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#2f8a5a'; for (let i = 0; i < 256; i += 64) { g.fillRect(i, 0, 30, 256); g.fillRect(0, i, 256, 30); } });
function lawnChair() {
  const g = new THREE.Group(); scene.add(g);
  const web = new THREE.MeshStandardMaterial({ map: webTex, roughness: 0.85, side: THREE.DoubleSide });
  const tube = (parent, a, b) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 10), alu); const d = b.clone().sub(a); m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize()); m.scale.y = d.length(); m.castShadow = true; parent.add(m); return m; };
  const back = new THREE.Group(); back.position.set(0, 0, -0.22); g.add(back);           // rear legs + backrest, pivot at the back feet
  for (const x of [-0.26, 0.26]) { tube(back, V(x, 0, 0), V(x, 0.42, 0.04)); tube(back, V(x, 0.42, 0.04), V(x, 0.95, -0.1)); }
  tube(back, V(-0.26, 0.95, -0.1), V(0.26, 0.95, -0.1));
  // the back webbing runs from the top rail down to the seat webbing's back edge, so the two meet at the hinge (no slit)
  const bw = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.524), web); bw.position.set(0, 0.678, -0.0284); bw.rotation.x = -0.264; back.add(bw);
  const seat = new THREE.Group(); seat.position.set(0, 0.42, 0.04); back.add(seat);         // seat + front legs, hinged at the back of the seat
  const front = new THREE.Group(); front.position.set(0, 0, 0.42); seat.add(front);       // front legs, hinged at the seat front
  for (const x of [-0.26, 0.26]) { tube(seat, V(x, 0, 0), V(x, 0, 0.42)); tube(front, V(x, 0, 0), V(x, -0.42, 0)); }
  tube(seat, V(-0.26, 0, 0.42), V(0.26, 0, 0.42));
  const sw = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.42), web); sw.rotation.x = -PI / 2; sw.position.set(0, 0.005, 0.21); seat.add(sw);
  // (no armrests: a plank laid across two chairs has to rest on the seats)
  // folding: the seat swings up against the back and the front legs fold flat under it, like a real one
  g.userData.fold = (f) => { seat.rotation.x = -f * 1.45; front.rotation.x = -f * 1.5; back.rotation.x = f * 0.12; back.position.y = 0; };
  g.userData.seatTop = () => seat.localToWorld(V(0, 0.01, 0.21));
  g.userData.seat = seat;   // (a hand resting on the seat is declared against this: P.touch('palm.R', seat, point))
  return shadowAll(g);
}
const CH = [lawnChair(), lawnChair()];
const PLANK = tbox(2.3, 0.04, 0.26, phMat('kitchen_wood', { color: '#d9b98f' }), 0.6, scene, 0, 0.46, 0);
// steel hammock stand: a long base on the ground, an arm rising out to a hook at each end
const steel = std({ color: '#2f4a3c', metalness: 0.6, roughness: 0.38 });
function stand() {
  const g = new THREE.Group(); scene.add(g);
  // each tube gets a rounded end cap at both ends (an open tube end is a hole you can see into)
  const tubeAlong = (pts, r) => { const c = new THREE.CatmullRomCurve3(pts); const m = new THREE.Mesh(new THREE.TubeGeometry(c, 40, r, 12, false), steel); m.userData.open = true; g.add(m);
    for (const p of [pts[0], pts[pts.length - 1]]) { const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 1.02, 16, 10), steel); cap.position.copy(p); g.add(cap); } return m; };
  tubeAlong([V(-1.3, 0.05, 0), V(1.3, 0.05, 0)], 0.045);
  for (const k of [-1, 1]) { tubeAlong([V(k * 1.05, 0.05, 0), V(k * 1.35, 0.5, 0), V(k * 1.62, 1.05, 0), V(k * 1.72, 1.32, 0)], 0.04);
    tubeAlong([V(k * 1.3, 0.05, -0.45), V(k * 1.3, 0.05, 0.45)], 0.04); }
  const hookM = std({ color: '#9aa1a8', metalness: 1, roughness: 0.25 });
  for (const k of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.007, 8, 20, PI * 1.5), hookM); h.position.set(k * 1.73, 1.3, 0); h.rotation.y = PI / 2; g.add(h); }
  // the bolt through a joint plate up the left arm (screws in on "bolt"), at chest height where he can reach it
  const plate = rbox(0.12, 0.2, 0.02, 0.01, std({ color: '#2a3c32', metalness: 0.6, roughness: 0.4 }), g, -1.59, 1.0, 0.05); plate.rotation.z = 0.46;
  const bolt = new THREE.Group(); g.add(bolt);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.014, 6), hookM); head.rotation.x = PI / 2; bolt.add(head);
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.09, 12), hookM); shank.rotation.x = PI / 2; shank.position.z = -0.045; bolt.add(shank);
  bolt.position.set(-1.59, 1.0, 0.07);
  // cup holder: clamped to the right arm, a rod runs out past the side of the hammock and in along it, so the cup ends
  // up beside the head of whoever lies in it, within arm's reach (on the arm itself it was over a metre away)
  const CUP = V(-0.87, 0, -0.66), dark = std({ color: '#1d1f22', roughness: 0.5 });
  const ch = new THREE.Group(); ch.position.set(1.57, 0.95, 0.0); g.add(ch);
  rbox(0.07, 0.07, 0.06, 0.01, dark, ch, 0, 0, 0);                                     // the clamp on the arm
  rbox(0.025, 0.025, 0.66, 0.008, steel, ch, 0, 0, -0.33);                              // out past the side of the net
  rbox(0.82, 0.025, 0.025, 0.008, steel, ch, -0.41, 0, -0.66);                         // and in along it, to the edge of the ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.007, 8, 24), dark); ring.rotation.x = PI / 2; ring.position.copy(CUP); ch.add(ring);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.034, 0.05, 20, 1, true), std({ color: '#1d1f22', roughness: 0.5, side: THREE.DoubleSide })); cup.position.copy(CUP).add(V(0, -0.025, 0)); ch.add(cup);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(0.034, 20), cup.material); floor.rotation.x = -Math.PI / 2; floor.position.copy(CUP).add(V(0, -0.05, 0)); ch.add(floor);   // a cup has a bottom
  g.userData = { bolt, cupAt: () => ch.localToWorld(CUP.clone()), ch };
  return shadowAll(g);
}
const STAND = stand();
const HOOK = [V(-1.73, 1.27, 0), V(1.73, 1.27, 0)];
function sodaCan() {   // a real-shaped can: domed base, printed body, tapered neck, rolled rim, lid with a ring pull
  const g = new THREE.Group(); scene.add(g);
  const lab = canvasTex(512, 256, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9e111c'); gr.addColorStop(0.5, '#d9222f'); gr.addColorStop(1, '#8c0f19'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#fff'; c.lineWidth = 14; c.beginPath(); c.moveTo(0, h * 0.72); c.bezierCurveTo(w * 0.3, h * 0.45, w * 0.6, h * 0.95, w, h * 0.62); c.stroke();
    c.fillStyle = '#fff'; c.font = 'italic 900 92px Helvetica'; c.fillText('FIZZ', w * 0.1, h * 0.5); c.fillText('FIZZ', w * 0.6, h * 0.5);
    c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(0, h * 0.9, w, 5); });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.089, 40, 1, true), std({ map: lab, roughness: 0.26, metalness: 0.55 }));
  body.position.y = 0.0575; g.add(body);
  const lathe = (pts) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 40), alu);
  g.add(lathe([[0, 0.006], [0.02, 0.0015], [0.027, 0], [0.031, 0.003], [0.033, 0.009], [0.033, 0.0131]]));        // the domed base
  g.add(lathe([[0.033, 0.1019], [0.0328, 0.105], [0.029, 0.1115], [0.0272, 0.1135], [0.0276, 0.1152], [0.0262, 0.1158], [0.0252, 0.1128], [0, 0.1125]]));   // neck, rim, lid
  const tab = new THREE.Mesh(new THREE.TorusGeometry(0.0062, 0.0021, 6, 16), alu); tab.rotation.x = -Math.PI / 2; tab.scale.set(1, 1.5, 0.5); tab.position.set(0, 0.1138, 0.007); g.add(tab);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.0055, 16), std({ color: '#151515', roughness: 0.6 })); hole.rotation.x = -Math.PI / 2; hole.scale.set(1, 1.4, 1); hole.position.set(0, 0.1131, -0.012); g.add(hole);
  return shadowAll(g);
}
const CAN = sodaCan();
const WRENCH = ratchet(); scene.add(WRENCH);   // turns the bolt into the stand
// ants: tiny glossy black bodies, instanced; positions are set per shot
const ANTS = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), std({ color: '#0b0b0b', roughness: 0.2 }), 320); ANTS.castShadow = true; ANTS.frustumCulled = false; scene.add(ANTS);
// injuries that stay: a gauze-wrapped right hand, a foam neck brace, a nose bandage
const HANDWRAP = new THREE.Group(); scene.add(HANDWRAP);   // gauze round his palm and wrist (built on his hand below)
const NOSE = PR.noseBandage();   // (the neck brace is fitted to his neck below: wear(you, 'brace'))

// ------------------------------------------------------------ cast: you + your big uncle
const { you, uncle } = await S.castFrom(LOOK);
const BRACE = wear(you, 'brace');
uncle.root.userData.s = 1;   // (made wider per shot: root.scale)
const groundAt = () => 0;
const M = makeMoves({ place: S.place, groundAt });
you.reset(); you.root.position.set(0, 0, 0); you.root.rotation.set(0, 0, 0); you.root.updateMatrixWorld(true);
{ const eyeMid = you.wp('eye.L').add(you.wp('eye.R')).multiplyScalar(0.5);
  attach(you, 'head', NOSE, eyeMid.clone().add(V(0, -0.028, 0.04)), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.25, 0, 0)));
  // the bandage is painted on his own hand skin (the palm and wrist: every vertex that moves with wristR or a
  // metacarpal), so it follows every grip and bend exactly. Rings stuck to one bone floated off the hand whenever
  // it bent at the wrist. HANDWRAP.visible turns it on, like any other prop.
  const body = you.meshes.find((m) => /body$/.test(m.name)), bones = body.skeleton.bones.map((b) => b.name), gi = body.geometry;
  const want = new Set(bones.map((n, k) => (/^(wristR|metacarpal\dR)$/.test(n) ? k : -1)).filter((k) => k >= 0));
  const si = gi.attributes.skinIndex, sw = gi.attributes.skinWeight, wr = new Float32Array(si.count);
  for (let v = 0; v < si.count; v++) { let w = 0; for (let k = 0; k < 4; k++) if (want.has(si.getComponent(v, k))) w += sw.getComponent(v, k); wr[v] = w; }
  gi.setAttribute('aWrap', new THREE.BufferAttribute(wr, 1));
  const uWrap = { value: 0 }, mat = body.material;
  mat.onBeforeCompile = (sh) => { sh.uniforms.uWrap = uWrap;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aWrap; varying float vWrap; varying vec3 vWrapP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWrap = aWrap; vWrapP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWrap; varying float vWrap; varying vec3 vWrapP;')
      .replace('#include <map_fragment>', `#include <map_fragment>
      { float k = uWrap * smoothstep(0.35, 0.6, vWrap);
        vec3 q = vWrapP * 420.0; float weave = 0.5 + 0.5 * sin(q.x + q.y * 0.7) * sin(q.z * 1.3 - q.y);   // fine gauze weave
        float band = 0.5 + 0.5 * sin(dot(vWrapP, vec3(0.0, 1.0, 0.35)) * 260.0);                          // the wrap's turns
        vec3 gauze = vec3(0.93, 0.91, 0.86) * (0.9 + 0.07 * weave) * (0.93 + 0.07 * band);
        diffuseColor.rgb = mix(diffuseColor.rgb, gauze, k); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.97, uWrap * smoothstep(0.35, 0.6, vWrap));'); };
  mat.customProgramCacheKey = () => 'wrap'; mat.needsUpdate = true;
  body.onBeforeRender = () => { uWrap.value = HANDWRAP.visible ? 1 : 0; }; }

// ------------------------------------------------------------ test views (?view=name)
function resetWorld() {
  for (const o of [PLANK, STAND, CAN, WRENCH, ANTS, SHEET.g, NET.g, ...CH]) o.visible = false;
  HANDWRAP.visible = BRACE.visible = NOSE.visible = false;
  treeB.top.rotation.set(0, 0, 0); treeB.top.visible = true; treeB.top.position.set(0, CRACK, 0); treeB.spl.visible = false; treeB.g.visible = treeA.g.visible = true;
  STAND.userData.bolt.position.z = 0.07; STAND.userData.bolt.rotation.z = 0;
  uncle.root.scale.setScalar(1);
}
const tie = (x) => V(x, TIE, 0), tA = V(TA.x + 0.2, TIE, 0), tB = V(TB.x - 0.2, TIE, 0);
const VIEWS = {
  wide() { SHEET.update(tA, tB); S.setCam(V(3.6, 1.5, 6.2), V(0, 1.3, 0), 44); },
  net() { NET.update(tA, tB, { sag: 0.6 }); S.setCam(V(1.2, 1.5, 3.4), V(0, 0.9, 0), 44); },
  bars() { NET.update(tA, tB, { bars: true, sag: 0.35, W: 1.1 }); S.setCam(V(1.2, 1.6, 3.6), V(0, 1.0, 0), 44); },
  lie() { NET.update(tA, tB, { sag: 0.55, load: { u: 0.5, d: 0.12 } }); const hip = NET.at(0.45, 0, 0.12), head = NET.at(0.8, 0, 0.2); M.lieAt(you, hip, head, V(0, 1, 0), [NET.at(0.2, -0.06, 0.1), NET.at(0.2, 0.06, 0.1)]);
    S.setCam(V(0.4, 1.4, 3.2), V(0.2, 0.8, 0), 44); },
  chairs() { CH[0].visible = CH[1].visible = PLANK.visible = true; CH[0].position.set(-0.85, 0, 0); CH[1].position.set(0.85, 0, 0); CH[0].rotation.y = CH[1].rotation.y = 0;
    CH[1].userData.fold(+(q.get('f') || 0)); S.setCam(V(1.0, 1.2, 2.8), V(0.2, 0.4, 0), 44); },
  stand() { STAND.visible = true; NET.update(HOOK[0], HOOK[1], { bars: true, sag: 0.3, W: 1.1 }); for (const t of [treeA, treeB]) t.g.visible = false; S.setCam(V(3.0, 1.4, 5.0), V(0, 0.8, 0), 44); },
  cast() { M.stand(you, -0.5, 1.5, 0.2, 0); M.stand(uncle, 0.6, 1.5, -0.2, 0, { k: 3 }); uncle.root.scale.set(1.25, 1, 1.3); BRACE.visible = NOSE.visible = HANDWRAP.visible = true;
    S.setCam(V(0, 1.6, 4.6), V(0, 1.2, 1.5), 36); },
  crack() { treeB.top.rotation.z = -0.6; treeB.spl.visible = true; S.setCam(V(3.6, 1.5, 6.2), V(0, 1.6, 0), 44); },
};

// names for the clip checker (node run.mjs hammock.html check ...): the set first, then every prop
S.label({ yard }, { set: true });
SHEET.g.userData.fixed = NET.g.userData.fixed = true;
  // tied to the trees or the stand: hanging, never "floating"
S.label({ you, uncle, 'tree-a': treeA.g, 'tree-b': treeB.g, sheet: SHEET.g, net: NET.g, 'chair-l': CH[0], 'chair-r': CH[1], plank: PLANK,
  stand: STAND, can: CAN, wrench: WRENCH, handwrap: HANDWRAP, brace: BRACE, nose: NOSE });
const shot = q.get('film') ? (await import('./hammock-shots.js')).install({ S, M, life, you, uncle, treeA, treeB, SHEET, NET, CH, PLANK, STAND, CAN, WRENCH, ANTS, HANDWRAP, BRACE, NOSE,
  TA, TB, TIE, CRACK, tA, tB, HOOK, TIMING, V, E, ss, clamp01, lerp, lerpV, PI, THREE }) : null;
S.film({ check: { allow: shot?.allow || [], faces: shot?.faces || [] }, timing: TIMING, views: VIEWS, reset: resetWorld, shot: shot?.shot || (() => {}), punch: shot?.punch || /^$/, sfx: shot?.sfx || [] });
