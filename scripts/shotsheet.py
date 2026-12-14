#!/usr/bin/env python3
"""Shot sheets: python3 scripts/shotsheet.py <stills dir from run.mjs shotstills>
One row per shot (start | middle | end), 4 shots per sheet -> <dir>/shots_NN.jpg. Look at every one."""
import os as _os, sys as _sys, subprocess as _sp
if _os.name == 'nt' and not _sys.flags.utf8_mode: _sys.exit(_sp.call([_sys.executable, '-X', 'utf8', *_sys.argv]))   # Windows: read, write and print UTF-8
import sys, glob, os, re
from PIL import Image, ImageDraw
d = sys.argv[1]; fs = sorted(glob.glob(os.path.join(d, 's*_*.png')))
shots = {}
for f in fs:
    m = re.match(r's(\d+)([abc])_([\d.]+)\.png', os.path.basename(f)); shots.setdefault(int(m.group(1)), []).append((m.group(2), float(m.group(3)), f))
keys = sorted(shots); W, H = 270, 480
for n in range(0, len(keys), 4):
    im = Image.new('RGB', (3 * W, 4 * H), 'black'); dr = ImageDraw.Draw(im)
    for r, k in enumerate(keys[n:n + 4]):
        for c, (tag, t, f) in enumerate(sorted(shots[k])):
            im.paste(Image.open(f).convert('RGB').resize((W, H)), (c * W, r * H)); dr.rectangle([c * W, r * H, c * W + 110, r * H + 18], fill='black'); dr.text((c * W + 4, r * H + 3), f'shot {k}  {t:.2f}s', fill='yellow')
    out = os.path.join(d, f'shots_{n // 4:02d}.jpg'); im.save(out, quality=85); print(out)
