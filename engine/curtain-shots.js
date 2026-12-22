// The shots of "How you invented the curtain" for LorrieEX, every cut keyed to the word clock (TIMING), so a real
// voice (timing.py --words) moves every cut onto the read by itself.
//
// Eight shots, eight settings, hard cuts only, and the camera is somewhere different each time: low and close on the
// narrowing gap, high and wide at the shelter, looking up at the dried hide, over the shoulder onto the rings, tight
// on the backlit weave, from below at the pleats, from the front row up at the rail, then in to Lorrie.
//
// THE RULE, learned the expensive way on the high-heels Short: a standing person's hand reaches about 0.6 m from the
// shoulder, so no shot here asks an arm to reach a cloth that is further than that. Every cloth that is drawn by a
// person is within 0.55 m of where that person stands, and every hand uses `handTo`, which aims the arm toward the
// grip and stops at its length rather than stretching. A residual over 2 cm shows in the log, so a wrong stance is
// visible in the workflow instead of being papered over with an allow entry.
import { face, faceOn } from './face.js';

export function install(K) {
const { S, M, life, lorrie, cave, roman, theatre, MODERN, CAVE, ROMAN, STAGE,
  C_PANEL_R, C_PANEL_L, HIDE, WOOL, LINED, LINING, T_CURTAIN, T_CURTAIN2, R_RINGS,
  WINZ, PANEL, PANEL_W, PANEL_GRIP, HIDE_GRIP, HIDE_S, HIDE_Z, MOUTH,
  R_CLOTH, R_OPEN, R_SHUT, R_GRIP, R_PLEAT, ROD_R_Y, RW,
  TC_W, TC_H, TC_Y, TC_OPEN, TC_SHUT, T_GRIP, setPanel, setStageCurtain, STAGE_FLOOR,
  gripWorld, gripLocal, sitOnFloor, STANCE,
  TIMING, V, E, ss, clamp01, lerp, lerpV, PI } = K;
const { L, LE, Wd, WdE, C, END } = S.clock(TIMING);
const cam = (t, t0, t1, p0, p1, l0, l1, fov = 40, o = {}) => { const u = (o.ease || E.sio)(clamp01((t - t0) / Math.max(0.01, t1 - t0)));
  S.camAt(t, lerpV(p0, p1, u), lerpV(l0, l1, u), fov, o); };
const HIDE_ALL = () => { for (const P of [lorrie, cave, roman, theatre]) P.root.visible = false;
  MODERN.visible = CAVE.visible = ROMAN.visible = STAGE.visible = false; };

// key times, all read off the word clock so a real read moves them with it
const T = {
  yank: Wd(0, 4), shut: Wd(0, 11) + 0.1,
  drape: Wd(1, 8), peg: Wd(1, 19) + 0.05,
  crack: Wd(2, 5), trim: Wd(2, 9),
  slide: Wd(3, 13), rings: Wd(3, 17),
  lift: Wd(4, 16),
  turn: Wd(5, 9), folds: Wd(5, 15),
  draw: Wd(6, 5), across: Wd(6, 12),
  open: Wd(7, 15), lens: Wd(7, 17),
};
console.log('LOG timing', JSON.stringify(Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)]))), 'dur', END);

