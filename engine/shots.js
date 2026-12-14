// The shots of "How you invented the garage door", every cut keyed to the word clock (TIMING).
// install(K) gets the scene kit from garage.js and returns shot(t), which poses the whole world for time t.
export function install(K) {
const { HG, THREE, you, gary, M, COOL, MUG, TARP, WOOD, ONE, SPR, SPR_HALF, SPR_TOPH, sprAnchor, SPR_X, SPR_TOP, SPR_Z, SEC, OPN, REM, REM2, CAR, RAIN, NOSE, BRACE, BIGNOSE,
  HS, hidden, garLight, grade, hemi, sun, scene, camAt, shakeAt, place, groundAt, GX, GW, GH, DW, DZ, life, V, E, ss, clamp01, lerp, lerpV, TIMING, Y0, driveY, CEIL0 } = K;

// ------------------------------------------------------------ word clock
const LN = TIMING.lines;
const L = (i) => LN[i].t0, LE = (i) => LN[i].t1, Wd = (i, k) => LN[i].words[k].t0, WdE = (i, k) => LN[i].words[k].t1;
const C = (i) => Math.max(0, L(i) - 0.06);                                       // cut a hair before the line starts
const END = TIMING.duration;

// ------------------------------------------------------------ captions: 1-3 words, broken at punctuation; punch words in yellow
const HI = /^(gary|tarp|through|wooden|clever|wind|face|giant|neck|springs|genius|snaps|nuts|panels|track|steals|motor|chain|remote|congratulations|invented)$/i;
const CAPS = [];
for (const l of LN) {
  let cur = []; const flush = () => { if (cur.length) CAPS.push({ t0: cur[0].t0, words: cur }); cur = []; };
  l.words.forEach((w) => { cur.push(w); if (/[,.?!]$/.test(w.w) || cur.length === 3 || (cur.length === 2 && w.w.length > 7)) flush(); });
  flush();
}
CAPS.forEach((c, i) => { c.t1 = Math.min(CAPS[i + 1] ? CAPS[i + 1].t0 : 1e9, c.words[c.words.length - 1].t1 + 0.3); });
const capEl = document.getElementById('cap');
const NOCAP = new URLSearchParams(location.search).has('nocap');   // clean frames (Tenax b-roll film strips)
function caption(t) {
  const c = CAPS.find((c) => t >= c.t0 && t < c.t1);
  if (!c) { capEl.innerHTML = ''; capEl.dataset.k = ''; return; }
  const html = c.words.map((w) => { const x = w.w.replace(/[.,?!]$/, ''); return HI.test(x.replace(/[^a-z]/gi, '')) ? `<span class="p">${x}</span>` : x; }).join(' ');
  if (capEl.dataset.k !== html) { capEl.innerHTML = html; capEl.dataset.k = html; }
  const u = clamp01((t - c.t0) / 0.09); capEl.style.transform = `scale(${0.92 + 0.08 * E.out(u)})`; capEl.style.opacity = String(0.4 + 0.6 * u);
}

// ------------------------------------------------------------ key times
const T = {};
T.tarp = Wd(1, 3) - 0.05; T.stapleCut = Wd(1, 5) - 0.05;
T.wood = L(3); T.woodShut = WdE(3, 6) - 0.05; T.hingeCut = T.woodShut - 0.32;
T.wind = Wd(5, 2); T.hit = Wd(5, 3) + 0.12; T.floorCut = T.hit + 0.55; T.nosePop = Wd(5, 7) + 0.02;
T.oneDrop = Wd(6, 4) - 0.1; T.handleCut = Math.max(Wd(6, 6) - 0.05, C(7) - 0.8);
T.lift0 = L(7) + 0.05; T.duck = Wd(7, 3) + 0.15; T.slam = Wd(7, 7) + 0.02; T.faceCut = T.slam + 0.5;
T.springs = Wd(8, 4) - 0.05; T.finger = Wd(8, 7);
T.snap = Wd(10, 2) + 0.05; T.snapCut = T.snap + 0.28; T.nuts = Wd(10, 6) + 0.1;
T.chop = Wd(11, 2); T.rollerCut = Wd(11, 7) - 0.15; T.ceilCut = Wd(11, 9) + 0.15;
T.garyIn = Wd(12, 9) - 0.08; T.slamCar = T.garyIn + 0.2; T.steal = Wd(12, 10) - 0.05; T.stare = Wd(12, 12) + 0.15;
T.letGo = Wd(12, 11) + 0.08; T.hey = LE(12) - 0.03; T.runGo = T.hey + 0.04; T.dropShut = T.letGo + 1.05;   // he lets the door go, spins round, shouts and sprints; the door slams behind him
T.carOut = Wd(13, 3) - 0.08; T.motor = Wd(13, 4) + 0.02; T.chainCut = Wd(13, 7) - 0.05;   // the car shot runs over "So you bolt"; the motor lands on "motor"
const CAR_REV = 20, CAR_FWD = 22, CAR_ROADZ = 12.2;                                  // Gary's getaway: reverse into the road, J-turn, floor it along the road
T.vroom = T.steal + Math.sqrt((2 * (CAR_ROADZ - 5.3)) / CAR_REV) + 0.04;
T.click = Wd(14, 2); T.outCut = T.click + 0.75; T.driveIn = Wd(14, 4); T.congrats = C(15); T.youJust = Wd(15, 1) - 0.06;
T.shutGo = Wd(15, 3) + 0.05; T.shut = Wd(15, 6) + 0.02;   // the door rolls down from "invented" and lands on "door"
T.pull = Wd(15, 1) - 0.1; T.craneUp = Wd(15, 4) - 0.2;      // the camera backs out of the car on "You just", then whips up to the door
window.DURATION = END;
console.log('LOG timing', JSON.stringify(Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)]))), 'dur', END);

// sound events (real recordings are laid on these by sfx/mix.py)
window.SFX_EVENTS = [
  { t: 0.0, kind: 'mower_roll', dur: C(1) }, { t: T.tarp, kind: 'tarp' }, ...Array.from({ length: 6 }, (_, i) => ({ t: T.stapleCut + 0.06 + i * 0.07, kind: 'staple' })),
  { t: C(2) + 0.55, kind: 'tarp' }, { t: T.woodShut, kind: 'wood_slam' }, { t: T.wind - 0.15, kind: 'wind' }, { t: T.hit, kind: 'face_hit' }, { t: T.hit + 0.45, kind: 'body_fall' }, { t: T.nosePop, kind: 'nose_pop' },
  { t: T.oneDrop + 0.18, kind: 'door_thud' }, { t: T.lift0, kind: 'strain' }, { t: T.slam, kind: 'door_slam' }, { t: T.springs, kind: 'spring_stretch' },
  { t: T.finger, kind: 'door_glide' }, { t: T.snap, kind: 'spring_snap' }, { t: T.nuts, kind: 'nut_hit' }, { t: T.nuts + 0.15, kind: 'door_thud' },
  ...[0, 1, 2].map((i) => ({ t: T.chop + i * 0.11, kind: 'chop' })), { t: T.rollerCut, kind: 'door_roll' },
  { t: C(12) + 0.15, kind: 'door_roll' }, { t: T.slamCar, kind: 'car_door' }, { t: T.steal - 0.1, kind: 'car_peel' }, { t: T.vroom, kind: 'car_vroom' }, { t: T.hey, kind: 'hey' }, { t: T.dropShut, kind: 'door_thud' },
  { t: T.motor + 0.12, kind: 'motor_mount' }, { t: T.chainCut, kind: 'opener_run' },
  { t: T.click, kind: 'remote_click' }, { t: T.click + 0.15, kind: 'opener_run' }, { t: T.driveIn - 0.1, kind: 'car_in' }, { t: T.shutGo, kind: 'opener_run' }, { t: T.shut - 0.15, kind: 'door_shut' },
];

// ------------------------------------------------------------ walking (planted feet along a path), from the kit's dog-attack Short
const lerpN = lerp;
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
  const u = s / (2 * Ls), bob = (o.bob ?? 0.018) * Math.cos(u * 4 * Math.PI);
  place(P, 0, 0, Math.atan2(Fs.x, Fs.z), 0); P.root.position.copy(here.p).add(V(0, -0.035 + bob, 0)); P.root.updateMatrixWorld(true);
  const Lw = V(0, 1, 0).cross(Fs).normalize();
  for (const [sd, off] of [['L', 0], ['R', 0.5]]) {
    const uu = u - off, n = Math.floor(uu), f = uu - n, plant = (m) => (m + off + 0.25) * 2 * Ls, duty = o.duty ?? 0.5;   // duty under 0.5 = a run (both feet off the ground between steps)
    let d, h = 0, pitch = 0; const k = sd === 'L' ? 1 : -1;
    if (f < duty) d = plant(n);
    else { const g = E.sio((f - duty) / (1 - duty)); d = lerpN(plant(n), plant(n + 1), g); h = lift * Math.sin(Math.PI * g); pitch = 0.35 * Math.sin(Math.PI * g) - 0.15 * g; }
    const q2 = pth.at(d), fp = q2.p.clone().add(V(0, h, 0)).addScaledVector(Lw, k * side);
    P.leg(sd, fp.clone().add(V(0, 0.07 * P.scale, 0)), P.kneePole(sd, 0.7)); P.foot(sd, pitch, Fs);
  }
  const sw = Math.sin(u * 2 * Math.PI);
  if (!o.noArms) { P.armsDown(0.15); P.rot('upperarm01.L', [1, 0, 0], 0.22 * sw); P.rot('upperarm01.R', [1, 0, 0], -0.22 * sw); }
  P.rot('spine03', [0, 1, 0], 0.06 * sw);
  return { F: Fs, Lw };
}

