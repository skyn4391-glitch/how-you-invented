// Kit test bench: try a kit piece on its own before it goes in a Short (and the kit's own regression stills).
//   lab.html?view=probe            (no picture: window.__probe holds face bone positions, for working out the face kit)
import * as THREE from 'three';
import { makeStage, V } from './stage.js';
import { makeMoves } from './moves.js';
import * as life from './life.js';
import { face, EXPR } from './face.js';
import { loadMotions, retarget } from './motion.js';
import * as TOOLS from './tools.js';
import { makeFX } from './fx.js';
const S = await makeStage({ grade: 'sunny' });
const { scene, q } = S;
const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: '#9cae7c', roughness: 0.95 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground); S.label({ ground }, { set: true });
const you = await S.person('youx', { height: 1.8, hair: S.HAIR.ginger });
const M = makeMoves(S);
const T = () => +(q.get('t') || 0);
const lbl = (s) => { document.getElementById('lbl').textContent = s; };
const MO = /clip/.test(q.get('view') || '') ? await loadMotions() : null, mo = MO && retarget(you, MO);
if (MO) window.__clips = MO.names.map((n) => [n, +MO.dur(n).toFixed(2)]);
const HAM = TOOLS.hammer(); scene.add(HAM); HAM.visible = false; S.label({ HAMMER: HAM });
const FX = makeFX(S), KINDQ = q.get('kind') || 'sawdust';
if (q.get('view') === 'fx') {
  const block = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshStandardMaterial({ color: '#8a6a4a', roughness: 0.7 }));
  block.position.set(0, 0.25, 0); block.castShadow = block.receiveShadow = true; scene.add(block);
  const src = { sawdust: [V(0.15, 0.5, 0.1), V(0.3, 0.6, 0.5), 1], splinters: [V(0, 0.5, 0), V(0, 1, 0.2)], sparks: [V(0.2, 0.5, 0.2), V(0.3, 0.8, 0.6)],
    dust: [V(0.35, 0.02, 0.75), V(0, 1, 0)], splash: [V(0.35, 0.02, 0.75), V(0, 1, 0)], smoke: [V(0, 0.5, 0), V(0, 1, 0), 3], steam: [V(0, 0.5, 0), V(0, 1, 0), 2], sparkle: [V(0, 0.62, 0), V(0, 1, 0)] }[KINDQ];
  FX.add(KINDQ, { t0: 0, t1: src[2], at: src[0], dir: src[1] });
}
if (q.get('view') === 'holes') {
  // a bad tub (flat panels flared apart, one-sided, open) and a good one (one lathe shell, DoubleSide, closed floor)
  const mkTub = (bad, x) => { const g = new THREE.Group(); g.position.set(x, 0, 0); scene.add(g); S.label({ [bad ? 'BADTUB' : 'GOODTUB']: g });
    const m = new THREE.MeshStandardMaterial({ color: '#a9b0b6', metalness: 0.8, roughness: 0.4, side: bad ? THREE.FrontSide : THREE.DoubleSide });
    if (bad) { const NP = 12; for (let i = 0; i < NP; i++) { const a = (i + 0.5) / NP * Math.PI * 2, h = new THREE.Group(); h.position.set(Math.cos(a) * 0.4, 0, Math.sin(a) * 0.3); h.rotation.y = Math.PI / 2 - a; g.add(h);
        const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.45), m); pl.position.y = 0.22; pl.rotation.x = -0.25; h.add(pl); }
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 20, 1, true), m); c.position.set(0.15, 0.15, 0.55); g.add(c); }
    else { const pts = [V(0.001, 0, 0), V(0.38, 0, 0), V(0.42, 0.05, 0), V(0.45, 0.45, 0), V(0.47, 0.46, 0)]; const sh = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), m); sh.scale.set(1, 1, 0.75); g.add(sh); }
    return g; };
  mkTub(true, -0.5); mkTub(false, 0.55);
}
let TUBG = null;
if (q.get('view') === 'tubsit') { TUBG = new THREE.Group(); scene.add(TUBG); const m = new THREE.MeshStandardMaterial({ color: '#eeeeea', roughness: 0.3 });
  for (const [w, h, d, x, y, z] of [[1.5, 0.06, 0.7, 0.35, 0.03, 0], [1.5, 0.5, 0.05, 0.35, 0.25, 0.33], [1.5, 0.5, 0.05, 0.35, 0.25, -0.33], [0.05, 0.5, 0.7, -0.38, 0.25, 0], [0.05, 0.5, 0.7, 1.08, 0.25, 0]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; TUBG.add(b); } S.label({ TUB: TUBG }); }
const M2 = makeMoves(S);
const views = {
  thumbstand() { S.place(you, 0, 0, 0, 0); you.plant(); life.gesture(you, 1, 'thumbs', 0.5, { hold: 5 });
    { const a = you.wp('finger1-2.R'), b = you.wp('finger1-3.R'); window.__thumbUp = +b.sub(a).normalize().y.toFixed(2); }
    S.setCam(V(-0.05, 1.45, 1.25), V(-0.2, 1.32, 0.3), 40); lbl('standing: thumb up'); },   // close on the right hand, his face above it
  // lab.html?view=tubsit : sitting up in a tub (knees must bend UP, not down through the floor), thumbs up to the lens
  tubsit() {
    const hip = V(-0.05, 0.2, 0), head = hip.clone().add(V(-0.22, 0.62, 0)), up = V(0.95, 0.33, 0).normalize();
    M2.lieAt(you, hip, head, up, [V(0.55, 0.11, 0.12), V(0.55, 0.11, -0.12)]);
    const cam = V(0.9, 1.5, 1.8); life.gesture(you, 1, 'thumbs', 0.5, { at: cam, hold: 5 });
    S.setCam(cam, V(0.15, 0.45, 0), 40); lbl('sitting up in a tub: knees up, thumb up');
  },
  // lab.html?view=thumbslie : lying on his back on the ground, thumbs up toward the lens
  thumbslie() {
    M2.lieAt(you, V(0, 0.1, 0), V(-0.6, 0.12, 0), V(0, 1, 0), [V(0.85, 0.07, 0.12), V(0.85, 0.07, -0.12)]);
    const cam = V(1.6, 1.7, 1.4); life.gesture(you, 1, 'thumbs', 0.5, { at: cam, hold: 5 });
    { const a = you.wp('finger1-2.R'), b = you.wp('finger1-3.R'); window.__thumbUp = +b.sub(a).normalize().y.toFixed(2); }
    S.setCam(cam, V(-0.15, 0.25, 0), 44); lbl('lying down: thumb up at the lens');
  },
  holes() { S.setCam(V(0, 2.2, 3.6), V(0, 0.2, 0.1), 40); lbl('left: bad tub   right: good tub'); },
  // lab.html?view=fx&kind=sparks&t=0.2 : one effect by a wooden block, at time t after it starts
  fx() { FX.update(T()); const low = /dust|splash|splinters/.test(KINDQ); S.setCam(V(1.4, 1.1, 2.2), low ? V(0.3, 0.25, 0.5) : V(0.15, 0.5, 0.15), 40); lbl(KINDQ + '  t=' + T()); },
  // lab.html?view=tool (&bad=1 holds it upside down): a raised hammer, for the TOOL check
  tool() {
    S.place(you, 0, 0, 0, 0); you.plant();
    const sh = you.wp('upperarm01.R');
    you.reachTo('R', sh.clone().add(V(-0.12, 0.1, 0.38)), { part: 'fist', dir: V(0, 0.4, 1), palm: V(1, 0, 0) });
    const h = HAM.userData.hold; you.hold('R', HAM, q.get('bad') ? { ...h, bar: h.bar.clone().negate() } : h);
    { const hf = you.handFrame('R'), th = you.wp('finger1-3.R').sub(hf.W).normalize(); window.__thumbDotA = +th.dot(hf.A).toFixed(2); }
    S.setCam(V(1.3, 1.6, 1.6), V(-0.1, 1.45, 0.2), 38); lbl(q.get('bad') ? 'tool: held upside down' : 'tool: held right');
  },
  // lab.html?view=clip&clip=Walk_Loop&t=0.5 : our person playing a mocap clip at time t (window.__clips lists them all)
  clip() {
    S.place(you, 0, 0, 0, 0.5); const n = q.get('clip') || 'Idle_Loop'; mo.play(n, T()); you.root.updateMatrixWorld(true);
    const h = you.wp('spine03'); S.setCam(h.clone().add(V(0.9, 0.4, 3.6)), h.clone().add(V(0, -0.1, 0)), 34); lbl(n + '  t=' + T());
  },
  // lab.html?view=face&face=pain : a head close-up with one expression (face=none: rest)
  face() {
    S.place(you, 0, 0, 0, 0); you.look(you.wp('head').add(V(0, 0, 2)), 1); const f = q.get('face') || 'none';
    if (f !== 'none') face(you, f, +(q.get('amt') || 1), { t: T() });
    const h = you.wp('head'); S.setCam(h.clone().add(V(0.1, 0.03, 0.95)), h.clone().add(V(0, 0.0, 0.06)), 24); lbl(f);
  },
  probe() {
    S.place(you, 0, 0, 0, 0); you.root.updateMatrixWorld(true);
    const head = you.b('head'), out = {};
    for (const n of Object.keys(you.bone)) { if (!/oris|risorius|levator|oculi|temporalis|special|orbicularis|jaw|eye\.|tongue00/.test(n) || /[LR]$/.test(n) && !n.includes('.')) continue;
      const p = head.worldToLocal(you.wp(n)); out[n] = [p.x, p.y, p.z].map((v) => +(v / you.scale * 100).toFixed(1)); }
    // what each face bone MOVES: the centre and count of the skin vertices it carries most (weight > 0.4), head space cm
    const body = you.meshes.find((m) => /base|body/.test(m.name) && m.isSkinnedMesh), si = body.geometry.attributes.skinIndex, sw = body.geometry.attributes.skinWeight, bones = body.skeleton.bones;
    const acc = {}, v = new THREE.Vector3();
    for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w < 0.4) continue; const n = bones[si.getComponent(i, k)].name;
      if (!/oris|risorius|levator|oculi|temporalis|special|orbicularis|jaw/.test(n)) continue;
      body.getVertexPosition(i, v); body.localToWorld(v); const l = head.worldToLocal(v.clone()).divideScalar(you.scale / 100);
      const a = acc[n] || (acc[n] = { n: 0, x: 0, y: 0, z: 0, x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 }); a.n++; a.x += l.x; a.y += l.y; a.z += l.z;
      a.x0 = Math.min(a.x0, l.x); a.x1 = Math.max(a.x1, l.x); a.y0 = Math.min(a.y0, l.y); a.y1 = Math.max(a.y1, l.y); }
    for (const [n, a] of Object.entries(acc)) out['SKIN ' + n] = [a.n, a.x / a.n, a.y / a.n, a.z / a.n, a.x0, a.x1, a.y0, a.y1].map((x) => +x.toFixed(1));
    window.__probe = out; S.setCam(V(0, 1.7, 1), V(0, 1.7, 0), 30);
  },
};
S.film({ timing: { lines: [], duration: 1 }, views, shot: (t) => (views[q.get('view') || 'probe'])(t) });
