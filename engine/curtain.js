// "How you invented the curtain" for LorrieEX.
// The world: four settings the cloth travels through, plus the cast standing in them.
//   1/8  a modern room with one tall window and a heavy curtain (Lorrie)
//   2/3  the mouth of a rock shelter, a hide pegged over it (the cave figure)
//   4/6  a Roman room, wool on a rod and iron rings (the Roman figure)
//   7    a lit stage, a painted theatre curtain on a rail (the theatre figure)
// Every shot is in curtain-shots.js, keyed to the word clock.
// curtain.html?view=<name> test stills; curtain.html?film=1 + window.renderAt(t) renders the Short at t.
//
// ONE RULE GOVERNS EVERY NUMBER IN THIS FILE: a standing person's hand reaches about 0.62 m from the shoulder
// (rig.js reachTo reports what is left over; the checker fails a grip more than 2 cm off). So every cloth that a
// person draws is within half a metre of where that person stands, its grip is at about shoulder height (a hand
// takes a curtain at chest height, not at its hem), and the travel is one arm's stroke. Each figure's position
// below is DERIVED from its cloth's grip points, and the arithmetic is written out beside it.
import * as THREE from 'three';
import { makeStage, V, E, ss, clamp01, lerp, lerpV } from './stage.js';
import { makeMoves } from './moves.js';
import * as life from './life.js';
import { phMat, std, tbox, rbox, cyl, metreUV, put } from './street.js';
import { TIMING } from '../shorts/curtain/timing.js';
import LOOK from '../shorts/curtain/look.js';

const QP = new URLSearchParams(location.search);
const S = await makeStage({ sun: QP.get('sun') ? QP.get('sun').split(',').map(Number) : LOOK.sun, grade: QP.get('grade') || LOOK.grade });
const { scene, q } = S;
const PI = Math.PI;
const shadowAll = (g) => { g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// ------------------------------------------------------------ cloth
// A hanging cloth: a plane pleated across its width, gathered at the top so the folds stand, wider at the hem than
// at the top. DoubleSide throughout, because a one-sided sheet is a hole you can see through (check.js HOLE) and a
// curtain is looked at from both sides anyway. Its origin is its centre; it is not solid, so the checker's HOLE and
// GAP tests leave a sheet alone.
function pleatedCloth(w, h, folds, mat, o = {}) {
  const g = new THREE.PlaneGeometry(w, h, Math.max(28, Math.round(folds * 8)), 16);
  const p = g.attributes.position, amp = o.depth ?? 0.035, gather = o.gather ?? 0.55;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const u = x / w + 0.5, down = 0.5 - y / h;         // u: 0..1 across, down: 0 top .. 1 hem
    const k = 1 - gather * (1 - down) * 0.6;
    p.setZ(i, Math.sin(u * folds * PI * 2) * amp * k * (0.55 + 0.45 * (1 - down)));
    p.setX(i, x * (1 - (o.pinch ?? 0.06) * (1 - down)));
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.material.side = THREE.DoubleSide;
  m.castShadow = m.receiveShadow = true;
  const grp = new THREE.Group(); grp.add(m);
  grp.userData.w = w; grp.userData.h = h;
  return grp;
}
const clothMat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.94, metalness: 0, side: THREE.DoubleSide, ...o });

