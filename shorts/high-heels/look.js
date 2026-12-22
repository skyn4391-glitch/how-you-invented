// The look of "How you invented the high heel" for LorrieEX.
// A gallery of footwear history: soft daylight from high windows, cool stone and warm wood, so the shoes read as
// museum pieces and the five women read as the cast standing beside them.
// Every Short has its own look file (SKILL.md, "Pick the look").
//
// The cast is the five women MPFB built (cast/build_cast.py -> engine/assets/{lorrie,rider,court,sana,linh}.glb):
// Thai, Chinese, Japanese, Korean and Vietnamese, each with her own face, build, colouring and brow, so a close-up
// tells them apart. Until now this file cast the skill's own kit bodies, which are MEN: the guide in the film was a
// man in a green shirt. That is what this fixes.
export default {
  place: 'a museum gallery of footwear history: stone floor, plaster walls, high windows, lit plinths with glass cases',
  time: 'daytime, soft daylight from high windows, no direct sun on the floor',
  grade: 'cool',                    // sunny, golden, overcast, cool, punchy, faded (stage.js GRADES)
  sun: [-0.45, 0.72, 0.35],          // direction the daylight comes from (x, up, z)
  camera: 'handheld, 38-44 mm, eye level, slow push-ins on each shoe',
  cast: {
    // Lorrie, the channel's recurring guide: Korean, late 20s, black bob, jade top, gold hairpin
    lorrie: { body: 'lorrie', height: 1.72, hair: 'black', skin: 'olive', brow: '#241a17',
              top: '#2f6b52', bottom: '#24242a', shoes: '#191a1e' },
    // the taller reenactment figure: Chinese, long-legged, warm brown period dress
    rider:  { body: 'rider', height: 1.70, hair: 'black', skin: 'tan', brow: '#241a17',
              top: '#7b4630', bottom: '#5e3a2a', shoes: '#4a3227' },
    // the courtly figure: Japanese, long hair, deep violet, a red heel
    court:  { body: 'court', height: 1.68, hair: 'black', skin: 'olive', brow: '#2a1c18',
              top: '#3a2c50', bottom: '#2a2036', shoes: '#8d1f24' },
    // Thai, high cheekbones and a fuller mouth: warm skin, amber and cream
    sana:   { body: 'sana', height: 1.66, hair: 'brown', skin: 'tan', brow: '#2b1d16',
              top: '#c08a3e', bottom: '#3b2b25', shoes: '#6d4a2c' },
    // Vietnamese, petite and fine-boned: pale skin, ink-black hair, ivory and jade
    linh:   { body: 'linh', height: 1.62, hair: 'black', skin: 'light', brow: '#1f1714',
              top: '#e6dfd0', bottom: '#2e3b3a', shoes: '#3f5c52' },
  },
};
