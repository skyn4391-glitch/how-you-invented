#!/usr/bin/env python3
"""Print the clip checker's report in a few lines, so a CI log says what went wrong.

  node run.mjs <page>.html check out/check.json     # writes the report
  python3 scripts/summarise_check.py out/check.json

Exit 0 always: the checker's own verdict is in the file, and a Short being mid-build should not
fail the whole job on its report. Read the lines it prints.
"""
import json, sys, pathlib


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    p = pathlib.Path(sys.argv[1])
    if not p.exists():
        print(f'no {p}: the check did not run (the page failed to load)')
        return
    d = json.loads(p.read_text())
    print(f"duration {d['duration']:.2f} s, checked every {d['step']} s")
    hook = d.get('hook') or []
    if hook:
        print(f'{len(hook)} HOOK failure(s) in the first second (the hits hook by 0.5 s):')
        for h in hook:
            print('  ', h)
    else:
        print('HOOK: ok')
    probs = d.get('problems') or []
    if not probs:
        print('no problems the checker can see. That is the floor, not the finish: look at the stills.')
        return
    print(f'{len(probs)} problem(s):')
    for q in probs[:30]:
        rng = ', '.join(f"{a:.2f}-{b:.2f}" for a, b in q.get('ranges', [])[:3])
        unit = '' if q['kind'] in ('HOLE', 'GAP', 'FACE') else f" {q.get('max_cm', 0)} cm"
        print(f"  {q['kind']:6s} {q['a']} ~ {q['b']}{unit}  at {rng}")
    if len(probs) > 30:
        print(f'  ... and {len(probs) - 30} more')
    ok = d.get('allowed') or []
    if ok:
        print(f'({len(ok)} allowed contact(s), each with its reason)')


if __name__ == '__main__':
    main()
