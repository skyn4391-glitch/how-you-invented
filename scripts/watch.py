#!/usr/bin/env python3
"""Stall watchdog for every render (works on macOS, Linux and Windows).

  python3 scripts/watch.py <log file> <cap seconds> -- <command ...>

Runs the command from the engine/ folder (or $WATCH_CWD) with its output in <log file>, and kills it when:
  - the log stops growing for 180 s (STALL seconds, env WATCH_STALL),
  - the log shows a page error or a TIMEOUT,
  - the total time passes <cap seconds>.
It prints one line at the end: EXIT <code> after <s> s (and WATCHDOG: <why> when it killed something).
"""
import os as _os, sys as _sys, subprocess as _sp
if _os.name == 'nt' and not _sys.flags.utf8_mode: _sys.exit(_sp.call([_sys.executable, '-X', 'utf8', *_sys.argv]))   # Windows: read, write and print UTF-8
import os, sys, time, signal, subprocess, pathlib

def main():
    if len(sys.argv) < 5 or sys.argv[3] != '--':
        sys.exit(__doc__)
    log, cap, cmd = pathlib.Path(sys.argv[1]).resolve(), float(sys.argv[2]), sys.argv[4:]
    stall = float(os.environ.get('WATCH_STALL', 180))
    cwd = os.environ.get('WATCH_CWD') or str(pathlib.Path(__file__).resolve().parent.parent / 'engine')
    log.parent.mkdir(parents=True, exist_ok=True)
    kw = {'start_new_session': True} if os.name != 'nt' else {'creationflags': subprocess.CREATE_NEW_PROCESS_GROUP}
    with open(log, 'w') as f:
        p = subprocess.Popen(cmd, cwd=cwd, stdout=f, stderr=subprocess.STDOUT, **kw)
    t0 = last = time.time(); size = -1; why = None
    while p.poll() is None:
        time.sleep(2)
        now, s = time.time(), log.stat().st_size
        if s != size: size, last = s, now
        text = log.read_text(errors='ignore')[-4000:]
        if 'pageerror' in text or 'TIMEOUT' in text: why = 'error in log'
        elif now - last > stall: why = f'no progress for {stall:.0f} s'
        elif now - t0 > cap: why = f'total cap {cap:.0f} s hit'
        if why:
            try:
                if os.name == 'nt': p.send_signal(signal.CTRL_BREAK_EVENT)
                else: os.killpg(p.pid, signal.SIGTERM)
                p.wait(10)
            except Exception:
                p.kill()
            break
    rc = p.wait()
    with open(log, 'a') as f:
        if why: f.write(f'WATCHDOG: {why}, killed\n')
        f.write(f'EXIT {rc} after {time.time() - t0:.0f} s\n')
    print(open(log).read()[-1500:], end='')
    sys.exit(1 if why else rc)

if __name__ == '__main__':
    main()
