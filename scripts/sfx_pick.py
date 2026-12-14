#!/usr/bin/env python3
"""Turn sound hunts into a Short's sound picks.

  python3 scripts/sfx_pick.py <hunt dir> <shorts/<object>/sounds.json> [kind=N ...]
  python3 scripts/sfx_pick.py <hunt dir> --list            every kind's top 6, numbered, with titles

Takes candidate #1 (the best ranked) of every <kind>.json in the hunt dir, or the #N you name (chair_snap=2 takes #2,
the same numbers sfx_hunt.py and --list print), and writes {kind: {id, mp3, where: "hit", len, gain, lic, user, title}} for sfx/mix.py. Lengths and gains start
import os as _os, sys as _sys, subprocess as _sp
if _os.name == 'nt' and not _sys.flags.utf8_mode: _sys.exit(_sp.call([_sys.executable, '-X', 'utf8', *_sys.argv]))   # Windows: read, write and print UTF-8
from sensible defaults per kind of sound; edit them after listening. CC-BY picks are listed at the end: they need the
credit line in the video description.
"""
import sys, json, pathlib
hunt = pathlib.Path(sys.argv[1])
if sys.argv[2:3] == ['--list']:
    for f in sorted(hunt.glob('*.json')):
        c = json.loads(f.read_text()); print(f.stem + ('' if c else ': no candidates (hunt again with plainer words)'))
        for i, x in enumerate(c[:6], 1): print(f"  #{i}  {x['lic']:3s} {x['id']:>7}  {x['len']:5.1f}s  {x['title'][:60]}")
    sys.exit(0)
out = pathlib.Path(sys.argv[2])
over = dict(a.split('=') for a in sys.argv[3:])
for k, v in over.items():
    if not v.isdigit() or int(v) < 1: sys.exit(f'{k}={v}: use the #number sfx_hunt.py / --list printed (1 = best)')
LONG = ('fall', 'crash', 'creak', 'rip', 'tear', 'fold', 'run', 'roll', 'whoosh', 'open', 'ratchet')
picks, credit = {}, []
for f in sorted(hunt.glob('*.json')):
    kind = f.stem; c = json.loads(f.read_text())
    if not c: print('no candidates:', kind, '(hunt again with plainer words, or reuse the nearest kind)'); continue
    n = int(over.get(kind, 1)); c = c[min(n, len(c)) - 1]
    ln = 1.2 if any(w in kind for w in LONG) else 0.6
    picks[kind] = {'id': c['id'], 'mp3': c['mp3'], 'where': 'hit', 'len': min(ln, c.get('len', ln) or ln), 'gain': -6, 'lic': c['lic'], 'user': c['user'], 'title': c['title']}
    if c['lic'] == 'by': credit.append(f"\"{c['title']}\" by {c['user']} (freesound.org/s/{c['id']}/, CC BY 4.0)")
    print(f"{kind:12s} #{min(n, 99):<2d} {c['lic']:3s} {c['id']:>7} floor {c.get('floor', 0):6.1f}  {c['title'][:50]}")
out.write_text(json.dumps(picks, indent=1)); print('wrote', out, len(picks), 'kinds')
if credit: print('\nCredit these in the description:\n' + '\n'.join(credit))
