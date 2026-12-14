"""One page to hear every sound effect before it ships: the trimmed hit the mix uses, plus the runner-up recordings.

  python3 scripts/soundboard.py <shorts/<object>/sounds.json> <hunt dir> <sfx/cuts dir> <out dir>

sounds.json (from sfx_pick.py): {kind: {"id": <freesound id>, ...}}; optional "use" (what it plays under) and "alts"
([id, id]); without alts the next two ranked clips of that kind's hunt are offered. Copies the audio next to the
page (so it opens anywhere) and writes <out>/index.html. Claude cannot hear: this page is where a human says yes or no.
"""
import os as _os, sys as _sys, subprocess as _sp
if _os.name == 'nt' and not _sys.flags.utf8_mode: _sys.exit(_sp.call([_sys.executable, '-X', 'utf8', *_sys.argv]))   # Windows: read, write and print UTF-8
import sys, json, shutil, pathlib, html

picks = json.loads(pathlib.Path(sys.argv[1]).read_text()); HUNT = pathlib.Path(sys.argv[2]); CUTS = pathlib.Path(sys.argv[3])
OUT = pathlib.Path(sys.argv[4]); (OUT / 'a').mkdir(parents=True, exist_ok=True)
meta = {}
for f in HUNT.glob('*.json'):
    for c in json.loads(f.read_text()): meta[c['id']] = c

def card(c, label, src):
    lic = 'CC0 (public domain)' if c['lic'] == 'cc0' else 'CC-BY (credit in description)'
    return f'''<div class="snd"><div class="lab">{label}</div><audio controls preload="none" src="{src}"></audio>
<div class="meta"><a href="https://freesound.org/s/{c['id']}/" target="_blank">{html.escape(c['title'][:60])}</a> &middot; {html.escape(c['user'])} &middot; {lic}
&middot; background {c['floor']:.0f} dB</div></div>'''

rows = []
for kind, p in picks.items():
    c = {'floor': 0, **p, **meta.get(p['id'], {})}; cut = next((f for f in (CUTS / f"{kind}-{p['id']}.flac", CUTS / f'{kind}.flac') if f.exists()), None)
    if cut: shutil.copy(cut, OUT / 'a' / cut.name)
    alts = []
    ranked = json.loads((HUNT / f'{kind}.json').read_text()) if (HUNT / f'{kind}.json').exists() else []
    for a in p.get('alts') or [r['id'] for r in ranked if r['id'] != p['id']][:2]:
        src = HUNT / 'dl' / f'{a}.mp3'
        have = OUT / 'a' / f'{a}.mp3'
        if a in meta and src.exists(): shutil.copy(src, have)
        if a in meta and have.exists(): alts.append(card(meta[a], 'Other option (full recording)', f'a/{a}.mp3'))   # kept from an earlier board
    rows.append(f'''<section><h2>{html.escape(kind.replace('_', ' '))}</h2><p class="use">{html.escape(p.get('use', ''))}</p>
{card(c, 'Used in the cut (trimmed)', f'a/{cut.name}' if cut else '')}{''.join(alts)}</section>''')
NAME = OUT.resolve().parent.parent.name.replace('-', ' ').capitalize()

(OUT / 'index.html').write_text(f'''<!doctype html><meta charset="utf-8"><title>{NAME}: sound board</title>
<style>
body{{margin:0;background:#141517;color:#e8e6e1;font:15px/1.45 -apple-system,"Helvetica Neue",sans-serif}}
main{{max-width:860px;margin:0 auto;padding:40px 24px 80px}} h1{{font-size:26px;margin:0 0 6px}} .lead{{color:#a3a09a;margin:0 0 28px}}
section{{border-top:1px solid #2a2c30;padding:18px 0}} h2{{font-size:17px;margin:0 0 2px;text-transform:capitalize}}
.use{{color:#a3a09a;margin:0 0 10px;font-size:14px}} .snd{{display:grid;grid-template-columns:190px 1fr;gap:4px 14px;align-items:center;margin:8px 0}}
.lab{{font-size:13px;color:#d8b65a}} audio{{width:100%;height:32px}} .meta{{grid-column:2;font-size:12px;color:#8d8a84}} a{{color:#9cc3ff}}
</style><main><h1>{NAME}: every sound effect</h1>
<p class="lead">Each row is one action in the Short. The top player is the trimmed hit the mix uses. If one sounds wrong,
say which row and I swap it for an option underneath or hunt again.</p>{''.join(rows)}</main>''')
print('wrote', OUT / 'index.html', len(rows), 'rows')
