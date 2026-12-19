// The look of "How you invented the curtain" for LorrieEX.
// The Short travels through four places, so no single grade can carry it: the set is built for a bright modern
// room (the window is the light source and the curtain's whole reason to exist), and the room, the cave, the Roman
// villa and the stage are dressed separately in curtain.js. The sun sits high and to the left, so the daylight comes
// through the window and leaves the curtain in a readable shadow rather than a silhouette.
// Every Short has its own look file (SKILL.md, "Pick the look").
export default {
  place: 'a bright modern room with one tall window; a cave mouth; a Roman villa room; a lit stage',
  time: 'daytime, hard daylight through one window, the rest of the room in soft shade',
  grade: 'cool',                    // sunny, golden, overcast, cool, punchy, faded (stage.js GRADES)
  sun: [-0.62, 0.66, 0.42],          // direction the daylight comes from (x, up, z): high, from the window side
  camera: 'handheld, 35-45 mm, eye level, pushes on the cloth and on faces',
  cast: {
    // Lorrie, the channel's recurring guide (shorts/lorrie-character.md): late 20s, black bob, jade jacket, gold hairpin
    lorrie: { body: 'lorrie', height: 1.70, hair: 'black', skin: 'olive',
              top: '#2f6b52', bottom: '#24242a', shoes: '#191a1e' },
    // the reenactment figures: adult women in period dress, each clearly labelled a dramatisation on screen
    cave:   { body: 'rider', height: 1.68, hair: 'black', skin: 'tan',
              top: '#8a6a44', bottom: '#6d5334', shoes: '#4a3227' },
    roman:  { body: 'court', height: 1.72, hair: 'black', skin: 'olive',
              top: '#b8693f', bottom: '#d9cdb4', shoes: '#5a4432' },
    theatre:{ body: 'rider', height: 1.70, hair: 'black', skin: 'tan',
              top: '#5b2b4a', bottom: '#33203a', shoes: '#2a2029' },
  },
};
