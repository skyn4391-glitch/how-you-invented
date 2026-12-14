// "How you invented the garage door" (dry run v1). The street set + the hollow house from the realistic kit, with the
// garage opened up so each stage of the door can be built in it. Cast: you + Gary (the neighbour).
// garage.html?view=<name> test stills;  garage.html?film=1 + window.renderAt(t) renders the Short at time t.
// Every cut is keyed to the word clock in ../shorts/garage-door/timing.js (placeholder until the real voice exists).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { loadPerson, attach } from './rig.js';
import { buildStreet, sky, std, tbox, rbox, cyl, phMat, Y0, DRIVE, driveY, WALK } from './street.js';
import { buildHouse, X, FL0, CEIL0, FL1, CEIL1, BACK, FRONT, STAIR } from './house.js';
import * as life from './life.js';
import * as PR from './props.js';
import { supercar } from './car.js';
import { TIMING } from '../shorts/garage-door/timing.js';

const q = new URLSearchParams(location.search);
const WIDE = q.has('wide'), W = WIDE ? 1920 : 1080, H = WIDE ? 1080 : 1920, FOVK = +(q.get('fovk') || 1), V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ss = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const E = { io: (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2), out: (u) => 1 - Math.pow(1 - u, 3), in: (u) => u * u * u,
  in2: (u) => u * u, sio: (u) => 0.5 - 0.5 * Math.cos(Math.PI * u), back: (u) => { const c1 = 1.7, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); } };
const lerp = (a, b, u) => a + (b - a) * u;
const lerpV = (a, b, u) => a.clone().lerp(b, u);

// ------------------------------------------------------------ renderer, light
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
document.getElementById('stage').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(40, W / H, 0.03, 600); window.__cam = cam;
const SUN = V(-0.55, 0.62, 0.56).normalize();
await sky(renderer, scene, SUN);
const sun = new THREE.DirectionalLight('#fff0d8', 3.0);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 4; sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight('#cfe0f5', '#5d5a3c', 0.35); scene.add(hemi);
function fitShadow(center, radius) {
  sun.target.position.copy(center); sun.position.copy(center).addScaledVector(SUN, 40);
  Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: 1, far: 90 });
  sun.shadow.camera.updateProjectionMatrix();
}

// ------------------------------------------------------------ the set: street + hollow house, garage opened up
const street = buildStreet(scene, { hollow: true });
const HG = street.userData.H;
const HS = buildHouse(HG);
scene.updateMatrixWorld(true);
const GX = PR.GX, GW = PR.GW, GH = PR.GH, DW = PR.DW, DZ = -0.3;   // DZ: the lift doors sit this far inside the wall              // opening (x centre, width, height); its bottom is the plot level Y0
const GAR = { x0: X.gar + 0.06, x1: X.R1 - 0.25, z0: BACK, z1: 0 };   // garage room inside (world x/z)
const bb = new THREE.Box3(), c3 = new THREE.Vector3(), s3 = new THREE.Vector3();
const hidden = { side: [], nb: [], front: [] };
street.traverse((o) => { if (!o.isMesh) return; let p = o; while (p && p !== HG) p = p.parent; if (p === HG) return;
  bb.setFromObject(o); bb.getCenter(c3); bb.getSize(s3); if (c3.x > 6.4 && c3.x < 18 && c3.z < 0.8 && s3.x < 12) hidden.nb.push(o); });
