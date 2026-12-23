// "How you invented the high heel" for LorrieEX.
// The world: a gallery of footwear history with Lorrie as the guide, plus two dramatised
// reenactment figures. Every shot is in high-heels-shots.js, keyed to the word clock.
// high-heels.html?view=<name> test stills;  high-heels.html?film=1 + window.renderAt(t) renders the Short at t.
import * as THREE from 'three';
import { makeStage, V, E, ss, clamp01, lerp, lerpV } from './stage.js';
import { makeMoves } from './moves.js';
import * as life from './life.js';
import { phMat, std, tbox, rbox, cyl, windowAt } from './street.js';
import { attach } from './rig.js';
import { dressTo } from './wardrobe.js';
import { TIMING } from '../shorts/high-heels/timing.js';
import LOOK from '../shorts/high-heels/look.js';

const QP = new URLSearchParams(location.search);
const S = await makeStage({ sun: QP.get('sun') ? QP.get('sun').split(',').map(Number) : LOOK.sun, grade: QP.get('grade') || LOOK.grade });
const { scene, q } = S;
const PI = Math.PI;
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const shadowAll = (g) => { g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };

// ------------------------------------------------------------ the gallery: stone floor, plaster walls, high windows
const room = new THREE.Group(); scene.add(room);
{
  const stone = phMat('long_white_tiles', { color: '#cfd2cf' });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 16), stone);
  floor.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * 14 / 3; });
  floor.rotation.x = -PI / 2; floor.receiveShadow = true; room.add(floor);

  const plaster = phMat('grey_plaster', { color: '#e6e4dd' });
  tbox(14, 5.2, 0.22, plaster, 3, room, 0, 2.6, -3.4);                       // back wall
  tbox(0.22, 5.2, 7.0, plaster, 3, room, -3.6, 2.6, 0);                      // left wall
  tbox(0.22, 5.2, 7.0, plaster, 3, room, 3.6, 2.6, 0);                       // right wall
  for (const x of [-2.3, 0, 2.3]) windowAt(room, x, 1.5, -3.28, 1.5, 2.6, {});   // the daylight that gives the look
  tbox(14, 0.14, 0.05, std({ color: '#dcd9d1', roughness: 0.6 }), 3, room, 0, 0.07, -3.28);   // skirting
  tbox(14, 0.06, 0.04, std({ color: '#dcd9d1', roughness: 0.6 }), 3, room, 0, 3.3, -3.28);    // picture rail

  // period labels, like the wall cards beside a museum case
  [['PERSIA', '10th century'], ['EUROPE', '17th century'], ['THE SPLIT', '18th century']].forEach(([big, small], i) => {
    const tex = canvasTex(512, 256, (g, w, h) => {
      g.fillStyle = '#efece4'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#2c2b28'; g.font = 'bold 54px Helvetica'; g.textAlign = 'center'; g.fillText(big, w / 2, h * 0.45);
      g.font = '38px Helvetica'; g.fillStyle = '#6b6862'; g.fillText(small, w / 2, h * 0.74);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.31), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    m.position.set([-2.3, 0, 2.3][i], 1.95, -3.26); room.add(m);
  });
}

// ------------------------------------------------------------ the plinths
const CASE_TOP = 0.72;
const PLINTH = [];
function plinth(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); room.add(g);
  rbox(0.66, CASE_TOP, 0.66, 0.01, std({ color: '#d8d5cd', roughness: 0.55 }), g, 0, CASE_TOP / 2, 0);
  rbox(0.72, 0.03, 0.72, 0.01, std({ color: '#b8b5ad', roughness: 0.4 }), g, 0, CASE_TOP + 0.015, 0);
  const glass = new THREE.MeshPhysicalMaterial({ color: '#cddbe6', roughness: 0.04, metalness: 0,
    transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), glass); top.rotation.x = -PI / 2; top.position.y = CASE_TOP + 0.6; g.add(top);
  for (const [xx, zz] of [[-0.35, -0.35], [0.35, -0.35], [0.35, 0.35], [-0.35, 0.35]])
    tbox(0.012, 0.6, 0.012, std({ color: '#9aa0a4', metalness: 0.8, roughness: 0.35 }), 1, g, xx, CASE_TOP + 0.3, zz);
  PLINTH.push(g); return g;
}
plinth(-1.5, -1.25); plinth(0, -1.25); plinth(1.5, -1.25);
const PLACE = { boot: V(-1.5, CASE_TOP + 0.03, -1.25), court: V(0, CASE_TOP + 0.03, -1.25), shoe: V(1.5, CASE_TOP + 0.03, -1.25) };

