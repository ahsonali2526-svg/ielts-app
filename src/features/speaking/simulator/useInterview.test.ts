import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Examiner } from '../hooks/useExaminer';
import { useTakes } from '../hooks/useTakes';
import { toRecords } from '../components/WrapUp';
import type { InterviewStep } from '../logic/interview';
import type { AnswerRecord } from '../logic/session';
import { useInterview } from './useInterview';

/** An examiner with no voice: every line "speaks" at once, as on a browser without speech. */
function silentExaminer(): Examiner {
  return {
    say: vi.fn(() => Promise.resolve('muted' as const)),
    sayNow: vi.fn(() => Promise.resolve('muted' as const)),
    stop: vi.fn(),
    speaking: false,
    supported: false,
    voiceOn: true,
    setVoiceOn: vi.fn(),
    canSpeak: false,
  };
}

const STEPS: InterviewStep[] = [
  { kind: 'ask', id: 'w', part: 1, question: 'Name?', say: 'Name?', maxSeconds: 20, warmUp: true, label: 'Introduction' },
  { kind: 'ask', id: 'a', part: 1, question: 'Do you work?', say: 'Do you work?', maxSeconds: 40, label: 'Work' },
  { kind: 'prep', id: 'p2-prep', part: 2, say: 'Here is your topic.' },
  { kind: 'long-turn', id: 'p2-talk', part: 2, say: 'Start now.', minSeconds: 60, maxSeconds: 120 },
  { kind: 'end', id: 'end', part: 2, say: 'Thank you.' },
];

describe('useInterview (practise aloud, no voice)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('walks every step, waits for a tap after a silent question, and reports the answers', async () => {
    const examiner = silentExaminer();
    const done = vi.fn<(r: AnswerRecord[]) => void>();
    const { result } = renderHook(() => {
      const takes = useTakes();
      return useInterview({ steps: STEPS, examiner, mode: 'practise', takes, onComplete: done });
    });
    await act(async () => {});
    expect(result.current.step?.id).toBe('w');
    expect(result.current.phase).toBe('ready');

    act(() => result.current.startAnswer());
    expect(result.current.phase).toBe('answer');
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    await act(async () => result.current.finishAnswer());
    await act(async () => {});
    expect(result.current.step?.id).toBe('a');

    // The time limit moves the test on by itself, like an examiner.
    act(() => result.current.startAnswer());
    await act(async () => {
      vi.advanceTimersByTime(41_000);
    });
    await act(async () => {});
    expect(result.current.step?.id).toBe('p2-prep');
    expect(result.current.phase).toBe('prep');

    act(() => result.current.finishPrep('teacher\nphysics'));
    await act(async () => {});
    expect(result.current.notes).toBe('teacher\nphysics');
    expect(result.current.step?.kind).toBe('long-turn');

    act(() => result.current.startAnswer());
    await act(async () => {
      vi.advanceTimersByTime(70_000);
    });
    await act(async () => result.current.finishAnswer());
    await act(async () => {});

    expect(done).toHaveBeenCalledTimes(1);
    const records = done.mock.calls[0]?.[0] ?? [];
    expect(records.map((r) => r.id)).toEqual(['w', 'a', 'p2-talk']);
    expect(records[0]?.warmUp).toBe(true);
    expect(records.every((r) => !r.recorded)).toBe(true);
    expect(records[1]?.seconds).toBeGreaterThanOrEqual(39);
    expect(records[2]?.seconds).toBeGreaterThanOrEqual(69);
  });

  it('skipping the examiner goes straight to the answer prompt, and quitting keeps answers', async () => {
    const examiner = silentExaminer();
    const { result } = renderHook(() => {
      const takes = useTakes();
      return useInterview({ steps: STEPS, examiner, mode: 'practise', takes, onComplete: vi.fn() });
    });
    act(() => result.current.skipSay());
    expect(result.current.phase).toBe('ready');
    act(() => result.current.startAnswer());
    await act(async () => {
      vi.advanceTimersByTime(3000);
    });
    let kept: AnswerRecord[] | null = [];
    await act(async () => {
      kept = await result.current.quit();
    });
    expect(kept?.map((r) => r.id)).toEqual(['w']);
  });

  it('after "End test" nothing moves the test on, and a second quit does nothing', async () => {
    const examiner = silentExaminer();
    const done = vi.fn<(r: AnswerRecord[]) => void>();
    const { result } = renderHook(() => {
      const takes = useTakes();
      return useInterview({ steps: STEPS, examiner, mode: 'practise', takes, onComplete: done });
    });
    await act(async () => {});
    act(() => result.current.startAnswer());
    await act(async () => {
      vi.advanceTimersByTime(4000);
    });
    let kept: AnswerRecord[] | null = null;
    await act(async () => {
      kept = await result.current.quit();
    });
    expect(kept).not.toBeNull();
    // The answer timer running out, a late tap or a second quit must not finish the test again.
    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });
    await act(async () => result.current.finishAnswer());
    act(() => result.current.skipSay());
    let again: AnswerRecord[] | null = [];
    await act(async () => {
      again = await result.current.quit();
    });
    expect(again).toBeNull();
    expect(done).not.toHaveBeenCalled();
    expect(result.current.step?.id).toBe('w');
  });

  it('ending the test while the last answer is being saved still keeps it', async () => {
    const examiner = silentExaminer();
    const { result } = renderHook(() => {
      const takes = useTakes();
      return useInterview({ steps: STEPS, examiner, mode: 'practise', takes, onComplete: vi.fn() });
    });
    await act(async () => {});
    act(() => result.current.startAnswer());
    await act(async () => {
      vi.advanceTimersByTime(6000);
    });
    const out: { kept: AnswerRecord[] | null } = { kept: null };
    await act(async () => {
      const saving = result.current.finishAnswer();
      out.kept = await result.current.quit();
      await saving;
    });
    expect(out.kept?.map((r) => r.id)).toEqual(['w']);
  });
});

describe('toRecords', () => {
  it('keeps only answered items, with their timing and transcript', () => {
    const recs = toRecords([
      { key: 'a', question: 'Q1', part: 1, take: { url: null, seconds: 12, transcript: 'hi', recorded: false } },
      { key: 'b', question: 'Q2', part: 1 },
    ]);
    expect(recs).toEqual([{ id: 'a', part: 1, question: 'Q1', seconds: 12, transcript: 'hi', recorded: false }]);
  });
});
