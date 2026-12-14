// face.js: expressions for the MakeHuman cast. The rig has real face bones (measured 12-12 by which skin each one
// carries: lab.html?view=probe): mouth corners (levator05), upper lip sides and middle (oris03, oris05), lower lip
// (oris01, oris07), nose wings (levator06), cheeks (risorius03), brows (oculi01), lids (orbicularis03/04) and the jaw.
// Each expression moves those bones by small offsets in the head's own frame, so it works the same standing, lying or
// upside down, and stacks on top of P.alive (blinks) and talking.
//
//   import { face, faceOn } from './face.js';
//   face(you, 'pain', 1, { t });                 // hold an expression (0..1 strength); call AFTER the body pose
//   faceOn(you, t, 'shock', T.crack, { hold: 1.2 });   // eases in on a word, holds, eases out (like life.gesture)
//   face(you, { smile: 0.6, browUp: 0.4 });      // or mix the parts yourself
//
// Expressions: happy | smug | effort | shock | pain | relief | cold | angry | worried | disgust | sleepy
// Parts: smile, frown, smirk (one side; o.side), grin (teeth), press (lips together), sneer, browUp, browDown,
//        browAngry (inner ends down), browWorry (inner ends up), squint, wide (eyes open wide), jaw, puff (blow out)
import * as THREE from 'three';
import { FACES } from './rig.js';

const ss = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const pulse = (t, t0, inT, hold, outT) => ss(t0, t0 + inT, t) * (1 - ss(t0 + inT + hold, t0 + inT + hold + outT, t));

export const EXPR = {
  happy:   { smile: 1, squint: 0.25, browUp: 0.2 },
  smug:    { smirk: 1.3, squint: 0.4, browUp: 0.15, press: 0.3, headBack: 0.07 },
  effort:  { grin: 0.9, browAngry: 0.8, browDown: 0.4, squint: 0.65, press: 0 },
  shock:   { wide: 1, browUp: 1, jaw: 0.5, frown: 0.2 },
  pain:    { grin: 0.7, browWorry: 0.9, squint: 0.85, jaw: 0.12, sneer: 0.4 },
  relief:  { smile: 0.45, squint: 0.55, browWorry: 0.3, jaw: 0.14, headBack: 0.08 },
  cold:    { press: 0.9, frown: 0.5, browWorry: 0.5, squint: 0.2, chatter: 1 },
  angry:   { browAngry: 1, browDown: 0.5, sneer: 0.5, press: 0.7, frown: 0.3, squint: 0.3 },
  worried: { browWorry: 1, frown: 0.5, press: 0.3 },
  disgust: { sneer: 1, frown: 0.6, browAngry: 0.4, squint: 0.45, headBack: 0.05 },
  sleepy:  { squint: 0.8, browUp: 0.1 },
};

// offsets per part, in face units (about a centimetre on a 1.8 m person), head frame: x = his left, y = up, z = out
// of the face. [bone, x, y, z] with x mirrored for .R bones.
const PARTS = {
  smile:  [['levator05', 0.99, 1.32, -0.77], ['risorius03', 0.22, 0.77, 0.33], ['oris03', 0.33, 0.33, -0.11], ['oris07', 0.44, 0.55, -0.22]],
  frown:  [['levator05', 0.11, -1.1, -0.11], ['oris03', 0, -0.22, 0], ['oris07', 0, -0.55, 0]],
  grin:   [['levator05', 0.7, 0.1, -0.3], ['oris03', 0.25, 0.3, 0.05], ['oris05', 0, 0.3, 0.05], ['oris01', 0, -0.45, 0], ['oris07', 0.2, -0.4, 0], ['risorius03', 0.15, 0.2, 0.1]],
  press:  [['oris05', 0, -0.44, -0.11], ['oris03', 0, -0.33, -0.11], ['oris01', 0, 0.55, -0.11], ['levator05', -0.33, 0, -0.11]],
  sneer:  [['levator06', 0.11, 0.77, 0.11], ['oris03', 0.11, 0.55, 0]],
  browUp: [['oculi01', 0, 1.21, 0.11]],
  browDown: [['oculi01', 0, -0.88, 0.11]],
  puff:   [['risorius03', 0.35, 0, 0.3], ['oris05', 0, 0, 0.3], ['oris01', 0, 0, 0.3], ['levator05', -0.2, 0, 0.2]],
};

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// move bone n by (x, y, z) face units in the head frame
function nudge(P, n, x, y, z, a) {
  const b = P.bone[n]; if (!b || !a) return;
  const head = P.b('head'), k = P.scale / 100 * a;
  const o = head.localToWorld(V(0, 0, 0)), d = head.localToWorld(V(x * k, y * k, z * k)).sub(o);
  const wp = b.getWorldPosition(V(0, 0, 0)), p0 = b.parent.worldToLocal(wp.clone()), p1 = b.parent.worldToLocal(wp.add(d));
  b.position.add(p1.sub(p0)); b.updateMatrixWorld(true);
}

