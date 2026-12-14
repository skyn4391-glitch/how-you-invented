// Motion clips on our MakeHuman people (12-10). Plays Quaternius Universal Animation Library clips (CC0,
// engine/assets/anim/ual1 + ual2) on a rig.js person: the source mannequin plays the clip off-screen, and every frame its
// bone rotations (relative to its own rest pose) are copied onto the matching MakeHuman bones.
// Rest poses differ (their T/A pose vs MakeHuman's), so at setup the person is first bent into the source's rest
// pose (each bone aimed down the same direction), and the clip's rotations are applied on top of that.
//   const lib = await loadMotions();            // both libraries, clips by name
//   const mo = retarget(P, lib);                // once per person
//   mo.play('Walk_Loop', t);                    // pose P at time t of a clip (P.root placement is kept)
//   mo.blend([['Sitting_Enter', t1, 1 - w], ['Sitting_Idle_Loop', t2, w]]);   // mix clips
// Then rig.js helpers (look, arm IK, hand) can still adjust the pose afterwards.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const LIBS = [
  { url: './assets/anim/ual2/UAL2_Standard.glb', map: {
    pelvis: 'root', spine_01: 'spine05', spine_02: 'spine03', spine_03: 'spine01', neck_01: 'neck01', Head: 'head',
    clavicle_l: 'clavicle.L', upperarm_l: 'upperarm01.L', lowerarm_l: 'lowerarm01.L', hand_l: 'wrist.L',
    clavicle_r: 'clavicle.R', upperarm_r: 'upperarm01.R', lowerarm_r: 'lowerarm01.R', hand_r: 'wrist.R',
    thigh_l: 'upperleg01.L', calf_l: 'lowerleg01.L', foot_l: 'foot.L', thigh_r: 'upperleg01.R', calf_r: 'lowerleg01.R', foot_r: 'foot.R' },
    tips: { spine_01: 'spine_02', spine_02: 'spine_03', spine_03: 'neck_01', neck_01: 'Head', hand_l: 'middle_01_l', hand_r: 'middle_01_r', foot_l: 'ball_l', foot_r: 'ball_r', Head: null } },
  { url: './assets/anim/ual1/AnimationLibrary_Godot_Standard.glb', map: {
    'DEF-hips': 'root', 'DEF-spine001': 'spine05', 'DEF-spine002': 'spine03', 'DEF-spine003': 'spine01', 'DEF-neck': 'neck01', 'DEF-head': 'head',
    'DEF-shoulderL': 'clavicle.L', 'DEF-upper_armL': 'upperarm01.L', 'DEF-forearmL': 'lowerarm01.L', 'DEF-handL': 'wrist.L',
    'DEF-shoulderR': 'clavicle.R', 'DEF-upper_armR': 'upperarm01.R', 'DEF-forearmR': 'lowerarm01.R', 'DEF-handR': 'wrist.R',
    'DEF-thighL': 'upperleg01.L', 'DEF-shinL': 'lowerleg01.L', 'DEF-footL': 'foot.L', 'DEF-thighR': 'upperleg01.R', 'DEF-shinR': 'lowerleg01.R', 'DEF-footR': 'foot.R' },
    tips: { 'DEF-spine001': 'DEF-spine002', 'DEF-spine002': 'DEF-spine003', 'DEF-spine003': 'DEF-neck', 'DEF-neck': 'DEF-head', 'DEF-handL': 'DEF-f_middle01L', 'DEF-handR': 'DEF-f_middle01R', 'DEF-footL': 'DEF-toeL', 'DEF-footR': 'DEF-toeR', 'DEF-head': null } },
];
// fingers: MakeHuman finger1 = thumb, 2 index, 3 middle, 4 ring, 5 pinky; three segments each
const FING = ['thumb', 'index', 'middle', 'ring', 'pinky'];
for (const [k, f] of FING.entries()) for (const seg of [1, 2, 3]) for (const [sd, ls] of [['L', 'l'], ['R', 'r']]) {
  LIBS[0].map[`${f}_0${seg}_${ls}`] = `finger${k + 1}-${seg}.${sd}`;
  LIBS[1].map[f === 'thumb' ? `DEF-thumb0${seg}${sd}` : `DEF-f_${f}0${seg}${sd}`] = `finger${k + 1}-${seg}.${sd}`;
}
// target tip for a bone's direction (the bone it points at); MakeHuman's chain skips the "02" twist bones
const TGT_TIP = { root: null, spine05: 'spine03', spine03: 'spine01', spine01: 'neck01', neck01: 'head', head: null,
  'wrist.L': 'finger3-1.L', 'wrist.R': 'finger3-1.R', 'foot.L': 'toe3-1.L', 'foot.R': 'toe3-1.R' };

