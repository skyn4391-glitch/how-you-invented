// life.js: the motion kit for the 3D comedy Shorts (Grown-Ass Man and anything on rig.js).
//
// Frozen shots read as dead, so everyone keeps moving, and some of it is funny (dancing). rig.js alive() moves the spine under a degree; on a phone that is a
// statue. Everything here is sized to READ at 540x960: weight shifts you can see, glances, fidgets, talking hands,
// dances, reactions. Call order inside a shot, per person:
//
//   place(P, ...)                 root + rest pose
//   life.idle(P, t, o)            hips sway on planted feet, breathing, glances (replaces P.plant + P.alive)
//   arms:  life.armsIdle(P, t, o) | life.fidget(P, t, kind) | life.dance(P, t, style) | life.gesture(P, t, kind, t0) | your own IK
//   life.react(P, t, kind, t0)    one-off reactions on top (startle, double take, shiver, slump)
//
// Every behaviour is a pure function of t (renders are frame-exact and repeatable). k = a per-person phase so a group
// never moves in sync. And the checker: life.bodySample() logs each person's body motion in pixels, camera removed,
// so analyzer/frozen.py can flag anyone frozen on screen for 0.8 s or more.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ss = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const io = (u) => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u));
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const lerp = (a, b, u) => a + (b - a) * u;
// a "held" random value: steps to a new value every `every` s, easing over `ease` s (people move, then hold)
function held(t, every, ease, k, lo = -1, hi = 1) {
  const i = Math.floor(t / every + k), f = t / every + k - i, a = lerp(lo, hi, hash(i * 3.1 + k * 17)), b = lerp(lo, hi, hash((i + 1) * 3.1 + k * 17));
  return lerp(a, b, ss(1 - ease / every, 1, f));
}
// one-shot envelope: 0 before t0, eases in, holds, eases out
const pulse = (t, t0, inT, hold, outT) => ss(t0, t0 + inT, t) * (1 - ss(t0 + inT + hold, t0 + inT + hold + outT, t));

// ------------------------------------------------------------------ the always-on layer
// idle: feet stay planted where they are, the hips carry the weight from leg to leg (held, not a metronome sine),
// breathing lifts the chest and shoulders, the head drifts and takes a glance every few seconds.
// o.energy 0..1.5 (0.4 = calm, 1 = normal, 1.4 = restless), o.glance = false to keep the head for your own look()
export function idle(P, t, o = {}) {
  const k = o.k ?? 0, e = o.energy ?? 1, root = P.root;
  const fl = P.local(0.11, 0, 0), fr = P.local(-0.11, 0, 0);        // where the feet stand before the hips move
  const side = held(t, 3.2, 0.9, k) * 0.03 * e;                       // weight on one leg, then the other
  const bob = Math.abs(side) * 0.35;                                  // the hip drops toward the free leg
  root.position.add(P.toWorldDir(side, -bob, 0.004 * Math.sin(t * 0.7 + k)));
  root.updateMatrixWorld(true);
  root.rotateZ(-side * 2.2); root.updateMatrixWorld(true);             // the hips tilt with the weight (feet are re-planted below)
  P.rot('spine03', [0, 0, 1], side * 1.6);                             // the spine counters, so the head stays over the feet
  const br = Math.sin(t * (2 * Math.PI / 3.6) + k);                   // one breath every ~3.6 s
  P.rot('spine05', [1, 0, 0], -0.03 * br * e);
  for (const s of ['L', 'R']) { const c = P.bone['shoulder01.' + s]; if (c) P.rot('shoulder01.' + s, [0, 0, s === 'L' ? 1 : -1], 0.035 * br * e); }
  P.plant(fl, fr);
  if (o.glance !== false) {
    const yaw = held(t, 2.6, 0.35, k + 0.4) * 0.22 * e, pitch = held(t, 3.4, 0.5, k + 0.9) * 0.08 * e;
    P.rot('neck02', [0, 1, 0], yaw * 0.4); P.rot('head', [0, 1, 0], yaw * 0.6);
    P.rot('head', [1, 0, 0], pitch);
    P.rot('head', [0, 0, 1], held(t, 4.1, 0.8, k + 2.2) * 0.06 * e);  // the head tilts, people are never level
  }
  if (o.blink !== false) P.lids(P.blinkAt(t));
  root.updateMatrixWorld(true);
}

