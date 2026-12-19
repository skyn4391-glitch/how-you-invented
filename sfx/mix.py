"""Sound pass for a How-you-invented Short: real recorded effects laid on the scene's own event times.

  add --sounds ../shorts/<object>/sounds.json to any command to use that Short's picks
  python3 mix.py fetch                    downloads the Freesound previews in SOUNDS into sfx/src/ (not in git)
  python3 mix.py cut                      trims each source to one clean hit in sfx/cuts/*.flac (peak -1 dBFS)
  python3 mix.py mix <events.json> <out.wav>          one sound per event (the page's window.SFX_EVENTS, from run.mjs events)
  python3 mix.py final <events.json> <voice.wav> <out.wav>   effects ducked 6 dB under the voice, levelled to -14 LUFS

Every sound is a real recording under CC0 (public domain) or CC-BY (credit in the description), licence checked on its
Freesound page: see SOURCES.md. The picks live in sounds.json.
One sound per kind of action, never pitch-shifted or synthesised. Every hit starts and ends in silence (no ambience beds,
except the rain, which is the scene). Claude cannot hear the result: the printout (peaks, levels) is the check, and the
human listens before anything ships.
"""
import os as _os, sys as _sys, subprocess as _sp
if _os.name == 'nt' and not _sys.flags.utf8_mode: _sys.exit(_sp.call([_sys.executable, '-X', 'utf8', *_sys.argv]))   # Windows: read, write and print UTF-8
import os, sys, json, subprocess, pathlib
import numpy as np

SR = 48000
HERE = pathlib.Path(__file__).resolve().parent
SRC, CUTS = HERE / 'src', HERE / 'cuts'

# event kind -> (freesound id, preview url, where to cut: 'hit' = from the loudest onset, or (start, end) in seconds, length s, gain dB)
SOUNDS = {
    'tarp':         (428337, 'https://cdn.freesound.org/previews/428/428337_8617763-hq.mp3', 'hit', 0.7, -6),
    'staple':       (436780, 'https://cdn.freesound.org/previews/436/436780_7085413-hq.mp3', 'hit', 0.35, -12),
    'wood_slam':    (444409, 'https://cdn.freesound.org/previews/444/444409_7231443-hq.mp3', 'hit', 0.8, -4),
    'wind':         (558749, 'https://cdn.freesound.org/previews/558/558749_2454147-hq.mp3', (6.0, 8.4), 2.4, -10),
    'face_hit':     (244513, 'https://cdn.freesound.org/previews/244/244513_2756077-hq.mp3', 'hit', 0.4, -3),
    'nut_hit':      (244513, 'https://cdn.freesound.org/previews/244/244513_2756077-hq.mp3', 'hit', 0.4, -3),
    'body_fall':    (346695, 'https://cdn.freesound.org/previews/346/346695_2104797-hq.mp3', 'hit', 1.2, -5),
    'door_thud':    (406197, 'https://cdn.freesound.org/previews/406/406197_612689-hq.mp3', 'hit', 1.3, -4),
    'door_slam':    (406197, 'https://cdn.freesound.org/previews/406/406197_612689-hq.mp3', 'hit', 1.3, -2),
    'spring_stretch': (344741, 'https://cdn.freesound.org/previews/344/344741_3296183-hq.mp3', 'hit', 0.9, -9),
    'spring_snap':  (467608, 'https://cdn.freesound.org/previews/467/467608_2683450-hq.mp3', 'hit', 0.9, -4),
    'door_glide':   (383828, 'https://cdn.freesound.org/previews/383/383828_7146007-hq.mp3', 'hit', 1.6, -9),
    'door_roll':    (383828, 'https://cdn.freesound.org/previews/383/383828_7146007-hq.mp3', 'hit', 1.6, -9),
    'chop':         (421929, 'https://cdn.freesound.org/previews/421/421929_8090574-hq.mp3', 'hit', 0.3, -8),
    'motor_mount':  (467608, 'https://cdn.freesound.org/previews/467/467608_2683450-hq.mp3', 'hit', 0.9, -8),
    'opener_run':   (322920, 'https://cdn.freesound.org/previews/322/322920_5504950-hq.mp3', (1.0, 4.0), 3.0, -9),
    'door_shut':    (322921, 'https://cdn.freesound.org/previews/322/322921_5504950-hq.mp3', 'hit', 1.0, -7),
    'remote_click': (342234, 'https://cdn.freesound.org/previews/342/342234_3908740-hq.mp3', 'hit', 0.3, -6),
    'rain':         (200272, 'https://cdn.freesound.org/previews/200/200272_2322692-hq.mp3', (10.0, 22.0), 12.0, -12),
}
# A Short's own picks live in shorts/<object>/sounds.json (made by scripts/sfx_pick.py), passed as --sounds <file> or env
# SFX_SOUNDS; sfx/sounds.json (the garage door's) is the fallback. Format: {kind: {id, mp3, where: "hit" | [start, end], len, gain, lic, user, title}}
# A "_music" entry (same shape, plus "bed": true) is a BED: one track looped under the whole Short, not an event.
if '--sounds' in sys.argv: i = sys.argv.index('--sounds'); os.environ['SFX_SOUNDS'] = sys.argv[i + 1]; del sys.argv[i:i + 2]
_J = pathlib.Path(os.environ['SFX_SOUNDS']) if os.environ.get('SFX_SOUNDS') else HERE / 'sounds.json'
MUSIC = None
if _J.exists():
    _raw = json.loads(_J.read_text())
    MUSIC = _raw.pop('_music', None)
    SOUNDS = {k: (v['id'], v['mp3'], v['where'] if v['where'] == 'hit' else tuple(v['where']), v['len'], v['gain'])
              for k, v in _raw.items()}
