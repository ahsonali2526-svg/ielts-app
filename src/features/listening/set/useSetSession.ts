/**
 * The listening set's state machine:
 *
 *   ready    mode choice, sound check, resume notice
 *   reading  exam mode only: a short countdown to look at the questions before the recording starts
 *   test     the recording plays (or the transcript is read) while the learner answers
 *   review   marked: score, band estimate, explanations, transcript
 *
 * Answers are saved to `useProgress.inProgress` as they change (and when the page is hidden), so a reload or a trip
 * to another screen resumes the set. Submitting records the attempt once and logs wrong answers as mistakes.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ListeningSet } from '@/content';
import { markSet, useAnswers, type Answers, type MarkResult } from '@/engine/questions';
import { primeTts } from '@/lib/speech';
import { rawToBand } from '@/lib/scoring';
import { haptic, play } from '@/lib/sound';
import { useProgress } from '@/store';
import { toast, useCountdown, useStopwatch } from '@/ui';
import { answeredCount, CHECK_SECONDS, listeningKey, READING_SECONDS } from '../logic/catalogue';
import { buildMistakes, fixedKeys } from '../logic/review';
import type { SetMode } from '../logic/run';
import type { VoiceStatus } from './useVoiceStatus';

export type Phase = 'ready' | 'reading' | 'test' | 'review';

export interface ReviewSummary {
  result: MarkResult;
  /** The answers that were marked. */
  answers: Answers;
  seconds: number;
  band: number;
  mode: SetMode;
  /** The learner read the transcript because audio could not play. */
  transcript: boolean;
  mistakesLogged: number;
}

export interface SetSession {
  phase: Phase;
  mode: SetMode;
  setMode: (mode: SetMode) => void;
  answers: Answers;
  setAnswer: (n: number, value: string) => void;
  /** Answers found in storage when the screen opened (a reload or a return visit). */
  savedCount: number;
  savedSeconds: number;
  elapsed: number;
  readingLeft: number;
  checkLeft: number;
  checking: boolean;
  audioEnded: boolean;
  usedTranscript: boolean;
  review: ReviewSummary | null;
  /** Call from the Start click (speech must be unlocked by a gesture). `fresh` drops saved answers. */
  start: (fresh: boolean) => void;
  /** Exam: end the reading time early. */
  skipReading: () => void;
  onAudioEnded: () => void;
  onTranscriptFallback: () => void;
  submit: () => void;
  retry: () => void;
}

function lastUsedMode(): SetMode | null {
  const last = useProgress.getState().attempts.find((a) => a.kind === 'listening' && (a.mode === 'exam' || a.mode === 'practice'));
  return last?.mode === 'exam' || last?.mode === 'practice' ? last.mode : null;
}

