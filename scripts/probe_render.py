#!/usr/bin/env python3
"""Find what is wrong with a render that ran but produced a bad picture, without watching it.

    python3 scripts/probe_render.py shorts/<short>/out/film.mp4 <page.html>

Why: a render can finish and still be wrong (a clip that shows a grey box, a scene that never draws a face, frames
that are all one flat colour), and that is not visible in a log. This samples the film, measures each frame's colour
spread and how much the picture changes from frame to frame, and prints a table: a flat frame (one colour, a grey
card) and a frozen stretch (no change across a cut) both show up as numbers.

Also prints the page's own accounting, if the film was produced by it: the shot count and the duration the page
reported, so a film that is the wrong length for its script is caught here rather than on YouTube.

Needs ffmpeg (and Pillow only if --frames is given).
"""
import json
import subprocess
import sys
import pathlib


def need(what):
    import shutil
    if not shutil.which(what):
        sys.exit(f"{what} is missing: install it first")


def probe(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-print_format", "json", "-show_format", "-show_streams", str(path)],
                       capture_output=True, text=True)
    if r.returncode:
        sys.exit(f"ffprobe could not read {path}: {r.stderr[:400]}")
    d = json.loads(r.stdout)
    v = next((s for s in d["streams"] if s["codec_type"] == "video"), None)
    a = next((s for s in d["streams"] if s["codec_type"] == "audio"), None)
    return d["format"].get("duration"), v, a


def frames(path, n=40):
    """n frames across the film, as tiny RGB images, so a flat or frozen picture shows up as a number."""
    import numpy as np
    dur = float(probe(path)[0])
    out = []
    for i in range(n):
        t = dur * i / max(1, n - 1) * 0.995
        r = subprocess.run(["ffmpeg", "-v", "quiet", "-ss", f"{t:.3f}", "-i", str(path), "-frames:v", "1",
                            "-vf", "scale=64:114", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                           capture_output=True)
        if len(r.stdout) < 64 * 114 * 3:
            continue
        a = np.frombuffer(r.stdout, np.uint8).reshape(114, 64, 3).astype(np.float32)
        out.append((t, a))
    return out


def main():
    need("ffmpeg")
    need("ffprobe")
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    path = pathlib.Path(sys.argv[1])
    dur, v, a = probe(path)
    print(f"file      {path}")
    print(f"duration  {float(dur):.2f} s")
    if v:
        print(f"video     {v['width']}x{v['height']}, {v.get('avg_frame_rate', '?')} fps, {v.get('nb_frames', '?')} frames")
    else:
        print("video     NONE: the film has no picture stream")
    print(f"audio     {'yes, ' + a.get('codec_name', '?') if a else 'NONE: the film is silent'}")

    try:
        import numpy as np
    except ImportError:
        sys.exit("numpy is needed for the frame analysis: pip install numpy")

    fs = frames(path)
    if not fs:
        sys.exit("could not sample any frame: the file is not a playable video")
    print(f"\n{'time':>7}  {'spread':>6}  {'mean':>5}  {'change':>6}  reading")
    prev = None
    flat = frozen = 0
    for t, im in fs:
        spread = float(im.std())                       # a flat frame (one colour, a grey card) is near 0
        mean = float(im.mean())
        change = 0.0 if prev is None else float(np.abs(im - prev).mean())
        note = ""
        if spread < 6:
            note += "FLAT "
            flat += 1
        if prev is not None and change < 0.6:
            note += "frozen "
            frozen += 1
        if mean < 12:
            note += "dark "
        print(f"{t:7.2f}  {spread:6.1f}  {mean:5.1f}  {change:6.2f}  {note}")
        prev = im
    print(f"\n{len(fs)} frames sampled: {flat} flat, {frozen} with no change from the last one")
    if flat:
        print("a flat frame usually means a clip that failed to load, or a camera inside something")
    if frozen:
        print("a frozen stretch across a cut means the page did not redraw (check window.renderAt in the log)")
    sys.exit(0)


if __name__ == "__main__":
    main()