SKIP = {'mower_roll', 'strain'}
CUT = lambda kind, sid: CUTS / f'{kind}-{sid}.flac'   # one file per kind AND recording, so two Shorts never overwrite each other   # no recording laid on these (a pushed mower is near silent; no voice grunts)

def fname(sid, url): return f'{sid}.mp3'

def fetch():
    SRC.mkdir(parents=True, exist_ok=True)
    for kind, (sid, url, *_ ) in SOUNDS.items():
        f = SRC / fname(sid, url)
        if not f.exists(): subprocess.run(['curl', '-sL', '--max-time', '60', '-o', str(f), url], check=True)
    if MUSIC:
        f = SRC / fname(MUSIC['id'], MUSIC['mp3'])
        if not f.exists(): subprocess.run(['curl', '-sL', '--max-time', '120', '-o', str(f), MUSIC['mp3']], check=True)
    print('fetched', len(list(SRC.glob('*.mp3'))), 'files')

def decode(path, ss=0.0, to=None):
    a = ['ffmpeg', '-v', 'quiet', '-ss', str(ss), '-i', str(path)] + (['-t', str(to - ss)] if to else [])
    a += ['-ac', '2', '-ar', str(SR), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(a, capture_output=True).stdout, np.float32).copy().reshape(-1, 2)

def write(x, out):
    subprocess.run(['ffmpeg', '-v', 'quiet', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'flac', str(out)],
                   input=x.astype(np.float32).tobytes(), check=True)

def cut():
    CUTS.mkdir(exist_ok=True)
    for kind, (sid, url, where, length, gain) in SOUNDS.items():
        x = decode(SRC / fname(sid, url))
        if where == 'hit':   # from just before the loudest transient's onset
            env = np.abs(x).max(1); pk = int(env.argmax()); thr = env[pk] * 0.25
            i = pk
            while i > 0 and env[max(0, i - 240):i].max() > thr: i -= 240
            i = max(0, i - int(0.008 * SR)); x = x[i:i + int(length * SR)].copy()
            fin = 0.004
        else:
            s, e = where; x = x[int(s * SR):int(e * SR)].copy(); fin = 0.15
        n = len(x); r = np.ones(n, np.float32)
        k = int(fin * SR); r[:k] = np.linspace(0, 1, k)
        k = min(n, int(min(0.35, length * 0.4) * SR)); r[-k:] = np.minimum(r[-k:], np.linspace(1, 0, k) ** 1.5)
        x = x * r[:, None]; x = x / (np.abs(x).max() + 1e-9) * 0.89
        write(x, CUT(kind, sid)); print(f'{kind:15s} {n / SR:5.2f}s  from {sid}')

