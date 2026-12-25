#!/usr/bin/env python3
"""Turn the runway beat clock into sound cues for scripts/timeline_audio.py.

    python3 scripts/runway_cues.py engine/runway.json shorts/high-heels/sfx_timeline.json

Each beat's action (its fourth field) picks one sound already listed in shorts/high-heels/sounds.json, played at the
beat's start time. Beats with no sound (the clock, the smile) get none.
"""
import json
import pathlib
import sys

CUE = {
    'drop': 'cloth_flop', 'mat': 'cloth_flop', 'sink': 'cloth_flop', 'silk': 'cloth_flop', 'loop': 'cloth_flop',
    'wide': 'whoosh', 'thin': 'whoosh', 'slide': 'whoosh', 'cross': 'whoosh', 'reaction': 'whoosh',
    'block': 'wood_knock', 'pair': 'wood_knock', 'split': 'wood_knock', 'grip': 'wood_knock',
    'platform': 'rope_pull', 'widen': 'rope_pull',
    'tilt': 'rope_creak', 'broad': 'rope_creak',
    'cut': 'metal_clank', 'gold': 'metal_clank', 'done': 'metal_clank', 'show': 'metal_clank',
}


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    beats = json.loads(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8'))
    cues = [{'t': float(b[0]), 'kind': CUE[b[3]]} for b in beats if b[3] in CUE]
    out = pathlib.Path(sys.argv[2])
    out.write_text(json.dumps(cues, indent=1) + '\n', encoding='utf-8')
    print(f'wrote {out}: {len(cues)} cues')


if __name__ == '__main__':
    main()
