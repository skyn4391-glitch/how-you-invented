// wardrobe.js: clothes built on the body in the engine, because the MakeHuman asset pack carries a t-shirt suit and
// one pinstripe suit and nothing else. A skirt, a crop top and a dress are generated here from the wearer's own
// measurements (her waist, her hips, her shoulders, sampled from her skin), so the same garment fits all five women
// however different their builds, and a hem can carry the LorrieEX mark where a camera will catch it.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

// One horizontal ring of the body at world height y: the outline radius at N angles round her own vertical axis.
// The skin is sampled from the skinned mesh (bind pose included), so this holds whatever her pose is at build time.
function bodyRing(P, y, N = 32, tol = 0.035) {
  const rad = new Array(N).fill(0), v = new THREE.Vector3();
  const cx = P.root.position.x, cz = P.root.position.z;
  for (const m of P.meshes) {
    if (!m.isSkinnedMesh || !/body/.test(m.name)) continue;
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i += 2) {
      m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld);
      if (Math.abs(v.y - y) > tol) continue;
      const dx = v.x - cx, dz = v.z - cz, a = Math.atan2(dz, dx);
      const k = ((Math.round((a + Math.PI) / TAU * N) % N) + N) % N;
      rad[k] = Math.max(rad[k], Math.hypot(dx, dz));
    }
  }
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) if (rad[i] < 0.02) rad[i] = (rad[(i + N - 1) % N] + rad[(i + 1) % N]) / 2;
  return rad;
}
// heights on this body, from her own bones (so a taller or shorter woman gets the same garment in her size)
const heights = (P) => ({
  neck: P.wp('neck01').y, chest: P.wp('spine05').y, waist: P.wp('spine03').y,
  hip: P.wp('pelvis.L').y, knee: P.wp('lowerleg01.L').y, ankle: P.wp('foot.L').y,
  shoulder: P.wp('upperarm01.L').y,
});

// A garment panel: rings from y0 (with radii r0) to y1 (radii r1), N round, capped so nothing is seen through.
// pleats adds a vertical fold pattern (a pleated skirt, the way a real one hangs); gather pulls the hem in a little.
function panel(P, { y0, y1, r0, r1, N = 32, pleats = 0, amp = 0.012, hemDrop = 0 }) {
  const g = new THREE.BufferGeometry(), pos = [], idx = [];
  const cx = P.root.position.x, cz = P.root.position.z, RINGS = 6;
  for (let j = 0; j <= RINGS; j++) {
    const t = j / RINGS, y = y0 + (y1 - y0) * t;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU, r = r0[i] * (1 - t) + r1[i] * t;
      const fold = pleats ? 1 + amp * Math.sin(a * pleats) * t : 1;
      const rr = r * fold;
      pos.push(cx + Math.cos(a) * rr, y - (j === RINGS ? hemDrop : 0), cz + Math.sin(a) * rr);
    }
  }
  for (let j = 0; j < RINGS; j++) for (let i = 0; i < N; i++) {
    const a = j * N + i, b = j * N + (i + 1) % N, c = (j + 1) * N + i, d = (j + 1) * N + (i + 1) % N;
    idx.push(a, c, b, b, c, d);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const cloth = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.02,
  side: THREE.DoubleSide, ...o });

// the LorrieEX mark, printed on a hem: a small card just outside the cloth, facing out
function mark(P, parent, y, r, color = '#f2e9d8') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,0)'; g.fillRect(0, 0, 256, 96);
  g.fillStyle = color; g.font = 'bold 44px system-ui, -apple-system, Helvetica, Arial';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LorrieEX', 128, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.032),
    new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, toneMapped: false }));
  m.position.set(P.root.position.x, y, P.root.position.z + r + 0.004); m.renderOrder = 2;
  parent.add(m); return m;
}

