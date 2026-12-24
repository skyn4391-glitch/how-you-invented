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
      const k = ((Math.round(a / TAU * N) % N) + N) % N;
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
function panel(P, { y0, y1, r0, r1, N = 32, pleats = 0, amp = 0.012, hemDrop = 0, slit = 0 }) {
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
    if (slit && j >= RINGS - 2) {
      const a = ((i + 0.5) / N) * TAU;
      const d = Math.atan2(Math.sin(a - 3 * Math.PI / 2), Math.cos(a - 3 * Math.PI / 2));
      if (Math.abs(d) < slit) continue;
    }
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
  const m = new THREE.Mesh(panel(P, { y0, y1, r0, r1, N, pleats: o.pleats ?? 22, amp: 0.045, slit: o.slit ?? 0.16 }), cloth(o.color || '#232a38'));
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
  if (spec.dress || spec.top) fittedBodice(P, spec.dress || spec.top, !!spec.top, spec.skirt || spec.dress);
  if (spec.dress) made.push(skirt(P, { len: 0.58, ...spec.dress }));
  if (spec.skirt) made.push(skirt(P, spec.skirt));
  if (spec.heels) made.push(heels(P, spec.heels));
  return made;
}


// A fitted satin layer in rest coordinates: the neckline moves with the skinned torso.
function fittedBodice(P, spec, cropped, bottom) {
  const local = P.root.matrixWorld.clone().invert();
  const eye = P.wp('eye.L').applyMatrix4(local);
  const hip = P.wp('upperleg01.L').applyMatrix4(local).y;
  const shoulder = P.wp('upperarm01.L').applyMatrix4(local).y;
  const waist = P.wp('spine03').applyMatrix4(local).y;
  const span = shoulder - waist;
  const cut = { lorrie: 0, rider: 1, court: 2, sana: 3, linh: 4 }[P.name] ?? 0;
  for (const mesh of P.meshes.filter(m => m.isSkinnedMesh && /body/.test(m.name))) {
    const geo = mesh.geometry = mesh.geometry.clone();
    const coords = [], v = V();
    for (let i = 0; i < geo.attributes.position.count; i++) {
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).applyMatrix4(local);
      coords.push(v.x / P.height, (v.y - waist) / span, v.z / P.height);
    }
    geo.setAttribute('tailor', new THREE.Float32BufferAttribute(coords, 3));
    const mat = mesh.material = mesh.material.clone();
    mat.customProgramCacheKey = () => 'satin-cut-v1';
    mat.onBeforeCompile = shader => {
      shader.uniforms.fabric = { value: new THREE.Color(spec.color) };
      shader.uniforms.styleCut = { value: cut };
      shader.uniforms.lowerEdge = { value: cropped ? 0.23 : -0.12 };
      shader.vertexShader = 'attribute vec3 tailor; varying vec3 fit;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfit = tailor;');
      shader.uniforms.trim = { value: new THREE.Color(bottom?.color || spec.color) };
      shader.uniforms.landmarks = { value: new THREE.Vector4(Math.abs(eye.x)/P.height, (eye.y-waist)/span, (hip-waist)/span, span/P.height) };
      shader.uniforms.rose = { value: new THREE.Color(['#ef7894','#ce4454','#f294a4','#fc8562','#cf638e'][cut]) };
      shader.fragmentShader = 'varying vec3 fit; uniform vec3 fabric, trim, rose; uniform vec4 landmarks; uniform float styleCut, lowerEdge;\n' + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float xAbs = abs(fit.x);
        float hipY = (fit.y-landmarks.z)*landmarks.w;
        float hem = -0.074 + 0.038*smoothstep(0.02,0.085,xAbs)*smoothstep(0.,0.035,-fit.z);
        if (fit.y < 0.05 && hipY > hem && xAbs < 0.14) {
          diffuseColor.rgb = hipY < hem+0.002 || fit.y>0.023 ? vec3(.85,.55,.21) : trim;
        }
        vec2 cheek = vec2(xAbs-landmarks.x,(fit.y-landmarks.y)*landmarks.w);
        if (fit.z > 0.012) {
          float blush = length((cheek-vec2(.006,-.014))/vec2(.014,.009));
          diffuseColor.rgb = mix(diffuseColor.rgb,rose,.32*(1.-smoothstep(.05,1.,blush)));
          float shimmer = length((cheek-vec2(.002,.005))/vec2(.011,.004));
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.98,.64,.43),.36*(1.-smoothstep(.1,1.,shimmer)));
        }
        float sideX = abs(fit.x);
        float u = clamp(sideX / 0.046, 0., 1.);
        float edge = 0.52 + 0.32*u;
        if (styleCut == 1.) edge = 0.57 + 0.24*u*u;
        if (styleCut == 2.) edge = 0.55 + 0.24*sin(2.4*u);
        if (styleCut == 3.) edge = 0.54 + 0.29*sqrt(u);
        if (styleCut == 4.) edge = 0.56 + 0.30*u + fit.x*1.2;
        edge = mix(0.69, edge, smoothstep(0., 0.025, fit.z));
        bool strap = styleCut != 2. && abs(sideX - (styleCut == 3. ? 0.04 : 0.055)) < 0.006;
        if (fit.y > lowerEdge && sideX < 0.098 && (fit.y < edge || (strap && fit.y < 1.16))) {
          float piping = min(abs(edge-fit.y), fit.y-lowerEdge);
          diffuseColor.rgb = mix(fabric, vec3(0.92,0.65,0.29), !strap && piping < 0.012 ? 0.82 : 0.0);
        }`);
    };
  }
}
