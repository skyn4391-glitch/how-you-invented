// stage.js: everything a "How you invented" Short needs that is NOT about its object.
// A new Short = engine/<object>.html (copy hammock.html, change two names) + engine/<object>.js, which calls:
//
//   const S = await makeStage({ sun: [-0.55, 0.62, 0.56] });     renderer, sky + sun, AO, depth of field, grade, camera
//   const you = await S.person('youx', { height: 1.8, hair: S.HAIR.ginger });   the CC0 MakeHuman cast in assets/
//   ...build the set and props into S.scene...
//   S.film({ timing: TIMING, views: { wide() { S.setCam(...) } }, reset() { hide props }, shot(t) { pose the world at t },
//            punch: /^(ants|plank|...)$/i, sfx: [{ t, kind }] });
//
// Pages: <object>.html?view=<name> renders a test still; <object>.html?film=1 + window.renderAt(t) renders the Short
// at time t (engine/run.mjs drives both). Everything is a pure function of t, so renders are frame-exact and repeatable.
// Checks: <object>.html?film=1&check=1 + window.checkAt(t) poses the Short at t without rendering and runs check.js
// (`node run.mjs <object>.html check out/check.json`). Free camera for debugging any shot or view:
// ?dbgcam=x,y,z,lx,ly,lz (camera position, then the point it looks at), optional &dbgfov=45.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { loadPerson, attach, SKIN, releaseHeld } from './rig.js';
import { makeCheck, hookCheck } from './check.js';
import { wear, restScale } from './wear.js';
export { SKIN };
import { sky } from './street.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const ss = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };   // smoothstep from a to b
export const lerp = (a, b, u) => a + (b - a) * u;
export const lerpV = (a, b, u) => a.clone().lerp(b, u);
export const E = { io: (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2), out: (u) => 1 - Math.pow(1 - u, 3), in: (u) => u * u * u,
  in2: (u) => u * u, sio: (u) => 0.5 - 0.5 * Math.cos(Math.PI * u), back: (u) => { const c1 = 1.7, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); } };
export const HAIR = { ginger: [[70, 26, 10], [226, 128, 62]], black: [[14, 12, 12], [70, 60, 56]], grey: [[90, 88, 86], [215, 212, 208]], brown: [[40, 28, 20], [150, 110, 80]] };
export { attach };
// Looks for the light and the film grade: makeStage({ grade: 'golden' }). Each sets the sun's colour and strength, the
// sky fill, the exposure and the grade (saturation, warmth, contrast, lifted blacks, vignette). The hammock is 'sunny'.
export const GRADES = {
  sunny:    { sun: '#fff0d8', sunPower: 3.0, hemi: ['#cfe0f5', '#5d5a3c', 0.35], exposure: 0.95, sat: 1.06, warm: [1.02, 1.0, 0.97], contrast: 1.0,  lift: 0.0,   vig: 0.32 },
  golden:   { sun: '#ffc98a', sunPower: 3.4, hemi: ['#f2d6b8', '#5a4630', 0.3],  exposure: 0.9,  sat: 1.12, warm: [1.07, 0.99, 0.88], contrast: 1.06, lift: 0.0,   vig: 0.4 },
  overcast: { sun: '#e8edf2', sunPower: 1.2, hemi: ['#dfe6ee', '#6b6a5e', 1.1],  exposure: 1.0,  sat: 0.88, warm: [0.98, 1.0, 1.03], contrast: 0.96, lift: 0.02,  vig: 0.25 },
  cool:     { sun: '#f2f6ff', sunPower: 2.6, hemi: ['#c4d6f2', '#4d5560', 0.45], exposure: 0.95, sat: 0.98, warm: [0.95, 1.0, 1.07], contrast: 1.04, lift: 0.0,   vig: 0.3 },
  punchy:   { sun: '#fff4e0', sunPower: 3.3, hemi: ['#cfe0f5', '#5d5a3c', 0.3],  exposure: 0.97, sat: 1.25, warm: [1.02, 1.0, 0.98], contrast: 1.12, lift: 0.0,   vig: 0.36 },
  faded:    { sun: '#fff0dc', sunPower: 2.6, hemi: ['#d8e2ee', '#6a6650', 0.5],  exposure: 0.98, sat: 0.82, warm: [1.03, 1.0, 0.95], contrast: 0.9,  lift: 0.045, vig: 0.22 },
};

