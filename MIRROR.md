# Private mirror of the How You Invented skill

This repository holds the contents of **how-you-invented.zip**, release `v3` of
[tenaxtime/how-you-invented](https://github.com/tenaxtime/how-you-invented), opened here by
`.github/workflows/unpack.yml` because the working device has no shell and the release asset
(133 MB) is larger than its download limit.

The upstream `README.md`, `LICENSE` and `CREDITS.md` came out of the zip and are kept as they
are. Under that licence this copy may be used and changed to make videos, including for a
monetised channel; it may not be sold, and it may not be republished anywhere other than
GitHub. It stays private.

The pipeline for the channel's own Shorts is in `.github/workflows/`: `voice.yml` makes a
placeholder narration and its word clock, `render.yml` renders the 9:16 MP4 on CPU and
attaches it to a release. See `shorts/high-heels/VOICE.md`.