// ------------------------------------------------------------ small pose helpers
const PI = Math.PI;
function stand(P, x, z, ry, t, o = {}) {
  place(P, x, z, ry, o.y ?? null);
  life.idle(P, t, { k: o.k ?? 0, energy: o.energy ?? 0.9, glance: o.glance ?? true, blink: o.blink });
  if (o.hands) life.armsIdle(P, t, { k: o.k ?? 0, energy: o.energy ?? 0.9, hands: o.hands });
}
// hold an object with both hands at world points a, b (hands' fingers wrap toward `wrap`)
function twoHands(P, a, b, wrap = null, curl = 0.85) {
  for (const [s, p] of [['L', a], ['R', b]]) {
    const k = s === 'L' ? 1 : -1;
    P.arm(s, p, P.wp('upperarm01.' + s).add(P.toWorldDir(k * 0.5, -0.4, -0.3)));
    P.hand(s, wrap || P.toWorldDir(0, -0.3, 1).normalize(), P.toWorldDir(-k, 0, 0), curl, 0.5);
  }
}
// a real grip: the hand is re-aimed until its contact point lands ON `pt` (a bar in the curled fingers, or a flat palm).
// mode 'bar': the bar lies across the middle finger joints; 'palm': the palm centre presses on pt; 'pinch': index+thumb.
const FINGERS = ['1', '2', '3', '4', '5'].flatMap((f) => ['1', '2', '3'].map((j) => `finger${f}-${j}`));
function grip(P, s, pt, dir, palm, o = {}) {
  const k = s === 'L' ? 1 : -1, mode = o.mode || 'bar', curl = o.curl ?? (mode === 'bar' ? 0.95 : 0.15), thumb = o.thumb ?? 0.5;
  const pole = o.pole || P.wp('upperarm01.' + s).add(P.toWorldDir(k * 0.6, -0.4, -0.25));
  const bones = FINGERS.map((n) => P.bone[n + '.' + s]).filter(Boolean), q0 = bones.map((b) => b.quaternion.clone());
  const contact = () => {
    if (mode === 'palm') return P.wp('wrist.' + s).lerp(P.wp('finger3-1.' + s), 0.62);
    const a = P.wp('finger3-2.' + s).lerp(P.wp('finger4-2.' + s), 0.35), w = P.wp('wrist.' + s);
    return a.lerp(w, 0.12);
  };
  const w = pt.clone();
  for (let i = 0; i < 4; i++) {
    bones.forEach((b, j) => b.quaternion.copy(q0[j]));
    P.arm(s, w, pole); P.hand(s, dir, palm, curl, thumb);
    w.add(pt.clone().sub(contact()));
  }
  return w;
}
function palmNormal(P, s) {   // unit vector out of the palm
  const k = s === 'L' ? 1 : -1, W = P.wp('wrist.' + s), ax = P.wp('finger3-1.' + s).sub(W).normalize();
  return P.wp('finger5-1.' + s).sub(P.wp('finger2-1.' + s)).normalize().cross(ax).multiplyScalar(k).normalize();
}
function mugInHand(P, t, sip = 0) {
  const sh = P.wp('upperarm01.R');
  const low = P.local(-0.14, 1.03, 0.3), high = P.wp('head').add(P.toWorldDir(-0.03, -0.12, 0.12));
  const w = low.clone().lerp(high, sip);
  P.arm('R', w, sh.clone().add(P.toWorldDir(-0.5, -0.5, -0.1)));
  P.hand('R', P.toWorldDir(0.5, 0.2 + 0.4 * sip, 0.6).normalize(), P.toWorldDir(0.7, 0, -0.5).normalize(), 0.85, 0.5);
  const c = P.wp('finger3-1.R').lerp(P.wp('wrist.R'), 0.3), n = P.toWorldDir(0.55, 0, 0.35).normalize();
  MUG.visible = true; MUG.position.copy(c).addScaledVector(n, 0.045); MUG.rotation.set(0, P.root.rotation.y + PI * 0.75, 0); MUG.rotateX(-1.0 * sip);
  void t;
}
function injuries(t) {                       // the face hit swells a huge red nose; from the next line on it is bandaged
  BIGNOSE.visible = t >= T.nosePop && t < C(6); NOSE.visible = t >= C(6); BRACE.visible = t >= C(8);
  if (BIGNOSE.visible) {                       // on "face" it POPS out: 90 ms to 130 %, then wobbles down to size
    const a = t - T.nosePop, k = a < 0.09 ? 1.3 * E.out(a / 0.09) : 1 + 0.3 * Math.exp(-(a - 0.09) * 16) * Math.cos((a - 0.09) * 38);
    BIGNOSE.userData.bulb.scale.set(0.024 * k, 0.031 * k, 0.027 * k); } }
function weather(t, cpos) {
  const w = 0;
  grade.uniforms.wet.value = w; RAIN.visible = !!w; if (w) RAIN.userData.update(t, V(cpos.x, cpos.y, Math.max(cpos.z, 2.2)));
  sun.intensity = w ? 0.55 : 3.0; hemi.intensity = w ? 0.75 : 0.35; hemi.color.set(w ? '#aab8c8' : '#cfe0f5');
  scene.backgroundIntensity = w ? 0.32 : 1.0; scene.environmentIntensity = w ? 0.45 : 0.75;
}
// a person folded at the waist: bend 0..1.5 rad shared down the spine
function bendFwd(P, a) { P.rot('spine05', [1, 0, 0], a * 0.35); P.rot('spine04', [1, 0, 0], a * 0.25); P.rot('spine03', [1, 0, 0], a * 0.25); P.rot('spine02', [1, 0, 0], a * 0.15); }
const bounce = (s) => (s < 0 ? 0 : 0.08 * Math.exp(-8 * s) * Math.abs(Math.sin(s * 15)));
// lying on his back, feet at (x, z), head toward +z
const Q_STAND_BACK = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, PI, 0));
function fallBack(P, x, z, a, t, dir = 1) {        // a: 0 standing .. 1 flat on his back; dir 1: faced -z, falls to +z; -1: faced +z, falls to -z
  P.reset(); P.root.visible = true;
  const rx = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), dir * (PI / 2) * a);
  P.root.quaternion.copy(rx); if (dir > 0) P.root.quaternion.multiply(Q_STAND_BACK); P.root.position.set(x, groundAt(x, z) + 0.1 * a, z); P.root.updateMatrixWorld(true);
  const fl = 1 - Math.abs(a - 0.5) * 2;
  for (const s of ['L', 'R']) { const j = s === 'L' ? 1 : -1, ph = t * 10 + j;
    P.rot('upperarm01.' + s, [0, 0, 1], j * (0.6 + 0.9 * a + 0.4 * fl * Math.sin(ph))); P.rot('upperarm01.' + s, [1, 0, 0], -0.3 * fl);
    P.rot('upperleg01.' + s, [1, 0, 0], -0.25 * fl * (1 + Math.sin(ph * 0.8))); P.rot('lowerleg01.' + s, [1, 0, 0], 0.3 * fl); }
  P.root.updateMatrixWorld(true);
}

// ------------------------------------------------------------ the door stages, from the clock
function doors(t) {
  TARP.visible = WOOD.visible = ONE.visible = SEC.visible = OPN.visible = false; sprAnchor.visible = false; for (const s of [...SPR, SPR_HALF, SPR_TOPH]) s.visible = false;
  HS.garCeil.visible = t >= C(11); HS.strip.visible = t >= C(11);
  if (t >= T.tarp - 0.01 && t < C(3)) {
    TARP.visible = true; const u = t < C(2) ? E.out(clamp01((t - T.tarp) / 0.35)) : 1;
    for (const m of TARP.children.slice(0, 2)) { m.scale.y = Math.max(0.001, u); m.position.y = GH - (GH / 2 + 0.02) * u; }
    TARP.userData.staples.children.forEach((st, i) => { st.visible = t >= T.stapleCut + 0.05 + i * 0.03 || t >= C(2); });
  }
  if (t >= C(3) && t < C(6)) WOOD.visible = true;
  if (t >= C(6) && t < C(11) + 0.0) ONE.visible = true;
  if (t >= C(11)) SEC.visible = true;
  if (t >= T.carOut) OPN.visible = true;
}
// one-piece door: lift (m) + springs between anchor and the bottom brackets
const tmpV = new THREE.Vector3();
function setOne(lift, tilt = 0) {
  ONE.userData.slab.position.y = lift; ONE.userData.slab.rotation.z = tilt; ONE.updateMatrixWorld(true);
}
function springsOn(scale, brokenAt = -1, tBreak = 0) {
  sprAnchor.visible = true;
  SPR.forEach((s, i) => {
    const bot = ONE.userData.brackets[i].getWorldPosition(new THREE.Vector3()).add(V(0, 0.05, 0)), top = V(SPR_X[i], SPR_TOP, SPR_Z);
    s.visible = scale > 0.001;
    if (i === brokenAt) {      // the top half whips up toward its anchor
      const mid = top.clone().lerp(bot, 0.5 * Math.exp(-tBreak * 9)); s.userData.set(top, lerpV(top, mid, 1).lerp(top, clamp01(tBreak * 4) * 0.7));
    } else s.userData.set(top, lerpV(top, bot, scale));
  });
}
// sectional door: open 0..1 plus the "chop" spread
function setSec(open, chop = 0) {
  SEC.userData.pose(open);
  SEC.userData.panels.forEach((p, i) => { p.position.y += chop * 0.07 * (i - 1.5); });
  SEC.updateMatrixWorld(true);
}
function setOpener(open, t) {
  const cz = -0.15 - 2.6 * open, len = OPN.userData.len;
  const top = SEC.userData.panels[3]; top.updateMatrixWorld(true);
  const tp = top.localToWorld(V(0, 0.2, -0.03)); OPN.updateMatrixWorld(true);
  OPN.userData.pose(cz, open * 2.6 * 1.0 + t * 0, OPN.worldToLocal(tp)); void len;
}

