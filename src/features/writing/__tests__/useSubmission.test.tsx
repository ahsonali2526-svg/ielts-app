import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useProgress } from '@/store';
import { resetAll } from '@/store/backup';
import { useSubmission } from '../useSubmission';

const meta = { kind: 'task2' as const, id: 't2-test', title: 'Test essay' };
const writingAttempts = () => useProgress.getState().attempts.filter((a) => a.kind === 'writing' && a.refId === meta.id);

describe('useSubmission', () => {
  beforeEach(() => resetAll());
  afterEach(() => cleanup());

  it('records a submission once, with the band, and clears the draft', () => {
    useProgress.getState().saveDraft('writing/t2-test', 'My essay text');
    const { result } = renderHook(() => useSubmission(meta));
    act(() => void result.current.finish('My essay text', 3, 120));
    expect(writingAttempts()).toHaveLength(0);
    act(() => result.current.record(6.5));
    act(() => result.current.record(8));
    const list = writingAttempts();
    expect(list).toHaveLength(1);
    expect(list[0]?.band).toBe(6.5);
    expect(result.current.submission?.band).toBe(6.5);
    expect(useProgress.getState().drafts['writing/t2-test']?.text ?? '').toBe('');
  });

  it('does not start a new submission when the text is unchanged', () => {
    const { result } = renderHook(() => useSubmission(meta));
    act(() => void result.current.finish('Same text', 2, 10));
    let again = true;
    act(() => {
      again = result.current.finish('Same  text ', 2, 20);
    });
    expect(again).toBe(false);
    expect(result.current.submission?.n).toBe(1);
  });

  it('replaces an unmarked submission when the learner edits and finishes again', () => {
    const { result, unmount } = renderHook(() => useSubmission(meta));
    act(() => void result.current.finish('First try', 2, 10));
    act(() => void result.current.finish('Second, better try', 3, 20));
    expect(result.current.submission?.n).toBe(2);
    expect(result.current.submission?.recorded).toBe(false);
    unmount();
    const list = writingAttempts();
    expect(list).toHaveLength(1);
    expect(list[0]?.band).toBeUndefined();
    expect(list[0]?.detail?.text).toBe('Second, better try');
  });

  it('records an unmarked answer without a band when the screen closes, and nothing when nothing was finished', () => {
    const first = renderHook(() => useSubmission(meta));
    first.unmount();
    expect(writingAttempts()).toHaveLength(0);
    const second = renderHook(() => useSubmission(meta));
    act(() => void second.result.current.finish('An answer', 2, 30));
    act(() => void window.dispatchEvent(new Event('pagehide')));
    second.unmount();
    expect(writingAttempts()).toHaveLength(1);
  });

  it('a new submission after a marked one starts unmarked', () => {
    const { result } = renderHook(() => useSubmission(meta));
    act(() => void result.current.finish('Version one', 2, 10));
    act(() => result.current.record(6));
    act(() => void result.current.finish('Version two is longer', 4, 15));
    expect(result.current.submission?.recorded).toBe(false);
    expect(result.current.submission?.band).toBeUndefined();
    act(() => result.current.record(7));
    expect(writingAttempts().map((a) => a.band)).toEqual([7, 6]);
  });

  it('keeps a draft edited after finishing', () => {
    const { result } = renderHook(() => useSubmission(meta));
    act(() => void result.current.finish('Finished text', 2, 10));
    useProgress.getState().saveDraft('writing/t2-test', 'Finished text with later edits');
    act(() => result.current.record(6));
    expect(useProgress.getState().drafts['writing/t2-test']?.text).toBe('Finished text with later edits');
  });

  it('clears a draft the editor flushes on unmount, after recording', async () => {
    const { result, unmount } = renderHook(() => useSubmission(meta));
    act(() => void result.current.finish('Final words', 2, 10));
    unmount();
    // The editor's own unmount flush lands after the workspace cleanup.
    useProgress.getState().saveDraft('writing/t2-test', 'Final words');
    await new Promise((r) => setTimeout(r, 5));
    expect(useProgress.getState().drafts['writing/t2-test']?.text ?? '').toBe('');
  });
});