// arms at rest but alive: they hang, swing a little with the weight, and the hands keep changing (open, loose fist,
// thumb rubbing). o.hands = 'down' | 'pockets' | 'crossed' | 'behind' | 'hips'
export function armsIdle(P, t, o = {}) {
  const k = o.k ?? 0, e = o.energy ?? 1, pose = o.hands || 'down';
  if (pose === 'pockets') return handsInPockets(P, t, k);
  if (pose === 'crossed') return armsCrossed(P, t, k);
  if (pose === 'behind') return handsBehind(P, t, k);
  if (pose === 'hips') { P.handsOnHips(); return; }
  for (const s of ['L', 'R']) {
    const sg = s === 'L' ? 1 : -1, sh = P.wp('upperarm01.' + s), L = P.armLen(s);
    const swing = held(t, 2.2, 0.6, k + (s === 'L' ? 0 : 5)) * 0.08 * e, bend = 0.12 + 0.1 * (0.5 + 0.5 * held(t, 3, 1, k + 7 + sg));
    P.arm(s, sh.clone().add(P.toWorldDir(sg * 0.12, -0.97, 0.06 + bend * 0.5 + swing).normalize().multiplyScalar(L * (1 - bend * 0.25))), sh.clone().add(P.toWorldDir(sg * 0.15, -0.3, -0.5)));
    P.hand(s, P.toWorldDir(sg * 0.05, -1, 0.15 + bend), P.toWorldDir(-sg, 0, 0), 0.2 + 0.35 * (0.5 + 0.5 * held(t, 1.7, 0.4, k + sg * 3)), 0.2);
  }
}
function handsInPockets(P, t, k) {
  for (const s of ['L', 'R']) {
    const sg = s === 'L' ? 1 : -1;
    P.arm(s, P.wp('pelvis.' + s).add(P.toWorldDir(sg * 0.06, -0.06, 0.07 + 0.01 * Math.sin(t * 1.3 + k))), P.wp('upperarm01.' + s).add(P.toWorldDir(sg * 0.5, -0.3, -0.4)));
    P.hand(s, P.toWorldDir(0, -1, 0.1), P.toWorldDir(-sg, 0, 0), 0.7, 0.5);
  }
}
function armsCrossed(P, t, k) {
  const c = P.wp('spine05');
  for (const s of ['L', 'R']) {
    const sg = s === 'L' ? 1 : -1, y = s === 'L' ? 0.0 : -0.04, tap = s === 'R' ? 0.012 * Math.max(0, Math.sin(t * 9 + k)) : 0;
    P.arm(s, c.clone().add(P.toWorldDir(-sg * 0.11, -0.12 + y + tap, 0.17)), P.wp('upperarm01.' + s).add(P.toWorldDir(sg * 0.3, -0.5, 0.2)));
    P.hand(s, P.toWorldDir(-sg, 0.1, 0), P.toWorldDir(0, 0, -1), 0.4, 0.3);
  }
}
function handsBehind(P, t, k) {
  const b = P.wp('pelvis.L').lerp(P.wp('pelvis.R'), 0.5);
  for (const s of ['L', 'R']) {
    const sg = s === 'L' ? 1 : -1;
    P.arm(s, b.clone().add(P.toWorldDir(sg * 0.05, 0.05 + 0.01 * Math.sin(t * 0.8 + k), -0.16)), P.wp('upperarm01.' + s).add(P.toWorldDir(sg * 0.6, -0.4, 0.1)));
    P.hand(s, P.toWorldDir(-sg, -0.4, 0), P.toWorldDir(0, 0, -1), 0.5, 0.3);
  }
}