HG.traverse((o) => {
  if (!o.isMesh) return;
  bb.setFromObject(o); bb.getCenter(c3); bb.getSize(s3);
  const p = o.geometry.parameters || {}, ly = c3.y - Y0;
  const near = (a, b, e = 0.03) => Math.abs(a - b) < e;
  // the plinth and the slab's front strip ran across the opening
  if (near(s3.x, X.R1 - X.L0 + 0.04, 0.05) && near(s3.y, 0.45)) { o.visible = false; return; }
  if (near(s3.x, X.R1 - X.L0, 0.05) && near(s3.y, FL0) && s3.z < 0.05) { o.visible = false; return; }
  // the old static garage door (panels in front of the opening)
  if (c3.x > GX - GW / 2 + 0.02 && c3.x < GX + GW / 2 - 0.02 && c3.z > 0 && ly < GH + 0.02 && s3.y < GH + 0.05 && s3.z < 0.1) { o.visible = false; return; }
  // the garage's floor plane (inside the room) -> our own concrete slab replaces it
  if (p.width !== undefined && o.geometry.type === 'PlaneGeometry' && c3.x > X.gar && ly < 0.2 && c3.z < 0) { o.visible = false; return; }
  // double height for the lifting stages: the garage ceiling, the slab over it and everything of the bathroom upstairs
  if (c3.x > X.gar + 0.04 && c3.z < -0.2 && ly > CEIL0 - 0.1 && ly < CEIL1 + 0.1 && s3.y < 4) { o.visible = false; o.userData.upstairs = true; return; }
  if (o.geometry.type === 'PlaneGeometry' && near(ly, CEIL0, 0.02) && c3.x > X.gar - 0.5 && c3.x < X.R1) { o.visible = false; return; }   // the ground-floor ceiling over kitchen+garage
  if (near(ly, (CEIL0 + FL1) / 2, 0.05) && near(s3.y, FL1 - CEIL0) && c3.x > STAIR.x0 - 0.1 && s3.x > 3) { o.visible = false; return; }  // the slab over kitchen+garage
  if (near(s3.x, X.R1 - X.L0, 0.05) && near(s3.y, FL0) && s3.z > 3) { o.visible = false; return; }   // the ground slab: re-added left of the garage
  // the garage's outer side wall, the downpipe and the facade right of the opening: hidden only for the cut-away shot
  if (near(c3.x, X.R1 - 0.125, 0.02) && s3.y > 4) hidden.side.push(o);
  if (c3.x > GX + GW / 2 + 0.06 && c3.x < X.R1 + 0.3 && c3.z > -0.3 && c3.z < 0.5 && ly < CEIL1 + 0.5 && s3.x < 1.0) hidden.side.push(o);
  // the facade over the garage bay (wall above the opening, the window and sill up there): hidden too for the cut-away
  else if (c3.x > X.gar - 0.05 && c3.x < X.R1 + 0.3 && c3.z > -0.35 && c3.z < 0.6 && ly > GH - 0.05 && s3.x < 4.5) hidden.front.push(o);
  else if (c3.z > -0.1 && c3.z < 0.6 && ly > GH && ly < CEIL1 && s3.y < 0.3 && s3.x > 4.5) hidden.front.push(o);   // the string course across the house
});
// put back what the double-height cut took from the kitchen side, and build the garage's own walls/ceiling/floor
{
  const garM = std({ color: '#4a4844', roughness: 0.95 }), section = std({ color: '#2a2826', roughness: 0.9 }), ceilM = std({ color: '#e9e6df', roughness: 0.9 });
  const I = new THREE.Group(); HG.add(I);
  const kx0 = STAIR.x0, kx1 = X.gar;
  tbox(X.gar - X.L0, FL0, FRONT - BACK, section, 1, I, (X.L0 + X.gar) / 2, FL0 / 2, (BACK + FRONT) / 2);
  tbox(kx1 - kx0, FL1 - CEIL0, FRONT - BACK, section, 1, I, (kx0 + kx1) / 2, (CEIL0 + FL1) / 2, (BACK + FRONT) / 2);
  { const g = new THREE.PlaneGeometry(kx1 - kx0, -BACK); g.rotateX(Math.PI / 2); const m = new THREE.Mesh(g, ceilM); m.position.set((kx0 + kx1) / 2, CEIL0 - 0.003, BACK / 2); I.add(m); }
  // the garage: concrete floor flush with the driveway, grey walls up to the roof slab, a low ceiling we can switch on
  const conc = phMat('brushed_concrete', { color: '#b9b6ae' });
  tbox(X.R1 - X.gar - 0.1, 0.06, -BACK + 0.02, conc, 1.4, I, (X.gar + X.R1) / 2, -0.03 + 0.004, BACK / 2 + 0.01);
  tbox(GW, 0.06, 0.3, conc, 1.4, I, GX, -0.026, 0.0);                                   // the threshold under the wall
  tbox(0.04, CEIL1 - CEIL0 + 0.2, -BACK - 0.32, garM, 2, I, X.gar + 0.08, (CEIL0 + CEIL1) / 2, (BACK - 0.32) / 2);        // upper left wall
  tbox(X.R1 - X.gar - 0.2, CEIL1 - CEIL0 + 0.2, 0.04, garM, 2, I, (X.gar + X.R1) / 2, (CEIL0 + CEIL1) / 2, BACK + 0.02);   // upper back wall
  const low = tbox(X.R1 - X.gar - 0.2, 0.04, -BACK - 0.25, ceilM, 2, I, (X.gar + X.R1) / 2, CEIL0 + 0.02, BACK / 2 - 0.12);
  HS.garCeil = low;
  // plinth back on both sides of the opening
  const concP = phMat('brushed_concrete', { color: '#d8d6d0' });
  tbox((GX - GW / 2 - 0.012) - X.L0, 0.45, 0.3, concP, 1, I, (X.L0 + GX - GW / 2 - 0.012) / 2, 0.225, -0.13);      // 1 cm short of the jamb: no z-fight
  tbox(X.R1 + 0.02 - (GX + GW / 2 + 0.012), 0.45, 0.3, concP, 1, I, (X.R1 + 0.02 + GX + GW / 2 + 0.012) / 2, 0.225, -0.13);
  HS.garGroup = I;
}
// garage clutter: shelves with boxes and paint cans, a workbench with a pegboard, a rake, a bike on the wall, a strip light
const garLight = new THREE.PointLight('#fff1d6', 0, 7, 1.6); scene.add(garLight);
{
  const G = new THREE.Group(); scene.add(G); const yb = Y0;
  const wood = std({ color: '#8a6a45', roughness: 0.85 }), metal = std({ color: '#6c6f73', roughness: 0.5, metalness: 0.6 });
  const box = (w, h, d, col, x, y, z, ry = 0) => rbox(w, h, d, 0.01, std({ color: col, roughness: 0.9 }), G, x, y, z, 0, ry, 0);
  // shelf unit on the back wall (right half)
  const SH = new THREE.Group(); SH.position.set(X.R1 - 0.25 - 0.24, 0, -3.1); SH.rotation.y = -Math.PI / 2; G.add(SH);
  const sx = 0, sz = 0; const G0 = G;
  { const G = SH;
  for (const sxx of [-0.75, 0.75]) cyl(0.015, 0.015, 2.0, metal, G, sx + sxx, yb + 1.0, sz - 0.2); for (const sxx of [-0.75, 0.75]) cyl(0.015, 0.015, 2.0, metal, G, sx + sxx, yb + 1.0, sz + 0.2);
  for (const y of [0.25, 0.85, 1.45, 1.95]) rbox(1.56, 0.03, 0.44, 0.005, wood, G, sx, yb + y, sz);
  [['#b89a6a', -0.45, 0.25], ['#c9a877', 0.15, 0.25], ['#8f7b5c', 0.5, 0.85], ['#c9a877', -0.4, 0.85], ['#b89a6a', 0.0, 1.45], ['#3f6fb0', 0.55, 1.45], ['#c9a877', -0.5, 1.95]]
    .forEach(([c, x, y], i) => rbox(0.4 + (i % 2) * 0.1, 0.3 + (i % 3) * 0.05, 0.36, 0.01, std({ color: c, roughness: 0.9 }), G, sx + x, yb + y + 0.17 + (i % 3) * 0.025, sz, 0, (i - 3) * 0.05, 0));
  for (let i = 0; i < 4; i++) cyl(0.085, 0.085, 0.19, std({ color: ['#d9d4c7', '#b5483b', '#d9d4c7', '#3d6f4a'][i], roughness: 0.4, metalness: 0.5 }), G, sx - 0.6 + i * 0.2, yb + 0.25 + 0.11, sz + 0.05); }
  void G0;
  // dark kick strips: the room walls start at FL0, so close the gap down to the slab
  const kick = std({ color: '#3a3835', roughness: 0.95 });
  tbox(X.R1 - X.gar - 0.2, 0.2, 0.05, kick, 1, G, (X.gar + X.R1) / 2, yb + 0.1, BACK + 0.02);
  tbox(0.05, 0.2, -BACK - 0.32, kick, 1, G, X.gar + 0.06, yb + 0.1, (BACK - 0.32) / 2);
  tbox(0.05, 0.2, -BACK - 0.32, kick, 1, G, X.R1 - 0.27, yb + 0.1, (BACK - 0.32) / 2);
  // workbench + pegboard on the left wall
  // (a wall shelf, not a floor bench: the car fills the room and its flank would sit inside a bench)
  const bx = X.gar + 0.28, bz = -2.8, by = 1.32;          // behind the bike
  rbox(0.4, 0.05, 1.2, 0.01, wood, G, bx, yb + by, bz);
  for (const dz of [-0.5, 0.5]) rbox(0.03, 0.24, 0.03, 0.005, metal, G, X.gar + 0.12, yb + by - 0.13, bz + dz, 0, 0, 0);   // brackets
  rbox(0.02, 0.8, 1.2, 0.005, std({ color: '#b9946a', roughness: 0.9 }), G, X.gar + 0.12, yb + by + 0.6, bz);
  for (let i = 0; i < 6; i++) rbox(0.03, 0.18 + (i % 3) * 0.08, 0.04, 0.008, std({ color: ['#c43c2c', '#262626', '#d9b43a'][i % 3], roughness: 0.6 }), G, X.gar + 0.15, yb + by + 0.6 + ((i % 2) - 0.5) * 0.3, bz - 0.5 + i * 0.2);
  box(0.36, 0.2, 0.3, '#c43c2c', bx + 0.02, yb + by + 0.125, bz + 0.3);              // a red toolbox on the shelf
  // a bike hanging on the left wall near the front
  { const bk = new THREE.Group(); bk.position.set(X.gar + 0.2, yb + 1.5, -1.6); bk.rotation.y = Math.PI / 2; G.add(bk);
    for (const x of [-0.5, 0.5]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.02, 8, 32), std({ color: '#181818', roughness: 0.7 })); w.position.x = x; bk.add(w); }
    const fr = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.03, 0.03), std({ color: '#2a6bb0', roughness: 0.4, metalness: 0.5 })); fr.position.y = 0.15; bk.add(fr); }
  // strip light on the low ceiling
  HS.strip = rbox(1.2, 0.05, 0.12, 0.02, new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff6e4', emissiveIntensity: 1.5 }), G, GX - 0.6, yb + CEIL0 - 0.02, -2.0, 0, Math.PI / 2, 0);
  garLight.position.set(GX - 0.6, yb + CEIL0 - 0.3, -2.0);
  shadowAll(G);
}
function shadowAll(g) { g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); }