// ------------------------------------------------------------ paths and places
const garyOut = pathP([[3.75, -1.2], [3.7, 0.6], [3.3, 2.4], [2.6, 4.2], [1.9, 6.4]]);       // the mower run
const garyTarp = pathP([[3.55, -1.6], [3.6, 0.6], [4.3, 1.9], [5.1, 2.7], [5.2, 4.0]]);      // through the tarp with your cooler
const S_WALK = 1.15;   // m/s

// ------------------------------------------------------------ the shots
function shot(t) {
  injuries(t); doors(t); garLight.intensity = 1.6;
  let cpos = V(0, 2, 5);
  const camW = (pos, look, fov, o) => { const dbg = new URLSearchParams(location.search).get('dbg');
    if (dbg === 'side' && CAR.visible) { for (const n of ['BodyDoorLColor1', 'BodyDoorRColor1']) { const d = CAR.userData.model.getObjectByName(n); if (d) d.visible = false; }
      pos = CAR.localToWorld(V(0.1, 0.95, -2.6)); look = CAR.localToWorld(V(0.1, 0.75, 0)); fov = 36; o = {}; }
    if (dbg === 'front' && CAR.visible) { for (const n of ['BodyDoorLColor1', 'BodyWindshield', 'BodyRoofPanel']) { const d = CAR.userData.model.getObjectByName(n); if (d) d.visible = false; }
      pos = CAR.localToWorld(V(1.3, 1.25, -0.75)); look = CAR.localToWorld(V(0.3, 0.85, 0)); fov = 40; o = {}; }
    cpos = pos; camAt(t, pos, look, fov, o); };

  // 1: Gary rolls your mower out; you watch, sipping coffee
  if (t < C(1)) {
    const s = 1.05 + t * S_WALK, w = walk(gary, garyOut, s, { noArms: true });
    const mp = garyOut.at(s + 0.98); M.visible = true; M.position.copy(mp.p); M.rotation.set(0, Math.atan2(mp.dir.x, mp.dir.z), 0); M.updateMatrixWorld(true);
    for (const wh of M.userData.wheels) wh.rotation.x = (s + 0.98) / M.userData.R;
    const g = M.userData.grips.map((p) => M.localToWorld(p.clone()));
    twoHands(gary, g[0], g[1], w.F.clone().add(V(0, -0.2, 0)).normalize());
    gary.look(you.wp('head'), 0.5 * ss(1.0, 1.5, t));
    const youAt = V(2.2, 0, 3.4);
    stand(you, youAt.x, youAt.z, Math.atan2(3.6 - youAt.x, 0.5 - youAt.z), t, { k: 2, glance: false });
    life.armsIdle(you, t, { k: 2, hands: 'down' });
    mugInHand(you, t, Math.sin(PI * clamp01((t - 0.9) / 1.1)) * 0.95);
    you.look(gary.wp('head'), 0.9);
    const u = t / C(1);
    camW(V(5.4 - 0.25 * u, Y0 + 1.3, 7.2 - 0.4 * u), V(2.9 - 0.2 * u, Y0 + 1.05, 1.6 + 1.0 * u), 46);
    return;
  }
  // 2: the tarp drops over the hole; then a close-up of the staples going in
  if (t < C(2)) {
    stand(you, 2.95, 1.95, PI + 0.2, t, { k: 2, hands: 'hips' });
    you.look(V(3.6, Y0 + 2.0, 0), 0.7);
    if (t < T.stapleCut) { const u = (t - C(1)) / (T.stapleCut - C(1));
      TARP.userData.update(t, null, 0, 1);
      camW(V(5.6 - 0.3 * u, Y0 + 1.4, 5.6 - 0.4 * u), V(3.3, Y0 + 1.25, 0.7), 46); return; }
    TARP.userData.update(t, null, 0, 0.6);
    const u = (t - T.stapleCut) / (C(2) - T.stapleCut);
    camW(V(2.35 + 0.2 * u, Y0 + 1.95, 1.25), V(3.55 + 0.2 * u, Y0 + 2.2, 0.05), 34, { focus: 1.6, ap: 0.003, hand: 0.5 }); return;
  }
  // 3: Gary walks right through it with your cooler
  if (t < C(3)) {
    const a = t - C(2), s = 1.15 + a * S_WALK * 1.05, w = walk(gary, garyTarp, s, { noArms: true });
    const fwd = w.F, pel = gary.wp('pelvis.L').lerp(gary.wp('pelvis.R'), 0.5);
    COOL.visible = true; COOL.position.copy(pel).addScaledVector(fwd, 0.34).add(V(0, -0.05, 0)); COOL.rotation.set(0, Math.atan2(fwd.x, fwd.z), 0); COOL.updateMatrixWorld(true);
    const h = COOL.userData.handles.map((p) => COOL.localToWorld(p.clone()));
    twoHands(gary, h[1], h[0], V(0, -1, 0));
    gary.look(you.wp('head'), 0.6 * ss(0.5, 0.9, a));
    const chest = gary.wp('spine03'), dz = chest.z - 0.07;
    TARP.userData.update(t, chest, clamp01(1 - Math.abs(dz) / 0.65) * (dz > -0.6 ? 1 : 0), 1);
    stand(you, 1.95, 2.5, PI - 0.6, t, { k: 2, hands: 'hips', glance: false });
    you.look(gary.wp('head'), 0.85);
    camW(V(6.1, Y0 + 1.45, 5.6), V(3.5, Y0 + 1.1, 0.9), 46, { hand: 0.8 }); return;
  }
  // 4: two wooden doors swing shut; close-up of the strap hinge
  if (t < C(4)) {
    const sh = E.in2(clamp01((t - (T.woodShut - 0.75)) / 0.75)), bnc = t > T.woodShut ? 0.06 * Math.exp(-(t - T.woodShut) * 7) * Math.sin((t - T.woodShut) * 30) : 0;
    const ang = (1 - sh) * 1.05 + Math.abs(bnc);
    WOOD.userData.leaves[0].rotation.y = -ang; WOOD.userData.leaves[1].rotation.y = ang;
    stand(you, 2.7, 2.3, PI - 0.2, t, { k: 2, hands: 'hips' }); you.look(V(3.6, Y0 + 1.3, 0), 0.8);
    if (t < T.hingeCut) camW(V(4.6, Y0 + 1.5, 6.6), V(3.4, Y0 + 1.25, 0.4), 46, { shake: shakeAt(t, [[T.woodShut, 0.03]]) });
    else camW(V(3.6, Y0 + 1.3, 3.1), V(3.6, Y0 + 1.15, 0), 40, { focus: 1.4, ap: 0.003, hand: 0.5, shake: shakeAt(t, [[T.woodShut, 0.05]]) });
    return;
  }
  // 5: "Clever!" low angle on him, proud
  if (t < C(5)) {
    WOOD.userData.leaves[0].rotation.y = 0; WOOD.userData.leaves[1].rotation.y = 0;
    stand(you, 3.2, 1.6, 0.25, t, { k: 2, hands: 'hips' });
    life.react(you, t, 'nod', L(4) - 0.05);
    const h = you.wp('head'); you.look(V(2.7, Y0 + 1.3, 3.2), 0.5);
    camW(V(2.75, Y0 + 0.75, 2.95), h.clone().add(V(0, 0.05, 0)), 36); return;
  }
  // 6: he unlatches the left door; the wind whips it into his face; he goes down
  if (t < T.floorCut) {
    const hx = 3.3, a = t - T.hit, TH = 0.33;
    const swing = t < T.wind ? 1.45 : t < T.hit ? 1.45 - E.in2((t - T.wind) / (T.hit - T.wind)) * (1.45 - TH) : TH + 0.4 * (1 - Math.exp(-a * 7)) + 0.05 * Math.exp(-a * 6) * Math.sin(a * 25);
    WOOD.userData.leaves[0].rotation.y = -swing; WOOD.userData.leaves[1].rotation.y = 1.45;
    const hz = Math.min(0.22, -0.72 + (t - C(5)) * 1.0);
    if (t < T.hit) {
      stand(you, hx, hz, 0.05, t, { k: 2, glance: false, energy: 0.6 });
      if (hz < 0.22) { const pth = pathP([[hx, -2], [hx, 0.22]]); walk(you, pth, hz + 2, { stride: 0.3 }); }
      mugInHand(you, t, 0.15);
      you.look(V(hx - 0.6, Y0 + 1.5, 1.6).lerp(V(2.3, Y0 + 1.6, 0.7), ss(T.wind - 0.1, T.wind + 0.15, t)), 0.8);
    } else {
      const f = E.in2(clamp01(a / 0.42));
      fallBack(you, hx, 0.22, f, t, -1); you.root.position.y += f >= 1 ? bounce(a - 0.42) : 0; you.root.updateMatrixWorld(true); you.jaw(0.5 * f);
      MUG.visible = a < 0.6; if (MUG.visible) { MUG.position.set(hx + 0.25 + a * 0.6, Y0 + Math.max(0.05, 1.05 + a * 1.2 - 4.9 * a * a), 0.5 + a * 0.4); MUG.rotation.set(a * 9, 0, a * 5); }
    }
    camW(V(4.85, Y0 + 1.45, 2.55), V(2.95, Y0 + 1.3, 0.15), 44, { shake: shakeAt(t, [[T.hit, 0.06], [T.hit + 0.42, 0.04]]) });
    return;
  }
  if (t < C(6)) {      // 6b: flat on the driveway, his nose huge and red (bandaged from the next line on)
    WOOD.userData.leaves[0].rotation.y = -1.2 - 0.03 * Math.sin(t * 2.3); WOOD.userData.leaves[1].rotation.y = 1.45;
    fallBack(you, 3.3, 0.22, 1, 0, -1); garLight.intensity = 4;
    const h = you.wp('head'), lift = ss(T.floorCut + 0.02, T.floorCut + 0.28, t);   // he lifts his head off the driveway, dazed ... then the nose pops
    you.look(h.clone().add(you.toWorldDir(0, -0.9, 0.7)), 0.75 * lift);
    you.lids(t > T.nosePop && t < T.nosePop + 0.12 ? 0.9 : 0.25); you.eyes(t > T.nosePop + 0.12 ? h.clone().add(V(0.2, 1.15, 0.3)) : V(2.9, Y0 + 3, 2.6));
    camW(h.clone().add(V(0.2, 1.15, 0.3)), h.clone().add(V(0, 0, 0.12)), 40, { hand: 0.6 }); return;
  }
  // 7: one giant door drops into the tracks; close-up on the handle, his hands come in
  if (t < C(7)) {
    const drop = t < T.oneDrop ? 2.6 : Math.max(0, 2.6 * (1 - E.in2(clamp01((t - T.oneDrop) / 0.2)))) + bounce(t - T.oneDrop - 0.2) * 0.4;
    setOne(drop);
    if (t < T.handleCut) {
      stand(you, 2.75, 2.4, PI - 0.3, t, { k: 2, hands: 'hips' }); you.look(V(3.6, Y0 + 1.6, 0), 0.8);
      camW(V(4.3, Y0 + 1.55, 7.6), V(3.45, Y0 + 1.45, 0.6), 46, { shake: shakeAt(t, [[T.oneDrop + 0.2, 0.04]]) }); return;
    }
    const a = t - T.handleCut; crouchLift(t, 0, ss(0, 0.35, a));
    const hd = ONE.userData.handle.getWorldPosition(new THREE.Vector3());
    camW(hd.clone().add(V(-0.65, 0.8, 0.4)), hd.clone().add(V(0, 0, 0.05)), 38, { focus: 1.15, ap: 0.003, hand: 0.5 }); return;
  }
  // 8: halfway up... he ducks under... it slams on his neck
  if (t < T.faceCut) {
    let lift;
    if (t < T.duck) lift = 1.45 * E.io(clamp01((t - T.lift0) / (T.duck - T.lift0 - 0.1))) + 0.012 * Math.sin(t * 45);
    else if (t < T.slam) lift = 1.45 + 0.01 * Math.sin(t * 40);
    else lift = null;
    if (t < T.duck) { setOne(lift); crouchLift(t, lift, 1); }
    else { const bend = E.io(clamp01((t - T.duck) / 0.35)); if (lift !== null) setOne(lift); pinned(t, bend, t >= T.slam ? 1 : 0); }
    if (t < T.duck) { camW(V(5.75, Y0 + 1.25, 2.15), V(3.55, Y0 + 1.05, 0.15), 44); return; }
    garLight.intensity = 4;
    camW(V(5.3, Y0 + 0.85, 2.5), V(3.55, Y0 + 1.15, 0.3), 42, { shake: shakeAt(t, [[T.slam, 0.07]]) }); return;
  }
  if (t < C(8)) {   // 8b: inside the garage, his face hanging under the door; his eyes slide to the lens
    pinned(t, 1, 1); garLight.intensity = 5;
    const h = you.wp('head'), cp = h.clone().add(V(0.22, -0.72, -0.38));
    you.eyes(lerpV(V(3.6, Y0, -0.4), cp, ss(T.faceCut + 0.35, T.faceCut + 0.7, t)));
    camW(cp, h.clone().add(V(0, -0.05, 0)), 34, { focus: cp.distanceTo(h), ap: 0.003, hand: 0.5 }); return;
  }
  // 9: inside the garage, looking out: two giant springs snap down onto the door, and he lifts it with one finger
  if (t < C(9)) {
    garLight.intensity = 5;
    const sp = E.back(clamp01((t - T.springs) / 0.4)), up = E.io(clamp01((t - T.finger) / 0.9));
    setOne(up * (GH + 0.05)); if (t >= T.springs) springsOn(Math.max(0.02, sp)); else sprAnchor.visible = false;
    oneFinger(t, up, 3.55, 1.05 + DZ);
    const u = (t - C(8)) / (C(9) - C(8));
    camW(V(3.75 - 0.15 * u, Y0 + 1.55, -4.0 + 0.25 * u), V(3.6, Y0 + 2.05, 0), 68, { hand: 0.5 }); return;
  }
  // 10: "Genius!" low angle: one finger up, the door overhead
  if (t < C(10)) {
    setOne(GH + 0.05); springsOn(1);
    oneFinger(t, 1, 3.4, 1.0 + DZ, true); life.react(you, t, 'nod', L(9));
    camW(V(2.95, Y0 + 0.7, 2.6), you.wp('head').add(V(0, 0.2, 0)), 38); return;
  }
  // 11: one shot, no cut: close on the spring ... it snaps, the camera whips down with the loose half, straight into his nuts
  if (t < C(11)) {
    garLight.intensity = 5;
    const b = t - T.snap, tilt = t > T.nuts ? -0.05 * E.out(clamp01((t - T.nuts) / 0.15)) : 0;
    setOne(GH + 0.05 - (t > T.nuts ? 0.25 * E.out(clamp01((t - T.nuts) / 0.15)) : 0), tilt);
    const bot = (t > T.nuts ? V(SPR_X[1], Y0 + GH + 0.05 + 0.17, SPR_Z) : ONE.userData.brackets[1].getWorldPosition(new THREE.Vector3()).add(V(0, 0.05, 0)));
    springsOn(1);
    const top = V(SPR_X[1], SPR_TOP, SPR_Z), Bk = lerpV(bot, top, 0.45);          // it breaks a little below the middle
    if (b >= 0) { SPR[1].visible = false; SPR_TOPH.visible = true;                  // the top half recoils up to its anchor
      SPR_TOPH.userData.set(top, lerpV(Bk, top.clone().add(V(0, -0.86, 0)), E.out(clamp01(b / 0.12))).add(V(0.03 * Math.sin(b * 70) * Math.exp(-b * 8), 0, 0))); }
    if (b < 0) oneFinger(t, 1, 3.4, 1.0 + DZ); else nutsHit(t, clamp01((t - T.nuts) / 0.3));
    const crotch = you.wp('pelvis.L').lerp(you.wp('pelvis.R'), 0.5).add(you.toWorldDir(0, -0.08, 0.16));
    const from = bot.clone(), ctrl = V(bot.x - 0.25, crotch.y + 0.55, bot.z - 0.05);   // drops off the bracket, then swings out at him
    const bz = (w) => { const q = 1 - w; return from.clone().multiplyScalar(q * q).add(ctrl.clone().multiplyScalar(2 * q * w)).add(crotch.clone().multiplyScalar(w * w)); };
    let lead = from.clone();
    if (b >= 0) {
      SPR_HALF.visible = true;
      if (t < T.nuts) {                        // the bottom half: its loose end recoils down to the bracket, then the hook rips off and it flies
        const r = E.out(clamp01(b / 0.1)), rip = Math.max(0, b - 0.08), w = E.in2(clamp01(rip / (T.nuts - T.snap - 0.08)));
        lead = bz(w); const trail = b < 0.1 ? lerpV(Bk, bot.clone().add(V(0, 0.86, 0)), r) : (w < 0.2 ? bot.clone().add(V(0, 0.86, 0)).lerp(bz(0), w / 0.2) : bz(w - 0.2));
        SPR_HALF.userData.set(trail, lead); }
      else { const a = t - T.nuts, g = crotch.clone().add(you.toWorldDir(0.15 * a, 0, 0.12 + 0.6 * a)); g.y = Math.max(Y0 + 0.07, crotch.y - 4.9 * a * a);
        SPR_HALF.userData.set(g.clone().add(you.toWorldDir(0.35, 0.1, 0.25)), g); lead = g; }
    }
    const P0 = V(SPR_X[1] - 0.95, Y0 + 3.05, SPR_Z - 1.75).add(V(0.08, 0.04, 0.12).multiplyScalar(ss(C(10), T.snap, t))), A0 = Bk.clone().add(V(0, -0.1, 0));
    const P1 = V(3.05, Y0 + 1.2, -1.75), A1 = V(3.45, Y0 + 1.0, 0.65);
    const m = E.io(clamp01((t - T.snap - 0.04) / (T.nuts - T.snap - 0.12)));
    const aim = lerpV(A0, A1, m).lerp(lead, 0.35 * Math.sin(PI * m));
    camW(lerpV(P0, P1, m), aim, 46 - 2 * m, { hand: 0.4, focus: 1.5 + m * 1.0, ap: 0.002, shake: shakeAt(t, [[T.snap, 0.04], [T.nuts, 0.06]]) }); return;
  }
  // 12: he chops it into panels; close-up of a roller in the curved track; inside as it rolls up into the ceiling
  if (t < C(12)) {
    const chop = [0, 1, 2].reduce((acc, i) => acc + Math.max(0, Math.exp(-(t - T.chop - i * 0.11) * 10) * (t >= T.chop + i * 0.11 ? 1 : 0)), 0);
    const open = t < T.ceilCut ? 0.25 * E.io(clamp01((t - T.rollerCut) / (T.ceilCut - T.rollerCut)))
      : 0.25 + 0.75 * E.io(clamp01((t - T.ceilCut) / (C(12) - T.ceilCut - 0.05)));
    setSec(open, Math.min(1, chop));
    if (t < T.rollerCut) {
      stand(you, 2.75, 1.9, PI - 0.25, t, { k: 2, glance: false, energy: 0.4 }); bendFwd(you, 0.35); you.root.updateMatrixWorld(true);
      handsOnCrotch(you); you.look(V(3.6, Y0 + 1.2, 0), 0.8);
      camW(V(5.2, Y0 + 1.5, 5.3), V(2.95, Y0 + 1.15, 1.2), 44, { hand: 0.6, shake: shakeAt(t, [[T.chop, 0.03]]) }); return;
    }
    if (t < T.ceilCut) { const p = SEC.userData.panels[1], r = p.localToWorld(V(GW / 2 + 0.035, -GH / 8 + 0.06, -0.04));
      garLight.intensity = 5;
      camW(V(GX + DW / 2 - 0.62, Y0 + 1.6, DZ - 1.45), V(GX + DW / 2 + 0.035, Y0 + 2.25, DZ - 0.25), 46, { focus: 1.35, ap: 0.002, hand: 0.5 }); return; }
    stand(you, 3.5, 2.6, PI - 0.1, t, { k: 2, glance: false, energy: 0.4 }); bendFwd(you, 0.3); you.root.updateMatrixWorld(true); handsOnCrotch(you);
    garLight.intensity = 5;
    camW(V(3.6, Y0 + 1.0, -3.4), V(3.6, Y0 + 2.0, 1.5), 54, { hand: 0.6 }); return;
  }
  // 13: you get out to haul the door up; Gary creeps to your open car door ... jumps in, slams it, and reverses off with it
  if (t < T.carOut) {
    const P = you, drop = E.in2(clamp01((t - T.letGo - 0.12) / (T.dropShut - T.letGo - 0.12)));
    const open = t < T.garyIn ? 0.24 + 0.28 * E.io(clamp01((t - C(12) - 0.1) / 1.5)) : 0.52 * (1 - drop);
    let hold = null;
    if (t >= T.letGo) { setSec(0.52); const e0 = SEC.userData.panels[0]; hold = { L: e0.localToWorld(V(-0.3, -GH / 8, 0)), R: e0.localToWorld(V(0.3, -GH / 8, 0)) }; }
    setSec(open); if (t < T.letGo) haulDoor(P, t, open);
    CAR.visible = true; CAR.scale.setScalar(CS);
    getaway(t);
    if (t < T.garyIn) {
      CAR.userData.doorL.open(1);
      const g = clamp01((t - C(12)) / (T.garyIn - C(12)));
      const w = walk(gary, garySneak, 0.2 + g * (garySneak.L - 0.2), { stride: 0.24, lift: 0.05, noArms: true });
      bendFwd(gary, 0.4); gary.root.updateMatrixWorld(true); gary.armsDown(0.5);
      gary.look(P.wp('head'), 0.6); void w;
      P.look(SEC.userData.panels[0].localToWorld(V(0, 0, 0)), 0.6);
      camW(V(2.75, Y0 + 3.1, 11.4), V(2.55, Y0 + 0.75, 3.4), 46, { hand: 0.7 }); return;
    }
    CAR.userData.doorL.open(1 - E.in2(clamp01((t - (T.slamCar - 0.16)) / 0.16)));
    seat(gary, t, { hands: 'wheel', look: CAR.localToWorld(V(-6, 1, 0)) });
    const back = ss(T.garyIn, T.garyIn + 0.3, t), stare = ss(T.stare, T.stare + 0.3, t);
    const cp = V(3.95, Y0 + 1.15, -2.4);
    const carSeen = CAR.localToWorld(V(0, 0.8, 0));
    if (t < T.letGo) {
      const over = P.wp('head').add(P.toWorldDir(-1.0, -0.15, -0.45));            // over his right shoulder: a neck can't turn 180
      P.look(SEC.userData.panels[0].localToWorld(V(0, 0, 0)).lerp(over, back), 0.95); void stare;
      P.eyes(carSeen);
      if (t > T.steal) P.jaw(0.35 * ss(T.steal, T.steal + 0.2, t));
    } else chase(P, t, carSeen, hold);
    const sink = E.io(clamp01((t - T.letGo - 0.1) / (T.dropShut - 0.15 - T.letGo - 0.1)));   // the lens sinks with the door edge: he stays in view under it, the slam lands at the lens
    camW(lerpV(cp, V(3.72, Y0 + 0.3, -1.45), sink), lerpV(V(3.05, Y0 + 1.35, 3.2), V(3.3, Y0 + 0.8, 5.5), sink), 46, { hand: 0.6, shake: shakeAt(t, [[T.slamCar, 0.015], [T.dropShut, 0.035]]) }); return;
  }
  // 14: a motor bolted to the ceiling; then the chain runs and drags the door up
  if (t < C(14)) {
    weather(t, V(3.6, Y0 + 2, 1.0)); garLight.intensity = 5;
    const drop = E.back(clamp01((t - T.motor) / 0.3));
    OPN.userData.head.position.y = -0.04 + (1 - drop) * 0.9; OPN.userData.head.visible = t >= T.motor - 0.3;
    OPN.userData.light.emissiveIntensity = t > T.motor + 0.35 ? 2.2 : 0;
    const open = E.io(clamp01((t - T.chainCut - 0.1) / (C(14) - T.chainCut)));
    setSec(open * 0.95); setOpener(open * 0.95, t);
    if (t < T.chainCut) camW(V(2.95, Y0 + 1.35, -1.55), V(3.6, Y0 + 2.45, -3.7), 46, { hand: 0.5, shake: shakeAt(t, [[T.motor + 0.3, 0.03]]) });
    else { const cz = OPN.userData.carriage.getWorldPosition(new THREE.Vector3());
      const rz = OPN.position.z, ry = OPN.position.y;                              // under the rail by the motor: the chain and carriage race at the lens
      camW(V(GX + 0.26, ry + 0.07, -2.85), V(GX - 0.02, ry - 0.1, -1.1), 40, { hand: 0.4, focus: 1.6, ap: 0.0008 }); void cz; }   // behind the motor, down the rail: panels stop short of the lens
    return;
  }
  // 15: in your car: a thumb on the remote ... the door rolls up and you drive straight in
  if (t < C(15)) {
    OPN.visible = true; garLight.intensity = 3;
    const open = E.io(clamp01((t - T.click - 0.15) / 1.3)); setSec(open * 0.95); setOpener(open * 0.95, t); OPN.userData.light.emissiveIntensity = t > T.click ? 2.2 : 0;
    CAR.visible = true; CAR.scale.setScalar(CS); const cz = carIn(t); carAt(CAR_X(cz), cz); CAR.userData.spin((CAR_IN0 - cz) / CS);
    if (t < T.outCut) {
      // over his right shoulder: the remote up in his hand, the garage door ahead through the windshield; thumb presses, the door starts up
      seat(you, t, { hands: 'remote', look: null });
      const r = REM.getWorldPosition(new THREE.Vector3()), head = you.wp('head');
      const door = V(GX, Y0 + 1.2, DZ);
      you.look(r.clone().lerp(door, ss(T.click + 0.12, T.click + 0.4, t)), 0.8); you.eyes(r.clone().lerp(door, ss(T.click + 0.1, T.click + 0.3, t)));
      const cp = CAR.localToWorld(V(0.32, 1.2, 0.56)), aim = r.clone().add(V(0, 0.075, 0));
      camW(cp, aim, 30, { focus: cp.distanceTo(r), ap: 0.0012, hand: 0.35 }); void head; return;
    }
    seat(you, t, { hands: 'wheel', look: V(GX, Y0 + 1.2, -2) });
    camW(V(3.85, Y0 + 1.3, 11.0), V(3.65, Y0 + 1.0, 0.5), 40, { hand: 0.5 }); return;
  }
  // 16: in the seat he nods to the lens on "Congratulations"; the camera backs out of the car over the hood, then suddenly cranes up
  //     over the roof: behind the car the garage door rolls down and slams shut on "door"
  OPN.visible = true; OPN.userData.light.emissiveIntensity = 2.2; garLight.intensity = 4.5;
  { const shut = E.in2(clamp01((t - T.shutGo) / (T.shut - T.shutGo))); setSec(0.95 * (1 - shut)); setOpener(0.95 * (1 - shut), t); }
  CAR.visible = true; CAR.scale.setScalar(CS); { const cz = carIn(t); carAt(CAR_X(cz), cz); CAR.userData.spin((CAR_IN0 - cz) / CS); }
  seat(you, t, { hands: 'wheel', look: null });
  const head = you.wp('head'), pull = E.io(clamp01((t - T.pull) / (T.craneUp - T.pull))), up = E.io(clamp01((t - T.craneUp) / 0.38));
  const ws = CAR.userData.model.getObjectByName('BodyWindshield'); if (ws) ws.visible = false;   // the tinted glass turns his eyes red: leave it out (the wipers still read as a windshield)
  const c0 = CAR.localToWorld(V(1.15, 1.17, 0.12)), c1 = CAR.localToWorld(V(2.05, 1.32, 0.05)), c2 = CAR.localToWorld(V(2.15, 2.34, 0.0));   // the back wall is just past the nose
  const door = V(GX, Y0 + 0.55, DZ + 0.2), cp = lerpV(lerpV(c0, c1, pull), c2, up);
  const aim = head.clone().add(V(0, -0.1 + 0.05 * pull, 0)).lerp(door, up);
  you.look(head.clone().lerp(c0, 1), 0.95 * ss(C(15) - 0.05, C(15) + 0.25, t) * (1 - 0.6 * up)); you.eyes(t < T.craneUp ? c0 : c1);   // after the crane he keeps looking ahead, not rolled up at the lens
  life.react(you, t, 'nod', Wd(15, 0) + 0.1);
  camW(cp, aim, 36 + 8 * up, { focus: cp.distanceTo(up > 0.5 ? door : head), ap: 0.0014 * (1 - up), hand: 0.4, shake: shakeAt(t, [[T.shut, 0.035]]) });
}
// ------------------------------------------------------------ poses used above
function crouchLift(t, lift, reach) {       // squatting at the handle, lifting the door by `lift`
  const P = you; place(P, 3.6, 0.62 + DZ, PI); const dip = Math.max(0, 0.42 - lift * 0.3);
  P.root.position.y -= dip; P.root.updateMatrixWorld(true);
  P.plant(P.local(0.15, dip, 0.03).setY(Y0), P.local(-0.15, dip, -0.03).setY(Y0));
  bendFwd(P, 0.55 - lift * 0.25); P.root.updateMatrixWorld(true);
  const H = ONE.userData.handle, hd = H.getWorldPosition(new THREE.Vector3());
  for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1, rest = P.wp('upperarm01.' + s).add(P.toWorldDir(k * 0.12, -0.45, 0.3));
    const bar = H.localToWorld(V(-k * 0.085, 0, 0.05));                      // on the handle bar, inside its two legs
    const pt = rest.lerp(bar, E.out(reach)).add(V(0, 0.06 * (1 - reach), 0.08 * (1 - reach)));
    grip(P, s, pt, V(0, -1, -0.35).normalize(), V(0, 0, -1), { curl: 0.15 + 0.85 * ss(0.45, 0.85, reach), thumb: 0.3 + 0.5 * reach, pole: P.wp('upperarm01.' + s).add(P.toWorldDir(k * 0.7, -0.2, -0.1)) }); }
  P.look(hd, 0.5); P.jaw(0.25 * (lift > 0.1 ? 1 : 0)); P.alive(t, 2, 0.5, { eyes: false });
  if (lift > 0.1) { P.lids(0.55); P.root.position.x += 0.004 * Math.sin(t * 50); P.root.updateMatrixWorld(true); }
}
function pinned(t, bend, slammed) {         // bent under the door; once slammed, the door's bottom edge sits on the back of his neck
  const P = you; place(P, 3.6, 0.75 + DZ, PI);
  P.plant(P.local(0.14, 0, 0.02), P.local(-0.14, 0, -0.02));
  bendFwd(P, 1.45 * bend); P.root.updateMatrixWorld(true);
  const neck = P.wp('neck01'); const dz = DZ - 0.06 - neck.z; P.root.position.z += dz * bend; P.root.updateMatrixWorld(true);
  P.plant(V(3.74, Y0, 0.75 + DZ), V(3.46, Y0, 0.75 + DZ)); P.root.updateMatrixWorld(true);
  if (slammed) {
    const n = P.wp('neck01').lerp(P.wp('neck02'), 0.6); setOne(n.y + 0.075 - Y0 + (t - T.slam < 0.25 ? bounce(t - T.slam) * 0.5 : 0));
    for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1, sh = P.wp('upperarm01.' + s); const sw = 0.05 * Math.sin(t * 2.2 + k);
      P.arm(s, sh.clone().add(P.toWorldDir(k * 0.08 + sw, 0, 0)).add(V(0, -0.62, 0)), sh.clone().add(P.toWorldDir(k * 0.3, -0.2, -0.3))); P.hand(s, V(0, -1, 0), P.toWorldDir(-k, 0, 0), 0.3, 0.2); }
    P.lids(t - T.slam < 0.4 ? 1 : 0.15); P.jaw(0.2);
  } else {
    for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1, sh = P.wp('upperarm01.' + s);
      const edge = ONE.userData.slab.localToWorld(V(-k * 0.34, -0.012, -0.02));        // palms flat under the door's bottom edge, pushing up
      grip(P, s, edge, V(0, 0.15, -1).normalize(), V(0, 1, 0), { mode: 'palm', curl: 0.1, thumb: 0.2, pole: sh.clone().add(P.toWorldDir(k * 0.6, -0.2, -0.2)) }); }
  }
}
function oneFinger(t, up, x, z, proud = false) {   // he lifts the door with one finger (right index up)
  const P = you; stand(P, x, z, proud ? 0.2 : PI, t, { k: 2, glance: false, energy: 0.6 });
  const sh = P.wp('upperarm01.R');
  const edge = ONE.userData.slab.localToWorld(V(0.25, -0.01, -0.035));      // the middle of the door's bottom edge, right of centre
  const touching = !proud && edge.y < sh.y + 0.62;
  const tgt = proud ? sh.clone().add(P.toWorldDir(-0.12, 0.62, 0.22)) : touching ? edge : sh.clone().add(V(-0.1, 0.62, -0.15));
  const w = tgt.clone();
  const bones = FINGERS.map((n) => P.bone[n + '.R']).filter(Boolean), q0 = bones.map((b) => b.quaternion.clone());
  for (let i = 0; i < (touching ? 4 : 1); i++) {
    bones.forEach((b, j) => b.quaternion.copy(q0[j]));
    P.arm('R', w, sh.clone().add(P.toWorldDir(-0.5, -0.4, -0.2)));
    P.hand('R', V(0, 1, 0), proud ? P.toWorldDir(0, 0, 1) : V(0, 0, -1), 0.9, 0.6);
    for (let j = 1; j <= 3; j++) { const b = P.bone['finger2-' + j + '.R']; if (b) b.rotation.x -= 0.9 * (j === 1 ? 0.9 : 1.2); }   // straighten the index
    P.root.updateMatrixWorld(true);
    if (touching) { const tip = P.wp('finger2-3.R').add(P.wp('finger2-3.R').sub(P.wp('finger2-2.R')).multiplyScalar(0.9)); w.add(tgt.clone().sub(tip)); }
  }
  if (proud) P.armsDown(0.1, ['L']); else { P.armsDown(0.1, ['L']); }
  if (!proud) P.look(ONE.userData.slab.localToWorld(V(0, 0.3, 0)), 0.5);
}
function nutsHit(t, hit) {
  const P = you; stand(P, 3.4, 1.0 + DZ, PI, t, { k: 2, glance: false, energy: 0.4 });   // faces into the garage, where the spring is
  const k = E.out(hit);
  P.root.position.y -= 0.35 * k; P.root.updateMatrixWorld(true);
  P.plant(P.local(0.1, 0.35 * k, 0).setY(Y0), P.local(-0.1, 0.35 * k, 0).setY(Y0));
  bendFwd(P, 0.9 * k); P.root.updateMatrixWorld(true);
  if (hit > 0) { handsOnCrotch(P); P.jaw(0.7 * k); P.lids(0.4 + 0.5 * k); }
  else { P.armsDown(0.1); life.react(P, t, 'startle', T.snap + 0.25); P.look(V(4.8, Y0 + 2.5, -0.2), 0.8 * ss(T.snapCut, T.snapCut + 0.2, t)); }
}
function handsOnCrotch(P) {
  const c = P.wp('pelvis.L').lerp(P.wp('pelvis.R'), 0.5).add(P.toWorldDir(0, -0.1, 0.15));
  for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1; P.arm(s, c.clone().add(P.toWorldDir(k * 0.04, 0, 0)), P.wp('upperarm01.' + s).add(P.toWorldDir(k * 0.5, -0.3, -0.2)));
    P.hand(s, P.toWorldDir(-k * 0.3, -1, 0.2).normalize(), P.toWorldDir(0, 0, -1), 0.4, 0.3); }
}
// ------------------------------------------------------------ the car (Khronos Car Concept, central driving seat), scaled to fit the garage
const CS = 0.87, CAR_Z0 = 5.3, CAR_IN0 = 6.2, CAR_PARK = -0.36 - (CAR.userData.len * CS) / 2;
const SEAT = V(0.24, 0.40, 0), PEDAL = 1.02;
function getaway(t) {        // reverses hard down the drive, the back swings out into the road (J-turn), then floors it along the road (-x: across behind you)
  const tB = T.vroom - 0.04;
  if (t < tB) {
    const rev = t < T.steal ? 0 : 0.5 * CAR_REV * (t - T.steal) ** 2, u = clamp01(rev / (CAR_ROADZ - CAR_Z0));
    carAt(GX + 0.4 * ss(0.5, 1, u), CAR_Z0 + rev, PI / 2 + (PI / 2) * E.io(ss(0.45, 1, u)));
    CAR.userData.spin(-rev / CS); return;
  }
  const a = t - tB, fwd = 0.5 * CAR_FWD * a * a;
  carAt(GX + 0.4 - fwd, CAR_ROADZ + 0.15 * Math.exp(-a * 8), PI + 0.03 * Math.sin(a * 30) * Math.exp(-a * 5));
  CAR.userData.spin((fwd - (CAR_ROADZ - CAR_Z0)) / CS);
}
function carAt(x, z, ry = PI / 2) {          // wheels on the ground: height and nose pitch from the ground under the front and rear axles
  const xf = 1.25 * CS, xr = -1.55 * CS, c = Math.cos(ry), s = Math.sin(ry);
  const yf = groundAt(x + xf * c, z - xf * s), yr = groundAt(x + xr * c, z - xr * s);
  CAR.position.set(x, yr + (yf - yr) * (-xr / (xf - xr)), z); CAR.rotation.set(0, ry, Math.atan2(yf - yr, xf - xr)); CAR.updateMatrixWorld(true); }
