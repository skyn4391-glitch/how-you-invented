// The street set for the realistic Shorts: your two-storey house with a garage and a sloped driveway, the neighbour's
// brick house, a lawn, the pavement and the street, houses across the road, trees, hedges and grass, under a real sky.
// Textures: Poly Haven CC0 (assets/ph/, gitignored, fetched once with curl). Units: metres. +z = toward the street.
// Your house front is the plane z = 0; the plot is raised Y0 above the street; the driveway slopes down to the pavement.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const Y0 = 0.6;            // plot level (lawn) above the street
export const EAVE = 6.45;         // gutter height above the plot
export const WALK = 0.15;         // pavement height
export const DRIVE = { x0: 1.9, x1: 5.3, zTop: 1.2, zBot: 8.4 };   // driveway: flat by the garage until zTop, then slopes down
export const GUTTER_Z = 0.66;     // the gutter's front edge
export const driveY = (z) => z <= DRIVE.zTop ? Y0 : z >= DRIVE.zBot ? WALK : Y0 + (WALK - Y0) * ((z - DRIVE.zTop) / (DRIVE.zBot - DRIVE.zTop));
let seed = 3; export const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const texL = new THREE.TextureLoader(), cache = {};
function phTex(name, kind, srgb) {
  const k = name + kind; if (cache[k]) return cache[k];
  const t = texL.load(`./assets/ph/${name}_${kind}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return (cache[k] = t);
}
// a Poly Haven material; geometry UVs are in metres / `m` (one tile = m metres), so one material fits every size
export function phMat(name, o = {}) {
  return new THREE.MeshStandardMaterial({ map: phTex(name, 'diff', true), normalMap: phTex(name, 'nor', false), roughnessMap: phTex(name, 'rough', false),
    roughness: 1, metalness: 0, normalScale: new THREE.Vector2(o.ns ?? 1, o.ns ?? 1), color: o.color || '#ffffff', ...o.extra });
}
// UVs in world metres for a box (per face) or a plane
export function metreUV(geo, w, h, d, m) {
  const uv = geo.attributes.uv; const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  if (!d) { for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / m, uv.getY(i) * h / m); return geo; }
  for (let f = 0; f < 6; f++) for (let i = f * 4; i < f * 4 + 4; i++) uv.setXY(i, uv.getX(i) * dims[f][0] / m, uv.getY(i) * dims[f][1] / m);
  return geo;
}
export const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, ...o });
export function put(o, parent, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; parent.add(o); return o; }
export const tbox = (w, h, d, mat, m, parent, x, y, z, ry = 0) => put(new THREE.Mesh(metreUV(new THREE.BoxGeometry(w, h, d), w, h, d, m), mat), parent, x, y, z, 0, ry, 0);
export const rbox = (w, h, d, r, mat, parent, x, y, z, rx = 0, ry = 0, rz = 0) => put(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat), parent, x, y, z, rx, ry, rz);
export const cyl = (r0, r1, h, mat, parent, x, y, z, rx = 0, ry = 0, rz = 0, seg = 20) => put(new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat), parent, x, y, z, rx, ry, rz);

// ------------------------------------------------------------ sky: the HDRI as background + light, and where its sun is
export async function sky(renderer, scene, sunDir) {
  const hdr = await new RGBELoader().loadAsync('./assets/ph/sky_2k.hdr');
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  // find the sun in the picture (brightest pixel), then turn the sky so it sits where our sun light comes from
  const { data, width, height } = hdr.image; let best = 0, bi = 0;
  const half = data instanceof Uint16Array;
  const f = half ? (i) => THREE.DataUtils.fromHalfFloat(data[i]) : (i) => data[i];
  for (let i = 0; i < width * height; i += 1) { const l = f(i * 4) + f(i * 4 + 1) + f(i * 4 + 2); if (l > best) { best = l; bi = i; } }
  const u = (bi % width) / width, phiSky = u * Math.PI * 2;          // azimuth of the sun in the equirect
  const phiWant = Math.atan2(sunDir.x, sunDir.z);                     // azimuth we want (x, z plane)
  // three's equirect: u = atan2(dir.z, dir.x)/(2pi) + 0.5 -> rotate the background about y by the difference
  const dirOfU = (uu) => { const a = (uu - 0.5) * Math.PI * 2; return Math.atan2(Math.cos(a), Math.sin(a)); };
  const rot = phiWant - dirOfU(u); void phiSky;
  scene.background = hdr; scene.backgroundRotation.set(0, rot, 0); scene.environmentRotation.set(0, rot, 0);
  scene.backgroundIntensity = 1.0;
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(hdr).texture; scene.environmentIntensity = 0.75;
  return { sunV: (bi / width | 0) / height };
}

// ------------------------------------------------------------ foliage: leaf cards (instanced), canvas leaf texture with alpha
function leafTex(hue = 0) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  for (let i = 0; i < 26; i++) {                 // a little sprig: several leaves around a twig
    const a = rnd() * Math.PI * 2, r = 20 + rnd() * 70, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r;
    g.save(); g.translate(x, y); g.rotate(a + (rnd() - 0.5));
    const L = 26 + rnd() * 22, Wd = L * 0.42, l = 28 + rnd() * 20;
    g.fillStyle = `hsl(${95 + hue + rnd() * 25},${38 + rnd() * 20}%,${l}%)`;
    g.beginPath(); g.moveTo(-L, 0); g.quadraticCurveTo(0, -Wd, L, 0); g.quadraticCurveTo(0, Wd, -L, 0); g.fill();
    g.strokeStyle = 'rgba(20,40,10,0.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-L, 0); g.lineTo(L, 0); g.stroke(); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const leafMats = {};
const leafMat = (hue) => leafMats[hue] ||= new THREE.MeshStandardMaterial({ map: leafTex(hue), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.75, metalness: 0 });
// a clump of leaf cards filling an ellipsoid (centre c, radii r); shell = cards near the surface
export function foliage(parent, c, r, n, hue = 0, size = 0.32) {
  const g = new THREE.PlaneGeometry(size, size), m = new THREE.InstancedMesh(g, leafMat(hue), n);
  const o = new THREE.Object3D(), col = new THREE.Color();
  for (let i = 0; i < n; i++) {
    let x, y, z; do { x = rnd() * 2 - 1; y = rnd() * 2 - 1; z = rnd() * 2 - 1; } while (x * x + y * y + z * z > 1);
    const s = 0.75 + 0.25 * Math.cbrt(rnd()); const L = Math.hypot(x, y, z) || 1; x = x / L * s; y = y / L * s; z = z / L * s;
    o.position.set(c.x + x * r.x, c.y + y * r.y, c.z + z * r.z); o.rotation.set(rnd() * 6.3, rnd() * 6.3, rnd() * 6.3);
    o.scale.setScalar(0.7 + rnd() * 0.6); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    const k = 0.55 + 0.45 * ((y + 1) / 2) * (0.8 + 0.4 * rnd()); m.setColorAt(i, col.setRGB(k, k, k * 0.95));   // darker inside/below
  }
  m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
export function tree(parent, x, z, y = 0, h = 7, spread = 2.6) {
  const bark = std({ color: '#5b4a3c', roughness: 0.95 });
  cyl(0.13, 0.2, h * 0.55, bark, parent, x, y + h * 0.27, z);
  for (let i = 0; i < 4; i++) { const a = i * 1.7 + rnd(); cyl(0.04, 0.08, h * 0.3, bark, parent, x + Math.cos(a) * 0.35, y + h * 0.55, z + Math.sin(a) * 0.35, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); }
  for (let i = 0; i < 6; i++) {
    const a = rnd() * 6.3, d = rnd() * spread * 0.45;
    foliage(parent, V(x + Math.cos(a) * d, y + h * (0.62 + rnd() * 0.25), z + Math.sin(a) * d), V(spread * 0.55, h * 0.22, spread * 0.55), 900, 5, 0.42);
  }
}
export function hedge(parent, x0, x1, z0, z1, y, h) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = Math.abs(x1 - x0), d = Math.abs(z1 - z0);
  rbox(w * 0.96, h * 0.9, d * 0.9, 0.12, std({ color: '#2c4419', roughness: 1 }), parent, cx, y + h * 0.45, cz);
  foliage(parent, V(cx, y + h * 0.5, cz), V(w / 2, h / 2, d / 2), Math.round(w * d * h * 900 + 400), 0, 0.26);
}

// ------------------------------------------------------------ grass blades over a rectangle (instanced triangles)
export function grass(parent, x0, x1, z0, z1, yAt, n) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0.002, 1, 0.01], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0.4, 1, 0, 0.4, 1, 0, 0.6, 1], 3));
  const m = new THREE.InstancedMesh(g, std({ color: '#ffffff', roughness: 0.85, side: THREE.DoubleSide }), n);
  const o = new THREE.Object3D(), col = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0);
    o.position.set(x, yAt(x, z), z); o.rotation.set((rnd() - 0.5) * 0.5, rnd() * 6.3, (rnd() - 0.5) * 0.5);
    o.scale.set(0.8 + rnd() * 0.6, 0.045 + rnd() * 0.06, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    col.setHSL(0.2 + rnd() * 0.06, 0.45 + rnd() * 0.2, 0.2 + rnd() * 0.14); m.setColorAt(i, col);
  }
  m.receiveShadow = true; m.castShadow = false; parent.add(m); return m;
}

// ------------------------------------------------------------ windows and doors
export const white = std({ color: '#f3f1ec', roughness: 0.45 });
export const glass = new THREE.MeshPhysicalMaterial({ color: '#9fb0bf', roughness: 0.03, metalness: 0, reflectivity: 0.6, envMapIntensity: 1.3, transparent: true, opacity: 0.28, depthWrite: false });
const dark = std({ color: '#1c1d20', roughness: 0.9 });
export function windowAt(parent, x, y, z, w, h, o = {}) {           // y = bottom of the opening; sits on the wall face z, facing +z (or ry)
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = o.ry || 0; parent.add(g);
  const f = o.frame || white, fw = 0.075;
  if (!o.open) {                                                                  // o.open: a real hole in a hollow wall, the room shows through
    tbox(w, h, 0.01, o.backing || dark, 1, g, 0, h / 2, 0.005);                   // the dark room behind the glass (o.backing: a lit one)
    if (o.curtain) for (const sx of [-1, 1]) tbox(w * 0.26, h * 0.96, 0.01, std({ color: o.curtain, roughness: 0.95 }), 1, g, sx * w * 0.36, h / 2, 0.016);
    tbox(w * 0.98, 0.1, 0.01, std({ color: '#efe9dd', roughness: 0.9 }), 1, g, 0, h * 0.97, 0.018);   // a blind's top
  }
  put(new THREE.Mesh(new THREE.PlaneGeometry(w, h), o.glass || glass), g, 0, h / 2, 0.035);
  for (const sx of [-1, 1]) tbox(fw, h + fw, 0.07, f, 1, g, sx * (w / 2), h / 2, 0.035);
  for (const sy of [0, 1]) tbox(w + fw, fw, 0.07, f, 1, g, 0, sy * h, 0.035);
  if (o.mullion !== false) tbox(0.05, h, 0.05, f, 1, g, 0, h / 2, 0.04);
  if (o.transom) tbox(w, 0.05, 0.05, f, 1, g, 0, h * 0.72, 0.04);
  tbox(w + 0.24, 0.06, 0.13, o.sill || std({ color: '#d9d5cc', roughness: 0.7 }), 1, g, 0, -0.06, 0.065);
  return g;
}
export function door(parent, x, y, z, col = '#2f4a3a', ry = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  const m = std({ color: col, roughness: 0.42 }), w = 0.95, h = 2.1;
  tbox(w, h, 0.05, m, 1, g, 0, h / 2, 0.025);
  for (const [px, py, pw, ph] of [[-0.21, 0.35, 0.3, 0.5], [0.21, 0.35, 0.3, 0.5], [-0.21, 1.0, 0.3, 0.6], [0.21, 1.0, 0.3, 0.6]]) rbox(pw, ph, 0.03, 0.01, m, g, px, py + ph / 2, 0.055);
  tbox(0.72, 0.36, 0.01, dark, 1, g, 0, 1.6, 0.051); put(new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.36), glass), g, 0, 1.6, 0.06);
  for (const sx of [-1, 1]) tbox(0.08, h + 0.08, 0.1, white, 1, g, sx * (w / 2 + 0.04), h / 2, 0.05);
  tbox(w + 0.16, 0.08, 0.1, white, 1, g, 0, h + 0.04, 0.05);
  const brass = std({ color: '#c9a14a', metalness: 1, roughness: 0.3 });
  cyl(0.03, 0.03, 0.06, brass, g, 0.34, 1.0, 0.08, Math.PI / 2, 0, 0);
  rbox(0.24, 0.06, 0.02, 0.01, brass, g, 0, 1.3, 0.06);                    // letterbox
  return g;
}


// a gable roof: eave (lowest front edge) at y = eaveY, overhang `over` past the front wall at zFront, ridge over the
// house's middle (depth D, the house runs back to zFront - D); also fills the gable-end triangles with `wallM`
export function gable(parent, x0, x1, zFront, D, eaveY, over, pitch, roofM, wallM, wallTop) {
  const run = D / 2 + over, rise = Math.tan(pitch) * run, len = run / Math.cos(pitch) + 0.06, zr = zFront - D / 2, W = x1 - x0 + 2 * over * 0.8;
  for (const sz of [1, -1]) {
    const g = metreUV(new THREE.BoxGeometry(W, 0.12, len), W, 0.12, len, 1.4);
    const m = put(new THREE.Mesh(g, roofM), parent, (x0 + x1) / 2, eaveY + rise / 2 + 0.06, zr + sz * run / 2, sz * pitch, 0, 0);
    void m;
  }
  const yr = eaveY + rise;   // ridge
  // gable ends: the wall continues from wallTop up under the roof line
  const h0 = yr - wallTop - Math.tan(pitch) * over;
  const tri = new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, Math.max(0.1, h0 + Math.tan(pitch) * 0))]);
  for (const x of [x0, x1]) { const gg = new THREE.ShapeGeometry(tri); metreUV(gg, 0.5, 0.5, 0, 1); put(new THREE.Mesh(gg, wallM), parent, x + (x > x0 ? 0.001 : -0.001), wallTop, zr, 0, x > x0 ? Math.PI / 2 : -Math.PI / 2, 0); }
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, W, 10), roofM), parent, (x0 + x1) / 2, yr + 0.12, zr, 0, 0, Math.PI / 2);   // ridge cap
  return yr;
}

// ------------------------------------------------------------ the whole street
// o.hollow: leave out your house's body and facade (house.js builds a cutaway one in their place); the roof stays
export function buildStreet(scene, o = {}) {
  const S = new THREE.Group(); scene.add(S);
  const stucco = phMat('white_stucco', { color: '#f2ece1' }), brick = phMat('red_brick_03'), roof = phMat('grey_roof_tiles', { color: '#9a9a9e' });
  const paving = phMat('concrete_pavement'), asphalt = phMat('asphalt_02', { color: '#cfcfcf' }), concrete = phMat('brushed_concrete', { color: '#d8d6d0' });
  const lawnM = phMat('leafy_grass', { color: '#c4d4a4', ns: 0.6 }), planks = phMat('brown_planks_05', { color: '#a08670' });
  const cream = phMat('white_stucco', { color: '#e7d9bf' });

  // ground: street, kerbs, pavements, the raised plot (lawn) with a low wall, the driveway ramp
  tbox(120, 0.2, 7, asphalt, 3, S, 0, -0.1, 13.6);
  for (const z of [10.2, 17.0]) tbox(120, 0.17, 0.18, concrete, 1, S, 0, WALK / 2, z + (z < 12 ? -0.09 : 0.09));
  tbox(120, WALK, 1.8, paving, 1.5, S, 0, WALK / 2, 9.2); tbox(120, WALK, 1.8, paving, 1.5, S, 0, WALK / 2, 18.0);
  // markings
  for (let x = -60; x < 60; x += 4) tbox(2, 0.005, 0.12, std({ color: '#efefe6', roughness: 0.6 }), 1, S, x, 0.003, 13.6);
  // your plot: lawn left of the driveway, raised Y0, front wall at z = 8.3
  const lawnY = (x, z) => Y0;
  tbox(DRIVE.x0 + 7.5, Y0, 8.3, lawnM, 2.2, S, (DRIVE.x0 - 7.5) / 2, Y0 / 2, 4.15);
  tbox(DRIVE.x0 + 7.5, Y0 + 0.25, 0.25, brick, 1.2, S, (DRIVE.x0 - 7.5) / 2, (Y0 + 0.25) / 2, 8.3);
  tbox(DRIVE.x0 + 7.5, 0.05, 0.32, concrete, 1, S, (DRIVE.x0 - 7.5) / 2, Y0 + 0.27, 8.3);
  // the driveway: a flat apron then a sloped ramp down to the pavement (a single bent slab)
  {
    const w = DRIVE.x1 - DRIVE.x0, g = new THREE.PlaneGeometry(w, DRIVE.zBot, 1, 40); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i) + DRIVE.zBot / 2; p.setZ(i, z); p.setY(i, driveY(z)); }
    g.computeVertexNormals(); metreUV(g, w, DRIVE.zBot, 0, 1.6);
    const m = put(new THREE.Mesh(g, paving), S, (DRIVE.x0 + DRIVE.x1) / 2, 0.002, 0); m.castShadow = false;
    // its side walls (the raised lawn's edge, the neighbour's side)
    const sideG = new THREE.PlaneGeometry(DRIVE.zBot, Y0, 40, 1); const sp = sideG.attributes.position;
    for (let i = 0; i < sp.count; i++) { const z = sp.getX(i) + DRIVE.zBot / 2, top = sp.getY(i) > 0; sp.setX(i, z); sp.setY(i, top ? Y0 + 0.02 : driveY(z) - 0.02); }
    sideG.computeVertexNormals();
    const s1 = put(new THREE.Mesh(sideG, brick), S, DRIVE.x0 - 0.001, 0, 0, 0, Math.PI / 2, 0); s1.rotation.y = -Math.PI / 2; s1.scale.x = -1;
  }
  // a dropped kerb where the driveway meets the street
  tbox(DRIVE.x1 - DRIVE.x0 + 0.6, 0.06, 0.2, concrete, 1, S, (DRIVE.x0 + DRIVE.x1) / 2, 0.03, 10.1);
  // the neighbour's plot (right of the driveway), raised too, with a path to his door
  tbox(14, Y0, 8.3, lawnM, 2.2, S, DRIVE.x1 + 7, Y0 / 2, 4.15);
  tbox(14, Y0 + 0.25, 0.25, brick, 1.2, S, DRIVE.x1 + 7 + 0.0, (Y0 + 0.25) / 2, 8.3);
  tbox(1.3, 0.04, 8.0, paving, 1.2, S, 10.2, Y0 + 0.02, 4.0);
  for (let i = 0; i < 4; i++) tbox(1.5, Y0 / 4 * (4 - i), 0.32, concrete, 1, S, 10.2, Y0 / 8 * (4 - i), 8.45 + i * 0.32);
  // a low fence + hedge between the driveway and the neighbour (his side)
  hedge(S, DRIVE.x1 + 0.15, DRIVE.x1 + 0.85, 1.0, 7.9, Y0, 0.95);
  // left neighbour plot (beyond your lawn)
  tbox(30, Y0, 8.3, lawnM, 2.2, S, -22.5, Y0 / 2, 4.15); tbox(30, Y0 + 0.25, 0.25, brick, 1.2, S, -22.5, (Y0 + 0.25) / 2, 8.3);
  hedge(S, -7.9, -7.3, 0.8, 8.0, Y0, 1.2);

  // ---------------------------------------------------------- YOUR HOUSE: two storeys, garage on the right, gable roof
  const H = new THREE.Group(); S.add(H); H.position.y = Y0;
  const X0 = -7.0, X1 = 5.6, Dp = 9.0, top = EAVE + 0.25;                       // walls run up behind the soffit                       // walls up to just under the gutter
  if (!o.hollow) {
  tbox(X1 - X0, top, Dp, stucco, 2.0, H, (X0 + X1) / 2, top / 2, -Dp / 2);
  tbox(X1 - X0 + 0.04, 0.45, Dp + 0.04, concrete, 1, H, (X0 + X1) / 2, 0.225, -Dp / 2);     // plinth
  tbox(X1 - X0 + 0.06, 0.08, 0.1, std({ color: '#e9e5dd' }), 1, H, (X0 + X1) / 2, 3.15, 0.04);   // floor band
  // ground floor: front door + porch, two windows; upstairs: three windows
  door(H, -2.4, 0.18, 0.02);
  tbox(1.5, 0.18, 0.7, concrete, 1, H, -2.4, 0.09, 0.35); tbox(1.7, 0.09, 1.1, concrete, 1, H, -2.4, -0.04, 0.5);
  rbox(1.7, 0.08, 1.0, 0.02, white, H, -2.4, 2.55, 0.5); for (const sx of [-1, 1]) cyl(0.025, 0.025, 0.6, white, H, -2.4 + sx * 0.75, 2.3, 0.92, 0.6 * 0, 0, sx * -0.0);
  windowAt(H, -5.2, 0.9, 0.02, 1.8, 1.5, { curtain: '#cbbfae', transom: true });
  windowAt(H, -0.4, 0.9, 0.02, 1.2, 1.5, { curtain: '#cbbfae' });
  for (const [x, w] of [[-5.2, 1.6], [-2.4, 1.0], [0.3, 1.4], [3.6, 1.8]]) windowAt(H, x, 3.75, 0.02, w, 1.35, { curtain: x === 3.6 ? '#8a9bb0' : '#d8cdbd' });
  // garage door (sectional panels) right under the gutter spot
  { const gx = 3.6, gw = 2.7, gh = 2.25, gm = std({ color: '#e9e8e4', roughness: 0.38, metalness: 0.1 });
    for (let i = 0; i < 4; i++) { const ph = gh / 4; rbox(gw - 0.02, ph - 0.02, 0.05, 0.012, gm, H, gx, ph * i + ph / 2, 0.03);
      for (let k = 0; k < 4; k++) rbox(gw / 4 - 0.12, ph - 0.16, 0.012, 0.004, gm, H, gx - gw / 2 + gw / 8 + k * gw / 4, ph * i + ph / 2, 0.058); }
    for (const sx of [-1, 1]) tbox(0.1, gh + 0.1, 0.1, white, 1, H, gx + sx * (gw / 2 + 0.05), gh / 2, 0.05);
    tbox(gw + 0.3, 0.1, 0.1, white, 1, H, gx, gh + 0.05, 0.05);
    cyl(0.07, 0.07, 0.1, std({ color: '#222', roughness: 0.5 }), H, gx + gw / 2 + 0.4, 2.0, 0.05, Math.PI / 2);   // a garage light
  }
  // house number + a little wall light by the door
  rbox(0.32, 0.22, 0.02, 0.01, std({ color: '#222', roughness: 0.4 }), H, -1.5, 1.85, 0.02);
  }
  // roof: gable along x, front pitch down to the eave, fascia + gutter + a downpipe
  { const pitch = 0.62, over = 0.5;
    const yr = gable(H, X0, X1, 0, Dp, EAVE, over, pitch, roof, stucco, top);
    const rise = yr - EAVE;
    tbox(X1 - X0 + 0.9, 0.22, 0.04, white, 1, H, (X0 + X1) / 2, EAVE - 0.18, over - 0.02);                   // fascia
    tbox(X1 - X0 + 0.9, 0.04, over + 0.02, white, 1, H, (X0 + X1) / 2, EAVE - 0.29, over / 2);                // soffit
    // the gutter: an open half-round trough
    const gutterM = std({ color: '#f0efea', roughness: 0.35 });
    const gg = new THREE.CylinderGeometry(0.075, 0.075, X1 - X0 + 0.9, 24, 1, true, Math.PI, Math.PI); gg.rotateZ(Math.PI / 2);
    const gut = put(new THREE.Mesh(gg, gutterM), H, (X0 + X1) / 2, EAVE - 0.02, GUTTER_Z - 0.08); gut.material.side = THREE.DoubleSide;
    tbox(X1 - X0 + 0.9, 0.022, 0.022, gutterM, 1, H, (X0 + X1) / 2, EAVE - 0.02, GUTTER_Z - 0.005);
    for (let i = 0; i < 14; i++) foliage(H, V(2.6 + i * 0.16 + rnd() * 0.1, EAVE - 0.06, GUTTER_Z - 0.08), V(0.07, 0.02, 0.04), 6, 40, 0.07);   // old leaves in the gutter   // its rolled front lip
    for (const ex of [X0 - 0.45, X1 + 0.45]) { const c = put(new THREE.Mesh(new THREE.CircleGeometry(0.075, 20, 0, Math.PI), gutterM), H, ex, EAVE - 0.02, GUTTER_Z - 0.08, 0, ex > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI); c.material.side = THREE.DoubleSide; }
    // downpipe at the right corner
    cyl(0.04, 0.04, EAVE - 0.2, gutterM, H, X1 + 0.12, (EAVE - 0.2) / 2, 0.12);
    cyl(0.04, 0.04, 0.62, gutterM, H, X1 + 0.12, EAVE - 0.25, 0.38, -0.95, 0, 0);
    // chimney
    tbox(0.8, 2.2, 0.8, brick, 1.2, H, -4.6, EAVE + rise - 0.2, -Dp / 2 - 1.0);
  }
  // a doormat, bushes under the windows, a lamp post, a wheelie bin bay
  if (!o.hollow) {
  rbox(0.8, 0.02, 0.5, 0.01, std({ color: '#6b5236', roughness: 1 }), H, -2.4, 0.19, 0.55);
  for (const [x, w] of [[-5.2, 2.2], [-0.4, 1.4]]) foliage(H, V(x, 0.45, 0.55), V(w / 2, 0.45, 0.45), Math.round(w * 700), 10, 0.24);
  }
  // grass blades on your lawn (dense near the house and the driveway, where cameras look)
  grass(S, -7.4, DRIVE.x0 - 0.02, 0.0, 8.15, lawnY, 140000);
  grass(S, DRIVE.x1 + 0.9, DRIVE.x1 + 9, 0.0, 8.15, lawnY, 50000);

  // ---------------------------------------------------------- NEIGHBOUR'S HOUSE: red brick, white windows, black door
  const N = new THREE.Group(); S.add(N); N.position.y = Y0;
  { const x0 = DRIVE.x1 + 1.4, x1 = x0 + 10, D = 9, top2 = 5.9;
    tbox(x1 - x0, top2 + 0.2, D, brick, 1.3, N, (x0 + x1) / 2, (top2 + 0.2) / 2, -D / 2 - 0.4);
    door(N, 10.2, 0.0, -0.38, '#1f2226');
    tbox(1.6, 0.12, 0.9, concrete, 1, N, 10.2, 0.06, 0.05);
    rbox(1.9, 0.1, 1.2, 0.02, white, N, 10.2, 2.6, 0.18);
    windowAt(N, 7.9, 0.85, -0.38, 1.5, 1.5, { curtain: '#b9a58c' }); windowAt(N, 13.2, 0.85, -0.38, 2.0, 1.5, { curtain: '#b9a58c', transom: true });
    for (const x of [7.9, 10.2, 13.2]) windowAt(N, x, 3.6, -0.38, x === 10.2 ? 1.0 : 1.5, 1.3, { curtain: '#d8cdbd' });
    gable(N, x0, x1, -0.4, D, top2 - 0.1, 0.45, 0.6, roof, brick, top2 + 0.2);
    tbox(x1 - x0 + 0.8, 0.2, 0.04, white, 1, N, (x0 + x1) / 2, top2 - 0.1, 0.12);
    foliage(N, V(13.2, 0.4, 0.3), V(1.2, 0.4, 0.4), 800, 12, 0.24);
  }
  // left neighbour: cream render, simpler
  const L = new THREE.Group(); S.add(L); L.position.y = Y0;
  { const x0 = -20, x1 = -8.6, D = 9, top2 = 5.8;
    tbox(x1 - x0, top2 + 0.2, D, cream, 2, L, (x0 + x1) / 2, (top2 + 0.2) / 2, -D / 2 - 1);
    for (const x of [-17.5, -14.3, -11.1]) { windowAt(L, x, 0.9, -1, 1.4, 1.5, { curtain: '#c8b8a0' }); windowAt(L, x, 3.6, -1, 1.4, 1.3, { curtain: '#c8b8a0' }); }
    gable(L, x0, x1, -1, D, top2 - 0.1, 0.45, 0.6, roof, cream, top2 + 0.2);
  }
  // trees in the verge and behind, a lamp post
  tree(S, -9.5, 6.2, Y0, 7.5, 3.2); tree(S, 18.5, 6.0, Y0, 8, 3.4); tree(S, -3, -14, Y0, 10, 4); tree(S, 9, -15, Y0, 9, 4);
  { const pole = std({ color: '#3b3e42', roughness: 0.5, metalness: 0.4 });
    cyl(0.06, 0.08, 6, pole, S, 7.0, 3.0, 9.9); cyl(0.04, 0.04, 1.0, pole, S, 7.0, 6.0, 10.35, Math.PI / 2.3);
    rbox(0.45, 0.12, 0.22, 0.03, pole, S, 7.0, 6.1, 10.85); }

  // ---------------------------------------------------------- across the street (seen in reverse shots)
  const A = new THREE.Group(); S.add(A);
  for (const [x, col, m] of [[-16, '#e6dccb', cream], [-4, '#ffffff', brick], [8, '#ffffff', stucco], [20, '#ffffff', brick]]) {
    const w = 10, D = 9, top2 = 5.6;
    tbox(w, top2 + 0.2, D, m, m === brick ? 1.3 : 2, A, x, Y0 + (top2 + 0.2) / 2, 23.5 + D / 2);
    for (const dx of [-3, 0, 3]) { windowAt(A, x + dx, Y0 + 0.9, 23.48, 1.4, 1.4, { ry: Math.PI, curtain: '#c8b8a0' }); windowAt(A, x + dx, Y0 + 3.5, 23.48, 1.4, 1.3, { ry: Math.PI, curtain: '#c8b8a0' }); }
    const grp = new THREE.Group(); grp.position.set(x, Y0, 23.5 + D / 2); grp.rotation.y = Math.PI; A.add(grp);
    gable(grp, -w / 2, w / 2, D / 2, D, top2 - 0.1, 0.45, 0.6, roof, m, top2 + 0.2);
    void col;
  }
  tbox(120, Y0, 5, lawnM, 2.2, A, 0, Y0 / 2, 21.4);
  tbox(120, Y0 + 0.25, 0.25, brick, 1.2, A, 0, (Y0 + 0.25) / 2, 19.0);
  for (const x of [-10, 2, 14]) hedge(A, x - 1.5, x + 1.5, 19.3, 19.9, Y0, 1.0);
  tree(S, 3, 19.6, Y0, 7, 3); tree(S, -20, 19.6, Y0, 8, 3.2);
  // far ground so the horizon isn't empty
  tbox(400, 0.1, 400, std({ color: '#6f7d55', roughness: 1 }), 50, S, 0, -0.2, 0);
  S.userData = { H, stucco, brick, concrete, white, roof, lawnM, paving };
  return S;
}

// ------------------------------------------------------------ props
export function frisbee() {
  const pts = [V(0, 0.022, 0), V(0.09, 0.022, 0), V(0.12, 0.016, 0), V(0.132, 0.0, 0), V(0.128, -0.012, 0), V(0.12, -0.01, 0), V(0.118, 0.006, 0), V(0.09, 0.014, 0), V(0, 0.014, 0)]
    .map((p) => new THREE.Vector2(p.x, p.y));
  const g = new THREE.LatheGeometry(pts, 48); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: '#ff5a1f', roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2, side: THREE.DoubleSide }));
  m.castShadow = m.receiveShadow = true;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.065, 48), std({ color: '#fff4e0', roughness: 0.5 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.0225; m.add(ring);
  const f = new THREE.Group(); f.add(m); return f;
}
export function kitchenChair() {                    // origin at the floor centre; seat top at 0.46; back toward -z
  const g = new THREE.Group(), w = std({ color: '#b98b5e', roughness: 0.55 });
  rbox(0.44, 0.04, 0.42, 0.01, w, g, 0, 0.44, 0);
  for (const [x, z] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) cyl(0.018, 0.016, 0.44, w, g, x, 0.22, z);
  for (const x of [-0.19, 0.19]) cyl(0.017, 0.017, 0.5, w, g, x, 0.7, -0.19);
  for (const y of [0.62, 0.78, 0.93]) rbox(0.4, 0.05, 0.02, 0.008, w, g, 0, y, -0.19);
  for (const z of [-0.18, 0.18]) cyl(0.009, 0.009, 0.38, w, g, 0, 0.14, z, 0, 0, Math.PI / 2);
  g.userData.seat = 0.46; return g;
}
export function gardenTable() {                     // teak square table, top at 0.74
  const g = new THREE.Group(), w = std({ color: '#9a6e45', roughness: 0.6 });
  for (let i = 0; i < 6; i++) rbox(0.9, 0.03, 0.135, 0.008, w, g, 0, 0.725, -0.375 + i * 0.15);
  for (const [x, z] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) rbox(0.05, 0.71, 0.05, 0.008, w, g, x, 0.355, z);
  for (const z of [-0.4, 0.4]) rbox(0.8, 0.07, 0.03, 0.008, w, g, 0, 0.67, z);
  for (const x of [-0.4, 0.4]) rbox(0.03, 0.07, 0.8, 0.008, w, g, x, 0.67, 0);
  g.userData.top = 0.74; return g;
}
export function wheelieBin() {                      // 240 l bin: lid top at 1.07, wheels at the back (-z), handle at the back
  const g = new THREE.Group(), body = std({ color: '#2e5d3a', roughness: 0.55 }), lidM = std({ color: '#294f33', roughness: 0.5 });
  const bg = new THREE.CylinderGeometry(0.42, 0.34, 0.98, 4, 4, false, Math.PI / 4); bg.scale(1, 1, 1.3);
  const b = put(new THREE.Mesh(bg, body), g, 0, 0.53, 0); void b;
  rbox(0.62, 0.05, 0.78, 0.02, lidM, g, 0, 1.045, 0.0);
  rbox(0.5, 0.04, 0.06, 0.015, lidM, g, 0, 1.03, -0.4);                // handle
  cyl(0.02, 0.02, 0.6, std({ color: '#333', roughness: 0.4, metalness: 0.6 }), g, 0, 0.1, -0.34, 0, 0, Math.PI / 2);   // axle
  const wheels = [];
  for (const x of [-0.3, 0.3]) {
    const wg = new THREE.Group(); wg.position.set(x, 0.1, -0.34); g.add(wg);
    const tyre = put(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 28), std({ color: '#1b1b1b', roughness: 0.8 })), wg, 0, 0, 0, 0, 0, Math.PI / 2);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.065, 6), std({ color: '#5a5a5a', roughness: 0.5 })), wg, 0, 0, 0, 0, 0, Math.PI / 2);
    for (let k = 0; k < 3; k++) put(new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.012, 0.09), std({ color: '#444' })), wg, 0, 0, 0, k * 1.05, 0, 0);
    void tyre; wheels.push(wg);
  }
  // front foot (the bin stands on it + the wheels)
  rbox(0.4, 0.06, 0.06, 0.02, body, g, 0, 0.03, 0.36);
  g.userData.wheels = wheels; g.userData.top = 1.07; return g;
}
