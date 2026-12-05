/**
 * Recorded audio: listening scripts and examiner lines voiced at build time with open neural voices (Piper, see
 * scripts/audio) and shipped inside the Android app, so they never depend on the phone's own voices. Where a script
 * or line was not recorded (a web build, new content) the device's text-to-speech is used as before.
 */
export { canPlayRecordings, findRecordedPhrase, findRecordedScript, getAudioManifestNow, loadAudioManifest, MANIFEST_PATH, parseManifest, resetAudioManifest } from './manifest';
export type { AudioManifest, ManifestClip, ManifestVoice, RecordedClip, RecordedScript } from './manifest';
export { hash64, KEY_VERSION, phraseKey, phraseSentences, scriptKey, tidySpaces } from './keys';
export type { KeyScript, KeySpeaker } from './keys';
export { RecordedScriptSession } from './session';
export type { RecordedSessionOptions } from './session';
export { playRecordedPhrase } from './phrase';
export type { PhraseOptions } from './phrase';
