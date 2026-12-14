// fx.js: effects for the moments the ladder lives on: sawdust off a cut, splinters when wood snaps, sparks off steel,
// a dust puff when he lands, a splash, smoke, steam, a sparkle on the finished invention.
// Every effect is a pure function of t (each particle's path comes from its birth time and a fixed seed), so a frame
// renders the same every time, any frame can be rendered alone, and the checker leaves it alone (marked nocheck).
//
//   import { makeFX } from './fx.js';
//   const FX = makeFX(S);                                            // once, after makeStage
//   FX.add('dust', { t0: T.land, at: V(0, 0, 0.4) });                // a one-off burst at t0
//   FX.add('sawdust', { t0: T.cut, t1: T.cut + 1.2, at: (t) => SAW.localToWorld(V(0.3, -0.07, 0)) });   // a stream
//   FX.add('splinters', { t0: T.snap, at: CHAIR.localToWorld(V(0, 0.45, 0)), dir: V(0, 1, 0.3) });
//   ...and in the film's reset(t) (or at the top of shot(t)): FX.update(t)
//
// kinds: sawdust | splinters | sparks | dust | splash | smoke | steam | sparkle
// options: t0 (start), t1 (stream end; a burst if missing), at (point, or (t) => point for a moving source),
//   dir (main direction, default up), n (particles in a burst / per second in a stream), speed, spread (0..1 cone),
//   size, color, ground (the y particles land on and stop at, default 0; null = fall forever), life (seconds), seed
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// presets: points (soft dots) or chips (small tumbling boxes, for splinters)
const KIND = {
  sawdust:   { draw: 'points', n: 160, speed: 0.55, spread: 0.7, size: 0.012, life: 1.4, grav: -3.2, drag: 1.5, color: '#d2ab76', alpha: 0.95, grow: 0, land: true },
  splinters: { draw: 'chips', n: 18, speed: 1.3, spread: 0.85, size: 0.065, life: 2.5, grav: -9.8, drag: 0.4, color: '#b98a52', alpha: 1, land: true, spin: 14 },
  sparks:    { draw: 'points', n: 60, speed: 2.8, spread: 0.9, size: 0.011, life: 0.5, grav: -6, drag: 1.2, color: '#ff7a12', alpha: 1, glow: 2.6, land: false, add: true, trail: 6 },
  dust:      { draw: 'points', n: 30, speed: 0.9, spread: 1, size: 0.2, life: 1.4, grav: 0.35, drag: 3.0, color: '#a89478', alpha: 0.7, grow: 2.2, land: false, flat: true },
  splash:    { draw: 'points', n: 150, speed: 2.4, spread: 0.55, size: 0.02, life: 0.9, grav: -9.8, drag: 0.6, color: '#e9f4ff', alpha: 0.85, land: false, glow: 1.3 },
  smoke:     { draw: 'points', n: 9, speed: 0.35, spread: 0.35, size: 0.22, life: 3.2, grav: 0.18, drag: 0.8, color: '#8a8a88', alpha: 0.35, grow: 3.0, land: false },
  steam:     { draw: 'points', n: 14, speed: 0.3, spread: 0.3, size: 0.07, life: 1.8, grav: 0.25, drag: 0.6, color: '#ffffff', alpha: 0.22, grow: 3.5, land: false },
  sparkle:   { draw: 'points', n: 6, speed: 0.0, spread: 1, size: 0.16, life: 0.7, grav: 0, drag: 0, color: '#fff3cc', alpha: 1, glow: 2.2, land: false, add: true, twinkle: true, radius: 0.25, star: true },
};

const VS = `attribute float size; attribute float alpha; attribute vec3 col; varying float vA; varying vec3 vC; uniform float uScale; uniform float uPush;
void main() { vA = alpha; vC = col; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * uScale / max(0.05, -mv.z);
  // a soft puff is a ball, not a flat card: test its depth at its FRONT, so the ground doesn't slice off its lower half
  mv.z += uPush * size; gl_Position = projectionMatrix * mv; }`;
