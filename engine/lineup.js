// lineup.js: a look file's cast standing side by side, in its grade, on a plain lawn, to check the people before
// building a Short. Run from engine/:
//   python3 scripts/lineup.py shorts/<object>      (renders every person and tiles them into shorts/<object>/out/lineup.jpg)
// Views: p0, p1, ... (each person full length), f0, f1, ... (each face), all (everyone, small).
import * as THREE from 'three';
import { makeStage, V } from './stage.js';
import { makeMoves } from './moves.js';
import * as life from './life.js';
import { phMat } from './street.js';
import { dressTo } from './wardrobe.js';

const q = new URLSearchParams(location.search);
const LOOK = (await import(q.get('look') || '../shorts/hammock/look.js')).default;
const S = await makeStage({ sun: LOOK.sun, grade: LOOK.grade });
const M = makeMoves({ place: S.place, groundAt: () => 0 });
const lawn = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), phMat('leafy_grass', { color: '#a9c486' }));
lawn.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * 40 / 2.5; }); lawn.rotation.x = -Math.PI / 2; lawn.receiveShadow = true; S.scene.add(lawn);
const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 8), phMat('white_stucco')); wall.position.set(0, 4, -4); wall.receiveShadow = true; S.scene.add(wall);
S.fitShadow(V(0, 1, 0), 6);

const people = await S.castFrom(LOOK);
for (const [role, P] of Object.entries(people)) {
  const outfit = LOOK.cast[role].outfit;
  if (outfit) dressTo(P, outfit);
}
const cast = Object.values(people), n = cast.length, gap = 1.25, x0 = -gap * (n - 1) / 2;
const pose = (t) => cast.forEach((P, i) => { M.stand(P, x0 + i * gap, 0, 0, t, {}); });
const V_ = {}, at = (i) => x0 + i * gap, tanH = Math.tan(20 * Math.PI / 180) * 1080 / 1920;
cast.forEach((P, i) => {
  V_['p' + i] = (t) => { pose(t); S.setCam(V(at(i) + 0.35, 1.05, 3.1), V(at(i), 0.93, 0), 40); };
  V_['f' + i] = (t) => { pose(t); const h = P.wp('head'); S.setCam(V(h.x + 0.12, h.y + 0.08, 0.85), V(h.x, h.y + 0.04, 0), 30); };
});
V_.all = (t) => { pose(t); S.setCam(V(0, 1.0, Math.max(3.2, (gap * n + 0.3) / 2 / tanH)), V(0, 0.95, 0), 40); };
window.__VIEWS = Object.keys(V_);
S.film({ timing: { lines: [], duration: 1 }, views: V_ });