def db(g): return 10 ** (g / 20)

# The music bed: one recording looped under the whole Short, faded in at the head and out at the tail, so the Short
# never begins or ends on a chopped note. It is a BED, mixed under the effects and ducked again under the voice.
def music(n, gain):
    if not MUSIC: return np.zeros((n, 2), np.float32)
    x = decode(SRC / fname(MUSIC['id'], MUSIC['mp3']))
    if len(x) < 2: return np.zeros((n, 2), np.float32)
    reps = n // len(x) + 1
    y = np.concatenate([x] * reps)[:n].copy()
    f = int(0.8 * SR); y[:f] *= np.linspace(0, 1, f)[:, None]                  # fade in
    t = int(min(1.4, n / SR * 0.2) * SR); y[-t:] *= np.linspace(1, 0, t)[:, None] ** 1.5   # fade out
    return y * db(gain)

def mix(evfile, outwav=None):
    d = json.load(open(evfile)); dur = d['dur']; ev = d['events']
    n = int((dur + 4) * SR)
    bus = np.zeros((n, 2), np.float32); used = {}
    if MUSIC: bus += music(n, MUSIC.get('gain', -20))
    last = {}
    for e in sorted(ev, key=lambda e: e['t']):
        k = e['kind']
        if k in SKIP or k not in SOUNDS: continue
        if k == 'staple' and e['t'] - last.get(k, -9) < 0.13: continue        # thin the staple burst to a few clean hits
        last[k] = e['t']
        x = decode(CUT(k, SOUNDS[k][0])); g = SOUNDS[k][4]
        if 'dur' in e and k == 'rain':                                           # the rain bed runs to the end
            n = int((e['dur'] + 0.2) * SR); x = np.concatenate([x] * (n // len(x) + 1))[:n].copy()
            f = int(0.25 * SR); x[:f] *= np.linspace(0, 1, f)[:, None]
        i = max(0, int((e['t'] - 0.01) * SR)); j = min(len(bus), i + len(x)); bus[i:j] += x[:j - i] * db(g)
        used[k] = used.get(k, 0) + 1
    bus = bus[:int(dur * SR)]
    pk = np.abs(bus).max(); print('events laid:', used); print(f'raw peak {20 * np.log10(pk + 1e-9):.1f} dBFS')
    if pk > 0.89: bus *= 0.89 / pk
    if outwav: subprocess.run(['ffmpeg', '-v', 'quiet', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', outwav],
                              input=bus.astype(np.float32).tobytes(), check=True)
    return bus

def final(evfile, voicewav, outwav, duck=-6.0):
    fx = mix(evfile); v = decode(voicewav)
    n = max(len(fx), len(v)); fx = np.pad(fx, ((0, n - len(fx)), (0, 0))); v = np.pad(v, ((0, n - len(v)), (0, 0)))
    hop = SR // 100; m = n // hop
    vdb = 20 * np.log10(np.sqrt((v[:m * hop, 0].reshape(m, hop) ** 2).mean(1)) + 1e-9); on = vdb > vdb.max() - 40
    for i in range(1, 9): on[:-i] |= on[i:]
    g = np.where(on, duck, 0.0); gs = np.interp(np.arange(n), np.arange(m) * hop + hop / 2, db(g))[:, None]
    out = v + fx * gs; raw = outwav + '.raw.wav'
    subprocess.run(['ffmpeg', '-v', 'quiet', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', raw],
                   input=out.astype(np.float32).tobytes(), check=True)
    subprocess.run(['ffmpeg', '-v', 'quiet', '-y', '-i', raw, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', str(SR), outwav], check=True)
    pathlib.Path(raw).unlink()

if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'fetch': fetch()
    elif cmd == 'cut': cut()
    elif cmd == 'mix': mix(sys.argv[2], sys.argv[3])
    elif cmd == 'final': final(sys.argv[2], sys.argv[3], sys.argv[4])