export function useSetSession(set: ListeningSet, presetMode: SetMode | null, voice: VoiceStatus): SetSession {
  const key = listeningKey(set.id);
  const [saved] = useState(() => useProgress.getState().inProgress[key]);
  const { answers, setAnswer, setAnswers } = useAnswers(saved?.answers);
  const [phase, setPhase] = useState<Phase>('ready');
  const [mode, setMode] = useState<SetMode>(() => presetMode ?? lastUsedMode() ?? 'practice');
  const [audioEnded, setAudioEnded] = useState(false);
  const [usedTranscript, setUsedTranscript] = useState(false);
  const [review, setReview] = useState<ReviewSummary | null>(null);
  const [savedCount, setSavedCount] = useState(() => (saved ? answeredCount(saved.answers) : 0));
  const clock = useStopwatch({ initialSeconds: saved?.elapsed ?? 0 });
  const submitted = useRef(false);

  const live = useRef({ answers, phase, seconds: clock.seconds });
  live.current = { answers, phase, seconds: clock.seconds };

  const reading = useCountdown(READING_SECONDS, { onDone: () => setPhase((p) => (p === 'reading' ? 'test' : p)) });
  const submitRef = useRef<() => void>(() => undefined);
  // The two-minute check ran out: the section closes, as on test day. The toast lives here, not in the test screen,
  // because submitting unmounts that screen in the same render.
  const check = useCountdown(CHECK_SECONDS, {
    onDone: () => {
      if (submitted.current || live.current.phase !== 'test') return;
      submitRef.current();
      toast.info('Time is up', { description: 'Your answers have been marked.' });
    },
  });

  /* ---------------- saving work in progress ---------------- */
  const persist = useCallback(() => {
    const { answers: a, phase: p, seconds } = live.current;
    if (p !== 'reading' && p !== 'test') return;
    const store = useProgress.getState();
    if (answeredCount(a) > 0) store.saveInProgress(key, { answers: a, elapsed: seconds });
    else if (store.inProgress[key]) store.clearInProgress(key);
  }, [key]);

  useEffect(() => {
    if (phase !== 'reading' && phase !== 'test') return undefined;
    const t = window.setTimeout(persist, 400);
    return () => window.clearTimeout(t);
  }, [answers, phase, persist]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') persist();
    };
    window.addEventListener('pagehide', persist);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', persist);
      document.removeEventListener('visibilitychange', onHide);
      // Leaving the screen mid-test keeps the answers for next time.
      persist();
    };
  }, [persist]);

  /* ---------------- flow ---------------- */
  const scrollTop = () => {
    try {
      window.scrollTo({ top: 0 });
    } catch {
      /* old engines */
    }
  };

  const start = (fresh: boolean) => {
    // Unlock speech inside the tap: the recording may begin after the reading countdown, outside any gesture.
    primeTts();
    submitted.current = false;
    if (fresh) {
      setAnswers({});
      clock.reset(0);
      setSavedCount(0);
      useProgress.getState().clearInProgress(key);
    }
    setAudioEnded(false);
    setUsedTranscript(false);
    setReview(null);
    check.reset(CHECK_SECONDS);
    clock.start();
    // No reading countdown when there is no audio to wait for.
    if (mode === 'exam' && (voice === 'ready' || voice === 'checking')) {
      reading.reset(READING_SECONDS);
      reading.start();
      setPhase('reading');
    } else {
      setPhase('test');
    }
    scrollTop();
  };

  const skipReading = () => {
    primeTts();
    reading.pause();
    setPhase('test');
  };

  const onAudioEnded = () => {
    setAudioEnded(true);
    // Computer test: two minutes to check answers once the recording ends, then the section closes.
    if (mode === 'exam' && live.current.phase === 'test') check.start();
  };

  const submit = () => {
    if (submitted.current) return;
    submitted.current = true;
    const result = markSet(set.groups, live.current.answers);
    clock.pause();
    check.pause();
    reading.pause();
    const seconds = Math.max(1, live.current.seconds);
    const band = rawToBand('listening', result.correct, result.total);
    const store = useProgress.getState();
    store.recordAttempt({
      kind: 'listening',
      refId: set.id,
      title: set.title,
      seconds,
      correct: result.correct,
      total: result.total,
      band,
      mode,
      detail: { test: set.test, part: set.part, bandEstimate: band, transcript: usedTranscript, byType: result.byType },
    });
    const mistakes = buildMistakes(set, result);
    if (mistakes.length) store.addMistakes(mistakes);
    // Questions answered correctly this time close their old entries in the mistakes log.
    const open = new Set(store.mistakes.filter((m) => !m.resolved).map((m) => m.key));
    for (const k of fixedKeys(set.id, result)) if (open.has(k)) store.resolveMistake(k);
    store.clearInProgress(key);
    setReview({ result, answers: live.current.answers, seconds, band, mode, transcript: usedTranscript, mistakesLogged: mistakes.length });
    setSavedCount(0);
    setPhase('review');
    play('complete');
    haptic('success');
    scrollTop();
  };
  submitRef.current = submit;

  const retry = () => {
    submitted.current = false;
    setAnswers({});
    setReview(null);
    clock.reset(0);
    check.reset(CHECK_SECONDS);
    setPhase('ready');
    scrollTop();
  };

  return {
    phase,
    mode,
    setMode,
    answers,
    setAnswer,
    savedCount,
    savedSeconds: saved?.elapsed ?? 0,
    elapsed: clock.seconds,
    readingLeft: reading.seconds,
    checkLeft: check.seconds,
    checking: check.running,
    audioEnded,
    usedTranscript,
    review,
    start,
    skipReading,
    onAudioEnded,
    onTranscriptFallback: () => setUsedTranscript(true),
    submit,
    retry,
  };
}
