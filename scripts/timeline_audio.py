#!/usr/bin/env python3
"""Build a 45-second Short's soundtrack on a timeline: music bed, sound effects and narration.

    python3 scripts/timeline_audio.py shorts/<short> [--events out/events.json]

Why this exists next to sfx/mix.py: mix.py lays one sound per event at the event's time, which is what a
"how you invented" Short wants. A Short with a score, a running music bed and a different effect every beat
needs a timeline: the bed is fitted to the exact length (looped, with a fade at each end and a duck under the
voice), and every effect is placed at its own time with its own gain. This script does that and nothing else,
so it can be checked by reading it.

Reads:
  shorts/<short>/sounds.json   {kind: {id, mp3, where, len, gain, lic, user, title}, "_music": {...}}
  shorts/<short>/sfx_timeline.json   [{"t": 0.22, "kind": "cloth_flop", "gain": -9}, ...]
  shorts/<short>/voice.wav     optional (the demo voice, or the channel's own read)

Writes:
  shorts/<short>/out/timeline.wav   48 kHz stereo, levelled to -14 LUFS (YouTube's target)

Needs ffmpeg and numpy. Downloads each recording once into sfx/src/ (not in git), the same cache mix.py uses.
"""
import json
import pathlib
import subprocess
import sys

import numpy as np

SR = 48000
ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "sfx" / "src"


def need(what):
    import shutil
    if not shutil.which(what):
        sys.exit(f"{what} is missing: install it (ffmpeg from your package manager)")


def decode(path, ss=0.0, to=None):
    """ffmpeg -> float32 stereo at SR. Untrusted input is only ever decoded, never executed."""
    a = ["ffmpeg", "-v", "quiet", "-ss", str(ss), "-i", str(path)]
    if to:
        a += ["-t", str(to - ss)]
    a += ["-ac", "2", "-ar", str(SR), "-f", "f32le", "-"]
    r = subprocess.run(a, capture_output=True)
    if r.returncode or not r.stdout:
        sys.exit(f"ffmpeg could not decode {path}: {r.stderr[:300].decode(errors='replace')}")
    return np.frombuffer(r.stdout, np.float32).copy().reshape(-1, 2)


def db(g):
    return 10 ** (g / 20.0)


def fetch(entry):
    """One download per recording, kept in sfx/src/ so a re-run costs nothing."""
    SRC.mkdir(parents=True, exist_ok=True)
    f = SRC / f"{entry['id']}.mp3"
    if not f.exists():
        subprocess.run(["curl", "-sL", "--retry", "2", "--max-time", "120", "-o", str(f), entry["mp3"]], check=True)
    return f


def trim(x, length, fade_in=0.01, fade_out=None):
    """One clean hit: from the start of the recording, faded so it ends in silence instead of a click."""
    n = int(length * SR)
    if len(x) < n:
        x = np.pad(x, ((0, n - len(x)), (0, 0)))
    y = x[:n].copy()
    k = max(1, int(fade_in * SR))
    y[:k] *= np.linspace(0, 1, k)[:, None]
    k = max(1, int((fade_out if fade_out is not None else min(0.4, length * 0.5)) * SR))
    y[-k:] *= np.linspace(1, 0, k)[:, None] ** 1.4
    pk = np.abs(y).max()
    return y / (pk + 1e-9) * 0.89 if pk > 1e-9 else y


def music_bed(entry, seconds, gain):
    """The score: the recording looped to the exact length, faded in and out, so it neither starts nor ends chopped."""
    x = decode(fetch(entry))
    n = int(seconds * SR)
    if len(x) < SR * 0.2:
        return np.zeros((n, 2), np.float32)
    y = np.concatenate([x] * (n // len(x) + 2))[:n].copy()
    f = int(1.0 * SR)
    y[:f] *= np.linspace(0, 1, f)[:, None]
    t = int(min(1.8, seconds * 0.18) * SR)
    y[-t:] *= np.linspace(1, 0, t)[:, None] ** 1.4
    return y * db(gain)


def main():
    need("ffmpeg")
    folder = pathlib.Path(sys.argv[1])
    sounds = json.loads((folder / "sounds.json").read_text())
    music = sounds.pop("_music", None)
    cues = json.loads((folder / "sfx_timeline.json").read_text())
    voice_path = folder / "voice.wav"
    if len(sys.argv) > 3 and sys.argv[2] == "--voice":
        voice_path = pathlib.Path(sys.argv[3])

    voice = decode(voice_path) if voice_path.exists() else None
    # the length is the narration's when there is one (the picture is cut to it), else the last cue plus a tail
    if voice is not None:
        seconds = round(len(voice) / SR, 3)
    else:
        seconds = round(max(c["t"] for c in cues) + 2.0, 3)
    n = int(seconds * SR)
    out = np.zeros((n, 2), np.float32)

    if music:
        out += music_bed(music, seconds, music.get("gain", -20))
        print(f'music  {music["lic"]:3s} {music["id"]:>8}  gain {music.get("gain", -20)} dB  {music.get("title", "")[:60]}')

    for c in sorted(cues, key=lambda c: c["t"]):
        kind = c["kind"]
        if kind not in sounds:
            print(f"  (no pick for {kind}, skipped)")
            continue
        e = sounds[kind]
        x = trim(decode(fetch(e)), e.get("len", 1.0), fade_out=c.get("fade"))
        g = db(c.get("gain", e.get("gain", -8)))
        i = max(0, int(c["t"] * SR))
        j = min(n, i + len(x))
        if j > i:
            out[i:j] += x[: j - i] * g
        print(f'cue    {c["t"]:6.2f}s  {kind:14s} {e["lic"]:3s} {e["id"]:>8}  {c.get("gain", e.get("gain"))} dB  {e.get("title", "")[:44]}')

    peak = float(np.abs(out).max())
    if peak > 0.9:
        out *= 0.9 / peak
        print(f"  (score+effects peaked at {20 * np.log10(peak):.1f} dBFS, pulled down to fit)")

    if voice is not None:
        # the voice sits on top; the score and effects step back 7 dB while she is speaking
        v = np.pad(voice, ((0, max(0, n - len(voice))), (0, 0)))[:n]
        hop = SR // 100
        m = n // hop
        vdb = 20 * np.log10(np.sqrt((v[: m * hop, 0].reshape(m, hop) ** 2).mean(1)) + 1e-9)
        on = vdb > vdb.max() - 38
        for k in range(1, 12):
            on[:-k] |= on[k:]
            on[k:] |= on[: len(on) - k]
        gs = np.interp(np.arange(n), np.arange(m) * hop + hop / 2, np.where(on, db(-7.0), 1.0))[:, None]
        out = v + out * gs
        print(f"voice  {voice_path.name}  {seconds:.2f} s, ducking the bed 7 dB under the read")
    else:
        print("voice  none: shipping the score and effects only (the picture is cut to the text clock)")

    raw = folder / "out" / "timeline.raw.wav"
    wav = folder / "out" / "timeline.wav"
    wav.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "quiet", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-",
                    "-c:a", "pcm_s16le", str(raw)], input=out.astype(np.float32).tobytes(), check=True)
    subprocess.run(["ffmpeg", "-v", "quiet", "-y", "-i", str(raw), "-af", "loudnorm=I=-14:TP=-1.5:LRA=11",
                    "-ar", str(SR), str(wav)], check=True)
    raw.unlink()
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(wav)],
                       capture_output=True, text=True)
    print(f"wrote {wav}  {float(r.stdout.strip()):.2f} s  -14 LUFS")


if __name__ == "__main__":
    main()
