"""Hunt clean sound effects on Freesound (no account or key): studio-clean hits, no talking, no street noise.

  python3 sfx_hunt.py <workdir> <kind> "query one" "query two" ...      -> <workdir>/<kind>.json (ranked candidates)

Searches CC0 and CC-BY (credit needed in the description) sounds under 20 s, most downloaded first, downloads each hq preview
into <workdir>/dl/ (untrusted data: only decoded by ffmpeg, never run), and measures every one:
  floor   background level between the hits, dB under the peak (field recordings sit at -25..-40; studio foley under -55)
  busy    share of the clip within 20 dB of its peak (an ambience or a long drive-by is busy; a clean hit is not)
  speech  0..1, voice-like pitch that moves + syllable rhythm (3-8 Hz) in the 250-3500 Hz band; over 0.35 = reject
Claude cannot hear: the numbers pick, then a human listens on the sound board before anything ships.
"""
import os as _os, sys as _sys, subprocess as _sp
if _os.name == 'nt' and not _sys.flags.utf8_mode: _sys.exit(_sp.call([_sys.executable, '-X', 'utf8', *_sys.argv]))   # Windows: read, write and print UTF-8
import sys, re, json, html, time, subprocess, urllib.parse, pathlib
import numpy as np
from scipy import signal

WORK = pathlib.Path(sys.argv[1]); KIND = sys.argv[2]; QUERIES = sys.argv[3:]
DL = WORK / 'dl'; DL.mkdir(parents=True, exist_ok=True)
LICS = {'cc0': 'Creative Commons 0', 'by': 'Attribution'}
VOICE = KIND.startswith('voice_')     # a shout or a line ("voice_hey"): speech is the point, so it is not penalised; crowds and music still are
BAD = (re.compile(r"$^") if KIND == "calib" else re.compile(r"ambien|ambiance|street|traffic|crowd|people|city|walla|vlog|music|loop|song|female|woman|girl|kid|child", re.I) if VOICE
       else re.compile(r"ambien|ambiance|street|traffic|crowd|people|talk|voice|speech|city|walla|vlog|interior ambience|music|loop|song", re.I))

def search(q, lic):
    url = 'https://freesound.org/search/?' + urllib.parse.urlencode({'q': q, 'f': f'license:"{LICS[lic]}" duration:[0 TO 20]', 's': 'Downloads (most first)'})
    page = subprocess.run(['curl', '-sL', '--max-time', '30', url], capture_output=True, text=True, errors='replace').stdout
    out = []
    for m in re.finditer(r'data-mp3="(https://cdn\.freesound\.org/previews/\d+/(\d+)_\d+)-lq\.mp3"', page):
        base, sid = m.group(1), m.group(2)
        blk = page[m.start(): m.start() + 6000]
        user = re.search(r'href="/people/([^/"]+)/sounds/' + sid, blk)
        t = re.search(r'/sounds/' + sid + r'/"[^>]*title="([^"]*)"', blk) or re.search(r'title="([^"]*)"', blk)
        dl = re.search(r'title="(\d+) downloads"', blk)
        out.append({'id': int(sid), 'user': user.group(1) if user else '?', 'title': html.unescape(t.group(1)) if t else '',
                    'downloads': int(dl.group(1)) if dl else 0, 'lic': lic, 'mp3': base + '-hq.mp3', 'q': q})
    return out

def decode(f, sr=16000):
    r = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', str(f), '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True)
    return np.frombuffer(r.stdout, np.float32).copy()

def measure(x, sr=16000):
    if len(x) < sr * 0.1: return None
    hop = int(0.02 * sr); n = len(x) // hop
    rms = np.sqrt(np.mean(x[: n * hop].reshape(n, hop) ** 2, 1) + 1e-12); dbs = 20 * np.log10(rms + 1e-9); pk = dbs.max()
    live = dbs > pk - 60                                           # ignore digital silence when finding the floor
    floor = (np.percentile(dbs[live], 10) - pk) if live.sum() > 5 else -90
    busy = float((dbs > pk - 20).mean())
    # speech: band-pass, voiced frames with a pitch in 85-350 Hz that MOVES (motors hold one pitch), plus syllable-rate envelope
    b, a = signal.butter(4, [250, 3500], btype='band', fs=sr); y = signal.lfilter(b, a, x)
    fr = int(0.04 * sr); f0s = []
    for i in range(0, len(x) - fr, fr // 2):
        seg = x[i:i + fr] - x[i:i + fr].mean()
        if np.sqrt(np.mean(seg ** 2)) < 10 ** ((pk - 30) / 20): f0s.append(0); continue
        ac = np.correlate(seg, seg, 'full')[fr - 1:]; ac /= ac[0] + 1e-9
        lo, hi = sr // 350, sr // 85; k = lo + int(np.argmax(ac[lo:hi]))
        f0s.append(sr / k if ac[k] > 0.55 else 0)
    f0 = np.array(f0s); v = f0 > 0; voiced = float(v.mean()) if len(f0) else 0
    move = 0.0
    if v.sum() > 6:
        d = np.abs(np.diff(np.log(f0[v]))); move = float(np.clip(np.median(d) / 0.04, 0, 1))   # speech glides; hum is flat
    env = np.abs(signal.hilbert(y))[:: sr // 100]; env = env - env.mean()
    if len(env) > 64:
        fq, p = signal.welch(env, fs=100, nperseg=min(256, len(env))); syl = float(p[(fq >= 3) & (fq <= 8)].sum() / (p[(fq > 0.5) & (fq < 30)].sum() + 1e-12))
    else: syl = 0.0
    speech = float(np.clip(voiced * 1.5, 0, 1) * (0.5 * move + 0.5 * np.clip(syl / 0.5, 0, 1)))
    return {'len': round(len(x) / sr, 2), 'floor': round(float(floor), 1), 'busy': round(busy, 2), 'speech': round(speech, 2)}

seen, cands = set(), []
for q in QUERIES:
    for lic in ('cc0', 'by'):
        for c in search(q, lic)[:8]:
            if c['id'] in seen or BAD.search(c['title']): continue
            seen.add(c['id']); cands.append(c)
        time.sleep(0.4)
for c in cands:
    f = DL / f"{c['id']}.mp3"
    if not f.exists(): subprocess.run(['curl', '-sL', '--max-time', '60', '-o', str(f), c['mp3']]); time.sleep(0.25)
    m = measure(decode(f)); c.update(m or {'len': 0, 'floor': 0, 'busy': 1, 'speech': 1})
    # lower is better: a quiet floor, a short focused hit, no voices; downloads break ties
    c['score'] = round(c['floor'] + 25 * c['busy'] + 80 * (0 if VOICE else max(0, c['speech'] - 0.2)) - 2 * np.log10(c['downloads'] + 10), 1)
cands.sort(key=lambda c: c['score'])
(WORK / f'{KIND}.json').write_text(json.dumps(cands, indent=1))
print(f'{KIND}: {len(cands)} candidates' + ('' if cands else
      ': try plainer words (what it IS, not what happens: "wood board drop", not "board slaps face"), one or two words'
      ' per query; if still nothing, reuse the nearest kind you already have'))
for i, c in enumerate(cands[:6], 1):   # #1 = best; sfx_pick.py kind=N takes #N
    print(f"  #{i}  {c['score']:6.1f}  floor {c['floor']:6.1f}  busy {c['busy']:.2f}  speech {c['speech']:.2f}  {c['len']:5.1f}s  {c['lic']:3s} {c['id']:>7} {c['user'][:16]:16s} {c['title'][:50]}")
