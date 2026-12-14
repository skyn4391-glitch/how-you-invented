// check.js: the checkers a Short must pass before anyone sees it (the mistakes it was built from: legs through a
// barrel, a match through the palm, hands nowhere near the saw, a straw on the forehead, a man gliding while he pushes).
// Run it with `node run.mjs <object>.html check <out.json>` (under scripts/watch.py). It poses the whole film every
// 0.05 s (no rendering, so it's fast) and only counts what the camera can see. What it reports:
//   FLOOR  a person or a thing below the ground
//   PROP   two solid things inside each other (a box-like or round solid, by its own box)
//   BODY   a body and a thing passing through each other: a bone line (shin, forearm, hand...) going through any
//          surface (thin sheets included), skin deep inside a solid or inside a ring or pipe (a tub rim through a shoe),
//          or a thing deep inside the body (a match in the palm, a neck brace in the jaw)
//   SELF   his own hand or forearm inside his own torso, legs or head
//   GRIP   a held or touched thing not on the hand / lips that should be on it (> 2 cm): P.hold() and P.touch()
//   HOLE   a prop part that is open and drawn one-sided (you see through it), GAP: a slit between two sheet parts of
//          one object (flared panels splitting apart); userData.open = open on purpose
//   FACE   a blank face on an emotional line (check: { faces: [[t0, t1], ...] } lists them)
//   TOOL   a held tool the wrong way round: head out of the pinky side, the hammer face or blade facing him
//          (props say how they're held in userData.tool, see below)
//   GLIDE  a planted foot sliding over the ground (the body moves but the feet skate instead of stepping)
//   FLOAT  a labelled prop hanging still in mid-air with nothing holding it up
//   POP    a prop (a bandage, a tool) appearing or vanishing on screen in the middle of a shot, with no cut and no
//          move that brings it in (VANISH = the same, going): show where it comes from, or change it on a cut
//   HOOK   the first second: nothing moving, a still camera, or no event in the first 0.5 s
// Intended contacts go in the film's allow list with a reason: S.film({ ..., check: { allow: [
//   { kind: 'PROP', a: /saw/, b: /barrel/, t0: 3.1, t1: 5.0, why: 'the saw is cutting the barrel' } ] } })
// Marks on objects: userData.label (its name in the report; S.label({ SAW, BARREL }) sets them; S.label({ floor }, { set: true })
// marks the set, which FLOOR and FLOAT leave alone: they only test labelled props), .nocheck (skip it and
// everything under it), .asm (its own assembly: parts of one assembly never test each other), .solid (count it as a
// closed solid), .fixed (a prop mounted on something, never FLOAT). Water, flames, steam and glass (see-through
// materials that don't write depth) and particles are skipped on their own.
import * as THREE from 'three';
import { OBB } from 'three/addons/math/OBB.js';
import { CONTACTS, FACES } from './rig.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PART = (bn) => {
  const s = /L$/.test(bn) ? '.L' : /R$/.test(bn) ? '.R' : '';   // GLTFLoader drops the dot: 'wristL'
  if (/wrist|finger|metacarpal/.test(bn)) return 'hand' + s;
  if (/lowerarm/.test(bn)) return 'forearm' + s;
  if (/upperarm|shoulder|clavicle/.test(bn)) return 'upperarm' + s;
  if (/upperleg/.test(bn)) return 'thigh' + s;
  if (/lowerleg/.test(bn)) return 'shin' + s;
  if (/foot|toe/.test(bn)) return 'foot' + s;
  if (/spine|breast|pelvis|root/.test(bn)) return 'torso';
  return 'head';
};
const SKIP_SKIN = /eye|lash|brow|teeth|tongue|hair|short0|ponytail|bob0/i;
const CLOSED = new Set(['BoxGeometry', 'SphereGeometry', 'CylinderGeometry', 'ConeGeometry', 'CapsuleGeometry', 'DodecahedronGeometry', 'IcosahedronGeometry', 'OctahedronGeometry', 'TetrahedronGeometry']);
const isClosed = (m) => {
  if (m.userData.solid) return true;
  const g = m.geometry, p = g.parameters || {};
  if (!CLOSED.has(g.type)) return false;
  if (p.openEnded) return false;
  if (p.thetaLength !== undefined && g.type !== 'SphereGeometry' && p.thetaLength < 6.28) return false;
  if (g.type === 'SphereGeometry' && ((p.phiLength ?? 7) < 6.28 || (p.thetaLength ?? 4) < 3.14)) return false;
  return true;
};
// a ring or a pipe (TorusGeometry, TubeGeometry): its centre line (own space) and tube radius, for the ROD body test
const rodOf = (m) => {
  const g = m.geometry, p = g.parameters || {};
  if (g.userData._rod !== undefined) return g.userData._rod;
  let r = null;
  if (g.type === 'TorusGeometry') { const n = Math.max(8, Math.round(p.tubularSegments || 48)), arc = p.arc ?? Math.PI * 2, pts = [];
    for (let i = 0; i <= n; i++) { const a = arc * i / n; pts.push(new THREE.Vector3(Math.cos(a) * p.radius, Math.sin(a) * p.radius, 0)); } r = { pts, r: p.tube }; }
  if (g.type === 'TubeGeometry' && p.path) r = { pts: p.path.getSpacedPoints(Math.max(8, p.tubularSegments || 32)), r: p.radius };
  g.userData._rod = r; return r;
};
// open edges of a geometry (edges with one face, after welding equal positions), own space, only edges >= 1 cm long
// (a rope's open end is a ring of tiny edges and doesn't count). Cached on the geometry.
const openEdges = (g) => {
  if (g.userData._open) return g.userData._open;
  const pos = g.attributes.position, idx = g.index, n = idx ? idx.count : pos.count, ids = new Map(), vid = [], P = [];
  for (let i = 0; i < pos.count; i++) { const k = `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
    if (!ids.has(k)) { ids.set(k, P.length); P.push(new THREE.Vector3().fromBufferAttribute(pos, i)); } vid.push(ids.get(k)); }
  const E = new Map(), third = new Map(); const at = (i) => vid[idx ? idx.getX(i) : i];
  for (let i = 0; i + 2 < n; i += 3) { const t = [at(i), at(i + 1), at(i + 2)]; if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue;
    for (let j = 0; j < 3; j++) { const a = t[j], b = t[(j + 1) % 3], k = a < b ? a + '|' + b : b + '|' + a; E.set(k, (E.get(k) || 0) + 1); third.set(k, t[(j + 2) % 3]); } }
  // each open edge: [a, b, c] with c the third corner of its one triangle (gives the surface's normal at the edge)
  const out = []; for (const [k, c] of E) if (c === 1) { const [a, b] = k.split('|').map(Number); if (P[a].distanceTo(P[b]) >= 0.01) out.push([P[a], P[b], P[third.get(k)]]); }
  return (g.userData._open = out);
};
const segSeg = (p, a, b) => segDist(p, a, b);
const segNear = (p, a, b) => { const ab = b.clone().sub(a), l2 = ab.lengthSq(); const u = l2 < 1e-9 ? 0 : Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / l2)); return a.clone().addScaledVector(ab, u); };
const vis = (o) => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; };
const segDist = (p, a, b) => { const ab = b.clone().sub(a), l2 = ab.lengthSq(); const u = l2 < 1e-9 ? 0 : Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / l2)); return p.distanceTo(a.clone().addScaledVector(ab, u)); };

export function makeCheck({ scene, cam, cast = [], ground = () => 0, allow = [], gripTol = 0.02, faces = [] }) {
  const _v = V(0, 0, 0);
  const onScreen = (p) => { _v.copy(p).project(cam); return _v.z > -1 && _v.z < 1 && Math.abs(_v.x) < 1 && Math.abs(_v.y) < 1; };
  const who = (P) => P.root.userData.label || P.name;
  const okHit = (h, t) => allow.find((r) => (!r.kind || r.kind === h.kind) && t >= (r.t0 ?? -1) - 1e-6 && t <= (r.t1 ?? 1e9) + 1e-6
    && ((tst(r.a, h.a) && tst(r.b ?? /./, h.b)) || (tst(r.a, h.b) && tst(r.b ?? /./, h.a))));
  const tst = (re, s) => (typeof re === 'string' ? s.includes(re) : re.test(s));

  // ---- people: skin samples (with the body part of each), bone lines, and cores (capsules well inside the skin)
  const people = new Map();
  const setup = (P) => {
    if (people.has(P)) return people.get(P);
    const list = P.meshes.filter((m) => m.isSkinnedMesh && !SKIP_SKIN.test(m.name));
    const total = list.reduce((s, m) => s + m.geometry.attributes.position.count, 0), step = Math.max(1, Math.floor(total / 3000)), S = [];
    for (const m of list) { const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight, c = m.geometry.attributes.position.count;
      for (let i = 0; i < c; i += step) { let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
        S.push({ m, i, part: PART((m.skeleton.bones[best] || {}).name || '') }); } }
    const e = { S, k: P.height / 1.75, prev: {} }; people.set(P, e); return e;
  };
  const skin = (e) => { const out = [], v = V(0, 0, 0); for (const s of e.S) { if (!vis(s.m)) continue; s.m.getVertexPosition(s.i, v); out.push({ p: v.clone().applyMatrix4(s.m.matrixWorld), part: s.part }); } return out; };
  // the head's own frame: U up the neck, F out of the face (measured on the MakeHuman rest pose: the head bone sits at
  // the top of the neck, the eyes 4 cm above and 9 cm in front of it, the crown ~14 cm above it)
  const headPts = (P, k = 1) => { const h = P.wp('head'), eyes = P.wp('eye.L').add(P.wp('eye.R')).multiplyScalar(0.5), U = h.clone().sub(P.wp('neck02')).normalize();
    const e = eyes.clone().sub(h), F = e.addScaledVector(U, -e.dot(U)).normalize(), at = (u, f) => h.clone().addScaledVector(U, u * k).addScaledVector(F, f * k);
    return { h, skullA: at(0.018, 0.02), skullB: at(0.074, 0.001), crown: at(0.13, -0.045) }; };
  const lines = (P, k) => { const L = [], w = (n) => P.wp(n), hd = headPts(P, k);
    for (const s of ['L', 'R']) L.push(['upperarm.' + s, w('upperarm01.' + s), w('lowerarm01.' + s)], ['forearm.' + s, w('lowerarm01.' + s), w('wrist.' + s)], ['hand.' + s, w('wrist.' + s), w('finger3-1.' + s)],
      ['thigh.' + s, w('upperleg01.' + s), w('lowerleg01.' + s)], ['shin.' + s, w('lowerleg01.' + s), w('foot.' + s)], ['foot.' + s, w('foot.' + s), w('toe3-1.' + s)]);
    L.push(['torso', w('spine05'), w('spine01')], ['neck', w('spine01'), hd.h], ['head', hd.h, hd.crown]);
    return L; };
  const cores = (P, k) => { const w = (n) => P.wp(n), hd = headPts(P, k), C = [];
    C.push(['torso', w('spine05'), w('spine01'), 0.085], ['torso', w('spine01'), w('neck01'), 0.05], ['neck', w('neck01'), w('head'), 0.03], ['head', hd.skullA, hd.skullB, 0.055], ['head', w('jaw'), P.point('lips'), 0.022]);
    for (const s of ['L', 'R']) C.push(['upperarm.' + s, w('upperarm01.' + s), w('lowerarm01.' + s), 0.03], ['forearm.' + s, w('lowerarm01.' + s), w('wrist.' + s), 0.022],
      ['hand.' + s, w('wrist.' + s), w('finger3-1.' + s), 0.011], ['thigh.' + s, w('upperleg01.' + s), w('lowerleg01.' + s), 0.05],
      ['shin.' + s, w('lowerleg01.' + s), w('foot.' + s), 0.035], ['foot.' + s, w('foot.' + s), w('toe3-1.' + s), 0.022]);
    return C.map(([n, a, b, r]) => ({ n, a, b, r: r * k })); };
  const inCore = (C, p, skip) => { let best = null; for (const c of C) { if (skip && skip(c.n)) continue; const d = c.r - segDist(p, c.a, c.b); if (d > 0 && (!best || d > best.d)) best = { n: c.n, d }; } return best; };

  // ---- things: every visible mesh that isn't a body, effect or liquid
  let liquids = null;
  const things = () => {
    const out = [], bones = new Map(); liquids = [];
    for (const P of cast) P.root.traverse((o) => { if (o.isBone) bones.set(o, P); });
    const walk = (o, ctx) => {
      if (!o.visible || o.userData.nocheck || o.isLight || o.isCamera) return;
      let { asm, label, owner, by } = ctx;
      if (bones.has(o.parent) && !o.isBone) { asm = o; owner = bones.get(o.parent); by = /wrist|finger/.test(o.parent.name) ? (o.parent.name.match(/[LR]$/) || [''])[0] : 'worn'; }
      else if (o.parent === scene || o.userData.asm) asm = o;
      if (o.userData.label) label = o.userData.label;
      if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && o.geometry?.attributes.position) {
        const mt = o.material || {}, fx = mt.transparent && (mt.depthWrite === false || (mt.opacity ?? 1) < 0.2);
        if (fx && liquids) liquids.push(o);
        if (!fx) {
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          const bb = o.geometry.boundingBox;
          if (!bb.isEmpty()) out.push({ m: o, asm, owner, by, label: label || asm?.userData.label || asm?.name || o.name || o.geometry.type,
            wb: bb.clone().applyMatrix4(o.matrixWorld), closed: isClosed(o), bb, rod: rodOf(o) });
        }
      }
      for (const c of o.children) walk(c, { asm, label, owner, by });
    };
    walk(scene, {}); return out;
  };

  const ray = new THREE.Ray(), tri = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)], hitP = V(0, 0, 0), inv = new THREE.Matrix4();
  // does segment a-b pass through any triangle of mesh m? -> the hit point (world) and how far it pokes through
  const through = (m, a, b) => {
    inv.copy(m.matrixWorld).invert(); const la = a.clone().applyMatrix4(inv), lb = b.clone().applyMatrix4(inv), d = lb.clone().sub(la), L2 = d.lengthSq();
    if (L2 < 1e-10) return null; ray.set(la, d.clone().normalize());
    const g = m.geometry, pos = g.attributes.position, idx = g.index, n = idx ? idx.count : pos.count; let best = null;
    for (let i = 0; i < n; i += 3) {
      for (let j = 0; j < 3; j++) tri[j].fromBufferAttribute(pos, idx ? idx.getX(i + j) : i + j);
      if (!ray.intersectTriangle(tri[0], tri[1], tri[2], false, hitP)) continue;
      const u = hitP.clone().sub(la).dot(d) / L2; if (u <= 0.03 || u >= 0.97) continue;
      const w = hitP.clone().applyMatrix4(m.matrixWorld), poke = Math.min(w.distanceTo(a), w.distanceTo(b));
      if (!best || poke > best.poke) best = { p: w, poke };
    }
    return best;
  };
  const obbOf = (x, shrink) => { const o = new OBB().fromBox3(x.bb).applyMatrix4(x.m.matrixWorld); o.halfSize.subScalar(shrink); return o.halfSize.x > 0 && o.halfSize.y > 0 && o.halfSize.z > 0 ? o : null; };
  const inObb = (o, p) => { const l = p.clone().sub(o.center).applyMatrix3(o.rotation.clone().transpose()); const dx = o.halfSize.x - Math.abs(l.x), dy = o.halfSize.y - Math.abs(l.y), dz = o.halfSize.z - Math.abs(l.z); return dx > 0 && dy > 0 && dz > 0 ? Math.min(dx, dy, dz) : 0; };
  const floatPrev = new Map(); let popPrev = new Map(), popCam = null, propRoots = null;

  return function sample(t) {
    scene.updateMatrixWorld(true);
    const hits = [], add = (kind, a, b, d, p) => { if (p && !onScreen(p)) return; const h = { kind, a, b, d: +d.toFixed(3), p: p ? p.toArray().map((x) => +x.toFixed(2)) : null }; const ok = okHit(h, t); if (ok) h.ok = ok.why || 'allowed'; hits.push(h); };
    const TH = things(), motion = { cam: cam.position.toArray(), look: V(0, 0, -1).applyQuaternion(cam.quaternion).toArray(), people: {} };
    const keep = (m, key, h) => { if (!m.has(key) || m.get(key).d < h.d) m.set(key, h); };

    // FLOOR (things standing on the ground that dip into it)
    for (const x of TH) { if (!isProp(x)) continue; const c = x.wb.getCenter(V(0, 0, 0)), g = ground(c.x, c.z); if (g == null) continue;
      if (x.wb.max.y > g + 0.03 && x.wb.min.y < g - 0.015) add('FLOOR', x.label, 'ground', g - x.wb.min.y, V(c.x, x.wb.min.y, c.z)); }
    // PROP pairs (closed solids of different assemblies)
    const solids = TH.filter((x) => x.closed);
    for (let i = 0; i < solids.length; i++) for (let j = i + 1; j < solids.length; j++) {
      const A = solids[i], B = solids[j]; if (A.asm === B.asm || !A.wb.intersectsBox(B.wb)) continue;
      const I = A.wb.clone().intersect(B.wb), s = I.getSize(V(0, 0, 0)), d = Math.min(s.x, s.y, s.z); if (d <= 0.008) continue;
      const oa = obbOf(A, 0.006), ob = obbOf(B, 0.006); if (!oa || !ob || !oa.intersectsOBB(ob)) continue;
      const [a, b] = [A.label, B.label].sort(); add('PROP', a, b, d, I.getCenter(V(0, 0, 0)));
    }

    for (const P of cast) {
      if (!vis(P.root)) continue;
      const e = setup(P), name = who(P), pts = skin(e), C = cores(P, e.k);
      const box = new THREE.Box3(); for (const q of pts) box.expandByPoint(q.p); box.expandByScalar(0.05);
      const near = TH.filter((x) => x.wb.intersectsBox(box));
      // FLOOR (body)
      let low = null; for (const q of pts) { const g = ground(q.p.x, q.p.z); if (g == null) continue; const d = g - q.p.y; if (d > 0.02 && (!low || d > low.d) && onScreen(q.p)) low = { d, q }; }
      if (low) add('FLOOR', name + ':' + low.q.part, 'ground', low.d, null);
      // BODY: bone lines through any surface
      const seen = new Map();
      for (const [part, a, b] of lines(P, e.k)) { const sb = new THREE.Box3().setFromPoints([a, b]).expandByScalar(0.01);
        for (const x of near) { if (x.owner === P && (x.by === 'worn' || part.endsWith(x.by))) continue; if (!x.wb.intersectsBox(sb)) continue;
          const h = through(x.m, a, b); if (h && h.poke > 0.01 && onScreen(h.p)) keep(seen, name + ':' + part + '|' + x.label, { a: name + ':' + part, b: x.label, d: h.poke, p: h.p }); } }
      // BODY: skin deep inside a closed solid
      for (const x of near) { if (!x.closed || x.owner === P) continue; const o = obbOf(x, 0.012 * e.k); if (!o) continue; let c = 0, best = null;
        for (const q of pts) { if (!x.wb.containsPoint(q.p)) continue; const d = inObb(o, q.p); if (d > 0) { c++; if (!best || d > best.d) best = { d: d + 0.012, q }; } }
        if (c >= 2 && onScreen(best.q.p)) keep(seen, name + ':' + best.q.part + '|' + x.label, { a: name + ':' + best.q.part, b: x.label, d: best.d, p: best.q.p }); }
      // BODY: skin inside a ring or a pipe (a tub rim through a shoe, an arm through a hot pipe)
      for (const x of near) { if (!x.rod || (x.owner === P && x.by === 'worn')) continue; const sc = new THREE.Vector3().setFromMatrixScale(x.m.matrixWorld), r = x.rod.r * Math.min(sc.x, sc.y, sc.z);
        if (r < 0.006) continue; const W = x.rod.pts.map((q) => q.clone().applyMatrix4(x.m.matrixWorld)), wb = x.wb.clone().expandByScalar(0.01); let c = 0, best = null;
        for (const q of pts) { if (!wb.containsPoint(q.p)) continue; let dm = 9; for (let i = 0; i < W.length - 1; i++) dm = Math.min(dm, segDist(q.p, W[i], W[i + 1]));
          const d = r - dm; if (d > 0.004) { c++; if (!best || d > best.d) best = { d, q }; } }
        if (c >= 2 && onScreen(best.q.p)) keep(seen, name + ':' + best.q.part + '|' + x.label, { a: name + ':' + best.q.part, b: x.label, d: best.d, p: best.q.p }); }
      // BODY: a thing deep inside the body (its vertices inside the cores), worn things included
      for (const x of near) { const pa = x.m.geometry.attributes.position, st = Math.max(1, Math.floor(pa.count / 200)); let best = null;
        const skip = x.owner === P && x.by !== 'worn' ? (n) => n.endsWith('.' + x.by) && /hand|forearm/.test(n) : null;
        for (let i = 0; i < pa.count; i += st) { const p = V(pa.getX(i), pa.getY(i), pa.getZ(i)).applyMatrix4(x.m.matrixWorld); if (!box.containsPoint(p)) continue;
          const c = inCore(C, p, skip); if (c && c.d > 0.004 && (!best || c.d > best.d)) best = { ...c, p }; }
        if (best && onScreen(best.p)) keep(seen, name + ':' + best.n + '|' + x.label, { a: name + ':' + best.n, b: x.label, d: best.d, p: best.p }); }
      for (const h of seen.values()) add('BODY', h.a, h.b, h.d, h.p);
      // SELF: his own hand or forearm inside his own torso, legs or head
      const self = new Map();
      for (const q of pts) { const m = q.part.match(/^(hand|forearm)\.([LR])$/); if (!m) continue;
        const c = inCore(C, q.p, (n) => /arm|hand/.test(n)); if (c && c.d > 0.006 && onScreen(q.p)) keep(self, q.part + '|' + c.n, { a: name + ':' + q.part, b: name + ':' + c.n, d: c.d, p: q.p }); }
      // SELF, torso: his real chest and belly, measured from the torso surface you see (his shirt or bare skin) in this
      // very pose. The capsule cores above are only a thin rod down the spine, so an arm laid through his chest at 7 cm
      // from it passed unseen in an early hammock cut. Bands up the spine; in each band, 12 sectors round the band's middle
      // keep how far out the torso surface reaches; an arm bone deeper inside than the arm is thick is through him.
      { const o = P.wp('spine05'), top = P.wp('neck01'), U = top.clone().sub(o), L = U.length(); U.normalize();
        const S0 = P.wp('upperarm01.L').sub(P.wp('upperarm01.R')); S0.addScaledVector(U, -S0.dot(U)).normalize(); const F = U.clone().cross(S0);
        const NB = 8, NS = 12, loc = (p) => { const d = p.clone().sub(o); return [d.dot(U) / L, d.dot(S0), d.dot(F)]; };
        const B = Array.from({ length: NB }, () => ({ cx: 0, cy: 0, n: 0, pts: [], R: new Array(NS).fill(0) }));
        for (const q of pts) { if (q.part !== 'torso') continue; const [h, x, y] = loc(q.p); if (h < 0 || h >= 1) continue; const b = B[Math.floor(h * NB)]; b.pts.push([x, y]); b.cx += x; b.cy += y; b.n++; }
        for (const b of B) { if (b.n < 10) continue; b.cx /= b.n; b.cy /= b.n;
          for (const [x, y] of b.pts) { const a = Math.atan2(y - b.cy, x - b.cx), k = ((Math.round(a / (2 * Math.PI) * NS) % NS) + NS) % NS; b.R[k] = Math.max(b.R[k], Math.hypot(x - b.cx, y - b.cy)); } }
        const depth = (p) => { const [h, x, y] = loc(p); if (h < 0.08 || h >= 0.92) return null; const b = B[Math.floor(h * NB)]; if (b.n < 10) return null;
          const a = Math.atan2(y - b.cy, x - b.cx), f = (a / (2 * Math.PI) * NS + NS) % NS, k0 = Math.floor(f) % NS, k1 = (k0 + 1) % NS;
          if (!b.R[k0] || !b.R[k1]) return null; const R = b.R[k0] + (b.R[k1] - b.R[k0]) * (f - Math.floor(f));
          return R - Math.hypot(x - b.cx, y - b.cy); };   // > 0: that far inside his torso surface
        for (const sd of ['L', 'R']) { const A = P.wp('upperarm01.' + sd), E = P.wp('lowerarm01.' + sd), W = P.wp('wrist.' + sd), H = P.wp('finger3-1.' + sd), rArm = 0.035 * e.k;
          for (let i = 0; i <= 24; i++) { const u = i / 24;
            const [p, part, r] = u < 0.4 ? [A.clone().lerp(E, 0.35 + 0.65 * u / 0.4), 'upperarm.' + sd, rArm] : u < 0.8 ? [E.clone().lerp(W, (u - 0.4) / 0.4), 'forearm.' + sd, 0.028 * e.k] : [W.clone().lerp(H, (u - 0.8) / 0.2), 'hand.' + sd, 0.015 * e.k];
            const dd = depth(p); if (dd == null) continue; const d = dd - r; if (d > 0.02 && onScreen(p))   // 2 cm: a jacket's bulk (real faults were 6-11 cm)
            keep(self, part + '|chest', { a: name + ':' + part, b: name + ':torso', d, p }); } } }
      for (const h of self.values()) add('SELF', h.a, h.b, h.d, h.p);
      // GLIDE: a planted foot sliding over the ground
      const soles = { L: P.point('sole.L'), R: P.point('sole.R') }, lowY = Math.min(soles.L.y, soles.R.y);
      for (const s of ['L', 'R']) { const p = soles[s], pv = e.prev[s];
        if (pv && t - pv.t > 0 && t - pv.t < 0.11) { const dt = t - pv.t, h = Math.hypot(p.x - pv.p.x, p.z - pv.p.z) / dt, vy = Math.abs(p.y - pv.p.y) / dt;
          const g = ground(p.x, p.z), down = g != null && p.y <= g + 0.06 && p.y <= lowY + 0.02 && pv.p.y <= pv.low + 0.02 && vy < 0.25;   // on the ground, not just the lower foot
          if (down && h > 0.3 && h < 4 && onScreen(p)) add('GLIDE', name + ':foot.' + s, 'ground', h * 0.05, p); }
        e.prev[s] = { t, p, low: lowY }; }
      motion.people[name] = ['head', 'wrist.L', 'wrist.R', 'foot.L', 'foot.R', 'spine03'].map((n) => P.wp(n).toArray().map((x) => +x.toFixed(3)));
    }

    // GRIP: everything held (P.hold) or touched (P.touch) this frame must really be on that body part
    for (const c of CONTACTS) { if (!vis(c.obj)) continue;
      const bp = c.P.point(c.part), op = c.obj.localToWorld(c.p.clone()), d = bp.distanceTo(op);
      if (d > gripTol && (onScreen(bp) || onScreen(op))) add('GRIP', who(c.P) + ':' + c.part, label(c.obj), d, op); }
    // TOOL: a held tool the wrong way round (the fresh test's hammer, head on the pinky side, face toward him). The prop
    // says how it's held in userData.tool = { thumb: dir, face: dir, faces: 'fwd' | 'palm' | 'back' | 'up' } (dirs in
    // its own space): `thumb` = the end that sticks out of the thumb side of the fist (a hammer's head, a knife's tip,
    // a mug's mouth), `face` = the working side (hammer face, axe edge, saw teeth) and `faces` where it must point:
    // fwd = along the fingers (hammer and axe swung at something), palm = out of the palm, back = out of the knuckles,
    // up = at the sky. A held thing with no userData.tool isn't tested.
    for (const c of CONTACTS) { const tl = c.kind === 'hold' && c.obj.userData.tool; if (!tl || !vis(c.obj)) continue;
      const h = c.P.handFrame(c.part.split('.')[1]), wq = c.obj.getWorldQuaternion(new THREE.Quaternion()), at = c.P.point(c.part);
      if (!onScreen(at)) continue;
      const nm = who(c.P) + ':' + c.part, dirW = (v) => v.clone().applyQuaternion(wq).normalize();
      if (tl.thumb) { const d = dirW(tl.thumb).dot(h.A); if (d < 0.35) add('TOOL', nm, label(c.obj) + ' (its thumb end points ' + (d < -0.35 ? 'out of the pinky side: held upside down' : 'sideways') + ')', 1 - d, at); }
      if (tl.face) { const want = { fwd: h.F, palm: h.N, back: h.N.clone().negate(), up: new THREE.Vector3(0, 1, 0) }[tl.faces || 'fwd'];
        const d = dirW(tl.face).dot(want); if (d < 0.3) add('TOOL', nm, label(c.obj) + ' (its working side faces ' + (d < -0.3 ? 'backwards' : 'sideways') + ', not ' + (tl.faces || 'fwd') + ')', 1 - d, at); } }
    // HOLE: a prop part whose surface is open (an edge with one face) and drawn one-sided: from behind or through the
    // opening you see straight through it (the fresh test's tub). Close it (caps, a box instead of planes) or make the
    // material DoubleSide. GAP: two sheet parts of one object whose open edges run 3-25 mm apart for 4 cm or more: a
    // slit you can see through (flared tub panels splitting at the top). Make them overlap, or add a strip over the seam.
    // Only edges side by side in the surface count: two layers lying on top of each other (a folded chair's seat flat
    // against its back) have the other edge straight off the surface, along its normal, and are not a slit.
    // userData.open = true on a mesh that is open on purpose and never seen from the open side.
    const OPEN = [];
    for (const x of TH) { if (!isProp(x) || x.owner || x.m.userData.open) continue; const E = openEdges(x.m.geometry); if (!E.length) continue;
      const mat = Array.isArray(x.m.material) ? x.m.material[0] : x.m.material, sz = x.bb.getSize(V(0, 0, 0)), flat = Math.min(sz.x, sz.y, sz.z) < 1e-4;
      const ctr = x.wb.getCenter(V(0, 0, 0));
      if (mat && mat.side === THREE.FrontSide && !flat) add('HOLE', x.label, x.m.geometry.type + ' is open (' + E.length + ' open edges) and one-sided: you see through it', 0, ctr);
      OPEN.push({ x, W: E.map(([a, b, c]) => { const [A, B, C] = [a, b, c].map((v) => v.clone().applyMatrix4(x.m.matrixWorld));
        return [A, B, B.clone().sub(A).cross(C.clone().sub(A)).normalize()]; }) }); }
    for (let i = 0; i < OPEN.length; i++) for (let j = 0; j < OPEN.length; j++) {
      const A = OPEN[i], B = OPEN[j]; if (i === j || A.x.asm !== B.x.asm || !A.x.wb.clone().expandByScalar(0.03).intersectsBox(B.x.wb)) continue;
      let run = 0, best = 0, bp = null;
      for (const [a, b, nA] of A.W) { const L = a.distanceTo(b), k = Math.max(2, Math.ceil(L / 0.01));
        for (let u = 0; u <= k; u++) { const p = a.clone().lerp(b, u / k); let d = 1e9, q = null; for (const [c, e] of B.W) { const r = segNear(p, c, e), dd = p.distanceTo(r); if (dd < d) { d = dd; q = r; } }
          const side = q && Math.abs(q.clone().sub(p).normalize().dot(nA)) < 0.8;   // in the surface, not stacked on it
          if (side && d > 0.003 && d < 0.025) { run++; if (d > best) { best = d; bp = p; } } else if (run < 4) run = 0; } }
      if (run >= 4 && i < j) add('GAP', A.x.label, B.x.label + ' (a slit between two parts of one object)', best, bp); }
    // FACE: on an emotional line (check.faces = [[t0, t1], ...]: the failures, the payoffs), anyone whose face is big
    // enough to read (head over 6% of the frame height) must be wearing an expression (face.js), not the blank default
    if (faces.some(([a, b]) => t >= a - 1e-6 && t < b)) for (const P of cast) { if (!P.root.visible) continue;
      const top = P.wp('head').addScaledVector(P.wp('head').sub(P.wp('neck02')).normalize(), 0.15), chin = P.wp('jaw');
      if (!onScreen(top) && !onScreen(chin)) continue;
      const a = top.clone().project(cam), b = chin.clone().project(cam), hgt = Math.abs(a.y - b.y) / 2;
      if (hgt > 0.06 && (FACES.get(P) || 0) < 0.25) add('FACE', who(P), 'a blank face on an emotional line (face.js: pain, shock, effort...)', hgt, chin); }
    // FLOAT: a labelled prop hanging still in mid-air (not held, touched, resting on anything or fixed)
    const used = new Set(CONTACTS.map((c) => c.obj));
    for (const x of TH) { const o = x.asm; if (!isProp(x) || o.userData.fixed || x.owner || used.has(o) || x.m !== firstMesh(TH, o)) continue;
      const wb = new THREE.Box3().setFromObject(o), c = wb.getCenter(V(0, 0, 0)), g = ground(c.x, c.z); if (g == null || wb.min.y < g + 0.03) { floatPrev.delete(o); continue; }
      const pv = floatPrev.get(o); floatPrev.set(o, { t, c });
      if (!pv || t - pv.t > 0.11 || c.distanceTo(pv.c) / (t - pv.t) > 0.15) continue;                  // moving: falling, thrown, carried
      if (supported(TH, o, wb)) continue;
      add('FLOAT', o.userData.label, 'air', wb.min.y - g, c);
    }
    // POP / VANISH: a labelled prop (worn ones too: a bandage, a cast) appears or disappears on screen with no cut
    const camNow = { p: cam.position.clone(), q: cam.quaternion.clone() }, pc = popCam;
    const cut = !pc || t - pc.t > 0.11 || pc.p.distanceTo(camNow.p) > 0.25 || pc.q.angleTo(camNow.q) > 0.15;
    if (!propRoots) { propRoots = []; scene.traverse((o) => { if (o.userData.label && !o.userData.set && !cast.some((P) => P.root === o)) propRoots.push(o); }); }
    const state = new Map(); for (const o of propRoots) { const v = vis(o); state.set(o, { v, c: v ? new THREE.Box3().setFromObject(o).getCenter(V(0, 0, 0)) : null }); }
    if (!cut) for (const [o, now] of state) { const was = popPrev.get(o); if (!was) continue;
      if (!was.v && now.v && onScreen(now.c)) add('POP', o.userData.label, 'appears', 0, now.c);
      if (was.v && !now.v && onScreen(was.c)) add('VANISH', o.userData.label, 'disappears', 0, was.c); }
    popPrev = state; popCam = { t, ...camNow };
    return { hits, motion };
  };

  // a prop = a labelled thing that isn't part of the set (S.label(map, { set: true }) marks walls, floors, the yard)
  function isProp(x) { for (let o = x.m; o && o !== scene; o = o.parent) { if (o.userData.set) return false; if (o.userData.label) return true; } return false; }
  function label(o) { for (let x = o; x; x = x.parent) if (x.userData.label) return x.userData.label; return o.name || 'thing'; }
  function firstMesh(TH, o) { return (TH.find((x) => x.asm === o) || {}).m; }
  function supported(TH, o, wb) {   // something solid within 3 cm under its lowest points
    const down = V(0, -1, 0), rc = new THREE.Raycaster(); rc.far = 0.05;
    const ms = TH.filter((x) => x.asm !== o && x.wb.max.y <= wb.min.y + 0.05 && x.wb.min.x <= wb.max.x && x.wb.max.x >= wb.min.x && x.wb.min.z <= wb.max.z && x.wb.max.z >= wb.min.z).map((x) => x.m);
    for (const l of liquids || []) { const lb = new THREE.Box3().setFromObject(l);   // floating on water counts as held up
      if (lb.max.y >= wb.min.y - 0.02 && lb.max.y <= wb.min.y + 0.12 && lb.min.x <= wb.max.x && lb.max.x >= wb.min.x && lb.min.z <= wb.max.z && lb.max.z >= wb.min.z) return true; }
    if (!ms.length) return false;
    const c = wb.getCenter(V(0, 0, 0)), pts = [V(c.x, wb.min.y + 0.01, c.z)];
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) pts.push(V(c.x + sx * (wb.max.x - c.x) * 0.8, wb.min.y + 0.01, c.z + sz * (wb.max.z - c.z) * 0.8));
    return pts.some((p) => { rc.set(p, down); return rc.intersectObjects(ms, false).length > 0; });
  }
}

// HOOK, from the motion the checker logs: in the first second the camera must move, the person must move, and an
// event (a sound) must land within 0.5 s. Returns the problems found, as text.
export function hookCheck(motion, events = []) {
  const first = motion.filter((m) => m.t <= 1.0 + 1e-6); if (first.length < 2) return [];
  // the largest change from frame 0 at ANY moment in that second (a swat out and back counts, not just where it ends)
  const out = [], a = first[0]; let camMove = 0, turn = 0, most = 0;
  for (const b of first) {
    camMove = Math.max(camMove, Math.hypot(...a.cam.map((x, i) => x - b.cam[i])));
    turn = Math.max(turn, Math.acos(Math.min(1, a.look.reduce((s, x, i) => s + x * b.look[i], 0))) * 180 / Math.PI);
    for (const name of Object.keys(a.people || {})) { const pa = a.people[name], pb = (b.people || {})[name]; if (!pb) continue;
      pa.forEach((p, i) => { most = Math.max(most, Math.hypot(p[0] - pb[i][0], p[1] - pb[i][1], p[2] - pb[i][2])); }); }
  }
  if (camMove < 0.15 && turn < 6) out.push(`camera barely moves in the first second (${(camMove * 100).toFixed(0)} cm, ${turn.toFixed(0)} deg)`);
  if (most < 0.2) out.push(`nobody moves much in the first second (largest move ${(most * 100).toFixed(0)} cm)`);
  const ev = events.map((e) => e.t).filter((x) => x >= 0).sort((x, y) => x - y)[0];
  if (ev === undefined || ev > 0.5) out.push(`first event (sound) at ${ev === undefined ? 'none' : ev.toFixed(2) + ' s'}: it should land by 0.5 s`);
  return out;
}
