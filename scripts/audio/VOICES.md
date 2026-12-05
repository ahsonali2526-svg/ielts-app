# Recorded audio: voices and licences

The Android app plays Listening recordings and the Speaking examiner's lines from audio files made at build time,
so they never depend on the voices installed on the learner's phone. The phone's (or browser's) own text-to-speech
is still used for anything that was not recorded (new content before the next build, vocabulary words, a plain web
build) and if a recording cannot play.

## How it is made

1. `npx tsx scripts/audio/plan.ts` reads every listening set and every speaking question in `src/content/data`,
   picks a voice for each speaker (`mapping.ts`; a few by hand in `VOICE_CHOICES`, where the audio check
   found the usual choice unclear on an answer) and writes `.audio/plan.json`: one clip per listening turn and
   narrator introduction, one per examiner sentence (`phrases.ts`). Text goes through the app's own
   `normaliseForSpeech`, then `speakable.ts` (prices, years, decades, times on the hour and number words, which the
   phonemiser reads the wrong way, the A before "dot" in a spelled email address, and a spelled V, said
   with a longer v so it is not heard as B; lines in `RETAKES` are voiced again where one take came out unclear).
2. `python3 scripts/audio/synth.py all` downloads the voice models from
   [rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices), checks each model card still states the
   licence listed below (the build stops if not), voices the missing clips with
   [Piper](https://github.com/OHF-Voice/piper1-gpl) (`piper-tts` 1.9.0, one process per CPU core), encodes each one
   with ffmpeg to mono Ogg Opus at 24 kbit/s, and writes `public/audio/manifest.json` and `public/audio/c/*.ogg`.
   Vite copies them into `dist/`, and `cap sync` into the APK (`assets/public/audio/`).

Both steps run in the "Android APK" workflow. Clip files are named by a hash of the generator version, bitrate,
voice and exact text, and kept in the Actions cache, so a build only voices new or changed text. Nothing under
`.audio/` or `public/audio/` is committed. The app finds a recording by a hash of the script's exact words
(`src/lib/speech/recorded/keys.ts`), so edited text is never played with stale audio.

Piper itself (GPL-3.0) is only a build tool here: it is not shipped in the app.

## Voices used

Every model below was checked against its `MODEL_CARD` in rhasspy/piper-voices (December 2026). Only licences that
allow use and redistribution in a free app were accepted; voices whose card says otherwise were left out, for
example `en_GB-alan` (all rights reserved, not for commercial use), `en_GB-semaine` (CC BY-NC-SA),
`en_US-lessac` (Blizzard licence, non-commercial), `en_US-ryan` (CC BY-NC-SA) and `en_US-hfc_*` (CC BY-NC-SA).

| Model | Used for | Dataset | Licence |
| --- | --- | --- | --- |
| `en_GB-cori-medium` | narrator, examiner, British female speakers | Hi-Fi TTS (NVIDIA), the LibriVox recordings of Cori Samuel | CC BY 4.0 |
| `en_GB-vctk-medium` | British, Irish, Australian, New Zealand, Canadian and American speakers (VCTK speakers listed in `voices.json`) | CSTR VCTK Corpus 0.92, University of Edinburgh | CC BY 4.0 |
| `en_GB-northern_english_male-medium` | British male speakers | Crowdsourced high-quality UK and Ireland English Dialect speech data set (Google, OpenSLR 83) | CC BY-SA 4.0 |
| `en_GB-alba-medium` | British (Scottish) female speakers | CSTR, University of Edinburgh (datashare 10283/3270) | CC BY 4.0 |
| `en_US-kristin-medium` | American female speakers | LibriVox recordings | Public domain |
| `en_US-ljspeech-medium` | American female speakers | LJ Speech dataset | Public domain |
| `en_US-norman-medium` | American male speakers | LibriVox recordings | Public domain |
| `en_US-joe-medium` | American male speakers | OHF-Voice voice-datasets | CC0 |

Two voices were dropped after the automatic audio check (`scripts/audio-check`) found them hard to understand on
answer words: `en_US-john-medium` (it swallows "one hundred and", so "148 pounds" is heard as "48 pounds") and
VCTK speaker `p312` (spelled letters and numbers misheard far more often than other voices).

The clips made with `en_GB-northern_english_male-medium` are shared under the same CC BY-SA 4.0 licence.

### Accents

Speakers keep their gender always and their accent wherever a free voice exists: British, Irish, Canadian and
American speakers all have voices of their own; Australian men and New Zealand women use the VCTK Australian and New
Zealand speakers. There is no free Australian woman's voice, so Australian women are read by British voices, and New
Zealand men by the Australian ones. No voice is used twice in one script, and the narrator differs from the speakers.

## Credit line

The app's About section says: "Recordings are voiced with Piper using free voices from the VCTK corpus, Hi-Fi TTS,
LibriVox, LJ Speech and OpenSLR (CC BY 4.0, CC BY-SA 4.0, CC0 and public domain)."
