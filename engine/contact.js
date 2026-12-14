// contact.js: the contact checker: catches hands, sinking and phasing.
// Run per frame by `node grease.mjs contacts <out.jsonl>`, read by analyzer/contacts.py.
// Every frame it measures, in world space and only for points the camera can see:
//   sink  - a vertex of a person, dog or prop below the ground under it (the film's groundAt), and how deep
//   air   - each prop's lowest point above the ground, so the reader can flag a prop hanging still in mid-air
//   grip  - each prop grip point (prop.userData.grip) to the nearest fist, and the angle between a grip BAR and that
//           fist's hollow (a hand "holding" a bar it doesn't touch, or holding it the wrong way round)
//   phase - points of one body or prop deep inside another's core (people and dogs: bone capsules well inside the skin;
//           props: their mesh boxes shrunk 25 %), and a hand inside its own torso or thighs
// The cores are deliberately smaller than the bodies, so a touch never counts: only real passing-through does.
//
// A film registers what to watch:
//   const check = makeContacts({ people: CAST, dogs: [DOG, ...], props: { case: CASE, mug: MUG, ... }, groundAt, cam });
//   window.contactAt = (t) => { frame(t); return check(); };
// Props opt in to grip checks with userData.grip = [{ p: V(local point), axis: V(local bar axis) | null }].
// A prop that legitimately rests off the ground (on a table, a porch rail) sets userData.restsOn = true for that span.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SKIP_MESH = /eye|lash|brow|teeth|tongue/i;
const HAND_BONE = /wrist|finger|thumb|metacarpal|lowerarm02/;
const CAPS = [   // a person's core: [bone a, bone b, radius in m at 1.75 m tall]; well inside the skin
  ['spine05', 'spine01', 0.085], ['spine01', 'neck02', 0.05], ['head', 'head', 0.07],   // MakeHuman: spine05 is the bottom, spine01 the top
  ['upperarm01.L', 'lowerarm01.L', 0.03], ['upperarm01.R', 'lowerarm01.R', 0.03],
  ['upperleg01.L', 'lowerleg01.L', 0.05], ['upperleg01.R', 'lowerleg01.R', 0.05],
  ['lowerleg01.L', 'foot.L', 0.035], ['lowerleg01.R', 'foot.R', 0.035],
];
const OWN = new Set([0, 5, 6]);   // a hand may not sink into its own torso or thighs

function segDist(p, a, b) {
  const ab = b.clone().sub(a), l2 = ab.lengthSq();
  const u = l2 < 1e-9 ? 0 : Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / l2));
  return p.distanceTo(a.clone().addScaledVector(ab, u));
}
const visibleChain = (o) => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; };

// pick ~n evenly spread vertex indices of a skinned body, with each one's dominant bone name
function skinSamples(meshes, n) {
  const list = meshes.filter((m) => m.isSkinnedMesh && !SKIP_MESH.test(m.name) && !(m.material && m.material.transparent && m.material.opacity < 0.5));
  const total = list.reduce((s, m) => s + m.geometry.attributes.position.count, 0), step = Math.max(1, Math.floor(total / n)), out = [];
  for (const m of list) {
    const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight, c = m.geometry.attributes.position.count;
    const idx = []; for (let i = 0; i < c; i += step) {
      let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
      idx.push([i, (m.skeleton.bones[best] || {}).name || '']);
    }
    out.push({ m, idx });
  }
  return out;
}
function skinPoints(S) {
  const pts = [], v = new THREE.Vector3();
  for (const { m, idx } of S) { if (!visibleChain(m)) continue; m.updateMatrixWorld(true);
    for (const [i, bn] of idx) { m.getVertexPosition(i, v); pts.push({ p: v.clone().applyMatrix4(m.matrixWorld), hand: HAND_BONE.test(bn), bn }); } }
  return pts;
}
// a rigid prop: ~n vertex samples over all its meshes, and its boxes (local geometry boxes, shrunk) for the core
function propSetup(obj, n) {
  const meshes = []; obj.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.geometry && o.geometry.attributes.position) meshes.push(o); });
  const total = meshes.reduce((s, m) => s + m.geometry.attributes.position.count, 0), step = Math.max(1, Math.floor(total / n));
  return meshes.map((m) => { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox.clone(), c = b.getCenter(V(0, 0, 0)), s = b.getSize(V(0, 0, 0)).multiplyScalar(0.85 / 2);
    // the core is the ellipsoid inside the mesh's box (85 %); a sheet, rod, label or a hollow shell (a lid's dome,
    // userData.hollow on the prop) has no core worth testing
    const thin = Math.min(s.x, s.y, s.z) < 0.012 || obj.userData.hollow;
    const idx = []; for (let i = 0; i < m.geometry.attributes.position.count; i += step) idx.push(i);
    return { m, idx, core: thin ? null : { c, s } }; });
}

