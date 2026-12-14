#!/usr/bin/env python3
"""Pacing check for a Short that is NOT in the ladder format (see check.yml).

  python3 scripts/check_pacing.py shorts/<object>

`check_script.py` enforces the format of the channel the skill was measured on: a motive first
line, four "So you ..." fixes, three physical failures, 120-140 words. A Short written in
another format (the LorrieEX history explainers) is checked here instead: on length, speaking
rate, when the voice starts and how long it hangs after the last word, all read from the word
clock. Still the same numbers the skill's pacing rules use, with a Short's 60 s ceiling.

Reads timing.json (run scripts/timing.py first). Exits 1 on any FAIL.
"""
import json, sys, pathlib

# (low, high) bounds; a Short on YouTube must be 60 s or under
DURATION = (30.0, 59.0)
RATE = (3.0, 4.2)        # words per second: conversational, neither rushed nor a crawl
LEAD = 0.12             # voice starts by 0.10-0.12 s in the hits
TAIL = 0.45             # the Short ends right after the last word


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    folder = pathlib.Path(sys.argv[1])
    tj = folder / 'timing.json'
    if not tj.exists():
        sys.exit(f'no {tj}: run python3 scripts/timing.py {folder} first')
    d = json.loads(tj.read_text())
    rate = d['words'] / max(1e-6, d['last_word_end'] - d['voice_start'])
    tail = d['duration'] - d['last_word_end']
    rows = [
        (DURATION[0] <= d['duration'] <= DURATION[1],
         f"{d['duration']:.1f} s long (a Short runs to 60 s)"),
        (RATE[0] <= rate <= RATE[1], f'{rate:.2f} words/s (conversational)'),
        (d['voice_start'] <= LEAD, f"voice starts at {d['voice_start']:.2f} s"),
        (tail <= TAIL, f'ends {tail:.2f} s after the last word'),
        (d['words'] >= 60, f"{d['words']} words to carry the story"),
    ]
    bad = 0
    for ok, msg in rows:
        print(('PASS  ' if ok else 'FAIL  ') + msg)
        bad += 0 if ok else 1
    print(f"\n{'OK' if not bad else 'FAILED'}: {d['words']} words, {d['duration']:.2f} s, "
          f"timing source: {d['source']}")
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