const CAR_X = () => GX + 0.02;                                                  // dead centre: the car is 2.36 m wide, the opening 2.72
const carIn = (t) => lerp(CAR_IN0, CAR_PARK, E.io(clamp01((t - T.driveIn) / 1.75)));
const garySneak = pathP([[0.3, 9.4], [1.2, 8.0], [2.05, 6.5]]);
// someone in the driving seat: hips on the seat, leaning back, feet on the pedals; hands on the wheel, or the right one up with the remote
function seat(P, t, o = {}) {
  const sc = 0.93; P.reset(); P.root.visible = true; P.root.scale.setScalar(sc);
  const o0 = CAR.localToWorld(V(0, 0, 0)), fwd = CAR.localToWorld(V(1, 0, 0)).sub(o0).normalize();
  P.root.position.set(0, 0, 0); P.root.rotation.set(0, Math.atan2(fwd.x, fwd.z), 0); P.root.updateMatrixWorld(true);
  const hip = P.wp('pelvis.L').lerp(P.wp('pelvis.R'), 0.5);
  P.root.position.copy(CAR.localToWorld(SEAT.clone())).sub(hip); P.root.updateMatrixWorld(true);
  P.rot('spine05', [1, 0, 0], -0.2); P.rot('spine04', [1, 0, 0], -0.05); P.rot('neck01', [1, 0, 0], 0.18);
  for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1;
    const foot = CAR.localToWorld(V(PEDAL, 0.42, k * -0.11));       // in the footwell, behind the front axle (1.32 put his shoes under the nose)
    P.leg(s, foot, P.wp('lowerleg01.' + s).add(V(0, 0.6, 0)).addScaledVector(fwd, 0.4)); P.foot(s, 0.35, fwd); }
  const W = CAR.localToWorld(CAR.userData.wheel.clone());
  const rim = (k) => CAR.localToWorld(CAR.userData.wheel.clone().add(V(-0.02, 0.02, k * -0.15)));
  const pressing = o.hands === 'remote' && pressRemote(P, t);
  const hands = pressing ? ['L'] : ['L', 'R'];
  for (const s of hands) { const k = s === 'L' ? 1 : -1, pt = rim(k);
    grip(P, s, pt, V(0, 1, 0).addScaledVector(fwd, 0.3).normalize(), W.clone().sub(pt).normalize(), { curl: 0.95, thumb: 0.6, pole: P.wp('upperarm01.' + s).add(P.toWorldDir(k * 0.5, -0.5, -0.2)) }); }
  if (o.look) P.look(o.look, 0.7);
  P.alive(t, 2, 0.5);
}
// the remote is held like a key fob: a fist round its lower half, the button end sticking out past the index knuckle; the thumb presses it
function pressRemote(P, t) {
  const up = V(0, 1, 0), fwd = CAR.localToWorld(V(1, 0, 0)).sub(CAR.localToWorld(V(0, 0, 0))).normalize();
  const sh = P.wp('upperarm01.R'), raise = ss(C(14) - 0.1, T.click - 0.3, t);
  const pt = sh.clone().add(P.toWorldDir(0.14, -0.24 + 0.2 * raise, 0.3 + 0.12 * raise));            // the fist, out in front of his chest, rising
  const A = up.clone().multiplyScalar(0.75).addScaledVector(fwd, 0.6).normalize();                  // the fob's long axis: tilted forward
  const left = P.toWorldDir(1, 0, 0).normalize();
  const dir = fwd.clone().addScaledVector(A, -fwd.dot(A)).normalize();
  grip(P, 'R', pt, dir, left.clone().addScaledVector(up, 0.25).normalize(), { mode: 'bar', curl: 0.95, thumb: 0.1, pole: sh.clone().add(P.toWorldDir(-0.6, -0.6, -0.1)) });
  P.root.updateMatrixWorld(true);
  const kn = P.wp('finger2-1.R').sub(P.wp('finger5-1.R')).normalize();                              // along the knuckles, pinky -> index
  const ctr = P.wp('finger3-2.R').lerp(P.wp('finger4-2.R'), 0.35).lerp(P.wp('wrist.R'), 0.12);
  const th = P.wp('finger1-2.R');
  const zAx = th.clone().sub(ctr); zAx.addScaledVector(kn, -zAx.dot(kn)).normalize();               // the face looks toward the thumb
  const yAx = kn.clone(), xAx = yAx.clone().cross(zAx).normalize();
  REM.visible = true; REM.scale.setScalar(1.1);
  REM.matrix.identity(); REM.position.copy(ctr).addScaledVector(yAx, 0.03).addScaledVector(zAx, -0.004);
  REM.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAx, yAx, zAx)); REM.updateMatrixWorld(true);
  const press = ss(T.click - 0.06, T.click, t) * (1 - ss(T.click + 0.14, T.click + 0.22, t));
  REM.userData.btn.position.z = 0.009 - 0.0025 * press;
  const btn = REM.localToWorld(V(0, 0.012, 0.012 - 0.0025 * press));
  REM.userData.led.emissiveIntensity = t > T.click && t < T.click + 0.35 ? 3 : 0;
  // the thumb: hovering just over the button, then down onto it on the click
  const on = btn.clone().addScaledVector(zAx, 0.02 * (1 - press) + 0.008);
  P.aim('finger1-1.R', 'finger1-2.R', btn.clone().addScaledVector(zAx, 0.034).addScaledVector(yAx, -0.03));   // the thumb's base rides above the face
  const aimAt = on.clone();
  for (let i = 0; i < 6; i++) {
    P.aim('finger1-2.R', 'finger1-3.R', aimAt);
    const j3 = P.wp('finger1-3.R'), j2 = P.wp('finger1-2.R'), tip = j3.clone().add(j3.clone().sub(j2).normalize().multiplyScalar(0.02));
    aimAt.add(on.clone().sub(tip).multiplyScalar(0.8));
  }
  if (location.search.includes('dbg=log')) { const f = (v) => v.toArray().map((x) => x.toFixed(3)).join(','), j3 = P.wp('finger1-3.R'), j2 = P.wp('finger1-2.R');
    console.log('LOG fob t', t.toFixed(2), 'btn', f(btn), 'tip', f(j3.clone().add(j3.clone().sub(j2).normalize().multiplyScalar(0.02))), 'dist', j3.distanceTo(on).toFixed(3)); }
  return true;
}
// both palms under the door's bottom edge, lifting it overhead
// he lets the door go: his hands leave the edge as he spins round over his right shoulder, shouts "Hey!" with a hand out
// at the car, and sprints down the drive after it (the door drops and slams behind him)
const RUN = pathP([[3.5, 0.36], [3.25, 5.0]]);
function chase(P, t, car, hold) {
  const ryRun = Math.atan2(RUN.at(0.5).dir.x, RUN.at(0.5).dir.z), tr = t - T.runGo;
  const turn = E.io(clamp01((t - T.letGo - 0.04) / 0.32)), ry = lerp(PI, ryRun, turn);   // PI -> ~0 the short way round, through his right (+x)
  const s = tr > 0 ? 1.7 * tr + 2.6 * tr * tr : 0, Ls = 0.55;
  if (tr <= 0) stand(P, 3.5, 0.36, ry, t, { k: 2, glance: false, energy: 0.6 });
  else walk(P, RUN, s, { stride: Ls, lift: 0.16, duty: 0.36, bob: 0.035, side: 0.08, noArms: true });
  bendFwd(P, 0.3 * ss(T.runGo - 0.08, T.runGo + 0.2, t)); P.root.updateMatrixWorld(true);
  const free = E.io(ss(T.letGo, T.letGo + 0.3, t)), pump = ss(T.runGo - 0.05, T.runGo + 0.15, t), ph = s / (2 * Ls);
  for (const sd of ['L', 'R']) { const k = sd === 'L' ? 1 : -1, sh = P.wp('upperarm01.' + sd);
    const sw = Math.sin(ph * 2 * PI + (sd === 'L' ? 0 : PI)) * pump;                  // arms swing opposite the legs
    const run = sh.clone().add(P.toWorldDir(k * 0.1, -0.36 + 0.08 * Math.abs(sw), 0.1 + 0.26 * sw));
    P.arm(sd, hold[sd].clone().lerp(run, free), sh.clone().add(P.toWorldDir(k * 0.5, -0.3, -0.45)));
    if (free > 0.4) P.hand(sd, P.toWorldDir(0, -0.2, 1).normalize(), P.toWorldDir(-k, 0, 0), 0.75, 0.4); }
  { const hd = P.wp('head'), to = car.clone().sub(hd).setY(0).normalize();             // flung up and out toward the car: high enough to read from behind
    life.gesture(P, t, 'point', T.hey - 0.02, { at: hd.clone().addScaledVector(to, 0.9).add(V(0, 1.1, 0)).addScaledVector(P.toWorldDir(1, 0, 0), 0.5), hold: 0.4, side: 'L' }); }   // "Hey!": a hand flung out at the car
  P.look(car, 0.9 * ss(T.letGo, T.letGo + 0.25, t)); P.eyes(car);
  P.jaw(0.65 * ss(T.hey - 0.06, T.hey, t) * (1 - ss(T.hey + 0.35, T.hey + 0.55, t)) + 0.25 * ss(T.hey + 0.4, T.hey + 0.6, t));
}
function haulDoor(P, t, open) {
  stand(P, 3.5, 0.36, PI, t, { k: 2, glance: false, energy: 0.4 });
  const e0 = SEC.userData.panels[0], edgeY = e0.localToWorld(V(0, -GH / 8, 0)).y - Y0;
  bendFwd(P, Math.max(0, 0.55 - edgeY * 0.35)); P.root.updateMatrixWorld(true);
  for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1, sh = P.wp('upperarm01.' + s);
    const pt = e0.localToWorld(V(-k * 0.3, -GH / 8 + 0.004, 0.0));                // he faces the door (-z), so his left hand is on world -x
    grip(P, s, pt, V(0, 0.2, -1).normalize(), V(0, 1, 0), { mode: 'palm', curl: 0.12, thumb: 0.2, pole: sh.clone().add(P.toWorldDir(k * 0.6, -0.4, -0.2)) }); }
}

