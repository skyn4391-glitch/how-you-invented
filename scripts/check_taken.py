#!/usr/bin/env python3
"""Is this object still open? Checks YouTube for an existing "How you invented the <object>" Short.

  python3 scripts/check_taken.py hammock
  python3 scripts/check_taken.py "pizza cutter"

1. objects.md: is it on the Taken list?
2. YouTube search: the top 40 results for "how you invented the <object>" (titles that match the format).
3. Every Short title on the channels that make this format (they don't always show up in search).
Needs yt-dlp (pip install yt-dlp). Without it, step 2 and 3 are skipped: then search YouTube yourself (or with your web
search tool) for the exact phrase and look at the last two weeks of results before you build.
Exit code 0 = open, 1 = taken (or looks taken), 2 = could not check YouTube.
"""
import os as _os, sys as _sys, subprocess as _sp
if _os.name == 'nt' and not _sys.flags.utf8_mode: _sys.exit(_sp.call([_sys.executable, '-X', 'utf8', *_sys.argv]))   # Windows: read, write and print UTF-8
import re, sys, shutil, pathlib, subprocess

CHANNELS = ['@OddTilt', '@Hidden_Mechanic', '@PolyWhat3D', '@OoopsActually', '@OddballRules']
HERE = pathlib.Path(__file__).resolve().parent.parent

import importlib.util
# yt-dlp as a program, or (a pip --user install whose folder isn't on PATH, common on Windows) as a Python module
YTDLP = ['yt-dlp'] if shutil.which('yt-dlp') else [sys.executable, '-m', 'yt_dlp'] if importlib.util.find_spec('yt_dlp') else None

def ytdlp(args, timeout=150):
    try:
        r = subprocess.run(YTDLP + ['--encoding', 'utf-8', '--no-update', '--flat-playlist', '--no-warnings'] + args, capture_output=True, text=True, errors='replace', timeout=timeout)
        return (r.stdout or '').splitlines()
    except subprocess.TimeoutExpired:
        return []

def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    obj = ' '.join(sys.argv[1:]).strip().lower()
    word = re.compile(r'\b' + r'\s*'.join(re.escape(w) for w in obj.split()) + r's?\b', re.I)
    taken = False
    txt = (HERE / 'objects.md').read_text()
    sec = txt.split('## Taken', 1)[1].split('## Open', 1)[0] if '## Taken' in txt else ''
    if word.search(sec): print(f'TAKEN  "{obj}" is on the Taken list in objects.md'); taken = True
    if not YTDLP:
        print('SKIP   yt-dlp not installed (pip install yt-dlp): search YouTube yourself for', f'"how you invented the {obj}"')
        sys.exit(1 if taken else 2)
    hits, other = [], 0
    FORMAT = re.compile(r"\b(how|when|why)\s+you\b.*\binvent|\byou\s+(just\s+)?(accidentally\s+)?invent", re.I)   # the format's own title shape
    for line in ytdlp(['--print', '%(title)s | %(channel)s | %(view_count)s | %(id)s', f'ytsearch40:how you invented the {obj}']):
        title = line.split(' | ')[0]
        if word.search(title) and FORMAT.search(title): hits.append('search: ' + line)
        elif word.search(title) and re.search(r'invent', title, re.I): other += 1
    for ch in CHANNELS:
        for line in ytdlp(['--print', '%(title)s | %(view_count)s | %(id)s', f'https://www.youtube.com/{ch}/shorts']):
            if word.search(line.split(' | ')[0]): hits.append(f'{ch}: {line}')   # anything about it on a format channel counts
    if hits:
        print(f'TAKEN? "{obj}" already has Shorts with its name in the title. Open each one and check it is this format:')
        for h in hits: print('   ', h)
        sys.exit(1)
    if other: print(f'INFO   {other} other videos are history explainers ("Who invented the {obj}?"): a different format, they don\'t count')
    print(f'OPEN   no "how you invented the {obj}" Short in the top 40 search results or on {len(CHANNELS)} format channels')
    sys.exit(1 if taken else 0)

if __name__ == '__main__':
    main()
