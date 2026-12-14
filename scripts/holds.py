# holds.py <video.mp4>: WARNING (12-06): this only measures whole-frame change, so a drifting camera hides frozen
# bodies. Use it for dead SHOTS; use frozen.py for frozen PEOPLE.
# mean absolute frame-to-frame difference (0-255) at 30 fps, downscaled; flags stretches > 1.2 s under a threshold
import os as _os, sys as _sys, subprocess as _sp
if _os.name == 'nt' and not _sys.flags.utf8_mode: _sys.exit(_sp.call([_sys.executable, '-X', 'utf8', *_sys.argv]))   # Windows: read, write and print UTF-8
import sys, subprocess, numpy as np
v = sys.argv[1]; W, H = 90, 160
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', v, '-vf', f'scale={W}:{H},format=gray', '-f', 'rawvideo', '-'], capture_output=True).stdout
f = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32)
# ignore the caption band (rows 52-68 % of height) so caption changes don't count as motion
mask = np.ones((H, W), bool); mask[int(H * 0.46):int(H * 0.57), :] = False   # our captions sit at 48-53 % of the height
d = np.array([np.abs(f[i] - f[i - 1])[mask].mean() for i in range(1, len(f))])
print('frames', len(f), 'median diff', round(float(np.median(d)), 3))
thr = 0.35; run = 0; holds = []
for i, x in enumerate(d):
    if x < thr: run += 1
    else:
        if run >= 36: holds.append(((i - run) / 30, i / 30))
        run = 0
if run >= 36: holds.append(((len(d) - run) / 30, len(d) / 30))
print('holds > 1.2 s (diff < %.2f):' % thr, [(round(a, 2), round(b, 2)) for a, b in holds])
cuts = [round((i + 1) / 30, 2) for i, x in enumerate(d) if x > 25]
print('cuts', len(cuts), 'mean shot', round(len(f) / 30 / max(1, len(cuts) + 1), 2), 's')