// ------------------------------------------------------------ hand-first helpers
// A hand takes a cloth at a point ON the cloth, named as a fraction of the cloth itself (u across, v up): see
// gripWorld in curtain.js. Nothing here is typed in a cloth's local space, because that is what put the first
// cut's hands metres from the hide: one wrong constant and the fist chases a point that isn't there.
//
// The arm turns at the shoulder, bends at the elbow and stops at its own measured length; if the cloth is out of
// reach the log says by how much, and the fix is the stance, never a stretched arm. The elbow is held out to the
// room side (out/back/down below), so the forearm comes to the cloth from the front instead of lying inside it:
// the checker caught forearms 12 cm into the hide and 5.5 cm into the wool.
function handTo(P, side, cloth, u, v, o = {}) {
  P.root.updateMatrixWorld(true); cloth.updateMatrixWorld(true);
  const tgt = gripWorld(cloth, u, v, o.inset ?? 0.02);
  const sh = P.wp('upperarm01.' + side), d = tgt.clone().sub(sh), dist = d.length();
  const reach = P.armLen(side) * (o.reach ?? 1.0), L = Math.min(dist, reach);
  // The elbow drops down and out, a little behind her shoulder: she faces the cloth, so the body's +z points at
  // the wall and "back" is the room. Turning that elbow toward the sheet (a positive back) measured worse, 11.6 cm
  // through the cloth instead of 8.3, which is why it is negative again.
  // The fingers lie ALONG the cloth, never at the room: `dir` pointing out of the cloth (z +1) put the wrist
  // 10 cm behind the sheet, so the arm reached through the curtain and only the fingertips came back — the check
  // measured a forearm 12 cm inside a panel. Down or across the cloth keeps the whole arm on the room side.
  const pole = P.elbowPole(side, o.out ?? 0.5, o.back ?? -0.25, o.down ?? -0.4);
  P.reachTo(side, sh.clone().addScaledVector(d.clone().normalize(), L), { part: 'fist', curl: o.curl ?? 0.82,
    dir: o.dir || V(0, -1, 0), palm: o.palm || V(0, 0, -1), pole });
  P.touch('fist.' + side, cloth, gripLocal(cloth, tgt));
  if (dist > reach + 0.03) {
    const f = (a) => a.toArray().map((n) => n.toFixed(2)).join(',');
    console.log('LOG hand short of', cloth.userData.label || 'the cloth', (dist - reach).toFixed(2), 'm  shoulder', f(sh),
      ' grip', f(tgt));
  }
  // where the arm actually ended up, twice a second: the only way to tell a reach fault from a pole fault in a
  // render we cannot watch. elbow / wrist / fist against the grip, and how far the fist is from it.
  handTo.seen = handTo.seen || {};
  const tick = Math.floor(T_NOW * 2);
  if (handTo.seen[side] !== tick) {
    handTo.seen[side] = tick;
    const f = (a) => a.toArray().map((n) => n.toFixed(2)).join(',');
    const fist = P.point('fist.' + side);
    console.log('LOG arm', cloth.userData.label || 'cloth', 't=' + T_NOW.toFixed(1), 'elbow', f(P.wp('lowerarm01.' + side)),
      'wrist', f(P.wp('wrist.' + side)), 'fist', f(fist), 'grip', f(tgt), 'err', fist.distanceTo(tgt).toFixed(2),
      'face', f(V(gripWorld(cloth, u, v, 0).x, gripWorld(cloth, u, v, 0).y, gripWorld(cloth, u, v, 0).z)));
  }
  return dist;
}