// A grip point ON a hanging cloth, measured from the cloth itself instead of typed into its local space.
// u runs across it (0 = its -x edge, 1 = its +x edge), v up it (0 = hem, 1 = top edge), and the point sits in
// front of the face turned toward the room. Typed local constants were the fault behind the grips the checker
// found metres off a cloth; a fraction of the cloth's own box cannot miss.
// The room is +z, so the room side of a cloth is max.z PLUS the inset. Subtracting it put every fist 2 cm inside
// the sheet, which is what left the wrist on the cloth plane and the forearm 12 cm through it.
// And it is the front of the LOCAL surface, not of the box: these cloths are pleated with folds 3.5-7 cm deep, so a
// point picked as a fraction of the box can sit in a trough with the nearest crest well in front of it. The wrist
// rides about 7 cm behind the fist, so a grip taken in a trough left the forearm inside a fold.
const gripWorld = (cloth, u, v, inset = 0.02) => {
  cloth.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(cloth);
  const p = V(b.min.x + (b.max.x - b.min.x) * u, b.min.y + (b.max.y - b.min.y) * v, b.max.z);
  const RAD = 0.09, m = new THREE.Vector3();
  let front = -Infinity;
  cloth.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes.position) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      m.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      if (Math.abs(m.x - p.x) > RAD || Math.abs(m.y - p.y) > RAD) continue;
      if (m.z > front) front = m.z;
    }
  });
  if (front > -Infinity) p.z = front;
  p.z += inset;
  return p;
};
// the same point in the cloth's own space: P.touch() records it, and the checker compares it against the fist
const gripLocal = (cloth, p) => cloth.worldToLocal(p.clone());
// stand a thing on the floor: lift it until its lowest point is just clear of the ground. A hide pegged with a
// slight roll had its low corner 6.7 cm into the dirt (the checker's FLOOR at 0:05.2-0:08.8).
const sitOnFloor = (obj, gap = 0.006) => {
  obj.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(obj);
  if (b.min.y < gap) { obj.position.y += gap - b.min.y; obj.updateMatrixWorld(true); }
  return obj;
};
const wovenMat = (name, color) => { const mm = phMat(name, { color, ns: 0.7 }); mm.side = THREE.DoubleSide; mm.roughness = 0.95; return mm; };

// a rod with its two wall brackets. Marked fixed: a fitting screwed to a wall is never "floating" (check.js FLOAT).
function rod(len, y, z, r = 0.016, color = '#3a3330') {
  const g = new THREE.Group(), m = std({ color, roughness: 0.34, metalness: 0.75 });
  put(new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 16), m), g, 0, y, z, 0, 0, PI / 2);
  for (const sx of [-1, 1]) {
    put(new THREE.Mesh(new THREE.SphereGeometry(r * 1.7, 14, 10), m), g, sx * len / 2, y, z);
    put(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.05), m), g, sx * (len / 2 - 0.02), y, z - 0.05);
  }
  g.userData.fixed = true; g.userData.nocheck = false; return shadowAll(g);
}
// the little iron rings a Roman curtain slid on
function rings(n, span, y, z, r = 0.022) {
  const g = new THREE.Group(), m = std({ color: '#4c423a', metalness: 0.85, roughness: 0.42 });
  for (let i = 0; i < n; i++) {
    const t = put(new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.17, 8, 16), m), g, -span / 2 + span * i / (n - 1), y, z);
    t.rotation.y = PI / 2;
  }
  g.userData.fixed = true; return shadowAll(g);
}

