// The hero car: Khronos "Car Concept" (glTF Sample Assets, CC-BY 4.0, Eric Chadwick / Darmstadt Graphics Group,
// from Unity Fan's CC0 model). Credit it in the video description. Normalised here so it matches the old sedan's frame:
// origin on the ground under the car's centre, nose along +x, up +y, driver (left-hand drive) on the -z side.
// userData: doorL / doorR (open(a) 0..1), spin(dist) turns the wheels, seat / wheel (car-space points), len, height.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export async function supercar(url = './assets/car/CarConcept.glb') {
  const gltf = await new GLTFLoader().loadAsync(url);
  const model = gltf.scene;
  const car = new THREE.Group(), inner = new THREE.Group(); car.add(inner); inner.add(model);
  // the model is z-up with its nose on -y: model x -> -z, model y -> -x, model z -> +y
  const node = (n) => model.getObjectByName(n);
  // find the model's own axes from what it contains: up = the shortest extent, nose = the hood's side of the long axis
  car.updateMatrixWorld(true);
  const mb = new THREE.Box3().setFromObject(model), ms = mb.getSize(V(0, 0, 0)), mc = mb.getCenter(V(0, 0, 0));
  const ax = ['x', 'y', 'z'], upA = ax.reduce((a, k) => (ms[k] < ms[a] ? k : a), 'x'), lenA = ax.reduce((a, k) => (ms[k] > ms[a] ? k : a), 'x');
  const hood = new THREE.Box3().setFromObject(node('BodyHood')).getCenter(V(0, 0, 0)), fwdS = Math.sign(hood[lenA] - mc[lenA]) || 1;
  const unit = (k, sgn = 1) => { const v = V(0, 0, 0); v[k] = sgn; return v; };
  const up = unit(upA), fwd = unit(lenA, fwdS), side = new THREE.Vector3().crossVectors(fwd, up);   // fwd x up = car's right
  // model fwd -> +x, model up -> +y, model right -> +z
  const Mm = new THREE.Matrix4().makeBasis(fwd, up, side).invert();
  inner.quaternion.setFromRotationMatrix(Mm); car.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(inner), c = bb.getCenter(V(0, 0, 0));
  inner.position.set(-c.x, -bb.min.y, -c.z); car.updateMatrixWorld(true);
  console.log('LOG car axes up', upA, 'len', lenA, 'fwd', fwdS);
  model.traverse((o) => { if (o.isMesh && o.material && o.material.name === 'Tireside') { o.material = o.material.clone(); o.material.map = null; o.material.color.set('#1b1b1d'); } });   // no maker lettering
  const inCar = (o) => { const b = new THREE.Box3().setFromObject(o); return { box: b, c: car.worldToLocal(b.getCenter(V(0, 0, 0))) }; };
  model.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const plate = node('License_Plate') || node('License Plate');              // carried the Khronos logo: now our own TENAX badge
  if (plate) plate.traverse((o) => { if (!o.isMesh || !o.material.map) return;
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#0b0b0c'; g.fillRect(0, 0, 1024, 256);
    g.fillStyle = '#f4f4f2'; g.font = '700 132px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if ('letterSpacing' in g) g.letterSpacing = '44px';
    g.fillText('TENAX', 512 + 22, 132);
    const tx = new THREE.CanvasTexture(c); tx.flipY = o.material.map.flipY; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
    o.material = o.material.clone(); o.material.map = tx; o.material.needsUpdate = true; });
  // wheels: re-pivot each wheel group on its own centre so it can roll
  const wheels = [];
  for (const n of ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR']) {
    const w = node(n); if (!w) continue;
    const { box } = inCar(w), cw = box.getCenter(V(0, 0, 0)), r = (box.max.y - box.min.y) / 2;
    const pivot = new THREE.Group(); w.parent.add(pivot);
    const cm = w.parent.worldToLocal(cw.clone()); pivot.position.copy(cm);
    pivot.attach(w); wheels.push({ pivot, r });
  }
  // doors hinge at their node origins (front edge); rotate about the model's up axis (local z)
  // a door swings about the car's vertical axis through its hinge (its node origin); the sign is picked so its body swings outward
  const door = (n) => { const d = node(n); if (!d) return null; const q0 = d.quaternion.clone();
    const par = d.parent, o = par.localToWorld(V(0, 0, 0)), axis = par.worldToLocal(o.clone().add(V(0, 1, 0))).sub(par.worldToLocal(o.clone())).normalize();
    const hinge = d.getWorldPosition(V(0, 0, 0)), body = new THREE.Box3().setFromObject(d).getCenter(V(0, 0, 0)), r = body.clone().sub(hinge);
    const out = Math.sign(body.z) || 1, test = r.clone().applyAxisAngle(V(0, 1, 0), 0.3), sgn = Math.sign((test.z - r.z) * out) || 1;
    return { obj: d, side: out, hinge: hinge.clone(), open: (a) => { d.quaternion.copy(q0); d.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, sgn * a * 1.05)); } }; };
  const dA = door('BodyDoorLColor1'), dB = door('BodyDoorRColor1');
  const doorL = dA && dA.side < 0 ? dA : dB, doorR = doorL === dA ? dB : dA;      // the driver's door is on the car's left (-z)
  const wheelO = inCar(node('InteriorSteeringWheel01') || node('InteriorSteeringCylinder'));
  const seatO = inCar(node('InteriorSeatsColor1'));
  const size = bb.getSize(V(0, 0, 0));
  car.userData = {
    model, inner, wheels, doorL, doorR, len: size.x, height: size.y, width: size.z,
    wheel: wheelO.c, seatBox: seatO.box,
    spin: (dist) => { for (const w of wheels) w.pivot.rotation.x = dist / w.r; },
    glassClear: () => {},
  };
  return car;
}
