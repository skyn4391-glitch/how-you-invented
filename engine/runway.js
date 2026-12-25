// runway.js: the 50-second high-heels Short, "How you invented the high heel", told as a runway story: a rain-flooded
// market, a silk train that is ruined, failed prototypes, the rubber mat and the gold buckle, then the walk.
// Built on the shared engine (stage, moves, face, life, wardrobe). runway.html loads it; runway.json is the beat clock.
import * as T from 'three';
import { makeStage, V } from './stage.js';
import { makeMoves } from './moves.js';
import { face } from './face.js';
import { gesture } from './life.js';
import { dressTo } from './wardrobe.js';
import look from '../shorts/high-heels/look.js';

import beats from './runway-beats.js';
const S = await makeStage({ sun: [-0.48, 0.81, 0.52], grade: 'sunny' });
const M = makeMoves({ place: S.place });
const people = await S.castFrom(look);
for (const [role, P] of Object.entries(people)) dressTo(P, look.cast[role].outfit);
const cast = Object.values(people);

const group = (parent, x = 0, y = 0, z = 0) => { const g = new T.Group(); parent.add(g); g.position.set(x, y, z); return g; };
const mesh = (g, geo, c, x, y, z) => { const m = new T.Mesh(geo, c.isMaterial ? c : new T.MeshStandardMaterial({ color: c }));
  g.add(m); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
const box = (g, c, x, y, z, w, h, d) => mesh(g, new T.BoxGeometry(w, h, d), c, x, y, z);
const ball = (g, c, x, y, z, w, h, d) => { const m = mesh(g, new T.SphereGeometry(1, 24, 16), c, x, y, z); m.scale.set(w, h, d); return m; };
const gold = new T.MeshStandardMaterial({ color: 0xffbd43, metalness: 0.48, roughness: 0.2 });
const jade = 0x00896f, ink = 0x202338, red = 0xcf3453, cream = 0xffedca, wood = 0xa95c36;

// a flat sign with the LorrieEX mark, legible from the camera
function sign(g, text, y, z, w, bg = '#162e38') {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 224;
  const ctx = c.getContext('2d'); ctx.fillStyle = bg; ctx.fillRect(0, 0, 1024, 224);
  ctx.fillStyle = '#fff2c6'; ctx.textAlign = 'center'; ctx.font = 'bold 144px sans-serif'; ctx.fillText(text, 512, 162, 960);
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
  return mesh(g, new T.PlaneGeometry(w, w * 224 / 1024), new T.MeshBasicMaterial({ map }), 0, y, z);
}

// ---- the five places
const sets = {}, clocks = [];
for (const [id, color, floor] of [['room', 0xffb39e, 0xd99870], ['market', 0x83d5fa, 0x846559], ['bench', 0x79483d, 0x9d684d],
  ['shop', 0x388a88, 0xd09254], ['runway', 0x382354, 0xffd6b3]]) {
  const g = sets[id] = group(S.scene); box(g, floor, 0, -0.1, 0, 18, 0.2, 16); box(g, color, 0, 3, -3, 18, 6, 0.1);
  if (id === 'market') {
    for (const side of [-1, 1]) for (let j = 0; j < 3; j++) {
      const stall = group(g, side * 1.76, 0, 1 - j * 1.35); box(stall, wood, 0, 0.42, 0, 0.95, 0.84, 1.26);
      for (const z of [-0.58, 0.58]) box(stall, wood, 0, 1.5, z, 0.06, 1.55, 0.06);
      for (let k = 0; k < 7; k++) box(stall, k % 2 ? cream : red, 0, 2.2, k * 0.18 - 0.54, 1.55, 0.12, 0.18).rotation.z = side * 0.14;
      for (let k = 0; k < 20; k++) ball(stall, k % 3 ? 0xff8734 : 0x82c643, k % 4 * 0.18 - 0.27, 0.92, Math.floor(k / 4) * 0.2 - 0.4, 0.098, 0.098, 0.098);
    }
    box(g, 0xd1ac76, 0, 1.6, -2.7, 2.5, 3.2, 0.2); sign(g, 'NOON SHOW', 2.87, -2.56, 2);
  } else if (id === 'shop' || id === 'bench') {
    box(g, wood, 0, 0.74, 0, 2.3, 0.1, 1);
    for (const x of [-0.98, 0.98]) for (const z of [-0.4, 0.4]) box(g, ink, x, 0.345, z, 0.08, 0.69, 0.08);
    for (const y of [0.8, 1.45, 2.1]) { box(g, wood, 0, y, -2.55, 5, 0.065, 0.54);
      for (let j = 0; j < 9; j++) { const x = j * 0.52 - 2; ball(g, j % 2 ? cream : wood, x, y + 0.12, -2.5, 0.21, 0.09, 0.1); box(g, cream, x + 0.12, y + 0.2, -2.5, 0.12, 0.16, 0.16); } }
    sign(g, 'LorrieEX', 1.85, -2.19, 1.82);
    box(g, ink, -0.58, 2.45, -0.38, 0.018, 1.2, 0.018); ball(g, new T.MeshBasicMaterial({ color: 0xfff3a7 }), -0.58, 1.83, -0.38, 0.08, 0.1, 0.08);
    const lamp = new T.PointLight(0xffd291, 4, 3); lamp.position.set(-0.58, 1.74, -0.38); g.add(lamp);
  } else if (id === 'room') {
    for (let j = 0; j < 13; j++) { const x = j * 0.36 - 2.16; box(g, [jade, red, cream][j % 3], x, 1.26, -2.4, 0.3, 1.2, 0.3).rotation.z = 0.05 * Math.sin(j); }
    box(g, gold, 0, 1.94, -2.4, 5, 0.04, 0.04); sign(g, 'LorrieEX', 2.38, -2.5, 2);
    box(g, jade, 0.65, 0.19, 0.1, 0.55, 0.38, 0.42); box(g, ink, 0.65, 0.41, 0.1, 0.59, 0.06, 0.46);
    sign(g, 'LorrieEX', 0.41, 0.335, 0.35).position.x = 0.65;
  } else {
    box(g, 0xa7214b, 0, 0.14, 0, 2.2, 0.28, 5); sign(g, 'LorrieEX', 2.27, -2.5, 2.6, '#842246');
    for (let k = -5; k <= 5; k++) for (const s of [-1, 1]) ball(g, new T.MeshBasicMaterial({ color: 0xffeb99 }), s * 0.98, 0.31, k * 0.44, 0.04, 0.04, 0.04);
  }
  if (['room', 'market', 'runway'].includes(id)) {
    const clock = group(g, 0, 1.64, -1.55); ball(clock, ink, 0, 0, 0, 0.5, 0.5, 0.06); ball(clock, cream, 0, 0, 0.04, 0.46, 0.46, 0.04);
    for (let j = 0; j < 12; j++) { const tick = group(clock); tick.rotation.z = j * Math.PI / 6; box(tick, ink, 0, 0.395, 0.09, 0.02, 0.065, 0.01); }
    const hand = group(clock); box(hand, red, 0, 0.175, 0.12, 0.025, 0.36, 0.015); box(clock, ink, -0.01, 0.105, 0.101, 0.036, 0.23, 0.01);
    clocks.push([clock, hand]);
  }
}
ball(sets.market, new T.MeshStandardMaterial({ color: 0x5999b8, roughness: 0.16 }), 0, 0.006, 0, 0.88, 0.009, 0.77);
const rain = Array.from({ length: 105 }, (_, j) => box(sets.market, 0xbceaff, Math.sin(j * 32) * 1.35, 0, -0.8 + Math.cos(j * 51) * 1.25, 0.003, 0.074, 0.003));
const drops = Array.from({ length: 22 }, () => ball(sets.market, 0x8de0ff, 0, 0, 0, 0.017, 0.028, 0.017));
const print = group(sets.market); ball(print, 0x392321, 0, 0.019, 0, 0.068, 0.005, 0.098);
const silk = group(S.scene); for (let j = 0; j < 11; j++) ball(silk, cream, (j - 5) * 0.034, 0, 0, 0.031, 0.54, 0.066);

// ---- the shoe being built: a jade block heel, a sole and a gold buckle
const hero = group(S.scene), sole = group(hero), heel = group(hero), buckle = group(hero);
ball(sole, jade, 0.015, 0.025, 0, 0.192, 0.025, 0.078); ball(sole, jade, 0.127, 0.06, 0, 0.105, 0.055, 0.08); ball(sole, jade, -0.132, 0.064, 0, 0.058, 0.063, 0.079);
box(sole, jade, 0.026, 0.079, 0, 0.04, 0.094, 0.151);
box(heel, wood, 0, -0.074, 0, 0.084, 0.148, 0.12); const rubber = box(heel, ink, 0, -0.156, 0, 0.089, 0.016, 0.124);
for (let j = 0; j < 5; j++) box(rubber, ink, j * 0.018 - 0.036, -0.01, 0, 0.009, 0.006, 0.116);
for (const x of [-1, 1]) { box(buckle, gold, x * 0.029, 0, 0, 0.008, 0.054, 0.012); box(buckle, gold, 0, x * 0.024, 0, 0.058, 0.008, 0.012); }
box(buckle, gold, 0.014, 0, 0.003, 0.036, 0.005, 0.01);
const plank = box(S.scene, wood, 0, 0, 0, 0.38, 0.145, 0.148), mat = box(S.scene, ink, 0, 0, 0, 0.57, 0.024, 0.36);

function pose(i, x, z, t, mood, gestureName, turn = 0) {
  const p = cast[i];
  M.stand(p, x, z, turn, t, { k: i, glance: false, energy: 0.65, hands: ['hips', 'down', 'behind', 'down', 'hips'][i] });
  p.look(V(0, 1.48, 3), 0.63); p.eyes(V(0, 1.54, 3)); p.rot('head', [0, 0, 1], [0.05, -0.08, 0.09, -0.055, 0.02][i]);
  if (gestureName) gesture(p, t, gestureName, t - 0.25);
  face(p, mood, 0.73); return p;
}

const timing = { duration: 50, lines: beats.map(([t0, text], i) => {
  const t1 = beats[i + 1]?.[0] ?? 50, parts = text.split(' ');
  return { t0, t1, words: parts.map((w, j) => ({ w, t0: t0 + (t1 - t0) * j / parts.length, t1: t0 + (t1 - t0) * (j + 1) / parts.length })) };
}) };

function shot(t) {
  const i = beats.findLastIndex((b) => b[0] <= t), [start, , place, act, who] = beats[i];
  const u = (t - start) / ((beats[i + 1]?.[0] ?? 50) - start), work = ['shop', 'bench'].includes(place);
  for (const [name, g] of Object.entries(sets)) g.visible = name === place;
  for (const o of [hero, plank, mat, silk, print]) o.visible = false;
  for (const [c, h] of clocks) { c.visible = act === 'clock' || act === 'show';
    c.position.set(act === 'show' ? 0.69 : 0, act === 'show' ? 1.84 : 1.64, -1.55); c.scale.setScalar(act === 'show' ? 0.54 : 1);
    h.rotation.z = Math.max(0, 47 - t) * 0.027; }
  rain.forEach((m, j) => { m.position.y = 2.6 - ((j * 0.237 + t * 3.4) % 2.6); });
  const splash = ['drop', 'sink', 'loop', 'cross'].includes(act), v = act === 'loop' ? u * 0.22 : act === 'drop' ? 0.22 + 0.78 * u : u;
  drops.forEach((d, j) => { d.visible = splash; d.position.set(Math.cos(j * 5) * v * 0.54, 0.02 + Math.sin(Math.PI * v) * (0.12 + 0.018 * j), Math.sin(j * 5) * v * 0.47); });
  const cam = (x, y, z, a, b, c, f = 40) => S.setCam(V(x, y, z), V(a, b, c), f);

  if (act === 'clock') { cam(0.22, 0.98, 0.48 - 0.29 * u, 0, 1.64, -1.55, 37); return; }
  if (act === 'reaction' || act === 'smile') {
    const n = who || 0, p = pose(n, 0, 0, t, ['happy', 'smug', 'shock', 'worried', 'happy'][n], ['one', 'nope', 'palms', 'shrug', 'thumbs'][n]);
    const e = p.wp('eye.L').lerp(p.wp('eye.R'), 0.5); cam(0.08, e.y, 0.98 - 0.08 * u, 0, e.y - 0.058, 0, 32); return;
  }
  if (['wide', 'silk', 'show', 'cross', 'loop', 'drop'].includes(act)) {
    const show = act === 'show', walk = show || act === 'cross', low = splash;
    const p = pose(0, 0, 0, t, show ? 'happy' : 'worried', show ? 'one' : 'palms');
    if (walk) { const path = M.pathP([[0, -0.58], [0, 0.72]]); M.walk(p, path, 0.98 * u, {}); face(p, 'happy', 0.8); }
    if (show) {
      p.root.position.y += 0.28;
      for (let j = 1; j <= 4; j++) pose(j, (j % 2 ? 1 : -1) * (j < 3 ? 1.29 : 1.77), j < 3 ? -0.33 : -1.12, t, 'happy', ['', 'thumbs', 'two', 'palms', 'one'][j], j % 2 ? -0.5 : 0.5);
      cam(1.3, 0.38, 4.12 - u * 0.45, 0, 1.38, 0, 47);
    } else if (low) {
      cam(0.57, 0.23, 1.48 - 0.24 * v, 0, 0.28, 0, 38);
      if (!walk) { p.leg('R', V(-0.105, 0.07 + 0.21 * Math.max(0, 1 - v * 3.8), 0.06), p.kneePole('R')); p.foot('R', 0); }
    } else {
      pose(act === 'silk' ? 4 : 1, 0.73, -0.54, t, 'shock', 'one', -0.36);
      cam(0.5, 1.45, 2.92 - u * 0.35, 0.24, 1.19, 0, 45);
    }
    silk.visible = true; silk.position.set(0.22, walk ? 0.67 : 0.536, p.root.position.z - 0.11); silk.rotation.z = walk ? 0.13 : 0;
    if (act === 'cross') { print.visible = true; print.scale.set(1, 1, 1.48); print.position.set(0.105, 0, -0.45); }
    return;
  }

  const y = work ? 0.79 : 0.018;
  hero.visible = !['mat', 'cut', 'block', 'pair', 'split'].includes(act);
  hero.position.set(act === 'slide' ? (u - 0.5) * 0.68 : 0, y, 0); hero.scale.setScalar(1); hero.rotation.set(0, -0.24, 0);
  sole.position.set(0, 0.176, 0); sole.rotation.z = -0.42;
  heel.position.set(-0.13, 0.18, 0);
  heel.scale.set(act === 'thin' || act === 'sink' ? 0.36 : act === 'widen' ? 0.36 + u : 1.36, 1, 1);
  if (act === 'sink') hero.position.y -= 0.13 * u;
  rubber.visible = ['grip', 'gold', 'done'].includes(act);
  if (['platform', 'tilt'].includes(act)) { heel.scale.x = 4.4; heel.position.x = 0; sole.rotation.z = 0; if (act === 'tilt') hero.rotation.z = -0.42 * u; }
  else sole.position.y = 0.102;
  buckle.position.set(0.05, 0.159, 0.085 + (act === 'gold' ? 0.19 * (1 - u) : 0));
  buckle.visible = !['thin', 'sink', 'widen', 'broad', 'slide', 'grip'].includes(act);
  if (['block', 'pair', 'split', 'mat', 'cut', 'grip'].includes(act)) {
    plank.visible = act !== 'mat' && act !== 'cut' && act !== 'grip'; plank.position.set(-0.075, y + 0.073, 0);
    plank.scale.x = act === 'split' ? 1 - 0.7 * u : 1;
    mat.visible = !plank.visible; mat.position.set(0, y + 0.013, 0.11); mat.scale.x = act === 'cut' ? 1 - 0.8 * u : 1;
  }
  if (act === 'sink' || act === 'slide') { print.visible = true; print.position.set(-0.13, 0, 0); print.scale.set(act === 'slide' ? 1 + u * 5 : 0.6, 1, 1); }
  if (work) { pose(0, 0, -0.82, t, 'effort', 'one'); cam(i % 2 ? 0.48 : -0.38, 1.12, 1.18 - 0.15 * u, 0, 1.045, 0, 46); }
  else cam(i % 2 ? 0.42 : -0.36, 0.21, 1.04 - 0.13 * u, 0, 0.16, 0, 39);
}

S.film({ timing, shot });
