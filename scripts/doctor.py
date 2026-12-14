#!/usr/bin/env python3
"""Setup check: python3 scripts/doctor.py   (add --fix to run the safe install steps for you)

Checks everything the skill needs and prints the exact fix for anything missing:
  Python 3.9+ with numpy, Pillow, scipy (in a virtual environment where the Python asks for one)  |  Node 18+  |  ffmpeg + ffprobe  |  engine/node_modules (playwright-core)
  a browser for rendering (Playwright's Chromium or Google Chrome)  |  the 3D people in engine/assets/  |  yt-dlp (optional)
Then it renders one test still of the hammock example, which proves the whole 3D engine works on this computer.
"""
import os as _os, sys as _sys, subprocess as _sp
if _os.name == 'nt' and not _sys.flags.utf8_mode: _sys.exit(_sp.call([_sys.executable, '-X', 'utf8', *_sys.argv]))   # Windows: read, write and print UTF-8
import os, sys, shutil, subprocess, pathlib, importlib.util

HERE = pathlib.Path(__file__).resolve().parent.parent
FIX = '--fix' in sys.argv
ok_all = True

def say(ok, what, fix='', optional=False):
    global ok_all
    print(('OK    ' if ok else 'OPTIONAL ' if optional else 'MISSING ') + what + ('' if ok or not fix else f'\n        fix: {fix}'))
    if not ok and not optional: ok_all = False
    return ok

def run(cmd, **kw):
    try: return subprocess.run(cmd, capture_output=True, text=True, errors='replace', timeout=kw.pop('timeout', 60), **kw)
    except Exception as e: return None

WIN, MAC = os.name == 'nt', sys.platform == 'darwin'
PY = 'python' if WIN else 'python3'     # what to type: Windows' python.org installer gives "python" (and "py"), not "python3"
NPM, NPX = shutil.which('npm') or 'npm', shutil.which('npx') or 'npx'    # full path: on Windows they are npm.cmd / npx.cmd
say(sys.version_info >= (3, 9), f'Python {sys.version.split()[0]}', 'install Python 3.9 or newer from python.org' + ('  (tick "Add python.exe to PATH" in the installer)' if WIN else ''))
# how pip may install here: inside a virtual environment plainly; a Python that refuses outside installs (Homebrew's,
# PEP 668 "externally managed") needs a virtual environment first; any other Python takes --user
IN_VENV = sys.prefix != getattr(sys, 'base_prefix', sys.prefix)
import sysconfig
MANAGED = not IN_VENV and (pathlib.Path(sysconfig.get_paths()['stdlib']) / 'EXTERNALLY-MANAGED').exists()
VENV_FIX = ('python3 -m venv .venv && source .venv/bin/activate && python -m pip install numpy Pillow scipy   (then run every step from that terminal, or start Claude Code from it)'
            + ('' if MAC else '   (Ubuntu/Debian: if venv is missing, sudo apt install python3-venv first)'))
def pip_cmd(*pkgs): return [sys.executable, '-m', 'pip', 'install', *([] if IN_VENV else ['--user']), *pkgs]
missing = [m for m in ('numpy', 'PIL', 'scipy') if importlib.util.find_spec(m) is None]
if missing and FIX and not MANAGED:
    run(pip_cmd(*[{'PIL': 'Pillow'}.get(m, m) for m in missing]), timeout=600)
    importlib.invalidate_caches(); missing = [m for m in ('numpy', 'PIL', 'scipy') if importlib.util.find_spec(m) is None]
say(not missing, 'Python packages numpy, Pillow, scipy', VENV_FIX if MANAGED else ' '.join(pip_cmd('numpy', 'Pillow', 'scipy')))

