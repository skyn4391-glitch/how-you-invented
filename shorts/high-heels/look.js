// The look of "How you invented the high heel" for LorrieEX.
// A gallery of footwear history: soft daylight from high windows, cool stone and warm wood, so the shoes read as
// museum pieces and the five women read as the cast standing beside them.
// Every Short has its own look file (SKILL.md, "Pick the look").
//
// The cast is the five women MPFB built (cast/build_cast.py -> engine/assets/{lorrie,rider,court,sana,linh}.glb):
// Thai, Chinese, Japanese, Korean and Vietnamese. Each has her own face, build, colouring, brow and outfit, so a
// close-up tells them apart. Her clothes are built on her own measurements by engine/wardrobe.js (a skirt, a crop
// top, a dress, heels), with the LorrieEX mark printed on a hem.
export default {
  place: 'a museum gallery of footwear history: stone floor, plaster walls, high windows, lit plinths with glass cases',
  time: 'daytime, soft daylight from high windows, no direct sun on the floor',
  grade: 'cool',                    // sunny, golden, overcast, cool, punchy, faded (stage.js GRADES)
  sun: [-0.45, 0.72, 0.35],          // direction the daylight comes from (x, up, z)
  camera: 'handheld, 38-44 mm, eye level, slow push-ins on each shoe',
  cast: {
    // Lorrie, the channel's guide: Korean, black bob, jade crop top and a black pleated skirt
    lorrie: {
      body: 'lorrie', height: 1.72, hair: 'black', skin: 'olive', brow: '#241a17', iris: '#3a2414',
      outfit: { undress: true, top: { color: '#1f7a5e' }, skirt: { color: '#1a1a22', flare: 1.6, pleats: 24 },
                heels: { color: '#141418' } },
    },
    // the taller reenactment figure: Chinese, long-legged, a warm rust dress
    rider: {
      body: 'rider', height: 1.70, hair: 'black', skin: 'tan', brow: '#241a17', iris: '#3a2414',
      outfit: { undress: true, dress: { color: '#8c4a2a', flare: 1.7 }, heels: { color: '#3a2418' } },
    },
    // the courtly figure: Japanese, deep violet dress, a red heel
    court: {
      body: 'court', height: 1.68, hair: 'black', skin: 'olive', brow: '#2a1c18', iris: '#2f1d12',
      outfit: { undress: true, dress: { color: '#43265c', flare: 1.75 }, heels: { color: '#8d1f24' } },
    },
    // Thai, warm skin and a fuller mouth: an amber crop top with a cream skirt
    sana: {
      body: 'sana', height: 1.66, hair: 'brown', skin: 'tan', brow: '#2b1d16', iris: '#33200f',
      outfit: { undress: true, top: { color: '#d08a2e' }, skirt: { color: '#e8ddc8', flare: 1.7, pleats: 28,
                markColor: '#8a5a1e' }, heels: { color: '#6d4a2c' } },
    },
    // Vietnamese, petite and fine-boned: an ivory dress with jade heels
    linh: {
      body: 'linh', height: 1.62, hair: 'black', skin: 'light', brow: '#1f1714', iris: '#241608',
      outfit: { undress: true, dress: { color: '#efe9dc', flare: 1.8, markColor: '#2e6a56' },
                heels: { color: '#3f5c52' } },
    },
  },
};