// ------------------------------------------------------------------ fidgets: small business for people with nothing to do
// Each one loops on its own clock; pick one per person per shot. kind:
//   scratch (head) | neck (rubs the back of his neck) | watch (checks his wrist) | glasses (pushes them up) | nose
//   heels (rocks up on his toes) | tap (taps his foot) | knuckles (cracks them) | sniff (wipes his nose on his wrist)
export function fidget(P, t, kind, o = {}) {
  const k = o.k ?? 0, per = o.every ?? 3.2, ph = ((t + k * 1.7) % per) / per, on = pulse(ph, 0.1, 0.12, 0.35, 0.15);
  armsIdle(P, t, { k, hands: o.rest || 'down', energy: 0.6 });
  const s = o.side || 'R', sg = s === 'L' ? 1 : -1, head = P.wp('head'), F = P.toWorldDir(0, 0, 1), L = P.toWorldDir(sg, 0, 0);
  const sh = P.wp('upperarm01.' + s), pole = sh.clone().add(P.toWorldDir(sg * 0.6, -0.2, 0.1));
  const go = (target, dir, palm, curl = 0.4) => {
    const W = P.wp('wrist.' + s), dst = W.clone().lerp(target, on);
    P.arm(s, dst, pole); if (on > 0.3) P.hand(s, dir, palm, curl, 0.3);
  };
  if (kind === 'scratch') {                                          // fingers scratch the side of the head
    const sc = 0.02 * Math.sin(t * 22);
    go(head.clone().addScaledVector(L, 0.09).add(V(0, 0.08 + sc, 0)).addScaledVector(F, -0.02), V(0, 1, 0).addScaledVector(L, -0.6), L.clone().negate(), 0.5);
    P.rot('head', [0, 0, 1], -sg * 0.12 * on);
  } else if (kind === 'neck') {
    go(head.clone().addScaledVector(F, -0.1).add(V(0, -0.1 + 0.015 * Math.sin(t * 7), 0)), L.clone().negate(), F.clone(), 0.3);
    P.rot('head', [1, 0, 0], 0.15 * on);
  } else if (kind === 'watch') {                                       // lifts the other wrist and looks at it
    const o2 = s === 'R' ? 'L' : 'R', w = P.wp('spine05').addScaledVector(F, 0.32).add(V(0, -0.1, 0));
    P.arm(o2, P.wp('wrist.' + o2).lerp(w.clone().addScaledVector(L, -0.05), on), P.wp('upperarm01.' + o2).add(P.toWorldDir(-sg * 0.5, -0.4, 0)));
    P.hand(o2, L.clone().multiplyScalar(1), V(0, 1, 0), 0.5, 0.3);
    if (on > 0.2) P.look(w, 0.7 * on);
  } else if (kind === 'glasses' || kind === 'nose') {
    const tip = P.wp('eye.L').lerp(P.wp('eye.R'), 0.5).addScaledVector(F, 0.06).add(V(0, kind === 'nose' ? -0.06 : 0.0, 0));
    go(tip, V(0, 1, 0), F.clone().negate(), 0.75);
  } else if (kind === 'heels') {                                       // rocks up onto his toes and back
    const up = 0.04 * Math.max(0, Math.sin(t * 4.2 + k));
    P.root.position.y += up; P.root.updateMatrixWorld(true); P.plant(null, null, up * 9);
  } else if (kind === 'tap') {
    const tap = Math.max(0, Math.sin(t * 13 + k)) * 0.045;
    P.leg('R', P.local(-0.11, 0.07 * P.scale + tap, 0.03), P.kneePole('R')); P.foot('R', -tap * 6);
  } else if (kind === 'knuckles') {
    const c = P.wp('spine05').addScaledVector(F, 0.3).add(V(0, -0.15, 0));
    for (const a of ['L', 'R']) { const g = a === 'L' ? 1 : -1; P.arm(a, c.clone().add(P.toWorldDir(g * 0.03, 0, 0)), P.wp('upperarm01.' + a).add(P.toWorldDir(g * 0.6, -0.3, -0.1))); P.hand(a, P.toWorldDir(-g, 0, 0.3), P.toWorldDir(0, 0, 1), 0.9, 0.5); }
    P.rot('neck02', [0, 0, 1], 0.12 * Math.sin(t * 3 + k));
  } else if (kind === 'sniff') {
    go(P.wp('eye.L').lerp(P.wp('eye.R'), 0.5).addScaledVector(F, 0.05).add(V(0, -0.06, 0)).addScaledVector(L, 0.04 * Math.sin(t * 9)), L.clone().negate(), V(0, -1, 0), 0.6);
  }
  P.root.updateMatrixWorld(true);
}

