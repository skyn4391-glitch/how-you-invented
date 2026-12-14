// Your house, hollow: the same outside as street.js (stucco, garage, gable roof) but with real rooms behind a front
// wall that can be lifted away (a dollhouse cutaway, like the 14M "painting" and 3M "grave" Shorts).
// Built inside the street's house group H (local y = 0 is the plot level Y0; the front face is z = 0, rooms run back
// to z = -4.2). Ground floor: lounge | hall + stairs | kitchen | garage. Upstairs: spare | landing | bedroom | bathroom.
import * as THREE from 'three';
import { std, put, tbox, rbox, cyl, phMat, windowAt, door, foliage, white, Y0, EAVE } from './street.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const FL0 = 0.18, CEIL0 = 2.75, FL1 = 3.0, CEIL1 = 5.6, BACK = -4.2, FRONT = -0.25;   // floor/ceiling heights, room depth
export const X = { L0: -7.0, hall: -3.6, kit: -0.6, gar: 2.25, R1: 5.6 };                   // partition walls (x)
export const STAIR = { x0: -0.7, go: 0.2, rise: (FL1 - FL0) / 13, n: 13, z0: -4.2, z1: -3.3 };  // bottom riser at x0, climbing toward -x
STAIR.xTop = STAIR.x0 - STAIR.go * (STAIR.n - 1);                                              // -3.1: the last riser, the landing beyond
export const BED_DOOR = { x: X.kit, z0: -1.55, z1: -0.7 };                                     // bedroom door in the landing/bedroom wall
// height of the floor under (x, z) on a floor (0 = ground, 1 = up), world y
export function floorY(x, z, floor) {
  if (floor === 1) return Y0 + FL1;
  if (z > STAIR.z0 && z < STAIR.z1 + 0.05 && x < STAIR.x0 && x > STAIR.xTop - 0.4) {
    const i = Math.min(STAIR.n, Math.ceil((STAIR.x0 - x) / STAIR.go)); return Y0 + FL0 + STAIR.rise * i;
  }
  return Y0 + FL0;
}
export const toWorld = (x, y, z) => V(x, y + Y0, z);

// a wall slab (front face at z, thickness t toward -z) over [x0,x1] x [y0,y1] with rectangular holes [hx0,hx1,hy0,hy1]
function holedWall(parent, mat, m, x0, x1, y0, y1, z, t, holes) {
  const xs = [...new Set([x0, x1, ...holes.flatMap((h) => [h[0], h[1]])])].filter((v) => v >= x0 && v <= x1).sort((a, b) => a - b);
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], b = xs[i + 1], mid = (a + b) / 2;
    const cut = holes.filter((h) => h[0] <= mid && h[1] >= mid).map((h) => [h[2], h[3]]).sort((p, q) => p[0] - q[0]);
    let y = y0;
    for (const [h0, h1] of [...cut, [y1, y1]]) { if (h0 > y + 1e-3) tbox(b - a, h0 - y, t, mat, m, parent, mid, (y + h0) / 2, z - t / 2); y = Math.max(y, h1); }
  }
}

// ------------------------------------------------------------ the alarm clock face (red LED digits), redrawn when the minute changes
function clockFace() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 112; const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; let shown = '';
  const draw = (txt) => {
    if (txt === shown) return; shown = txt;
    g.fillStyle = '#050303'; g.fillRect(0, 0, 256, 112);
    g.font = '700 86px "DSEG7 Classic", "Courier New", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(255,40,30,0.12)'; g.fillText('8:88', 128, 60);                          // the unlit segments
    g.shadowColor = 'rgba(255,40,20,0.9)'; g.shadowBlur = 14; g.fillStyle = '#ff3a26'; g.fillText(txt, 128, 60); g.shadowBlur = 0;
    tex.needsUpdate = true;
  };
  draw('3:07'); return { tex, draw };
}