export function makeContacts({ people = {}, dogs = [], props = {}, groundAt, cam, tol = 0.015 }) {
  const P = Object.entries(people).map(([name, R]) => ({ name, R, S: skinSamples(R.meshes, 900), k: (R.height || 1.75) / 1.75 }));
  const D = dogs.map((R, i) => ({ name: 'dog' + (i ? i : ''), R, S: skinSamples(R.meshes, 500) }));
  const Q = Object.entries(props).map(([name, o]) => ({ name, o, M: propSetup(o, 300), last: null }));
  const v = new THREE.Vector3(), seen = (p) => { v.copy(p).project(cam); return v.z > -1 && v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1; };
  const fistOf = (R, s) => { const Wr = R.wp('wrist.' + s), M = R.wp('finger3-1.' + s), I = R.wp('finger2-1.' + s), Pk = R.wp('finger5-1.' + s);
    const ax = M.clone().sub(Wr).normalize(), k = s === 'L' ? 1 : -1, nn = Pk.clone().sub(I).normalize().cross(ax).multiplyScalar(k).normalize();
    return { c: Wr.clone().lerp(M, 0.9).addScaledVector(nn, 0.028), hollow: ax.clone().cross(nn).normalize(), who: R }; };
  const dogCore = (R) => { const g = (n) => { try { return R.wp(n); } catch { return null; } };
    const fa = [g('fa1'), g('fa1L')].filter(Boolean), ha = [g('ha1'), g('ha1L')].filter(Boolean), caps = [];
    if (fa.length && ha.length) { const a = fa.reduce((s, x) => s.add(x), V(0, 0, 0)).multiplyScalar(1 / fa.length), b = ha.reduce((s, x) => s.add(x), V(0, 0, 0)).multiplyScalar(1 / ha.length);
      caps.push([a.add(V(0, 0.05, 0)), b.add(V(0, 0.05, 0)), 0.08]); }
    const h = g('head'); if (h) caps.push([h, h, 0.05]); return caps; };

  return function sample() {
    const out = { sink: [], air: [], grip: [], phase: [] };
    // cores of everyone visible this frame
    const cores = [];
    for (const x of P) { if (!visibleChain(x.R.root)) continue; const caps = [];
      CAPS.forEach(([a, b, r], i) => { try { caps.push([x.R.wp(a), x.R.wp(b), r * x.k, i]); } catch { /* a rig without that bone */ } });
      cores.push({ name: x.name, kind: 'person', caps }); }
    for (const x of D) if (visibleChain(x.R.root)) cores.push({ name: x.name, kind: 'dog', caps: dogCore(x.R).map((c) => [...c, -1]) });
    for (const x of Q) if (visibleChain(x.o)) { x.o.updateMatrixWorld(true); cores.push({ name: x.name, kind: 'prop', boxes: x.M.filter((mm) => mm.core && visibleChain(mm.m)).map((mm) => ({ inv: mm.m.matrixWorld.clone().invert(), ...mm.core })) }); }
    const inside = (core, p, selfHand) => {
      if (core.caps) { for (const [a, b, r, i] of core.caps) { if (selfHand && !OWN.has(i)) continue; const d = segDist(p, a, b); if (d < r) { inside.part = i >= 0 ? CAPS[i][0] : 'body'; return r - d; } } return 0; }
      for (const bx of core.boxes) { const l = p.clone().applyMatrix4(bx.inv).sub(bx.c), e = Math.hypot(l.x / bx.s.x, l.y / bx.s.y, l.z / bx.s.z); if (e < 1) return (1 - e) * Math.min(bx.s.x, bx.s.y, bx.s.z); }
      return 0;
    };
    const fists = []; for (const x of P) if (visibleChain(x.R.root)) for (const s of ['L', 'R']) { try { fists.push({ ...fistOf(x.R, s), name: x.name + '.' + s }); } catch { /* no fingers */ } }

    const test = (name, pts) => {   // pts: [{p, hand}]
      let sink = 0, sp = null, sb = ''; const hits = {};
      for (const q of pts) { const p = q.p;
        const g = groundAt(p.x, p.z); if (g != null && g - p.y > sink && seen(p)) { sink = g - p.y; sp = p; sb = q.bn || ''; }
        for (const c of cores) {
          if (c.name === name) { if (q.hand && c.kind === 'person') { const d = inside(c, p, true); if (d > 0.005 && seen(p)) hits[name + ' hand>self'] = Math.max(hits[name + ' hand>self'] || 0, d); } continue; }
          inside.part = ''; const d = inside(c, p, false) - (q.hand && c.kind === 'prop' ? 0.015 : 0); if (d > 0.005 && seen(p)) { const key = c.name + (inside.part ? ':' + inside.part : '') + (q.bn ? ' <' + q.bn : ''); hits[key] = Math.max(hits[key] || 0, d); }
        } }
      if (sink > tol) out.sink.push([name, +sink.toFixed(3), sp.toArray().map((u) => +u.toFixed(2)).concat(sb ? [sb] : [])]);
      for (const [k, d] of Object.entries(hits)) out.phase.push([name, k, +d.toFixed(3)]);
    };
    for (const x of P) if (visibleChain(x.R.root)) test(x.name, skinPoints(x.S));
    for (const x of D) if (visibleChain(x.R.root)) test(x.name, skinPoints(x.S));
    for (const x of Q) {
      if (!visibleChain(x.o)) { x.last = null; continue; }
      const pts = []; let low = Infinity, lowP = null, anySeen = false;
      for (const mm of x.M) { if (!visibleChain(mm.m)) continue; const pa = mm.m.geometry.attributes.position;
        for (const i of mm.idx) { const p = V(pa.getX(i), pa.getY(i), pa.getZ(i)).applyMatrix4(mm.m.matrixWorld); pts.push({ p, hand: false });
          if (seen(p)) anySeen = true; const g = groundAt(p.x, p.z); if (g != null && p.y - g < low) { low = p.y - g; lowP = p; } } }
      test(x.name, pts);
      const c = new THREE.Box3().setFromObject(x.o).getCenter(V(0, 0, 0));
      const gps = (x.o.userData.grip || []).map((g) => g.p.clone().applyMatrix4(x.o.matrixWorld)); if (!gps.length) gps.push(c);
      const near = fists.length ? Math.min(...fists.flatMap((f) => gps.map((g) => f.c.distanceTo(g)))) : 9;
      // resting on another prop (a lid on its can) counts as supported
      let on = x.o.userData.restsOn ? 1 : 0;
      if (!on && lowP) for (const y of Q) { if (y === x || !visibleChain(y.o)) continue; const bb = new THREE.Box3().setFromObject(y.o).expandByScalar(0.03); if (bb.containsPoint(lowP)) { on = 1; break; } }
      if (anySeen && lowP) out.air.push([x.name, +low.toFixed(3), c.toArray().map((u) => +u.toFixed(3)), +near.toFixed(2), on]);
      for (const gp of x.o.userData.grip || []) {
        const w = gp.p.clone().applyMatrix4(x.o.matrixWorld); if (!seen(w)) continue;
        let best = null; for (const f of fists) { const d = f.c.distanceTo(w); if (!best || d < best.d) best = { d, f }; }
        if (!best || best.d > 0.15) continue;
        let ang = null; if (gp.axis) { const a = gp.axis.clone().transformDirection(x.o.matrixWorld); ang = Math.round(THREE.MathUtils.radToDeg(Math.acos(Math.min(1, Math.abs(a.dot(best.f.hollow)))))); }
        out.grip.push([x.name, best.f.name, +best.d.toFixed(3), ang]);
      }
    }
    return out;
  };
}
