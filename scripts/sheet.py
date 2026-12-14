# contact sheet: python3 sheet.py <dir> <out.png> [cols]  (all t_*.png in time order, labelled)
import os as _os, sys as _sys, subprocess as _sp
if _os.name == 'nt' and not _sys.flags.utf8_mode: _sys.exit(_sp.call([_sys.executable, '-X', 'utf8', *_sys.argv]))   # Windows: read, write and print UTF-8
import sys, glob, os
from PIL import Image, ImageDraw, ImageFont
d, out = sys.argv[1], sys.argv[2]; cols = int(sys.argv[3]) if len(sys.argv) > 3 else 6
fs = sorted(glob.glob(os.path.join(d, 't_*.png')), key=lambda f: float(os.path.basename(f)[2:-4]))
W, H = 270, 480
rows = (len(fs) + cols - 1) // cols
im = Image.new('RGB', (cols * W, rows * H), 'black'); dr = ImageDraw.Draw(im)
try: font = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 22)
except Exception: font = None
for i, f in enumerate(fs):
    x, y = (i % cols) * W, (i // cols) * H
    im.paste(Image.open(f).convert('RGB').resize((W, H)), (x, y))
    dr.rectangle([x, y, x + 80, y + 28], fill='black'); dr.text((x + 4, y + 2), os.path.basename(f)[2:-4], fill='yellow', font=font)
im.save(out); print(out, len(fs))