// ------------------------------------------------------------------ dancing (for the quiet beats, the background, the payoffs)
// style: bob (head and shoulders to a beat) | twostep (side steps, arms swinging) | sway (slow, eyes shut, arms up)
//        sprinkler | roof (raise the roof) | robot | shuffle (feet slide in and out)
// o.bpm (default 112), o.amt (0..1, how into it they are). Call AFTER place(); it plants the feet itself.
export function dance(P, t, style, o = {}) {
  const k = o.k ?? 0, bpm = o.bpm ?? 112, amt = o.amt ?? 1, beat = (t * bpm / 60 + k * 0.37), b = beat * Math.PI;
  const F = P.toWorldDir(0, 0, 1), root = P.root;
  const hit = Math.abs(Math.sin(b));                                   // 0 on the beat, 1 between: |sin| bounce
  if (style === 'twostep' || style === 'shuffle') {
    const step = Math.sin(b * 0.5) * 0.12 * amt;
    root.position.add(P.toWorldDir(step, -0.035 * (1 - hit) * amt, 0)); root.updateMatrixWorld(true);
    const lift = Math.max(0, Math.sin(b * 0.5)), lift2 = Math.max(0, -Math.sin(b * 0.5));
    const out = style === 'shuffle' ? 0.06 * Math.sin(b) : 0;
    P.leg('L', P.local(0.13 + out, 0.07 * P.scale + 0.05 * lift2 * amt, 0), P.kneePole('L')); P.foot('L');
    P.leg('R', P.local(-0.13 - out, 0.07 * P.scale + 0.05 * lift * amt, 0), P.kneePole('R')); P.foot('R');
  } else {
    const fl = P.local(0.13, 0, 0), fr = P.local(-0.13, 0, 0);
    root.position.add(P.toWorldDir(0.045 * Math.sin(b * 0.5) * amt, -(0.03 + 0.06 * (1 - hit)) * amt, 0)); root.updateMatrixWorld(true);   // knees dip on every beat, hips sway every two
    P.plant(fl, fr);
  }
  P.rot('spine01', [0, 0, 1], 0.08 * Math.sin(b * 0.5) * amt);
  P.rot('spine05', [0, 1, 0], 0.12 * Math.sin(b * 0.5 + 0.6) * amt);
  P.rot('head', [1, 0, 0], 0.2 * (1 - hit) * amt); P.rot('head', [0, 0, 1], 0.1 * Math.sin(b * 0.5) * amt);   // the head nods on the beat, tilts with the sway
  const sh = (s) => P.wp('upperarm01.' + s), pole = (s, x = 0.5, y = -0.4, z = -0.2) => sh(s).add(P.toWorldDir((s === 'L' ? 1 : -1) * x, y, z));
  if (style === 'bob' || style === 'twostep' || style === 'shuffle') {
    // elbows tucked, forearms forward, fists pumping in turn (the dad groove)
    for (const s of ['L', 'R']) { const sg = s === 'L' ? 1 : -1, alt = Math.sin(b + (s === 'L' ? 0 : Math.PI)) * amt;
      P.arm(s, sh(s).add(P.toWorldDir(sg * 0.02, -0.24 + 0.09 * alt, 0.26 + 0.06 * alt)), sh(s).add(P.toWorldDir(sg * 0.12, -0.7, -0.25)));
      P.hand(s, P.toWorldDir(-sg * 0.3, 0.2, 1), P.toWorldDir(-sg, 0, 0), 0.85, 0.5); }
    for (const s of ['L', 'R']) P.rot('shoulder01.' + s, [0, 0, s === 'L' ? 1 : -1], 0.08 * Math.max(0, Math.sin(b + (s === 'L' ? 0 : Math.PI))) * amt);   // shoulder shimmy
  } else if (style === 'sway') {
    for (const s of ['L', 'R']) { const sg = s === 'L' ? 1 : -1;
      P.arm(s, sh(s).add(P.toWorldDir(sg * (0.25 + 0.05 * Math.sin(b * 0.5)), 0.45, 0.1)), pole(s, 0.5, 0, -0.3)); P.hand(s, V(0, 1, 0), F.clone(), 0.2, 0.2); }
    P.lids(0.85);
  } else if (style === 'roof') {
    const up = 0.5 + 0.5 * Math.sin(b);
    for (const s of ['L', 'R']) { const sg = s === 'L' ? 1 : -1;
      P.arm(s, sh(s).add(P.toWorldDir(sg * 0.22, 0.15 + 0.25 * up, 0.05)), pole(s, 0.6, -0.2, -0.2)); P.hand(s, V(0, 1, 0), V(0, 1, 0), 0.1, 0.1); }
  } else if (style === 'sprinkler') {
    const sw = Math.floor(beat * 2) % 8, ang = (sw < 6 ? sw * 0.22 : (8 - sw) * 0.33) - 0.6;
    P.arm('L', P.wp('head').add(P.toWorldDir(0.07, 0.04, -0.1)), pole('L', 0.7, 0.3, 0.1)); P.hand('L', P.toWorldDir(-1, 0.3, -0.2), P.toWorldDir(0, 0, 1), 0.3, 0.3);   // hand on the back of the head
    P.arm('R', sh('R').add(P.toWorldDir(-0.55 * Math.cos(ang), 0.0, 0.55 * Math.sin(ang) + 0.1)), pole('R')); P.hand('R', P.toWorldDir(-Math.cos(ang), 0, Math.sin(ang)), V(0, -1, 0), 0.1, 0.1);
    P.rot('spine05', [0, 1, 0], ang * 0.5 * amt);
  } else if (style === 'robot') {
    const st = Math.floor(beat), a = (hash(st + k) - 0.5) * 2, c = (hash(st * 1.7 + k) - 0.5) * 2;   // snaps to a new pose every beat
    for (const s of ['L', 'R']) { const sg = s === 'L' ? 1 : -1, v = s === 'L' ? a : c;
      P.arm(s, sh(s).add(P.toWorldDir(sg * 0.28, -0.05 + 0.2 * v, 0.28)), sh(s).add(P.toWorldDir(sg * 0.4, -0.5, -0.2))); P.hand(s, P.toWorldDir(0, -1, 0), P.toWorldDir(0, 0, 1), 0, 0); }
    P.rot('head', [0, 1, 0], 0.3 * a * amt);
  }
  root.updateMatrixWorld(true);
}