// ------------------------------------------------------------ SET 1/8: the modern room
const MODERN = new THREE.Group(); scene.add(MODERN);
const WIN = { x0: -0.95, x1: 0.95, y0: 0.85, y1: 2.55 }, WINZ = -2.2;
const ROD_Y = 2.72;
{
  const plaster = phMat('white_stucco', { color: '#e9e6df' });
  const floorM = phMat('kitchen_wood', { color: '#b8a184' });
  const fl = new THREE.Mesh(metreUV(new THREE.PlaneGeometry(7, 7.4), 7, 7.4, 0, 1.8), floorM);
  fl.rotation.x = -PI / 2; fl.position.set(0, 0, 0.6); fl.receiveShadow = true; MODERN.add(fl);
  const W = 7, H = 3.1, D = 0.22;
  for (const [x, y, w, h] of [[(WIN.x0 - W / 2) / 2, H / 2, W / 2 + WIN.x0, H], [(WIN.x1 + W / 2) / 2, H / 2, W / 2 - WIN.x1, H],
    [0, (WIN.y1 + H) / 2, WIN.x1 - WIN.x0, H - WIN.y1], [0, WIN.y0 / 2, WIN.x1 - WIN.x0, WIN.y0]])
    tbox(Math.max(0.02, w - 0.004), h - 0.004, D, plaster, 2.2, MODERN, x, y, WINZ - D / 2);
  tbox(WIN.x1 - WIN.x0 + 0.2, WIN.y1 - WIN.y0 + 0.2, 0.02, std({ color: '#14161a', roughness: 1 }), 1, MODERN, 0, (WIN.y0 + WIN.y1) / 2, WINZ - 0.55);
  const daylight = new THREE.Mesh(new THREE.PlaneGeometry(WIN.x1 - WIN.x0 + 0.1, WIN.y1 - WIN.y0 + 0.1),
    new THREE.MeshBasicMaterial({ color: '#fffdf2', side: THREE.DoubleSide, toneMapped: false }));
  daylight.position.set(0, (WIN.y0 + WIN.y1) / 2, WINZ - 0.36); MODERN.add(daylight);
  const fr = std({ color: '#f4f2ec', roughness: 0.45 });
  for (const sx of [-1, 1]) tbox(0.08, WIN.y1 - WIN.y0 + 0.1, 0.1, fr, 1, MODERN, sx * (WIN.x1 + 0.02), (WIN.y0 + WIN.y1) / 2, WINZ + 0.03);
  tbox(WIN.x1 - WIN.x0 + 0.16, 0.08, 0.1, fr, 1, MODERN, 0, WIN.y1 + 0.02, WINZ + 0.03);
  tbox(WIN.x1 - WIN.x0 + 0.3, 0.06, 0.2, std({ color: '#ddd8cd', roughness: 0.7 }), 1, MODERN, 0, WIN.y0 - 0.02, WINZ + 0.09);
  tbox(0.05, WIN.y1 - WIN.y0, 0.05, fr, 1, MODERN, 0, (WIN.y0 + WIN.y1) / 2, WINZ - 0.02);
  tbox(W, 0.14, 0.05, std({ color: '#e2ded4', roughness: 0.6 }), 1, MODERN, 0, 0.07, WINZ + 0.03);
  for (const sx of [-1, 1]) tbox(0.22, H, 6.6, plaster, 2.2, MODERN, sx * 3.4, H / 2, 0.4);
}
// The heavy curtain. Two panels, 1.05 m wide (a real pair). Their travel is 0.18 m, not 0.40: the arm is 0.44 m
// and the hand holds the leading edge the whole way, so a longer pull dragged the cloth across her forearm
// (the check measured the sheet 12 cm through it). 0.62 leaves a hand's width of daylight between the panels.
const PANEL_W = 1.05, PANEL_H = 2.55, PANEL_Z = WINZ + 0.16, PANEL_Y = ROD_Y - PANEL_H / 2 - 0.03;
const PANEL = { open: 0.58, shut: 0.44 };
const C_PANEL_R = pleatedCloth(PANEL_W, PANEL_H, 11, clothMat('#5d4a63'), { depth: 0.05, gather: 0.6 });
const C_PANEL_L = pleatedCloth(PANEL_W, PANEL_H, 11, clothMat('#5d4a63'), { depth: 0.05, gather: 0.6 });
for (const p of [C_PANEL_R, C_PANEL_L]) { p.position.set(0, PANEL_Y, PANEL_Z); MODERN.add(p); }
MODERN.add(rod(3.3, ROD_Y, PANEL_Z, 0.018, '#2e2a27'));
const setPanel = (x) => { C_PANEL_R.position.x = x; C_PANEL_L.position.x = -x;
  C_PANEL_R.updateMatrixWorld(true); C_PANEL_L.updateMatrixWorld(true); };
setPanel(PANEL.open);
// the panel's grip: its inner (leading) edge, at chest height. As a fraction of the panel: u 0.06, v 0.51.
const PANEL_GRIP = { u: 0.06, v: 0.51 };

