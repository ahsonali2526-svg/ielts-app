/**
 * One writing visit: "Finish" creates a submission, and each submission is recorded exactly once, either with the
 * learner's self-assessed band, or without one when they skip marking, leave the screen or close the tab.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useProgress } from '@/store';
import { attemptInput, makeSubmission, needsNewSubmission, type RecordMeta, type Submission } from './session';

const norm = (text: string): string => text.replace(/\s+/g, ' ').trim();

/** Remove the draft at `key` only while it still holds the submitted text (or nothing new). */
export function clearDraftIf(key: string, submitted: string): void {
  try {
    const store = useProgress.getState();
    const draft = store.drafts[key];
    if (draft && draft.text && norm(draft.text) === norm(submitted)) store.saveDraft(key, '');
  } catch {
    /* storage can be blocked */
  }
}

export interface SubmissionApi {
  submission: Submission | null;
  /** Start a submission from `text`. Returns false when nothing changed since the last one. */
  finish: (text: string, words: number, seconds: number) => boolean;
  /** Record the current submission (no-op once recorded). */
  record: (band?: number, criteria?: Record<string, number>) => void;
}

export function useSubmission(meta: RecordMeta): SubmissionApi {
  const metaRef = useRef(meta);
  metaRef.current = meta;
  const ref = useRef<Submission | null>(null);
  const [submission, setSubmission] = useState<Submission | null>(null);

  const update = useCallback((next: Submission) => {
    ref.current = next;
    setSubmission(next);
  }, []);

  const record = useCallback(
    (band?: number, criteria?: Record<string, number>) => {
      const current = ref.current;
      if (!current || current.recorded) return;
      const done: Submission = band === undefined ? { ...current, recorded: true } : { ...current, recorded: true, band };
      ref.current = done;
      try {
        const store = useProgress.getState();
        store.recordAttempt(attemptInput(metaRef.current, current, band, criteria));
      } catch {
        /* a storage failure must never break the screen; the store keeps working in memory */
      }
      // The finished answer now travels with the attempt, so its draft goes: lists then show "Done", not "Draft".
      // Edits made after finishing are kept. Checked again after this tick, because the editor flushes a pending
      // save when the screen unmounts, which can land after this cleanup.
      const key = `writing/${metaRef.current.id}`;
      clearDraftIf(key, current.text);
      try {
        window.setTimeout(() => clearDraftIf(key, current.text), 0);
      } catch {
        /* no timers: the first check is enough */
      }
      setSubmission(done);
    },
    [],
  );

  const finish = useCallback(
    (text: string, words: number, seconds: number) => {
      if (!needsNewSubmission(ref.current, text)) return false;
      // An earlier submission that was never marked is replaced, not recorded: only the version the learner
      // settles on counts, so editing and finishing again does not earn XP twice.
      const prev = ref.current && !ref.current.recorded ? { ...ref.current, recorded: true } : ref.current;
      update(makeSubmission(prev, text, words, seconds));
      return true;
    },
    [update],
  );

  // Leaving the screen (or closing the tab) records a finished but unmarked answer without a band.
  useEffect(() => {
    const onHide = () => record();
    window.addEventListener('pagehide', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      record();
    };
  }, [record]);

  return { submission, finish, record };
}
