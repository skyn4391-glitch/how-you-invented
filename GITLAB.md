# Rendering on GitLab

The private GitHub repository's Actions minutes are blocked, so the renders run on GitLab's free shared runners.
GitLab is the compute; GitHub stays the storage. Every job clones this repository with a token, does its work, and
commits the results back here — the GLBs, the lineup, the contact sheets — so the app keeps reading the same files.

## What only you can do (about five minutes)

1. **Make a GitLab account** at https://gitlab.com — free, and email verification is the only step.

2. **Bring the project over.** In GitLab: *New project → Import project → GitHub*, authorise GitLab to read your
   GitHub repositories, pick `how-you-invented`, and leave it **private**. This copies the repository, including
   `.gitlab-ci.yml`, so the pipeline exists.

3. **Make a GitHub token** with write access to this repository: GitHub → *Settings → Developer settings →
   Personal access tokens → Fine-grained tokens → Generate new token*.
   - Repository access: only `skyn4391-glitch/how-you-invented`
   - Permissions: **Contents: Read and write** (that is all it needs)
   - Copy the token.

4. **Give the token to GitLab.** In the GitLab project: *Settings → CI/CD → Variables → Add variable*:
   - `GITHUB_PAT` — the token, **masked**
   - `GITHUB_REPO` — `skyn4391-glitch/how-you-invented`

5. **Run it.** *Build → Pipelines → Run pipeline* with `RUN_CAST` set to `1`. That rebuilds the five bodies with
   the corrected shape targets and then checks the curtain and high-heels scenes.

## What runs, and what it costs

| Job | What it does | Roughly |
|---|---|---|
| `cast` | Blender + MPFB + the MakeHuman CC0 pack → the five GLBs → committed | ~8 min cold, ~1 min cached |
| `scene` (curtain) | 12-frame smoke render, a still of every shot, the clip checker, the contact sheet, the lineup → committed | ~13 min |
| `scene` (high-heels) | the same for that film | ~12 min |

That is about 25 minutes a run, inside GitLab's 400 free minutes a month — roughly a dozen runs. The full sharded
film render (an hour of compute per film) is deliberately **not** here: it belongs on a machine with minutes to
spare, and the scene checks are what tell us whether the cast and the clothes look right.

The `cast` job only runs when `cast/build_cast.py` changes, when a pipeline is run by hand with `RUN_CAST=1`, or
when you press its ▶ button in *Build → Jobs*. The `scene` jobs run on every pipeline.

## When something fails

The log is in *Build → Pipelines → the job*. The failures this pipeline is most likely to hit, and what they mean:

- **`GITHUB_PAT is not set`** — step 4 above was missed, or the variable is not marked *masked* and a protected
  branch is stopping it.
- **`could not read Username`** — the token lacks Contents: write, or was copied with a space in it.
- **Blender exits on a missing `.so`** — a library the headless build needs is not in the image; add it to the
  `apt-get install` line in the `cast` job.
- **Chromium fails to start** — `playwright-core install --with-deps chromium` needs root; it has it in this image.

The workflow files under `.github/workflows` stay in the repository as the record of how the pipeline is meant to
run, and so the whole thing works again on GitHub the day the minutes are back.
