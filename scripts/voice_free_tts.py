#!/usr/bin/env python3
"""Placeholder narration with a free, offline voice, plus the word clock the cuts need.

  python3 scripts/voice_free_tts.py shorts/<object>            # -> voice.wav + words.json
  python3 scripts/voice_free_tts.py shorts/<object> --voice en_US-hfc_female-medium

WHY THIS EXISTS: the real Short wants YOUR voice (see SKILL.md step 5: ElevenLabs, elevenlabs.io, or your own
recording). This script is the DEMO path only, for a render that has to happen on a machine with no voice on it. It is
deliberately a placeholder: the workflow marks its output as a demo and the narration is replaced before upload.

It is line-accurate, not word-accurate. vo.txt is one line per beat, each line is synthesised on its own and measured
with ffprobe, and the line's measured duration is shared across its words by letter count (the same weighting
scripts/timing.py uses). Every cut in this Short lands on a beat, so line accuracy is enough; swap in a real read and
run timing.py --words again for word accuracy, and every cut tightens by itself.

Output matches what scripts/voice_elevenlabs.py writes, so nothing downstream changes:
  voice.wav   the narration, first word at 0.08 s
  words.json  [{"word": "...", "start": s, "end": s}, ...] in script order -> timing.py --words words.json

Needs piper-tts (pip install piper-tts) and ffmpeg; the voice model is downloaded once, ~63 MB.
"""
import os as _os, sys as _sys, subprocess as _sp
if _os.name == 'nt' and not _sys.flags.utf8_mode: _sys.exit(_sp.call([_sys.executable, '-X', 'utf8', *_sys.argv]))
import json, os, re, shutil, subprocess, sys, tempfile, pathlib

LEAD = 0.08          # the hits start talking by 0.10 s; voice_elevenlabs.py uses the same
GAP = 0.22          # a breath between lines
RATE = 48000
SR = RATE


def need(what, fix):
    if not shutil.which(what):
        sys.exit(f'{what} is missing: {fix}')


def ffprobe_s(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of',
                        'default=nw=1:nk=1', str(path)], capture_output=True, text=True)
    if r.returncode:
        sys.exit(f'ffprobe could not read {path}: {r.stderr[:300]}')
    return float(r.stdout.strip())


