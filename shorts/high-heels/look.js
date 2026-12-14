// The look of "How you invented the high heel" for LorrieEX.
// A gallery of footwear history: soft daylight from high windows, cool stone and warm wood,
// so the three shoes read as museum pieces and Lorrie reads as the guide standing beside them.
// Every Short has its own look file (SKILL.md, "Pick the look").
export default {
  place: 'a museum gallery of footwear history: stone floor, plaster walls, high windows, lit plinths with glass cases',
  time: 'daytime, soft daylight from high windows, no direct sun on the floor',
  grade: 'cool',                    // sunny, golden, overcast, cool, punchy, faded (stage.js GRADES)
  sun: [-0.45, 0.72, 0.35],          // direction the daylight comes from (x, up, z)
  camera: 'handheld, 38-44 mm, eye level, slow push-ins on each shoe',
  cast: {
    // Lorrie, the channel's recurring guide (shorts/lorrie-character.md): late 20s, black bob, jade jacket, gold hairpin
    lorrie: { body: 'youx', height: 1.72, hair: 'black', skin: 'olive',
              top: '#2f6b52', bottom: '#24242a', shoes: '#191a1e' },
    // the reenactment figures: adult women, period dress, clearly a dramatisation and not archival footage
    rider:  { body: 'neighbour', height: 1.68, hair: 'black', skin: 'tan',
              top: '#7b4630', bottom: '#5e3a2a', shoes: '#4a3227' },
    court:  { body: 'brother', height: 1.70, hair: 'black', skin: 'olive',
              top: '#3a2c50', bottom: '#2a2036', shoes: '#8d1f24' },
  },
};
