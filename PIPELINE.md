# The LorrieEX pipeline

This repository is a private mirror of the How You Invented skill (release `v3`), plus the
channel's own Shorts, its cast, and the CI that makes them on a phone. `MIRROR.md` explains the
mirror. Upstream `README.md`, `SKILL.md`, `LICENSE` and `CREDITS.md` are unchanged and still the
authority on how a Short is made: read `SKILL.md` first.

## What is here that upstream does not have

```
.github/workflows/
  unpack.yml   (already run) put release v3 of the skill into this repository
  cast.yml     builds the channel's own cast with MPFB in Blender, headless: adult women
  voice.yml    demo narration + word clock, committed back
  audio.yml    hunts a Short's sound effects on Freesound and writes its sounds.json
  check.yml    the gate: script rules, a 12-frame smoke render, stills, the checker, one job per Short
  render.yml   a Short's film, in parallel shards, attached to a release
  curtain.yml  the whole curtain Short in one run: voice, clock, sounds, film, score, MP4
scripts/
  voice_free_tts.py     the free offline demo voice
  timeline_audio.py     score + effects + narration on a timeline (a 45 s Short needs this)
  probe_render.py       numbers on a finished render: flat frames, frozen stretches, length
cast/build_cast.py      MPFB -> engine/assets/{lorrie,rider,court}.glb
shorts/high-heels/      the channel's first Short
shorts/curtain/         the second: script, look, sound timeline
shorts/lorrie-character.md
engine/curtain.{html,js}, engine/curtain-shots.js
```

## The cast

The skill's kit ships three **male** MakeHuman bodies (`youx`, `neighbour`, `brother`). The channel's
casting is adult women, so `cast/build_cast.py` builds three of them with MPFB (the same MakeHuman
project the kit's bodies came from, so the bone names and the rig are identical and `engine/rig.js`
loads them with no changes). `cast.yml` runs Blender headless on a runner: MPFB from
extensions.blender.org, the MakeHuman system assets pack, three phenotypes, a skin, eyes, brows,
lashes, teeth, hair and clothes each, exported as GLB and committed to `engine/assets/`.

Until that job has run, `shorts/*/look.js` cannot load those bodies and the scene will fail on
`assets/lorrie.glb`. Run `cast` first (Actions -> cast -> Run workflow), then the Short.

## The order a Short goes through

1. **`cast.yml`** once, when the cast changes. About 10 minutes.
2. **`curtain.yml`** for the curtain Short (or `voice.yml`, `audio.yml`, `render.yml` for any other).
   It runs `timing.py`, makes the placeholder narration, re-times the cuts on the measured read,
   hunts the sounds, renders the film in 12 parallel frame shards, lays the score and the effects
   with `timeline_audio.py`, muxes, frame-checks, and attaches the MP4 to release `curtain-v1`.
3. **`check.yml`** on every push, one job per Short: fails on a broken ladder or pacing rule, then
   smoke-renders 12 frames, renders a still of every shot, and runs the clip checker. Read its log
   before spending render minutes.

Every cut is keyed to `timing.js`, so a better voice only means running the voice step again: the
shots move themselves onto the new read.

## The demo voice

`scripts/voice_free_tts.py` uses Piper (free, offline, no account) to make a **placeholder**
narration. It exists so the film can be cut and watched before the real voice is recorded; the
workflow says so in its log and `shorts/<short>/VOICE.md` says so in the folder.

SKILL.md is explicit that the real Short wants the channel's own voice. Replace it, then re-run the
voice step:

- ElevenLabs, the best sounding and the most exact cuts: set `ELEVENLABS_API_KEY` as a repository
  secret and run `scripts/voice_elevenlabs.py` (see SKILL.md step 5), or
- record `shorts/<short>/vo.txt` yourself and drop it in as `shorts/<short>/voice.wav`, then run
  `timing.py <folder> --words <folder>/words.json`.

## Sound and music

`shorts/<short>/sounds.json` holds one real Freesound recording per kind (CC0, or CC-BY which needs a
credit line in the description). A `"_music"` entry is a bed: one looped track under the whole Short.

- `sfx/mix.py` lays one sound per event on the scene's own event times (what the skill does).
- `scripts/timeline_audio.py` is for a Short with a score: it fits the bed to the exact length with a
  fade at each end, places every effect from `shorts/<short>/sfx_timeline.json` at its own time and
  gain, puts the narration on top and ducks the bed 7 dB under it, and levels the whole mix to
  -14 LUFS. `render.yml` uses it whenever a Short has an `sfx_timeline.json`.

## Cost

A 45 s Short at 30 fps is about 1350 frames. On a GitHub runner there is no graphics card, so the
engine draws with the CPU. 12 shards keep each job well inside its 6-hour limit, but a whole film is
roughly 400-600 runner-minutes: inside the 2,000-minute monthly allowance for private repositories,
and most of it.

## Credits

The 3D cast, textures, motion clips and three.js are other people's work under their own licences
(`CREDITS.md`). The curtain Short's sounds and music come from Freesound; `shorts/curtain/sounds.json`
lists each pick with its licence and author, and the CC-BY ones need their credit in the description.