def decode(path):
    import numpy as np
    a = ['ffmpeg', '-v', 'quiet', '-i', str(path), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-']
    r = subprocess.run(a, capture_output=True)
    if r.returncode:
        sys.exit(f'ffmpeg could not decode {path}')
    return np.frombuffer(r.stdout, np.float32).copy()


def main():
    if len(sys.argv) < 2 or sys.argv[1].startswith('--'):
        sys.exit(__doc__)
    folder = pathlib.Path(sys.argv[1])
    voice = sys.argv[sys.argv.index('--voice') + 1] if '--voice' in sys.argv else 'en_US-hfc_female-medium'
    need('ffmpeg', 'run python3 scripts/doctor.py')
    need('ffprobe', 'run python3 scripts/doctor.py')

    vo = folder / 'vo.txt'
    if not vo.exists():
        sys.exit(f'no {vo}: run python3 scripts/timing.py {folder} first')
    lines = [l.strip() for l in vo.read_text(encoding='utf-8').splitlines() if l.strip()]
    if not lines:
        sys.exit(f'{vo} has no lines')

    import numpy as np
    data = pathlib.Path(os.environ.get('PIPER_DATA', pathlib.Path.home() / '.cache' / 'piper')).expanduser()
    data.mkdir(parents=True, exist_ok=True)
    model = data / f'{voice}.onnx'
    if not model.exists():
        print(f'downloading the free voice {voice} into {data} ...')
        r = subprocess.run([sys.executable, '-m', 'piper_tts.download_voices', voice, '--data-dir', str(data)])
        if r.returncode or not model.exists():
            sys.exit(f'could not download the voice {voice}: check the network, or pass --voice for another one '
                     '(python3 -m piper_tts.download_voices --help lists them)')

    with tempfile.TemporaryDirectory() as td:
        td = pathlib.Path(td)
        # one WAV per line, so each line's real length can be measured on its own
        for i, line in enumerate(lines):
            r = subprocess.run([sys.executable, '-m', 'piper_tts', '-m', voice, '--data-dir', str(data),
                                '-f', str(td / f'{i:02d}.wav'), '--', line], capture_output=True, text=True)
            if r.returncode or not (td / f'{i:02d}.wav').exists():
                sys.exit(f'piper failed on line {i + 1}: {(r.stderr or r.stdout)[:400]}')

        # lay the lines out at their measured lengths, with a breath between them
        plan, t = [], LEAD
        for i in range(len(lines)):
            d = ffprobe_s(td / f'{i:02d}.wav')
            plan.append((i, t, d))
            t += d + GAP
        end = plan[-1][1] + plan[-1][2]
        total = end + 0.30                                    # the tail timing.py adds after the last word
        buf = np.zeros(int(total * SR) + SR, np.float32)

        words = []
        for i, t0, d in plan:
            x = decode(td / f'{i:02d}.wav')
            if len(x) > int(d * SR): x = x[:int(d * SR)]      # a hair over: trim, never shift
            at = int(t0 * SR)
            buf[at:at + len(x)] += x
            # share the measured length across the words the way timing.py weighs them
            ws = lines[i].split()
            wt = [0.10 + 0.039 * len(re.sub(r"[^A-Za-z0-9']", '', w)) for w in ws]
            k = (d / sum(wt))
            u = t0
            for w, ww in zip(ws, wt):
                words.append({'word': w, 'start': round(u, 3), 'end': round(u + ww * k, 3)})
                u += ww * k
            print(f'  line {i + 1}: {t0:6.2f}-{t0 + d:6.2f} s  {len(ws):2d} words  {lines[i][:60]}')

        buf = buf[:int(total * SR)]
        # The free voice reads slower than a conversation (a measured read of 2.83 words/s against the pacing
        # floor of 3.0, which failed the curtain's first run). Speed the demo read up to the conversational
        # rate every cut is paced to, and move the word times with it: a placeholder that reads too slowly
        # is not worth having, because the cuts sit idle between words.
        last_end = words[-1]['end']
        rate = len(words) / max(1e-6, last_end - words[0]['start'])
        TARGET = 3.4
        if rate < TARGET:
            f = min(1.45, TARGET / rate)
            n2 = max(1, int(len(buf) / f))
            idx = np.arange(n2) * f
            i0 = np.floor(idx).astype(int); i1 = np.minimum(i0 + 1, len(buf) - 1); w = (idx - i0).astype(np.float32)
            buf = buf[i0] * (1 - w) + buf[i1] * w
            for x in words:
                x['start'] = round(x['start'] / f, 3); x['end'] = round(x['end'] / f, 3)
            print(f'  sped up the demo read x{f:.2f} ({rate:.2f} -> {len(words) / max(1e-6, words[-1]["end"] - words[0]["start"]):.2f} w/s)')
        pk = float(np.abs(buf).max())
        if pk > 0.98: buf *= 0.98 / pk
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-',
                        '-c:a', 'pcm_s16le', str(folder / 'voice.wav')],
                       input=buf.astype(np.float32).tobytes(), check=True)

    (folder / 'words.json').write_text(json.dumps(words, indent=1), encoding='utf-8')
    print(f'wrote {folder / "voice.wav"} and {folder / "words.json"}: {len(words)} words, '
          f'voice {words[0]["start"]:.2f}-{words[-1]["end"]:.2f} s, demo read {voice}')
    print('DEMO VOICE: this is a free placeholder, not the channel voice. Replace voice.wav and re-run timing.py '
          '--words before the Short is uploaded.')
    print(f'next: python3 scripts/timing.py {folder} --words {folder / "words.json"}')


if __name__ == '__main__':
    main()
