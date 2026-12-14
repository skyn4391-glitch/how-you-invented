// tools.js: hand tools that know how they're held. Each returns a THREE.Group whose ORIGIN is where the fist goes,
// handle along +y, with userData.hold = the P.hold options that hold it the right way round and userData.tool = what
// check.js's TOOL check tests (the fresh test held a hammer head-down, face toward his own chest).
//
//   const H = hammer(); scene.add(H); S.label({ HAMMER: H });
//   you.hold('R', H, H.userData.hold);          // head out of the thumb side, face along the fingers
//   you.hold('R', H, { ...H.userData.hold, roll: 0.3 });   // tilt it in the fist for a swing
//
// hammer | axe: head on +y, striking face / edge on +x (faces 'fwd': along the fingers, at what he swings at)
// handSaw: blade runs along +x out of the fist, teeth on -y (the pinky side), so cutting strokes go along the fingers
// screwdriver: tip on +y (thumb side); mallet: a wooden hammer
// ratchet: socket head on +y (thumb side), socket opening on -z, turning about z; userData.socket = the socket's centre
//   (put it on the bolt head, swing the handle back and forth about userData.axis while the bolt turns)
import * as THREE from 'three';
import { std, rbox } from './street.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const shadow = (g) => { g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };
const wood = () => std({ color: '#a8743f', roughness: 0.6 });
const steel = () => std({ color: '#9ba1a8', roughness: 0.3, metalness: 0.9 });
const rubber = (c = '#c6371f') => std({ color: c, roughness: 0.7 });
const cylY = (r0, r1, h, m, g, y, seg = 16) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); c.position.y = y; g.add(c); return c; };
const finish = (g, face) => {
  g.userData.hold = { grip: V(0, 0, 0), bar: V(0, 1, 0), fwd: face ? face.clone() : V(1, 0, 0) };
  g.userData.tool = face ? { thumb: V(0, 1, 0), face: face.clone(), faces: 'fwd' } : { thumb: V(0, 1, 0) };
  g.userData.solid = true;
  return shadow(g);
};

export function hammer() {
  const g = new THREE.Group(); g.name = 'hammer';
  cylY(0.015, 0.017, 0.3, wood(), g, 0.05);                         // handle: 0.1 below the fist to 0.2 above
  cylY(0.018, 0.018, 0.1, rubber(), g, -0.04);                     // grip
  const head = new THREE.Group(); head.position.y = 0.215; g.add(head);
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.075, 16), steel()); face.rotation.z = -Math.PI / 2; face.position.x = 0.03; head.add(face);
  rbox(0.03, 0.034, 0.03, 0.005, steel(), head, 0, 0, 0);
  for (const z of [-0.008, 0.008]) { const claw = rbox(0.07, 0.012, 0.008, 0.003, steel(), head, -0.045, -0.008, z); claw.rotation.z = 0.35; }
  return finish(g, V(1, 0, 0));
}
export function mallet() {
  const g = new THREE.Group(); g.name = 'mallet';
  cylY(0.016, 0.018, 0.32, wood(), g, 0.06);
  const h = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.13, 20), std({ color: '#c49a64', roughness: 0.7 })); h.rotation.z = Math.PI / 2; h.position.y = 0.24; g.add(h);
  return finish(g, V(1, 0, 0));
}
export function axe() {
  const g = new THREE.Group(); g.name = 'axe';
  cylY(0.017, 0.02, 0.7, wood(), g, 0.25);                          // long handle, fist near the bottom
  const head = new THREE.Group(); head.position.y = 0.56; g.add(head);
  const shape = new THREE.Shape(); shape.moveTo(-0.03, -0.025); shape.lineTo(0.06, -0.06); shape.quadraticCurveTo(0.1, 0, 0.06, 0.06); shape.lineTo(-0.03, 0.025); shape.lineTo(-0.045, 0); shape.closePath();
  const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 }), steel());
  blade.position.z = -0.011; head.add(blade);
  return finish(g, V(1, 0, 0));
}
export function handSaw() {
  const g = new THREE.Group(); g.name = 'handSaw';
  // a closed wooden handle around the fist, the blade running forward (+x) out of it, teeth on the pinky side (-y)
  const hm = wood();
  rbox(0.035, 0.13, 0.03, 0.01, hm, g, -0.04, 0, 0); rbox(0.035, 0.13, 0.03, 0.01, hm, g, 0.045, 0, 0);
  rbox(0.12, 0.03, 0.03, 0.01, hm, g, 0, 0.07, 0); rbox(0.12, 0.03, 0.03, 0.01, hm, g, 0, -0.07, 0);
  const s = new THREE.Shape(); s.moveTo(0, -0.07); s.lineTo(0.48, -0.06); s.lineTo(0.48, -0.01); s.lineTo(0, 0.06); s.closePath();
  const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.0015, bevelEnabled: false }), steel()); blade.position.set(0.06, 0, -0.00075); g.add(blade);
  const teeth = []; for (let i = 0; i < 40; i++) { const x = 0.06 + i * 0.012; teeth.push(x, -0.07 + i * 0.00025, 0, x + 0.006, -0.078 + i * 0.00025, 0, x + 0.012, -0.07 + i * 0.00025, 0); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(teeth, 3)); tg.computeVertexNormals();
  const tm = steel(); tm.side = THREE.DoubleSide; g.add(new THREE.Mesh(tg, tm));
  g.userData.teeth = [V(0.06, -0.075, 0), V(0.54, -0.065, 0)];     // the cutting edge, for touches and sawdust
  return finish(g, V(1, 0, 0));
}
export function screwdriver() {
  const g = new THREE.Group(); g.name = 'screwdriver';
  cylY(0.016, 0.018, 0.11, rubber('#e2b51c'), g, 0, 8);
  cylY(0.004, 0.004, 0.12, steel(), g, 0.115);
  cylY(0.0045, 0.001, 0.015, steel(), g, 0.18, 4);
  return finish(g, null);
}
export function ratchet() {
  const g = new THREE.Group(); g.name = 'ratchet';
  rbox(0.022, 0.24, 0.011, 0.004, steel(), g, 0, 0.08, 0);                              // the flat handle, fist to head
  rbox(0.03, 0.1, 0.018, 0.007, rubber('#1f2328'), g, 0, -0.005, 0);                   // rubber grip round the fist
  const head = new THREE.Group(); head.position.y = 0.2; g.add(head);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.008, 10, 24), steel()); head.add(ring);   // lies in xy: turns about z
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.012, 24), steel()); disc.rotation.x = Math.PI / 2; head.add(disc);
  const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.029, 0.026, 6, 1, true), std({ color: '#9ba1a8', roughness: 0.3, metalness: 0.9, side: THREE.DoubleSide })); sock.rotation.x = Math.PI / 2; sock.position.z = -0.018; head.add(sock);   // the hex socket (fits a bolt head up to ~2.4 cm across), open toward -z
  g.userData.socket = V(0, 0.2, -0.031); g.userData.axis = V(0, 0, 1);
  return finish(g, V(0, 0, -1));
}
