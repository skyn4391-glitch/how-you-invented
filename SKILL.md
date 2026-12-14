---
name: how-you-invented
description: Makes a 35-45 second "How you invented the ___" YouTube Short (the invention-ladder format) from just an object name, end to end on this computer - checks the object isn't taken, writes and checks the ladder script, writes the voice text, builds the scene in 3D with three.js (real people in a real place), cuts every shot on the voice, checks every frame, lays real recorded sound effects, and renders the 9:16 MP4. Use when someone says "make a how you invented Short about X", "/how-you-invented", "how you invented the X", or asks for an invention-ladder Short, even if they don't say "skill".
---

# How you invented the ___

The user typed something like `make a how you invented Short about <object>`. Make the whole Short, in this order,
from this folder. Each step says what to run. Tell the user in one line when each step starts and finishes.

The rules come from measuring the format's 50 original Shorts (34 passed a million views) against the same channel's
other Shorts. They are the spec: don't relax them.

**Before the first step, once:** run `python3 scripts/doctor.py`. If it prints MISSING lines, show the user the fixes
(or run `python3 scripts/doctor.py --fix` if they agree), and go on when it says READY.

**Windows, macOS and Linux all work.** The commands below are written for a bash-style shell (macOS and Linux terminals;
on Windows, Claude Code's own shell is Git Bash). On Windows, type `python` (or `py`) wherever this says `python3`. To
add a page option, use `--q="..."` at the end of a `node run.mjs` command (it works in every shell). On Linux with no
graphics card the 3D still renders, on the CPU, just slower: give the watchdog's time cap more room.

**Every render** runs under the watchdog (`scripts/watch.py`): it kills a render that stops making progress for 3 minutes or
passes its time cap, so nothing hangs. Long renders run in the background while you do the next thing.
**Paths under the watchdog:** watch.py runs the command from `engine/`, so paths INSIDE the command start from
`engine/` (`../shorts/<object>/...`), while the log path before `--` starts from where you are (`shorts/<object>/...`).
That's why the commands below mix the two. To run a script from elsewhere, give absolute paths.

---

## 1. Read objects.md
`objects.md` has the objects already taken (a copy of a taken object gets about 30K views instead of a million) and the
ones still open. If the user's object is on the Taken list, say so in one line and suggest three open ones that fit
the "good pick" test at the bottom of objects.md. If they didn't name one, pick from Open and say why in one line.
Pick on the object alone: demand, how much it bugs people, how it breaks, its real place. **Never favour an object
because the kit already has its set or props.** The kit is there to save time, not to choose the topic.

## 2. Search YouTube for "how you invented the <object>"
```bash
python3 scripts/check_taken.py "<object>"
```
OPEN (exit 0) = go on. TAKEN? (exit 1) = open the listed Shorts (titles alone can mislead) and, if one really is this
format, tell the user and pick another. Exit 2 (no yt-dlp) = search YouTube for the exact phrase with your web search
and look at the last two weeks of results.

## 3. Write shorts/<object>/script.txt
Folder name: the object in lowercase with dashes (`shorts/pizza-cutter/`). One voiced line per row; shot notes in
`[brackets]` on their own rows, above the line they belong to. Read `shorts/hammock/script.txt` and
`shorts/garage-door/script.txt` first: they are two finished examples.

The ladder, every hit uses it:
- **Line 1 is a motive, never a fact.** "You", a want or a pain everyone knows ("You just want a nap in your backyard,
  but the ants keep biting you."). Four of the six biggest hits open on a friend who keeps trying to watch you shower.
- **Crude fix, then it breaks physically.** "So you put a plank across two lawn chairs." "Until the chairs fold up and
  snap shut on your hand."
- **A failure can leave a mark that stays** (a bandage, a wet shirt, soot, a dent in the wall) when it fits the
  story. That's an option, never a default: most objects' failures don't need an injury. If you use one, say so in
  the shot note ("from here to the end").
  A mark on the body has to move with the body. Paint it on the skin, or fit it to the part it covers; never a
  blob or a ring stuck to one bone, which floats off as soon as the joint bends. `HANDWRAP` in `engine/hammock.js` is
  one way to do it: every vertex that moves with the chosen bones (there, the wrist and palm) takes a new colour and
  texture in the material, so it follows every grip. The same trick works for soot on a face, a wet patch on a shirt,
  a bruise or a cast.
- **A better fix each time**, something you can watch being built ("So you <build verb> ..."). A one-word payoff
  between fixes ("Clever!", "Genius!") is allowed, not required.
- **Every rung LOOKS closer to the finished object than the last**: a new material, a new shape, a new part. Not the
  same prop with extras bolted on. **The last rung IS the modern object everyone recognises** (for a bathtub: a
  white enamel tub with taps, a drain and a plug). If three or more rungs reuse one base prop, the ladder isn't
  climbing: rethink it. Write what each rung looks like in its shot note.
- **At least four fixes and three physical failures.**
- **The ending loops to line 1** (the same person or problem comes back) or says "Congratulations. You just invented
  the ___."
- 120-140 words. Write for the ear: short spoken sentences, no colons, dashes or brackets in voiced lines, no numbers
  written as digits. US English.

**The two examples show the shape, they are not a template.** The hammock and the garage door are two ways to do
it. Don't carry their injuries, gags, payoff words, cast or sets over to another object unless they truly fit it.

## 4. Run check_script.py
```bash
python3 scripts/check_script.py shorts/<object>
```
It fails a fact opener, fewer than four buildable fixes or three physical failures, and an ending that neither loops
nor says "invented". Fix every FAIL and re-run until it says OK. Show the user the script and the check result.

## 5. Write vo.txt (the user's voice)
```bash
python3 scripts/timing.py shorts/<object>
```
This writes `vo.txt` (the exact words for the voice), and a word clock (`timing.json`, `timing.js`) from the text at
3.55 words a second, voice starting at 0.08 s, the Short ending 0.30 s after the last word. Every cut in the scene is
keyed to this clock, so you can build the whole Short before the voice exists. Run check_script.py again: it now also
checks the pacing.

Tell the user, in one line, that the voice is the one thing that is theirs, and offer the three ways, ElevenLabs first:
1. **ElevenLabs, made for them here** (the best sounding, and the most exact cuts). It needs their own ElevenLabs API key
   in the environment variable `ELEVENLABS_API_KEY`, and it uses about one ElevenLabs credit per character of
   `vo.txt`, so ask before every run and say the character count. List their voices, let them pick one, then:
   ```bash
   python3 scripts/voice_elevenlabs.py --list
   ```
   ```bash
   python3 scripts/voice_elevenlabs.py shorts/<object> --voice <voice id>
   ```
   It writes `voice.wav` (first word at 0.08 s) and `words.json` with every word's exact time from ElevenLabs.
2. **ElevenLabs on its website** (elevenlabs.io): paste `vo.txt`, download the MP3, save it as `shorts/<object>/voice.mp3`.
3. **Their own voice**: read `vo.txt` with a short pause between lines, save it as `shorts/<object>/voice.wav`
   (or .mp3/.m4a).

Any time before step 7. Then keep going: don't wait for it.

Never make the voice any other way: no built-in system voice (macOS `say`, Windows SAPI, espeak, Piper) and no local
TTS model, not even as a placeholder. A robotic read makes the whole Short sound cheap. Until the user's voice exists, the
Short runs on the text clock with no voice, and that is fine.

## 6. Build the scene in three.js
One page per Short in `engine/`: `<object>.html`, `<object>.js` (the world: set, props, cast) and
`<object>-shots.js` (the film: every shot keyed to the word clock). **Copy the hammock files for the file structure
only** (`hammock.html`, `hammock.js`, `hammock-shots.js`): change the names, the timing import and the world. Build
the object's own real place (a bathroom, a kitchen, a pool, a store) from scratch or from free CC0 models. Reuse a kit
set only when it IS the right place for this object, never because it's already there. `garage.js` + `shots.js` are a
second, bigger example (a house, a car, a door that rolls up), built on an older engine: the checkers can't run on it,
so read its script for the shape and copy no code from it. The hammock is labelled, has its allow list and passes.

**Pick the look before you build.** Light and grade carry more of the quality than any prop. Flat noon light makes
everything read as a cheap render. Choose the light that suits this story and place (a low warm sun with long shadows,
a soft overcast day, dusk with lamps coming on, a bright kitchen, a dim garage) and write it in
`shorts/<object>/look.js` (`time`, `grade`, `sun`). Don't settle on one from words: render the same 4-6 moments in 2-3
looks side by side and pick by eye. The hammock page reads `?grade=<name>&sun=x,y,z` so a look can be tried without
editing anything (`node run.mjs <object>.html stills <outdir> 2,9,20 --q="grade=overcast&sun=-0.3,0.8,0.5"`); give your
page the same two lines. The grades are in `stage.js` (`GRADES`: sunny, golden, overcast, cool, punchy, faded), and
you can add your own. The hammock's golden afternoon is one good answer for a backyard, not the house style: the next
object should look like its own place. A low or warm sun can double the frame time, so budget the film render.

The kit (all in `engine/`, read the top comment of each file):
- `stage.js`: renderer, sky and sun, soft shadows, ambient occlusion, depth of field, film grade, the handheld camera
  (`camAt`, `shakeAt`), the cast loader, captions and the film hooks. `S.film({...})` at the end of `<object>.js`.
- `moves.js`: `stand`, `walk` along a path, `lieAt` (lying or sitting up anywhere: ground, hammock, bed, a tub; the
  toes point away from what he lies on, the knees bend toward the sky, `o.knee` to aim them yourself), `sitAt`, `bend`, `settle(P, ground)` (a body lying or fallen on the ground rests ON it: call it
  after `lieAt` on the grass or the floor, so no heel or cheek sinks in).
- `check.js`: the checkers every Short must pass (see "Run the checkers" below).
- `rig.js` + `life.js`: the people (posable bones, IK arms and legs, look, eyes, jaw, lids, hands) and keeping them
  alive (breathing, weight shift, blinks, glances, gestures like thumbs up, reactions like laugh or startle).
  Give `life.gesture(P, t, 'thumbs', t0, { at: cameraPosition })` the camera, so the fist faces the viewer and the
  thumb points at the sky whether he stands, sits in a tub or lies on his back.
  Letting go of something or reaching out from rest: `const keep = P.snap(P.armBones('R'))`, pose the new arm, then
  `P.mix(keep, 1 - u)` as u goes 0 to 1, so the arm travels instead of jumping in one frame.
- `wear.js`: glasses, caps, beanies, and `wear(P, 'brace')`, a neck brace fitted to that person's own neck (use it,
  not the plain tube in `props.js`, which cuts the chin). With the brace on, `P.look` won't tip the head into it.
- `motion.js`: real motion capture on our people: 88 CC0 Quaternius clips (`Walk_Loop`, `Walk_Carry_Loop`,
  `Push_Loop`, `TreeChopping_Loop` for chopping or sawing, `Fixing_Kneeling` for building on the ground, `PickUp_Table`,
  `Hit_Head`, `Hit_Chest`, `Hit_Knockback`, `Death01` for a fall, `Sitting_Enter`, `LayToIdle` for getting up,
  `Consume` for drinking, `Idle_FoldArms_Loop`, `Yes`, `Idle_No_Loop`, `Interact`, `OverhandThrow`, `Jump_Start`...;
  the full list: open `lab.html?view=clip`, `window.__clips`). `const lib = await loadMotions(); const mo =
  retarget(you, lib);` once, then in a shot `mo.play('Push_Loop', t - t0)` (or `mo.seq([[clip, start, end], ...], t)`
  for a chain with crossfades), and after it the usual `reachTo` / `hold` / `touch` to put the hands exactly on the
  grip points. **Any body motion that has a clip uses the clip**; hand-posed IK alone looks stiff and fake.
- `face.js`: expressions on the face bones: `face(you, 'pain')`, or on a beat `faceOn(you, t, 'shock', T.crack,
  { hold: 1 })`. happy, smug, effort, shock, pain, relief, cold, angry, worried, disgust, sleepy, or a mix of parts
  (`{ smile: 0.6, browUp: 0.4 }`). Call it after the body pose. Wider shots need `amt` 1.3-1.6 to read.
- `fx.js`: effects as pure functions of t: `const FX = makeFX(S)`, then `FX.add('sawdust', { t0, t1, at })`, and
  `FX.update(t)` in the film's `reset(t)`. sawdust, splinters (wood chips that land and stay), sparks (orange streaks),
  dust (a puff on an impact), splash, smoke, steam, sparkle (a star glint on the finished thing). `at` can follow a
  moving point: `at: (t) => SAW.localToWorld(V(0.3, -0.07, 0))`.
- `tools.js`: hammer, mallet, axe, handSaw, screwdriver, ratchet, each with its right hold built in:
  `you.hold('R', H, H.userData.hold)`. A tool you build yourself gets `userData.tool` so the TOOL check can test it.
  A bolt, nut or screw is turned with a tool (the ratchet's `userData.socket` goes on the head), never by a bare fist:
  a fist on a bolt head hides the very thing the line is about.
- `lab.html`: the test bench. Try a kit piece alone before it goes in a Short: `lab.html?view=face&face=pain`,
  `?view=clip&clip=Push_Loop&t=0.4`, `?view=fx&kind=sparks&t=0.15`, `?view=tool` (`&bad=1` holds it upside down).
  Render one with `node run.mjs lab.html views <outdir> face "face=pain"`.
- `street.js`: set pieces (textured walls, floors and grass from `assets/ph/`, trees, hedges, foliage, doors, windows),
  `house.js` (a hollow two-storey house), `props.js` (a few ready props: bandages, a neck brace, garage parts),
  `car.js` (a real car model).
- The cast in `assets/`: `youx` (the ginger lead), `neighbour` (short, round, grey), `brother` (tall, in a suit).

**If there's no set or prop for it in the kit:** build it from boxes, cylinders, tubes and canvas textures like the
hammock's chairs, sheet, net and steel frame, or grab a free model online: Poly Haven (polyhaven.com/models, CC0),
Kenney (kenney.nl, CC0), Quaternius (quaternius.com, CC0) or the Khronos glTF samples (check each one's licence).
Download the .glb/.gltf into `engine/assets/`, load it with `GLTFLoader` (see `car.js`), and write it into
`CREDITS.md`. Anything CC-BY needs a credit line in the video description. Never use a model without a licence you
checked.

The rules for the pictures (from the hits):
- **A real place with people in it.** An object on a plain background gets about a fifth of the views.
- **Every fix is built around the guy**: the new part appears with him in the shot, then the camera cuts in close on
  the part (the knot, the hinge, the bolt), then back to him.
- **One shot shows the inside** of the mechanism (through a removed wall, or close inside the part) if it has one.
- **The first second is the hook.** On frame 0 he is already doing something big and visible, big in frame; the
  camera is moving; the first event (a splash, a snap, a crash) lands by 0.5 s. A man crouched still for 1.5 s and
  viewers swipe away. The checker's HOOK test measures all three.
- **Cause, then consequence.** Every failure shows HOW it happens, readably (the hoop snaps, the stave springs up off
  the floor into his face), then the result. A mark from it (if any) appears after the hit, never on the same frame:
  show the aftermath beat, or let it be there after a cut. And every line's claim is on screen: "the sun heats it"
  means we see the sun, shimmer on the tank, steam.
- **Every action leaves an effect** (`fx.js`): sawdust and splinters for a saw, sparks for metal, a dust puff on every
  impact, splashes that wet things, steam, smoke. No tool use or impact without one.
- **Faces act** (`face.js`): every failure and every payoff has an expression on his face, keyed to the word (pain on
  the hit, shock on the crack, relief or smug on "Clever!"). A neutral face through an emotional line reads as fake.
  List those lines in `faces` (below) and the FACE check holds you to it. Don't hold a close-up staring into the lens
  unless the expression is strong.
- **Props are introduced before they matter** (the pipe is seen coming off the tank before it pours) and nothing
  stands in the background unexplained. **Built props are solid**: no gaps between panels, no holes. Look at each one
  from a few angles with the free camera, or use a real CC0 model.
- **No placeholder props on screen.** A sphere for a knot, a plain cylinder for a can, a lump for a bandage all
  read as unfinished. Build the real silhouette: lathe profiles for anything round (a domed base, a neck, a rim),
  tabs, seams, printed labels on canvas textures, a knot as a knot (`TorusKnotGeometry`). The closer to the lens, the
  more detail: anything he drinks from or holds up to the camera is the most-looked-at thing in its shot. The
  hammock's `sodaCan()` shows the level.
- **Every shot acts.** A man standing still holding a thing is a dead shot even with the right prop in his hands.
  Make the action big enough to read on a phone: lean the whole body back into a pull (`M.bend` about -0.13 to -0.16)
  with a sharp yank on the word, lean in to a shove (+0.2), step into a swing. Keep the hands ON the thing while he
  leans: if the lean pulls them off, stand him closer, never paper over it with an allow entry.
- **Held things sit in the hands.** Whatever he is tying, pulling or carrying is placed at the hands every frame (the
  knot at the middle of his two fists), and any copy of it elsewhere is hidden.
- **Reveals face the camera.** The finished object's shot has him three-quarters to the lens, presenting it or proud
  (hands on hips, a hand on the object), with the head turning to the camera on the beat. Never a reveal from behind,
  and no stiff straight-arm point.
- **Close-ups are clean.** Nothing big and blurry crosses the frame: a second hand, an elbow or a shoulder in front of
  the lens ruins a close-up. Drop it out of shot (let that arm hang) or move the camera. A tight shot of the back of a
  head reads as a mistake, not a choice.
- **Arms never pass through the body.** The checker's SELF test catches most of it, but plan for it: lying on his
  back, the far arm is out of reach, and IK straightens the near arm right through the chest to get there. Give any
  hand that crosses the body a target it can reach with the elbow bent, and lift its path over the chest on the way
  (an arc, not a straight line). Gestures made lying down stay on their own side of the body.
- **Put the work where his hands can reach it.** Standing, a hand reaches about 0.6 m from the shoulder: a bolt at
  knee height means kneeling (the `Fixing_Kneeling` clip), and then his knees and back block most close-ups. Raise the
  part to chest height on the prop, or plan the kneel shot wide. `reachTo` returns how far the hand is still off:
  over 2 cm, move the body, don't fight the camera.
- **Anything he uses is in his hand, the right way round.** Hold it with `P.hold(side, prop, { grip, bar, fwd })`
  (rig.js): the prop is parented to the hand bone, so it moves with the hand. `bar` is the prop's own direction that
  comes out of the thumb side of the fist (a hammer's head), `fwd` the direction its working side faces (along the
  fingers). The kit's tools carry both (`tools.js`); for your own, set `userData.tool` and the TOOL check tests it. A hand that pushes or rests on something
  goes there with `P.reachTo(side, point)`, which lands the palm on the point (`P.arm` puts the WRIST there and leaves
  the hand 5-10 cm off), plus `P.touch('palm.L', thing, point)` so the checker knows. A straw or a glass at the mouth:
  `P.touch('lips', glass, strawTip)`.
- **When the body moves, the feet walk.** Use `walk` (or the `Walk_Loop` / `Push_Loop` / `Walk_Carry_Loop` clips) for
  any move across the floor; never slide a standing pose. A push is a lean and steps, both hands on the thing.
- **Faces in frame.** Every shot about him shows his face unless the action is the point. Nobody stands frozen.
- **Every shot starts right before its action** and shows what the voice says at that moment.
- **Captions** are automatic: 1-3 white bold words in the middle, the punch words (the `punch` list) in yellow.
- **Sound events**: list `{ t, kind }` for every hit, slam, rip and click in the `sfx` array, at the frame it happens.
- Put the shots' start times in `window.__SHOTS` (the hammock does it for you) so the shot check below works.
- **Name every prop for the checker** before `S.film`: `S.label({ you, SAW, BUCKET, TUB })`, and the set with
  `S.label({ floor, walls, yard }, { set: true })`. Unnamed things show up in its report as "BoxGeometry".

Check every shot with stills while you build (3 per shot: just after the cut, the middle, just before the next cut):
```bash
python3 scripts/watch.py shorts/<object>/out/stills.log 900 -- node run.mjs <object>.html shotstills ../shorts/<object>/out/st
```
```bash
python3 scripts/shotsheet.py shorts/<object>/out/st
```
Re-check single shots with `... shotstills ../shorts/<object>/out/st 3,7,12`. Look at every sheet. Fix a shot when
the face is cut off, the action is hidden or happens off frame, someone faces away at the moment that matters, or the
frame is mostly wall. Usually it takes two or three rounds. Stills only catch framing: phasing, hands and motion are
what the checkers below are for.

To look at any moment from anywhere (a hand you can't see, the back of a prop), use the free camera:
`<object>.html?film=1&dbgcam=x,y,z,lx,ly,lz` (where the camera is, then the point it looks at; `&dbgfov=30` to zoom).
For a still from it: `node run.mjs <object>.html stills <outdir> 12.4 --q="dbgcam=1,1.5,2,0,1,0"`.

A `//` comment in the middle of a one-line statement swallows the rest of the line and the page fails to load: put
comments at the end of a line, or use `/* */`.

### Run the checkers (required, before anyone sees anything)
```bash
python3 scripts/watch.py shorts/<object>/out/check.log 600 -- node run.mjs <object>.html check ../shorts/<object>/out/check.json
```
It poses the whole Short every 0.05 s without rendering (seconds, not minutes) and lists, with times, everything the
camera can see going wrong:
- **BODY**: a limb through anything (thin sheets too), skin inside a solid, a ring or a pipe, or a thing inside the
  body (a match through the palm, a neck brace through the jaw). **SELF**: his hand or arm inside his own body or legs (the chest is measured
  from the shirt he wears in that pose, so an arm laid through his chest is caught, not just one near the spine).
- **PROP**: two solid things inside each other. **FLOOR**: a person or a prop below the ground.
- **GRIP**: something held (`P.hold`) or touched (`P.touch`) more than 2 cm off the hand or the lips.
- **GLIDE**: a planted foot sliding over the ground. **FLOAT**: a prop hanging still in mid-air with nothing under it.
- **POP / VANISH**: a prop (a bandage, a tool) appearing or disappearing mid-shot with no cut.
- **TOOL**: a held tool the wrong way round (head out of the pinky side, the face or blade toward him).
- **HOLE / GAP**: a prop part that is open and one-sided (you see through it from behind), or a slit between two
  sheet parts of one object (flared panels splitting apart at the top). Close it, overlap the parts, or make the
  material `THREE.DoubleSide`; `userData.open = true` only for a part that's open on purpose and never seen from behind.
- **FACE**: a blank face on an emotional line, for anyone whose face is big enough to read. List the emotional lines
  as `faces: [[T.snap, T.snap + 1.2], ...]` next to the allow list in the shots file.
- **HOOK**: the first second has no movement, a still camera, or no event by 0.5 s.

**Zero unexplained problems before you render the film or show anyone a single still.** A contact the script means
(the saw cutting the barrel, the tank crashing through the roof) goes in the allow list with its reason:
`S.film({ ..., check: { allow: [{ kind: 'PROP', a: /saw/, b: /barrel/, why: 'the saw is cutting it' }], ground } })`
(`ground: (x, z) => height or null` when the ground isn't flat at 0). Never allow something just to pass: fix the
pose. A prop mounted on something (a tap on a wall) gets `userData.fixed = true` so FLOAT leaves it alone. Keep the
allow list in the shots file, keyed to the word clock (`t0: T.rip, t1: T.land`), and return it with the shots, as
`hammock-shots.js` does: every entry there says what the viewer sees and why it is meant.
**Reach is checked only where you declare a contact.** A hand that "takes" something with no `P.hold` or `P.touch`
is never measured, so declare the grab, and put things within an arm's length (about 0.6 m from the shoulder): the
hammock's first cup holder sat 1.1 m from his shoulder and nothing caught it until a still showed the arm short.

## 7. Cut every shot on the voice
Only once the checkers pass, render the film (30 fps, 1080x1920) in the background:
```bash
python3 scripts/watch.py shorts/<object>/out/film.log 3600 -- node run.mjs <object>.html film ../shorts/<object>/out/silent.mp4
```
When the voice exists, put every cut on the real read, then render the film again. If `voice_elevenlabs.py` made
it, `words.json` is already there: skip `align.py`. Otherwise:
```bash
python3 scripts/align.py shorts/<object>
```
```bash
python3 scripts/timing.py shorts/<object> --words shorts/<object>/words.json
```
(`align.py` uses the pauses between lines; `--whisper` places every word exactly if `faster-whisper` is installed.)
Until the voice exists, the cuts sit on the text clock from step 5: say so plainly. The real read moves every cut, so
run the checkers again after re-timing.

## 8. Check every frame
```bash
python3 scripts/framecheck.py shorts/<object>/out/silent.mp4 shorts/<object>/out/check
```
It makes contact sheets at 6 frames a second, finds dead stretches and counts the cuts. Look at every sheet, every
cut. The targets from the hits: voice in by 0.1 s, a new shot every 2.4-3.0 s, ends 0.24-0.38 s after the last word
(the two worst sat in silence for about a second). Passing the numbers is the floor: fix the three worst defects you
see, re-render, and only then show it. Before showing it, watch the video itself at full speed once, start to finish:
the checkers catch phasing and hands, not a dead face, a confusing gag or a fake-looking move.

**Zero problems from the checker is the floor, not the finish.** Things it passed that still looked wrong: an arm
buried in a chest in the first second, a bandage floating off a bent wrist, a huge blurred hand across a close-up, a
plain cylinder standing in for a can. So, on top of the sheets:
- Step through the first 3 seconds frame by frame. Viewers decide there, and that's where a fault costs the most.
- Every frame where an arm crosses or rests on a body: look at it again from a second angle with the free camera
  (`dbgcam`), top-down or from the side. From the film camera, an arm inside a chest can look like an arm on it.
- Every close-up, frame by frame, for anything big and blurry at the edge of the frame.
- Ask of each shot: would this pass as a real 3D short, or does something in it look unfinished? Fix those first.

**When a fix fails twice, change the method, not the numbers.** Rings parented to the wrist floated off the hand in
two different tunings; painting the wrap on the skin fixed it at once. Two failed tweaks mean the approach is wrong.

## 9. Lay the sound effects
Real recordings only (CC0 or CC-BY from Freesound), one sound per kind of action, never synthesised. Hunt each kind
in the `sfx` list; the hunter ranks clips by how clean the background is (studio foley sits 55+ dB under its peak,
phone field recordings with traffic or talking 25-40):
```bash
python3 scripts/sfx_hunt.py shorts/<object>/sfxhunt <kind> "query one" "query two"
```
```bash
python3 scripts/sfx_pick.py shorts/<object>/sfxhunt shorts/<object>/sounds.json
```
```bash
cd engine && node run.mjs <object>.html events ../shorts/<object>/out/events.json
```
```bash
cd sfx && python3 mix.py fetch --sounds ../shorts/<object>/sounds.json && python3 mix.py cut --sounds ../shorts/<object>/sounds.json && python3 mix.py mix ../shorts/<object>/out/events.json ../shorts/<object>/out/sfx.wav --sounds ../shorts/<object>/sounds.json
```
**Read the picks' titles before mixing.** The hunter ranks by how clean the recording is, not by what it is: on the
hammock the top "can drop" was a water droplet and the top "rope creak" a balloon. Swap any pick whose title isn't
the right thing: `python3 scripts/sfx_pick.py shorts/<object>/sfxhunt --list` shows every kind's top 6 numbered
#1-#6, and `can_drop=3` takes #3. A kind with no candidates: hunt again with plainer words for what the sound IS
("wood board drop", not "board slaps face"), or reuse the nearest kind you already have.

Claude can't hear: build the sound board (`python3 scripts/soundboard.py shorts/<object>/sounds.json shorts/<object>/sfxhunt sfx/cuts shorts/<object>/out/soundboard`)
and ask the user to listen to every row before the Short ships. Pick another rank for a bad one
(`sfx_pick.py ... chair_snap=2`) and mix again.

Then the finished Short: with the voice, effects ducked 6 dB under it and levelled to -14 LUFS,
```bash
cd sfx && python3 mix.py final ../shorts/<object>/out/events.json ../shorts/<object>/voice.wav ../shorts/<object>/out/mix.wav --sounds ../shorts/<object>/sounds.json
```
```bash
ffmpeg -y -i shorts/<object>/out/silent.mp4 -i shorts/<object>/out/mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest shorts/<object>/out/<object>.mp4
```
Without a voice yet, mux `sfx.wav` the same way as `<object>_rough.mp4` and say plainly that it has no voice.

**Finish** by telling the user: where the MP4 is, its length, the frame-check numbers, what you fixed after looking,
what is still rough, and the credit lines for the description (every CC-BY sound or model).

---

## What a finished Short has
- 35-45 s, 9:16, voice from 0.08 s, ends right on the punchline and loops into line 1.
- Real people in a real place; every fix built around the guy; a close-up on each new part.
- A hook in the first second; failures you can see happen; an effect on every action; a face that acts on every
  failure and payoff; real motion (clips) wherever the body moves.
- A ladder that visibly climbs and ends on the real modern object, shown off to the camera.
- A chosen light and grade that suits the place; real-looking props (no stand-in shapes); bodies that act; clean
  close-ups.
- Captions 1-3 words in the middle; a real recorded sound on every hit.
- The checkers run with zero unexplained problems, a frame check you actually looked at, and the three worst defects
  fixed.