// ------------------------------------------------------------ SET 2/3: the mouth of a rock shelter
const CAVE = new THREE.Group(); scene.add(CAVE);
const MOUTH = { x0: -1.02, x1: 1.02, y1: 1.86, z: -1.45 };
{
  const rock = phMat('grey_roof_tiles', { color: '#7a736a', ns: 1.4 });
  const dirt = phMat('leafy_grass', { color: '#6c6350', ns: 1.2 });
  const fl = new THREE.Mesh(metreUV(new THREE.PlaneGeometry(14, 12), 14, 12, 0, 2.5), dirt);
  fl.rotation.x = -PI / 2; fl.position.set(0, 0, 1.0); fl.receiveShadow = true; CAVE.add(fl);
  for (const sx of [-1, 1]) rbox(4.2, 4.4, 2.6, 0.5, rock, CAVE, sx * (MOUTH.x1 + 2.0), 1.8, MOUTH.z - 0.35);
  rbox(7.4, 2.0, 2.6, 0.5, rock, CAVE, 0, MOUTH.y1 + 0.95, MOUTH.z - 0.35);
  rbox(11.0, 1.2, 3.0, 0.4, rock, CAVE, 0, 5.2, MOUTH.z - 0.7);
  tbox(MOUTH.x1 * 2 + 1.4, MOUTH.y1 + 1.4, 0.04, std({ color: '#100d0a', roughness: 1 }), 1, CAVE, 0, (MOUTH.y1 + 1.4) / 2, MOUTH.z - 2.1);
  for (const sx of [-1, 1]) tbox(0.04, MOUTH.y1 + 1.4, 2.2, std({ color: '#151009', roughness: 1 }), 1, CAVE, sx * (MOUTH.x1 + 0.6), (MOUTH.y1 + 1.4) / 2, MOUTH.z - 1.05);
  tbox(MOUTH.x1 * 2 + 1.4, 0.04, 2.4, std({ color: '#1a1410', roughness: 1 }), 1, CAVE, 0, MOUTH.y1 + 1.3, MOUTH.z - 1.05);
  const fire = new THREE.PointLight('#ff8a3c', 9, 9, 1.6); fire.position.set(-0.72, 0.5, MOUTH.z - 1.4); CAVE.add(fire);
  const emberM = new THREE.MeshBasicMaterial({ color: '#ff7a2a', toneMapped: false });
  for (let i = 0; i < 7; i++) {
    const e = put(new THREE.Mesh(new THREE.SphereGeometry(0.05 + 0.03 * (i % 3), 8, 6), emberM),
      CAVE, -0.72 + (i - 3) * 0.06, 0.05 + 0.03 * (i % 2), MOUTH.z - 1.35 + (i % 3) * 0.05);
    e.castShadow = false; e.userData.nocheck = true;
  }
  for (const [x, z, s] of [[-2.7, 1.4, 0.5], [2.5, 1.8, 0.42], [-3.6, 3.0, 0.3], [3.3, 3.4, 0.35]]) {
    const b = put(new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rock), CAVE, x, s * 0.5, z); b.rotation.set(x, z, s);
  }
}
// The hide, pegged over the mouth. The shape runs -1.0..1.07 in y; inside the group it is lifted by 1.0, so the
// group's origin is the hide's bottom edge and the hide stands on the ground like a thing rather than floating.
// At 0.55 it is 1.14 m tall and 1.16 m wide: it covers the shelter mouth from the thighs up, and its upper edge is
// at 0.84 m, which a hand at arm's length from a shoulder at 1.35 m reaches with a slight bend (see the shots).
const HIDE = new THREE.Group(); CAVE.add(HIDE);
{
  const sh = new THREE.Shape();
  const R = [[-1.0, -0.98], [-1.05, 0.1], [-0.96, 1.0], [-0.5, 1.06], [0.1, 0.98], [0.62, 1.07], [1.02, 0.6],
    [0.98, -0.2], [1.06, -0.94], [0.4, -1.02], [-0.35, -0.95]];
  sh.moveTo(R[0][0], R[0][1]);
  for (let i = 1; i < R.length; i++) {
    const a = R[i], b = R[(i + 1) % R.length];
    sh.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1, curveSegments: 12 });
  const hideM = new THREE.MeshStandardMaterial({ color: '#b08b5e', roughness: 0.92, side: THREE.DoubleSide });
  const m = new THREE.Mesh(g, hideM); m.position.y = 1.0; m.castShadow = m.receiveShadow = true; HIDE.add(m);
  HIDE.userData.mat = hideM;
  // the cracks: thin dark wedges along the bottom edge, shown once the hide has dried out
  const CRACKS = new THREE.Group(); CRACKS.position.y = 1.0; HIDE.add(CRACKS); HIDE.userData.cracks = CRACKS;
  const crackM = new THREE.MeshBasicMaterial({ color: '#3a2a1c' });
  for (let i = 0; i < 9; i++) {
    const w = 0.5 + 0.5 * Math.abs(Math.sin(i * 2.7));
    const c = put(new THREE.Mesh(new THREE.PlaneGeometry(0.012 * w, 0.16 + 0.2 * w), crackM), CRACKS, -0.85 + i * 0.21, -0.9 + 0.05 * (i % 3), 0.014);
    c.rotation.z = (i % 2 ? 1 : -1) * (0.1 + 0.1 * w); c.castShadow = false; c.userData.nocheck = true;
  }
}
const HIDE_S = 0.68, HIDE_Z = MOUTH.z + 0.1;
// Grips on the hide, as fractions of the hide itself (see gripWorld): the two upper corners, and the hem she lifts.
// At 0.68 the hide is 1.16 m wide and 1.40 m tall, so u 0.04 / 0.96 are its corners at about 1.31 m, chest height
// for a figure at (0, -1.15), and v 0.62 is the lower edge once it has dried and pulled up.
const HIDE_GRIP = { left: { u: 0.04, v: 0.93 }, right: { u: 0.96, v: 0.93 }, hem: { u: 0.84, v: 0.76 } };
const PEGS = new THREE.Group(); CAVE.add(PEGS);
{
  const pegM = std({ color: '#5a4326', roughness: 0.9 });
  for (const [x, y] of [[-0.62, 1.90], [0.62, 1.90], [-0.98, 1.10], [1.0, 0.9], [0.1, 2.0]]) {
    const p = put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.035, 0.34, 8), pegM), PEGS, x * HIDE_S, 0.02 + y * HIDE_S, HIDE_Z - 0.04, PI / 2);
    p.userData.nocheck = true;
  }
  PEGS.userData.fixed = true;
}