// ------------------------------------------------------------ STAGED GAG (a demo of what goes wrong without the checkers): "the first time the door went up, it took the whole house with it"
const GAG = new URLSearchParams(location.search).get('gag');
const GAG_DUR = 4.2;
function gagHouse(t) {   // looks like an engine bug, not a joke: the house is "parented" to the door, static camera, nobody reacts
  injuries(T.oneDrop + 0.3); ONE.visible = true; garLight.intensity = 1.6;
  const pull = E.io(clamp01((t - 0.25) / 1.3));
  const lift = 1.45 * pull + 0.012 * Math.sin(t * 45) * (t < 1.55 ? 1 : 0);
  // the house follows the door 1:1 ... then keeps going at the same speed after the door stops (no easing, no physics)
  let up = Math.max(0, lift - 0.05);
  if (t > 1.55) up += 1.9 * (t - 1.55);
  if (t > 2.6) up += 0.55;                       // a one-frame snap upward, like a bad keyframe
  if (Math.abs(t - 3.3) < 0.034) up -= 1.2;      // and one frame where it pops back
  HG.position.y = up; HG.rotation.z = 0; HG.updateMatrixWorld(true);
  ONE.position.y = up; ONE.updateMatrixWorld(true);
  setOne(lift);
  crouchLift(t, lift, 1);                        // he keeps lifting as if nothing is wrong; his arms chase the handle
  camAt(t, V(4.7, Y0 + 1.45, 9.6), V(3.2, Y0 + 2.5, 0), 50, {});
}
if (GAG === 'houselift') window.DURATION = GAG_DUR;

