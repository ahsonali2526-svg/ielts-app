/**
 * The VoiceRecorder's state machine (pure, so every transition is unit tested) and the copy for each way the
 * microphone can be unavailable. The hook in recorder/useVoiceRecorder.ts drives it with the real browser APIs.
 */
import type { ActivityStats, RecorderErrorCode } from '@/lib/speech';

/** Everything that can stop a recording, except the caller's own cancel. */
export type RecorderIssue = Exclude<RecorderErrorCode, 'cancelled'>;

export interface Take {
  /** Object URL for playback; '' when the browser could not make one. */
  url: string;
  seconds: number;
  blob: Blob | null;
  transcript: string;
  activity: ActivityStats | null;
}

export type RecorderPhase =
  | { kind: 'idle' }
  | { kind: 'requesting' }
  | { kind: 'recording' }
  /** Stop pressed (or the time limit reached): waiting for the take and the last words of the transcript. */
  | { kind: 'finishing' }
  | { kind: 'recorded'; take: Take }
  | { kind: 'kept'; take: Take }
  | { kind: 'error'; issue: RecorderIssue; message: string; embedded: boolean }
  /** "Practise without recording": a stopwatch instead of the microphone. */
  | { kind: 'practice'; running: boolean }
  | { kind: 'practised'; seconds: number };

export type RecorderAction =
  | { type: 'request' }
  | { type: 'granted' }
  | { type: 'failed'; code: RecorderErrorCode; message: string; embedded: boolean }
  | { type: 'stopping' }
  | { type: 'stopped'; take: Take }
  | { type: 'keep' }
  | { type: 'discard' }
  | { type: 'practise' }
  | { type: 'practise-start' }
  | { type: 'practise-done'; seconds: number }
  | { type: 'reset' };

export const INITIAL_PHASE: RecorderPhase = { kind: 'idle' };

/** Phases from which a new take may be asked for. */
const CAN_REQUEST = new Set<RecorderPhase['kind']>(['idle', 'error', 'recorded', 'kept', 'practised', 'practice']);

export function recorderReducer(phase: RecorderPhase, action: RecorderAction): RecorderPhase {
  switch (action.type) {
    case 'request':
      return CAN_REQUEST.has(phase.kind) ? { kind: 'requesting' } : phase;
    case 'granted':
      return phase.kind === 'requesting' ? { kind: 'recording' } : phase;
    case 'failed':
      if (phase.kind !== 'requesting' && phase.kind !== 'recording') return phase;
      // The learner's own cancel (or leaving the screen) is not a problem to report.
      if (action.code === 'cancelled') return { kind: 'idle' };
      return { kind: 'error', issue: action.code, message: action.message, embedded: action.embedded };
    case 'stopping':
      return phase.kind === 'recording' ? { kind: 'finishing' } : phase;
    case 'stopped':
      return phase.kind === 'recording' || phase.kind === 'finishing' ? { kind: 'recorded', take: action.take } : phase;
    case 'keep':
      return phase.kind === 'recorded' ? { kind: 'kept', take: phase.take } : phase;
    case 'discard':
      return phase.kind === 'recorded' || phase.kind === 'kept' ? { kind: 'idle' } : phase;
    case 'practise':
      return phase.kind === 'idle' || phase.kind === 'error' || phase.kind === 'practised' ? { kind: 'practice', running: false } : phase;
    case 'practise-start':
      return phase.kind === 'practice' ? { kind: 'practice', running: true } : phase;
    case 'practise-done':
      return phase.kind === 'practice' ? { kind: 'practised', seconds: Math.max(0, action.seconds) } : phase;
    case 'reset':
      return { kind: 'idle' };
    default:
      return phase;
  }
}

/** True while the microphone is (or is about to be) open. */
export function isLive(phase: RecorderPhase): boolean {
  return phase.kind === 'requesting' || phase.kind === 'recording' || phase.kind === 'finishing';
}

export interface IssueView {
  title: string;
  /** What happened, in plain words (null: show the speech library's own message). */
  body: string | null;
  /** What to do about it. */
  hint: string | null;
  /** Worth offering "Try again" (the learner can fix it without leaving the page). */
  retry: boolean;
}

const ISSUES: Record<RecorderIssue, IssueView> = {
  'permission-denied': {
    title: 'Microphone access is off',
    body: 'Your browser is not letting Cloud Nine use the microphone.',
    hint: 'Look for the microphone or lock icon in the address bar, choose Allow, then try again.',
    retry: true,
  },
  'no-microphone': {
    title: 'No microphone found',
    body: 'Your device did not offer a microphone we can use.',
    hint: 'A headset or earphones with a mic work well. Plug one in, then try again.',
    retry: true,
  },
  'microphone-busy': {
    title: 'Your microphone is busy',
    body: 'Another app is using it right now.',
    hint: 'Video calls and other recording apps can hold on to it. Close them, then try again.',
    retry: true,
  },
  'blocked-by-policy': {
    title: 'Recording is blocked on this page',
    body: 'This page is shown inside another site that does not share the microphone.',
    hint: 'Open Cloud Nine in its own browser tab to record.',
    retry: false,
  },
  'insecure-context': {
    title: 'Recording needs a secure page',
    body: 'Browsers only share the microphone with pages opened over https.',
    hint: 'Open the app from its https address to record.',
    retry: false,
  },
  unsupported: {
    title: 'Recording is not available here',
    body: 'This browser cannot record audio. You can still practise out loud and time yourself.',
    hint: 'Chrome, Edge, Firefox and Safari can all record.',
    retry: false,
  },
  unknown: { title: 'The microphone did not start', body: null, hint: 'It sometimes helps to unplug and reconnect your headset.', retry: true },
};

/** Title, hint and whether to offer a retry for each problem. Embedded pages get an "open in its own tab" hint. */
export function issueView(issue: RecorderIssue, embedded = false): IssueView {
  const view = ISSUES[issue] ?? ISSUES.unknown;
  if (embedded && (issue === 'permission-denied' || issue === 'blocked-by-policy' || issue === 'unknown')) {
    return { ...view, hint: 'Open Cloud Nine in its own browser tab to use your microphone.' };
  }
  return view;
}
