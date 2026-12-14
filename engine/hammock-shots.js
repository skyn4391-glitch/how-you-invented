// The shots of "How you invented the hammock", every cut keyed to the word clock (TIMING), so a real voice
// (timing.py --words) moves every cut onto the read by itself. install(K) returns { shot(t), punch, sfx, allow }.
import { face, faceOn } from './face.js';
import { makeFX } from './fx.js';

export function install(K) {
const { S, M, life, you, uncle, treeA, treeB, SHEET, NET, CH, PLANK, STAND, CAN, WRENCH, ANTS, HANDWRAP, BRACE, NOSE,
  TA, TB, TIE, CRACK, tA, tB, HOOK, TIMING, V, E, ss, clamp01, lerp, lerpV, PI, THREE } = K;
const { L, Wd, WdE, C, END } = S.clock(TIMING);

// ------------------------------------------------------------ key times (all from the word clock)
const T = {
  slap: Wd(0, 12) - 0.05, sitUp: Wd(0, 13) + 0.05,
  plankDrop: Wd(1, 4) - 0.05, plankLand: Wd(1, 4) + 0.25,
  fold: Wd(2, 3) - 0.05, snap: Wd(2, 6), hand: WdE(2, 10),
  knot: Wd(3, 5) + 0.1, flop: L(4) - 0.2,
  rip: Wd(5, 2) - 0.08, land: Wd(5, 5) + 0.05,
  netTug: Wd(6, 5) + 0.15,
  roll: Wd(7, 2), flip: Wd(7, 6) - 0.1, plant: Wd(7, 8) + 0.05,
  bar: Wd(8, 4), barCut: Wd(8, 6),
  uncleIn: Wd(10, 2) - 0.5, sit: Wd(10, 4) + 0.05, crack: Wd(10, 11) - 0.05, crash: Wd(10, 11) + 0.55,
  bolt: Wd(11, 2) - 0.1, reveal: Wd(11, 5),
  canDrop: Wd(12, 3) - 0.15, canIn: Wd(12, 3) + 0.2, reach: Wd(12, 7), sip: Wd(12, 11) - 0.1,
  lens: L(13) + 0.2,
};
const hurt = { hand: C(3), neck: C(6), nose: C(8) };   // each mark shows from the first cut after the hit, never on the hit
console.log('LOG timing', JSON.stringify(Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)]))), 'dur', END);

const SWAT = 0.3;   // the hook: frame 0 already has ants on his arm; he swats at them by 0.3 s
const sfx = [
  { t: SWAT, kind: 'slap' }, { t: T.slap, kind: 'slap' }, { t: T.plankLand, kind: 'plank_drop' }, { t: T.fold + 0.1, kind: 'chair_fold' }, { t: T.fold + 0.3, kind: 'body_fall' },
  { t: T.snap, kind: 'chair_snap' }, { t: T.knot - 0.15, kind: 'rope_pull' }, { t: T.flop, kind: 'cloth_flop' }, { t: T.rip, kind: 'cloth_rip' },
  { t: T.land, kind: 'body_fall' }, { t: T.netTug - 0.1, kind: 'rope_pull' }, { t: T.flip - 0.1, kind: 'whoosh' }, { t: T.plant, kind: 'face_plant' },
  { t: T.bar - 0.05, kind: 'wood_knock' }, { t: T.sit, kind: 'body_fall' }, { t: T.sit + 0.1, kind: 'rope_creak' }, { t: T.crack, kind: 'tree_crack' },
  { t: T.crash, kind: 'tree_fall' }, { t: T.bolt + 0.15, kind: 'ratchet' }, { t: T.reveal + 0.1, kind: 'metal_clank' }, { t: T.canIn, kind: 'can_drop' },
  { t: T.sip - 0.25, kind: 'can_open' },
];
// contacts the script MEANS, keyed to the word clock like the shots: the clip checker lists them as "ok" with the
// reason and fails anything else. Never add one just to pass: fix the pose.
const allow = [
  { kind: 'BODY', a: /you:hand\.R/, b: /chair-r/, t0: T.fold + 0.15, t1: C(3), why: 'his hand is trapped between the folded seat and back: the gag' },
  { kind: 'BODY', a: /you:hand/, b: /sheet|net/, t0: C(3), t1: C(4), why: 'his fists close on the gathered end of the sheet' },
  { a: /you:hand|handwrap/, b: /net/, t0: C(6), t1: C(7), why: 'his fists are on the knot, then closed in the mesh, tugging it' },
  { kind: 'BODY', a: /you:(thigh|shin|foot)/, b: /sheet/, t0: T.rip, t1: T.land, why: 'he falls through the tear' },
  { a: /you:thigh/, b: /handwrap/, t0: Wd(12, 5), t1: T.reach, why: 'his bandaged hand rests on his thigh' },
  { kind: 'PROP', a: /can/, b: /stand/, t0: T.canDrop, t1: T.reach + 0.45, why: 'the can sits in the cup holder' },
  { a: /you:hand|can/, b: /can|handwrap/, t0: T.reach + 0.3, t1: END, why: 'his bandaged fingers wrap round the can' },
  { a: /you:forearm/, b: /net/, t0: T.reach, t1: T.reach + 0.45, why: 'his arm brushes the soft edge of the net as he reaches over it' },
  { kind: 'GLIDE', a: /uncle:foot/, t0: T.sit - 0.55, t1: T.sit + 0.1, why: 'he pivots round on his feet to sit down' },
  { kind: 'GLIDE', a: /uncle:foot/, t0: T.crack, t1: T.crash + 0.1, why: 'the hammock drops under him and his feet skid' },
  { kind: 'BODY', a: /uncle:thigh/, b: /net/, t0: T.sit - 0.2, t1: C(11), why: 'the net dents a few cm under his weight' },
  { a: /you:hand|handwrap/, b: /net/, t0: C(8), t1: C(9), why: 'his fists are round the bar, right where the net hangs from it' },
  { a: /you:hand|handwrap/, b: /stand|wrench/, t0: C(11), t1: T.reveal, why: 'his right fist is round the ratchet handle, his left holds the arm steady' },
  { kind: 'PROP', a: /wrench/, b: /stand/, t0: C(11), t1: T.reveal, why: 'the socket is on the bolt head' },
];
const punch = /^(ants|plank|chairs|snap|hand|bedsheet|clever|rips|neck|net|flips|face|bar|genius|uncle|cracks|bolt|steel|cup|congratulations|invented|hammock)$/i;

