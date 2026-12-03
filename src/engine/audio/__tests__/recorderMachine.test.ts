import { describe, expect, it } from 'vitest';
import { INITIAL_PHASE, isLive, recorderReducer, type RecorderAction, type RecorderPhase, type Take } from '../logic/recorder';

const take: Take = { url: 'blob:1', seconds: 12.3, blob: null, transcript: 'hello', activity: null };

function run(actions: RecorderAction[], from: RecorderPhase = INITIAL_PHASE): RecorderPhase {
  return actions.reduce(recorderReducer, from);
}

describe('recorderReducer', () => {
  it('walks the happy path: idle, requesting, recording, finishing, recorded, kept', () => {
    const steps: RecorderAction[] = [{ type: 'request' }, { type: 'granted' }, { type: 'stopping' }, { type: 'stopped', take }, { type: 'keep' }];
    const kinds: string[] = [];
    steps.reduce<RecorderPhase>((phase, action) => {
      const next = recorderReducer(phase, action);
      kinds.push(next.kind);
      return next;
    }, INITIAL_PHASE);
    expect(kinds).toEqual(['requesting', 'recording', 'finishing', 'recorded', 'kept']);
    expect(run(steps)).toEqual({ kind: 'kept', take });
  });

  it('hands over a take straight from recording when the time limit stops it', () => {
    expect(run([{ type: 'request' }, { type: 'granted' }, { type: 'stopped', take }])).toEqual({ kind: 'recorded', take });
  });

  it('turns a refused microphone into an error, and the learner’s own cancel back into idle', () => {
    const denied = run([{ type: 'request' }, { type: 'failed', code: 'permission-denied', message: 'Off', embedded: true }]);
    expect(denied).toEqual({ kind: 'error', issue: 'permission-denied', message: 'Off', embedded: true });
    expect(run([{ type: 'request' }, { type: 'failed', code: 'cancelled', message: '', embedded: false }])).toEqual({ kind: 'idle' });
  });

  it('lets the learner retry from an error and record again from a take', () => {
    const error: RecorderPhase = { kind: 'error', issue: 'no-microphone', message: 'x', embedded: false };
    expect(recorderReducer(error, { type: 'request' })).toEqual({ kind: 'requesting' });
    expect(recorderReducer({ kind: 'recorded', take }, { type: 'request' })).toEqual({ kind: 'requesting' });
    expect(recorderReducer({ kind: 'kept', take }, { type: 'request' })).toEqual({ kind: 'requesting' });
  });

  it('ignores actions that make no sense in the current phase', () => {
    const recording: RecorderPhase = { kind: 'recording' };
    expect(recorderReducer(recording, { type: 'request' })).toBe(recording);
    expect(recorderReducer(INITIAL_PHASE, { type: 'granted' })).toBe(INITIAL_PHASE);
    expect(recorderReducer(INITIAL_PHASE, { type: 'stopped', take })).toBe(INITIAL_PHASE);
    expect(recorderReducer(INITIAL_PHASE, { type: 'keep' })).toBe(INITIAL_PHASE);
    expect(recorderReducer(INITIAL_PHASE, { type: 'failed', code: 'unknown', message: '', embedded: false })).toBe(INITIAL_PHASE);
    expect(recorderReducer(recording, { type: 'practise' })).toBe(recording);
  });

  it('runs "practise without recording" as its own little loop', () => {
    const error: RecorderPhase = { kind: 'error', issue: 'unsupported', message: 'x', embedded: false };
    const practice = recorderReducer(error, { type: 'practise' });
    expect(practice).toEqual({ kind: 'practice', running: false });
    const running = recorderReducer(practice, { type: 'practise-start' });
    expect(running).toEqual({ kind: 'practice', running: true });
    expect(recorderReducer(running, { type: 'practise-done', seconds: 75 })).toEqual({ kind: 'practised', seconds: 75 });
    expect(recorderReducer(running, { type: 'practise-done', seconds: -3 })).toEqual({ kind: 'practised', seconds: 0 });
    expect(recorderReducer({ kind: 'practised', seconds: 75 }, { type: 'practise' })).toEqual({ kind: 'practice', running: false });
    expect(recorderReducer(running, { type: 'reset' })).toEqual({ kind: 'idle' });
  });

  it('knows when the microphone is live', () => {
    expect(isLive({ kind: 'requesting' })).toBe(true);
    expect(isLive({ kind: 'recording' })).toBe(true);
    expect(isLive({ kind: 'finishing' })).toBe(true);
    expect(isLive({ kind: 'recorded', take })).toBe(false);
    expect(isLive(INITIAL_PHASE)).toBe(false);
  });
});
