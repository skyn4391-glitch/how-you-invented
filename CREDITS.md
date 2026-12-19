# Credits and licences

## 3D people (engine/assets/*.glb)
Built with MPFB (MakeHuman for Blender) from the MakeHuman system assets and the "Skins 02" pack, released CC0
(public domain) by the MakeHuman community.

## Textures and sky (engine/assets/ph/)
Poly Haven (polyhaven.com), CC0: asphalt_02, brown_planks_05, brushed_concrete, concrete_pavement, fabric_pattern_07,
floor_tiles_06, grey_plaster, grey_roof_tiles, kitchen_wood, laminate_floor_02, leafy_grass, long_white_tiles,
red_brick_03, white_stucco, and the sky HDRI.

## Car (engine/assets/car/CarConcept.glb, used by the garage door example)
"Car Concept" from the Khronos glTF Sample Assets, CC BY 4.0, by Eric Chadwick / Darmstadt Graphics Group, based on
a CC0 model by Unity Fan. If your Short shows it, put this line in the description:
`Car: "Car Concept" by Eric Chadwick / Darmstadt Graphics Group, CC BY 4.0`

## Motion capture (engine/assets/anim/)
Universal Animation Library 1 and 2 by Quaternius (quaternius.com), CC0 1.0 (public domain): the walk, push, carry,
chop, sit, fall and other clips that `engine/motion.js` plays on the cast. Licence files sit next to the .glb files.

## three.js (engine/vendor/)
three.js r170, Copyright 2010-2024 three.js authors, MIT licence.

## Sound effects
Not included in the folder: `sfx/mix.py fetch` downloads each Short's picks from Freesound. Every pick is CC0 or
CC BY; `scripts/sfx_pick.py` prints the credit line for every CC BY one, for your video description. The garage door
example's sounds are listed in `sfx/SOURCES.md`.

## Models you add
If Claude downloads a free model for your Short, it writes it here with its licence. CC BY ones need a credit in the
video description.

## The LorrieEX cast (engine/assets/lorrie.glb, rider.glb, court.glb)
Built by `cast/build_cast.py`, run headless by `.github/workflows/cast.yml`, from **MPFB** (MakeHuman for Blender,
makehumancommunity.org, CC0 code and assets) and the **MakeHuman system assets** pack (CC0: skins, eyes, eyebrows,
eyelashes, teeth, hair and clothes) with the MPFB "default" rig. The kit's own three bodies are the same MakeHuman
cast; these three are adult women, which is the channel's casting (`shorts/lorrie-character.md`).
The bodies, hair, clothes and textures are CC0 (public domain), so no credit line is required; they are listed here
because the licence is checked, not assumed.

## The curtain Short
`shorts/curtain/` was written and built here: script, look, sound timeline and the two engine pages
(`engine/curtain.js`, `engine/curtain-shots.js`). Its set textures are Poly Haven CC0 (as above). Its sound effects
and music bed are Freesound recordings under CC0 or CC BY: `shorts/curtain/sounds.json` lists every pick with its
licence, recording id and author, and the CC BY ones need their credit line in the video description.

