import { restScale } from './wear.js';
// moves.js: whole-body poses for the MakeHuman cast, built on rig.js. Every function is a pure function of its inputs,
// called inside a shot after nothing else has posed that person this frame.
//   stand(P, x, z, ry, t, o)            standing, alive (life.idle), arms idle unless o.hands === false
//   walk(P, path, s, o)                 planted-feet walk/run along pathP([[x, z], ...]) at distance s (m)
//   lieAt(P, hip, head, up, feet, o)    lying: hips at `hip`, head toward `head`, chest facing `up`, ankles at feet [L, R]
//   sitAt(P, seat, ry, feet, o)         sitting: hips on `seat`, facing ry, ankles at feet [L, R]
//   settle(P, ground, o)                lift a lying body so its lowest point rests on the ground (call last)
//   bend(P, a)                          bend forward at the waist (a in radians)
import * as THREE from 'three';
import * as life from './life.js';
import { V, E, lerp, lerpV } from './stage.js';

export function makeMoves({ place, groundAt = () => 0 }) {
  const PI = Math.PI;
  const stand = (P, x, z, ry, t, o = {}) => {
    place(P, x, groundAt(x, z), z, ry);
    life.idle(P, t, { k: o.k ?? 0, energy: o.energy ?? 0.9, glance: o.glance ?? true, blink: o.blink });
    if (o.hands !== false) life.armsIdle(P, t, { k: o.k ?? 0, energy: o.energy ?? 0.9, hands: o.hands || 'down' });
  };
  const bend = (P, a) => { P.rot('spine03', [1, 0, 0], a * 0.45); P.rot('spine05', [1, 0, 0], a * 0.35); P.rot('neck01', [1, 0, 0], -a * 0.3); };

  // a path over the ground: at(s) -> { p, dir }
  function pathP(pts) {
    const P = pts.map(([x, z]) => V(x, 0, z)), seg = []; let Ls = 0;
    for (let i = 0; i < P.length - 1; i++) { const l = P[i].distanceTo(P[i + 1]); seg.push({ a: P[i], b: P[i + 1], l, s0: Ls }); Ls += l; }
    const at = (s) => { const sc = Math.max(0, Math.min(Ls - 1e-4, s)); const g = seg.find((g2) => sc < g2.s0 + g2.l) || seg[seg.length - 1];
      const dir = g.b.clone().sub(g.a).normalize(), p = lerpV(g.a, g.b, (sc - g.s0) / g.l); if (s > Ls) p.addScaledVector(dir, s - Ls); if (s < 0) p.addScaledVector(dir, s);
      p.y = groundAt(p.x, p.z); return { p, dir }; };
    return { L: Ls, at };
  }
  function walk(P, pth, s, o = {}) {
    const Ls = o.stride ?? 0.34, lift = o.lift ?? 0.08, side = o.side ?? 0.1;
    const here = pth.at(s), ahead = pth.at(s + 0.35).dir, behind = pth.at(s - 0.2).dir, Fs = lerpV(behind, ahead, 0.6).normalize();
    const u = s / (2 * Ls), bob = (o.bob ?? 0.018) * Math.cos(u * 4 * PI);
    place(P, 0, 0, 0, Math.atan2(Fs.x, Fs.z)); P.root.position.copy(here.p).add(V(0, -0.035 + bob, 0)); P.root.updateMatrixWorld(true);
    const Lw = V(0, 1, 0).cross(Fs).normalize();
    for (const [sd, off] of [['L', 0], ['R', 0.5]]) {
      const uu = u - off, n = Math.floor(uu), f = uu - n, plant = (m) => (m + off + 0.25) * 2 * Ls, duty = o.duty ?? 0.5;
      let d, h = 0, pitch = 0; const k = sd === 'L' ? 1 : -1;
      if (f < duty) d = plant(n);
      else { const g = E.sio((f - duty) / (1 - duty)); d = lerp(plant(n), plant(n + 1), g); h = lift * Math.sin(PI * g); pitch = 0.35 * Math.sin(PI * g) - 0.15 * g; }
      const q2 = pth.at(d), fp = q2.p.clone().add(V(0, h, 0)).addScaledVector(Lw, k * side);
      P.leg(sd, fp.clone().add(V(0, 0.07 * P.scale, 0)), P.kneePole(sd, 0.7)); P.foot(sd, pitch, Fs);
    }
    const sw = Math.sin(u * 2 * PI);
    if (!o.noArms) { P.armsDown(0.15); P.rot('upperarm01.L', [1, 0, 0], 0.22 * sw); P.rot('upperarm01.R', [1, 0, 0], -0.22 * sw); }
    P.rot('spine03', [0, 1, 0], 0.06 * sw);
    return { F: Fs, Lw };
  }

  // the hip point (between the thigh joints) relative to the root, in world space, for the current root transform
  const hipOf = (P) => P.wp('upperleg01.L').lerp(P.wp('upperleg01.R'), 0.5);
  const orient = (P, yAxis, zAxis) => {
    const Y = yAxis.clone().normalize(), Z = zAxis.clone().addScaledVector(Y, -zAxis.dot(Y)).normalize(), X = Y.clone().cross(Z);
    P.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); P.root.updateMatrixWorld(true);
  };
  const moveHipTo = (P, hip) => { const d = hip.clone().sub(hipOf(P)); P.root.position.add(d); P.root.updateMatrixWorld(true); };
  // lying: the torso runs from `hip` toward `head`, the chest faces `up`, the ankles go to feet [L, R] (knees bend toward `up`)
  function lieAt(P, hip, head, up, feet = null, o = {}) {
    P.reset(); P.root.visible = true; restScale(P);
    P.root.position.set(0, 0, 0); orient(P, head.clone().sub(hip), up); moveHipTo(P, hip);
    // toes point away from what he lies on (along `up`, leaning toward the feet), so they never dig into the ground or a
    // tilted hammock; face down (up pointing at the ground) they stretch back along the legs instead. o.pitch: P.foot's
    const down = head.clone().sub(hip).normalize().negate(), toes = up.y < -0.3 ? down.clone().addScaledVector(up, 0.15).normalize() : up.clone().multiplyScalar(0.9).addScaledVector(down, 0.35).normalize();
    // knees bend toward the sky: lying flat that's `up` (the chest), but sitting up in a tub or bed `up` is level, and
    // knees aimed along it folded down through the tub floor. The more upright the back, the more the pole turns to world
    // up. o.knee = your own knee direction.
    const back = head.clone().sub(hip).normalize(), kd = o.knee ? o.knee.clone().normalize() : up.clone().add(V(0, 2 * Math.min(1, Math.max(0, (back.y - 0.3) / 0.35)), 0)).normalize();   // only once he sits up: lying flat or rolled, the knees follow his chest
    if (feet) for (const [s, f] of [['L', feet[0]], ['R', feet[1]]]) { P.leg(s, f, P.wp('lowerleg01.' + s).addScaledVector(kd, 0.6));
      if (o.pitch !== undefined) P.foot(s, o.pitch, down); else { const fp = P.wp('foot.' + s), L = fp.distanceTo(P.wp('toe3-1.' + s)); P.aim('foot.' + s, 'toe3-1.' + s, fp.addScaledVector(toes, L)); } }
    if (o.arms !== false) P.armsDown(o.armBend ?? 0.15);
    if (o.t !== undefined) P.alive(o.t, o.k ?? 0, 0.6, { blink: o.blink });
    P.root.updateMatrixWorld(true);
  }
  // sitting upright on `seat` (the hip point), facing ry, ankles at feet [L, R]
  function sitAt(P, seat, ry, feet, o = {}) {
    place(P, 0, 0, 0, ry); moveHipTo(P, seat);
    for (const [s, f] of [['L', feet[0]], ['R', feet[1]]]) { P.leg(s, f.clone().add(V(0, 0.07 * P.scale, 0)), P.kneePole(s, 0.8, 0.12)); P.foot(s, 0); }
    if (o.lean) bend(P, o.lean);
    if (o.t !== undefined) P.alive(o.t, o.k ?? 0, 0.8);
    P.root.updateMatrixWorld(true);
  }
  // settle(P, ground, o): a body lying or fallen ON the ground rests on it: lifted until its lowest point (head, heel,
  // hand) touches `ground` (no skull sunk in the dirt), or with o.down also dropped onto it if it hangs above. Call it
  // last, after every limb is posed. It measures the real skin, a few hundred points.
  function settle(P, ground = 0, o = {}) {
    P.root.updateMatrixWorld(true);
    if (!P._settle) { P._settle = []; P.root.traverse((m) => { if (m.isSkinnedMesh) { const n = m.geometry.attributes.position.count, idx = []; for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 400))) idx.push(i); P._settle.push({ m, idx }); } }); }
    let lo = 1e9; const v = new THREE.Vector3();
    for (const { m, idx } of P._settle) { if (!m.visible) continue; for (const i of idx) { m.getVertexPosition(i, v); m.localToWorld(v); if (v.y < lo) lo = v.y; } }
    const dy = ground + (o.gap ?? 0.004) - lo; if (dy > 0 || o.down) { P.root.position.y += dy; P.root.updateMatrixWorld(true); }
    return dy;
  }
  return { stand, bend, pathP, walk, lieAt, sitAt, hipOf, orient, settle };
}
