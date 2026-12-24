// Pose rig for the realistic MakeHuman cast (makehuman/build_cast.py -> assets/<name>.glb, MPFB "default" rig).
// Every frame: P.reset() puts every bone back to rest, then the shot places P.root and poses the body with
// world-space helpers: rot (about a body axis), aim, 2-bone IK for arms and legs, flat feet, look-at, lids, jaw, fingers.
// Body space: the person faces +z, +x is their LEFT, +y up (MakeHuman's own axes), turned by P.root.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const hash = (x) => { const s = Math.sin(x * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };   // 0..1, fixed per input
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const loader = new GLTFLoader();

// a brightness ramp for hair textures (MakeHuman hair is brown): keeps the alpha, maps light -> the ramp
export function rampTexture(t, lo, hi) {
  const im = t.image, c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const l = Math.min(1, (0.3 * a[i] + 0.59 * a[i + 1] + 0.11 * a[i + 2]) / 140); for (let k = 0; k < 3; k++) a[i + k] = lo[k] + (hi[k] - lo[k]) * l; }
  g.putImageData(d, 0, 0); const nt = new THREE.CanvasTexture(c); nt.colorSpace = THREE.SRGBColorSpace; nt.flipY = t.flipY; nt.wrapS = t.wrapS; nt.wrapT = t.wrapT; return nt;
}

// ---- recolouring clothes (opts.top / opts.bottom / opts.shoes) ----
// A colour '#rrggbb' becomes a ramp around it (the texture's own folds, seams and stripes stay, in the new colour);
// [lo, hi] RGB arrays set the ramp exactly. Each garment's average brightness lands on the asked colour.
const toRamp = (c) => { if (Array.isArray(c)) return c; const k = new THREE.Color(c), r = [k.r, k.g, k.b].map((x) => Math.round(255 * Math.pow(x, 1 / 2.2)));
  return [r.map((x) => x * 0.32), r.map((x) => Math.min(255, x * 1.55 + 12))]; };
// The clothes mesh holds shirt and trousers in one texture. Split it by UV island: an island whose bind-pose height
// is above `cut` is the top, the rest the bottom. Returns a canvas mask (white = top) in texture space.
function topMask(mesh, cut) {
  const g = mesh.geometry, pos = g.attributes.position, uv = g.attributes.uv, n = pos.count, im = mesh.material.map.image;
  const parent = new Int32Array(n).map((_, i) => i), find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const tri = g.index ? g.index.array : Array.from({ length: n }, (_, i) => i);
  for (let k = 0; k < tri.length; k += 3) { const a = find(tri[k]); parent[find(tri[k + 1])] = a; parent[find(tri[k + 2])] = a; }
  const sum = new Float64Array(n), cnt = new Int32Array(n), v = new THREE.Vector3(); mesh.updateMatrixWorld(true);
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i); mesh.localToWorld(v); const r = find(i); sum[r] += v.y; cnt[r]++; }
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d');
  x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = 3; x.lineJoin = 'round';
  const fy = mesh.material.map.flipY, P = (i) => [uv.getX(i) * c.width, (fy ? 1 - uv.getY(i) : uv.getY(i)) * c.height];
  for (let k = 0; k < tri.length; k += 3) { const r = find(tri[k]); if (sum[r] / cnt[r] <= cut) continue;
    x.beginPath(); x.moveTo(...P(tri[k])); x.lineTo(...P(tri[k + 1])); x.lineTo(...P(tri[k + 2])); x.closePath(); x.fill(); x.stroke(); }
  return x.getImageData(0, 0, c.width, c.height).data;
}
// recolour a texture: texels where mask says top get `top`, the others `bottom` (null = leave that part as it is)
function recolour(t, mask, top, bottom) {
  const im = t.image, c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
  const lum = (i) => 0.3 * a[i] + 0.59 * a[i + 1] + 0.11 * a[i + 2], isTop = (i) => !mask || mask[i] > 127;
  const mean = [0, 0], cnt = [0, 0];
  for (let i = 0; i < a.length; i += 16) if (a[i + 3] > 8) { const s = isTop(i) ? 0 : 1; mean[s] += lum(i); cnt[s]++; }
  const ramps = [top && toRamp(top), bottom && toRamp(bottom)], m = mean.map((x, s) => x / Math.max(1, cnt[s]));
  for (let i = 0; i < a.length; i += 4) { const s = isTop(i) ? 0 : 1, rr = ramps[s]; if (!rr) continue;
    const l = Math.min(1, 0.5 * lum(i) / Math.max(8, m[s])); for (let k = 0; k < 3; k++) a[i + k] = rr[0][k] + (rr[1][k] - rr[0][k]) * l; }
  g.putImageData(d, 0, 0); const nt = new THREE.CanvasTexture(c); nt.colorSpace = THREE.SRGBColorSpace; nt.flipY = t.flipY; nt.wrapS = t.wrapS; nt.wrapT = t.wrapT; return nt;
}
// skin tones: multiplied onto the base skin texture (the cast is built light-skinned)
export const SKIN = { light: '#ffffff', olive: '#ecd0b4', tan: '#d8a985', brown: '#a8754f', dark: '#6f4a33' };

