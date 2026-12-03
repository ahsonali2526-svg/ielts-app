/**
 * Summaries of spoken answers (Part 1 topics, Part 3 rounds, the simulator's parts): totals, timing verdicts and the
 * joined transcript a SpeechReport can analyse. Pure; every number here is a practice indicator, never a band.
 */
import { scoreTimings, type SpeakingPart } from '@/lib/speech';

export interface AnswerRecord {
  /** Step or question id. */
  id: string;
  part: SpeakingPart;
  question: string;
  seconds: number;
  transcript?: string;
  /** False when the learner practised aloud without recording. */
  recorded: boolean;
  /** Not assessed (the simulator's name check). */
  warmUp?: boolean;
}

export interface AnswerSummary {
  answers: number;
  recorded: number;
  seconds: number;
  averageSeconds: number;
  /** Answers whose length is inside the part's target zone. */
  onTarget: number;
  short: number;
  long: number;
  /** All transcripts joined, '' when there are none. */
  transcript: string;
}

export function joinTranscripts(list: readonly (string | undefined | null)[]): string {
  return list
    .map((t) => (t ?? '').trim())
    .filter(Boolean)
    .map((t) => (/[.!?]$/.test(t) ? t : `${t}.`))
    .join(' ');
}

export type TimingTone = 'good' | 'warn' | 'info';

/** Verdict and tone for one answer's length against its part's target. */
export function answerTiming(seconds: number, part: SpeakingPart): { label: string; tone: TimingTone } {
  const t = scoreTimings(seconds, part);
  if (t.verdict === 'on target') return { label: 'On target', tone: 'good' };
  if (t.verdict === 'too long') return { label: 'A bit long', tone: 'info' };
  return { label: t.verdict === 'too short' ? 'Short' : 'A bit short', tone: 'warn' };
}

export function summarise(records: readonly AnswerRecord[]): AnswerSummary {
  const assessed = records.filter((r) => !r.warmUp);
  let onTarget = 0;
  let short = 0;
  let long = 0;
  for (const r of assessed) {
    const v = scoreTimings(r.seconds, r.part).verdict;
    if (v === 'on target') onTarget += 1;
    else if (v === 'too long') long += 1;
    else short += 1;
  }
  const seconds = assessed.reduce((n, r) => n + (Number.isFinite(r.seconds) ? Math.max(0, r.seconds) : 0), 0);
  return {
    answers: assessed.length,
    recorded: assessed.filter((r) => r.recorded).length,
    seconds: Math.round(seconds),
    averageSeconds: assessed.length > 0 ? Math.round(seconds / assessed.length) : 0,
    onTarget,
    short,
    long,
    transcript: joinTranscripts(assessed.map((r) => r.transcript)),
  };
}

/** Whole-second clock text without hours: 75 -> "1:15". */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(Number.isFinite(seconds) ? seconds : 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** "1 min 15 s", "40 s", "2 min". */
export function spokenLength(seconds: number): string {
  const s = Math.max(0, Math.round(Number.isFinite(seconds) ? seconds : 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m === 0) return `${r} s`;
  return r === 0 ? `${m} min` : `${m} min ${r} s`;
}

/** Plural helper for UI copy: plural(3, 'question') -> "3 questions". */
export function plural(n: number, word: string, many = `${word}s`): string {
  return `${n} ${n === 1 ? word : many}`;
}
