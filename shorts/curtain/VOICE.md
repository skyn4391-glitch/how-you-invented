# VOICE

`voice.wav` in this folder is the **demo voice**: Piper, `en_US-hfc_female-medium`, free and offline. It is a
placeholder made so the Short could be cut and timed before the channel's own voice exists. It is sped up to the
conversational rate (3.4 words/s) so the cuts are paced to a real read.

The word times in `timing.json` / `words.json` were taken from this read by `timing.py --words`. Replace the
recording with Lorrie's own voice (or ElevenLabs), drop it in as `voice.wav`, and re-run:

    python3 scripts/timing.py shorts/curtain --words shorts/curtain/words.json

Every cut moves onto the new read by itself. The demo voice must not be uploaded as the final narration.