// ------------------------------------------------------------------ talking hands: gestures on the stressed word
// kind: one | two | three (counts on fingers) | point (at `o.at`, default the lens) | shrug | palms (open palms out)
//       chop (hand chops down on the word) | thumbs (thumbs up) | facepalm | nope (wags a finger)
// t0 = the word's start; the gesture eases in over 0.18 s, holds o.hold (0.7 s), eases out over 0.3 s.
export function gesture(P, t, kind, t0, o = {}) {
  const hold = o.hold ?? 0.7, on = pulse(t, t0 - 0.12, 0.18, hold, 0.3);
  if (on <= 0) return 0;
  const s = o.side || 'R', sg = s === 'L' ? 1 : -1, F = P.toWorldDir(0, 0, 1), L = P.toWorldDir(sg, 0, 0), sh = P.wp('upperarm01.' + s);
  const W0 = P.wp('wrist.' + s), pole = sh.clone().add(P.toWorldDir(sg * 0.6, -0.4, -0.1));
  const to = (p) => W0.clone().lerp(p, on);
  const fingers = (ext) => {                                          // ext = list of finger numbers held straight
    for (let f = 1; f <= 5; f++) { const st = ext.includes(f); for (let j = 1; j <= 3; j++) { const b = P.bone[`finger${f}-${j}.${s}`]; if (b) b.rotation.x += st ? 0 : (f === 1 ? 0.5 : (j === 1 ? 1.25 : 1.5)) * on; } }
    P.root.updateMatrixWorld(true);
  };
  if (kind === 'one' || kind === 'two' || kind === 'three') {
    P.arm(s, to(sh.clone().addScaledVector(F, 0.3).addScaledVector(L, 0.08).add(V(0, -0.02, 0))), pole);
    P.hand(s, V(0, 1, 0).addScaledVector(F, 0.15), F.clone(), 0, 0);
    fingers(kind === 'one' ? [2] : kind === 'two' ? [2, 3] : [2, 3, 4]);
  } else if (kind === 'point' || kind === 'nope') {
    const at = o.at || P.wp('head').addScaledVector(F, 3);
    const d = at.clone().sub(sh).normalize();
    const wag = kind === 'nope' ? 0.06 * Math.sin(t * 16) : 0;
    P.arm(s, to(sh.clone().addScaledVector(d, kind === 'nope' ? 0.35 : 0.5).add(V(0, kind === 'nope' ? 0.12 : 0, 0)).addScaledVector(L, wag)), pole);
    P.hand(s, kind === 'nope' ? V(0, 1, 0) : d, kind === 'nope' ? F.clone() : V(0, -1, 0), 0, 0); fingers([2]);
  } else if (kind === 'shrug') {
    for (const a of ['L', 'R']) { const g = a === 'L' ? 1 : -1;
      P.arm(a, P.wp('wrist.' + a).lerp(P.wp('upperarm01.' + a).add(P.toWorldDir(g * 0.3, -0.3, 0.25)), on), P.wp('upperarm01.' + a).add(P.toWorldDir(g * 0.5, -0.5, -0.3)));
      P.hand(a, P.toWorldDir(g * 0.6, 0, 1), V(0, 1, 0), 0.1, 0.1); P.rot('shoulder01.' + a, [0, 0, g], 0.18 * on); }
    P.rot('head', [0, 0, 1], 0.12 * on);
  } else if (kind === 'palms') {
    for (const a of ['L', 'R']) { const g = a === 'L' ? 1 : -1;
      P.arm(a, P.wp('wrist.' + a).lerp(P.wp('upperarm01.' + a).add(P.toWorldDir(g * 0.2, -0.25, 0.32)), on), P.wp('upperarm01.' + a).add(P.toWorldDir(g * 0.5, -0.5, -0.3)));
      P.hand(a, V(0, 1, 0), F.clone(), 0.05, 0.1); }
  } else if (kind === 'chop') {
    const down = ss(t0, t0 + 0.12, t);
    P.arm(s, to(sh.clone().addScaledVector(F, 0.35).addScaledVector(L, -0.02).add(V(0, 0.05 - 0.25 * down, 0))), pole);
    P.hand(s, F.clone().add(V(0, 0.3 - 0.6 * down, 0)), L.clone().negate(), 0, 0);
  } else if (kind === 'thumbs') {
    // built in WORLD directions, so the thumb points at the sky and the fist faces the viewer however he lies or sits
    // (body-relative, a thumbs-up lying in a tub pointed at the ceiling and read as pointing). o.at = the lens or whoever
    // it's for (default: straight ahead, flattened; lying on his back, toward his feet).
    const Y = V(0, 1, 0), lying = F.y > 0.5 || F.y < -0.5;
    let Fh = o.at ? o.at.clone().sub(sh) : lying ? P.toWorldDir(0, -1, 0) : F.clone(); Fh.y = 0;
    if (Fh.lengthSq() < 1e-4) Fh = V(0, 0, 1); Fh.normalize();
    const Lh = new THREE.Vector3().crossVectors(Y, Fh).multiplyScalar(sg);
    const wpole = sh.clone().addScaledVector(Lh, 0.6).add(V(0, -0.4, 0)).addScaledVector(Fh, -0.1);
    // lying, the fist goes up on its own side of his chest: aimed across him at a lens on the far side, the upper arm
    // went straight through his chest (an early hammock cut)
    const out = sh.clone().sub(P.wp('upperarm01.' + (s === 'L' ? 'R' : 'L'))); out.y = 0; out.normalize();
    const Fl = Fh.clone().addScaledVector(out, -Math.min(0, Fh.dot(out))); if (Fl.lengthSq() > 1e-4) Fl.normalize();
    P.arm(s, to(lying ? sh.clone().addScaledVector(Fl, 0.12).addScaledVector(out, 0.1).add(V(0, 0.32, 0))
      : sh.clone().addScaledVector(Fh, 0.32).addScaledVector(Lh, 0.05).add(V(0, -0.1, 0))), lying ? sh.clone().addScaledVector(out, 0.6).add(V(0, -0.2, 0)) : wpole);
    P.hand(s, Fh.clone(), Lh.clone().negate(), 0, 0); fingers([1]);
    // the rest-pose thumb lies across the palm (about 57 deg off the fist's thumb side): aim its bones at the sky so it
    // stands straight up out of the fist, the way a thumbs-up reads
    for (const [n, c] of [['finger1-1', 'finger1-2'], ['finger1-2', 'finger1-3']]) {
      const b = P.wp(n + '.' + s), ch = P.wp(c + '.' + s), L0 = ch.distanceTo(b);
      P.aim(n + '.' + s, c + '.' + s, ch.clone().lerp(b.clone().add(V(0, L0, 0).addScaledVector(Lh, -0.25 * L0)), on)); }
    P.root.updateMatrixWorld(true);
  } else if (kind === 'facepalm') {
    const face = P.wp('eye.L').lerp(P.wp('eye.R'), 0.5).addScaledVector(F, 0.07);
    P.arm(s, to(face), pole); P.hand(s, V(0, 1, 0).addScaledVector(L, -0.3), F.clone().negate(), 0.15, 0.2);
    P.rot('head', [1, 0, 0], 0.2 * on);
  }
  P.root.updateMatrixWorld(true);
  return on;
}

