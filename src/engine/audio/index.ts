/**
 * `@/engine/audio`: the audio UI on top of the speech services in `@/lib/speech`.
 *
 *   ScriptPlayer        listening-test player (exam / practice), multi-voice, with a transcript fallback
 *   TranscriptView      script as chat-like rows, active turn, evidence highlight, "Play from here"
 *   SpeakButton         round "say this" button; useSpeak() for one-off speech in your own controls
 *   VoiceRecorder       record / review / keep, live level ring, optional live transcript, typed fallbacks
 *   SpeechReport        fluency snapshot (pace, fillers, variety, linkers, tips) or time only
 *   PrepTimer           the Part 2 preparation minute with a notes pad
 *   SpeakingTurnTimer   ring that shows the 1 to 2 minute target zone
 *
 * Guide and examples: docs/handoff/audio.md. Gallery: #/dev/audio.
 */
export { ScriptPlayer } from './ScriptPlayer';
export type { ScriptPlayerHandle, ScriptPlayerProps } from './ScriptPlayer';
export type { FallbackReason, PlayerMode } from './player/useScriptPlayer';

export { TranscriptView } from './TranscriptView';
export type { TranscriptTurn, TranscriptViewProps } from './TranscriptView';

export { SpeakButton } from './SpeakButton';
export type { SpeakButtonProps, SpeakButtonSize, SpeakButtonVariant } from './SpeakButton';
export { useSpeak } from './useSpeak';
export type { SpeakOptions, UseSpeak } from './useSpeak';

export { VoiceRecorder } from './VoiceRecorder';
export type { VoiceRecorderProps, VoiceRecording } from './VoiceRecorder';

export { SpeechReport } from './SpeechReport';
export type { SpeechReportProps } from './SpeechReport';

export { PrepTimer } from './PrepTimer';
export type { PrepTimerProps } from './PrepTimer';
export { SpeakingTurnTimer } from './SpeakingTurnTimer';
export type { SpeakingTurnTimerProps } from './SpeakingTurnTimer';

export type { ScriptSpeaker } from './logic/speakers';
export { accentLabel } from './logic/speakers';
export { durationLabel } from './logic/timeline';
