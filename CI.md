# Rendering on GitHub (public repository)

**Decision: the repository is public.** Public repositories get unlimited GitHub-hosted Actions minutes with no card,
so the default `runs-on: ${{ vars.RUNNER || 'ubuntu-latest' }}` lines use GitHub's own runners and nothing below needs
to be set. Leave `RUNNER` and `SHARDS` unset.

To switch: on GitHub, repository → **Settings → General → Danger Zone → Change visibility → Make public**.

The notes below are the alternatives kept for reference (they are not needed while the repository is public).

---

GitHub Actions was blocked on this account — every job stopped in six seconds with *"recent account payments have
failed or your spending limit needs to be increased"* — because GitHub meters Actions minutes on private repositories.
GitLab's free tier is 400 minutes a month, not unlimited, and the always-free VMs at Oracle and Google both want a
card on file.

The routes that needed no card and kept the repository private:

## What you need

- Nothing but the browser you have — no card, no second machine.
- One thing from GitHub: **Settings → Actions → Runners → New self-hosted runner**, and the registration token it shows
  (it lasts about an hour).

## Setting it up

1. Open `colab/runner.ipynb` in [Colab](https://colab.research.google.com) (File → Upload notebook → pick it from
   Files, or drag it into Colab from the app).
2. Run the first cell and paste the registration token.
3. Run the second cell — it installs what the runs need and the runner itself.
4. Run the third cell — the runner's log scrolls in the cell. **Keep the tab open**: the VM is the runner. Close it and
   the next queued job waits for you to open it again.
5. On GitHub, **Settings → Secrets and variables → Actions → Variables → New repository variable**: `RUNNER` —
   `self-hosted`.

Every workflow now starts with `runs-on: ${{ vars.RUNNER || 'ubuntu-latest' }}`, so the moment `RUNNER` is set, the
jobs go to the Colab VM and cost no minutes. Delete the variable and they go back to GitHub's runners the day the
billing is fixed.

The Colab VM has 2 cores. For the whole film, set one more variable: `SHARDS` — `2` (see `curtain.yml`); 12 shards at
once will fight over two cores. The cast and the scene checks run as they are.

## What runs, and how long

| Workflow | What it does | On the Colab VM |
|---|---|---|
| `cast` | Blender + MPFB → the five GLBs → committed (runs only when `build_cast.py` changes, or by hand) | ~8 min |
| `check` (script) | the word clock and the pacing check | seconds |
| `check` (scene) | a 12-frame smoke render, a still of every shot, the clip checker, the contact sheet and the lineup → committed | ~14–55 min a film |
| `curtain` | the whole 45 s film in shards, joined, scored and published to its release | ~35–90 min with `SHARDS=2` |

Nothing is metered, so the film can run here as often as you like while the tab is open.

## If the Colab session drops

The runner stops with the tab. Open the notebook again and run cells 2 (with the same token while it lasts) and 3; a
job that was in flight starts again on the next push.

## The other ways, for reference

- **A public repository** — Actions is unlimited and free with no card, but the code, the cast and every render become
  visible to anyone.
- **Oracle Cloud Always Free** (4 ARM cores, 24 GB) or a computer of your own as a permanent runner, with
  `ci/runner-setup.sh` — unlimited, private, but the always-free VMs want a card for identity.
- **GitLab** — 400 minutes a month, no card (the pipeline is in `.gitlab-ci.yml`, the setup in `GITLAB.md`).

The setup ends with: on any of the three, the first run is the cast rebuild with the corrected shape targets, then the
lineup with the irises and the new clothes, then the film.