// ------------------------------------------------------------ props
const M = PR.mower(), COOL = PR.cooler(), MUG = PR.mug(), TARP = PR.tarp(), WOOD = PR.woodDoors(), ONE = PR.oneDoor();
const SPR = [PR.spring(), PR.spring()], SPR_HALF = PR.spring(0.07, 30, 0.0135), SPR_TOPH = PR.spring(0.07, 30, 0.0135);   // the two halves of the one that snaps
const SEC = PR.sectional(), OPN = PR.opener(3.2), REM = PR.remote(), REM2 = PR.remote('#3a3c40'), CAR = await supercar(), RAIN = PR.rain();
const NOSE = PR.noseBandage(), BRACE = PR.neckBrace(), BIGNOSE = PR.swollenNose();
const DOORAT = (o) => { o.position.set(GX, Y0, 0); scene.add(o); };
for (const o of [TARP, WOOD, ONE, SEC]) DOORAT(o);
ONE.position.z = DZ; SEC.position.z = DZ;
// springs hang inside: from anchors high on the back of the front wall down to the door's bottom brackets
const SPR_X = [GX - (DW / 2 - 0.3), GX + (DW / 2 - 0.3)], SPR_TOP = Y0 + 4.85, SPR_Z = DZ - 0.14;
for (const s of [...SPR, SPR_HALF, SPR_TOPH]) scene.add(s);
const sprAnchor = new THREE.Group(); scene.add(sprAnchor);
for (const x of SPR_X) { rbox(0.16, 0.1, 0.2, 0.01, PR.MAT.dark, sprAnchor, x, SPR_TOP + 0.05, SPR_Z); rbox(0.05, 0.16, 0.05, 0.01, PR.MAT.steel, sprAnchor, x, SPR_TOP - 0.03, SPR_Z); }
OPN.position.set(GX, Y0 + CEIL0 - 0.16, DZ - 0.15); scene.add(OPN);
for (const o of [M, COOL, MUG, REM, REM2, CAR, RAIN]) scene.add(o);