// ------------------------------------------------------------ STAGED everyday bugs (demo) (garage.html?film=1&gag=<name>, still at a time inside the named shot)
const BUGS = {
  wall: () => { you.root.position.x = 2.2; you.root.position.z = -0.05; you.root.updateMatrixWorld(true); },     // half of him inside the facade
  tpose: () => { const p = you.root.position.clone(), r = you.root.rotation.y; you.reset(); you.root.position.copy(p); you.root.rotation.set(0, r, 0); you.root.updateMatrixWorld(true); }, // rest pose, no animation
  carsink: () => { CAR.position.y -= 0.62; CAR.rotation.x = 0.06; CAR.updateMatrixWorld(true); },                       // car half under the driveway
  float: () => { gary.root.position.y += 0.75; gary.root.updateMatrixWorld(true); },                                  // Gary floating, the mower still on the ground
  headback: () => { const h = gary.b('head'); h.rotation.y += Math.PI; gary.root.updateMatrixWorld(true); },             // video 2 re-creation: Gary's head on backwards
  hands: () => { for (const k of ['L', 'R']) you.b('wrist.' + k).rotation.y += Math.PI; you.root.updateMatrixWorld(true); }, // video 2 re-creation: hands grabbing the wrong way round
  carwall: () => { const dx = +(new URLSearchParams(location.search).get('dx') || 1.3); CAR.position.x += dx; CAR.updateMatrixWorld(true); you.root.position.x += dx; you.root.updateMatrixWorld(true); },          // video 2 re-creation: the car drives in through the wall beside the door
  behindseat: () => { you.root.position.add(you.toWorldDir(0, 0.16, -0.55)); you.root.updateMatrixWorld(true); },            // video 2 re-creation: driving from behind his own seat
  clay: () => { if (!scene.overrideMaterial) { scene.overrideMaterial = new THREE.MeshLambertMaterial({ color: '#c9c2b6' }); } },   // breakdown pass: untextured clay, lights + shadows kept
  wire: () => { if (!scene.overrideMaterial) { scene.overrideMaterial = new THREE.MeshBasicMaterial({ color: '#8fd3ff', wireframe: true }); scene.background = new THREE.Color('#0b1220'); sun.castShadow = false; } },  // breakdown pass: wireframe
  v1: () => {   // fake "first draft": flat grey untextured world, no shadows, stiff unanimated bodies
    for (const P of [you, gary]) { const p = P.root.position.clone(), r = P.root.rotation.clone(); P.reset(); P.root.position.copy(p); P.root.rotation.copy(r); P.root.updateMatrixWorld(true); }
    if (!scene.overrideMaterial) { scene.overrideMaterial = new THREE.MeshLambertMaterial({ color: '#bdb8ae' }); sun.castShadow = false; }
  },
};
window.__shot = shot;
// ?freeze=<s>: hold the whole scene at that moment and orbit the camera round it over 10 s (video 2's build breakdown)
const FRZ = new URLSearchParams(location.search).get('freeze');
const orbit = (t) => { const u = Math.min(1, t / 10), a = 0.15 - 0.6 * u, k = ss(0.5, 1, u), R = 10.2 - 4.4 * k;
  const tg = lerpV(V(3.1, Y0 + 1.05, 3.0), V(3.5, Y0 + 1.3, 0.8), k);
  camAt(t, V(tg.x + Math.sin(a) * R, tg.y + 1.45 - 0.3 * u, tg.z + Math.cos(a) * R), tg, 40, { hand: 0.35 });
  if (new URLSearchParams(location.search).has('logpos') && window.__cam) { const pr = (v) => { const q = v.clone().project(window.__cam); return [+((q.x + 1) / 2).toFixed(4), +((1 - q.y) / 2).toFixed(4)]; };
    console.log('LOG guy ' + t.toFixed(3) + ' ' + JSON.stringify([pr(you.wp('head').add(V(0, 0.14, 0))), pr(you.root.position.clone())])); } };
return (t0) => { const t = FRZ ? +FRZ : t0; REM.scale.setScalar(1); MUG.visible = COOL.visible = M.visible = REM.visible = REM2.visible = CAR.visible = false; you.root.scale.setScalar(1); gary.root.scale.setScalar(1);
  { const ws = CAR.userData.model.getObjectByName('BodyWindshield'); if (ws) ws.visible = true; } CAR.userData.doorL.open(0); if (GAG === 'houselift') { gagHouse(t); capEl.innerHTML = ''; return; } HG.position.y = 0; HG.rotation.z = 0; ONE.position.y = 0; shot(t); if (BUGS[GAG]) BUGS[GAG](t); if (FRZ) orbit(t0); if (GAG === 'clay' || GAG === 'wire' || GAG === 'plain' || NOCAP) { capEl.innerHTML = ''; return; } caption(t); };
}
