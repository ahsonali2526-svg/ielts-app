/**
 * The simulator's step machine. For each step the examiner speaks first (or the words show at once when speech is
 * off or fails), then the learner answers: recording starts by itself after a spoken question, or from a "Start
 * answering" tap after a silent one. Part 2 adds the preparation minute. Time limits move the test on, like a real
 * examiner. Stale async results (a voice that finishes after the learner skipped) are ignored by a step token.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AnswerMode, AnswerResult } from '../hooks/useAnswerRecorder';
import { useAnswerRecorder } from '../hooks/useAnswerRecorder';
import type { Examiner } from '../hooks/useExaminer';
import type { Takes } from '../hooks/useTakes';
import type { InterviewStep } from '../logic/interview';
import type { AnswerRecord } from '../logic/session';

export type RunPhase = 'say' | 'ready' | 'answer' | 'prep' | 'saving';

export function useInterview({ steps, examiner, mode, takes, onComplete }: { steps: readonly InterviewStep[]; examiner: Examiner; mode: AnswerMode; takes: Takes; onComplete: (records: AnswerRecord[]) => void }) {
  const rec = useAnswerRecorder({ mode });
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<RunPhase>('say');
  const [notes, setNotes] = useState('');
  const records = useRef<AnswerRecord[]>([]);
  const token = useRef(0);
  const finishing = useRef(false);
  // The test is over (finished or ended early): late timers, voices and recordings must not move it on again.
  const over = useRef(false);
  const phaseRef = useRef<RunPhase>('say');
  phaseRef.current = phase;
  const step = steps[index];

  const latest = useRef({ steps, examiner, rec, takes, onComplete, index });
  latest.current = { steps, examiner, rec, takes, onComplete, index };

  const complete = useCallback(() => {
    if (over.current) return;
    over.current = true;
    token.current += 1;
    latest.current.onComplete([...records.current]);
  }, []);

  const advance = useCallback(() => {
    if (over.current) return;
    const { steps: all, index: at } = latest.current;
    if (at + 1 >= all.length) complete();
    else setIndex(at + 1);
  }, [complete]);

  // The answer being saved right now, so "End test" can wait for it instead of losing it.
  const saving = useRef<Promise<void> | null>(null);

  const keepAnswer = (s: InterviewStep | undefined, result: AnswerResult, t: Takes) => {
    if (!s || (s.kind !== 'ask' && s.kind !== 'long-turn') || records.current.some((x) => x.id === s.id)) return;
    const take = t.keep(s.id, result);
    records.current.push({
      id: s.id,
      part: s.part,
      question: s.kind === 'ask' ? s.question : 'Part 2 long turn',
      seconds: take.seconds,
      transcript: take.transcript,
      recorded: take.recorded,
      warmUp: s.kind === 'ask' ? s.warmUp : undefined,
    });
  };

  const finishAnswer = useCallback(async () => {
    if (finishing.current || over.current) return;
    finishing.current = true;
    const { steps: all, index: at, rec: r, takes: t } = latest.current;
    const s = all[at];
    setPhase('saving');
    const job = r.finish().then((result) => keepAnswer(s, result, t));
    saving.current = job;
    await job;
    saving.current = null;
    advance();
  }, [advance]);

  const startAnswer = useCallback(() => {
    const { steps: all, index: at, rec: r, examiner: ex } = latest.current;
    const s = all[at];
    if (over.current || !s || (s.kind !== 'ask' && s.kind !== 'long-turn')) return;
    ex.stop();
    finishing.current = false;
    setPhase('answer');
    void r.begin(s.maxSeconds, () => void finishAnswer());
  }, [finishAnswer]);

  // A new step: the examiner speaks, then the step's own phase begins.
  useEffect(() => {
    const s = steps[index];
    if (!s || over.current) return;
    const my = (token.current += 1);
    setPhase('say');
    void latest.current.examiner.say(s.say).then((outcome) => {
      if (token.current !== my || over.current) return;
      if (s.kind === 'end') complete();
      else if (s.kind === 'prep') setPhase('prep');
      else if (outcome === 'ended') startAnswer();
      else setPhase('ready');
    });
    // Only a step change restarts this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  /** Cut the examiner short (or carry on when no voice was heard). */
  const skipSay = useCallback(() => {
    const { steps: all, index: at, examiner: ex } = latest.current;
    const s = all[at];
    token.current += 1;
    ex.stop();
    if (!s || over.current) return;
    if (s.kind === 'end') complete();
    else if (s.kind === 'prep') setPhase('prep');
    else setPhase('ready');
  }, []);

  const finishPrep = useCallback(
    (n: string) => {
      setNotes(n);
      advance();
    },
    [advance],
  );

  /**
   * Stop now and keep what was answered (the learner ended the test early). Resolves with the records, or null
   * when the test had already finished by itself (the caller then does nothing more).
   */
  const quit = useCallback(async (): Promise<AnswerRecord[] | null> => {
    if (over.current) return null;
    over.current = true;
    token.current += 1;
    latest.current.examiner.stop();
    const { steps: all, index: at, rec: r, takes: t } = latest.current;
    const s = all[at];
    if (saving.current) {
      // The last answer is being saved: wait for it, it is kept.
      await saving.current;
    } else if (phaseRef.current === 'answer') {
      const result = await r.finish();
      if (result.seconds > 0) keepAnswer(s, result, t);
    } else {
      r.cancel();
    }
    return [...records.current];
  }, []);

  return { step, index, phase, rec, notes, startAnswer, finishAnswer, skipSay, finishPrep, quit };
}
