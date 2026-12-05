/**
 * Speech services (no UI): text-to-speech, microphone recording, optional speech recognition and fluency analysis.
 * Import from `@/lib/speech`. Nothing here throws on unsupported browsers: each API resolves with a typed result.
 * Guide and examples: docs/handoff/speech.md.
 */

/* ---------- text-to-speech ---------- */
export {
  createScriptSession,
  DEFAULT_GAPS,
  estimateScriptSeconds,
  isSpeaking,
  isTtsSupported,
  primeTts,
  ScriptSession,
  speak,
  stopSpeaking,
} from './tts';
export type {
  ScriptEstimateOptions,
  ScriptGaps,
  ScriptSessionEvents,
  ScriptSessionOptions,
  ScriptState,
  ScriptTurn,
  SpeakBoundary,
  SpeakHandle,
  SpeakOptions,
  SpeakOutcome,
  TtsError,
  TtsErrorCode,
} from './tts';

/* ---------- recorded audio (made at build time, shipped in the app) ---------- */
export {
  canPlayRecordings,
  findRecordedPhrase,
  findRecordedScript,
  getAudioManifestNow,
  loadAudioManifest,
  playRecordedPhrase,
  RecordedScriptSession,
} from './recorded';
export type { AudioManifest, ManifestVoice, RecordedClip, RecordedScript } from './recorded';

/* ---------- voices ---------- */
export {
  assignVoices,
  describeVoice,
  getVoicesNow,
  loadVoices,
  NARRATOR,
  onVoicesChanged,
  pickVoice,
  voiceAccent,
  voiceGender,
  voiceIdentity,
} from './voices';
export type {
  Accent,
  LoadVoicesOptions,
  SpeakerLike,
  SpeakerVoice,
  VoiceCriteria,
  VoiceGender,
  VoiceInfo,
  VoiceQuality,
} from './voices';

/* ---------- text preparation ---------- */
export { CHARS_PER_SECOND, chunkText, estimateSeconds, MAX_CHUNK_CHARS, normaliseForSpeech } from './text';

/* ---------- recording ---------- */
export { createRecorder, isRecorderSupported, pickMimeType, queryMicPermission, recorderProblem, releaseRecording } from './recorder';
export type {
  MicPermission,
  Recorder,
  RecorderError,
  RecorderErrorCode,
  RecorderOptions,
  RecorderResult,
  RecorderState,
  Recording,
} from './recorder';

/* ---------- speech recognition (optional enhancement) ---------- */
export { canRecogniseWhileRecording, createRecognizer, isRecognitionSupported } from './recognition';
export { AUDIO_NOTE, canWriteDown, captureMode, createTranscriber, prefersTranscript, setCaptureMode, TRANSCRIPT_NOTE } from './transcriber';
export type { CaptureMode, Transcriber, TranscriberOptions, TranscriberResult, Transcription } from './transcriber';
export type { RecognitionError, RecognitionErrorCode, RecognitionResult, Recognizer, RecognizerOptions } from './recognition';

/* ---------- fluency analysis (pure) ---------- */
export {
  analyseActivity,
  analyseSpeech,
  annotateTranscript,
  countSpokenWords,
  LINKER_GROUPS,
  LINKER_ORDER,
  MATTR_WINDOW,
  mattr,
  MIN_PAUSE_MS,
  PACE,
  paceVerdict,
  paceZone,
  scoreTimings,
  TIMING_TARGETS,
} from './fluency';
export type {
  ActivityStats,
  ActivityVerdict,
  FillerCount,
  LinkerGroup,
  LinkerUse,
  PaceVerdict,
  PaceZone,
  SpeakingPart,
  SpeechAnalysis,
  TimingScore,
  TimingVerdict,
  TranscriptSegment,
  TranscriptSegmentKind,
  WordCount,
} from './fluency';

/* ---------- capability summary ---------- */
export { getSpeechSupport } from './support';
export type { SpeechSupport } from './support';