// ------------------------------------------------------------ the shoes
// Each shoe is built toe toward +z, up +y, sole on its own y = 0, so a plinth top is its floor.
const leather = (c, o = {}) => std({ color: c, roughness: 0.42, metalness: 0.02, ...o });
// a sole outline in the XZ plane: narrow at the heel, wide at the ball, rounded at the toe
function footShape(L = 0.26, W = 0.095, toeW = 1.0) {
  const s = new THREE.Shape(), hw = W / 2, hb = hw * toeW;
  s.moveTo(-hw * 0.55, -L * 0.5);
  s.bezierCurveTo(-hw, -L * 0.3, -hw, -L * 0.05, -hw * 0.95, L * 0.06);
  s.bezierCurveTo(-hb, L * 0.3, -hb * 0.8, L * 0.44, 0, L * 0.5);
  s.bezierCurveTo(hb * 0.8, L * 0.44, hb, L * 0.3, hw * 0.95, L * 0.06);
  s.bezierCurveTo(hw, -L * 0.05, hw, -L * 0.3, hw * 0.55, -L * 0.5);
  s.bezierCurveTo(hw * 0.3, -L * 0.54, -hw * 0.3, -L * 0.54, -hw * 0.55, -L * 0.5);
  return s;
}
function slab(shape, thick, mat) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 20 });
  g.rotateX(-PI / 2); g.translate(0, thick, 0);        // the shape's +y becomes -z, so the toe points at +z
  return shadowAll(new THREE.Mesh(g, mat));
}
// a heel under the back of the shoe: taper 1 = a straight block, 0.2 = a stiletto
function heel(h, taper, mat, back = -0.075, fore = 0.03) {
  const th = Math.max(0.008, taper * 0.055);
  const g = new THREE.Mesh(new THREE.CylinderGeometry(th * 0.5, th, h, 14), mat);
  g.position.set(0, h / 2, back + fore / 2);
  g.scale.set(1.25, 1, 1.05); g.castShadow = true; return g;
}
// the upper: a closed domed shell over the foot (a lathe whose profile starts and ends on its own axis,
// so the surface is sealed all the way round: a half-sphere leaves an open rim you can see through),
// plus a boot's shaft round the calf with its mouth capped
function upper(L, W, H, mat, o = {}) {
  const g = new THREE.Group();
  // profile: sole rim -> up the side -> shoulder -> closed over the top, ending on the axis
  const prof = [[0, 0.002], [0.94, 0.002], [1.0, 0.3], [0.86, 0.72], [0.45, 0.95], [0, 1.0]]
    .map(([r, y]) => new THREE.Vector2(r, y * (H + 0.004)));
  const shell = new THREE.Mesh(new THREE.LatheGeometry(prof, 28), mat);
  shell.scale.set(W * 0.52, 1, L * 0.4); shell.position.set(0, 0.008, L * 0.06); shell.castShadow = true; g.add(shell);
  if (o.shaft) {
    // a plain cylinder is open at both ends: a rolled rim and a disc close the top
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.078, o.shaft, 20), mat);
    sh.position.set(0, 0.05 + o.shaft / 2, -L * 0.06); sh.castShadow = true; g.add(sh);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.009, 8, 24), mat);
    band.rotation.x = PI / 2; band.position.set(0, 0.05 + o.shaft, -L * 0.06); g.add(band);
    const mouth = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.012, 22),
      std({ color: '#2a2b2f', roughness: 0.95 }));
    mouth.position.set(0, 0.05 + o.shaft - 0.004, -L * 0.06); g.add(mouth);
  }
  return g;
}
function ridingBoot() {
  const g = new THREE.Group(); const m = leather('#4a3227', { roughness: 0.6 }), dark = std({ color: '#2c2620', roughness: 0.8 });
  g.add(slab(footShape(0.27, 0.098), 0.014, dark));
  g.add(heel(0.042, 1.0, dark, -0.085, 0.04));
  g.add(upper(0.27, 0.098, 0.075, m, { shaft: 0.19 }));
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.006, 8, 24), leather('#6d5240'));
  strap.rotation.x = PI / 2; strap.scale.set(1, 0.94, 1); strap.position.set(0, 0.135, -0.017); g.add(strap);
  rbox(0.016, 0.012, 0.004, 0.001, std({ color: '#b9a06a', metalness: 0.9, roughness: 0.3 }), g, 0.062, 0.135, -0.017);
  g.userData.grip = V(0, 0.05, -0.085);         // the heel: where a hand closes on it
  return shadowAll(g);
}
function courtShoe() {
  const g = new THREE.Group();
  g.add(slab(footShape(0.25, 0.086, 1.12), 0.012, std({ color: '#241b30', roughness: 0.7 })));
  g.add(heel(0.062, 0.72, std({ color: '#8d1f24', roughness: 0.38 }), -0.078, 0.05));       // the red heel
  g.add(upper(0.25, 0.086, 0.058, leather('#3a2c50', { roughness: 0.5 })));
  const bow = new THREE.Mesh(new THREE.TorusKnotGeometry(0.016, 0.007, 40, 6, 2, 3), leather('#c8b06a', { metalness: 0.5, roughness: 0.4 }));
  bow.position.set(0, 0.036, 0.085); bow.rotation.set(0.3, 0, 0); g.add(bow);
  g.userData.grip = V(0, 0.035, -0.075);
  return shadowAll(g);
}
function stiletto() {
  const g = new THREE.Group(); const m = leather('#191a1e', { roughness: 0.28, metalness: 0.05 }), dark = std({ color: '#101012', roughness: 0.45 });
  g.add(slab(footShape(0.255, 0.078, 0.78), 0.011, dark));
  g.add(heel(0.105, 0.22, dark, -0.082, 0.012));                                           // the stiletto
  g.add(upper(0.255, 0.078, 0.05, m));
  const sole = new THREE.Mesh(new THREE.PlaneGeometry(0.018, 0.09), std({ color: '#8d1f24', roughness: 0.5 }));
  sole.rotation.x = -PI / 2; sole.position.set(0.003, 0.0115, -0.076); g.add(sole);
  g.userData.grip = V(0, 0.05, -0.08);
  return shadowAll(g);
}
function flatShoe() {
  const g = new THREE.Group(); const dark = std({ color: '#1b1b1f', roughness: 0.8 });
  g.add(slab(footShape(0.3, 0.108, 1.2), 0.02, dark));
  g.add(heel(0.016, 1.4, dark, -0.095, 0.05));
  g.add(upper(0.3, 0.108, 0.05, leather('#2b2b30', { roughness: 0.55 })));
  g.userData.grip = V(0, 0.01, -0.09);
  return shadowAll(g);
}
const BOOT = ridingBoot(), COURT = courtShoe(), STILETTO = stiletto();
for (const [o, p] of [[BOOT, PLACE.boot], [COURT, PLACE.court], [STILETTO, PLACE.shoe]]) {
  scene.add(o); o.position.copy(p); o.rotation.y = 0.35;
}
const HOME = new Map([[BOOT, { p: PLACE.boot.clone(), ry: 0.35 }], [COURT, { p: PLACE.court.clone(), ry: 0.35 }], [STILETTO, { p: PLACE.shoe.clone(), ry: 0.35 }]]);

