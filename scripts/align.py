#!/usr/bin/env python3
"""Word times from YOUR voice, so every cut lands on your read.

  python3 scripts/align.py shorts/<object>            reads shorts/<object>/voice.wav (or .mp3/.m4a) + vo.txt -> words.json
  python3 scripts/align.py shorts/<object> --whisper  use faster-whisper's word timestamps instead (pip install faster-whisper)

Default (no model, nothing to install): finds the pauses in your read. Read vo.txt one line at a time with a short pause
between lines (any normal read does). The longest pauses become the line breaks, so line N of vo.txt = the Nth stretch of
speech; inside a line the words share its time by their length. Good enough to cut on: cuts sit on line starts and the
big words. --whisper places every word exactly (it downloads a ~500 MB speech model the first time).
Then: python3 scripts/timing.py shorts/<object> --words shorts/<object>/words.json  and render again.
"""
import os as _os, sys as _sys, subprocess as _sp
if _os.name == 'nt' and not _sys.flags.utf8_mode: _sys.exit(_sp.call([_sys.executable, '-X', 'utf8', *_sys.argv]))   # Windows: read, write and print UTF-8
import re, sys, json, pathlib, subprocess
import numpy as np

def decode(f, sr=16000):
    r = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', str(f), '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True)
    return np.frombuffer(r.stdout, np.float32).copy()

def weights(line):
    return [0.10 + 0.039 * len(re.sub(r"[^A-Za-z0-9']", "", w)) for w in line.split()]

def by_pauses(x, lines, sr=16000):
    hop = sr // 100; n = len(x) // hop
    db = 20 * np.log10(np.sqrt((x[: n * hop].reshape(n, hop) ** 2).mean(1)) + 1e-9)
    on = db > db.max() - 32
    for i in range(1, 4): on[i:] |= on[:-i]                        # bridge tiny dips inside words
    idx = np.flatnonzero(on)
    if not len(idx): sys.exit('no speech found in the voice file')
    s0, s1 = idx[0], idx[-1]
    gaps, run = [], None                                             # silent stretches between first and last speech
    for i in range(s0, s1 + 1):
        if not on[i] and run is None: run = i
        if on[i] and run is not None: gaps.append((i - run, run, i)); run = None
    need = len(lines) - 1
    if len(gaps) < need: sys.exit(f'found {len(gaps) + 1} stretches of speech but vo.txt has {len(lines)} lines: pause a little between lines and record again, or use --whisper')
    cuts = sorted(sorted(gaps, reverse=True)[:need], key=lambda g: g[1])
    bounds = [s0] + [b for g in cuts for b in (g[1], g[2])] + [s1 + 1]
    words = []
    for li, line in enumerate(lines):
        a, b = bounds[2 * li] / 100, bounds[2 * li + 1] / 100
        w = weights(line); k = (b - a) / sum(w); t = a
        for word, d in zip(line.split(), w):
            words.append({'word': word, 'start': round(t, 3), 'end': round(t + d * k, 3)}); t += d * k
    return words

def by_whisper(f, lines):
    from faster_whisper import WhisperModel
    seg, _ = WhisperModel('small.en', compute_type='int8').transcribe(str(f), word_timestamps=True, initial_prompt=' '.join(lines))
    got = [{'word': w.word.strip(), 'start': round(w.start, 3), 'end': round(w.end, 3)} for s in seg for w in s.words]
    want = [w for l in lines for w in l.split()]
    if len(got) != len(want): print(f'note: whisper heard {len(got)} words, the script has {len(want)}: matching them in order')
    norm = lambda w: re.sub(r"[^a-z0-9']", '', w.lower())
    out, j = [], 0
    for w in want:                                                   # walk both lists in order, skipping extra heard words
        found = next((k for k in range(j, min(len(got), j + 4)) if norm(got[k]['word']) == norm(w)), min(j, len(got) - 1))
        out.append({'word': w, 'start': got[found]['start'], 'end': got[found]['end']}); j = found + 1
    return out

def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    d = pathlib.Path(sys.argv[1])
    lines = [l.strip() for l in (d / 'vo.txt').read_text().splitlines() if l.strip()]
    f = next((d / n for n in ('voice.wav', 'voice.mp3', 'voice.m4a', 'voice.aiff') if (d / n).exists()), None)
    if not f: sys.exit(f'no voice file: save your read as {d}/voice.wav (or .mp3 / .m4a)')
    words = by_whisper(f, lines) if '--whisper' in sys.argv else by_pauses(decode(f), lines)
    (d / 'words.json').write_text(json.dumps(words, indent=1))
    print(f'wrote {d / "words.json"}: {len(words)} words, voice {words[0]["start"]:.2f}-{words[-1]["end"]:.2f} s')
    if words[0]['start'] > 0.15: print(f'note: your voice starts at {words[0]["start"]:.2f} s: trim the silence at the start (the hits start talking by 0.10 s)')

if __name__ == '__main__':
    main()