// ------------------------------------------------------------ helpers
const cam = (t, t0, t1, p0, p1, l0, l1, fov = 40, o = {}) => { const u = E.sio(clamp01((t - t0) / Math.max(0.01, t1 - t0))); S.camAt(t, lerpV(p0, p1, u), lerpV(l0, l1, u), fov, o); };
// one continuous camera move where there used to be a cut: shot A's world until B starts, then B's world, while the
// camera glides from A's framing (camA, evaluated at t) into B's over `blend` seconds. The hits cut every 2.4-3 s.
function joined(fnA, fnB, split, camA, blend = 0.6) {
  return (t) => {
    if (t < split) { fnA(t); return; }
    fnB(t); const w = E.sio(clamp01((t - split) / blend)); if (w >= 1) return;
    const grab = () => ({ p: S.cam.position.clone(), q: S.cam.quaternion.clone(), fov: S.cam.fov, on: S.bokeh.enabled, f: S.bokeh.uniforms.focus.value, ap: S.bokeh.uniforms.aperture.value });
    const b = grab(); camA(t); const a = grab();
    S.cam.position.lerpVectors(a.p, b.p, w); S.cam.quaternion.slerpQuaternions(a.q, b.q, w); S.cam.fov = lerp(a.fov, b.fov, w);
    S.cam.updateProjectionMatrix(); S.cam.updateMatrixWorld();
    S.dof(a.on || b.on, lerp(a.on ? a.f : b.f, b.on ? b.f : a.f, w), lerp(a.on ? a.ap : 0, b.on ? b.ap : 0, w));
    S.fitShadow(S.cam.position.clone().add(V(0, 0, -1).applyQuaternion(S.cam.quaternion).multiplyScalar(2.5)), 8);
  };
}
// effects (fx.js): every impact leaves one
const FX = makeFX(S);
const injuries = (t) => { HANDWRAP.visible = t >= hurt.hand; BRACE.visible = t >= hurt.neck; NOSE.visible = t >= hurt.nose; };
const UP = V(0, 1, 0);
// lying in a bed (SHEET or NET): hips at u = hip, head toward u = head; the chest faces the bed's own up (rolled with it)
function inBed(P, bed, t, o = {}) {
  const dir = bed.at(0.9).sub(bed.at(0.1)).normalize(), up = UP.clone().applyAxisAngle(dir, bed.st.roll + (o.turn || 0));
  const hip = bed.at(o.hip ?? 0.44, o.v ?? 0, 0.13), head = bed.at(o.head ?? 0.8, o.v ?? 0, 0.24);
  M.lieAt(P, hip, head, up, [bed.at(0.18, -0.07, 0.09), bed.at(0.18, 0.07, 0.09)], { t, k: o.k ?? 0, blink: o.blink });
}
// lying on the ground along x (head toward +x), hips at (x, z)
function onGround(P, x, z, t, o = {}) {
  const up = o.up || UP, hipY = o.hipY ?? 0.13;
  M.lieAt(P, V(x, hipY, z), V(x + (o.dx ?? 1), o.headY ?? 0.17, z + (o.dz ?? 0)), up, o.feet || [V(x - 0.86, 0.08, z + 0.1), V(x - 0.86, 0.08, z - 0.1)], { t, k: o.k ?? 0, arms: o.arms, blink: o.blink });
}
// both hands onto world points a (left) and b (right): the fist hollow lands ON the point (P.reachTo), fingers curled
// round, and the grip is declared to the clip checker (P.touch) so a hand that drifts off is caught. obj = what is held.
function hands(P, a, b, curl = 0.8, obj = null, o = {}) {
  const lx = P.toWorldDir(1, 0, 0); if (a && b && a.clone().sub(b).dot(lx) < 0) [a, b] = [b, a];   // a goes to whichever hand is on its side
  for (const [s, p] of [['L', a], ['R', b]]) { const k = s === 'L' ? 1 : -1; if (!p) continue;
    P.reachTo(s, p, { part: o.part || 'fist', pole: P.wp('upperarm01.' + s).add(P.toWorldDir(k * 0.5, -0.5, -0.3)),
      dir: o.dir || P.toWorldDir(0, -0.2, 1).normalize(), palm: o.palm ? o.palm(k) : P.toWorldDir(-k, 0, 0), curl, thumb: 0.4 });
    if (obj) { obj.updateMatrixWorld(true); P.touch((o.part || 'fist') + '.' + s, obj, obj.worldToLocal(p.clone())); }
  }
}
// ants: n on the ground milling round (cx, cz), and some marching up a person's right forearm
const _o = new THREE.Object3D(), hash = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
function ants(t, o = {}) {
  ANTS.visible = true; let i = 0;
  const put = (p, d) => { _o.position.copy(p); _o.lookAt(p.clone().add(d)); _o.scale.set(0.0045, 0.0038, 0.012); _o.updateMatrix(); ANTS.setMatrixAt(i++, _o.matrix); };
  const g = o.ground ?? 0;
  for (let k = 0; k < g; k++) {   // milling: each ant walks a small wobbly loop
    const a0 = hash(k) * 6.28, r = (o.r ?? 1.2) * Math.sqrt(hash(k + 9)), sp = 0.6 + hash(k + 3), ang = a0 + t * sp * 0.25 * (k % 2 ? 1 : -1);
    const p = V((o.cx ?? 0) + Math.cos(ang) * r, 0.004, (o.cz ?? 0) + Math.sin(ang) * r * 0.6), d = V(-Math.sin(ang), 0, Math.cos(ang) * 0.6).multiplyScalar(k % 2 ? 1 : -1);
    put(p, d);
  }
  if (o.arm) {   // up the left arm, from the wrist past the elbow to the shoulder, in loose files
    const P = o.arm, W = P.wp('wrist.L'), E = P.wp('lowerarm01.L'), Sh = P.wp('upperarm01.L');
    for (let k = 0; k < (o.armN ?? 50); k++) {
      const s = ((hash(k) + t * (0.12 + 0.08 * hash(k + 1))) % 1), th = hash(k + 5) * 6.28 * 0.55 - 0.3, up = s > 0.5;
      const a = up ? E : W, b = up ? Sh : E, ax = b.clone().sub(a).normalize(), rr = up ? 0.05 : 0.042;
      const n1 = ax.clone().cross(UP).normalize(), n2 = ax.clone().cross(n1).normalize();
      const p = a.clone().lerp(b, up ? (s - 0.5) * 1.6 : s * 2).addScaledVector(n1, Math.cos(th) * rr).addScaledVector(n2, -Math.sin(th) * rr);
      if (o.clear && t > o.clear && hash(k + 7) < clamp01((t - o.clear) / 0.3)) continue;   // swatted off
      put(p, ax);
    }
  }
  while (i < ANTS.count) { _o.position.set(0, -50, 0); _o.scale.setScalar(0); _o.updateMatrix(); ANTS.setMatrixAt(i++, _o.matrix); }
  ANTS.instanceMatrix.needsUpdate = true;
}
// the swat, lying on his back: the right hand lifts off his chest, arcs over it and lands flat on the ants on his left
// upper arm. (His left forearm out on the grass is too far: reaching it straightened the right arm through his chest.)
function swat(P, u) {
  const rest = P.wp('spine01').add(V(0, 0.19, 0.06)), hit = P.wp('lowerarm01.L').lerp(P.wp('upperarm01.L'), 0.55).add(V(0, 0.075, 0));
  P.reachTo('R', lerpV(rest, hit, u).add(V(0, 0.09 * Math.sin(Math.PI * u), 0)), { pole: P.wp('upperarm01.R').add(V(0.15, 0.5, 0)), dir: V(0, -0.2, 1).normalize(), palm: V(0, -1, 0), curl: 0.05, thumb: 0.1 });
}
// lying on the grass, the left arm flopped out to the side (toward +z, the camera side), palm up
const armOut = (P) => { const sh = P.wp('upperarm01.L'); P.arm('L', sh.clone().add(V(0.12, -sh.y + 0.04, 0.5)), sh.clone().add(V(-0.2, 0.3, 0.2))); P.hand('L', V(0.2, 0, 1).normalize(), V(0, 1, 0), 0.35, 0.2); };
// holding the can in the right hand: the palm against its side, the fingers curled round the front (toward the camera).
// c = where the can's middle should be, a = its axis. The can is placed from where the hand really ended up, so it
// never sits inside the fingers.
const CAN_R = 0.033, CAN_H = 0.115;
function holdCan(P, c, a, t, o = {}) {
  a = a.clone().normalize();
  const sR = P.wp('upperarm01.R'), sL = P.wp('upperarm01.L');
  const n = c.clone().sub(sR); n.addScaledVector(a, -n.dot(a)).normalize();             // palm on the side of the can facing his right shoulder, so the arm never passes through it
  let f = a.clone().cross(n).normalize(); if (f.dot(S.cam.position.clone().sub(c)) < 0) f.negate();   // fingers wrap the front
  const palm = c.clone().addScaledVector(n, -(CAN_R + 0.022));
  const pole = sR.clone().addScaledVector(sR.clone().sub(sL).normalize(), 0.5).addScaledVector(a, -0.4);
  P.arm('R', palm.clone().addScaledVector(f, -0.05), pole); P.hand('R', f, n, 0.72, 0.55);
  const pc = P.wp('wrist.R').lerp(P.wp('finger3-1.R'), 0.55);                          // the real palm centre
  CAN.visible = true; CAN.quaternion.setFromUnitVectors(UP, a);
  CAN.position.copy(pc).addScaledVector(n, CAN_R + 0.022).addScaledVector(a, -CAN_H / 2);
  CAN.updateMatrixWorld(true); if (!o.reaching) P.touch('palm.R', CAN, CAN.worldToLocal(pc.clone()));   // the palm is on the can's side
}
const CHX = [-0.95, 0.95], CHZ = 0.7, LZ = CHZ + 0.1;   // he and the plank lie a little in front of the chairs' middle, so folded chairs end up behind him
const chairs = (f0, f1 = f0) => { CH.forEach((c, i) => { c.visible = true; c.position.set(CHX[i], 0, CHZ); c.rotation.y = 0; c.userData.fold(i ? f1 : f0); }); };
// lying on the plank across the chairs (y = hip height): head toward +x, his right side toward the chair backs
const restOnPlank = (t, y) => M.lieAt(you, V(-0.1, y, LZ), V(0.9, y + 0.05, LZ), UP, [V(-0.95, y - 0.04, LZ + 0.1), V(-0.95, y - 0.04, LZ - 0.1)], { t });
// his right palm flat on the right chair's seat, behind the plank: it rides the seat as the chair folds, so the seat
// traps it against the backrest (the "snap shut on your hand")
const SEAT_P = V(-0.2, 0.012, 0.06);
function caughtHand(t, curl) { const seat = CH[1].userData.seat; seat.updateMatrixWorld(true); const p = seat.localToWorld(SEAT_P.clone());
  you.reachTo('R', p, { pole: you.wp('upperarm01.R').add(V(0, 0.5, -0.2)), dir: seat.localToWorld(SEAT_P.clone().add(V(1, 0, 0))).sub(p).normalize(),   // fingers in from the side, where the folded seat and back leave a gap
    palm: seat.localToWorld(SEAT_P.clone().add(V(0, -1, 0))).sub(p).normalize(), curl, thumb: 0.3 });
  you.touch('palm.R', seat, SEAT_P); }