// opts: height (m, top of head), hair: [lo, hi] colour ramp, top / bottom / shoes: '#rrggbb' (see recolour above),
// skin: SKIN.<tone> or a colour, tint: { meshRegex: colour }, rough: { meshRegex: roughness }
// Skin pokes through tops when arms go up (the shoulders lift into the cloth). Push every body vertex that has
// cloth within 2.5 cm outside it a few mm inward along its normal, in bind space, so it stays under the cloth.
function tuckSkin(body, cloths, depth) {
  if (!body || !cloths.length || !depth) return;
  const CELL = 0.025, grid = new Map(), key = (x, y, z) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)},${Math.floor(z / CELL)}`;
  for (const c of cloths) { const p = c.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = key(p.getX(i), p.getY(i), p.getZ(i)); (grid.get(k) || grid.set(k, []).get(k)).push(p.getX(i), p.getY(i), p.getZ(i)); } }
  const p = body.geometry.attributes.position, nr = body.geometry.attributes.normal;
  let moved = 0;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = nr.getX(i), ny = nr.getY(i), nz = nr.getZ(i);
    const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), cz = Math.floor(z / CELL);
    let hit = false;
    for (let a = -1; a <= 1 && !hit; a++) for (let b = -1; b <= 1 && !hit; b++) for (let c = -1; c <= 1 && !hit; c++) {
      const L = grid.get(`${cx + a},${cy + b},${cz + c}`); if (!L) continue;
      for (let j = 0; j < L.length; j += 3) { const dx = L[j] - x, dy = L[j + 1] - y, dz = L[j + 2] - z;
        if (dx * dx + dy * dy + dz * dz < CELL * CELL && dx * nx + dy * ny + dz * nz > -0.002) { hit = true; break; } }
    }
    if (hit) { p.setXYZ(i, x - nx * depth, y - ny * depth, z - nz * depth); moved++; }
  }
  p.needsUpdate = true; body.userData.tucked = moved;
}

export async function loadPerson(name, opts = {}) {
  const gltf = await loader.loadAsync(`./assets/${name}.glb`);
  const model = gltf.scene, root = new THREE.Group(); root.name = name; root.add(model);
  const bone = {}, meshes = [];
  model.traverse((o) => {
    if (o.isBone) bone[o.name] = bone[o.name.replace(/([LR])$/, '.$1')] = o;   // GLTFLoader drops the dots: upperarm01L
    if (o.isMesh) {
      meshes.push(o); o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
      const m = o.material, n = o.name;
      m.envMapIntensity = 0.8; m.transparent = false; m.depthWrite = true; m.opacity = 1;   // glTF marks skin/clothes BLEND: sorting made faces see-through
      if (/short0|ponytail|bob0|long0|eyebrow|eyelash/.test(n)) { m.alphaTest = 0.4; m.side = THREE.DoubleSide; m.roughness = 0.7; if (/eyelash/.test(n)) m.color = new THREE.Color('#2a1a12'); }
      if (/body/.test(n)) { m.roughness = 0.68; if ('specularIntensity' in m) m.specularIntensity = 0.12; }   // full skin shine drew white slivers in the lip line, nostrils and eye corners under a close light
      if (/suit|shoes/.test(n)) m.roughness = 0.88;
      if (/high-poly/.test(n)) { m.roughness = 0.12; m.transparent = true; m.depthWrite = false; o.renderOrder = 2; }
      if (opts.hair && /short0|ponytail|bob0|long0|eyebrow/.test(n) && m.map) { m.map = rampTexture(m.map, ...opts.hair); m.color = new THREE.Color('#ffffff'); }
      if (/eyelash/.test(n)) { m.normalMap = null; m.envMapIntensity = 0; if ('specularIntensity' in m) m.specularIntensity = 0; }
      if (/eyebrow/.test(n)) { m.roughness = 1; m.normalMap = null; m.envMapIntensity = 0; if ('specularIntensity' in m) m.specularIntensity = 0; if (opts.brow) m.color = new THREE.Color(opts.brow); }   // pale brow texture + a strong normal map: ramped and lit it came out white
      for (const [re, col] of Object.entries(opts.tint || {})) if (new RegExp(re).test(n)) m.color = new THREE.Color(col);
      for (const [re, rr] of Object.entries(opts.ramp || {})) if (new RegExp(re).test(n) && m.map) { m.map = rampTexture(m.map, ...rr); m.color = new THREE.Color('#ffffff'); }
      for (const [re, r] of Object.entries(opts.rough || {})) if (new RegExp(re).test(n)) m.roughness = r;
    }
  });
  // scale to the asked height (top of the body mesh)
  model.updateMatrixWorld(true);
  const body = meshes.find((m) => /body/.test(m.name));
  if (opts.top || opts.bottom) for (const m of meshes.filter((m) => /suit/.test(m.name) && m.material.map)) {
    const hip = bone['upperleg01.L'].getWorldPosition(V()).y, neck = bone['neck01'].getWorldPosition(V()).y;
    m.material.map = recolour(m.material.map, topMask(m, hip + 0.3 * (neck - hip)), opts.top, opts.bottom); m.material.color = new THREE.Color('#ffffff');
  }
  if (opts.shoes) for (const m of meshes.filter((m) => /shoes/.test(m.name) && m.material.map)) { m.material.map = recolour(m.material.map, null, opts.shoes, opts.shoes); m.material.color = new THREE.Color('#ffffff'); }
  if (opts.skin && body) body.material.color = new THREE.Color(opts.skin);
  if (!opts.outfit) tuckSkin(body, meshes.filter((m) => /suit/.test(m.name)), opts.tuck ?? 0.008);
  let top = 0; { const p = body.geometry.attributes.position, v = new THREE.Vector3(); body.updateMatrixWorld(true);
    for (let i = 0; i < p.count; i += 7) { v.fromBufferAttribute(p, i); body.localToWorld(v); top = Math.max(top, v.y); } }
  const scale = opts.height ? opts.height / top : 1; model.scale.setScalar(scale);
  root.updateMatrixWorld(true);
  const rest = []; model.traverse((o) => { if (o.isBone) rest.push([o, o.quaternion.clone(), o.position.clone()]); });

  const P = { name, root, model, bone, meshes, scale, height: top * scale };
  // each bone's "forward" (the body's +z at rest) in its own space, so look/eyes know where a bone faces now
  const fwdLocal = {};
  for (const n of ['head', 'eye.L', 'eye.R']) fwdLocal[n] = V(0, 0, 1).applyQuaternion(bone[n].getWorldQuaternion(new THREE.Quaternion()).invert());
  const fwdOf = (n) => fwdLocal[n].clone().applyQuaternion(bone[n].getWorldQuaternion(new THREE.Quaternion())).normalize();
  // Irises, painted on: the eye asset's iris texture does not survive the GLB export (the exporter warns that more
  // than one image feeds the shader and keeps the first), so every face rendered with blank white eyes. Two discs
  // per eye, iris and pupil, parented to the eye BONE so they track every glance, sit 11 mm out along the bone's
  // own forward axis, and read at close-up range even with the texture missing.
  if (opts.iris !== false) {
    const irisC = new THREE.Color(opts.iris || '#4a2f1c'), pupilC = new THREE.Color('#0d0a08');
    // the eye mesh is transparent (depthWrite false, renderOrder 2): the discs must draw after it, and they
    // sit on the measured front of the eyeball (not an assumed 11 mm that ended up behind the eye surface)
    const eyeMesh = meshes.find((m) => /high-poly/.test(m.name));
    for (const s of ['L', 'R']) {
      const b = bone['eye.' + s]; if (!b) continue;
      const f = fwdLocal['eye.' + s].clone().normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), f);
      let front = 0.0112;
      if (eyeMesh) {
        const c = b.getWorldPosition(V()), v = V(), p = eyeMesh.geometry.attributes.position;
        const fw = f.clone().applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion())).normalize();
        for (let i = 0; i < p.count; i++) {
          eyeMesh.getVertexPosition(i, v); eyeMesh.localToWorld(v); if (v.distanceTo(c) > 0.032) continue;
          front = Math.max(front, v.clone().sub(c).dot(fw));
        }
      }
      const R = Math.min(0.0060, Math.max(0.0046, front * 0.46)) * (opts.irisSize || 1);
      const disc = (r, col, d, order) => {
        const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24),
          new THREE.MeshBasicMaterial({ color: col, toneMapped: false, side: THREE.DoubleSide, transparent: true, depthTest: true, depthWrite: false }));
        m.position.copy(f).multiplyScalar(d); m.quaternion.copy(q); m.renderOrder = order; b.add(m);
      };
      disc(R, irisC, front + 0.0004, 4); disc(R * 0.42, pupilC, front + 0.0007, 5);
    }
  }
  P.b = (n) => { const b = bone[n]; if (!b) throw new Error(`${name}: no bone ${n}`); return b; };
  P.reset = () => { for (const [b, q, p] of rest) { b.quaternion.copy(q); b.position.copy(p); } root.updateMatrixWorld(true); };
  P.wp = (n) => P.b(n).getWorldPosition(new THREE.Vector3());
  P.bodyQ = () => root.getWorldQuaternion(new THREE.Quaternion());
  P.toWorldDir = (x, y, z) => V(x, y, z).applyQuaternion(P.bodyQ());
  P.local = (x, y, z) => root.localToWorld(V(x, y, z));          // a point in this person's body space (feet origin)
  // rotate bone n by ang about a world axis through its pivot
  P.wrot = (n, axis, ang) => {
    const b = P.b(n); b.parent.getWorldQuaternion(_q1); b.getWorldQuaternion(_q2);
    _q3.setFromAxisAngle(axis.clone().normalize(), ang).multiply(_q2); b.quaternion.copy(_q1.invert().multiply(_q3)); b.updateMatrixWorld(true);
  };
  // rotate about a BODY axis: rot('spine03', [1,0,0], 0.2) bends forward (head goes to +z), [0,0,1] leans to his right? -> +ang tips the top toward -x (his right)
  P.rot = (n, axis, ang) => { if (ang) P.wrot(n, P.toWorldDir(...axis), ang); };
  // turn bone n so its descendant `child` heads toward world `target`
  P.aim = (n, child, target) => {
    const b = P.b(n), p = P.wp(n), d0 = P.wp(child).sub(p).normalize(), d1 = target.clone().sub(p).normalize();
    b.parent.getWorldQuaternion(_q1); b.getWorldQuaternion(_q2);
    b.quaternion.copy(_q1.invert().multiply(_q3.setFromUnitVectors(d0, d1).multiply(_q2))); b.updateMatrixWorld(true);
  };
  // 2-bone IK: a -> mid -> end reaches `target`, the middle joint bent toward `pole` (world points)
  const ik = (a, mid, end, target, pole) => {
    const A = P.wp(a), L1 = A.distanceTo(P.wp(mid)), L2 = P.wp(mid).distanceTo(P.wp(end));
    const d = Math.max(0.05, Math.min(A.distanceTo(target), L1 + L2 - 1e-4)), dir = target.clone().sub(A).normalize();
    const x = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
    const pv = pole.clone().sub(A); pv.sub(dir.clone().multiplyScalar(pv.dot(dir)));
    if (pv.lengthSq() < 1e-8) pv.copy(P.toWorldDir(0, 0, 1)); pv.normalize();
    const M = A.clone().addScaledVector(dir, x).addScaledVector(pv, h);
    P.aim(a, mid, M); P.aim(mid, end, target);
  };
  P.arm = (s, target, pole) => ik('upperarm01.' + s, 'lowerarm01.' + s, 'wrist.' + s, target, pole);
  P.leg = (s, target, pole) => ik('upperleg01.' + s, 'lowerleg01.' + s, 'foot.' + s, target, pole);
  // default poles: elbows out-back-down, knees forward
  P.elbowPole = (s, out = 0.4, back = -0.3, down = -0.2) => { const k = s === 'L' ? 1 : -1; return P.wp('upperarm01.' + s).add(P.toWorldDir(k * out, down, back)); };
  P.kneePole = (s, fwd = 0.6, out = 0.08) => { const k = s === 'L' ? 1 : -1; return P.wp('lowerleg01.' + s).add(P.toWorldDir(k * out, 0, fwd)); };
  // foot: point the toes along world dir `fwd` (default: body forward), level or pitched (+ = toes down, tiptoe)
  P.foot = (s, pitch = 0, fwd = null) => {
    const f = fwd ? fwd.clone() : P.toWorldDir(0, 0, 1); f.y = 0; f.normalize();
    const L = P.wp('foot.' + s).distanceTo(P.wp('toe3-1.' + s));
    const T = P.wp('foot.' + s).addScaledVector(f, L * Math.cos(0.3 + pitch)).add(V(0, -L * Math.sin(0.3 + pitch), 0));
    P.aim('foot.' + s, 'toe3-1.' + s, T);
  };
  // hand: fingers point along world dir `dir`, palm facing world `palm` (both directions), then curl 0..1
  P.hand = (s, dir, palm, curl = 0.25, thumb = 0.3) => {
    const w = 'wrist.' + s, W0 = P.wp(w);
    if (dir) {
      P.aim(w, 'finger3-1.' + s, W0.clone().add(dir));
      if (palm) {   // twist about the finger axis until the palm normal (index->pinky cross finger dir) faces `palm`
        const ax = P.wp('finger3-1.' + s).sub(W0).normalize(), b = P.b(w), q0 = b.quaternion.clone(); let best = 0, bd = -9;
        const k = s === 'L' ? 1 : -1;
        for (let i = 0; i < 24; i++) {
          b.quaternion.copy(q0); P.wrot(w, ax, (i / 24) * Math.PI * 2);
          const across = P.wp('finger5-1.' + s).sub(P.wp('finger2-1.' + s)).normalize();
          const n = across.cross(ax).multiplyScalar(k); const d = n.dot(palm); if (d > bd) { bd = d; best = i; }
        }
        b.quaternion.copy(q0); P.wrot(w, ax, (best / 24) * Math.PI * 2);
      }
    }
    for (let f = 2; f <= 5; f++) for (let j = 1; j <= 3; j++) { const b = bone[`finger${f}-${j}.${s}`]; if (b) b.rotation.x += curl * (j === 1 ? 0.9 : 1.2); }
    for (let j = 2; j <= 3; j++) { const b = bone[`finger1-${j}.${s}`]; if (b) b.rotation.x += thumb * 0.6; }
    root.updateMatrixWorld(true);
  };
  // head + neck look at a world point (amt 0..1 of the full turn; the neck takes 40 %)
  P.look = (target, amt = 1) => {
    const eyes = P.wp('eye.L').add(P.wp('eye.R')).multiplyScalar(0.5);
    const cur = fwdOf('head'), want = target.clone().sub(eyes).normalize();
    if (P.worn?.brace?.visible) {   // a neck brace stops the chin going down: he looks down with his eyes instead
      const U = P.wp('neck01').sub(P.wp('spine01')).normalize(), d = want.dot(U), lim = -0.12;
      if (d < lim) want.addScaledVector(U, lim - d).normalize();
    }
    const q = new THREE.Quaternion().setFromUnitVectors(cur, want);
    for (const [bn, k] of [['neck02', 0.4], ['head', 0.6]]) {
      const qq = new THREE.Quaternion().slerp(q, k * amt), b = P.b(bn); b.parent.getWorldQuaternion(_q1); b.getWorldQuaternion(_q2);
      b.quaternion.copy(_q1.invert().multiply(qq.multiply(_q2))); b.updateMatrixWorld(true);
    }
  };
  // eyeballs toward a world point (30 degrees at most)
  P.eyes = (target) => {
    for (const s of ['L', 'R']) {
      const n = 'eye.' + s, b = P.b(n), cur = fwdOf(n), want = target.clone().sub(P.wp(n)).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(cur, want), ang = 2 * Math.acos(Math.min(1, Math.abs(q.w)));
      if (ang > 0.5) q.slerp(new THREE.Quaternion(), 1 - 0.5 / ang);
      b.parent.getWorldQuaternion(_q1); b.getWorldQuaternion(_q2); b.quaternion.copy(_q1.invert().multiply(q.multiply(_q2))); b.updateMatrixWorld(true);
    }
  };
  // lids: 0 open .. 1 shut (upper lid down, lower lid up a little); jaw: 0 shut .. 1 wide open
  P.lids = (a, s = null) => {
    for (const side of s ? [s] : ['L', 'R']) {
      const up = bone['orbicularis03.' + side], lo = bone['orbicularis04.' + side];
      if (up) up.rotation.x += 0.62 * a; if (lo) lo.rotation.x -= 0.18 * a;
    }
    root.updateMatrixWorld(true);
  };
  P.jaw = (a) => { const j = bone.jaw; if (j) j.rotation.x += 0.38 * a; root.updateMatrixWorld(true); };
  // stand: feet planted at world points (or under the hips), knees slightly soft
  P.plant = (pl = null, pr = null, pitch = 0) => {

    const L = pl || P.local(0.11, 0, 0), R = pr || P.local(-0.11, 0, 0);
    P.leg('L', L.clone().add(V(0, 0.07 * P.scale, 0)), P.kneePole('L')); P.foot('L', pitch);
    P.leg('R', R.clone().add(V(0, 0.07 * P.scale, 0)), P.kneePole('R')); P.foot('R', pitch);
  };
  // breathing + tiny sway so nobody is a statue (k = phase)
  // The life layer (STYLE.md rule 1): breathing, a slow weight shift, small head moves, eye darts and blinks.
  // o.blink = false for a stare into the lens (no blinks); o.eyes = false when the eyes are aimed by hand.
  P.alive = (t, k = 0, amt = 1, o = {}) => {
    const br = Math.sin(t * (2 * Math.PI / 3.8) + k);                       // one breath every ~3.8 s
    P.rot('spine03', [1, 0, 0], 0.012 * amt * Math.sin(t * 2.6 + k) - 0.012 * amt * br);
    P.rot('spine05', [1, 0, 0], 0.008 * amt * br);
    P.rot('spine01', [0, 0, 1], 0.012 * amt * Math.sin(t * 0.45 + k * 1.3));  // weight shifting from foot to foot
    P.rot('neck02', [0, 1, 0], 0.03 * amt * Math.sin(t * 0.9 + k * 2));
    P.rot('neck02', [1, 0, 0], 0.015 * amt * Math.sin(t * 1.3 + k * 3));
    if (o.eyes !== false) {                                                    // eyes hop to a new spot every ~1.3 s
      const i = Math.floor(t / 1.3 + k), dx = (hash(i * 7 + seed) - 0.5) * 0.12, dy = (hash(i * 13 + seed) - 0.5) * 0.06;
      for (const s of ['L', 'R']) { const e = bone['eye.' + s]; if (e) { e.rotation.y += dx * amt; e.rotation.x += dy * amt; } }
    }
    if (o.blink !== false) P.lids(blinkAt(t));
    root.updateMatrixWorld(true);
  };
  // blinks: every 2-5 s at random (fixed per person), 0.05 s down, 0.1 s up
  const seed = [...name].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 997, blinks = [];
  for (let b = hash(seed) * 2, i = 0; b < 120; i++) { blinks.push(b); b += 2 + 3 * hash(seed + i * 3.7); }
  const blinkAt = (t) => { for (const b of blinks) { const a = t - b; if (a < 0) return 0; if (a < 0.05) return a / 0.05; if (a < 0.15) return 1 - (a - 0.05) / 0.1; } return 0; };
  P.blinkAt = blinkAt;
  // hold a disc (frisbee, plate) by its rim: the rim sits in the web of the hand, fingers underneath, thumb on top.
  // Call after the arm and P.hand are posed. The disc's own up axis = the palm normal; it reaches out past the knuckles.
  P.grip = (s, obj, R = 0.13, o = {}) => {
    const k = s === 'L' ? 1 : -1, W = P.wp('wrist.' + s), M = P.wp('finger3-1.' + s), I = P.wp('finger2-1.' + s), Pk = P.wp('finger5-1.' + s);
    const ax = M.clone().sub(W).normalize(), n = Pk.clone().sub(I).normalize().cross(ax).multiplyScalar(k).normalize();
    const rim = M.clone().lerp(I, 0.4).addScaledVector(ax, -0.015).addScaledVector(n, o.lift ?? 0.022);
    const out = ax.clone().addScaledVector(n, -ax.dot(n)).normalize();
    obj.position.copy(rim).addScaledVector(out, R - 0.01);
    const qUp = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n);
    obj.quaternion.copy(qUp); return { rim, n, out };
  };
  // arms hanging relaxed (bend 0..1 bends the elbows), hands loose
  P.armLen = (s) => P.wp('upperarm01.' + s).distanceTo(P.wp('lowerarm01.' + s)) + P.wp('lowerarm01.' + s).distanceTo(P.wp('wrist.' + s));
  P.armsDown = (bend = 0.1, sides = ['L', 'R']) => {
    for (const s of sides) {
      const k = s === 'L' ? 1 : -1, sh = P.wp('upperarm01.' + s), L = P.armLen(s);
      // the wrist hangs a little out from the shoulder, so the hand rests beside the thigh, not in it
      P.arm(s, sh.clone().add(P.toWorldDir(k * 0.2, -0.97, 0.05 + bend * 0.5).normalize().multiplyScalar(L * (1 - bend * 0.25))), sh.clone().add(P.toWorldDir(k * 0.15, -0.3, -0.5)));
      P.hand(s, P.toWorldDir(k * 0.05, -1, 0.15 + bend), P.toWorldDir(-k, 0, 0), 0.3, 0.2);
    }
  };
  P.handsOnHips = () => {
    for (const s of ['L', 'R']) {
      const k = s === 'L' ? 1 : -1;
      // the palm on the side of the waist, fingers forward and down, elbow out
      P.reachTo(s, P.wp('pelvis.' + s).add(P.toWorldDir(k * 0.155, 0.13, 0.0)), { pole: P.wp('upperarm01.' + s).add(P.toWorldDir(k * 0.6, -0.25, -0.15)),
        dir: P.toWorldDir(-k * 0.15, -0.5, 0.85).normalize(), palm: P.toWorldDir(-k, 0, 0), curl: 0.25, thumb: 0.2 });
    }
  };
  // a point on top of this person's shoulder (where a foot stands), s = 'L'|'R'
  P.shoulderTop = (s) => P.wp('shoulder01.' + s).lerp(P.wp('upperarm01.' + s), 0.55).add(P.toWorldDir(0, 0.075 * P.scale, -0.01));

  // ---- holding and touching (a hand that only floats near a tool reads as fake) ----
  // The hand's own frame: F along the fingers, N out of the palm, A across the fist from the pinky to the thumb side.
  const hk = () => P.height / 1.75;
  P.handFrame = (s) => {
    const k = s === 'L' ? 1 : -1, W = P.wp('wrist.' + s), M = P.wp('finger3-1.' + s), I = P.wp('finger2-1.' + s), Pk = P.wp('finger5-1.' + s);
    const F = M.clone().sub(W).normalize(), N = Pk.clone().sub(I).normalize().cross(F).multiplyScalar(k).normalize();
    const A = I.clone().sub(Pk); A.addScaledVector(F, -A.dot(F)).normalize();
    return { W, M, F, N, A };
  };
  // body points a contact can name: 'palm.L|R' (the palm's skin), 'fist.L|R' (the hollow a gripped handle sits in),
  // 'lips' (a straw, a glass, a bottle), 'sole.L|R' (under the foot, for kicking, standing on a step)
  P.point = (part) => {
    const [n, s] = part.split('.');
    if (n === 'palm') { const h = P.handFrame(s); return h.W.clone().lerp(h.M, 0.55).addScaledVector(h.N, 0.017 * hk()); }
    if (n === 'fist') { const h = P.handFrame(s); return h.W.clone().lerp(h.M, 0.9).addScaledVector(h.N, 0.028 * hk()); }
    if (n === 'lips') return P.wp('oris01').lerp(P.wp('oris05'), 0.5);
    if (n === 'sole') return P.wp('foot.' + s).lerp(P.wp('toe3-1.' + s), 0.5).add(V(0, -0.045 * hk(), 0));
    return P.wp(part);
  };
  // P.hold(s, obj, { grip, bar, fwd, roll }): put obj in hand s and PARENT it to the wrist bone, so it moves with the hand
  // whatever the arm does next. grip = the point of obj (its own space) that sits in the fist; bar = obj's own axis that
  // runs through the fist and comes out on the thumb side (a hammer handle toward the head, a glass's up axis, a saw
  // handle toward the top of the blade); fwd = obj's own axis that points where the fingers point (a saw blade forward).
  // roll turns it about the bar. Call it after the arm is posed. Every frame starts with nothing held (stage.js lets go),
  // so call hold() in every frame the hand holds it. It also registers the grip for the contact checker.
  P.hold = (s, obj, o = {}) => {
    const grip = (o.grip || V(0, 0, 0)).clone(), bar = (o.bar || V(0, 1, 0)).clone().normalize(), f0 = (o.fwd || V(1, 0, 0)).clone();
    const fl = f0.addScaledVector(bar, -f0.dot(bar)).normalize(), h = P.handFrame(s);
    const Fw = h.F.clone().addScaledVector(h.A, -h.F.dot(h.A)).normalize();
    const Mw = new THREE.Matrix4().makeBasis(h.A, Fw, h.A.clone().cross(Fw)), Ml = new THREE.Matrix4().makeBasis(bar, fl, bar.clone().cross(fl));
    const q = new THREE.Quaternion().setFromRotationMatrix(Mw.multiply(Ml.transpose()));
    if (o.roll) q.premultiply(new THREE.Quaternion().setFromAxisAngle(h.A, o.roll));
    const sc = obj.scale.clone(), pos = P.point('fist.' + s).sub(grip.clone().multiply(sc).applyQuaternion(q));
    if (!obj.userData.home) obj.userData.home = obj.parent;
    attach(P, 'wrist.' + s, obj, pos, q, sc); obj.visible = true;
    HELD.add(obj); CONTACTS.push({ P, part: 'fist.' + s, obj, p: grip, kind: 'hold' });
    return obj;
  };
  // P.touch(part, obj, p): say that body part `part` is ON point p of obj (its own space) this frame: hands pushing a
  // tank, a palm on a rim, lips on a straw. Nothing moves; the contact checker fails the frame if they are apart.
  // smooth hand-offs between two poses (letting go of something, reaching out from rest): pose A, keep = P.snap(bones),
  // pose B, then P.mix(keep, w) turns the bones back toward A by w (1 = all A). Without it the arm jumps in one frame.
  // P.armBones(s) = every bone of one arm, shoulder to fingertips.
  P.armBones = (s) => { const out = []; P.b('upperarm01.' + s).traverse((o) => { if (o.isBone) out.push(o.name); }); return out; };
  P.snap = (names) => names.map((n) => [n, P.b(n).quaternion.clone()]);
  P.mix = (snap, w) => { if (w <= 0) return; for (const [n, q] of snap) P.b(n).quaternion.slerp(q, Math.min(1, w)); P.root.updateMatrixWorld(true); };
  P.touch = (part, obj, p = V(0, 0, 0)) => { CONTACTS.push({ P, part, obj, p: p.clone(), kind: 'touch' }); return obj; };
  // P.reachTo(s, target, { part, dir, palm, curl, thumb, pole }): arm IK that lands the PALM (part 'palm', default) or the
  // fist hollow ('fist') on target. P.arm puts the WRIST on its target, so a hand "on" something with P.arm alone hangs
  // 5-10 cm off it (the bathtub's saw, bucket and tank). dir/palm aim the hand as in P.hand; curl the fingers last.
  P.reachTo = (s, target, o = {}) => {
    const part = (o.part || 'palm') + '.' + s, pole = o.pole || P.elbowPole(s), goal = target.clone();
    for (let i = 0; i < 4; i++) {
      P.arm(s, goal, pole); if (o.dir) P.hand(s, o.dir, o.palm || null, 0, 0);
      const err = target.clone().sub(P.point(part)); if (err.length() < 0.003) break; goal.add(err);
    }
    P.hand(s, null, null, o.curl ?? 0.3, o.thumb ?? 0.3);
    return P.point(part).distanceTo(target);       // what's left: more than ~2 cm = out of reach, move the body closer
  };
  return P;
}

// what is held and touched this frame (rig.js P.hold / P.touch); stage.js empties both before posing each frame
export const HELD = new Set(), CONTACTS = [], FACES = new Map();   // FACES: person -> strongest expression this frame (face.js)
export function releaseHeld() {
  for (const o of HELD) { const home = o.userData.home; if (home && o.parent !== home) home.attach(o); }
  HELD.clear(); CONTACTS.length = 0; FACES.clear();
}

// attach a prop to a bone so it keeps its current world transform (call after posing the rest pose)
export function attach(P, boneName, obj, worldPos, worldQuat = null, worldScale = null) {
  const b = P.b(boneName); P.root.updateMatrixWorld(true);
  b.add(obj); const inv = new THREE.Matrix4().copy(b.matrixWorld).invert();
  const m = new THREE.Matrix4().compose(worldPos, worldQuat || new THREE.Quaternion(), worldScale || V(1, 1, 1)).premultiply(inv);
  m.decompose(obj.position, obj.quaternion, obj.scale);
  return obj;
}