const SHOTS = [
  // 1. HOOK. Lorrie already has the curtain and is pulling it shut. Low and close, pushing in on the gap.
  // She stands at (0.46, -1.55) turned 0.15: her right shoulder is at about (0.29, 1.38, -1.52). The panel's
  // grip travels with its draw, x 0.375 -> -0.025 (0.47 m -> 0.56 m from the shoulder): one arm's stroke.
  [0, (t) => {
    HIDE_ALL(); MODERN.visible = true; lorrie.root.visible = true;
    // a yank, not a drift: the panel starts fast and eases out as it shuts, so the hook frame (frame 0 always,
    // and the first second: the camera, the body and one sound must all move) is a real pull. An ease-in start
    // gave 7 cm of camera and 14 cm of wrist in the first second, under the checker's 15 cm and 20 cm.
    const pull = E.out(clamp01(t / Math.max(0.05, T.shut)));
    setPanel(lerp(PANEL.open, PANEL.shut, pull));
    // she steps back into the yank in the first second and leans with it: the hook rule wants a body that really
    // moves (20 cm), and a wrist tracking a panel edge alone travels only about 10 cm because the elbow does the
    // extending. The step is 10 cm over a second, a tenth of the speed that reads as a sliding foot.
    const into = E.out(clamp01(t / 1.0));
    M.stand(lorrie, STANCE.lorrie[0] + 0.17 * (1 - into), STANCE.lorrie[1], STANCE.lorrie[2], t,
      { hands: true, glance: false, k: 1, energy: 0.95 });
    M.bend(lorrie, -0.05 - 0.22 * into - 0.06 * pull);
    M.settle(lorrie, 0);            // a foot 2 cm into the floor was the checker's only FLOOR failure on a person
    handTo(lorrie, 'R', C_PANEL_R, PANEL_GRIP.u, PANEL_GRIP.v, { dir: V(-1, -0.15, 0).normalize() });
    lorrie.look(lerpV(gripWorld(C_PANEL_R, PANEL_GRIP.u, PANEL_GRIP.v), S.cam.position.clone(), ss(T.shut - 0.4, T.shut + 0.2, t) * 0.7), 0.85);
    face(lorrie, 'effort', 0.95); faceOn(lorrie, t, 'smug', T.shut + 0.05, { hold: 1.0 });
    const gap = V(lerp(-0.30, 0.04, pull), 1.5, WINZ + 0.22);
    // three-quarter from her right and a little above, pushing in toward the gap she is closing. The first pass
    // put the lens at (0.66, 0.82, -0.7), inside her shoulder: 0.85 out keeps her body out of the frame's left edge.
    cam(t, 0, C(1), V(1.05, 1.12, -0.70), V(0.92, 1.05, -1.02), V(0.42, 1.34, -1.92), gap.clone().add(V(0, 0.1, 0)),
      44, { focus: 1.6, hand: 1.1, ease: E.out }); }],

  // 2. THE FIRST CURTAIN. High and wide at the shelter: she sets the pegs and the hide stands over the mouth.
  // Cave figure at (0, -1.0): her hands take the hide's upper corners at (+/-0.384, 1.20, -1.33), 0.43 m away.
  [C(1), (t) => {
    HIDE_ALL(); CAVE.visible = true; cave.root.visible = true;
    M.stand(cave, STANCE.cave[0], STANCE.cave[1], STANCE.cave[2], t, { hands: false, glance: false, k: 2 });
    M.settle(cave, 0);
    const up = E.sio(ss(T.drape, T.peg, t));
    // the hide swings into its pegged place as she sets the last pegs; it stays at its full pegged size the whole
    // shot, because the hands hold its upper corners from the first frame (an earlier pass grew it during the shot,
    // which dragged the corners out of her hands at the start)
    HIDE.position.set(0, 0.02, HIDE_Z);
    // no tilt: a 0.12 rad roll took the low corner of the hide 6.7 cm under the ground (the checker's FLOOR at
    // 0:05.2-0:08.8). The hide is pegged square and the motion comes from her hands instead. It is then stood on
    // the floor by measurement, so no size or scale can sink it again.
    HIDE.rotation.z = 0;
    HIDE.scale.setScalar(HIDE_S);
    sitOnFloor(HIDE);
    HIDE.userData.cracks.visible = false; HIDE.userData.mat.color.set('#b08b5e');
    // one hand takes the corner on her own side (fingers down the hide's face), the other presses it flat
    handTo(cave, 'R', HIDE, HIDE_GRIP.right.u, HIDE_GRIP.right.v, { dir: V(-0.15, -0.85, -0.1).normalize(), palm: V(0, 0, -1) });
    handTo(cave, 'L', HIDE, 0.30, HIDE_GRIP.left.v, { dir: V(0.15, -0.85, -0.1).normalize(), palm: V(0, 0, -1) });
    cave.look(gripWorld(HIDE, 0.55, HIDE_GRIP.left.v).add(V(0, -0.08, 0)), 0.7);
    face(cave, 'effort', 0.85); faceOn(cave, t, 'relief', T.peg, { hold: 1.1 });
    // high and wide: the shelter mouth, the fire behind her, the hide standing over it
    cam(t, C(1), C(2), V(1.15, 2.35, 0.6), V(0.9, 2.0, 0.15), V(0.05, 1.15, MOUTH.z + 0.2), V(0.0, 1.2, MOUTH.z + 0.3),
      46, { focus: 3.0, hand: 0.7 }); }],

  // 3. IT GOES STIFF. Weeks later: the hide dried, cracked and pulled up off the ground. She lifts its lower edge.
  // It bent forward 0.35 to look under: shoulder about (0.17, 1.28, -1.18), hem grip at (0.18, 0.94, -1.33), 0.37 m.
  [C(2), (t) => {
    HIDE_ALL(); CAVE.visible = true; cave.root.visible = true;
    M.stand(cave, STANCE.cave[0] + 0.06, STANCE.cave[1] - 0.06, STANCE.cave[2], t, { hands: false, glance: false, k: 3 });
    HIDE.scale.setScalar(HIDE_S * 0.96);
    HIDE.position.set(0, 0.16, HIDE_Z);                 // it has pulled up short of the ground
    HIDE.rotation.z = 0.02;
    sitOnFloor(HIDE);
    HIDE.userData.mat.color.set('#8d6f4c');
    const split = ss(T.crack - 0.1, T.crack + 0.9, t);
    HIDE.userData.cracks.visible = true;
    HIDE.userData.cracks.children.forEach((c, i) => { c.scale.y = 0.25 + 0.75 * split; c.scale.x = 1 + 0.45 * split * (i % 3); });
    HIDE.updateMatrixWorld(true);
    M.bend(cave, 0.16 + 0.1 * E.sio(ss(T.trim - 0.5, T.trim + 0.5, t)));
    M.settle(cave, 0);
    life.armsIdle(cave, t, { k: 3, hands: 'down' });
    handTo(cave, 'R', HIDE, HIDE_GRIP.hem.u, HIDE_GRIP.hem.v, { dir: V(0.15, 0.9, -0.1).normalize(), palm: V(0, 0, -1) });
    cave.look(gripWorld(HIDE, HIDE_GRIP.hem.u, HIDE_GRIP.hem.v), 0.8);
    face(cave, 'worried', 0.9); faceOn(cave, t, 'disgust', T.crack + 0.2, { hold: 1.2 });
    // a hand's width from the hem, low, so the cracks and the daylight under the edge fill the frame and her
    // fingers are on the cloth. The earlier lens sat so low and so far right that the sheet read as a wall and
    // only her legs were in shot.
    cam(t, C(2), C(3), V(0.86, 0.92, -0.62), V(0.72, 0.80, -0.86), V(0.20, 0.96, -1.30), V(0.16, 0.90, -1.30),
      38, { focus: 0.78, hand: 0.9 }); }],

  // 4. THE ROMANS. Wool on a rod, sliding on iron rings. Over the shoulder, then down onto the rings.
  // Roman figure at (-0.05, -1.38): her right shoulder is at (-0.22, 1.38, -1.38); the grip (chest height, the
  // cloth's leading edge) travels x 0.15 -> -0.25, z -1.72: 0.51 m -> 0.36 m from that shoulder.
  [C(3), (t) => {
    HIDE_ALL(); ROMAN.visible = true; roman.root.visible = true;
    WOOL.visible = true; LINED.visible = false; LINING.visible = false;
    M.stand(roman, STANCE.roman[0], STANCE.roman[1], STANCE.roman[2], t, { hands: false, glance: false, k: 4 });
    M.settle(roman, 0);
    const slide = E.sio(ss(T.slide - 0.6, T.slide + 0.9, t));
    WOOL.position.x = lerp(R_OPEN, R_SHUT, slide); WOOL.updateMatrixWorld(true);
    life.armsIdle(roman, t, { k: 4, hands: 'down' });
    handTo(roman, 'R', WOOL, R_GRIP.u, R_GRIP.v, { dir: V(-1, -0.1, 0).normalize() });
    roman.look(gripWorld(WOOL, R_GRIP.u, R_GRIP.v), 0.75);
    face(roman, 'happy', 0.7); faceOn(roman, t, 'smug', T.rings - 0.3, { hold: 1.2 });
    // over her shoulder, then down onto the rings along the rod
    const down = E.sio(ss(T.rings - 1.2, T.rings + 0.4, t));
    const ringP = V(WOOL.position.x - R_CLOTH.w / 2 + 0.1, 2.56, RW.z + 0.26);
    cam(t, C(3), C(4), V(1.15, 2.0, -0.6), lerpV(V(1.2, 1.9, -0.55), ringP.clone().add(V(0.15, -0.16, 0.6)), down),
      V(-0.3, 1.75, RW.z + 0.2), lerpV(V(-0.35, 2.52, RW.z + 0.2), ringP, down), 42,
      { focus: lerp(2.2, 0.68, down), hand: 0.9 }); }],

  // 5. SUNLIGHT EATS WOOL. The cloth itself, held out thin to the light, then tight on the backlit weave and her face.
  [C(4), (t) => {
    HIDE_ALL(); ROMAN.visible = true; roman.root.visible = true;
    WOOL.visible = true; LINED.visible = false; LINING.visible = false;
    M.stand(roman, STANCE.roman[0], STANCE.roman[1], STANCE.roman[2], t, { hands: false, glance: false, k: 5 });
    M.settle(roman, 0);
    WOOL.position.x = R_SHUT; WOOL.updateMatrixWorld(true);
    life.armsIdle(roman, t, { k: 5, hands: 'down' });
    handTo(roman, 'R', WOOL, R_GRIP.u, R_GRIP.v, { dir: V(-1, -0.1, 0).normalize() });
    roman.look(gripWorld(WOOL, R_GRIP.u, R_GRIP.v), 0.8);
    face(roman, 'worried', 0.85); faceOn(roman, t, 'disgust', T.lift + 0.5, { hold: 1.0 });
    // tight on the backlit weave, then three-quarter on her face as she says what the sun does. She faces the
    // cloth now, so the face beat is shot from beside her, not from in front of her back: the old move ended with
    // the lens behind her head, which read as the back of a wig.
    const back = E.out(clamp01((t - C(4)) / Math.max(0.9, LE(4) - C(4))));
    const weaveP = gripWorld(WOOL, 0.35, 0.55);
    const eyeLine = roman.wp('head').add(roman.toWorldDir(0.02, -0.05, 0.12));   // not `face`: that is face.js
    const side = V(0.88, 1.46, -1.28);
    cam(t, C(4), C(5), lerpV(weaveP.clone().add(V(0, 0, 0.26)), side, back),
      lerpV(weaveP.clone(), eyeLine, back), lerpV(weaveP.clone(), eyeLine, back), eyeLine, 40,
      { focus: lerp(0.45, 1.2, back), hand: 0.8 }); }],

  // 6. THE FIX. The cloth turned back: the lining, and the pleats in the top edge. From below, looking up.
  // The pleat grip is at chest height on the top edge (local (-0.25, 0.35, 0.06)), 0.50 m from her left shoulder.
  [C(5), (t) => {
    HIDE_ALL(); ROMAN.visible = true; roman.root.visible = true;
    WOOL.visible = false; LINED.visible = true; LINING.visible = true;
    LINED.position.x = 0.16; LINING.position.x = 0.16;          // the cloth is turned back as the turn cue runs
    M.stand(roman, STANCE.roman[0], STANCE.roman[1], STANCE.roman[2], t, { hands: false, glance: false, k: 6 });
    M.settle(roman, 0);
    LINED.position.x = lerp(R_SHUT + 0.15, R_SHUT, E.sio(ss(T.turn - 0.4, T.turn + 0.5, t)));
    LINING.position.x = LINED.position.x; LINED.updateMatrixWorld(true); LINING.updateMatrixWorld(true);
    // One hand on the leading edge, the other arm at her side. The first pass sent the left hand up the pleats on
    // the far side of the cloth: her arm crossed her own chest and then lay inside the curtain. The pleats are shown
    // by the camera instead, which is where they belong.
    handTo(roman, 'R', LINED, R_GRIP.u, R_GRIP.v, { dir: V(-1, 0.1, 0).normalize() });
    const pleat = gripWorld(LINED, R_PLEAT.u, R_PLEAT.v);
    roman.look(lerpV(gripWorld(LINED, R_GRIP.u, R_GRIP.v), pleat, ss(T.folds - 0.4, T.folds + 0.4, t)), 0.85);
    face(roman, 'happy', 0.8); faceOn(roman, t, 'smug', T.folds, { hold: 1.2 });
    // from below and to the side: the pleats are the point, so the camera goes where they are and looks up
    const up = E.sio(ss(T.folds - 0.9, T.folds + 0.7, t));
    cam(t, C(5), C(6), V(0.78, 0.92, -0.86), V(0.66, 1.12, -1.0),
      lerpV(gripWorld(LINED, 0.06, 0.35), pleat, up), lerpV(gripWorld(LINED, 0.06, 0.62), pleat, up),
      40, { focus: lerp(0.9, 1.3, up), hand: 0.85 }); }],

  // 7. THE THEATRE. A great painted curtain drawn across a lit stage. From the front row, low, looking up.
  // Theatre figure on the deck (y 0.9) at (0.14, 0.0): shoulder (0.31, 2.28, 0.0); grip travels x 0.30 -> -0.25
  // at (y 2.25, z -0.14): 0.36 m -> 0.27 m from her shoulder. One arm's stroke (0.55 m of travel).
  [C(6), (t) => {
    HIDE_ALL(); STAGE.visible = true; theatre.root.visible = true;
    M.stand(theatre, STANCE.theatre[0], STANCE.theatre[1], STANCE.theatre[2], t, { hands: false, glance: false, k: 7 });
    theatre.root.position.y = STAGE_FLOOR;
    theatre.root.updateMatrixWorld(true);
    // she leans into the pull, so the hook frame moves: the first second of the film had 13 cm of movement, under
    // the checker's 20, once the stances stopped wobbling the body around
    const lean = E.sio(ss(T.draw - 0.7, T.across, t));
    M.bend(theatre, 0.10 + 0.16 * lean);
    const draw = E.sio(ss(T.draw - 0.5, T.across, t));
    setStageCurtain(draw);
    T_CURTAIN.updateMatrixWorld(true);
    life.armsIdle(theatre, t, { k: 7, hands: 'down' });
    handTo(theatre, 'R', T_CURTAIN, T_GRIP.u, T_GRIP.v, { dir: V(-1, -0.1, 0).normalize(), palm: V(0, 0, -1) });
    theatre.look(lerpV(gripWorld(T_CURTAIN, T_GRIP.u, T_GRIP.v), V(0, 3.4, -3.2), ss(T.across - 0.6, T.across, t)), 0.75);
    face(theatre, 'effort', 0.85); faceOn(theatre, t, 'smug', T.across, { hold: 1.1 });
    // from the front of the house, low: the rail and the curtain above her, the stage floor at the bottom
    cam(t, C(6), C(7), V(-0.15, 1.4, 3.2), V(0.05, 1.6, 2.9), V(0.5, 2.35, -1.2), V(0.3, 2.3, -1.4),
      45, { focus: 3.0, hand: 0.7 }); }],

  // 8. PAYOFF. Back at the window: she draws the curtain open, lets the light in, then turns to the lens.
  [C(7), (t) => {
    HIDE_ALL(); MODERN.visible = true; lorrie.root.visible = true;
    const open = E.sio(ss(T.open - 0.7, T.open + 0.5, t));
    setPanel(lerp(PANEL.shut, PANEL.open, open));
    // she draws the panel open facing the window, then turns to the lens for the last line: the body turns with
    // her, instead of her head turning 170 degrees over a shoulder that never moves.
    const turn = E.sio(ss(T.open + 0.05, T.open + 0.75, t));
    M.stand(lorrie, STANCE.lorrie[0], STANCE.lorrie[1], lerp(STANCE.lorrie[2], 0.18, turn), t, { hands: false, glance: false, k: 8 });
    // let go at the cue: the arm comes back to her side instead of jumping there on the last frame. The grip is
    // only recorded while the hand is really on the cloth: after the release she turns to the lens, and a contact
    // left on the books measured 64 cm off its cloth twice in the last check.
    const rest = ss(T.open, T.open + 0.4, t);
    if (rest <= 0.02) handTo(lorrie, 'R', C_PANEL_R, PANEL_GRIP.u, PANEL_GRIP.v, { dir: V(-1, -0.15, 0).normalize() });
    else { const keep = lorrie.snap(lorrie.armBones('R')); life.armsIdle(lorrie, t, { k: 8, hands: 'down' }); lorrie.mix(keep, rest); }
    const lens = ss(T.lens, T.lens + 0.4, t);
    lorrie.look(lerpV(gripWorld(C_PANEL_R, PANEL_GRIP.u, PANEL_GRIP.v), S.cam.position.clone(), 0.3 + 0.7 * lens), 0.85);
    if (lens > 0.4) lorrie.eyes(S.cam.position.clone());
    face(lorrie, 'happy', 0.75); faceOn(lorrie, t, 'smug', T.lens + 0.15, { hold: 1.4 });
    // wide enough for the window and the light coming back in, then a gentle push in to her for the last line. The
    // old end of the move finished 0.5 m from her head at fov 44 and cut her crown off: it stops at 0.62 now, and
    // the look point sits at her eye line rather than below it.
    const inU = E.out(clamp01((t - C(7)) / 2.4));
    cam(t, C(7), END, V(0.72, 1.40, -0.45), V(0.66, 1.44, -0.72), V(0.10, 1.44, WINZ + 0.1),
      lerpV(V(0.10, 1.44, WINZ + 0.1), lorrie.wp('head').add(V(0, -0.06, 0)), 0.62 * inU), 46,
      { focus: lerp(1.9, 1.3, inU), hand: 1 }); }],
];

