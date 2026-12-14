"""Search Freesound for CC0 recordings (no account or API key needed): python3 fs_search.py "garage door opener" [n]
Prints id, length, downloads and title of the CC0 results, most downloaded first, with the hq preview link.
Always open the sound's page (https://freesound.org/s/<id>/) and check its licence says Creative Commons 0 before using it."""
import os as _os, sys as _sys, subprocess as _sp
if _os.name == 'nt' and not _sys.flags.utf8_mode: _sys.exit(_sp.call([_sys.executable, '-X', 'utf8', *_sys.argv]))   # Windows: read, write and print UTF-8
import sys, re, html, subprocess, urllib.parse
q = sys.argv[1]; n = int(sys.argv[2]) if len(sys.argv) > 2 else 12
url = 'https://freesound.org/search/?' + urllib.parse.urlencode({'q': q, 'f': 'license:"Creative Commons 0"', 's': 'Downloads (most first)'})
page = subprocess.run(['curl', '-sL', '--max-time', '30', url], capture_output=True, text=True, errors='replace').stdout
for m in list(re.finditer(r'data-mp3="(https://cdn\.freesound\.org/previews/\d+/(\d+)_\d+)-lq\.mp3"', page))[:n]:
    base, sid = m.group(1), m.group(2)
    blk = page[m.start(): m.start() + 6000]
    dur = re.search(r'data-duration="([\d.]+)"', page[max(0, m.start() - 400): m.start() + 400])
    t = re.search(r'/sounds/' + sid + r'/"[^>]*title="([^"]*)"', blk) or re.search(r'title="([^"]*)"', blk)
    dl = re.search(r'title="(\d+) downloads"', blk)
    print(f'{sid:>7} {float(dur.group(1)) if dur else 0:6.1f}s {dl.group(1) if dl else "?":>6} dl  {html.unescape(t.group(1))[:70] if t else ""}   {base}-hq.mp3')
