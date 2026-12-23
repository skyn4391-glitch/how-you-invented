# Rendering on a free VM

GitHub Actions is blocked on this account — every job stops in six seconds with *"recent account payments have
failed or your spending limit needs to be increased"* — because GitHub meters Actions minutes on private repositories.
GitLab's free tier is 400 minutes a month, not unlimited.

The one option that is free without limit and keeps this repository private is a **self-hosted runner**: GitHub does not
meter Actions minutes for self-hosted runners at all. A small always-free VM runs the same workflows unchanged, and the
casts, lineups and contact sheets land in this repository exactly as before.

## What you need

- A free VM. **Oracle Cloud Always Free** gives 4 ARM cores and 24 GB, free with no time limit; Google Cloud's
  `e2-micro` is another. Both want a card for identity and neither charges it.
- About ten minutes at the VM's console.

## Setting it up

1. On GitHub, go to **Settings → Actions → Runners → New self-hosted runner** and copy the registration token it shows
   (it is only good for about an hour — if it expires, make another).

2. On the VM, in its terminal:

   ```
   curl -sSL https://raw.githubusercontent.com/skyn4391-glitch/how-you-invented/main/ci/runner-setup.sh | bash -s -- <registration-token>
   ```

   If that raw URL asks for a sign-in, because the repository is private, fetch the script with a short-lived token
   instead (GitHub → Settings → Developer settings → Personal access tokens → Fine-grained → Contents: Read):

   ```
   curl -sSL -H "Authorization: Bearer <github-token>" \
     https://raw.githubusercontent.com/skyn4391-glitch/how-you-invented/main/ci/runner-setup.sh | bash -s -- <registration-token>
   ```

   The script installs what the runs need (Blender's libraries, ffmpeg, Python) and the runner itself, picks the ARM build
   if the VM is ARM, and starts it.

3. On GitHub, **Settings → Secrets and variables → Actions → Variables → New repository variable**:
   - `RUNNER` — `self-hosted`

That is all. Every workflow now starts with

```
runs-on: ${{ vars.RUNNER || 'ubuntu-latest' }}
```

so the moment `RUNNER` is set, the jobs go to the free VM and cost no minutes. Delete the variable and they go back to
GitHub's runners the day the billing is fixed.

## What runs, and how long

| Workflow | What it does | On the VM |
|---|---|---|
| `cast` | Blender + MPFB → the five GLBs → committed (runs only when `build_cast.py` changes, or by hand) | ~2 min |
| `check` (script) | the word clock and the pacing check | seconds |
| `check` (scene) | a 12-frame smoke render, a still of every shot, the clip checker, the contact sheet and the lineup → committed | ~8–14 min a film, the two films in parallel |
| `curtain` | the whole 45 s film in 12 shards, joined, scored and published to its release | 30–40 min |

Nothing is metered, so the full film render can run here as often as you like.

## When something fails

On GitHub: **Actions → the run → the job → the log**. The failures this setup is most likely to hit, and what they mean:

- **A job waits forever, or says no runner matched** — `RUNNER` is not set, or not spelled `self-hosted`; the runner's
  labels must include `self-hosted`.
- **"Command not found: node"** — the runner was started before Node was installed. Installing Node 20 as the `runner`
  user (not with `apt`'s nodejs, which is too old) fixes it; the workflows' `setup-node` then finds it.
- **"Could not get the display / failed to launch chromium"** — the Playwright browser dependencies need `sudo`; the setup
  script installs them and gives the runner user `sudo`.
- **Blender quits on a missing `.so`** — add the library to the `apt-get install` line in `ci/runner-setup.sh` and re-run it.
- **The cast job says "MPFB is not enabled"** — the same extension-install step as on GitHub; re-run the job, it fetches the
  extension zip fresh each time.

The GitLab pipeline in `.gitlab-ci.yml` and `GITLAB.md` stay in the repository as the alternative (400 minutes a month), and the
GitHub workflows remain the primary path.