// ------------------------------------------------------------------ reactions (one-offs on top of whatever else)
// startle (jumps back, arms up) | doubletake (looks, looks away, snaps back) | shiver (cold: hunched, shaking)
// slump (shoulders drop, head down) | nod (agrees, 2 nods) | laugh (shoulders bounce, head back)
export function react(P, t, kind, t0, o = {}) {
  const u = t - t0; if (u < 0) return;
  const F = P.toWorldDir(0, 0, 1);
  if (kind === 'startle') {
    const j = pulse(t, t0, 0.08, 0.25, 0.5);
    P.root.position.add(F.clone().multiplyScalar(-0.08 * j)).add(V(0, 0.05 * Math.max(0, Math.sin(Math.min(1, u / 0.25) * Math.PI)), 0)); P.root.updateMatrixWorld(true);
    P.rot('spine05', [1, 0, 0], -0.15 * j); P.rot('head', [1, 0, 0], -0.12 * j);
  } else if (kind === 'doubletake') {
    const a = pulse(t, t0, 0.15, 0.2, 0.15), b = pulse(t, t0 + 0.55, 0.06, o.hold ?? 0.8, 0.3);
    P.rot('neck02', [0, 1, 0], 0.5 * a * (o.dir ?? 1) - 0.0 * b); P.rot('head', [1, 0, 0], -0.1 * b); P.rot('spine05', [1, 0, 0], 0.08 * b);
  } else if (kind === 'shiver') {
    const e = o.amt ?? 1, sh = Math.sin(t * 41) * 0.012 * e + Math.sin(t * 29) * 0.008 * e;
    P.rot('spine05', [0, 1, 0], sh * 3); P.rot('spine05', [1, 0, 0], 0.12 * e);
    for (const s of ['L', 'R']) P.rot('shoulder01.' + s, [0, 0, s === 'L' ? 1 : -1], 0.12 * e + sh * 2);
  } else if (kind === 'slump') {
    const a = ss(t0, t0 + 0.4, t) * (1 - ss(t0 + 0.4 + (o.hold ?? 1), t0 + 0.8 + (o.hold ?? 1), t));
    P.rot('spine05', [1, 0, 0], 0.18 * a); P.rot('head', [1, 0, 0], 0.3 * a);
    for (const s of ['L', 'R']) P.rot('shoulder01.' + s, [0, 0, s === 'L' ? 1 : -1], -0.1 * a);
  } else if (kind === 'nod') {
    const a = u < 0.9 ? Math.sin(u / 0.9 * Math.PI * 2) * (1 - u / 0.9) : 0; P.rot('head', [1, 0, 0], 0.22 * Math.abs(a));
  } else if (kind === 'laugh') {
    const a = pulse(t, t0, 0.15, o.hold ?? 1.0, 0.3), bo = Math.abs(Math.sin(u * 14)) * a;
    P.rot('spine05', [1, 0, 0], -0.1 * a + 0.05 * bo); P.rot('head', [1, 0, 0], -0.2 * a); P.jaw(0.5 * a + 0.3 * bo);
    for (const s of ['L', 'R']) P.rot('shoulder01.' + s, [0, 0, s === 'L' ? 1 : -1], 0.08 * bo);
  }
  P.root.updateMatrixWorld(true);
}