export async function loadMotions() {
  const out = { clips: {}, libs: [] };
  for (const L of LIBS) {
    const g = await loader.loadAsync(L.url), src = g.scene;
    src.updateMatrixWorld(true);
    const bones = {}; src.traverse((o) => { if (o.isBone) bones[o.name] = o; });
    const rest = {}; for (const n in bones) rest[n] = { q: bones[n].getWorldQuaternion(new THREE.Quaternion()), p: bones[n].getWorldPosition(new THREE.Vector3()) };
    const restLocal = []; src.traverse((o) => { if (o.isBone) restLocal.push([o, o.quaternion.clone(), o.position.clone()]); });
    const lib = { ...L, src, bones, rest, restLocal, mixer: new THREE.AnimationMixer(src), cur: null };
    out.libs.push(lib);
    for (const c of g.animations) if (!out.clips[c.name]) out.clips[c.name] = { clip: c, lib };
  }
  out.names = Object.keys(out.clips);
  out.dur = (n) => out.clips[n].clip.duration;
  return out;
}

// pose the source mannequin at time t of clip n (t is clamped, or wrapped for *_Loop clips)
function sample(M, n, t) {
  const c = M.clips[n]; if (!c) throw new Error('no motion clip ' + n);
  const L = c.lib, d = c.clip.duration;
  const tt = /Loop/.test(n) ? ((t % d) + d) % d : Math.max(0, Math.min(d - 1e-4, t));
  for (const [b, q, p] of L.restLocal) { b.quaternion.copy(q); b.position.copy(p); }
  L.mixer.stopAllAction(); const a = L.mixer.clipAction(c.clip); a.reset(); a.play(); L.mixer.setTime(tt);
  L.src.updateMatrixWorld(true);
  return L;
}

// The torso's real outer shape (shirt/jeans), measured once from the skinned mesh: for each spine bone, a polar profile
// in that bone's own frame (height along the bone x angle around it -> outer radius). Forearms and hands get pushed
// out to that surface plus a margin, so folded arms rest ON the shirt instead of passing through it.
const SPINE = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'];
const OWNER = (n) => /^spine0[1-5]$/.test(n) ? n : /^breast|^clavicle/.test(n) ? 'spine01' : n === 'root' ? 'spine05' : null;
const NA = 48, BH = 0.015;   // angle bins, height bin (m, world)
function torsoProfile(P) {
  if (P._torso) return P._torso;
  P.reset();
  const meshes = P.meshes.filter((m) => /suit/.test(m.name) && m.isSkinnedMesh);
  const use = meshes.length ? meshes : P.meshes.filter((m) => /body/.test(m.name));
  const pts = {}; for (const n of SPINE) pts[n] = [];
  const v = new THREE.Vector3();
  for (const m of use) {
    const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight, bones = m.skeleton.bones;
    for (let i = 0; i < si.count; i++) {
      let best = 0, bi = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > best) { best = w; bi = si.getComponent(i, k); } }
      const own = bi >= 0 && OWNER(bones[bi].name); if (!own) continue;
      m.getVertexPosition(i, v); m.localToWorld(v); pts[own].push(P.b(own).worldToLocal(v.clone()));
    }
  }
  const prof = [];
  for (const n of SPINE) {
    const b = P.b(n), sc = b.getWorldScale(new THREE.Vector3()).y, bh = BH / sc, L = pts[n]; if (L.length < 30) continue;
    let y0 = Infinity, y1 = -Infinity; for (const q of L) { y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
    const NH = Math.max(1, Math.ceil((y1 - y0) / bh)), R = Array.from({ length: NH }, () => new Float32Array(NA));
    for (const q of L) { const h = Math.min(NH - 1, Math.floor((q.y - y0) / bh)), a = ((Math.atan2(q.z, q.x) / (2 * Math.PI)) * NA + NA) % NA | 0;
      R[h][a] = Math.max(R[h][a], Math.hypot(q.x, q.z)); }
    for (const row of R) { const c = row.slice(); for (let a = 0; a < NA; a++) row[a] = Math.max(c[a], c[(a + 1) % NA], c[(a + NA - 1) % NA]); }   // fill gaps
    prof.push({ b, sc, y0, bh, NH, R });
  }
  return (P._torso = prof);
}
// push world point X out of the torso; returns the world offset (zero vector if outside)
function torsoPush(prof, X, margin) {
  let best = new THREE.Vector3(), bl = 0;
  for (const p of prof) {
    const l = p.b.worldToLocal(X.clone()), hf = (l.y - p.y0) / p.bh - 0.5; if (hf < -0.5 || hf > p.NH - 0.5) continue;
    const h0 = Math.max(0, Math.min(p.NH - 1, Math.floor(hf))), h1 = Math.min(p.NH - 1, h0 + 1), th = Math.max(0, Math.min(1, hf - h0));
    const af = ((Math.atan2(l.z, l.x) / (2 * Math.PI)) * NA + NA) % NA - 0.5, a0 = (Math.floor(af) + NA) % NA, a1 = (a0 + 1) % NA, ta = af - Math.floor(af);
    const rr = (h) => p.R[h][a0] * (1 - ta) + p.R[h][a1] * ta, Rr = rr(h0) * (1 - th) + rr(h1) * th + margin / p.sc;
    const r = Math.hypot(l.x, l.z); if (r >= Rr || Rr <= 0) continue;
    const k = r > 1e-5 ? Rr / r : 1, lo = new THREE.Vector3(r > 1e-5 ? l.x * k : 0, l.y, r > 1e-5 ? l.z * k : Rr);
    const d = p.b.localToWorld(lo).sub(X); if (d.length() > bl) { bl = d.length(); best = d; }
  }
  return best;
}

