// The shots of "How you invented the high heel" for LorrieEX, every cut keyed to the word clock (TIMING),
// so a real voice (timing.py --words) moves every cut onto the read by itself.
// Six beats, one per paragraph of vo.txt. Lorrie introduces and closes; the two reenactment figures carry the
// middle, always labelled on screen as a dramatisation.
import { face, faceOn } from './face.js';

export function install(K) {
const { S, M, life, lorrie, rider, court, BOOT, COURT, STILETTO, BOARD, STIRRUP, HOME, PLACE,
  TIMING, V, E, ss, clamp01, lerp, lerpV, PI, THREE, attach } = K;
const { L, LE, Wd, WdE, C, END } = S.clock(TIMING);
const cam = (t, t0, t1, p0, p1, l0, l1, fov = 40, o = {}) => { const u = E.sio(clamp01((t - t0) / Math.max(0.01, t1 - t0)));
  S.camAt(t, lerpV(p0, p1, u), lerpV(l0, l1, u), fov, o); };
// A figure held in frame from head to knees, with room for a prop beside her. The first pass framed at
// 1.2 m, which cropped everyone at the shoulders; a phone screen is 9:16, so a standing person needs
// about 3 m and a 40-44 degree lens to read. `side` slides the camera round, `push` moves it in.
function figureCam(t, t0, t1, P, o = {}) {
  const k = P.height / 1.72, eye = P.wp('head').add(V(0, -0.12 * k, 0));
  const back = o.back ?? 3.1, up = o.up ?? 0.1, side = o.side ?? 0.35, fov = o.fov ?? 42;
  const u = E.sio(clamp01((t - t0) / Math.max(0.01, t1 - t0))), push = (o.push ?? 0) * u;
  const pos = eye.clone().add(V(side + (o.sideTo ?? side), up, back - push));
  const look = (o.look || eye.clone().add(V(0, -0.28 * k, 0)));
  S.camAt(t, pos, look, fov, { focus: o.focus ?? 3.0, hand: o.hand ?? 1 });
}
const HIDE = () => { for (const P of [lorrie, rider, court]) P.root.visible = false;
  BOARD.visible = STIRRUP.visible = false; };

// key times, all read off the word clock, so a real read moves them with it
// (word numbers are 0-based within each line of shorts/high-heels/script.txt)
const T = {
  lower: Wd(0, 3),        // "high heels": she lowers the shoe
  turn: Wd(0, 9),         // "nobody knows"
  intoStirrup: Wd(1, 6),  // "used": the boot starts down
  inStirrup: Wd(1, 15),   // "stirrups": it is home
  stand: Wd(1, 18),       // "stood up to shoot"
  heelTurn: Wd(3, 16),    // "red heels": the red heel comes round
  spin: Wd(4, 3),         // "the fashion split"
  spinEnd: Wd(4, 15),     // "narrower": the display has come round to women's heels
  lift: Wd(5, 14),        // "royal status"
  lens: Wd(5, 19),        // "Would you saddle up"
};

// Presenting a shoe. The order matters: the ARM is posed first, to a point in front of the chest, and
// only then is the shoe's heel put into the fist that resulted. Posing the shoe first and the arm
// second (or each to the other's old position) leaves the grip centimetres off, which is what the
// checker measures as GRIP.
function presentShoe(P, obj, side, aim, euler) {
  P.reachTo(side, aim, { part: 'fist', dir: V(0, 0.3, 1).normalize(), palm: V(0, 0, -1), curl: 0.8, thumb: 0.45 });
  const fist = P.point('fist.' + side);
  obj.rotation.set(euler.x, euler.y, euler.z);
  obj.updateMatrixWorld(true);
  obj.position.copy(fist).sub(obj.userData.grip.clone().applyQuaternion(obj.quaternion));
  obj.updateMatrixWorld(true);
  P.touch('fist.' + side, obj, obj.userData.grip.clone());
}
// the point in front of this person's chest where a presented shoe is held, within her own reach
const chestPoint = (P, up = 0.2, out = 0.3) => P.wp('spine05').add(P.toWorldDir(0, 0, 1).multiplyScalar(out)).add(V(0, up - 0.06, 0));
const heelWorld = (obj) => { obj.updateMatrixWorld(true); return obj.localToWorld(obj.userData.grip.clone()); };

const SHOTS = [
  // 1. HOOK. Lorrie is already in frame with the stiletto up, camera pushing in. "Who invented high heels?"
  [0, (t) => {
    HIDE(); lorrie.root.visible = true;
    // she stands in front of the plinths, facing us (body +z, so ry = 0); the plinths are behind her
    M.stand(lorrie, 0.9, 0.05, 0, t, { hands: false, glance: false, energy: 0.95, k: 1 });
    const held = t < C(1) - 0.05;
    if (held) {
      // the shoe hangs, heel up, at her chest; she lowers it on "high heels" and turns it to the lens,
      // so the heel (already where the frame is) stays the thing that reads
      const drop = E.sio(ss(T.lower - 0.5, T.lower + 0.25, t));
      presentShoe(lorrie, STILETTO, 'R', chestPoint(lorrie, 0.3 - 0.14 * drop, 0.28),
        { x: -0.5 + 0.3 * drop, y: 0.5 + 0.3 * drop, z: 0.12 });
    } else {
      STILETTO.position.copy(PLACE.shoe); STILETTO.rotation.set(0, 0.35, 0);
      life.armsIdle(lorrie, t, { hands: 'down' });
    }
    lorrie.look(lerpV(STILETTO.localToWorld(V(0, 0.14, 0)), S.cam.position.clone(), ss(T.turn, T.turn + 0.6, t) * 0.85), 0.7);
    if (t > T.turn + 0.3) lorrie.eyes(S.cam.position.clone());
    face(lorrie, 'happy', 0.6); faceOn(lorrie, t, 'smug', T.turn + 0.2, { hold: 1.1 });
    const u = E.out(clamp01(t / Math.max(0.5, C(1))));
    // whole figure, plinths in frame behind her, a slow push in as she lowers the shoe
    figureCam(t, 0, C(1), lorrie, { back: 3.6, push: 0.7, side: 0.5, sideTo: 0.2, up: 0.06, focus: 3.2 }); }],

  // 2. THE RIDING TOOL. The boot goes into the stirrup and she rises on it. "Around the 10th century..."
  [C(1), (t) => {
    HIDE(); rider.root.visible = true; STIRRUP.visible = true;
    // the stirrup hangs off her RIGHT side (her right is -x, since she faces us with ry 0), at thigh
    // height: reaching down in front of her crossed her own torso, which is what SELF measures
    STIRRUP.position.set(-0.34, 0.72, 0.18);
    M.stand(rider, 0.02, 0.25, 0, t, { hands: false, glance: false, k: 2 });
    // the boot comes down from beside her hip into the stirrup, then rises with her
    const put = E.sio(ss(T.intoStirrup, T.inStirrup, t)), rise = E.sio(ss(T.stand, LE(1) - 0.2, t));
    STIRRUP.updateMatrixWorld(true);
    if (put < 1) {
      // she carries the boot to the stirrup: her hand is posed at the boot's destination, then the boot's
      // heel goes into that hand, so the two meet exactly instead of each seeking the other's old spot
      const aim = lerpV(rider.wp('spine05').add(rider.toWorldDir(-0.2, -0.14, 0.24)), STIRRUP.localToWorld(V(0, 0.02, 0)), put);
      presentShoe(rider, BOOT, 'R', aim, { x: put * PI * 0.55, y: 0.2, z: 0 });
      rider.reachTo('L', rider.wp('spine03').add(rider.toWorldDir(0.3, 0.02, 0.16)), { part: 'fist', curl: 0.7, palm: V(0, 0, 1) });
    } else {
      // she settles the boot in, then rests her right hand on the stirrup leather
      const inStirrup = STIRRUP.localToWorld(V(0, -0.055, 0));
      BOOT.rotation.set(PI * 0.55, 0.2, 0);
      BOOT.position.copy(inStirrup); BOOT.updateMatrixWorld(true);
      // the boot is on her foot, not beside it: parented like a worn thing, so her shin and thigh inside it are
      // not read as a collision (they measured 6.3 cm and 5.1 cm through it while it floated free)
      attach(rider, 'foot.R', BOOT, BOOT.position.clone(), BOOT.quaternion.clone(), BOOT.scale.clone());
      rider.reachTo('R', STIRRUP.localToWorld(V(0.02, 0.2, 0.0)), { part: 'fist', curl: 0.8, dir: V(0, 1, 0), palm: V(1, 0, 0) });
      rider.touch('fist.R', STIRRUP, V(0.02, 0.2, 0.0));
      // her left hand stays on her own hip, not across her chest
      rider.reachTo('L', rider.wp('pelvis.L').add(rider.toWorldDir(0.14, 0.12, 0.0)), { part: 'palm', curl: 0.3, palm: V(1, 0, 0) });
    }
    BOOT.position.y += rise * 0.12;
    BOOT.updateMatrixWorld(true);
    M.bend(rider, 0.06 + 0.1 * rise);
    rider.look(lerpV(STIRRUP.localToWorld(V(0, 0, 0)), V(0.2, 1.7, 1.6), rise), 0.7);
    face(rider, 'effort', 0.75);
    const lk = lerpV(STIRRUP.localToWorld(V(0, 0.03, 0)), BOOT.localToWorld(V(0, 0.05, 0)), 0.55);
    const back = E.out(clamp01((t - C(1)) / Math.max(0.8, LE(1) - C(1))));
    // start tight on the stirrup and the boot, then pull back to the rider from head to knees
    const far = rider.wp('head').add(V(-0.5, -0.6, 3.3)), farLook = rider.wp('spine03').add(V(-0.1, -0.05, 0.1));
    cam(t, C(1), C(2), lerpV(V(0.7, 0.5, 1.0), far, back), lerpV(V(0.84, 0.68, 1.4), farLook, back),
      lk, lerpV(lk.clone(), farLook, back), 40, { focus: lerp(0.6, 3.2, back), hand: 0.8 }); }],

  // 3. STATUS TAKES OVER. The heel again, now on a richly dressed figure, with Lorrie presenting it.
  [C(2), (t) => {
    HIDE(); court.root.visible = lorrie.root.visible = true;
    const pull = E.out(clamp01((t - C(2)) / 1.15));
    // the court figure faces us; her shoe is worn, so it sits under her own right foot (a fixed offset
    // from her body, not read back off her pose: reading it back gave a matrix a frame out of date)
    M.stand(court, 0.0, 0.28, 0.25, t, { hands: true, glance: false, k: 5 });
    // her shoe is WORN: parented to her own foot bone, as a worn thing is, so the foot inside its shoe is not a
    // collision the checker has to explain (it measured the foot 7.4 cm "inside" the shoe when the shoe was a
    // world object parked under her). The offset is her foot's own.
    COURT.position.copy(court.root.position).add(V(0.12, 0.001, 0.1)); COURT.rotation.set(0, 0.55, 0);
    court.root.updateMatrixWorld(true);
    attach(court, 'foot.R', COURT, COURT.position.clone(), COURT.quaternion.clone(), COURT.scale.clone());
    M.stand(lorrie, 1.0, 0.05, -0.35, t, { hands: false, glance: false, k: 3 });
    life.gesture(lorrie, t, 'point', Wd(2, 6), { at: COURT.localToWorld(V(0, 0.06, 0)), hold: 1.1 });
    lorrie.look(COURT.localToWorld(V(0, 0.12, 0)), 0.6);
    face(lorrie, 'happy', 0.75); face(court, 'smug', 0.9);
    court.look(lerpV(COURT.localToWorld(V(0, 0.2, 0)), S.cam.position.clone(), 0.5), 0.7);
    const heel = heelWorld(COURT);
    // the match cut: the heel fills the frame, then we pull back to her and Lorrie presenting it
    const far = court.wp('head').add(V(1.1, -0.5, 3.0)), farLook = court.wp('spine03').add(V(-0.05, -0.1, 0));
    cam(t, C(2), C(3), lerpV(heel.clone().add(V(0.28, 0.14, 0.3)), far, pull), lerpV(heel.clone().add(V(0.34, 0.2, 0.4)), far, pull),
      lerpV(heel, farLook, pull), lerpV(heel.clone(), farLook.clone(), pull), 42,
      { focus: lerp(0.4, 3.0, pull) }); }],

  // 4. EUROPEAN COURT. The red heel turned to the lens in a dramatised tableau. "By the late 1600s..."
  [C(3), (t) => {
    HIDE(); court.root.visible = true;
    M.stand(court, 0.0, 0.24, 0.15, t, { hands: true, glance: false, k: 4 });
    COURT.position.copy(court.root.position).add(V(0.13, 0.001, 0.13)); COURT.rotation.set(0, 0.5, 0);
    const turn = E.sio(ss(T.heelTurn, T.heelTurn + 1.1, t));          // the heel comes round as she says "red heels"
    COURT.rotation.y = 0.5 + turn * 0.85;
    court.look(lerpV(COURT.localToWorld(V(0, 0.12, 0)), S.cam.position.clone(), turn * 0.65), 0.8);
    face(court, 'smug', 1); faceOn(court, t, 'happy', Wd(3, 25), { hold: 0.9 });
    const heel = heelWorld(COURT);
    const u = E.out(clamp01((t - C(3)) / Math.max(0.9, T.heelTurn - C(3))));
    const down = ss(T.heelTurn - 0.6, T.heelTurn + 0.8, t);
    // open on her head to knees, then drop to the red heel as she says it
    const far = court.wp('head').add(V(0.45, -0.45, 2.9)), farLook = court.wp('spine03').add(V(0, -0.08, 0));
    cam(t, C(3), C(4), lerpV(V(0.9, 1.5, 2.9), V(0.55, 0.5, 1.0), u), lerpV(V(0.95, 1.45, 2.95), V(0.65, 0.62, 1.1), u),
      lerpV(farLook.clone(), heel.clone(), down), lerpV(farLook.clone(), heel.clone().add(V(0, 0.02, 0)), down), 42,
      { focus: lerp(1.0, 0.5, down) }); }],

  // 5. FASHION FLIPS. Lorrie turns the two-sided display. "Then the fashion split."
  [C(4), (t) => {
    HIDE(); lorrie.root.visible = true; BOARD.visible = true;
    BOARD.position.set(0.15, 0, 0.62);
    const spin = E.sio(ss(T.spin, T.spinEnd, t));
    BOARD.rotation.y = -1.0 + spin * PI * 0.95;
    // she stands to the RIGHT of the board and turns it with her near hand; the far edge is out of reach
    // for the other, so that arm presents the board instead (two hands, one of them 76 cm short, reads
    // as a mistake, and the checker measures it)
    // She stands OUTSIDE the board's swept circle (it turns through 170 degrees, so anything within 0.45 m of
    // its centre is inside the board at some point: an earlier stance at 0.5 m put her torso, thigh and neck
    // through it) and takes whatever bit of the board is nearest her shoulder, rather than a fixed corner that
    // swings away. 0.73 m from the centre leaves her hand 0.28 m from the edge: inside her 0.47 m reach.
    M.stand(lorrie, 0.80, 0.95, -0.55, t, { hands: false, glance: false, k: 6 });
    BOARD.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(BOARD), shR = lorrie.wp('upperarm01.R');
    const gripW = V(Math.max(bb.min.x, Math.min(bb.max.x, shR.x)), 1.15, Math.max(bb.min.z, Math.min(bb.max.z, shR.z)));
    lorrie.reachTo('R', gripW, { part: 'fist', curl: 0.85, dir: V(-1, 0, 0.2).normalize(), palm: V(0, 0, 1) });
    lorrie.touch('fist.R', BOARD, BOARD.worldToLocal(gripW.clone()));
    life.gesture(lorrie, t, 'palms', T.spin - 0.2, { hold: 2.2 });
    lorrie.look(BOARD.localToWorld(V(0, 0.75, 0)), 0.7);
    face(lorrie, 'happy', 0.6); faceOn(lorrie, t, 'smug', Wd(4, 18), { hold: 1.0 });
    // whole figure and the board together, pushing in on the turn
    const m = E.out(clamp01((t - C(4)) / 1.4));
    S.camAt(t, V(1.6 - 0.3 * m, 1.6 - 0.08 * m, 3.4 - 0.7 * m), V(0.42, 1.16, 0.56), 42, { focus: 2.4, hand: 1 }); }],

  // 6. PAYOFF. The heel up beside the boot, then straight to the lens. "So heels weren't born as women's fashion..."
  [C(5), (t) => {
    HIDE(); lorrie.root.visible = true;
    M.stand(lorrie, 0.85, 0.15, -0.15, t, { hands: false, glance: false, k: 7 });
    const lift = E.sio(ss(T.lift, T.lift + 0.9, t));
    if (lift > 0.02) {
      // she brings the shoe up beside the boot to a point at her chest, within her own reach
      presentShoe(lorrie, STILETTO, 'R', chestPoint(lorrie, 0.18 + 0.06 * lift, 0.3),
        { x: -0.5 * lift, y: 0.5 * lift, z: 0.12 * lift });
    } else { STILETTO.position.copy(PLACE.shoe); STILETTO.rotation.set(0, 0.35, 0); life.armsIdle(lorrie, t, { hands: 'down' }); }
    const lens = ss(T.lens, T.lens + 0.5, t);
    lorrie.look(lerpV(STILETTO.localToWorld(V(0, 0.14, 0)), S.cam.position.clone(), 0.4 + 0.6 * lens), 0.85);
    if (lens > 0.4) lorrie.eyes(S.cam.position.clone());
    face(lorrie, 'happy', 0.6); faceOn(lorrie, t, 'smug', T.lens + 0.25, { hold: 1.5 });
    // start on her, then move up to the lens for the question
    const u6 = E.out(clamp01((t - C(5)) / 2.2)), eye = lorrie.wp('head').add(V(0, -0.1, 0));
    S.camAt(t, V(1.45 - 0.5 * u6, 1.58 - 0.18 * u6, 2.9 - 1.2 * u6), eye.clone().lerp(S.cam.position.clone(), 0.1 + 0.55 * u6),
      42, { focus: 2.4 - 1.4 * u6, hand: 1 }); }],
];

// a real sound on every contact the story makes: shoes meeting the plinths, cloth, the board turning
// the first one lands by 0.5 s: the hook rule (check.js HOOK) wants an event early
const sfx = [
  { t: 0.18, kind: 'cloth_flop' },
  { t: T.intoStirrup + 0.5, kind: 'wood_knock' },
  { t: T.stand, kind: 'rope_creak' },
  { t: C(2) + 0.03, kind: 'whoosh' },
  { t: T.heelTurn + 0.6, kind: 'metal_clank' },
  { t: C(3) + 0.05, kind: 'cloth_flop' },
  { t: T.spin + 0.15, kind: 'rope_pull' },
  { t: T.spinEnd, kind: 'wood_knock' },
  { t: T.lift + 0.2, kind: 'cloth_flop' },
];
const punch = /^(heels|invented|nobody|knows|horses|wealth|nobility|narrower|taller|royal|status|style|saddle)$/i;
// No invented contacts: every grab is declared with P.hold / P.touch and the shoes rest on their plinths.
const allow = [];
// lines that carry the story, each needing a face that acts (check.js FACE)
const faces = [[L(0), C(1)], [C(1), C(2)], [C(2), C(3)], [C(3), C(4)], [C(4), C(5)], [C(5), END]];

window.__SHOTS = SHOTS.map((s) => +s[0].toFixed(2));
function shot(t) { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (t >= SHOTS[i][0]) k = i; SHOTS[k][1](t); }
return { shot, punch, sfx, allow, faces };
}