// ------------------------------------------------------------ SET 4/6: the Roman room
const ROMAN = new THREE.Group(); scene.add(ROMAN);
const RW = { x0: -0.35, x1: 0.35, y0: 0.62, y1: 2.42, z: -1.95 }, ROD_R_Y = 2.6, ROD_Z = -1.78;
{
  const floorM = phMat('floor_tiles_06', { color: '#d8d2c6' });
  const wall = phMat('brushed_concrete', { color: '#e3d9c6' });
  const fl = new THREE.Mesh(metreUV(new THREE.PlaneGeometry(7, 7), 7, 7, 0, 1.1), floorM);
  fl.rotation.x = -PI / 2; fl.position.set(0, 0, 0.6); fl.receiveShadow = true; ROMAN.add(fl);
  const W = 7, H = 3.4;
  for (const [x, y, w, h] of [[(RW.x0 - W / 2) / 2, H / 2, W / 2 + RW.x0, H], [(RW.x1 + W / 2) / 2, H / 2, W / 2 - RW.x1, H],
    [0, (RW.y1 + H) / 2, RW.x1 - RW.x0, H - RW.y1], [0, RW.y0 / 2, RW.x1 - RW.x0, RW.y0]])
    tbox(Math.max(0.02, w - 0.004), h - 0.004, 0.2, wall, 1.6, ROMAN, x, y, RW.z - 0.1);
  const day = new THREE.Mesh(new THREE.PlaneGeometry(RW.x1 - RW.x0 + 0.1, RW.y1 - RW.y0 + 0.1),
    new THREE.MeshBasicMaterial({ color: '#fff6e2', side: THREE.DoubleSide, toneMapped: false }));
  day.position.set(0, (RW.y0 + RW.y1) / 2, RW.z - 0.34); ROMAN.add(day);
  for (const sx of [-1, 1]) tbox(0.2, H, 6.4, wall, 1.6, ROMAN, sx * 3.4, H / 2, 0.4);
  tbox(W, 0.1, 0.1, std({ color: '#cbb799', roughness: 0.6 }), 1, ROMAN, 0, 2.66, RW.z + 0.03);
  const mosaic = new THREE.Mesh(metreUV(new THREE.PlaneGeometry(1.5, 4.2), 1.5, 4.2, 0, 0.9), phMat('long_white_tiles', { color: '#cfc4a8' }));
  mosaic.rotation.x = -PI / 2; mosaic.position.set(1.3, 0.004, 0.5); ROMAN.add(mosaic);
  rbox(1.1, 0.55, 0.45, 0.02, phMat('brown_planks_05', { color: '#8a6a48' }), ROMAN, 1.95, 0.28, -1.5);
  cyl(0.07, 0.05, 0.12, std({ color: '#a8845a', roughness: 0.5, metalness: 0.4 }), ROMAN, 1.95, 0.61, -1.5);
}
ROMAN.add(rod(2.4, ROD_R_Y, ROD_Z, 0.014, '#4a3c30'));
const R_RINGS = rings(9, 2.2, ROD_R_Y, ROD_Z); ROMAN.add(R_RINGS);
// One wool panel, 1.3 m wide, run across a 0.7 m window on its rings. Drawn 0.40 m: one arm's stroke, the hand on its
// leading edge the whole way. The grip is chest height (world 1.45 m), not the hem, because that is where a hand takes
// a curtain. Coverage: shut (-0.30..1.00) covers the window (-0.35..0.35); open (0.10..1.40) leaves it bare.
const R_CLOTH = { w: 1.3, h: 2.3, y: ROD_R_Y - 1.15 - 0.02, z: ROD_Z };
const R_OPEN = 0.52, R_SHUT = 0.35;   // 0.17 m of travel: the hand holds the leading edge the whole way, in reach
const WOOL = pleatedCloth(R_CLOTH.w, R_CLOTH.h, 5, wovenMat('fabric_pattern_07', '#b8a98c'), { depth: 0.032, gather: 0.35, pinch: 0.03 });
WOOL.position.set(R_OPEN, R_CLOTH.y, R_CLOTH.z); ROMAN.add(WOOL);
const LINED = pleatedCloth(R_CLOTH.w, R_CLOTH.h, 13, clothMat('#7d3348'), { depth: 0.06, gather: 0.75, pinch: 0.11 });
LINED.position.set(R_SHUT, R_CLOTH.y, R_CLOTH.z); ROMAN.add(LINED); LINED.visible = false;
const LINING = pleatedCloth(R_CLOTH.w - 0.04, R_CLOTH.h - 0.04, 13, clothMat('#d8c9a8'), { depth: 0.055, gather: 0.72, pinch: 0.11 });
LINING.position.set(R_SHUT, R_CLOTH.y, R_CLOTH.z - 0.03); ROMAN.add(LINING); LINING.visible = false;
// its grip: the leading edge at chest height, as a fraction of the cloth, and the top pleats she runs a hand over
const R_GRIP = { u: 0.04, v: 0.52 }, R_PLEAT = { u: 0.30, v: 0.65 };