export function buildHouse(H) {
  const T = {};                                         // things the Short moves
  const facade = new THREE.Group(); H.add(facade); T.facade = facade;
  const stucco = phMat('white_stucco', { color: '#f2ece1' }), concrete = phMat('brushed_concrete', { color: '#d8d6d0' });
  const paint = (col) => { const m = phMat('grey_plaster', { color: col, ns: 0.18 }); m.map = null; m.roughness = 0.92; m.roughnessMap = null; return m; };
  const section = std({ color: '#2a2826', roughness: 0.9 });               // cut faces of slabs and walls (the dollhouse outline)
  const lam = phMat('laminate_floor_02', { color: '#e8dccb' }), tiles = phMat('floor_tiles_06', { color: '#d9d6cf' }), wtile = phMat('long_white_tiles', { color: '#f4f4f1', ns: 0.6 });
  const oak = phMat('kitchen_wood', { color: '#d8b48a' });
  const magnolia = paint('#e9dfca'), sage = paint('#b9c1ab'), blueW = paint('#9fb1bf'), lounge = paint('#d9cdb6'), ceil = paint('#f4f1ea');
  const garM = std({ color: '#3b3a38', roughness: 0.95 });

  // ---------------------------------------------------------- front wall (lifts away), plinth, porch, windows, door, garage door
  const top = EAVE + 0.25, holes = [
    [-2.875, -1.925, FL0, FL0 + 2.1],                                       // front door
    [-6.1, -4.3, 0.9, 2.4], [0.2, 1.4, 0.9, 2.4],                           // lounge, kitchen
    [-6.0, -4.4, 3.75, 5.1], [-2.6, -1.6, 3.75, 5.1], [0.1, 1.5, 3.75, 5.1], [3.1, 4.1, 3.75, 5.1],   // spare, landing, bedroom, bathroom
    [2.25, 4.95, 0.0, 2.25],                                                // garage door
  ];
  holedWall(facade, stucco, 2.0, X.L0, X.R1, 0, CEIL1 + 0.25, 0, 0.25, holes);
  const facadeTop = new THREE.Group(); H.add(facadeTop); T.facadeTop = facadeTop;    // above the upstairs ceiling: stays (hides the loft)
  tbox(X.R1 - X.L0, top - CEIL1 - 0.25, 0.25, stucco, 2.0, facadeTop, (X.L0 + X.R1) / 2, (CEIL1 + 0.25 + top) / 2, -0.125);
  tbox(X.R1 - X.L0 + 0.04, 0.45, 0.3, concrete, 1, facade, (X.L0 + X.R1) / 2, 0.225, -0.13);            // plinth
  tbox(X.R1 - X.L0 + 0.06, 0.08, 0.1, std({ color: '#e9e5dd' }), 1, facade, (X.L0 + X.R1) / 2, 3.15, 0.04);   // floor band
  T.frontDoor = door(facade, -2.4, FL0, 0.02);
  tbox(1.5, 0.18, 0.7, concrete, 1, H, -2.4, 0.09, 0.35); tbox(1.7, 0.09, 1.1, concrete, 1, H, -2.4, -0.04, 0.5);
  rbox(1.7, 0.08, 1.0, 0.02, white, facade, -2.4, 2.55, 0.5);
  rbox(0.32, 0.22, 0.02, 0.01, std({ color: '#222', roughness: 0.4 }), facade, -1.5, 1.85, 0.02);
  rbox(0.8, 0.02, 0.5, 0.01, std({ color: '#6b5236', roughness: 1 }), H, -2.4, 0.19, 0.55);
  for (const [x, w] of [[-5.2, 2.2], [0.8, 1.4]]) foliage(facade, V(x, 0.45, 0.55), V(w / 2, 0.45, 0.45), Math.round(w * 700), 10, 0.24);
  T.win = {};
  for (const [k, x, y, w, h, o] of [['lounge', -5.2, 0.9, 1.8, 1.5, { transom: true, curtain: '#cbbfae' }], ['kitchen', 0.8, 0.9, 1.2, 1.5, { open: true }],
    ['spare', -5.2, 3.75, 1.6, 1.35, { curtain: '#d8cdbd' }], ['landing', -2.1, 3.75, 1.0, 1.35, { open: true }], ['bedroom', 0.8, 3.75, 1.4, 1.35, { open: true }],
    ['bath', 3.6, 3.75, 1.0, 1.35, { open: true, glass: new THREE.MeshPhysicalMaterial({ color: '#dfe6ea', roughness: 0.55, transmission: 0, transparent: true, opacity: 0.82 }) }]])
    T.win[k] = windowAt(facade, x, y, 0.02, w, h, o);
  { const gx = 3.6, gw = 2.7, gh = 2.25, gm = std({ color: '#e9e8e4', roughness: 0.38, metalness: 0.1 });
    for (let i = 0; i < 4; i++) { const ph = gh / 4; rbox(gw - 0.02, ph - 0.02, 0.05, 0.012, gm, facade, gx, ph * i + ph / 2, 0.03);
      for (let k = 0; k < 4; k++) rbox(gw / 4 - 0.12, ph - 0.16, 0.012, 0.004, gm, facade, gx - gw / 2 + gw / 8 + k * gw / 4, ph * i + ph / 2, 0.058); }
    for (const sx of [-1, 1]) tbox(0.1, gh + 0.1, 0.1, white, 1, facade, gx + sx * (gw / 2 + 0.05), gh / 2, 0.05);
    tbox(gw + 0.3, 0.1, 0.1, white, 1, facade, gx, gh + 0.05, 0.05); }

  // ---------------------------------------------------------- shell: side + back walls, slabs, partitions (with cut faces)
  const I = new THREE.Group(); H.add(I); T.interior = I;
  for (const x of [X.L0 + 0.125, X.R1 - 0.125]) tbox(0.25, top, 9.0, stucco, 2, I, x, top / 2, -4.5);
  tbox(X.R1 - X.L0, top, 0.25, stucco, 2, I, (X.L0 + X.R1) / 2, top / 2, -9.0 + 0.125);
  // slabs: ground floor, first floor (stairwell hole over the stairs), upstairs ceiling
  tbox(X.R1 - X.L0, FL0, FRONT - BACK, std({ color: '#3a3835' }), 1, I, (X.L0 + X.R1) / 2, FL0 / 2, (BACK + FRONT) / 2);   // slabs stop behind the front wall (no z-fight)
  { const y0 = CEIL0, t = FL1 - CEIL0, zc = (BACK + FRONT) / 2, d = FRONT - BACK;
    tbox(STAIR.xTop - X.L0, t, d, section, 1, I, (X.L0 + STAIR.xTop) / 2, y0 + t / 2, zc);                  // left of the hole
    tbox(X.R1 - STAIR.x0, t, d, section, 1, I, (STAIR.x0 + X.R1) / 2, y0 + t / 2, zc);                     // right of it
    tbox(STAIR.x0 - STAIR.xTop, t, FRONT - STAIR.z1, section, 1, I, (STAIR.x0 + STAIR.xTop) / 2, y0 + t / 2, (STAIR.z1 + FRONT) / 2);   // in front of it
  }
  tbox(X.R1 - X.L0, 0.25, FRONT - BACK, section, 1, I, (X.L0 + X.R1) / 2, CEIL1 + 0.125, (BACK + FRONT) / 2);
  // floors (finishes) and ceilings
  const floorAt = (x0, x1, y, mat, m = 1.2, z0 = BACK, z1 = 0) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / m, uv.getY(i) * (z1 - z0) / m);
    const f = put(new THREE.Mesh(g, mat), I, (x0 + x1) / 2, y + 0.002, (z0 + z1) / 2); f.castShadow = false; return f; };
  floorAt(X.L0, X.hall, FL0, lam); floorAt(X.hall, X.kit, FL0, lam); floorAt(X.kit, X.gar, FL0, tiles, 0.9); floorAt(X.gar, X.R1, FL0 - 0.1, std({ color: '#55534f', roughness: 1 }));
  floorAt(X.L0, STAIR.xTop, FL1, lam); floorAt(STAIR.xTop, STAIR.x0, FL1, lam, 1.2, STAIR.z1, 0); floorAt(STAIR.x0, X.gar, FL1, lam); floorAt(X.gar, X.R1, FL1, wtile, 0.6);
  for (const [y, x0, x1, z0, z1] of [[CEIL0, X.L0, STAIR.xTop, BACK, 0], [CEIL0, STAIR.x0, X.R1, BACK, 0], [CEIL0, STAIR.xTop, STAIR.x0, STAIR.z1, 0], [CEIL1, X.L0, X.R1, BACK, 0]]) {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(Math.PI / 2);
    put(new THREE.Mesh(g, ceil), I, (x0 + x1) / 2, y - 0.002, (z0 + z1) / 2).castShadow = false; }
  // back walls of the rooms (painted per room), partitions with door holes, a dark section strip on every cut edge
  const roomBack = [[X.L0, X.hall, 0, lounge], [X.hall, X.kit, 0, magnolia], [X.kit, X.gar, 0, sage], [X.gar, X.R1, 0, garM],
    [X.L0, X.hall, 1, lounge], [X.hall, X.kit, 1, magnolia], [X.kit, X.gar, 1, blueW], [X.gar, X.R1, 1, wtile]];
  for (const [x0, x1, f, m] of roomBack) { const y0 = f ? FL1 : FL0, y1 = f ? CEIL1 : CEIL0; tbox(x1 - x0, y1 - y0, 0.12, m, m === wtile ? 0.6 : 2, I, (x0 + x1) / 2, (y0 + y1) / 2, BACK - 0.06); }
  const part = (x, f, mL, mR, hole) => {             // a partition at x, painted per side, door hole [z0, z1, h]
    const y0 = f ? FL1 : FL0, y1 = f ? CEIL1 : CEIL0, t = 0.1;
    const segs = hole ? [[BACK, hole[0], y0, y1], [hole[1], FRONT, y0, y1], [hole[0], hole[1], y0 + hole[2], y1]] : [[BACK, FRONT, y0, y1]];
    for (const [z0, z1, a, b] of segs) { if (z1 - z0 < 1e-3) continue;
      const g = new THREE.Group(); g.position.set(x, (a + b) / 2, (z0 + z1) / 2); I.add(g);
      tbox(t / 2, b - a, z1 - z0, mL, 2, g, -t / 4, 0, 0); tbox(t / 2, b - a, z1 - z0, mR, mR === wtile ? 0.6 : 2, g, t / 4, 0, 0); }
    tbox(t + 0.01, y1 - y0, 0.02, section, 1, I, x, (y0 + y1) / 2, FRONT + 0.0);          // the cut edge, flush with the wall's inner face
  };
  part(X.hall, 0, lounge, magnolia, [-1.5, -0.6, 2.05]); part(X.kit, 0, magnolia, sage, [-2.95, -2.1, 2.05]); part(X.gar, 0, sage, garM, null);
  part(X.hall, 1, lounge, magnolia, [-1.5, -0.6, 2.05]); part(X.kit, 1, magnolia, blueW, [BED_DOOR.z0, BED_DOOR.z1, 2.05]); part(X.gar, 1, blueW, wtile, [-1.5, -0.7, 2.05]);   // en-suite door
  // the front edge of each slab, dark (the dollhouse "cut")
  for (const [y, t] of [[0, FL0], [CEIL0, FL1 - CEIL0], [CEIL1, 0.25]]) tbox(X.R1 - X.L0, t, 0.02, section, 1, I, (X.L0 + X.R1) / 2, y + t / 2, FRONT + 0.005);
  // skirting boards
  const skirt = std({ color: '#f1eee6', roughness: 0.5 });
  for (const [x0, x1, f] of [[X.hall, X.kit, 0], [X.kit, X.gar, 0], [X.hall, X.kit, 1], [X.kit, X.gar, 1]]) tbox(x1 - x0, 0.1, 0.018, skirt, 1, I, (x0 + x1) / 2, (f ? FL1 : FL0) + 0.05, BACK + 0.009);
  // window reveals inside (a deep white sill) for the open windows
  for (const [x, y, w] of [[0.8, 0.9, 1.2], [-2.1, 3.75, 1.0], [0.8, 3.75, 1.4], [3.6, 3.75, 1.0]]) rbox(w + 0.2, 0.04, 0.3, 0.01, skirt, facade, x, y - 0.02, -0.3);   // part of the front wall: lifts away with it

  // ---------------------------------------------------------- stairs (hall), cupboard under, banister, upstairs balustrade
  { const s = STAIR, treadM = std({ color: '#cbb89b', roughness: 0.55 }), riserM = std({ color: '#f2efe8', roughness: 0.6 }), d = s.z1 - s.z0;
    for (let i = 0; i < s.n - 1; i++) {
      const x1 = s.x0 - s.go * i, x0 = x1 - s.go, y = FL0 + s.rise * (i + 1);
      tbox(s.go, y - FL0, d, riserM, 1, I, (x0 + x1) / 2, (FL0 + y) / 2, (s.z0 + s.z1) / 2);
      rbox(s.go + 0.03, 0.03, d + 0.02, 0.008, treadM, I, (x0 + x1) / 2 + 0.015, y - 0.012, (s.z0 + s.z1) / 2 + 0.01);
    }
    // the cupboard under the stairs: its front panel + a little door
    const cup = std({ color: '#ece7dc', roughness: 0.6 });
    const sh = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(s.x0 - s.xTop, 0), new THREE.Vector2(0, FL1 - FL0 - 0.02)]);
    const sg = new THREE.ShapeGeometry(sh); const pm = put(new THREE.Mesh(sg, cup), I, s.xTop, FL0, s.z1 + 0.012, 0, 0, 0); pm.scale.x = 1; void pm;
    const cd = rbox(0.62, 1.05, 0.03, 0.01, std({ color: '#e2dccf', roughness: 0.5 }), I, -2.05, FL0 + 0.6, s.z1 + 0.025); void cd;
    cyl(0.018, 0.018, 0.03, std({ color: '#b89a52', metalness: 1, roughness: 0.3 }), I, -2.3, FL0 + 0.62, s.z1 + 0.05, Math.PI / 2, 0, 0);
    // banister: newel posts, a sloped handrail, spindles on the open side (z1)
    const wood = std({ color: '#f5f2ea', roughness: 0.45 }), rail = std({ color: '#7a5636', roughness: 0.4 });
    const zR = s.z1 + 0.04;
    rbox(0.09, 1.05, 0.09, 0.012, wood, I, s.x0 + 0.06, FL0 + 0.52, zR);
    const xA = s.x0 + 0.06, yA = FL0 + 0.95, xB = s.xTop - 0.02, yB = FL1 + 0.9, L = Math.hypot(xA - xB, yA - yB);
    const hr = rbox(L, 0.06, 0.07, 0.015, rail, I, (xA + xB) / 2, (yA + yB) / 2, zR); hr.rotation.z = Math.atan2(yA - yB, xA - xB);
    for (let i = 0; i < 2 * (s.n - 1); i++) { const x = s.x0 - 0.05 - i * s.go / 2, yb = FL0 + s.rise * (Math.floor(i / 2) + 1), yt = yA + (yB - yA) * ((xA - x) / (xA - xB));
      if (yt - yb > 0.1) tbox(0.028, yt - yb, 0.028, wood, 1, I, x, (yb + yt) / 2, zR); }
    // upstairs balustrade along the stairwell's front edge
    rbox(0.09, 1.0, 0.09, 0.012, wood, I, s.xTop - 0.02, FL1 + 0.5, zR); rbox(0.09, 1.0, 0.09, 0.012, wood, I, s.x0 + 0.06, FL1 + 0.5, zR);
    rbox(s.x0 - s.xTop + 0.1, 0.06, 0.07, 0.015, rail, I, (s.x0 + s.xTop) / 2 + 0.02, FL1 + 0.92, zR);
    for (let x = s.xTop + 0.1; x < s.x0; x += 0.11) tbox(0.028, 0.88, 0.028, wood, 1, I, x, FL1 + 0.46, zR);
    // a runner carpet up the treads
    const runner = std({ color: '#5d3f3a', roughness: 1 });
    for (let i = 0; i < s.n - 1; i++) { const x1 = s.x0 - s.go * i, y = FL0 + s.rise * (i + 1); tbox(s.go * 0.98, 0.006, 0.55, runner, 1, I, x1 - s.go / 2, y + 0.004, (s.z0 + s.z1) / 2); }
  }

  // ---------------------------------------------------------- HALL: radiator, coats, console table with keys
  { const rad = std({ color: '#f4f2ec', roughness: 0.35 });
    for (let i = 0; i < 12; i++) rbox(0.05, 0.55, 0.06, 0.02, rad, I, -3.45 + 0.0, FL0 + 0.45, -0.7 - i * 0.065, 0, 0, 0);
    const pegs = std({ color: '#2b2b2b', roughness: 0.4, metalness: 0.6 });
    for (let i = 0; i < 3; i++) cyl(0.012, 0.012, 0.07, pegs, I, -3.52, FL0 + 1.7, -1.6 - i * 0.22, 0, 0, Math.PI / 2);
    for (const [z, col] of [[-1.6, '#3c4a5c'], [-1.82, '#7a6a52']]) rbox(0.12, 0.85, 0.32, 0.05, std({ color: col, roughness: 0.95 }), I, -3.46, FL0 + 1.28, z);   // coats
    rbox(0.32, 0.03, 0.9, 0.01, oak, I, -0.82, FL0 + 0.82, -1.3); for (const z of [-0.9, -1.7]) tbox(0.03, 0.8, 0.03, oak, 1, I, -0.82, FL0 + 0.41, z);
    cyl(0.09, 0.06, 0.05, std({ color: '#3d5f6e', roughness: 0.3 }), I, -0.82, FL0 + 0.86, -1.2);   // key bowl
  }

  // ---------------------------------------------------------- KITCHEN: units, worktop, tiles, fridge, table
  { const unitM = std({ color: '#7f8d78', roughness: 0.5 }), hand = std({ color: '#c9c3b5', metalness: 0.9, roughness: 0.3 });
    const x0 = X.kit + 0.05, x1 = 1.45, zb = BACK + 0.6;
    tbox(x1 - x0, 0.1, 0.55, std({ color: '#1e1e1e' }), 1, I, (x0 + x1) / 2, FL0 + 0.05, BACK + 0.3);          // plinth
    for (let x = x0; x < x1 - 0.01; x += 0.5) { rbox(0.49, 0.74, 0.03, 0.005, unitM, I, x + 0.25, FL0 + 0.48, zb + 0.015);
      tbox(0.16, 0.012, 0.02, hand, 1, I, x + 0.25, FL0 + 0.8, zb + 0.04); }
    tbox(x1 - x0, 0.76, 0.56, unitM, 1, I, (x0 + x1) / 2, FL0 + 0.48, BACK + 0.29);
    rbox(x1 - x0 + 0.02, 0.04, 0.64, 0.006, oak, I, (x0 + x1) / 2, FL0 + 0.88, BACK + 0.32);                     // worktop
    tbox(x1 - x0, 0.6, 0.012, wtile, 0.6, I, (x0 + x1) / 2, FL0 + 1.2, BACK + 0.007);                          // splashback
    for (let x = x0; x < x1 - 0.01; x += 0.5) { rbox(0.49, 0.7, 0.34, 0.006, unitM, I, x + 0.25, FL0 + 1.85, BACK + 0.17); tbox(0.012, 0.14, 0.02, hand, 1, I, x + 0.43, FL0 + 1.62, BACK + 0.35); }
    // sink, tap, kettle, toaster, fruit bowl, a knife block
    const steel = std({ color: '#c7c9cc', metalness: 1, roughness: 0.25 });
    tbox(0.5, 0.02, 0.4, std({ color: '#3a3c3e', metalness: 0.9, roughness: 0.35 }), 1, I, 0.3, FL0 + 0.905, BACK + 0.32);
    cyl(0.015, 0.015, 0.3, steel, I, 0.3, FL0 + 1.05, BACK + 0.1); cyl(0.012, 0.012, 0.18, steel, I, 0.3, FL0 + 1.19, BACK + 0.18, Math.PI / 2, 0, 0);
    { const k = new THREE.Group(); I.add(k); k.position.set(-0.25, FL0 + 0.9, BACK + 0.32);
      put(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.22, 24), std({ color: '#e8e6e0', roughness: 0.25 })), k, 0, 0.11, 0);
      put(new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 8, 16, Math.PI), std({ color: '#222' })), k, -0.09, 0.14, 0, 0, Math.PI / 2, Math.PI / 2); }
    rbox(0.28, 0.18, 0.16, 0.03, steel, I, 0.95, FL0 + 0.99, BACK + 0.3);
    cyl(0.14, 0.09, 0.07, std({ color: '#e5ddcf', roughness: 0.4 }), I, 1.25, FL0 + 0.935, BACK + 0.35);
    for (const [dx, col] of [[0, '#d63a2a'], [0.06, '#e9c23a'], [-0.05, '#6aa23a']]) put(new THREE.Mesh(new THREE.SphereGeometry(0.04, 14, 10), std({ color: col, roughness: 0.4 })), I, 1.25 + dx, FL0 + 1.0, BACK + 0.35 + dx * 0.5);
    // the fridge-freezer (back right corner), its door hinged on the right, a light inside
    const fx0 = 1.52, fx1 = 2.17, fz = BACK + 0.66, fh = 1.86, fM = std({ color: '#e9eaec', roughness: 0.3, metalness: 0.15 });
    const shellG = new THREE.Group(); I.add(shellG);
    tbox(fx1 - fx0, fh, 0.04, fM, 1, shellG, (fx0 + fx1) / 2, FL0 + fh / 2, BACK + 0.02);
    for (const x of [fx0 + 0.02, fx1 - 0.02]) tbox(0.04, fh, 0.62, fM, 1, shellG, x, FL0 + fh / 2, BACK + 0.33);
    tbox(fx1 - fx0, 0.04, 0.62, fM, 1, shellG, (fx0 + fx1) / 2, FL0 + fh - 0.02, BACK + 0.33); tbox(fx1 - fx0, 0.06, 0.62, fM, 1, shellG, (fx0 + fx1) / 2, FL0 + 0.03, BACK + 0.33);
    const inside = std({ color: '#f6f8f8', roughness: 0.5, emissive: '#e8f2ff', emissiveIntensity: 0 }); T.fridgeInside = inside;
    tbox(fx1 - fx0 - 0.08, fh - 0.1, 0.01, inside, 1, shellG, (fx0 + fx1) / 2, FL0 + fh / 2, BACK + 0.05);
    tbox(fx1 - fx0 - 0.08, 0.02, 0.56, std({ color: '#e0e6ea', roughness: 0.2, transparent: true, opacity: 0.7 }), 1, shellG, (fx0 + fx1) / 2, FL0 + 1.15, BACK + 0.33);
    tbox(fx1 - fx0 - 0.08, 0.02, 0.56, std({ color: '#e0e6ea', roughness: 0.2, transparent: true, opacity: 0.7 }), 1, shellG, (fx0 + fx1) / 2, FL0 + 1.5, BACK + 0.33);
    tbox(fx1 - fx0, 0.03, 0.6, fM, 1, shellG, (fx0 + fx1) / 2, FL0 + 0.75, BACK + 0.33);             // freezer divider
    // food: milk, a jar, the ham (a pack he eats from), a cake tin
    cyl(0.045, 0.045, 0.2, std({ color: '#f7f7f4', roughness: 0.3 }), shellG, 1.66, FL0 + 1.27, BACK + 0.42);
    cyl(0.038, 0.035, 0.11, std({ color: '#c74a2a', roughness: 0.3 }), shellG, 1.78, FL0 + 1.22, BACK + 0.3);
    T.hamPack = rbox(0.2, 0.025, 0.14, 0.008, std({ color: '#f0a7a0', roughness: 0.35 }), shellG, 1.95, FL0 + 1.18, BACK + 0.45);
    rbox(0.22, 0.14, 0.2, 0.02, std({ color: '#3d5f8e', roughness: 0.4 }), shellG, 1.85, FL0 + 1.58, BACK + 0.3);
    const lamp = new THREE.PointLight('#e9f1ff', 0, 3.2, 1.6); lamp.position.set((fx0 + fx1) / 2, FL0 + 1.6, BACK + 0.4); I.add(lamp); T.fridgeLight = lamp;
    const doorPivot = new THREE.Group(); doorPivot.position.set(fx1, FL0, fz); I.add(doorPivot); T.fridgeDoor = doorPivot;
    rbox(fx1 - fx0, fh - 0.02, 0.06, 0.02, fM, doorPivot, -(fx1 - fx0) / 2, fh / 2, 0.03);
    tbox(0.025, 0.5, 0.03, hand, 1, doorPivot, -(fx1 - fx0) + 0.05, 1.05, 0.075);
    for (const [px, py, col] of [[-0.45, 1.5, '#e7c33a'], [-0.2, 1.62, '#4a8fd6'], [-0.33, 1.3, '#e05a4a']]) rbox(0.07, 0.05, 0.012, 0.01, std({ color: col, roughness: 0.4 }), doorPivot, px, py, 0.065);   // magnets
    // a little table and two chairs; a pendant shade
    rbox(0.8, 0.035, 0.8, 0.01, oak, I, 0.55, FL0 + 0.74, -1.7); for (const [dx, dz] of [[-0.34, -0.34], [0.34, -0.34], [-0.34, 0.34], [0.34, 0.34]]) tbox(0.04, 0.72, 0.04, oak, 1, I, 0.55 + dx, FL0 + 0.36, -1.7 + dz);
  }

  // ---------------------------------------------------------- LANDING: the dad photo, a plant, a nightlight
  { const frame = std({ color: '#2a2420', roughness: 0.5 });
    const ph = new THREE.Group(); ph.position.set(-1.95, FL1 + 1.55, BACK + 0.03); I.add(ph); T.photo = ph;
    rbox(0.52, 0.66, 0.035, 0.008, frame, ph, 0, 0, 0.0175);
    tbox(0.44, 0.58, 0.004, std({ color: '#f4efe4', roughness: 0.6 }), 1, ph, 0, 0, 0.036);           // mount
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.46), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35 })); pic.position.z = 0.0385; ph.add(pic); T.photoPic = pic;
    const glassP = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.58), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transparent: true, opacity: 0.12, depthWrite: false })); glassP.position.z = 0.04; ph.add(glassP);
    cyl(0.12, 0.09, 0.22, std({ color: '#d8d2c4', roughness: 0.6 }), I, -3.3, FL1 + 0.11, -0.6);
    foliage(I, V(-3.3, FL1 + 0.5, -0.6), V(0.22, 0.3, 0.22), 160, 0, 0.16);
  }

  // ---------------------------------------------------------- BEDROOM: bed, bedside table + clock, wardrobe, chair, curtains, rug
  { const bedX0 = 0.15, bedX1 = 2.2, bz0 = -3.55, bz1 = -2.1, by = FL1;
    const frameM = std({ color: '#5b4636', roughness: 0.6 }), sheet = std({ color: '#eae7e0', roughness: 0.9 });
    const duvetM = phMat('fabric_pattern_07', { color: '#b8c3cf', ns: 0.4 });
    rbox(bedX1 - bedX0, 0.3, bz1 - bz0, 0.02, frameM, I, (bedX0 + bedX1) / 2, by + 0.2, (bz0 + bz1) / 2);
    rbox(0.08, 1.05, bz1 - bz0 + 0.08, 0.02, frameM, I, bedX1 + 0.02, by + 0.53, (bz0 + bz1) / 2);   // headboard
    rbox(bedX1 - bedX0 - 0.04, 0.2, bz1 - bz0 - 0.04, 0.06, sheet, I, (bedX0 + bedX1) / 2, by + 0.45, (bz0 + bz1) / 2);   // mattress
    for (const z of [bz0 + 0.37, bz1 - 0.37]) rbox(0.42, 0.13, 0.62, 0.06, sheet, I, bedX1 - 0.28, by + 0.6, z);         // pillows
    // the duvet: a soft slab over the bottom 70 % of the bed, a turned-down top edge; its shape is set per shot (bump where his body is)
    const dg = new THREE.BoxGeometry(1.5, 0.12, bz1 - bz0 + 0.12, 30, 2, 16), dp = dg.attributes.position; dg.userData.base = dp.array.slice();
    const duvet = put(new THREE.Mesh(dg, duvetM), I, bedX0 + 0.72, by + 0.6, (bz0 + bz1) / 2); T.duvet = duvet;
    T.duvetShape = (bodyLine) => {            // bodyLine(xLocal, zLocal) -> extra height (metres)
      const b = dg.userData.base; for (let i = 0; i < dp.count; i++) { const x = b[i * 3], y = b[i * 3 + 1], z = b[i * 3 + 2];
        const edge = Math.min(1, (0.75 - Math.abs(z) / ((bz1 - bz0 + 0.12) / 2) * 0.75) * 6);
        const drape = Math.abs(z) > (bz1 - bz0) / 2 ? -0.22 * Math.min(1, (Math.abs(z) - (bz1 - bz0) / 2) / 0.06) : 0;
        dp.setXYZ(i, x, y + (y > 0 ? bodyLine(x, z) * edge : 0) + drape, z); }
      dp.needsUpdate = true; dg.computeVertexNormals(); };
    T.duvetShape(() => 0);
    T.bed = { x0: bedX0, x1: bedX1, z0: bz0, z1: bz1, top: by + 0.55, duvetX: bedX0 + 0.72 };
    // bedside table (front side of the bed) with the clock, a lamp, a glass of water; the phone sits here at first
    const nt = new THREE.Group(); nt.position.set(1.95, by, -1.72); I.add(nt);
    rbox(0.45, 0.55, 0.4, 0.015, std({ color: '#efe9de', roughness: 0.55 }), nt, 0, 0.275, 0);
    tbox(0.012, 0.012, 0.12, std({ color: '#b39a62', metalness: 1, roughness: 0.3 }), 1, nt, -0.23, 0.42, 0);
    const clk = clockFace(); T.clock = clk;
    const cb = new THREE.Group(); cb.position.set(-0.08, 0.6, 0.05); cb.rotation.y = -Math.PI / 2 - 0.35; nt.add(cb);
    rbox(0.16, 0.08, 0.07, 0.015, std({ color: '#1a1a1c', roughness: 0.4 }), cb, 0, 0, 0);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.057), new THREE.MeshBasicMaterial({ map: clk.tex, toneMapped: false })); face.position.z = 0.036; cb.add(face);
    const cl = new THREE.PointLight('#ff3020', 0.06, 0.9, 2); cl.position.set(0, 0, 0.12); cb.add(cl);
    cyl(0.03, 0.032, 0.1, std({ color: '#e6eef2', roughness: 0.05, transparent: true, opacity: 0.4 }), nt, 0.12, 0.6, -0.1);
    cyl(0.05, 0.07, 0.2, std({ color: '#ded4c2', roughness: 0.7 }), nt, 0.08, 0.65, 0.12); cyl(0.12, 0.14, 0.15, std({ color: '#f2ead8', roughness: 0.9 }), nt, 0.08, 0.82, 0.12);
    T.nightstand = nt;
    // wardrobe on the back wall, a chair with clothes, a rug, curtains at the window
    rbox(1.1, 2.1, 0.6, 0.01, std({ color: '#e7e1d5', roughness: 0.5 }), I, -0.0, FL1 + 1.05, BACK + 0.31);
    tbox(0.006, 2.0, 0.01, std({ color: '#b8b0a2' }), 1, I, -0.0, FL1 + 1.05, BACK + 0.62);
    for (const x of [-0.06, 0.06]) tbox(0.015, 0.25, 0.02, std({ color: '#b39a62', metalness: 1, roughness: 0.3 }), 1, I, x, FL1 + 1.1, BACK + 0.63);
    rbox(1.6, 0.012, 1.1, 0.005, std({ color: '#8c6f5a', roughness: 1 }), I, 0.6, FL1 + 0.008, -1.3);
    for (const sx of [-1, 1]) { const c = rbox(0.38, 1.6, 0.05, 0.02, std({ color: '#3d4a63', roughness: 0.95 }), facade, 0.8 + sx * 0.82, FL1 + 1.75, -0.33); void c; }
    T.bedroom = { cx: 0.8 };
  }

  // ---------------------------------------------------------- BATHROOM (over the garage): mirror cabinet on the back wall, sink, bath, towel
  { const ceramic = std({ color: '#f7f7f5', roughness: 0.15 }), chrome = std({ color: '#dfe2e6', metalness: 1, roughness: 0.12 });
    const mx = 3.0;
    rbox(0.6, 0.18, 0.45, 0.06, ceramic, I, mx, FL1 + 0.82, BACK + 0.25); cyl(0.07, 0.09, 0.72, ceramic, I, mx, FL1 + 0.37, BACK + 0.2);
    cyl(0.012, 0.012, 0.16, chrome, I, mx, FL1 + 0.98, BACK + 0.07); cyl(0.01, 0.01, 0.12, chrome, I, mx, FL1 + 1.06, BACK + 0.12, Math.PI / 2, 0, 0);
    rbox(0.62, 0.78, 0.13, 0.01, std({ color: '#f1f1ee', roughness: 0.4 }), I, mx, FL1 + 1.62, BACK + 0.065);
    const mir = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.72), new THREE.MeshStandardMaterial({ color: '#cfd6dc', metalness: 1, roughness: 0.04 })); mir.position.set(mx, FL1 + 1.62, BACK + 0.132); I.add(mir); T.mirror = mir;
    rbox(1.7, 0.56, 0.75, 0.06, ceramic, I, X.R1 - 0.25 - 0.85, FL1 + 0.28, BACK + 0.38);    // bath along the back wall, right
    tbox(0.04, 0.04, 0.7, chrome, 1, I, X.gar + 0.12, FL1 + 1.15, -2.2); rbox(0.06, 0.6, 0.55, 0.03, std({ color: '#c5d3cf', roughness: 1 }), I, X.gar + 0.12, FL1 + 0.85, -2.2);   // towel rail + towel
    // the sheet-mask packet on the sink edge
    T.maskPack = rbox(0.12, 0.17, 0.008, 0.004, std({ color: '#f3d9e0', roughness: 0.4 }), I, mx + 0.24, FL1 + 0.92, BACK + 0.3, -1.2, 0.3, 0);
    T.bath = { mx, mirrorZ: BACK + 0.132, mirrorY: FL1 + 1.62 };
  }

  // ---------------------------------------------------------- LOUNGE / SPARE (barely seen): a sofa, a lamp; a bed and boxes upstairs
  { rbox(2.0, 0.45, 0.85, 0.08, std({ color: '#55606b', roughness: 0.95 }), I, -5.3, FL0 + 0.3, BACK + 0.5); rbox(2.0, 0.5, 0.2, 0.08, std({ color: '#4c5661', roughness: 0.95 }), I, -5.3, FL0 + 0.7, BACK + 0.15);
    rbox(1.2, 0.5, 2.0, 0.04, std({ color: '#d9d4c8', roughness: 0.9 }), I, -5.6, FL1 + 0.25, -2.6);
    for (let i = 0; i < 4; i++) rbox(0.45, 0.35, 0.4, 0.01, std({ color: '#b5926a', roughness: 0.9 }), I, -4.3, FL1 + 0.18 + i * 0.36, BACK + 0.4 + (i % 2) * 0.05);
  }
  // pendant shades in every room (lights off)
  for (const [x, f] of [[-2.1, 0], [0.8, 0], [-2.1, 1], [0.8, 1], [3.6, 1]]) { const y = f ? CEIL1 : CEIL0;
    cyl(0.006, 0.006, 0.35, std({ color: '#222' }), I, x, y - 0.17, -2.0); cyl(0.09, 0.2, 0.18, std({ color: '#ece6d8', roughness: 0.8, side: THREE.DoubleSide }), I, x, y - 0.42, -2.0); }

  // ---------------------------------------------------------- the bedroom door (hinged at its front edge, swings into the bedroom)
  { const d = BED_DOOR, w = d.z0 - d.z1, h = 2.03, m = std({ color: '#f3f1ea', roughness: 0.45 });
    const piv = new THREE.Group(); piv.position.set(d.x, FL1, d.z1); I.add(piv); T.bedDoor = piv;
    // closed: the leaf lies in the wall plane, from z1 back to z0 (local -z)
    rbox(0.04, h, -w, 0.008, m, piv, 0, h / 2, w / 2);
    for (const [y, hh] of [[0.45, 0.65], [1.35, 0.85]]) for (const sx of [-1, 1]) rbox(0.008, hh, -w * 0.7, 0.004, m, piv, sx * 0.022, y + 0.05, w / 2);
    const brass = std({ color: '#d4b06a', metalness: 0.55, roughness: 0.32 });
    const hnd = new THREE.Group(); hnd.position.set(0, 1.02, w + 0.07); piv.add(hnd); T.bedHandle = hnd;     // handle near the far (free) edge
    for (const sx of [-1, 1]) { cyl(0.025, 0.025, 0.012, brass, hnd, sx * 0.026, 0, 0, 0, 0, Math.PI / 2);
      const lever = rbox(0.022, 0.018, 0.12, 0.008, brass, hnd, sx * 0.05, 0, -0.05); void lever; }
    // frame / architrave on both sides
    for (const sx of [-1, 1]) { tbox(0.02, h + 0.07, 0.07, white, 1, I, d.x + sx * 0.06, FL1 + (h + 0.07) / 2, d.z0 - 0.035); tbox(0.02, h + 0.07, 0.07, white, 1, I, d.x + sx * 0.06, FL1 + (h + 0.07) / 2, d.z1 + 0.035);
      tbox(0.02, 0.07, -w + 0.14, white, 1, I, d.x + sx * 0.06, FL1 + h + 0.035, (d.z0 + d.z1) / 2); }
  }
  // fill the loft (behind the top strip) dark so no sky leaks through the roof gaps
  tbox(X.R1 - X.L0 - 0.5, EAVE - CEIL1, 8.5, std({ color: '#141312', roughness: 1 }), 1, I, (X.L0 + X.R1) / 2, CEIL1 + 0.25 + (EAVE - CEIL1) / 2, -4.6);
  return T;
}