export async function makeStage(o = {}) {
  const W = 1080, H = 1920, q = new URLSearchParams(location.search);
  const G = { ...GRADES.sunny, ...(typeof o.grade === 'string' ? GRADES[o.grade] : o.grade || {}) };
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = o.exposure ?? G.exposure;
  document.getElementById('stage').appendChild(renderer.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, W / H, 0.03, 600);
  const SUN = V(...(o.sun || [-0.55, 0.62, 0.56])).normalize();
  await sky(renderer, scene, SUN);
  const sun = new THREE.DirectionalLight(G.sun, o.sunPower ?? G.sunPower);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 4; sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(...G.hemi); scene.add(hemi);
  const fitShadow = (c, r) => { sun.target.position.copy(c); sun.position.copy(c).addScaledVector(SUN, 40);
    Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 90 }); sun.shadow.camera.updateProjectionMatrix(); };

  // post: ambient occlusion, depth of field (off unless a shot asks), a light film grade with vignette and grain
  const comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 })); comp.setSize(W, H);
  comp.addPass(new RenderPass(scene, cam));
  const ao = new GTAOPass(scene, cam, W, H); ao.blendIntensity = 0.7; ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.4, thickness: 1.2, scale: 1.0 }); comp.addPass(ao);
  // AO's depth/normal pass drew every Sprite as a grey square (and soft see-through things like steam or glass shades
  // got AO'd as solid walls). It already skips Points and Lines; skip Sprites and anything marked userData.noAO too.
  { const ov = ao.overrideVisibility.bind(ao); ao.overrideVisibility = () => { ov(); ao.scene.traverse((o) => { if (o.isSprite || o.userData.noAO) o.visible = false; }); }; }
  const bokeh = new BokehPass(scene, cam, { focus: 3, aperture: 0.002, maxblur: 0.008 }); bokeh.enabled = false; comp.addPass(bokeh);
  comp.addPass(new OutputPass());
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, vig: { value: G.vig }, t: { value: 0 }, sat: { value: G.sat }, warm: { value: new THREE.Vector3(...G.warm) }, con: { value: G.contrast }, lift: { value: G.lift } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float vig, t, sat, con, lift; uniform vec3 warm; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + t) * 43758.5453); }
      void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(vec3(l), c, sat); c *= warm; c = (c - 0.5) * con + 0.5; c = lift + c * (1.0 - lift); c = max(c, 0.0);
        vec2 d = (vUv - 0.5) * vec2(1.0, 1.25); c *= 1.0 - vig * smoothstep(0.35, 0.95, length(d));
        c += (h(vUv * 1000.0) - 0.5) * 0.012; gl_FragColor = vec4(c, 1.0); }`,
  });
  comp.addPass(grade);

  // camera: setCam = exact; camAt = handheld (a little drift), optional roll, shake [x, y] and focus distance (depth of field)
  const setCam = (pos, look, fov = 40, roll = 0) => {
    cam.position.copy(pos); cam.up.set(0, 1, 0); cam.lookAt(look); if (roll) cam.rotateZ(roll);
    cam.fov = fov; cam.aspect = W / H; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    fitShadow(look, Math.min(30, Math.max(5, pos.distanceTo(look) * 0.9)));
  };
  const dof = (on, focus = 3, ap = 0.0018) => { bokeh.enabled = on; if (on) { bokeh.uniforms.focus.value = focus; bokeh.uniforms.aperture.value = ap; } };
  const nz = (t, a) => a * (Math.sin(t * 1.3 + 1) * 0.6 + Math.sin(t * 2.9 + 4) * 0.3 + Math.sin(t * 5.1) * 0.1);
  const camAt = (t, pos, look, fov = 40, c = {}) => {
    const hh = c.hand ?? 1;
    setCam(pos.clone().add(V(nz(t, 0.012 * hh), nz(t + 7, 0.01 * hh), nz(t + 3, 0.008 * hh))), look.clone().add(V(nz(t + 11, 0.01 * hh), nz(t + 5, 0.012 * hh), 0)), fov, c.roll || 0);
    if (c.shake) { cam.translateX(c.shake[0]); cam.translateY(c.shake[1]); cam.updateMatrixWorld(); }
    dof(!!c.focus, c.focus || 3, c.ap || 0.0016);
  };
  // a decaying shake after each hit: hits = [[time, strength in m], ...]
  const shakeAt = (t, hits) => { let x = 0, y = 0; for (const [ti, a] of hits) if (t >= ti) { const k = a * Math.exp(-(t - ti) * 9), w = t - ti; x += k * Math.sin(w * 63); y += k * Math.cos(w * 51); } return [x, y]; };

  const cast = [];
  // person(name, { height, hair, skin, top, bottom, shoes, build: [width, depth], wear: ['glasses', 'cap', ...] })
  const person = async (name, opts = {}) => { const P = await loadPerson(name, opts); scene.add(P.root); cast.push(P);
    if (opts.build) P.root.userData.sv = V(opts.build[0], 1, opts.build[1] ?? opts.build[0]);
    restScale(P); for (const w of [].concat(opts.wear || [])) wear(P, ...[].concat(w)); return P; };
  // put a person at (x, z) on the ground, turned ry, rest pose
  const place = (P, x, y, z, ry) => { P.reset(); P.root.visible = true; restScale(P); P.root.position.set(x, y, z); P.root.rotation.set(0, ry, 0); P.root.updateMatrixWorld(true); };

  // ------------------------------------------------------------ the film: word clock, captions, renderAt
  // the cast of a look file (shorts/<object>/look.js): { role: { body, height, hair: 'ginger' or [lo, hi], skin: 'tan' or '#hex',
  // top, bottom, shoes, build, wear } } -> { role: person }
  const castFrom = async (look) => { const out = {};
    for (const [role, c] of Object.entries(look.cast || {})) { const { body, ...o } = c;
      if (typeof o.hair === 'string') o.hair = HAIR[o.hair]; if (typeof o.skin === 'string' && SKIN[o.skin]) o.skin = SKIN[o.skin];
      out[role] = await person(body, o); }
    return out; };
  // name things for the checker's report: S.label({ SAW, BARREL, you }) -> 'saw', 'barrel', 'you'
  // (S.label({ floor, walls }, { set: true }) marks the set: walls, floors, the yard are never "props" for FLOOR/FLOAT)
  const label = (map, o2 = {}) => { for (const [k, o] of Object.entries(map)) { if (!o) continue; const u = (o.root || o).userData; u.label = k.toLowerCase(); if (o2.set) u.set = true; } };
  const DBG = q.get('dbgcam')?.split(',').map(Number), dbg = () => { if (DBG?.length === 6) setCam(V(DBG[0], DBG[1], DBG[2]), V(DBG[3], DBG[4], DBG[5]), +(q.get('dbgfov') || 45)); };
  function film({ timing, views = {}, reset = () => {}, shot, punch = /^$/, sfx = [], check = {} }) {
    const LN = timing.lines;
    // captions: 1-3 white bold words in the middle, broken at punctuation, punch words in yellow (the hits' style)
    const CAPS = [];
    for (const l of LN) {
      let cur = []; const flush = () => { if (cur.length) CAPS.push({ t0: cur[0].t0, words: cur }); cur = []; };
      l.words.forEach((w) => { cur.push(w); if (/[,.?!]$/.test(w.w) || cur.length === 3 || (cur.length === 2 && w.w.length > 7)) flush(); });
      flush();
    }
    CAPS.forEach((c, i) => { c.t1 = Math.min(CAPS[i + 1] ? CAPS[i + 1].t0 : 1e9, c.words[c.words.length - 1].t1 + 0.3); });
    const capEl = document.getElementById('cap');
    const caption = (t) => {
      const c = CAPS.find((c) => t >= c.t0 && t < c.t1);
      if (!c) { capEl.innerHTML = ''; capEl.dataset.k = ''; return; }
      const html = c.words.map((w) => { const x = w.w.replace(/[.,?!]$/, ''); return punch.test(x.replace(/[^a-z]/gi, '')) ? `<span class="p">${x}</span>` : x; }).join(' ');
      if (capEl.dataset.k !== html) { capEl.innerHTML = html; capEl.dataset.k = html; }
      const u = clamp01((t - c.t0) / 0.09); capEl.style.transform = `scale(${0.92 + 0.08 * E.out(u)})`; capEl.style.opacity = String(0.4 + 0.6 * u);
    };
    window.DURATION = timing.duration;
    window.SFX_EVENTS = sfx;                              // [{t, kind}] -> run.mjs events -> sfx/mix.py lays a real recording on each
    const FILM = q.get('film');
    // every frame starts from nothing: nobody visible, nothing held (rig.js P.hold re-parents props to a hand each frame)
    const pose = (t) => { releaseHeld(); for (const P of cast) P.root.visible = false; dof(false); reset(t);
      if (FILM) shot(t); else (views[q.get('view') || Object.keys(views)[0]] || (() => {}))(t); dbg(); };
    window.renderAt = (t) => new Promise((res) => {
      pose(t); if (FILM) caption(t);
      grade.uniforms.t.value = t; comp.render(); requestAnimationFrame(() => res(true));
    });
    // check.js: the clip, contact, glide, float and hook checkers. check = { allow: [...], ground: (x, z) => y | null }
    if (q.get('check')) { const sample = makeCheck({ scene, cam, cast, ...check }); window.checkAt = (t) => { pose(t); return sample(t); }; window.hookCheck = hookCheck;
      window.__check = { scene, cast, pose, THREE, cam };   // for probe scripts: pose(t), then read bones and meshes
    }
    window.__ready = true;
  }

  // the word clock: L(i) line i starts, LE(i) ends, Wd(i, k) word k of line i starts, WdE ends, C(i) = the cut before line i
  const clock = (timing) => { const LN = timing.lines;
    return { L: (i) => LN[i].t0, LE: (i) => LN[i].t1, Wd: (i, k) => LN[i].words[k].t0, WdE: (i, k) => LN[i].words[k].t1, C: (i) => Math.max(0, LN[i].t0 - 0.06), END: timing.duration }; };

  return { THREE, W, H, q, renderer, scene, cam, sun, hemi, comp, grade, ao, bokeh, SUN, setCam, camAt, dof, shakeAt, fitShadow, person, castFrom, place, film, clock, cast, label,
    V, E, ss, clamp01, lerp, lerpV, HAIR, SKIN, GRADES, wear, attach };
}
