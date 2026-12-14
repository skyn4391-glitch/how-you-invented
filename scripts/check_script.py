#!/usr/bin/env python3
"""Script check for a "How you invented" Short: the ladder rules measured on Odd Tilt's hits (STUDY.md).

  python3 check_script.py <short folder>      # reads script.txt (+ timing.json if present); exits 1 on any FAIL

FAIL = breaks a rule the hits never break. WARN = worth a second look, not fatal.
  0. 120-140 words.
  1. The first line is a motive (you want something / have a problem), not a fact.
  2. It's a ladder: at least 4 fixes ("So you ..."), each one something you can watch being built.
  3. At least 3 failures ("Until / Except / But ..."), physical, and they come between fixes.
  4. The ending loops back to the first line (shares its subject) or says "you invented".
  5. Pacing from timing.json: voice starts <= 0.12 s, 3.4-3.8 words/s, 33-45 s long, ends <= 0.4 s after the last word.
"""
import os as _os, sys as _sys, subprocess as _sp
if _os.name == 'nt' and not _sys.flags.utf8_mode: _sys.exit(_sp.call([_sys.executable, '-X', 'utf8', *_sys.argv]))   # Windows: read, write and print UTF-8
import json, re, sys, pathlib

BUILD = r"(hang|hung|build|built|make|made|add|cut|chop|bolt|strap|tape|nail|glue|staple|attach|put|stack|tie|screw|weld|wire|bend|drill|mount|fit|install|stick|wrap|carve|saw|sew|tape|rig|clamp|hinge|stretch)"
FAIL_W = r"(slap|burst|bash|collapse|cave(s|d)? in|leak|flood|freeze|froze|melt|sting|bite|scald|pop|shatter|sink|sank|slip|slide|roll(s|ed)? over|blow(s|n)? away|catch(es)? fire|slam|snap|hit|break|broke|smash|crush|fall|fell|trip|burn|soak|drown|pinch|squash|launch|fly|flies|stab|crack|rip|tear|cut|bleed|shock|kick|whack|bonk|knock|explode|splash|squirt|choke|stuck|walk(s|ed)? (right )?through|fold|pin|flip|dump|tip(s|ped)? over|drop|land(s|ed)? (right )?on)"
FACT = r"(\b1[5-9]\d\d\b|\b20\d\d\b|was invented|were invented|did you know|the first|\bin the year\b|\bhistory\b|\bpercent\b|\d)"
STOP = set("the a an your you my his her it its so and to of in on from with for at by is are was".split())