// ------------------------------------------------------------ cast
const hairRamp = { ginger: [[70, 26, 10], [226, 128, 62]], black: [[14, 12, 12], [70, 60, 56]], grey: [[90, 88, 86], [215, 212, 208]], brown: [[40, 28, 20], [150, 110, 80]] };
const [you, gary] = await Promise.all([
  loadPerson('youx', { height: 1.8, hair: hairRamp.ginger }),
  loadPerson(q.get('gary') || 'neighbour', { height: 1.76, hair: hairRamp.grey }),
]);
const CAST = { you, gary };
for (const P of Object.values(CAST)) scene.add(P.root);
// injuries ride on his bones (posed at rest, then attached so they follow)
you.reset(); you.root.position.set(0, 0, 0); you.root.rotation.set(0, 0, 0); you.root.updateMatrixWorld(true);
{ const nose = you.wp('special04') ?? null; void nose; }
const eyeMid = you.wp('eye.L').add(you.wp('eye.R')).multiplyScalar(0.5);
attach(you, 'head', NOSE, eyeMid.clone().add(V(0, -0.028, 0.04)), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.25, 0, 0)));
attach(you, 'head', BIGNOSE, eyeMid.clone().add(V(0, -0.042, 0.036)), new THREE.Quaternion());
const nk = you.wp('neck01').lerp(you.wp('head'), 0.45);
attach(you, 'neck01', BRACE, nk.clone().add(V(0, 0.0, 0.005)), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.18, 0, 0)));