// lying back, both hands laced behind his head (the palms on the back of the skull, elbows out)
function handsBehindHead(P) { for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1;
  P.reachTo(s, P.wp('head').add(P.toWorldDir(k * 0.08, 0.05, -0.16)), { pole: P.wp('upperarm01.' + s).add(P.toWorldDir(k * 0.6, 0.3, 0)), palm: P.toWorldDir(0, 0, 1), dir: P.toWorldDir(-k, 0.3, 0).normalize(), curl: 0.5 }); } P.root.updateMatrixWorld(true); }
// the uncle sits on the end of the hammock past your head (not on you), feet on the grass, hands on his knees. As the
// net drops (the tree cracks) his feet slide out in front of him, and he never sinks below the grass.
const UNC_U = 0.82;
const UNC_FACE = -0.2, UNC_STAND = () => { const p = NET.at(UNC_U, 0.5, 0); return [p.x + 0.42 * Math.sin(UNC_FACE), p.z + 0.42 * Math.cos(UNC_FACE)]; };
let UNC_PATH = null;   // set on first use (uncPath()): from the lawn to where he'll turn and sit
const uncPath = () => { if (!UNC_PATH) { const [x, z] = UNC_STAND(); UNC_PATH = M.pathP([[2.6, 1.5], [x, z]]); } return UNC_PATH; };
let UNC_B = null; const UNC_BONES = () => UNC_B || (UNC_B = (() => { const o = []; uncle.root.traverse((b) => { if (b.isBone) o.push(b.name); }); return o; })());
// standing at the hammock edge, turned from the way he walked in (u = 0) to facing out (u = 1)
function uncleStands(t, u) {
  const end = uncPath().at(uncPath().L - 0.01), h0 = Math.atan2(end.dir.x, end.dir.z); let h1 = UNC_FACE; while (h1 - h0 > PI) h1 -= 2 * PI; while (h1 - h0 < -PI) h1 += 2 * PI;
  const [x, z] = UNC_STAND(); bigUncle(); M.stand(uncle, x, z, lerp(h0, h1, u), t, { hands: false, glance: false }); uncle.armsDown(0.15); uncle.root.updateMatrixWorld(true);
}
function uncleSits(t) {
  const seat = NET.at(UNC_U, 0.5, 0.1), f = NET.at(UNC_U, 0.3, 0);
  bigUncle(); M.sitAt(uncle, seat, -0.2, [V(f.x + 0.14, 0, f.z + 0.75), V(f.x - 0.2, 0, f.z + 0.7)], { t, k: 3, lean: 0.15 });
  for (const s of ['L', 'R']) uncle.reachTo(s, uncle.wp("lowerleg01." + s).add(V(0, 0.1, 0.06)), { palm: V(0, -1, 0), dir: uncle.toWorldDir(0, -0.3, 1).normalize(), curl: 0.4 });
  M.settle(uncle, 0);
}
const bigUncle = () => { uncle.root.scale.set(1.28, 1.02, 1.35); uncle.root.updateMatrixWorld(true); };
// tree B's tie point rides on its top half (it falls with the top)
const tieB = () => treeB.top.localToWorld(V(-0.2, TIE - CRACK, 0));
function crackTree(t) {
  const u = clamp01((t - T.crack) / (T.crash - T.crack));
  const bounce = u >= 1 ? 0.03 * Math.exp(-(t - T.crash) * 6) * Math.sin((t - T.crash) * 30) : 0; treeB.top.rotation.set(-E.in2(u) * 1.3 - bounce, 0, E.in2(u) * 0.35);
  treeB.top.position.set(0.05 * E.in2(u), CRACK - 0.08 * u, 0);
  treeB.spl.visible = t >= T.crack; treeB.g.updateMatrixWorld(true);
}
const STZ = 1.3;
const FACE_HIP = V(0.0, 0.14, 0.4), FACE_HEAD = V(0.95, 0.12, 0.45);   // where the face plant lands: on the side the net tips toward
const stumpOnly = () => { crackTree(END); treeB.top.visible = false; };   // the steel stand sits in front of the trees
const hookAt = (i) => HOOK[i].clone().add(V(0, 0, STZ));