// the two-sided display Lorrie turns on "the fashion split"
const BOARD = new THREE.Group(); scene.add(BOARD); BOARD.visible = false;
{
  tbox(0.9, 1.0, 0.05, phMat('kitchen_wood', { color: '#c8b393' }), 1, BOARD, 0, 1.1, 0);
  const FLAT = flatShoe(); FLAT.rotation.y = PI / 2; FLAT.position.set(0, 0.62, -0.06); BOARD.add(FLAT);
  const TALL = stiletto(); TALL.rotation.y = -PI / 2; TALL.position.set(0, 0.62, 0.06); BOARD.add(TALL);
}
// the stirrup the rider's boot goes into
const STIRRUP = new THREE.Group(); scene.add(STIRRUP); STIRRUP.visible = false;
{
  const iron = std({ color: '#6f6a63', metalness: 0.9, roughness: 0.42 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.008, 8, 26), iron); ring.scale.set(1, 1.15, 0.35); STIRRUP.add(ring);
  const tread = cyl(0.084, 0.084, 0.012, iron, STIRRUP, 0, -0.085, 0);
  cyl(0.009, 0.009, 0.13, iron, STIRRUP, 0, 0.115, 0);
  tbox(0.05, 0.26, 0.008, std({ color: '#4a3227', roughness: 0.7 }), 1, STIRRUP, 0, 0.27, 0);
  STIRRUP.userData.tread = tread;
  shadowAll(STIRRUP);
}

