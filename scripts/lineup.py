#!/usr/bin/env python3
"""See a Short's cast before building it: python3 scripts/lineup.py shorts/<object>

Renders every person in shorts/<object>/look.js full length and close on the face, in the look's grade, and tiles them
into shorts/<object>/out/lineup.jpg (top row bodies, bottom row faces). Look at it: are they clearly different people
from the hammock's (the ginger lead in the striped shirt, the bald uncle in the green jacket) and from each other?
"""
import os as _os, sys as _sys, subprocess as _sp
if _os.name == 'nt' and not _sys.flags.utf8_mode: _sys.exit(_sp.call([_sys.executable, '-X', 'utf8', *_sys.argv]))   # Windows: read, write and print UTF-8
import sys, re, pathlib, subprocess
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parent.parent
d = (pathlib.Path.cwd() / sys.argv[1]).resolve() if len(sys.argv) > 1 else sys.exit(__doc__)
look = d / 'look.js'
if not look.exists(): sys.exit(f'no {look}: write it first (copy shorts/hammock/look.js and change every line)')
n = len(re.findall(r'\bbody\s*:', look.read_text()))
out = d / 'out' / 'lineup'; out.mkdir(parents=True, exist_ok=True)
views = ','.join([f'p{i}' for i in range(n)] + [f'f{i}' for i in range(n)])
rel = '../' + str(look.relative_to(ROOT)).replace('\\', '/')
r = subprocess.run([sys.executable, str(ROOT / 'scripts' / 'watch.py'), str(out / 'lineup.log'), '300', '--',
                    'node', 'run.mjs', 'lineup.html', 'views', str(out), views, f'look={rel}'], cwd=ROOT / 'engine')
if r.returncode: sys.exit(f'render failed, see {out / "lineup.log"}')
W, H = 360, 640
sheet = Image.new('RGB', (W * n, H * 2), 'white')
for i in range(n):
    for row, v in enumerate(('p', 'f')):
        sheet.paste(Image.open(out / f'v_{v}{i}.png').convert('RGB').resize((W, H)), (i * W, row * H))
sheet.save(d / 'out' / 'lineup.jpg', quality=88)
print(f'wrote {d / "out" / "lineup.jpg"}: {n} people')