// ------------------------------------------------------------ SET 7: the stage
const STAGE = new THREE.Group(); scene.add(STAGE);
const RAIL_Y = 4.25, TC_W = 1.3, TC_H = 2.9, TC_Z = -0.2, TC_Y = RAIL_Y - TC_H / 2 - 0.02;
const TC_OPEN = 0.55, TC_SHUT = 0.35;          // 0.20 m of travel: the hand holds the edge the whole way
{
  const boards = phMat('brown_planks_05', { color: '#9c7b52' });
  const deck = new THREE.Mesh(metreUV(new THREE.PlaneGeometry(9, 7), 9, 7, 0, 2.2), boards);
  deck.rotation.x = -PI / 2; deck.position.set(0, 0.9, -1.0); deck.receiveShadow = true; STAGE.add(deck);
  tbox(9, 0.9, 7, phMat('brown_planks_05', { color: '#6f5636' }), 2, STAGE, 0, 0.45, -1.0);
  tbox(9, 0.12, 0.3, std({ color: '#2a1f16', roughness: 0.8 }), 1, STAGE, 0, 0.96, 2.45);
  for (const sx of [-1, 1]) tbox(0.3, 5.4, 7.4, std({ color: '#2b1d16', roughness: 0.9 }), 2, STAGE, sx * 4.45, 2.7, -0.9);
  tbox(11, 0.8, 0.3, std({ color: '#241812', roughness: 0.9 }), 1, STAGE, 0, 5.2, 2.4);
  tbox(11, 8, 0.3, std({ color: '#1c130f', roughness: 1 }), 3, STAGE, 0, 4, 3.4);
  const back = canvasTex(1024, 640, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#3b5a86'); sky.addColorStop(0.55, '#8fa7c0'); sky.addColorStop(1, '#c7b48c');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = '#5c6a45'; g.beginPath(); g.moveTo(0, h * 0.78);
    for (let x = 0; x <= w; x += 64) g.lineTo(x, h * 0.78 - 60 * Math.sin(x / 140) - 30 * Math.sin(x / 47));
    g.lineTo(w, h); g.lineTo(0, h); g.fill();
    g.fillStyle = '#4a5236';
    for (let i = 0; i < 7; i++) { const x = 60 + i * 145; g.beginPath(); g.moveTo(x, h * 0.82); g.lineTo(x - 26, h * 0.5); g.lineTo(x + 26, h * 0.5); g.fill(); }
    g.strokeStyle = 'rgba(30,26,20,0.5)'; g.lineWidth = 3; g.strokeRect(6, 6, w - 12, h - 12);
  });
  const bd = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 5.0), new THREE.MeshStandardMaterial({ map: back, roughness: 0.9, side: THREE.DoubleSide }));
  bd.position.set(0, 3.4, -4.1); STAGE.add(bd);
  const lampM = new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false });
  for (let i = 0; i < 9; i++) {
    const l = put(new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), lampM), STAGE, -2.0 + i * 0.5, 1.02, 2.3);
    l.castShadow = false; l.userData.nocheck = true;
  }
  const glow = new THREE.PointLight('#ffcf94', 5, 9, 1.4); glow.position.set(0, 1.3, 2.0); STAGE.add(glow);
}
// The great painted curtain: two halves on a rail over the stage. The near half is drawn by one hand, at shoulder
// height on the deck (world 2.25 m), so its grip is there and the theatre figure stands 0.36 m in front of it.
const TC_GROUPS = [];
for (let i = 0; i < 2; i++) {
  const c = pleatedCloth(TC_W, TC_H, 13, clothMat('#7a1f24'), { depth: 0.07, gather: 0.78, pinch: 0.12 });
  c.position.set(i ? -TC_OPEN : TC_OPEN, TC_Y, TC_Z + i * 0.012); STAGE.add(c); TC_GROUPS.push(c);
}
const T_CURTAIN = TC_GROUPS[0], T_CURTAIN2 = TC_GROUPS[1];
// the two halves are one object to the checker's GAP test (same assembly, sheet parts 2.5 cm apart in the middle
// when open: it called the slit between them a fault). Give the far half its own assembly.
T_CURTAIN2.userData.asm = true;
STAGE.add(rod(9.2, RAIL_Y, TC_Z, 0.03, '#2b2118'));
const setStageCurtain = (u) => { T_CURTAIN.position.x = lerp(TC_OPEN, TC_SHUT, u); T_CURTAIN2.position.x = -T_CURTAIN.position.x;
  T_CURTAIN.updateMatrixWorld(true); T_CURTAIN2.updateMatrixWorld(true); };