// ------------------------------------------------------------ cast
const CASTED = await S.castFrom(LOOK);
const { lorrie, rider, court } = CASTED;
// her clothes: the look file says what each woman wears, and wardrobe.js builds it on her own measurements, so
// the same skirt fits a 1.62 m woman and a 1.72 m one
for (const [role, P] of Object.entries(CASTED)) {
  const spec = LOOK.cast?.[role]?.outfit;
  if (spec) dressTo(P, spec);
}
const M = makeMoves({ place: S.place, groundAt: () => 0 });

// ------------------------------------------------------------ test views (?view=name)
function resetWorld() {
  for (const [o, h] of HOME) { o.visible = true; o.position.copy(h.p); o.rotation.set(0, h.ry, 0); }
  BOARD.visible = STIRRUP.visible = false; BOARD.rotation.set(0, 0, 0); BOARD.position.set(0, 0, 0);
  for (const P of [lorrie, rider, court]) P.root.visible = false;
}
const VIEWS = {
  wide() { lorrie.root.visible = true; M.stand(lorrie, 0.15, 1.15, PI, 0.6, { hands: false });
    life.armsIdle(lorrie, 0.6, { hands: 'crossed' }); S.setCam(V(0.2, 1.55, 4.4), V(0.1, 1.15, -1.2), 46); },
  shoes() { S.setCam(V(0.1, 0.98, 1.5), V(0.1, 0.8, -1.25), 42); },
  boot() { S.setCam(V(-1.05, 0.95, -0.45), V(-1.5, 0.82, -1.25), 40); },
  court() { S.setCam(V(0.45, 0.95, -0.45), V(0, 0.82, -1.25), 40); },
  heel() { S.setCam(V(1.78, 0.9, -0.75), V(1.52, 0.8, -1.2), 36); },
  rider() { rider.root.visible = true; STIRRUP.visible = true; STIRRUP.position.set(0, 0.58, -0.4);
    M.stand(rider, 0, -1.05, 0, 0.5, { hands: false }); life.armsIdle(rider, 0.5, { hands: 'down' });
    S.setCam(V(0.55, 1.35, 0.9), V(0, 0.95, -0.7), 44); },
  cast() { lorrie.root.visible = rider.root.visible = court.root.visible = true;
    M.stand(lorrie, -0.62, 1.0, PI, 0.5); M.stand(rider, 0.15, 1.0, PI, 0.4); M.stand(court, 0.92, 1.0, PI, 0.6);
    S.setCam(V(0.15, 1.55, 3.6), V(0.15, 1.2, 1.0), 42); },
};

// names for the checker's report
S.label({ room }, { set: true });
for (const o of PLINTH) o.userData.fixed = true;
S.label({ lorrie, rider, court, boot: BOOT, 'court-shoe': COURT, stiletto: STILETTO, board: BOARD, stirrup: STIRRUP });
const shot = q.get('film') ? (await import('./high-heels-shots.js')).install({ S, M, life, lorrie, rider, court,
  BOOT, COURT, STILETTO, BOARD, STIRRUP, HOME, PLACE, TIMING, V, E, ss, clamp01, lerp, lerpV, PI, THREE, attach }) : null;
S.film({ check: { allow: shot?.allow || [], faces: shot?.faces || [] }, timing: TIMING, views: VIEWS,
  reset: resetWorld, shot: shot?.shot || (() => {}), punch: shot?.punch || /^$/, sfx: shot?.sfx || [] });
