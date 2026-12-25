#!/usr/bin/env python3
"""Lay the runway narration on its beats, with the free demo voice.

    python3 scripts/runway_voice.py engine/runway.json read.wav

Each beat is [start_seconds, line, ...]. The line is synthesised with piper's Python API (the same free voice that
scripts/voice_free_tts.py uses, a placeholder until the channel's own read replaces it) and placed at its start. A
line that would run past the next beat is sped up by at most 25 %. Anything still too long overlaps the next line
and is reported, never cut. Writes a mono 16-bit WAV at 48 kHz, 50 seconds long.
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
LENGTH = 50.0
MAX_SPEED = 1.25
VOICE = os.environ.get('VOICE', 'en_US-hfc_female-medium')


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    beats = json.loads(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8'))
    out = pathlib.Path(sys.argv[2])
    data = pathlib.Path(os.environ.get('PIPER_DATA', pathlib.Path.home() / '.cache' / 'piper'))
    data.mkdir(parents=True, exist_ok=True)
    model = data / f'{VOICE}.onnx'
    if not model.exists():
        subprocess.run([sys.executable, '-m', 'piper_tts.download_voices', VOICE, '--data-dir', str(data)], check=True)
    voice = PiperVoice.load(str(model))
    config = SynthesisConfig(length_scale=0.85)   # a faster native read, so most lines fit their beat without atempo

    track = np.zeros(int(LENGTH * SR), np.float32)
    with tempfile.TemporaryDirectory() as td:
        td = pathlib.Path(td)
        for i, beat in enumerate(beats):
            start = float(beat[0])
            end = float(beats[i + 1][0]) if i + 1 < len(beats) else LENGTH
            room = end - start - 0.05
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
            late = '  OVERLAPS THE NEXT LINE' if dur / speed > room else ''
            print(f'{start:5.1f}s  {dur:4.2f}s -> {dur / speed:4.2f}s into {room:4.2f}s  x{speed:.2f}  '
                  f'{beat[1][:44]}{late}')

    peak = float(np.abs(track).max())
    if peak > 0.97:
        track *= 0.97 / peak
    pcm16 = (track * 32767).astype('<i2').tobytes()
    with wave.open(str(out), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm16)
    print('wrote', out)


if __name__ == '__main__':
    main()