export function retarget(P, M) {
  const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), V = new THREE.Vector3();
  torsoProfile(P);   // measure the clothes NOW (it resets the pose); doing it lazily blanked the first rendered frame
  // ---- setup, per source library: bend P (at the origin, unturned) into that library's rest pose
  const keepPos = P.root.position.clone(), keepQ = P.root.quaternion.clone();
  const per = new Map();
  for (const L of M.libs) {
    P.root.position.set(0, 0, 0); P.root.quaternion.identity(); P.reset();
    const pairs = Object.entries(L.map).filter(([s, t]) => L.bones[s] && P.bone[t]);
    // source tip for a bone = the next mapped bone below it in the hierarchy, or the explicit tip
    const tipOf = (s) => { if (s in L.tips) return L.tips[s] && L.bones[L.tips[s]] ? L.tips[s] : null;
      const kids = []; L.bones[s].traverse((o) => { if (o !== L.bones[s] && o.isBone && L.map[o.name]) kids.push(o); });
      return kids.length ? kids[0].name : null; };
    for (const [s, t] of pairs) {   // top-down (map order is parent first)
      const ts = tipOf(s); let tt = TGT_TIP[t]; if (tt === undefined) { const kid = pairs.find(([s2]) => s2 === ts); tt = kid ? kid[1] : null; }
      if (!ts || !tt || !P.bone[tt]) continue;
      const sd = L.rest[ts].p.clone().sub(L.rest[s].p).normalize();
      const td = P.wp(tt).sub(P.wp(t)).normalize();
      const ang = td.angleTo(sd); if (ang > 1e-4) P.wrot(t, new THREE.Vector3().crossVectors(td, sd).normalize(), ang);
    }
    P.root.updateMatrixWorld(true);
    const alignedW = {}; for (const [, t] of pairs) alignedW[t] = P.b(t).getWorldQuaternion(new THREE.Quaternion());
    const alignedLocal = []; P.model.traverse((o) => { if (o.isBone) alignedLocal.push([o, o.quaternion.clone(), o.position.clone()]); });
    const srcHip = L.rest[pairs[0][0]].p, tgtHip = P.wp('root');
    per.set(L, { pairs, alignedW, alignedLocal, k: tgtHip.y / srcHip.y, hipY: tgtHip.y });
  }
  P.root.position.copy(keepPos); P.root.quaternion.copy(keepQ); P.reset();

  // world rotations of the mapped target bones for clip n at time t (relative to P.root), plus the hip offset
  function evalClip(n, t) {
    const L = sample(M, n, t), S = per.get(L), W = {};
    for (const [s, tg] of S.pairs) W[tg] = L.bones[s].getWorldQuaternion(new THREE.Quaternion())
      .multiply(_q.copy(L.rest[s].q).invert()).multiply(S.alignedW[tg]);
    const hp = L.bones[S.pairs[0][0]].getWorldPosition(new THREE.Vector3()).multiplyScalar(S.k);
    return { W, hip: hp, S };
  }
  function apply(W, hip, S, o) {
    for (const [b, q, p] of S.alignedLocal) { b.quaternion.copy(q); b.position.copy(p); }
    P.root.updateMatrixWorld(true);
    const RQ = P.root.getWorldQuaternion(new THREE.Quaternion());
    const rootB = P.b('root');
    // hips: world position in P.root space (feet origin), optional in-place (no root motion)
    const h = hip.clone(); if (o.inPlace) { h.x = 0; h.z = 0; }
    rootB.parent.updateWorldMatrix(true, false);
    rootB.position.copy(rootB.parent.worldToLocal(P.root.localToWorld(h)));
    for (const [, tg] of S.pairs) {
      const b = P.b(tg); b.parent.updateWorldMatrix(true, false); b.parent.getWorldQuaternion(_q2);
      b.quaternion.copy(_q2.invert().multiply(_q.copy(RQ).multiply(W[tg]))); b.updateMatrixWorld(true);
    }
    // small bodies (kids) have short arms on a wide chest: swing the elbows out so folded arms don't sink in
    const out = o.armOut ?? mo.armOut;
    if (out) { P.rot('upperarm01.L', [0, 0, 1], out); P.rot('upperarm01.R', [0, 0, 1], -out); }
    // keep forearms and hands out of the real torso surface (margin mo.torsoR m; 0 = off)
    const mg = o.torsoR ?? mo.torsoR;
    if (mg) {
      const prof = torsoProfile(P);
      for (const sd of ['L', 'R']) for (let it = 0; it < 4; it++) {
        const E = P.wp('lowerarm01.' + sd), Wr = P.wp('wrist.' + sd), F = P.wp('finger3-1.' + sd);
        let push = new THREE.Vector3();
        for (const X of [E.clone().lerp(Wr, 0.4), E.clone().lerp(Wr, 0.7), Wr, Wr.clone().lerp(F, 0.5), F]) {
          const d = torsoPush(prof, X, mg); if (d.length() > push.length()) push = d; }
        if (push.length() < 0.002) break;
        // keep the elbow where the clip put it (pole = the current elbow, nudged by the same push): a small push
        // is then a small change, so the arm never pops to a new bend when the hand first touches the clothes
        P.arm(sd, Wr.clone().addScaledVector(push, 1.15), E.clone().addScaledVector(push, 1.15));
      }
    }
  }
  const mo = {
    armOut: 0, torsoR: 0,
    play(n, t, o = {}) { const e = evalClip(n, t); apply(e.W, e.hip, e.S, o); return mo; },
    // [[clip, t, weight], ...]; all clips must come from the same library (same rest), weights sum to 1
    blend(list, o = {}) {
      const es = list.filter((x) => x[2] > 1e-4).map(([n, t, w]) => ({ ...evalClip(n, t), w }));
      const W = {}, hip = new THREE.Vector3(); let acc = 0;
      for (const e of es) { acc += e.w; const f = e.w / acc;
        for (const k in e.W) W[k] = W[k] ? W[k].slerp(e.W[k], f) : e.W[k].clone();
        hip.lerp(e.hip, f); }
      apply(W, hip, es[0].S, o); return mo;
    },
    // a timeline: [[clip, start, end, clipOffset?], ...] with crossfades of `fade` s between neighbours
    seq(list, t, o = {}) {
      const fade = o.fade ?? 0.25; let i = list.findIndex(([, a, b]) => t >= a && t < b); if (i < 0) i = t < list[0][1] ? 0 : list.length - 1;
      const [n, a, , off = 0] = list[i], cur = [n, Math.max(0, t - a) + off, 1];
      const nx = list[i + 1];
      if (nx && t > nx[1] - fade) {   // clips from both libraries blend fine: W is in P.root space either way
        const w = Math.min(1, (t - (nx[1] - fade)) / fade); cur[2] = 1 - w; return mo.blend([cur, [nx[0], (nx[3] || 0), w]], o); }
      return mo.play(cur[0], cur[1], o);
    },
  };
  return mo;
}
