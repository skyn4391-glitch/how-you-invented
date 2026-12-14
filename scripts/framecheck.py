#!/usr/bin/env python3
"""The frame check before anyone sees a cut (macOS, Linux, Windows):

  python3 scripts/framecheck.py <video.mp4> <outdir>

1. contact sheets at 6 frames a second (16 frames per sheet = 2.67 s, time-stamped): look at EVERY sheet, every cut
2. dead shots: stretches where the whole picture barely changes for over 1.2 s (scripts/holds.py)
3. the numbers the hits are measured on: length, hard cuts, one shot every N s (hits: 2.4-3.0 s)
Passing the numbers is the floor, not the bar.
"""
import os as _os, sys as _sys, subprocess as _sp
if _os.name == 'nt' and not _sys.flags.utf8_mode: _sys.exit(_sp.call([_sys.executable, '-X', 'utf8', *_sys.argv]))   # Windows: read, write and print UTF-8
import sys, glob, os, re, subprocess, pathlib, tempfile
from PIL import Image, ImageDraw, ImageFont

def font(n):
    for f in ['/System/Library/Fonts/Helvetica.ttc', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 'C:/Windows/Fonts/arial.ttf']:
        if os.path.exists(f): return ImageFont.truetype(f, n)
    return ImageFont.load_default()

def main():
    if len(sys.argv) < 3: sys.exit(__doc__)
    v, out = sys.argv[1], pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
    for f in out.glob('sheet_*.jpg'): f.unlink()
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(['ffmpeg', '-v', 'error', '-i', v, '-vf', 'fps=6,scale=270:480', os.path.join(tmp, 'f_%04d.png')], check=True)
        fs = sorted(glob.glob(os.path.join(tmp, 'f_*.png'))); ft = font(20)
        for k in range(0, len(fs), 16):
            im = Image.new('RGB', (8 * 270, 2 * 480)); dr = ImageDraw.Draw(im)
            for i, f in enumerate(fs[k:k + 16]):
                x, y = (i % 8) * 270, (i // 8) * 480; im.paste(Image.open(f).convert('RGB'), (x, y))
                dr.rectangle([x, y, x + 64, y + 24], fill='black'); dr.text((x + 4, y + 2), f'{(k + i) / 6:.2f}', fill='yellow', font=ft)
            im.save(out / f'sheet_{k // 16:02d}.jpg', quality=85)
        print(f'sheets: {(len(fs) + 15) // 16} in {out} (each = 2.67 s)')
    subprocess.run([sys.executable, str(pathlib.Path(__file__).with_name('holds.py')), v])
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', v], capture_output=True, text=True, errors='replace').stdout)
    log = subprocess.run(['ffmpeg', '-v', 'info', '-i', v, '-vf', "select='gt(scene,0.32)',showinfo", '-f', 'null', '-'], capture_output=True, text=True, errors='replace').stderr
    cuts = len(re.findall(r'pts_time', log))
    print(f'length {dur:.2f}s, hard cuts found {cuts}, one shot every {dur / (cuts + 1):.2f} s (hits: 2.4-3.0 s)')

if __name__ == '__main__':
    main()