// ------------------------------------------------------------ composer: AO, depth of field, a light grade (+ a rain grade)
const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
const comp = new EffectComposer(renderer, rt); comp.setSize(W, H);
comp.addPass(new RenderPass(scene, cam));
const ao = new GTAOPass(scene, cam, W, H); ao.blendIntensity = 0.7; ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.4, thickness: 1.2, scale: 1.0 }); comp.addPass(ao);
const bokeh = new BokehPass(scene, cam, { focus: 3, aperture: 0.002, maxblur: 0.008 }); bokeh.enabled = false; comp.addPass(bokeh);
comp.addPass(new OutputPass());
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, vig: { value: 0.32 }, t: { value: 0 }, wet: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float vig, t, wet; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + t) * 43758.5453); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(l), c, 1.06 - 0.55 * wet);
      c = c * mix(vec3(1.02, 1.0, 0.97), vec3(0.86, 0.92, 1.0), wet);
      vec2 d = (vUv - 0.5) * vec2(1.0, 1.25); c *= 1.0 - (vig + 0.1 * wet) * smoothstep(0.35, 0.95, length(d));
      c += (h(vUv * 1000.0) - 0.5) * 0.012;
      gl_FragColor = vec4(c, 1.0); }`,
});
comp.addPass(grade);
function setCam(pos, look, fov = 40, roll = 0) {
  cam.position.copy(pos); cam.up.set(0, 1, 0); cam.lookAt(look); if (roll) cam.rotateZ(roll);
  cam.fov = fov * FOVK; cam.aspect = W / H; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  fitShadow(look, Math.min(30, Math.max(5, pos.distanceTo(look) * 0.9)));
}
function dof(on, focus = 3, aperture = 0.0018) { bokeh.enabled = on; if (on) { bokeh.uniforms.focus.value = focus; bokeh.uniforms.aperture.value = aperture; } }
const nz = (t, a) => a * (Math.sin(t * 1.3 + 1) * 0.6 + Math.sin(t * 2.9 + 4) * 0.3 + Math.sin(t * 5.1) * 0.1);
function camAt(t, pos, look, fov = 40, o = {}) {
  const hh = o.hand ?? 1, p = pos.clone().add(V(nz(t, 0.012 * hh), nz(t + 7, 0.01 * hh), nz(t + 3, 0.008 * hh)));
  const l = look.clone().add(V(nz(t + 11, 0.01 * hh), nz(t + 5, 0.012 * hh), 0));
  setCam(p, l, fov, o.roll || 0);
  if (o.shake) { const [sx, sy] = o.shake; cam.translateX(sx); cam.translateY(sy); cam.updateMatrixWorld(); }
  dof(!!o.focus, o.focus || 3, o.ap || 0.0016);
}
const shakeAt = (t, hits) => { let x = 0, y = 0; for (const [ti, a] of hits) if (t >= ti) { const k = a * Math.exp(-(t - ti) * 9), w = t - ti; x += k * Math.sin(w * 63); y += k * Math.cos(w * 51); } return [x, y]; };

// ------------------------------------------------------------ world helpers
const inGarage = (x, z) => x > X.gar && x < X.R1 - 0.2 && z < 0.02 && z > BACK;
const groundAt = (x, z) => (inGarage(x, z) ? Y0 : x > DRIVE.x0 && x < DRIVE.x1 && z < 8.4 ? driveY(z) : z < 8.3 ? Y0 : z < 10.2 ? WALK : 0);
function place(P, x, z, ry, y = null) { P.reset(); P.root.visible = true; P.root.position.set(x, y ?? groundAt(x, z), z); P.root.rotation.set(0, ry, 0); P.root.updateMatrixWorld(true); }

// ------------------------------------------------------------ test views
const VIEWS = {
  wide() { setCam(V(3.0, 1.7, 11.5), V(3.4, 2.3, 0), 46); },
  open() { setCam(V(3.4, 1.6, 5.0), V(3.6, 1.3, -1.0), 44); },
  inside() { HS.garCeil.visible = true; garLight.intensity = 6; setCam(V(3.0, 1.7, -3.6), V(3.8, 1.3, 1.0), 50); },
  cut() { for (const o of [...hidden.side, ...hidden.nb, ...hidden.front]) o.visible = false; HS.garCeil.visible = false; HS.strip.visible = false; garLight.intensity = 6; setCam(V(10.2, 2.9, 1.6), V(4.1, 2.5, -1.3), 44); },
  incar() { CAR.visible = true; CAR.userData.glassClear(true); CAR.position.set(GX, driveY(4.4), 4.4); CAR.rotation.set(0, Math.PI / 2, 0); CAR.updateMatrixWorld(true);
    setCam(CAR.localToWorld(V(-0.9, 1.3, 0.1)), CAR.localToWorld(V(3.5, 1.0, -0.3)), 50); },
  cast() { place(you, 2.9, 2.6, 0.2); life.idle(you, 0); life.armsIdle(you, 0, { hands: 'down' }); place(gary, 4.1, 2.6, -0.2); life.idle(gary, 0, { k: 3 }); life.armsIdle(gary, 0, { k: 3, hands: 'down' });
    setCam(V(3.5, 1.8, 6.2), V(3.5, 1.45, 2.6), 36); },
  car() { CAR.visible = true; CAR.position.set(GX, driveY(4.6), 4.6); CAR.rotation.set(0, Math.PI / 2, 0); CAR.userData.doorL.open(+(q.get('door') || 0)); CAR.updateMatrixWorld(true);
    const u = CAR.userData; console.log('LOG car len', u.len.toFixed(2), 'h', u.height.toFixed(2), 'w', u.width.toFixed(2), 'wheel', u.wheel.toArray().map((v) => v.toFixed(2)).join(','),
      'seatBox', u.seatBox.min.toArray().map((v) => v.toFixed(2)).join(','), '/', u.seatBox.max.toArray().map((v) => v.toFixed(2)).join(','), 'wheels', u.wheels.length);
    setCam(V(0.0, 1.5, 7.6), V(3.6, 0.6, 4.4), 40); },
  cabin() { CAR.visible = true; CAR.position.set(GX, driveY(4.6), 4.6); CAR.rotation.set(0, Math.PI / 2, 0); for (const n of ['BodyRoofPanel', 'BodyWindshield', 'BodyPillars']) { const o = CAR.userData.model.getObjectByName(n); if (o) o.visible = false; }
    CAR.updateMatrixWorld(true); const w = CAR.localToWorld(CAR.userData.wheel.clone()); console.log('LOG wheel world', w.toArray().map((v) => v.toFixed(2)).join(','));
    setCam(V(GX + 0.01, 4.2, 4.4), V(GX, 0.5, 4.4), 40); },
  carside() { CAR.visible = true; CAR.position.set(GX, driveY(4.6), 4.6); CAR.rotation.set(0, Math.PI / 2, 0); CAR.userData.doorL.open(1); CAR.updateMatrixWorld(true); setCam(V(-1.2, 1.4, 4.0), V(3.6, 0.7, 4.6), 44); },
};
function hideAll() {
  for (const P of Object.values(CAST)) P.root.visible = false;
  for (const o of [M, COOL, MUG, TARP, WOOD, ONE, SEC, OPN, REM, REM2, CAR, RAIN, SPR_HALF, SPR_TOPH, sprAnchor, ...SPR]) o.visible = false;
  NOSE.visible = BRACE.visible = BIGNOSE.visible = false;
  for (const o of [...hidden.side, ...hidden.nb, ...hidden.front]) o.visible = true; HS.strip.visible = true;
  HS.garCeil.visible = true; garLight.intensity = 0; grade.uniforms.wet.value = 0;
}

// ============================================================ THE SHORT (shots are filled in by shots.js-style code below)
window.DURATION = TIMING.duration;
window.SFX_EVENTS = [];
const FILM = q.get('film');
let shot = () => {};
window.renderAt = (t) => new Promise((res) => {
  hideAll();
  if (FILM) shot(t); else (VIEWS[q.get('view') || 'wide'])(t);
  grade.uniforms.t.value = t;
  comp.render(); requestAnimationFrame(() => res(true));
});
const K = { HG, THREE, scene, cam, you, gary, CAST, M, COOL, MUG, TARP, WOOD, ONE, SPR, SPR_HALF, SPR_TOPH, sprAnchor, SPR_X, SPR_TOP, SPR_Z, SEC, OPN, REM, REM2, CAR, RAIN, NOSE, BRACE, BIGNOSE,
  HS, hidden, garLight, grade, hemi, sun, camAt, setCam, dof, shakeAt, place, groundAt, GX, GW, GH, DW, DZ, life, V, E, ss, clamp01, lerp, lerpV, TIMING, Y0, DRIVE, driveY, X, CEIL0, BACK, comp, renderer };
if (FILM) shot = (await import('./shots.js')).install(K);
window.__ready = true;