// ------------------------------------------------------------ the shots, in order: [start time, pose the world at t]
const SHOTS = [
  // 1. "You just want a nap in your backyard": asleep on the lawn between the trees, ants already on the way
  [0, (t) => { onGround(you, -0.1, 0.9, t, { blink: false }); armOut(you); you.root.updateMatrixWorld(true);
    // the swat: the right hand comes up over his chest and slaps the ants on his left upper arm at SWAT
    const hit = ss(SWAT - 0.18, SWAT, t) * (1 - ss(SWAT + 0.25, SWAT + 0.6, t));
    if (hit > 0) swat(you, hit);
    you.lids(1 - 0.8 * ss(SWAT - 0.1, SWAT, t) * (1 - ss(SWAT + 0.4, SWAT + 0.9, t))); you.jaw(0.35 * ss(SWAT, SWAT + 0.08, t) * (1 - ss(SWAT + 0.4, SWAT + 0.8, t)));
    ants(t, { ground: 120, cx: 0.7, cz: 0.9, r: 0.8, arm: you, armN: 30, clear: SWAT });
    // the camera starts high and wide and drops in fast toward his arm, so frame 0 is already moving
    const u = E.out(clamp01(t / T.slap)); S.camAt(t, lerpV(V(2.2, 1.6, 2.8), V(1.35, 0.85, 1.8), u), lerpV(V(0.2, 0.15, 0.9), V(0.3, 0.12, 0.9), u), 40, { focus: 1.4, shake: S.shakeAt(t, [[SWAT, 0.008]]) }); }],
  // 2. "but the ants keep biting you": macro on the forearm, ants marching up, he slaps them and sits up
  [Wd(0, 8) - 0.05, (t) => {
    const up = ss(T.sitUp, T.sitUp + 0.35, t);
    onGround(you, -0.1, 0.9, t, { hipY: 0.13, headY: 0.17 + 0.75 * up, dx: 1 - 0.7 * up }); armOut(you);
    you.lids(0.9 * (1 - ss(T.slap - 0.3, T.slap - 0.15, t)));
    const slapU = ss(T.slap - 0.18, T.slap, t) * (1 - ss(T.slap + 0.12, T.sitUp, t));   // the right hand slaps the left upper arm, then lets go as he sits up
    if (slapU > 0) swat(you, slapU);
    you.look(you.wp('wrist.L'), 0.6 * ss(T.slap - 0.3, T.slap, t));
    you.jaw(0.5 * ss(T.slap, T.slap + 0.1, t)); faceOn(you, t, 'angry', T.slap - 0.2, { hold: 0.6, amt: 0.8 }); you.root.updateMatrixWorld(true);
    ants(t, { ground: 60, cx: 0.4, cz: 1.0, r: 0.5, arm: you, armN: 60, clear: T.slap });
    const sh = S.shakeAt(t, [[T.slap, 0.012]]);
    const a = you.wp('wrist.L').lerp(you.wp('lowerarm01.L'), 0.4), hd = you.wp('head'), mid = a.clone().lerp(hd, 0.55);
    cam(t, Wd(0, 8), C(1), mid.clone().add(V(-0.05, 0.62, 0.42)), mid.clone().add(V(0.0, 0.72, 0.55)), mid, mid.clone().add(V(0.05, 0.12, 0)), 38, { shake: sh, focus: 0.8 }); }],
  // 3. "So you put a plank across two lawn chairs": he drops the plank onto the chairs
  [C(1), (t) => {
    chairs(0); PLANK.visible = true; injuries(t);
    const d = E.in2(ss(T.plankDrop, T.plankLand, t)), y = lerp(0.98, 0.44, d); PLANK.position.set(0, y + 0.02, LZ); PLANK.rotation.set(0, 0, 0.02 * (1 - d));
    M.stand(you, 0, LZ + 0.45, PI, t, { hands: false, glance: false });
    M.bend(you, 0.3 + 0.75 * d * (1 - ss(T.plankLand, T.plankLand + 0.5, t))); you.root.updateMatrixWorld(true);
    // fists round the near edge; he lets go just before it lands (it drops the last bit) and his arms ease back down
    const let0 = T.plankLand - 0.2, grip = (yy, obj) => hands(you, V(-0.45, yy, LZ + 0.15), V(0.45, yy, LZ + 0.15), 0.75, obj, { dir: V(0, -0.35, -1).normalize(), palm: () => V(0, -1, 0) });
    if (t < let0) grip(y, PLANK);
    else { const u = ss(let0, let0 + 0.4, t); grip(lerp(0.98, 0.44, E.in2(ss(T.plankDrop, T.plankLand, let0))), null);
      const keep = you.snap([...you.armBones('L'), ...you.armBones('R')]); life.armsIdle(you, t, { hands: 'down' }); you.mix(keep, 1 - E.sio(u)); }
    you.look(PLANK.position.clone(), 0.7);
    cam(t, C(1), C(2), V(2.7, 1.45, 1.9), V(2.4, 1.35, 1.75), V(0.1, 0.8, LZ + 0.15), V(0.0, 0.65, LZ + 0.1), 42, { shake: S.shakeAt(t, [[T.plankLand, 0.01]]) }); }],   // from the side: his face, the plank and both chairs in one frame
  // 4. "Until the chairs fold up": he lies on the plank, both chairs fold, everything drops
  [C(2), (t) => {
    const f = E.in2(ss(T.fold, T.fold + 0.3, t)); chairs(f, f); injuries(t);
    const drop = E.in2(ss(T.fold - 0.05, T.fold + 0.15, t));   // the plank drops off the seats before they finish folding
    PLANK.visible = true; PLANK.position.set(0, lerp(0.46, 0.03, drop), LZ); PLANK.rotation.set(0, 0, 0);
    restOnPlank(t, lerp(0.6, 0.18, drop));
    caughtHand(t, 0.3); you.root.updateMatrixWorld(true);   // his right hand rests on the right chair's seat, behind him
    you.jaw(0.6 * ss(T.fold, T.fold + 0.15, t)); faceOn(you, t, 'shock', T.fold, { hold: 1 });
    cam(t, C(2), T.snap, V(-1.6, 0.75, 3.1), V(-1.4, 0.6, 2.7), V(0.1, 0.35, CHZ), V(0.15, 0.25, CHZ), 42, { shake: S.shakeAt(t, [[T.fold + 0.3, 0.015]]) }); }],
  // 5. "and snap shut on your hand": close on the right chair snapping shut, his fingers in it
  [T.snap - 0.12, (t) => {
    chairs(1, lerp(0.7, 1, E.in(ss(T.snap - 0.12, T.snap, t)))); PLANK.visible = true; PLANK.position.set(0, 0.03, LZ); injuries(t);
    restOnPlank(t, 0.18);
    const yank = ss(T.snap + 0.35, T.snap + 0.6, t); you.rot('spine05', [1, 0, 0], 0.25 * yank); you.root.updateMatrixWorld(true);   // he curls up toward the trapped hand
    caughtHand(t, 0.2 + 0.5 * ss(T.snap - 0.05, T.snap + 0.05, t)); you.jaw(0.5 * ss(T.snap, T.snap + 0.1, t)); face(you, 'pain', ss(T.snap - 0.02, T.snap + 0.08, t));
    you.root.updateMatrixWorld(true);
    const c = CH[1].userData.seat.localToWorld(SEAT_P.clone()).lerp(you.wp('head'), 0.15);   // the trapped hand, with his face in the frame
    cam(t, T.snap - 0.12, C(3), c.clone().add(V(0.35, 0.4, 0.95)), c.clone().add(V(0.3, 0.33, 0.8)), c, c, 40, { shake: S.shakeAt(t, [[T.snap, 0.02]]), focus: 0.8 }); }],
  // 6. "So you tie a bedsheet between two trees": he hauls the knot tight at tree A, the sheet runs to tree B
  [C(3), (t) => {
    injuries(t); const pull = ss(C(3) + 0.2, T.knot, t);
    SHEET.update(tA, tB, { sag: lerp(0.75, 0.5, pull) });
    const yank = ss(T.knot - 0.1, T.knot, t) * (1 - ss(T.knot + 0.05, T.knot + 0.35, t));   // the last hard yank that pulls the knot tight
    M.stand(you, -1.238, -0.504, -0.69, t,   // 6 cm nearer the knot than he'd stand idle, so his arms still reach it leaning back
      { hands: false, glance: false }); M.bend(you, -0.13 * pull - 0.07 * yank);   // he leans his weight back on it
    hands(you, SHEET.at(0.06, -0.15).add(V(0, 0.02, 0)), SHEET.at(0.08, 0.15).add(V(0, 0.02, 0)), 0.8, SHEET.g); you.look(TA.clone().add(V(0, TIE, 0)), 0.6);
    { const k = SHEET.knots[1], sq = ss(T.knot - 0.1, T.knot + 0.1, t); k.scale.set(1 + 0.25 * (1 - sq), 0.85 - 0.15 * sq, 0.9);
      you.root.updateMatrixWorld(true); k.position.copy(k.parent.worldToLocal(you.point('fist.R').lerp(you.point('fist.L'), 0.5))); k.rotation.set(0.3, 0.5 * sq, 0); SHEET.knots[0].visible = false; }   // the knot is in his fists (just the one he's tying)
    face(you, 'effort', 0.8 * ss(C(3) + 0.05, C(3) + 0.3, t) * (1 - ss(T.knot + 0.15, T.knot + 0.45, t))); faceOn(you, t, 'smug', T.knot + 0.35, { hold: 1.5, amt: 0.8 });
    cam(t, C(3), C(4), V(-0.3, 1.5, 2.6), V(-0.55, 1.5, 2.15), V(-1.35, 1.3, 0.2), V(-1.3, 1.35, 0.15), 42); }],
  // 8. "Clever!": he flops into the sheet, thumbs up with the bandaged hand
  [C(4), (t) => {
    injuries(t); const fl = E.out(ss(T.flop, T.flop + 0.35, t));
    SHEET.update(tA, tB, { sag: 0.5, load: { u: 0.45, d: 0.1 * fl } });
    inBed(you, SHEET, t); you.root.position.y += 0.25 * (1 - fl); you.root.updateMatrixWorld(true);
    life.gesture(you, t, 'thumbs', L(4) + 0.05, { side: 'R', hold: 0.6, at: V(0.5, 1.55, 2.2) }); face(you, 'happy', ss(T.flop + 0.1, T.flop + 0.3, t));
    cam(t, C(4), C(5), V(0.6, 1.55, 2.3), V(0.45, 1.5, 2.1), V(0.1, 0.95, 0), V(0.1, 0.95, 0), 40); }],
  // 9. "Until it rips": lying in the sheet, it tears down the middle and drops him
  [C(5), (t) => {
    injuries(t); const r = ss(T.rip, T.rip + 0.35, t);
    SHEET.update(tA, tB, { sag: 0.5, load: { u: 0.45, d: 0.1 }, rip: r });
    const fall = E.in2(ss(T.rip + 0.05, T.land, t));
    if (fall <= 0) inBed(you, SHEET, t);
    else { const hip0 = V(-0.1, 0.92, 0), hip1 = V(0.05, 0.55, 0); M.lieAt(you, lerpV(hip0, hip1, fall), lerpV(V(0.9, 1.05, 0), V(0.55, 0.1, 0), fall), UP, null, { t }); }
    you.jaw(0.4 * ss(T.rip, T.rip + 0.15, t)); face(you, 'happy', 1 - ss(T.rip - 0.1, T.rip, t)); faceOn(you, t, 'shock', T.rip, { hold: 1 });
    cam(t, C(5), T.land - 0.05, V(0.6, 0.45, 3.4), V(0.55, 0.4, 3.2), V(0.1, 1.05, 0), V(0.15, 0.75, 0), 44); }],
  // 10. "and you land right on your neck": low on the ground, he lands on his neck, legs over
  [T.land - 0.05, (t) => {
    injuries(t); SHEET.update(tA, tB, { rip: 1 });
    const u = E.out(ss(T.land - 0.05, T.land + 0.15, t)), settle = ss(T.land + 0.4, C(6), t);
    M.lieAt(you, V(0.1, lerp(0.55, 0.42, u) - 0.25 * settle, 0), V(0.55, 0.08, 0), UP, [V(-0.3 - 0.4 * settle, 0.95 - 0.7 * settle, 0.12), V(-0.25 - 0.4 * settle, 0.9 - 0.7 * settle, -0.12)], { t, arms: true });
    you.rot('neck02', [1, 0, 0], 0.35 * u); face(you, 'pain', ss(T.land - 0.05, T.land + 0.1, t)); M.settle(you, 0);   // chin tucked, his shoulders and neck take the landing
    cam(t, T.land - 0.05, C(6), V(1.05, 0.32, 1.9), V(0.98, 0.36, 1.75), V(0.5, 0.3, 0), V(0.5, 0.26, 0), 42, { shake: S.shakeAt(t, [[T.land, 0.03]]) }); }],
  // 11. "So you tie a big rope net instead": at tree A in his neck brace, the net strung across
  [C(6), (t) => {
    injuries(t); const pull = ss(C(6) + 0.1, T.netTug, t); NET.update(tA, tB, { sag: lerp(0.75, 0.55, pull) });
    const yank = ss(T.netTug - 0.1, T.netTug, t) * (1 - ss(T.netTug + 0.05, T.netTug + 0.35, t));
    M.stand(you, -1.126, -0.446, -0.45, t, { hands: false, glance: false }); M.bend(you, -0.16 * pull - 0.1 * yank);   // facing the net's gathered end, leaning back as he hauls
    const kn = NET.knots[0].position; hands(you, kn.clone().add(V(0.02, 0, -0.06)), kn.clone().add(V(0.06, 0, 0.05)), 0.85, NET.g);   // both fists on the knot you.look(NET.at(0.3, 0), 0.4);
    face(you, 'effort', 0.85 * ss(C(6), C(6) + 0.25, t) * (1 - ss(T.netTug + 0.3, T.netTug + 0.6, t)));
    cam(t, C(6), C(7), V(2.6, 1.6, -1.6), V(2.0, 1.5, -1.15), V(-0.9, 1.1, -0.1), V(-0.95, 1.15, -0.1), 42); }],
  // 13. "Until you roll over, and it flips you": end-on down the hammock, it rolls over and dumps him
  [C(7), (t) => {
    injuries(t); const rl = E.in2(ss(T.roll + 0.1, T.flip + 0.25, t));
    NET.update(tA, tB, { sag: 0.55, load: { u: 0.45, d: 0.1 * (1 - ss(T.flip, T.flip + 0.2, t)) }, roll: rl * 1.7 });   // it tips up on its side and spills him out
    // he rolls WITH the net (his chest turns as it tips), then spills out over the edge it tips toward (+z) and turns
    // on over, face down into the dirt: one continuous roll, never upright
    const off = ss(T.flip, T.plant, t), turn = 0.4 * ss(T.roll, T.roll + 0.3, t);
    if (off <= 0) inBed(you, NET, t, { turn });
    else { const fall = E.in2(off), dir = V(1, 0, 0), up0 = UP.clone().applyAxisAngle(dir, NET.st.roll + turn);
      const up = up0.clone().applyAxisAngle(dir, fall * up0.angleTo(V(0, -1, 0)));
      const feet = [lerpV(NET.at(0.18, -0.07, 0.13), V(-0.86, 0.1, FACE_HIP.z + 0.1), fall), lerpV(NET.at(0.18, 0.07, 0.13), V(-0.86, 0.1, FACE_HIP.z - 0.1), fall)];   // the feet leave the net last
      M.lieAt(you, lerpV(NET.at(0.44, 0, 0.13), FACE_HIP, fall), lerpV(NET.at(0.8, 0, 0.2), FACE_HEAD, fall), up, feet, { t }); M.settle(you, 0); }
    you.jaw(0.3 * ss(T.flip, T.flip + 0.2, t)); faceOn(you, t, 'shock', T.flip - 0.15, { hold: 1 });
    cam(t, C(7), T.plant, V(3.1, 1.55, 1.9), V(2.85, 1.4, 1.95), V(0, 0.85, 0), V(0.3, 0.45, 0.35), 42, { shake: S.shakeAt(t, [[T.plant, 0.02]]) }); }],
  // 14. "face first into the dirt": low and close, his face in the dirt, he lifts it
  [T.plant, (t) => {
    injuries(t); NET.update(tA, tB, { sag: 0.55, roll: 1.7 * (1 - 0.6 * E.sio(ss(T.plant, T.plant + 1.2, t))) + 0.15 * Math.sin((t - T.plant) * 6) * Math.exp(-(t - T.plant) * 2) });   // the empty net swings back
    const lift = ss(T.plant + 0.7, T.plant + 1.1, t);
    M.lieAt(you, FACE_HIP, FACE_HEAD.clone().add(V(0, 0.12 * lift, 0)), V(0, -1, 0.05).normalize(), [V(-0.86, 0.1, FACE_HIP.z + 0.1), V(-0.86, 0.1, FACE_HIP.z - 0.1)], { t });
    you.rot('neck02', [1, 0, 0], -0.5 * lift); face(you, 'pain', ss(T.plant, T.plant + 0.12, t)); M.settle(you, 0, { down: true });   // face down IN the dirt, not under it
    const hd = you.wp('head');
    cam(t, T.plant, C(8), hd.clone().add(V(0.45, 0.12, 0.45)), hd.clone().add(V(0.38, 0.14, 0.38)), hd.clone().add(V(0, -0.05, 0)), hd, 36, { focus: 0.6 }); }],
  // 15. "So you add a wooden bar at each end": he slots the bar in, the net opens wide
  [C(8), (t) => {
    injuries(t); NET.update(tA, tB, { bars: true, sag: 0.35, W: 1.1 });   // (a bar has one length: the net is held open by it, not stretched with it)
    // he stands on the tree side of the bar, both hands on its near end, and pushes it in: nothing to reach across
    const b0 = NET.at(0, 0.5).add(V(0, 0.02, 0)), b1 = NET.at(0, 0.28).add(V(0, 0.02, 0));
    const shove = ss(C(8), C(8) + 0.35, t), jab = ss(T.barCut - 0.25, T.barCut - 0.1, t) * (1 - ss(T.barCut - 0.1, T.barCut + 0.2, t));
    M.stand(you, -1.38, 0.78, PI / 2 + 0.45, t, { hands: false, glance: false }); M.bend(you, 0.22 * shove + 0.12 * jab); you.root.updateMatrixWorld(true);   // he leans in and shoves it home
    hands(you, b0, b1, 0.8, NET.g, { dir: V(0.3, -0.3, -1).normalize(), palm: () => V(0, -1, 0) }); you.look(NET.at(0.2, 0), 0.5); face(you, 'effort', 0.6 * (1 - ss(T.barCut, T.barCut + 0.3, t))); faceOn(you, t, 'smug', T.barCut + 0.2, { hold: 2, amt: 0.7 });
    cam(t, C(8), C(9), V(0.75, 1.6, 1.5), V(0.45, 1.55, 1.3), V(-1.25, 1.3, 0.6), V(-1.1, 1.2, 0.5), 40); }],
  // 17. "Genius!": he lies in it, flat and wide open, hands behind his head
  [C(9), (t) => {
    injuries(t); NET.update(tA, tB, { bars: true, sag: 0.35, W: 1.1, load: { u: 0.45, d: 0.06 } });
    inBed(you, NET, t, { hip: 0.36, head: 0.68 }); handsBehindHead(you); face(you, 'smug', 1);
    cam(t, C(9), C(10), V(1.45, 1.75, 1.35), V(1.35, 1.7, 1.2), V(0.25, 1.0, 0), V(0.25, 1.0, 0), 42); }],
  // 18. "But then your uncle sits on it": the big uncle walks in and drops onto the hammock
  [C(10), (t) => {
    injuries(t); const sit = E.out(ss(T.sit - 0.15, T.sit + 0.1, t));
    NET.update(tA, tB, { bars: true, sag: 0.35 + 0.25 * sit, W: 1.1, load: { u: lerp(0.45, UNC_U, sit), d: 0.06 + 0.62 * sit } });   // a big man sinks it deep (the dent moves from under him to under the uncle)
    inBed(you, NET, t, { hip: 0.36, head: 0.68 }); handsBehindHead(you); you.look(uncle.wp('head'), 0.6);
    face(you, 'smug', 1 - ss(C(10) + 0.2, C(10) + 0.5, t)); face(you, 'worried', ss(C(10) + 0.2, C(10) + 0.5, t));
    // he walks up to the hammock, turns round in place, and lowers himself onto it (the whole body blends from
    // standing to sitting, so nothing jumps in one frame)
    const SIT0 = T.sit - 0.15, TURN0 = SIT0 - 0.35;
    if (t < TURN0) { bigUncle(); M.walk(uncle, uncPath(), uncPath().L * clamp01((t - C(10)) / (TURN0 - C(10))), { stride: 0.45 }); }   // big first, so the feet land where the walk puts them
    else if (t < SIT0) uncleStands(t, E.sio(ss(TURN0, SIT0, t)));
    else { const w = E.sio(ss(SIT0, SIT0 + 0.3, t));
      if (w < 1) { uncleStands(t, 1); const keep = uncle.snap(UNC_BONES()), rp = uncle.root.position.clone(), rq = uncle.root.quaternion.clone();
        uncleSits(t); uncle.root.position.lerp(rp, 1 - w); uncle.root.quaternion.slerp(rq, 1 - w); uncle.mix(keep, 1 - w); M.settle(uncle, 0); }
      else uncleSits(t); }
    life.react(uncle, t, 'laugh', T.sit + 0.2, { hold: 0.8 }); face(uncle, 'happy', 1);
    cam(t, C(10), Wd(10, 7), V(2.3, 1.5, 4.0), V(2.1, 1.45, 3.7), V(0.8, 1.0, 0.4), V(0.4, 0.9, 0.2), 44, { shake: S.shakeAt(t, [[T.sit, 0.012]]) }); }],
  // 19. "and the whole tree cracks in half": wide, tree B snaps and falls, the hammock end comes down with it
  [Wd(10, 7), (t) => {
    injuries(t); crackTree(t); const B = tieB(), sit = 1;
    NET.update(tA, B, { bars: true, sag: 0.6, W: 1.1, load: { u: UNC_U, d: 0.68 } });
    inBed(you, NET, t, { hip: 0.36, head: 0.68 }); handsBehindHead(you); you.look(treeB.top.localToWorld(V(0, 2, 0)), ss(T.crack, T.crack + 0.2, t)); you.jaw(0.7 * ss(T.crack, T.crack + 0.2, t));
    face(you, 'worried', 1 - ss(T.crack, T.crack + 0.12, t)); faceOn(you, t, 'shock', T.crack, { hold: 3 });
    uncleSits(t); face(uncle, 'happy', 1 - ss(T.crack, T.crack + 0.15, t)); faceOn(uncle, t, 'shock', T.crack + 0.05, { hold: 3 });
    uncle.look(treeB.top.localToWorld(V(0, 0.6, 0)), 0.55 * ss(T.crack, T.crack + 0.25, t)); void sit;
    cam(t, Wd(10, 7), C(11), V(-1.8, 1.5, 6.0), V(-1.6, 1.6, 5.6), V(0.6, 1.5, -0.4), V(0.7, 1.2, -0.6), 46, { shake: S.shakeAt(t, [[T.crash, 0.05]]) }); }],
  // 20. "So you bolt it": close on the bolt turning into the steel frame, his bandaged hand on it
  [C(11), (t) => {
    injuries(t); stumpOnly(); STAND.visible = true; STAND.position.set(0, 0, STZ); NET.update(hookAt(0), hookAt(1), { bars: true, sag: 0.3, W: 1.1, noWraps: true });
    const b = STAND.userData.bolt, u = ss(T.bolt, T.reveal - 0.1, t); b.position.z = 0.07 + 0.05 * (1 - u); b.rotation.z = -u * 9; STAND.updateMatrixWorld(true);
    // he stands at the stand's outer end, right side to the arm, and turns the bolt through its joint plate; his left hand
    // holds the arm steady above it
    const bw = b.getWorldPosition(V()), bF = STAND.localToWorld(V(-1.59, 1.0, 0.07));   // the bolt, and where it ends up (he stays put)
    M.stand(you, bF.x - 0.3, bF.z + 0.32, 2.56, t, { hands: false, glance: false }); M.bend(you, 0.3); you.root.updateMatrixWorld(true);
    // the ratchet's socket sits on the bolt head; its handle swings back and forth (the ratchet clicks) while the bolt
    // turns in; his fist is on the handle, the head out of the thumb side
    const sw = ss(T.bolt - 0.15, T.bolt, t) * 0.32 * Math.sin(Math.max(0, t - T.bolt) * 8), th = PI - 0.25 + sw;   // the handle's angle in the plate's plane
    const hd = V(-Math.cos(th), -Math.sin(th), 0);   // from the fist toward the head
    WRENCH.visible = true; WRENCH.quaternion.setFromUnitVectors(V(0, 1, 0), hd);
    WRENCH.position.copy(bw).sub(WRENCH.userData.socket.clone().applyQuaternion(WRENCH.quaternion).setZ(0));
    WRENCH.position.z = bw.z + 0.024; WRENCH.updateMatrixWorld(true);   // the socket over the bolt head (head 7 mm proud of it)
    const grip = WRENCH.position.clone(), F = V(0, 0, -1), N = hd.clone().cross(F).normalize();
    you.reachTo('R', grip, { part: 'fist', dir: F.clone().addScaledVector(hd, -0.6).normalize(), palm: N, curl: 0.85, thumb: 0.6 });   // fingers wrap the handle, angled back toward him
    you.touch('fist.R', WRENCH, V(0, 0, 0));
    // (his left hand stays down by his side: up on the arm tube it filled the top of this close-up, huge and blurred)
    you.look(bw, 0.6); face(you, 'effort', 0.6);
    // close from the front-right: the plate, the bolt going in and his fist on it; he is off to the left
    const lk = bw.clone().add(V(-0.03, 0.02, 0.03));
    cam(t, C(11), T.reveal, bw.clone().add(V(0.36, 0.08, 0.46)), bw.clone().add(V(0.31, 0.07, 0.4)), lk, lk, 40, { focus: 0.6 }); }],
  // 21. "to a steel frame on the ground": the reveal, the hammock on its own stand, the broken tree behind
  [T.reveal, (t) => {
    injuries(t); stumpOnly(); STAND.visible = true; STAND.position.set(0, 0, STZ); NET.update(hookAt(0), hookAt(1), { bars: true, sag: 0.3, W: 1.1, noWraps: true });
    // three-quarters to us, hands on hips, admiring his frame, then he turns his head to the lens, smug
    const turn = ss(T.reveal + 0.3, T.reveal + 0.65, t);
    M.stand(you, 0.95, STZ + 0.85, -PI / 2 + 0.5, t, { hands: false }); life.armsIdle(you, t, { hands: 'hips' });
    you.look(lerpV(V(0, 1.0, STZ), V(0.6, 1.8, 6.0), turn), 0.8); face(you, 'smug', 1);
    cam(t, T.reveal, C(12), V(0.6, 1.8, 6.2), V(0.7, 1.7, 5.7), V(0.5, 0.85, STZ), V(0.55, 0.85, STZ), 44); }],
  // 22. "And add a cup holder": close on the holder, the can drops in
  [C(12), (t) => {
    injuries(t); stumpOnly(); STAND.visible = true; STAND.position.set(0, 0, STZ); STAND.updateMatrixWorld(true); NET.update(hookAt(0), hookAt(1), { bars: true, sag: 0.3, W: 1.1, noWraps: true });
    const cup = STAND.userData.cupAt(), d = E.in2(ss(T.canDrop, T.canIn, t)); CAN.visible = true; CAN.position.copy(cup).add(V(0, lerp(0.35, -0.045, d), 0)); CAN.rotation.set(0, 0, 0.15 * (1 - d));
    CAN.position.y += d >= 1 ? 0.006 * Math.exp(-(t - T.canIn) * 14) * Math.sin((t - T.canIn) * 50) : 0;
    // he stands outside the stand and lets the can go from above the holder: his hand stays put and opens
    M.stand(you, cup.x + 0.12, cup.z - 0.42, 0, t, { hands: false, glance: false }); you.look(cup, 0.6);
    const top = cup.clone().add(V(0, 0.35 - 0.045 + CAN_H + 0.035, 0)), held = t < T.canDrop;
    you.reachTo('R', top, { palm: V(0, -1, 0), dir: V(0, 0, 1), curl: held ? 0.55 : 0.1 }); if (held) you.touch('palm.R', CAN, V(0, CAN_H, 0));
    cam(t, C(12), Wd(12, 5), cup.clone().add(V(-0.6, 0.42, -0.2)), cup.clone().add(V(-0.5, 0.36, -0.17)), cup.clone().add(V(0, 0.22, 0)), cup.clone().add(V(0, 0.1, 0)), 38, { focus: 0.62 }); }],   // across the rod, his hand in the top of frame
  // 23. "so you never have to get up": he lies in it and reaches the can without getting up
  [Wd(12, 5), (t) => {
    injuries(t); stumpOnly(); STAND.visible = true; STAND.position.set(0, 0, STZ); STAND.updateMatrixWorld(true); NET.update(hookAt(0), hookAt(1), { bars: true, sag: 0.3, W: 1.1, noWraps: true, load: { u: 0.45, d: 0.06 } });
    inBed(you, NET, t); const cup = STAND.userData.cupAt(), r = E.sio(ss(T.reach, T.reach + 0.45, t)), back = E.sio(ss(T.reach + 0.45, T.sip, t));
    const up = you.toWorldDir(0, 0, 1), chest = you.wp('upperarm01.R').lerp(you.wp('upperarm01.L'), 0.35).addScaledVector(up, 0.16);
    const inCup = cup.clone().add(V(0, CAN_H / 2 - 0.045, 0));
    if (r < 1) {   // the hand travels to the can, the can waits in the holder
      CAN.visible = true; CAN.quaternion.identity(); CAN.position.copy(cup).add(V(0, -0.045, 0));
      // the arm blends from its resting pose to the exact grip it lifts the can with, so there is no jump at the hand-off
      const keep = you.snap(you.armBones('R')); holdCan(you, inCup, UP, t, { reaching: true }); you.mix(keep, 1 - r);
      CAN.quaternion.identity(); CAN.position.copy(cup).add(V(0, -0.045, 0));
    } else holdCan(you, lerpV(inCup, chest, back).addScaledVector(up, 0.28 * Math.sin(PI * back)), lerpV(UP, up, back), t);   // lifted in an arc, clear of his chin
    you.look(lerpV(cup, chest.clone().addScaledVector(up, 0.6), back), 0.5 - 0.3 * back); face(you, 'happy', 0.4 + 0.6 * back);
    { const mid = chest.clone().lerp(cup, 0.4);   // from his right side: holder, hand and face in one frame
      cam(t, Wd(12, 5), C(13), mid.clone().add(V(-0.35, 1.05, 1.1)), mid.clone().add(V(-0.3, 0.95, 0.98)), mid.clone().add(V(0, 0.02, 0)), mid, 42); }   // eyes on the can, never at a point under his own chin; the head settles back as it comes
  }],
  // 24. "Congratulations. You just invented the hammock.": in the hammock above the ants, he looks into the lens
  [C(13), (t) => {
    injuries(t); stumpOnly(); STAND.visible = true; STAND.position.set(0, 0, STZ); STAND.updateMatrixWorld(true); NET.update(hookAt(0), hookAt(1), { bars: true, sag: 0.3, W: 1.1, noWraps: true, load: { u: 0.45, d: 0.06 } });
    inBed(you, NET, t, { blink: t < T.lens });
    const hd = you.wp('head');
    cam(t, C(13), END, hd.clone().add(V(0.9, 0.45, 1.5)), hd.clone().add(V(0.6, 0.3, 1.0)), hd.clone().add(V(-0.35, -0.35, 0)), hd.clone().add(V(-0.2, -0.2, 0)), 40, { focus: 1.1 });
    { const up = you.toWorldDir(0, 0, 1), toast = E.sio(ss(L(13), L(13) + 0.35, t)) * (1 - E.sio(ss(L(13) + 0.9, L(13) + 1.3, t)));
      const chest = you.wp('upperarm01.R').lerp(you.wp('upperarm01.L'), 0.35).addScaledVector(up, 0.16);
      const c = chest.clone().addScaledVector(up, 0.12 * toast).add(S.cam.position.clone().sub(chest).normalize().multiplyScalar(0.06 * toast));
      holdCan(you, c, up.clone().add(S.cam.position.clone().sub(c).normalize().multiplyScalar(0.25 * toast)), t); }
    you.look(S.cam.position.clone(), ss(T.lens, T.lens + 0.3, t)); you.eyes(S.cam.position.clone()); face(you, 'happy', 0.6); face(you, 'smug', ss(T.lens, T.lens + 0.3, t));
    ants(t, { ground: 200, cx: 0, cz: STZ, r: 1.0 }); }],
];
// the joins: shot A's camera at any t (so the glide into B can start from where A is), keyed by A's start time
const CAM_A = new Map([
  [0, (t) => { const u = E.out(clamp01(t / T.slap)); S.camAt(t, lerpV(V(2.2, 1.6, 2.8), V(1.35, 0.85, 1.8), u), lerpV(V(0.2, 0.15, 0.9), V(0.3, 0.12, 0.9), u), 40, { focus: 1.4 }); }],
  [C(2), (t) => cam(t, C(2), T.snap, V(-1.6, 0.75, 3.1), V(-1.4, 0.6, 2.7), V(0.1, 0.35, CHZ), V(0.15, 0.25, CHZ), 42)],
  [C(4), (t) => cam(t, C(4), C(5), V(0.6, 1.55, 2.3), V(0.45, 1.5, 2.1), V(0.1, 0.95, 0), V(0.1, 0.95, 0), 40)],   // "Clever!" flows on into the rip: he never leaves the sheet
  [C(5), (t) => cam(t, C(5), T.land - 0.05, V(0.6, 0.45, 3.4), V(0.55, 0.4, 3.2), V(0.1, 1.05, 0), V(0.15, 0.75, 0), 44)],
  [C(7), (t) => cam(t, C(7), T.plant, V(3.1, 1.55, 1.9), V(2.85, 1.4, 1.95), V(0, 0.85, 0), V(0.3, 0.45, 0.35), 42)],
  [C(9), (t) => cam(t, C(9), C(10), V(1.45, 1.75, 1.35), V(1.35, 1.7, 1.2), V(0.25, 1.0, 0), V(0.25, 1.0, 0), 42)],
]);
const BLEND = new Map([[0, 0.7], [C(2), 0.35], [C(4), 0.5], [C(5), 0.45], [C(7), 0.5], [C(9), 0.7]]);
for (let i = SHOTS.length - 2; i >= 0; i--) { const a = SHOTS[i][0], camA = [...CAM_A].find(([k]) => Math.abs(k - a) < 1e-6);
  if (camA) SHOTS.splice(i, 2, [a, joined(SHOTS[i][1], SHOTS[i + 1][1], SHOTS[i + 1][0], camA[1], BLEND.get(camA[0]))]); }