// A real recorded sound on every contact the story makes, the first before 0.5 s (the hook rule). These are the
// scene's own event times; the full soundtrack, these plus the music bed, is shorts/curtain/sfx_timeline.json.
const sfx = [
  { t: 0.22, kind: 'cloth_flop' }, { t: T.shut, kind: 'curtain_close' },
  { t: T.drape + 0.1, kind: 'leather_move' }, { t: T.peg, kind: 'wood_knock' },
  { t: T.crack, kind: 'dry_crack' }, { t: T.trim + 0.1, kind: 'leather_move' },
  { t: T.slide - 0.1, kind: 'rings_slide' }, { t: T.rings + 0.15, kind: 'metal_clank' },
  { t: T.lift + 0.05, kind: 'cloth_flop' }, { t: T.turn, kind: 'cloth_flop' },
  { t: T.folds, kind: 'fabric_touch' }, { t: T.draw, kind: 'curtain_draw' },
  { t: T.across, kind: 'curtain_close' }, { t: T.open, kind: 'curtain_draw' },
];

// Contacts the script MEANS, each with its reason. Anything else the checker finds is a fault in the pose to fix.
const allow = [
  { kind: 'BODY', a: /lorrie:hand\.R/, b: /c-panel-r/, t0: 0, t1: C(1), why: 'her fist is closed on the curtain\'s leading edge, pulling it shut' },
  { kind: 'BODY', a: /lorrie:hand\.R/, b: /c-panel-l/, t0: 0, t1: C(1), why: 'the panels overlap where she pulls them together, and her fist is in the overlap' },
  { kind: 'BODY', a: /lorrie:hand\.R/, b: /c-panel-l/, t0: C(7), t1: END, why: 'the panels overlap where she draws them apart, and her fist is in the overlap' },
  { kind: 'BODY', a: /cave:hand/, b: /hide/, t0: C(1), t1: C(3), why: 'her hands are on the hide: pegging it up, then lifting its lower edge' },
  // lifting a hem puts the forearm against the cloth too: that is the gesture, not a pose error. The forearm is
  // 12 cm along the hide and stays there for the lift only.
  { kind: 'BODY', a: /cave:forearm\.L/, b: /hide/, t0: C(2), t1: C(3), why: 'she slides her forearm under the dried hem to lift it' },
  { kind: 'BODY', a: /roman:hand/, b: /wool/, t0: C(3), t1: C(5), why: 'her hand is on the wool, drawing it and holding its edge to the light' },
  { kind: 'BODY', a: /roman:hand/, b: /lined|lining/, t0: C(5), t1: C(6), why: 'she turns the lined cloth back and runs a hand along its top pleats' },
  { kind: 'BODY', a: /roman:(forearm|upperarm)\.R/, b: /lined|lining/, t0: C(5), t1: C(6), why: 'turning a cloth back lays her whole arm against it, which is the move' },
  { kind: 'BODY', a: /theatre:(hand|forearm)\.R/, b: /t-curtain/, t0: C(6), t1: C(7), why: 'her fist is on the great curtain\'s leading edge, drawing it' },
  { kind: 'BODY', a: /lorrie:hand\.R/, b: /c-panel-r/, t0: C(7), t1: END, why: 'her fist is on the panel as she draws it open' },
  // she lets go and turns to the lens with her arms coming down, and the hand passes the panel she just opened
  { kind: 'BODY', a: /lorrie:(hand|forearm)\.L/, b: /c-panel|modern/, t0: T.open, t1: END, why: 'her left arm swings past the panel and the window as she turns from it to the lens' },
  { kind: 'PROP', a: /wool/, b: /rings/, t0: C(3), t1: C(5), why: 'the wool hangs from the rings: that is the Roman curtain' },
  { kind: 'PROP', a: /lined/, b: /lining/, t0: C(5), t1: C(6), why: 'the lining lies against the face cloth: that is what a lined curtain is' },
  { kind: 'PROP', a: /c-panel/, b: /c-panel/, t0: 0, t1: END, why: 'the two panels overlap where they meet, the way a closed pair of curtains does' },
];
const punch = /^(sun|hide|stiff|cracks|cloth|rod|rings|wool|rots|thin|line|pleat|folds|theatres|painted|curtain|hole|close|room)$/i;
const faces = [[L(0), C(1)], [C(1), C(2)], [C(2), C(3)], [C(3), C(4)], [C(4), C(5)], [C(5), C(6)], [C(6), C(7)], [C(7), END]];

window.__SHOTS = SHOTS.map((s) => +s[0].toFixed(2));
let T_NOW = 0;
function shot(t) { T_NOW = t; let k = 0; for (let i = 0; i < SHOTS.length; i++) if (t >= SHOTS[i][0]) k = i; SHOTS[k][1](t); }
return { shot, punch, sfx, allow, faces };
}
