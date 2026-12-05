/**
 * Fixed models for the gallery's state previews: every screen of the player and the recorder can be drawn
 * without a speech engine or a microphone (headless browsers have neither).
 */
import { createRef } from 'react';
import type { ActivityStats } from '@/lib/speech';
import type { ScriptPlayerModel, PlayerActions } from '../player/useScriptPlayer';
import type { RecorderActions, VoiceRecorderModel } from '../recorder/useVoiceRecorder';
import type { RecorderPhase } from '../logic/recorder';
import { accentLabel, NARRATOR_ID as NARRATOR, speakerStyles, type ScriptSpeaker } from '../logic/speakers';
import { buildTimeline } from '../logic/timeline';

const noop = () => {};

const PLAYER_ACTIONS: PlayerActions = {
  start: noop, toggle: noop, restart: noop, skip: noop, seek: noop, playFrom: noop, pause: noop, stop: noop,
  setSpeed: noop, openTranscript: noop, closeTranscript: noop, tryAnyway: noop, finishReading: noop,
};

export interface ScriptData {
  scenario: string;
  speakers: readonly ScriptSpeaker[];
  script: readonly { speaker: string; text: string }[];
}

export function playerModel(data: ScriptData, patch: Partial<ScriptPlayerModel>): ScriptPlayerModel {
  const voiceLabels: Record<string, string> = { [NARRATOR]: 'British voice' };
  for (const s of data.speakers) voiceLabels[s.id] = s.accent ? `${accentLabel(s.accent)} voice` : 'English voice';
  return {
    mode: 'practice',
    support: 'ready',
    state: 'idle',
    started: false,
    turn: null,
    progress: 0,
    error: null,
    speed: '1',
    estimatedSeconds: 380,
    timeline: buildTimeline(data.script, data.scenario),
    styles: speakerStyles(data.speakers),
    voiceLabels,
    recorded: false,
    transcriptOpen: false,
    readingDone: false,
    actions: PLAYER_ACTIONS,
    ...patch,
  };
}

/** Progress at the middle of a turn, so previews line up with the timeline. */
export function progressAt(data: ScriptData, turn: number, within = 0.5): number {
  const seg = buildTimeline(data.script, data.scenario).find((s) => s.index === turn);
  return seg ? seg.start + (seg.end - seg.start) * within : 0;
}

const RECORDER_ACTIONS: RecorderActions = {
  record: () => Promise.resolve(), stop: noop, cancel: noop, keep: noop, practise: noop, startPractice: noop, finishPractice: noop, reset: noop,
};

export function recorderModel(phase: RecorderPhase, patch: Partial<VoiceRecorderModel> = {}): VoiceRecorderModel {
  return {
    phase,
    seconds: 0,
    maxSeconds: 120,
    practiceSeconds: 0,
    live: { final: '', interim: '' },
    canTranscribe: true,
    recordable: true,
    transcriptNote: null,
    capture: null,
    meterRef: createRef<HTMLDivElement>(),
    actions: RECORDER_ACTIONS,
    ...patch,
  };
}

export const SAMPLE_ACTIVITY: ActivityStats = {
  totalSeconds: 94,
  speakingSeconds: 66,
  phonationRatio: 0.7,
  pauses: 21,
  pausesPerMinute: 13.4,
  longPauses: 2,
  longestPause: 2.3,
  verdict: 'flowing',
};

/** A learner-style Part 2 answer (with the fillers and repeats real speech has) for the report preview. */
export const LEARNER_ANSWER =
  "Um, I'd like to talk about my maths teacher, Mrs Patel, who taught me when I was about fourteen. " +
  'She was, you know, really strict at first, but actually she made the lessons really fun. ' +
  'For example, she used puzzles and games to explain algebra, so we never felt bored. ' +
  'I I remember one time when I failed a test and she stayed after class to help me. ' +
  "Having said that, she never gave us the answers. She made us think. " +
  "Because of her I started to enjoy numbers, and that's why I chose to study engineering later on. " +
  'Er, I think the main reason she influenced me is that she believed in us, even when we didn’t believe in ourselves. ' +
  'In the end, I still use her tricks when I solve problems at work, which is, um, quite funny really.';

/** A short silent WAV, so the take preview has a real (playable) audio element without a microphone. */
export function silentWavUrl(seconds = 2, rate = 8000): string {
  try {
    const samples = Math.round(seconds * rate);
    const buffer = new ArrayBuffer(44 + samples);
    const view = new DataView(buffer);
    const text = (at: number, s: string) => {
      for (let i = 0; i < s.length; i += 1) view.setUint8(at + i, s.charCodeAt(i));
    };
    text(0, 'RIFF');
    view.setUint32(4, 36 + samples, true);
    text(8, 'WAVE');
    text(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // mono
    view.setUint32(24, rate, true);
    view.setUint32(28, rate, true); // byte rate (8-bit mono)
    view.setUint16(32, 1, true);
    view.setUint16(34, 8, true);
    text(36, 'data');
    view.setUint32(40, samples, true);
    for (let i = 0; i < samples; i += 1) view.setUint8(44 + i, 128); // 8-bit silence
    return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
  } catch {
    return '';
  }
}