node = shutil.which('node'); v = run(['node', '--version']) if node else None
major = int(v.stdout.strip().lstrip('v').split('.')[0]) if v and v.stdout else 0
say(major >= 18, f'Node {v.stdout.strip() if v else "(not found)"}', 'install Node 18 or newer from nodejs.org')
say(bool(shutil.which('ffmpeg')) and bool(shutil.which('ffprobe')), 'ffmpeg + ffprobe',
    'brew install ffmpeg (Homebrew first, from brew.sh), or download ffmpeg and ffprobe from evermeet.cx/ffmpeg into /usr/local/bin' if MAC else
    'winget install --id Gyan.FFmpeg -e   (then close and reopen the terminal, and Claude Code, so it is found)' if WIN else
    'sudo apt install ffmpeg   (Fedora: sudo dnf install ffmpeg, Arch: sudo pacman -S ffmpeg)')
say(bool(shutil.which('curl')), 'curl (downloads the sound effects)',
    'sudo apt install curl' if not (MAC or WIN) else 'curl ships with macOS and Windows 10+: update the system')

nm = HERE / 'engine' / 'node_modules' / 'playwright-core'
if not nm.exists() and FIX and major >= 18: run([NPM, 'install'], cwd=HERE / 'engine', timeout=600)
say(nm.exists(), 'engine/node_modules (playwright-core)', 'cd engine && npm install')

assets = HERE / 'engine' / 'assets'
people = sorted(p.name for p in assets.glob('*.glb'))
say(len(people) >= 2 and (assets / 'ph' / 'sky_2k.hdr').exists() and (assets / 'anim' / 'ual2' / 'UAL2_Standard.glb').exists(), f'3D people, textures + motion clips in engine/assets ({", ".join(people) or "none"})',
    'the assets folder is missing: download the full how-you-invented.zip again (the people are inside it)')
say(bool(shutil.which('yt-dlp')) or importlib.util.find_spec('yt_dlp') is not None, 'yt-dlp (optional: step 1 checks YouTube with it)', ('brew install yt-dlp' if shutil.which('brew') else ' '.join(pip_cmd('yt-dlp'))) + '   (or let Claude search YouTube with its web search)', optional=True)

if nm.exists():
    out = HERE / 'shorts' / 'hammock' / 'out' / 'doctor'
    (out / 'v_wide.png').unlink(missing_ok=True)          # a still from an earlier run must not count
    r = run([sys.executable, str(HERE / 'scripts' / 'watch.py'), str(out / 'doctor.log'), '600', '--', 'node', 'run.mjs', 'hammock.html', 'views', str(out), 'wide'], timeout=700)
    good = (out / 'v_wide.png').exists()
    if not good and r is not None and 'no browser' in (r.stdout or ''):
        if FIX: run([NPX, '--no-install', 'playwright-core', 'install', 'chromium'], cwd=HERE / 'engine', timeout=900); r = run([sys.executable, str(HERE / 'scripts' / 'watch.py'), str(out / 'doctor.log'), '600', '--', 'node', 'run.mjs', 'hammock.html', 'views', str(out), 'wide'], timeout=700); good = (out / 'v_wide.png').exists()
    log = (out / 'doctor.log').read_text(errors='replace') if (out / 'doctor.log').exists() else ''
    if 'software rendering' in log:
        print('NOTE  no graphics card in use: the 3D is drawn by the CPU, so a whole film takes hours (stills and checks are fine).'
              '\n      On a computer with a graphics card, update its driver; on a laptop, plug it in.')
    say(good, f'test render of the 3D engine -> {out / "v_wide.png"}',
        'cd engine && npx --no-install playwright-core install chromium   (or install Google Chrome)'
        + ('' if MAC or WIN else ';  on Linux the browser may also need system libraries: cd engine && npx --no-install playwright-core install-deps chromium (it asks for your password)')
        + '; log: ' + str(out / 'doctor.log'))
print('\nREADY: everything works.' if ok_all else f'\nNot ready yet: run the fixes above (or: {PY} scripts/doctor.py --fix), then run this again.')
if WIN: print('On Windows, type "python" (or "py") wherever SKILL.md says "python3".')
sys.exit(0 if ok_all else 1)