// apply expression `what` (a name from EXPR, or a {part: amount} mix) at strength amt. o.t drives the cold chatter.
export function face(P, what, amt = 1, o = {}) {
  if (!what || amt <= 0) return;
  FACES.set(P, Math.max(FACES.get(P) || 0, amt));   // for check.js FACE
  const mix = typeof what === 'string' ? EXPR[what] : what; if (!mix) throw new Error('face: no expression ' + what);
  const head = P.b('head'), fwd = V(0, 0, 1).transformDirection(head.matrixWorld);
  for (const [part, w0] of Object.entries(mix)) {
    const w = w0 * amt; if (!w) continue;
    if (PARTS[part]) for (const [n, x, y, z] of PARTS[part]) {
      if (P.bone[n]) nudge(P, n, x, y, z, w);
      else for (const sd of ['L', 'R']) nudge(P, n + '.' + sd, sd === 'L' ? x : -x, y, z, w);
    }
    else if (part === 'smirk') {   // one corner up and back, the other flat
      const sd = o.side || 'L', g = sd === 'L' ? 1 : -1;
      nudge(P, 'levator05.' + sd, 1.0 * g, 1.45, -0.9, w); nudge(P, 'risorius03.' + sd, 0.22 * g, 0.9, 0.33, w); nudge(P, 'oris03.' + sd, 0.22 * g, 0.26, 0, w);
    }
    else if (part === 'browAngry' || part === 'browWorry') {   // tilt each brow about the face's forward axis
      const k = part === 'browAngry' ? 1 : -1;
      P.wrot('oculi01.L', fwd, 0.5 * k * w); P.wrot('oculi01.R', fwd, -0.5 * k * w);
      if (part === 'browWorry') nudge(P, 'oculi01.L', 0, 0.35, 0, w), nudge(P, 'oculi01.R', 0, 0.35, 0, w);
    }
    else if (part === 'squint') { P.lids(0.42 * w); for (const sd of ['L', 'R']) { const lo = P.bone['orbicularis04.' + sd]; if (lo) lo.rotation.x -= 0.25 * w; } }
    else if (part === 'wide') { for (const sd of ['L', 'R']) { const up = P.bone['orbicularis03.' + sd]; if (up) up.rotation.x -= 0.16 * w; } }
    else if (part === 'jaw') P.jaw(w);
    else if (part === 'chatter') P.jaw(0.06 * w * (0.5 + 0.5 * Math.sin((o.t ?? 0) * 55)));
    else if (part === 'headBack') P.wrot('head', V(1, 0, 0).transformDirection(head.matrixWorld), -w);
  }
  P.root.updateMatrixWorld(true);
}

// an expression on a beat: eases in over 0.15 s from t0, holds o.hold (0.8 s), eases out over 0.35 s. Returns the weight.
export function faceOn(P, t, what, t0, o = {}) {
  const w = pulse(t, t0 - 0.05, o.in ?? 0.15, o.hold ?? 0.8, o.out ?? 0.35) * (o.amt ?? 1);
  face(P, what, w, { ...o, t }); return w;
}