// ------------------------------------------------------------------ the checker's probe
// For every visible person: head, chest, both wrists and both ankles in the person's OWN frame (so a moving camera
// can't fake life), plus the root in world space (walking counts), all scaled to on-screen pixels at that person's
// depth. analyzer/frozen.py reads these. P.hold = true marks a deliberate still (the uncanny stare).
const KEYS = ['head', 'spine05', 'wrist.L', 'wrist.R', 'foot.L', 'foot.R'];
export function bodySample(people, cam, H) {
  const out = [], inv = new THREE.Matrix4(), cpos = new THREE.Vector3();
  cam.updateMatrixWorld(true); cam.getWorldPosition(cpos);
  const fov = THREE.MathUtils.degToRad(cam.fov), ppmAt = (d) => H / (2 * d * Math.tan(fov / 2));
  for (const [name, P] of Object.entries(people)) {
    if (!P.root.visible) continue;
    const head = P.wp('head'), feet = P.wp('foot.L').lerp(P.wp('foot.R'), 0.5);
    const hN = head.clone().project(cam), fN = feet.clone().project(cam);
    if (hN.z > 1 || hN.z < -1) continue;                                // behind the camera
    const onScreen = Math.abs(hN.x) < 1 && Math.abs(hN.y) < 1, tall = Math.abs(hN.y - fN.y) * H / 2;
    if (!onScreen && !(Math.abs(fN.x) < 1 && Math.abs(fN.y) < 1)) continue;
    const d = Math.max(0.2, head.distanceTo(cpos)), ppm = ppmAt(d);
    inv.copy(P.root.matrixWorld).invert();
    const pts = KEYS.map((n) => P.wp(n).applyMatrix4(inv).multiplyScalar(ppm / P.root.scale.x).toArray().map((v) => +v.toFixed(2)));
    const rp = P.root.getWorldPosition(new THREE.Vector3()).multiplyScalar(ppm).toArray().map((v) => +v.toFixed(2));
    out.push({ n: name, px: Math.round(tall), head: onScreen, hold: !!P.hold, pts: [...pts, rp] });
  }
  return out;
}
