// The hammock's look. Every Short has its own look file, chosen for its own place and story (see "Pick the look" in
// SKILL.md): copy this file to shorts/<object>/look.js and change every line. <object>.js reads it
// (`import LOOK from '../shorts/<object>/look.js'`, then `makeStage({ sun: LOOK.sun, grade: LOOK.grade })` and
// `await S.castFrom(LOOK)`), and `python3 scripts/lineup.py shorts/<object>` renders the cast side by side
// (shorts/<object>/out/lineup.jpg) to check the people before building.
export default {
  place: 'a suburban backyard: a lawn, two trees, the back of a white house, a wooden fence',
  time: 'late afternoon, low warm sun',
  grade: 'golden',                 // sunny, golden, overcast, cool, punchy, faded (stage.js GRADES)
  sun: [-0.62, 0.36, 0.6],         // direction the sunlight comes from (x, up, z)
  camera: 'handheld, 40-44 mm lens, eye level and low angles, push-ins on the parts',
  cast: {
    you:   { body: 'youx', height: 1.8, hair: 'ginger' },        // the cast's own clothes, untouched
    uncle: { body: 'neighbour', height: 1.8, hair: 'grey' },     // made wider per shot in hammock-shots.js
  },
};
