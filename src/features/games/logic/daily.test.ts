import { describe, expect, it } from 'vitest';
import type { ConfusedPair, GrammarLesson, MistakeItem, ParaphraseItem, VocabItem } from '@/content';
import deckJson from '@/content/data/vocab/academic-01.json';
import confusedJson from '@/content/data/vocab/confused-words-1.json';
import paraJson from '@/content/data/vocab/paraphrase-1.json';
import mistakesJson from '@/content/data/grammar/mistakes-1.json';
import { manifest } from '@/content';
import { markExercise, answerText } from '@/engine/exercises';
import { dailyDays, dailyPlan, dailyStreak, shareText, todaysDaily, weekTicks, DAILY_ID, type DailyPools } from './daily';

const grammarFile = manifest.grammar[0]?.file ?? '';
const lessons = import.meta.glob<{ default: GrammarLesson }>('@/content/data/grammar/*.json', { eager: true });
const lesson = Object.entries(lessons).find(([k]) => k.endsWith(grammarFile.replace('grammar/', '')))?.[1].default;

const pools: DailyPools = {
  vocab: (deckJson as { items: VocabItem[] }).items,
  grammar: lesson?.exercises ?? [],
  mistakes: (mistakesJson as { items: MistakeItem[] }).items,
  confused: (confusedJson as { items: ConfusedPair[] }).items,
  paraphrase: (paraJson as { items: ParaphraseItem[] }).items,
};

describe('dailyPlan', () => {
  it('gives ten mixed questions, the same all day and different tomorrow', () => {
    const a = dailyPlan(pools, '2026-11-28');
    expect(a).toHaveLength(10);
    const areas = new Set(a.map((q) => q.area));
    expect(areas).toEqual(new Set(['vocabulary', 'grammar', 'confused', 'paraphrase']));
    expect(dailyPlan(pools, '2026-11-28')).toEqual(a);
    expect(dailyPlan(pools, '2026-11-29').map((q) => q.exercise.id)).not.toEqual(a.map((q) => q.exercise.id));
  });

  it('every question is answerable with its own key', () => {
    for (const q of dailyPlan(pools, '2026-01-05')) {
      const ex = q.exercise;
      if (ex.kind === 'mcq') expect(markExercise(ex, ex.answer)).toBe(true);
      expect(answerText(ex).length).toBeGreaterThan(0);
    }
  });

  it('tops up from other areas when one is missing, and is empty with no content', () => {
    const thin = dailyPlan({ ...pools, confused: [], paraphrase: [] }, '2026-11-28');
    expect(thin).toHaveLength(10);
    expect(thin.some((q) => q.area === 'confused')).toBe(false);
    expect(dailyPlan({ vocab: [], grammar: [], mistakes: [], confused: [], paraphrase: [] }, '2026-11-28')).toEqual([]);
  });
});

describe('daily record helpers', () => {
  const dayOf = (ts: number) => new Date(ts).toISOString().slice(0, 10);
  const at = (day: string) => Date.parse(`${day}T12:00:00Z`);
  const attempts = [
    { kind: 'game', refId: DAILY_ID, at: at('2026-11-28'), mode: 'daily', correct: 8, total: 10 },
    { kind: 'game', refId: DAILY_ID, at: at('2026-11-27'), mode: 'practice' },
    { kind: 'game', refId: DAILY_ID, at: at('2026-11-26'), mode: 'daily' },
    { kind: 'game', refId: DAILY_ID, at: at('2026-11-25'), mode: 'daily' },
    { kind: 'game', refId: 'word-match', at: at('2026-11-24') },
  ];

  it('counts scored days only', () => {
    const days = dailyDays(attempts, dayOf);
    expect([...days].sort()).toEqual(['2026-11-25', '2026-11-26', '2026-11-28']);
    expect(todaysDaily(attempts, '2026-11-28', dayOf)?.correct).toBe(8);
    expect(todaysDaily(attempts, '2026-11-27', dayOf)).toBeUndefined();
  });

  it('streak ends today or yesterday', () => {
    const days = new Set(['2026-11-25', '2026-11-26', '2026-11-27']);
    expect(dailyStreak(days, '2026-11-27')).toBe(3);
    expect(dailyStreak(days, '2026-11-28')).toBe(3);
    expect(dailyStreak(days, '2026-11-29')).toBe(0);
    expect(dailyStreak(new Set(), '2026-11-29')).toBe(0);
  });

  it('week ticks are seven days, oldest first, ending today', () => {
    const ticks = weekTicks(new Set(['2026-11-28', '2026-11-22']), '2026-11-28');
    expect(ticks).toHaveLength(7);
    expect(ticks[0]).toEqual({ day: '2026-11-22', done: true, today: false });
    expect(ticks[6]).toEqual({ day: '2026-11-28', done: true, today: true });
    expect(ticks.filter((t) => t.done)).toHaveLength(2);
  });

  it('share text is short and plain', () => {
    const text = shareText({ day: '2026-11-28', correct: 2, total: 3, score: 1250, marks: [true, false, true], streak: 4 });
    expect(text).toBe('Cloud Nine IELTS · Daily challenge 2026-11-28\n2/3 correct · 1,250 points\n🟩🟥🟩\n4-day streak');
    expect(shareText({ day: 'd', correct: 0, total: 0, score: 0, marks: [], streak: 1 })).not.toMatch(/streak/);
  });
});