// effects on the impacts
FX.add('dust', { t0: T.fold + 0.3, at: V(0, 0.02, LZ + 0.1) });
FX.add('dust', { t0: T.land, at: V(0.5, 0.02, 0) });
FX.add('dust', { t0: T.plant, at: V(FACE_HEAD.x, 0.02, FACE_HEAD.z), n: 34 });
FX.add('splinters', { t0: T.crack, at: V(TB.x, CRACK, 0.05), dir: V(0.3, 0.6, 1), n: 22, ground: 0 });
FX.add('dust', { t0: T.crash, at: () => { const p = treeB.top.localToWorld(V(0, 2.2, 0)); p.y = 0.03; return p; }, n: 40, size: 0.32 });
FX.add('sparkle', { t0: T.reveal + 0.25, at: V(0.2, 1.2, STZ), radius: 0.45 });
// lines that need a face that acts (check.js FACE): the failures and the payoffs
const faces = [[T.fold, C(3)], [L(4), C(5)], [T.rip, C(6)], [T.flip, C(8)], [L(9), C(10)], [T.sit - 0.3, C(11)], [T.lens, END]];

window.__SHOTS = SHOTS.map((s) => +s[0].toFixed(2));
function shot(t) {
  let k = 0; for (let i = 0; i < SHOTS.length; i++) if (t >= SHOTS[i][0]) k = i;
  ANTS.visible = false; you.root.visible = true;
  SHOTS[k][1](t);
  FX.update(t); FX.root.visible = !(t >= C(11) && t < T.reveal);   // the bolt insert is later in the story: no crash dust drifting through it
}
return { shot, punch, sfx, allow, faces };
}