const FS = `varying float vA; varying vec3 vC; uniform float uSoft; uniform float uStar;
void main() { vec2 c = gl_PointCoord - 0.5; float r = length(c); float a = (1.0 - smoothstep(0.5 - uSoft, 0.5, r));
  if (uStar > 0.5) { float arm = max(1.0 - smoothstep(0.0, 0.035, abs(c.x)), 1.0 - smoothstep(0.0, 0.035, abs(c.y))) * (1.0 - smoothstep(0.05, 0.5, r)); a = max(arm, 1.0 - smoothstep(0.0, 0.09, r)); }
  a *= vA; if (a < 0.003) discard; gl_FragColor = vec4(vC, a); }`;

export function makeFX(S, o = {}) {
  const root = new THREE.Group(); root.name = 'fx'; root.userData.nocheck = true; S.scene.add(root);
  const list = [];
  let made = 0;
  function add(kind, opt) {
    const K = KIND[kind]; if (!K) throw new Error('fx: no kind ' + kind + ' (' + Object.keys(KIND).join(', ') + ')');
    const e = { kind, ...K, ...opt, seed: opt.seed ?? ++made * 977 };
    e.stream = e.t1 != null; e.base = e.stream ? Math.ceil(e.n * (e.t1 - e.t0)) : e.n; e.trail = e.trail || 1; e.count = e.base * e.trail;
    e.ground = opt.ground === undefined ? (e.land ? 0 : null) : opt.ground;
    const col = new THREE.Color(e.color).multiplyScalar(e.glow || 1);
    if (e.draw === 'points') {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(e.count * 3), 3));
      g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(e.count), 1));
      g.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(e.count), 1));
      const ca = new Float32Array(e.count * 3); for (let i = 0; i < e.count; i++) { const k = 0.85 + 0.3 * hash(e.seed + i * 7.3); ca[i * 3] = col.r * k; ca[i * 3 + 1] = col.g * k; ca[i * 3 + 2] = col.b * k; }
      g.setAttribute('col', new THREE.BufferAttribute(ca, 3));
      const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false,
        blending: e.add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uScale: { value: 1 }, uPush: { value: e.size > 0.05 && !e.star ? 0.6 : 0 }, uSoft: { value: e.size > 0.05 ? 0.48 : 0.2 }, uStar: { value: e.star ? 1 : 0 } } });
      e.obj = new THREE.Points(g, m); e.obj.frustumCulled = false;
    } else {
      const m = new THREE.MeshStandardMaterial({ color: e.color, roughness: 0.8 });
      e.obj = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), m, e.count); e.obj.castShadow = true; e.obj.frustumCulled = false;
    }
    e.obj.visible = false; e.obj.userData.nocheck = true; root.add(e.obj); list.push(e);
    return e;
  }
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = V(1, 1, 1), _e = new THREE.Euler();
  // particle i of effect e at time t: born at tb from the source, flies with drag and gravity, lands on the ground
  function particle(e, i, t, out) {
    const h = (k) => hash(e.seed + i * 13.7 + k * 3.1);
    const tb = e.stream ? e.t0 + (i + h(9) * 0.8) / e.n : e.t0 + h(9) * 0.04;
    const u = t - tb; if (u < 0 || u > e.life * (0.7 + 0.6 * h(8))) return null;
    const at = typeof e.at === 'function' ? e.at(tb) : e.at;
    const d = (e.dir || V(0, 1, 0)).clone().normalize();
    // a random direction in a cone of half-angle spread*90 degrees around d (dust: flattened into a ring on the ground)
    const a = h(1) * Math.PI * 2, c = 1 - e.spread * h(2);
    const side = Math.abs(d.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0), x = new THREE.Vector3().crossVectors(d, side).normalize(), y = new THREE.Vector3().crossVectors(d, x);
    const s = Math.sqrt(Math.max(0, 1 - c * c));
    const v = d.clone().multiplyScalar(c).addScaledVector(x, s * Math.cos(a)).addScaledVector(y, s * Math.sin(a));
    if (e.flat) { v.y = Math.abs(v.y) * 0.25; }
    const sp = e.speed * (0.45 + 0.75 * h(3));
    // drag: velocity decays as exp(-k u); gravity added on top (closed form, so any frame is exact)
    const k = e.drag || 1e-4, f = (1 - Math.exp(-k * u)) / k;
    const p = at.clone().addScaledVector(v, sp * f);
    if (e.radius) p.add(V(h(4) - 0.5, h(5) - 0.5, h(6) - 0.5).multiplyScalar(2 * e.radius));
    p.y += e.grav * (u / k - f / k) * (k > 1e-3 ? 1 : 0) + (k > 1e-3 ? 0 : 0.5 * e.grav * u * u);
    let landed = false;
    if (e.ground != null && p.y < e.ground + 0.004) { p.y = e.ground + 0.004; landed = true; }
    out.p = p; out.u = u; out.h = h; out.landed = landed; out.v = v; out.life = e.life;
    return out;
  }
  function update(t) {
    const cam = S.cam, scale = S.H / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
    const r = {};
    for (const e of list) {
      const active = t >= e.t0 - 0.001 && t <= (e.t1 ?? e.t0) + e.life * 1.3 + (e.keep ?? (e.land ? 1e9 : 0));
      e.obj.visible = active; if (!active) continue;
      if (e.draw === 'points') {
        e.obj.material.uniforms.uScale.value = scale;
        const P = e.obj.geometry.attributes.position, Sz = e.obj.geometry.attributes.size, A = e.obj.geometry.attributes.alpha;
        for (let i = 0; i < e.count; i++) {
          // a trail (sparks): copies of each particle a little earlier on its path, fading, so it reads as a streak
          const j = i % e.trail, q = particle(e, Math.floor(i / e.trail), t - j * 0.006, r);
          if (!q) { Sz.array[i] = 0; A.array[i] = 0; P.setXYZ(i, 0, -100, 0); continue; }
          const life = q.u / e.life, tk = 1 - j / e.trail;
          P.setXYZ(i, q.p.x, q.p.y, q.p.z);
          Sz.array[i] = e.size * (0.6 + 0.8 * q.h(7)) * (1 + (e.grow || 0) * life) * (0.5 + 0.5 * tk);
          let al = e.alpha * (e.land && q.landed ? 1 : Math.min(1, q.u / 0.05) * (1 - Math.pow(Math.min(1, life), 2)));
          if (e.twinkle) al *= Math.max(0, Math.sin(Math.PI * Math.min(1, life)) * (0.6 + 0.4 * Math.sin(q.u * 40 + i)));
          A.array[i] = al * tk;
        }
        P.needsUpdate = Sz.needsUpdate = A.needsUpdate = true;
      } else {
        for (let i = 0; i < e.count; i++) {
          const q = particle(e, i, t, r);
          if (!q) { _m.makeScale(0, 0, 0); e.obj.setMatrixAt(i, _m); continue; }
          const sp = q.landed ? 0 : e.spin, ang = (q.landed ? Math.min(q.u, 0.6) : q.u) * sp;
          _e.set(q.h(10) * 6 + ang, q.h(11) * 6 + ang * 0.7, q.h(12) * 6);
          _q.setFromEuler(_e); const L = e.size * (0.5 + q.h(13)); _s.set(L, L * 0.2, L * 0.32);
          _m.compose(q.p, _q, _s); e.obj.setMatrixAt(i, _m);
        }
        e.obj.instanceMatrix.needsUpdate = true;
      }
    }
  }
  return { add, update, root, KIND };
}