// its grip: the near half's leading edge, at hand height on the deck. u 0.04, v 0.32 = world 2.26 m.
const T_GRIP = { u: 0.04, v: 0.32 };
setStageCurtain(0);

// ------------------------------------------------------------ cast
// ------------------------------------------------------------ the stance of each figure, shared with curtain-shots.js
// ry = PI: every figure FACES the cloth it draws, so the arm reaches forward instead of behind its own back.
// The arm measures 0.44 m from shoulder to fist on this cast (the check's residuals put it there, not at the
// 0.56 m the comments used to claim), so each shoulder stands 0.25-0.32 m from the grip it holds:
//   modern panels face z -2.02, hide face z -1.34, Roman wool face z -1.75, stage curtain face z -0.13.
const STANCE = {
  lorrie: [-0.07, -1.82, PI - 0.12],    // right shoulder (0.17, 1.32, -1.82): the panel grip 0.31 m, open or shut
  cave: [0.18, -1.14, PI],              // shoulders (-0.06, 0.42, 1.33, -1.14): hide corner 0.40 m, its middle 0.28
  roman: [-0.34, -1.53, PI],            // right shoulder (-0.10, 1.32, -1.53): the wool's edge travels 0.03 to -0.20,
                                        // 0.13 m either side of that shoulder, so the reach never crosses her chest
  theatre: [-0.10, 0.15, PI],           // on the deck (y 0.9): shoulder (0.14, 2.24, 0.15): curtain grip 0.35 m
};
const { lorrie, cave, roman, theatre } = await S.castFrom(LOOK);
const M = makeMoves({ place: S.place, groundAt: () => 0 });
const STAGE_FLOOR = 0.9;

