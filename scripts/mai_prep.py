#!/usr/bin/env python3
"""Prepare the Mai Linhi short: narration, captions and sound cues.

    python3 scripts/mai_prep.py shorts/mai-linhi/script.json read.wav captions.ass sfx_timeline.json

Reads beats [start_seconds, line, cue?]. Synthesises each line with the free Piper demo voice (a placeholder, same as
the other Shorts), fits it into its slot, writes a 60-second mono WAV, an ASS caption track (2-4 words a card, bottom
third, white with a black outline) and the effect cues for timeline_audio.py.
"""
import json
import os
import pathlib
import subprocess
import sys
import tempfile
import wave

import numpy as np
from piper_tts import PiperVoice, SynthesisConfig

SR = 48000
LENGTH = 60.0
MAX_SPEED = 1.25
VOICE = os.environ.get('VOICE', 'en_US-hfc_female-medium')


def chunks(words):
    """2-4 words a caption card, broken at punctuation."""
    out, cur = [], []
    for w in words:
        cur.append(w)
        if len(cur) >= 4 or (len(cur) >= 2 and w.rstrip('.,?!') and w.endswith(('.', ',', '?', '!'))):
            out.append(' '.join(cur)); cur = []
    if cur:
        if out and len(cur) == 1:
            out[-1] += ' ' + cur[0]
        else:
            out.append(' '.join(cur))
    return out


def ass_time(t):
    t = max(0.0, t)
    h = int(t // 3600); m = int((t % 3600) // 60); s = t % 60
    return f'{h}:{m:02d}:{s:05.2f}'


ASS_HEAD = '''[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,DejaVu Sans,86,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,8,2,2,70,70,330,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
'''


def main():
    if len(sys.argv) != 5:
        sys.exit(__doc__)
    beats = json.loads(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8'))
    out = pathlib.Path(sys.argv[2]); ass_path = pathlib.Path(sys.argv[3]); cues_path = pathlib.Path(sys.argv[4])
    data = pathlib.Path(os.environ.get('PIPER_DATA', pathlib.Path.home() / '.cache' / 'piper'))
    data.mkdir(parents=True, exist_ok=True)
    model = data / f'{VOICE}.onnx'
    if not model.exists():
        subprocess.run([sys.executable, '-m', 'piper_tts.download_voices', VOICE, '--data-dir', str(data)], check=True)
    voice = PiperVoice.load(str(model))
    config = SynthesisConfig(length_scale=0.92)

    track = np.zeros(int(LENGTH * SR), np.float32)
    timed = []
    with tempfile.TemporaryDirectory() as td:
        td = pathlib.Path(td)
        for i, beat in enumerate(beats):
            start = float(beat[0])
            end = float(beats[i + 1][0]) if i + 1 < len(beats) else LENGTH
            room = max(0.2, end - start - 0.12)
            take = td / f'{i:02d}.wav'
            with wave.open(str(take), 'wb') as wav:
                voice.synthesize_wav(beat[1], wav, syn_config=config)
            with wave.open(str(take)) as w:
                dur = w.getnframes() / w.getframerate()
            speed = min(MAX_SPEED, max(1.0, dur / room))
            pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(take), '-af', f'atempo={speed:.4f}',
                                  '-ar', str(SR), '-ac', '1', '-f', 'f32le', '-'],
                                 check=True, capture_output=True).stdout
            x = np.frombuffer(pcm, np.float32)
            at = int(start * SR)
            n = min(len(x), len(track) - at)
            track[at:at + n] += x[:n]
            out_dur = len(x) / SR
            timed.append((start, min(out_dur, room), beat[1]))
            print(f'{start:5.1f}s  {dur:4.2f}s -> {out_dur:4.2f}s into {room:4.2f}s  x{speed:.2f}  {beat[1][:54]}')

    peak = float(np.abs(track).max())
    if peak > 0.97:
        track *= 0.97 / peak
    with wave.open(str(out), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((track * 32767).astype('<i2').tobytes())

    lines = [ASS_HEAD]
    for start, dur, text in timed:
        parts = chunks(text.split())
        if not parts:
            continue
        span = max(0.4, dur)
        for j, part in enumerate(parts):
            a = start + span * j / len(parts)
            b = start + span * (j + 1) / len(parts)
            lines.append(f'Dialogue: 0,{ass_time(a)},{ass_time(b)},Default,,0,0,0,,{part}')
    ass_path.write_text('\n'.join(lines) + '\n', encoding='utf-8')

    cues = [{'t': float(b[0]), 'kind': b[2]} for b in beats if len(b) > 2 and b[2]]
    cues_path.write_text(json.dumps(cues, indent=1) + '\n', encoding='utf-8')
    print(f'wrote {out}, {ass_path}, {cues_path} ({len(cues)} cues)')


if __name__ == '__main__':
    main()