// ---- the three pieces -------------------------------------------------------------------------------------
// a flared skirt from her waist to just above the knee: the top ring is her waist, the hem is a wider ring at the
// hip radius times the flare, pleated so it moves
export function skirt(P, o = {}) {
  const H = heights(P), N = 32;
  const y0 = H.waist + 0.02, y1 = Math.max(H.knee + 0.06, y0 - (o.len ?? 0.46));
  const r0 = bodyRing(P, y0, N).map((r) => r + 0.008);
  const hip = bodyRing(P, H.hip, N);
  const r1 = hip.map((r) => Math.max(r, 0.1) * (o.flare ?? 1.55) + 0.02);
  const g = new THREE.Group(); g.name = 'skirt';
  const m = new THREE.Mesh(panel(P, { y0, y1, r0, r1, N, pleats: o.pleats ?? 22, amp: 0.045 }), cloth(o.color || '#232a38'));
  m.castShadow = m.receiveShadow = true; g.add(m);
  if (o.mark !== false) mark(P, g, y1 + 0.05, r1.reduce((a, b) => a + b, 0) / N, o.markColor);
  P.root.add(g); return g;
}
// a short fitted top from the bust to above the waist, with a strap over each shoulder
export function cropTop(P, o = {}) {
  const H = heights(P), N = 32;
  const y0 = H.chest - 0.02, y1 = H.waist + 0.06;
  const r0 = bodyRing(P, y0, N).map((r) => r + 0.012), r1 = bodyRing(P, y1, N).map((r) => r + 0.01);
  const g = new THREE.Group(); g.name = 'crop-top';
  const mat = cloth(o.color || '#b8336a');
  const m = new THREE.Mesh(panel(P, { y0, y1, r0, r1, N }), mat);
  m.castShadow = m.receiveShadow = true; g.add(m);
  for (const s of ['L', 'R']) {                                  // a strap, shoulder to the top edge
    const a = P.toWorldDir(s === 'L' ? 0.055 : -0.055, 0.02, 0).add(V(P.root.position.x, 0, P.root.position.z));
    const b = V(a.x, H.shoulder + 0.02, a.z);
    const len = b.distanceTo(a), st = new THREE.Mesh(new THREE.BoxGeometry(0.022, len, 0.014), mat);
    st.position.copy(a).lerp(b, 0.5); st.castShadow = true; g.add(st);
  }
  P.root.add(g); return g;
}
// a dress: a bodice from the bust to the waist, and a skirt from the waist to mid-calf, in one colour
export function dress(P, o = {}) {
  const H = heights(P), N = 32, y0 = H.chest - 0.03, yW = H.waist + 0.03, y1 = Math.max(H.knee - 0.12, y0 - (o.len ?? 0.74));
  const rC = bodyRing(P, y0, N).map((r) => r + 0.012), rW = bodyRing(P, yW, N).map((r) => r + 0.008);
  const hip = bodyRing(P, H.hip, N), r1 = hip.map((r) => Math.max(r, 0.1) * (o.flare ?? 1.7) + 0.025);
  const g = new THREE.Group(); g.name = 'dress';
  const mat = cloth(o.color || '#6d1f3a');
  const top = new THREE.Mesh(panel(P, { y0, y1: yW, r0: rC, r1: rW, N }), mat);
  const low = new THREE.Mesh(panel(P, { y0: yW, y1, r0: rW, r1, N, pleats: o.pleats ?? 26, amp: 0.045 }), mat);
  for (const m of [top, low]) { m.castShadow = m.receiveShadow = true; g.add(m); }
  if (o.mark !== false) mark(P, g, yW - 0.02, rW.reduce((a, b) => a + b, 0) / N, o.markColor);
  P.root.add(g); return g;
}
// a stiletto on each foot: a wedge sole and a thin heel, in the colour asked for
export function heels(P, o = {}) {
  const g = new THREE.Group(); g.name = 'heels';
  const mat = new THREE.MeshStandardMaterial({ color: o.color || '#1b1b20', roughness: 0.35, metalness: 0.15 });
  for (const s of ['L', 'R']) {
    const a = P.point('sole.' + s), b = P.wp('toe3-1.' + s);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.012, a.distanceTo(b) * 1.05), mat);
    sole.position.copy(a).lerp(b, 0.5); sole.lookAt(b); sole.castShadow = true; g.add(sole);
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.004, 0.085, 8), mat);
    h.position.copy(a).add(V(0, -0.045, 0)); h.castShadow = true; g.add(h);
  }
  P.root.add(g); return g;
}

// dressTo(P, spec): what the look file asks for, one line per woman. `undress` hides the garment the GLB was built
// with (the pack has one t-shirt suit and one pinstripe suit, and a dress over a suit reads as a coat), leaving her
// skin, hair and face; the pieces below then cover her from the bust to the knee.
export function dressTo(P, spec = {}) {
  if (spec.undress !== false) for (const m of P.meshes) if (/suit|shoes/.test(m.name)) m.visible = false;
  const made = [];
  if (spec.dress) made.push(dress(P, spec.dress));
  if (spec.skirt) made.push(skirt(P, spec.skirt));
  if (spec.top) made.push(cropTop(P, spec.top));
  if (spec.heels) made.push(heels(P, spec.heels));
  return made;
}
