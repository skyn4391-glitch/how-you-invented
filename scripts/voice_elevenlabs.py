#!/usr/bin/env python3
"""Make the voice with ElevenLabs (a natural AI voice), with the exact time of every word.

  python3 scripts/voice_elevenlabs.py --list                         the voices on your ElevenLabs account
  python3 scripts/voice_elevenlabs.py shorts/<object> --voice <id>   reads vo.txt -> voice.wav + words.json

Needs your own ElevenLabs API key in the environment variable ELEVENLABS_API_KEY (elevenlabs.io, profile menu, API
keys). Each run uses your ElevenLabs credits (about one credit per character of vo.txt), so it only runs when you ask.
Optional: --model <model id> (default eleven_multilingual_v2).

The voice is trimmed so the first word starts at 0.08 s (the hits start talking by 0.10 s). words.json holds every
word's start and end, straight from ElevenLabs, so there is no guessing: next, run
  python3 scripts/timing.py shorts/<object> --words shorts/<object>/words.json
"""
import os, sys, json, base64, pathlib, subprocess, shutil, tempfile, urllib.request, urllib.error
if os.name == 'nt' and not sys.flags.utf8_mode: sys.exit(subprocess.call([sys.executable, '-X', 'utf8', *sys.argv]))   # Windows: UTF-8 everywhere

API = os.environ.get('ELEVENLABS_BASE', 'https://api.elevenlabs.io')
LEAD = 0.08

def call(path, body=None):
    key = os.environ.get('ELEVENLABS_API_KEY', '').strip()
    if not key: sys.exit('no API key: set ELEVENLABS_API_KEY to your ElevenLabs key (elevenlabs.io > profile > API keys), then run this again')
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(API + path, data=data, headers={'xi-api-key': key, 'Content-Type': 'application/json', 'Accept': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=300) as r: raw = r.read()
        try: return json.loads(raw.decode('utf-8'))
        except ValueError: sys.exit(f'ElevenLabs sent something unexpected: {raw[:300]!r}')
    except urllib.error.HTTPError as e:
        sys.exit(f'ElevenLabs said {e.code}: {e.read().decode("utf-8", "replace")[:400]}')
    except urllib.error.URLError as e:
        if 'CERTIFICATE' not in str(e).upper(): sys.exit(f'could not reach ElevenLabs: {e.reason}')
        if not shutil.which('curl'): sys.exit('this Python cannot check web certificates and curl is missing (macOS python.org: run "Install Certificates.command" in the Python folder)')
        with tempfile.TemporaryDirectory() as td:         # this Python has no certificate store (python.org builds on macOS): curl has its own
            h = pathlib.Path(td) / 'h'; h.write_text(f'xi-api-key: {key}\nContent-Type: application/json\n', encoding='utf-8')
            cmd = ['curl', '-sS', '--max-time', '300', '-H', f'@{h}', API + path]
            if data is not None: b = pathlib.Path(td) / 'b'; b.write_bytes(data); cmd += ['--data-binary', f'@{b}']
            r = subprocess.run(cmd, capture_output=True)
            if r.returncode: sys.exit(f'could not reach ElevenLabs: {r.stderr.decode("utf-8", "replace")[:300]}')
            try: return json.loads(r.stdout.decode('utf-8'))
            except ValueError: sys.exit(f'ElevenLabs sent something unexpected: {r.stdout[:300]!r}')

def words_from(al):
    """Group the per-character timing into words: a word starts at its first letter and ends at its last."""
    out, cur = [], None
    for ch, a, b in zip(al['characters'], al['character_start_times_seconds'], al['character_end_times_seconds']):
        if ch.isspace():
            if cur: out.append(cur); cur = None
            continue
        if cur is None: cur = {'word': ch, 'start': a, 'end': b}
        else: cur['word'] += ch; cur['end'] = b
    if cur: out.append(cur)
    return out

def main():
    if '--list' in sys.argv:
        for v in call('/v1/voices').get('voices', []):
            labels = ', '.join(f'{x}' for x in (v.get('labels') or {}).values())
            print(f"{v['voice_id']}  {v.get('name', '')}  ({labels})")
        print('\nPick one and run: python3 scripts/voice_elevenlabs.py shorts/<object> --voice <id>')
        return
    if len(sys.argv) < 2 or sys.argv[1].startswith('--') or '--voice' not in sys.argv: sys.exit(__doc__)
    d = pathlib.Path(sys.argv[1]); voice = sys.argv[sys.argv.index('--voice') + 1]
    model = sys.argv[sys.argv.index('--model') + 1] if '--model' in sys.argv else 'eleven_multilingual_v2'
    if not (d / 'vo.txt').exists(): sys.exit(f'no {d / "vo.txt"}: run python3 scripts/timing.py {d} first')
    if not shutil.which('ffmpeg'): sys.exit('ffmpeg is missing: run python3 scripts/doctor.py')
    lines = [l.strip() for l in (d / 'vo.txt').read_text(encoding='utf-8').splitlines() if l.strip()]
    text = ' '.join(lines)
    print(f'asking ElevenLabs for {len(text)} characters (about {len(text)} credits) in voice {voice} ...')
    r = call(f'/v1/text-to-speech/{voice}/with-timestamps?output_format=mp3_44100_128', {'text': text, 'model_id': model})
    if not r.get('audio_base64') or not r.get('alignment'): sys.exit(f'ElevenLabs sent no audio: {str(r)[:300]}')
    words = words_from(r['alignment'])
    if not words: sys.exit('ElevenLabs sent no word timing')
    mp3 = d / 'voice_elevenlabs.mp3'; mp3.write_bytes(base64.b64decode(r['audio_base64']))
    shift = round(words[0]['start'] - LEAD, 3)              # >0: cut the silence before the first word; <0: add some
    af = f'atrim=start={shift},asetpts=PTS-STARTPTS' if shift > 0 else f'adelay={round(-shift * 1000)}:all=1'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(mp3), '-af', af, '-ar', '48000', '-ac', '1', str(d / 'voice.wav')], check=True)
    for w in words: w['start'] = round(w['start'] - shift, 3); w['end'] = round(w['end'] - shift, 3)
    (d / 'words.json').write_text(json.dumps(words, indent=1), encoding='utf-8')
    print(f'wrote {d / "voice.wav"} and {d / "words.json"}: {len(words)} words, voice {words[0]["start"]:.2f}-{words[-1]["end"]:.2f} s')
    print(f'next: python3 scripts/timing.py {d} --words {d / "words.json"}')

if __name__ == '__main__':
    main()