def main():
    folder = pathlib.Path(sys.argv[1])
    rows = [r.strip() for r in (folder / "script.txt").read_text().splitlines()]
    lines = [r for r in rows if r and not r.startswith("[")]
    notes = [r for r in rows if r.startswith("[")]
    res = []
    def rep(level, msg): res.append((level, msg))

    # 0. length: the hits run 120-140 words (it was only in the prose; a 171-word draft passed)
    nw = sum(len(re.findall(r"[A-Za-z0-9']+", l)) for l in lines)
    rep("PASS" if 120 <= nw <= 140 else "FAIL", f"{nw} words (hits 120-140)")

    # 1. motive first
    first = lines[0]
    if re.search(FACT, first, re.I): rep("FAIL", f"line 1 reads like a fact, not a motive: {first!r}")
    elif not re.search(r"\b(you|your)\b", first, re.I): rep("FAIL", f"line 1 has no 'you': the hits open on YOUR want or problem: {first!r}")
    else: rep("PASS", f"line 1 is a motive: {first!r}")

    # 2. fixes
    fixes = [(i, l) for i, l in enumerate(lines) if re.match(r"^(so|then|now|and)\b.*\byou\b", l, re.I) or re.match(r"^so you\b", l, re.I)]
    fixes = [(i, l) for i, l in fixes if re.search(BUILD, l, re.I)]
    if len(fixes) < 4: rep("FAIL", f"only {len(fixes)} fixes you can watch being built (need 4+)")
    else: rep("PASS", f"{len(fixes)} build fixes: " + " | ".join(l for _, l in fixes))
    for i, l in enumerate(lines):
        if re.match(r"^so you\b", l, re.I) and not re.search(BUILD, l, re.I):
            rep("FAIL", f"fix with nothing to build on screen: {l!r} (use a build verb: hang, build, add, bolt, chop...)")

    # 3. failures
    fails = [(i, l) for i, l in enumerate(lines) if re.match(r"^(until|except|but|then)\b", l, re.I) or re.search(r"\b(walks right through|slams|snaps)\b", l, re.I)]
    phys = [(i, l) for i, l in fails if re.search(FAIL_W, l, re.I)]
    if len(phys) < 3: rep("FAIL", f"only {len(phys)} physical failures (need 3+): " + " | ".join(l for _, l in fails))
    else: rep("PASS", f"{len(phys)} physical failures: " + " | ".join(l for _, l in phys))
    body = [l for _, l in phys if re.search(r"\b(face|neck|nuts|head|back|spine|eye|nose|foot|hand|arm|leg|ass|balls|crotch)\b", l, re.I)]
    # injuries are an option, never a rule (K9): only say what's there
    rep("INFO", f"{len(body)} failure(s) hurt you" + ("; if a mark stays, a shot note must say so (\"from here to the end\")" if body else ""))
    # every fix needs a shot note above it saying what that rung LOOKS like, so the ladder is planned to climb (K8)
    for k, r in enumerate(rows):
        if r and not r.startswith("[") and re.match(r"^so you\b", r, re.I):
            prev = next((rows[j] for j in range(k - 1, -1, -1) if rows[j]), "")
            if not prev.startswith("["): rep("WARN", f"no shot note above the fix {r!r}: say what this rung looks like (material, shape, new part)")
    beats = [l for l in lines if re.match(r"^(clever|genius|perfect|brilliant)[!.]$", l, re.I)]
    rep("INFO", f"payoff beats: {beats or 'none (allowed, not required)'}")

    # 4. ending
    last = lines[-1]
    key = {w.lower().strip(".,!?") for w in first.split()} - STOP
    shared = sorted(k for k in key if re.search(r"\b" + re.escape(k) + r"\b", last, re.I))
    if re.search(r"invented", last, re.I): rep("PASS", f"ends on 'you invented': {last!r}")
    elif shared: rep("PASS", f"last line loops to the first (shares {shared}): {last!r}")
    else: rep("FAIL", f"last line neither loops to line 1 nor says 'you invented': {last!r}")
    if len(last.split()) > 9: rep("WARN", "last line is long: the hits end right on a short punchline")

    # 5. pacing
    tj = folder / "timing.json"
    if tj.exists():
        d = json.loads(tj.read_text()); rate = d["words"] / (d["last_word_end"] - d["voice_start"])
        tail = d["duration"] - d["last_word_end"]
        for ok, msg in [(d["voice_start"] <= 0.12, f"voice starts at {d['voice_start']:.2f} s (hits 0.08-0.10)"),
                        (3.4 <= rate <= 3.8, f"{rate:.2f} words/s (hits 3.46-3.70)"),
                        (33 <= d["duration"] <= 45, f"{d['duration']:.1f} s long (hits 33-51, most ~33-36)"),
                        (tail <= 0.4, f"ends {tail:.2f} s after the last word (hits 0.24-0.38; the lows ~1 s)")]:
            rep("PASS" if ok else "FAIL", msg)
        rep("INFO", f"timing source: {d['source']}")
    else:
        rep("WARN", "no timing.json yet: run timing.py")

    for lv, m in res: print(f"{lv:4s}  {m}")
    bad = sum(1 for lv, _ in res if lv == "FAIL")
    print(f"\n{'FAILED' if bad else 'OK'}: {bad} fail, {sum(1 for lv, _ in res if lv == 'WARN')} warn")
    sys.exit(1 if bad else 0)

if __name__ == "__main__":
    main()
