# The LorrieEX pipeline

This repository is a private mirror of the How You Invented skill (release `v3`), plus the
channel's own Shorts and the CI that makes them on a phone. `MIRROR.md` explains the mirror.
Upstream `README.md`, `SKILL.md`, `LICENSE` and `CREDITS.md` are unchanged and still the
authority on how a Short is made: read `SKILL.md` first.

## What is here that upstream does not have

```
.github/workflows/
  voice.yml    demo narration + word clock, committed back
  check.yml    the gate: script rules, a 12-frame smoke render, stills, the checker
  render.yml   the film, in parallel shards, attached to a release
scripts/voice_free_tts.py
shorts/high-heels/     the channel's first Short
shorts/lorrie-character.md
```

## The order a Short goes through

1. **`voice.yml`** (Actions → Run workflow, `short: high-heels`). Runs `timing.py`, makes the
   placeholder narration with a free offline voice, re-times the cuts on the measured read,
   and commits `voice.wav`, `words.json`, `timing.json`, `timing.js`. About 3 minutes.
2. **`check.yml`** (runs on every push, or by hand). Fails on a broken ladder or pacing rule,
   then smoke-renders 12 frames to prove the scene loads and to print `ms/frame`, renders a
   still of every shot, and runs the clip checker. Read its log before spending render minutes.
3. **`render.yml`** (by hand). `short: high-heels`, `shards: 8`, `release_tag: high-heels-v1`.
   Renders the film in 8 parallel frame ranges, concatenates them losslessly, lays the sound
   effects, muxes the narration, and attaches the MP4 to the release. Start once with
   `smoke: true` to see the real `ms/frame` on a runner before paying for the whole Short.

Every cut is keyed to `timing.js`, so a better voice only needs step 1 run again: the shots
move themselves onto the new read.

## The demo voice

`scripts/voice_free_tts.py` uses Piper (free, offline, no account) to make a **placeholder**
narration. It exists so the film can be cut and watched before the real voice is recorded;
the workflow says so in its log and `shorts/high-heels/VOICE.md` says so in the folder.

SKILL.md is explicit that the real Short wants the channel's own voice. Replace it, then
re-run step 1:

- ElevenLabs, the best sounding and the most exact cuts: set `ELEVENLABS_API_KEY` as a
  repository secret and run `scripts/voice_elevenlabs.py` (see SKILL.md step 5), or
- record `short`/`vo.txt` yourself and drop it in as `shorts/<short>/voice.wav`, then run
  `timing.py <folder> --words <folder>/words.json`.

## Cost

A 45 s Short at 30 fps is about 1350 frames. On a GitHub runner there is no graphics card,
so the engine draws with the CPU. 8 shards keep each job well inside its 6-hour limit, but a
whole film is roughly 400-600 runner-minutes: inside the 2,000-minute monthly allowance for
private repositories, and most of it.

## Credits

The 3D cast, textures, motion clips and three.js are other people's work under their own
licences (`CREDITS.md`). The sound effects are CC0 except `wood_knock`
(AtoMediaDesign, CC BY): credit it in the video description, or swap the pick in
`shorts/high-heels/sounds.json` for a CC0 one and re-render.