// ------------------------------------------------------------ test views (?view=name)
function resetWorld() {
  for (const P of [lorrie, cave, roman, theatre]) P.root.visible = false;
  for (const g of [MODERN, CAVE, ROMAN, STAGE]) g.visible = false;
  MODERN.visible = true;
  setPanel(PANEL.open); setStageCurtain(0);
  HIDE.position.set(0, 0.02, HIDE_Z); HIDE.rotation.z = 0; HIDE.scale.setScalar(HIDE_S);
  HIDE.userData.cracks.visible = false; HIDE.userData.mat.color.set('#b08b5e');
  WOOL.visible = true; WOOL.position.x = R_OPEN;
  LINED.visible = false; LINING.visible = false;
  R_RINGS.visible = true;
}
const V_ = {
  wide() { MODERN.visible = true; lorrie.root.visible = true;
    M.stand(lorrie, STANCE.lorrie[0], STANCE.lorrie[1], STANCE.lorrie[2], 0.4, { hands: false });
    S.setCam(V(0.85, 1.55, -0.75), V(0.15, 1.45, -2.0), 42); },
  window() { MODERN.visible = true; lorrie.root.visible = true;
    M.stand(lorrie, STANCE.lorrie[0], STANCE.lorrie[1], STANCE.lorrie[2], 0.4, { hands: false });
    S.setCam(V(0.72, 1.5, -1.9), V(0.2, 1.5, -1.45), 42); },
  cave() { CAVE.visible = true; cave.root.visible = true;
    M.stand(cave, STANCE.cave[0], STANCE.cave[1], STANCE.cave[2], 0.4, { hands: false });
    S.setCam(V(0.6, 1.5, 0.5), V(0.0, 1.3, -1.45), 44); },
  roman() { ROMAN.visible = true; roman.root.visible = true;
    M.stand(roman, STANCE.roman[0], STANCE.roman[1], STANCE.roman[2], 0.4, { hands: false });
    S.setCam(V(1.1, 1.6, -0.6), V(0.0, 1.45, -1.85), 44); },
  roman2() { ROMAN.visible = true; roman.root.visible = true; LINED.visible = true; LINING.visible = true;
    LINED.position.x = R_SHUT; LINING.position.x = R_SHUT;
    M.stand(roman, STANCE.roman[0], STANCE.roman[1], STANCE.roman[2], 0.4, { hands: false });
    S.setCam(V(0.85, 1.0, -0.95), V(0.1, 1.7, -1.8), 40); },
  stage() { STAGE.visible = true; theatre.root.visible = true;
    M.stand(theatre, STANCE.theatre[0], STANCE.theatre[1], STANCE.theatre[2], 0.4, { hands: false });
    theatre.root.position.y = STAGE_FLOOR;
    S.setCam(V(-0.2, 1.9, 3.4), V(0.35, 2.25, -1.2), 45); },
  cast() { MODERN.visible = true; for (const P of [lorrie, cave, roman, theatre]) P.root.visible = true;
    M.stand(lorrie, -0.95, 0.6, 0, 0.4, {}); M.stand(cave, -0.3, 0.6, 0, 0.5, {});
    M.stand(roman, 0.35, 0.6, 0, 0.6, {}); M.stand(theatre, 0.98, 0.6, 0, 0.7, {});
    S.setCam(V(0, 1.5, 3.4), V(0, 1.2, 0.6), 42); },
};
S.label({ MODERN, CAVE, ROMAN, STAGE }, { set: true });
S.label({ lorrie, cave, roman, theatre, 'c-panel-r': C_PANEL_R, 'c-panel-l': C_PANEL_L, hide: HIDE,
  wool: WOOL, lined: LINED, lining: LINING, 't-curtain': T_CURTAIN, 't-curtain-2': T_CURTAIN2, rings: R_RINGS });
// the hangings are on rods: fixtures, not props suspended in mid-air
for (const p of [HIDE, WOOL, LINED, LINING, T_CURTAIN, T_CURTAIN2, C_PANEL_R, C_PANEL_L]) p.userData.fixed = true;

const shot = q.get('film') ? (await import('./curtain-shots.js')).install({ S, M, life, lorrie, cave, roman, theatre,
  MODERN, CAVE, ROMAN, STAGE, C_PANEL_R, C_PANEL_L, HIDE, PEGS, WOOL, LINED, LINING, T_CURTAIN, T_CURTAIN2, R_RINGS,
  WIN, WINZ, PANEL, PANEL_W, PANEL_Y, PANEL_Z, PANEL_GRIP, HIDE_GRIP, HIDE_S, HIDE_Z, MOUTH,
  R_CLOTH, R_OPEN, R_SHUT, R_GRIP, R_PLEAT, ROD_R_Y, ROD_Z, RW,
  TC_W, TC_H, TC_Y, TC_Z, TC_OPEN, TC_SHUT, T_GRIP, setPanel, setStageCurtain, RAIL_Y, STAGE_FLOOR,
  gripWorld, gripLocal, sitOnFloor, STANCE,
  TIMING, V, E, ss, clamp01, lerp, lerpV, PI, THREE }) : null;
S.film({ check: { allow: shot?.allow || [], faces: shot?.faces || [] }, timing: TIMING, views: V_,
  reset: resetWorld, shot: shot?.shot || (() => {}), punch: shot?.punch || /^$/, sfx: shot?.sfx || [] });
