import { describe, expect, it } from 'vitest';
import { cardStrength, formatInterval, isDue, isLeech, maxIntervalFor, previewIntervals, RATINGS, schedule, SRS, type CardState, type Rating } from './srs';

const MIN = 60_000;
const DAY = 86_400_000;
const T0 = new Date(2026, 5, 1, 9, 0).getTime();

/** Review a card on time, again and again. */
function run(ratings: Rating[], start: CardState | undefined = undefined, from = T0): CardState[] {
  const states: CardState[] = [];
  let card = start;
  let now = from;
  for (const rating of ratings) {
    card = schedule(card, rating, now);
    states.push(card);
    now = card.due;
  }
  return states;
}

describe('new cards', () => {
  it('uses short learning steps for again and hard', () => {
    const again = schedule(undefined, 'again', T0);
    expect(again.due - T0).toBe(1 * MIN);
    expect(again.stage).toBe('learning');
    expect(again.interval).toBe(0);
    expect(again.lapses).toBe(0);
    expect(again.ease).toBe(SRS.easeStart);

    const hard = schedule(undefined, 'hard', T0);
    expect(hard.due - T0).toBe(10 * MIN);
    expect(hard.stage).toBe('learning');
  });

  it('graduates on good (1 day) and easy (4 days)', () => {
    const good = schedule(undefined, 'good', T0);
    expect(good.interval).toBe(1);
    expect(good.due - T0).toBe(DAY);
    expect(good.stage).toBe('review');
    expect(good.reps).toBe(1);
    expect(good.lastAt).toBe(T0);

    const easy = schedule(undefined, 'easy', T0);
    expect(easy.interval).toBe(4);
    expect(easy.stage).toBe('review');
    expect(Math.abs(easy.due - T0 - 4 * DAY)).toBeLessThanOrEqual(0.05 * 4 * DAY);
  });

  it('keeps a learning card in learning until it is answered well', () => {
    const [a, b, c] = run(['again', 'hard', 'good']);
    expect(a?.stage).toBe('learning');
    expect(b?.stage).toBe('learning');
    expect(b && a && b.due - a.due).toBe(10 * MIN);
    expect(c?.stage).toBe('review');
    expect(c?.interval).toBe(1);
    expect(c?.reps).toBe(3);
    expect(c?.ease).toBe(SRS.easeStart);
  });
});

describe('reviews', () => {
  const base: CardState = { due: T0, interval: 10, ease: 2.5, reps: 4, lapses: 0, stage: 'review', lastAt: T0 - 10 * DAY };

  it('good multiplies the interval by the ease and leaves the ease alone', () => {
    const next = schedule(base, 'good', T0);
    expect(next.interval).toBe(25);
    expect(next.ease).toBe(2.5);
    expect(next.stage).toBe('mastered');
  });

  it('hard grows the interval by 1.2 and lowers the ease by 0.15', () => {
    const next = schedule(base, 'hard', T0);
    expect(next.interval).toBe(12);
    expect(next.ease).toBeCloseTo(2.35, 10);
    expect(next.stage).toBe('review');
  });

  it('easy adds the 1.3 bonus and raises the ease by 0.15', () => {
    const next = schedule(base, 'easy', T0);
    expect(next.interval).toBe(33); // 10 x 2.5 x 1.3 = 32.5
    expect(next.ease).toBeCloseTo(2.65, 10);
  });

  it('again is a lapse: ease -0.2, back to learning for 10 minutes', () => {
    const next = schedule(base, 'again', T0);
    expect(next.stage).toBe('learning');
    expect(next.interval).toBe(0);
    expect(next.due - T0).toBe(10 * MIN);
    expect(next.lapses).toBe(1);
    expect(next.ease).toBeCloseTo(2.3, 10);
    // relearning: again keeps the 10 minute step, good restarts at one day
    expect(schedule(next, 'again', next.due).due - next.due).toBe(10 * MIN);
    expect(schedule(next, 'again', next.due).lapses).toBe(1);
    expect(schedule(next, 'good', next.due).interval).toBe(1);
  });

  it('always orders the outcomes hard < good < easy', () => {
    for (const interval of [1, 2, 3, 5, 8, 13, 21, 40, 90]) {
      for (const ease of [1.3, 1.8, 2.5, 3]) {
        const card: CardState = { ...base, interval, ease };
        const hard = schedule(card, 'hard', T0).interval;
        const good = schedule(card, 'good', T0).interval;
        const easy = schedule(card, 'easy', T0).interval;
        expect(hard).toBeGreaterThan(interval);
        expect(good).toBeGreaterThan(hard);
        expect(easy).toBeGreaterThan(good);
      }
    }
  });

  it('never lets the ease leave its range', () => {
    let card: CardState = { ...base };
    for (let i = 0; i < 12; i += 1) card = { ...schedule(card, 'hard', T0), interval: 10, stage: 'review' };
    expect(card.ease).toBe(SRS.easeMin);
    for (let i = 0; i < 12; i += 1) card = { ...schedule(card, 'easy', T0), interval: 10, stage: 'review' };
    expect(card.ease).toBe(SRS.easeMax);
    expect(schedule({ ...base, ease: Number.NaN }, 'good', T0).ease).toBe(SRS.easeStart);
  });

  it('credits part of the wait when a review is late', () => {
    const onTime = schedule(base, 'good', T0).interval;
    const late = schedule(base, 'good', T0 + 10 * DAY).interval;
    expect(late).toBeGreaterThan(onTime);
    expect(late).toBe(Math.round((10 + 10 / 2) * 2.5));
  });
});

describe('growth and mastery', () => {
  it('grows through good answers and reaches mastery at 21 days or more', () => {
    const states = run(['good', 'good', 'good', 'good', 'good']);
    const intervals = states.map((s) => s.interval);
    expect(intervals).toEqual([1, 3, 8, 20, 50]);
    expect(states.map((s) => s.stage)).toEqual(['review', 'review', 'review', 'review', 'mastered']);
    for (let i = 1; i < intervals.length; i += 1) expect(intervals[i]).toBeGreaterThan(intervals[i - 1] ?? 0);
  });

  it('gets there faster with easy answers', () => {
    const states = run(['easy', 'easy', 'easy']);
    expect(states[0]?.interval).toBe(4);
    expect(states[2]?.stage).toBe('mastered');
  });

  it('drops a mastered card back to learning on a lapse and rebuilds from one day', () => {
    const mastered = run(['good', 'good', 'good', 'good', 'good']).at(-1);
    expect(mastered?.stage).toBe('mastered');
    const lapsed = schedule(mastered, 'again', mastered?.due ?? T0);
    expect(lapsed.stage).toBe('learning');
    expect(lapsed.lapses).toBe(1);
    const rebuilt = schedule(lapsed, 'good', lapsed.due);
    expect(rebuilt.interval).toBe(1);
    expect(rebuilt.stage).toBe('review');
    expect(rebuilt.ease).toBeCloseTo(2.3, 10);
  });

  it('caps intervals at a year by default', () => {
    const huge: CardState = { due: T0, interval: 300, ease: 2.5, reps: 9, lapses: 0, stage: 'mastered', lastAt: T0 - 300 * DAY };
    expect(schedule(huge, 'easy', T0).interval).toBe(SRS.maxIntervalDays);
  });

  it('flags leeches after 8 lapses', () => {
    let card = schedule(undefined, 'good', T0);
    for (let i = 0; i < 8; i += 1) {
      card = schedule(card, 'again', card.due);
      card = schedule(card, 'good', card.due);
    }
    expect(card.lapses).toBe(8);
    expect(isLeech(card)).toBe(true);
    expect(card.ease).toBe(SRS.easeMin);
    expect(isLeech(schedule(undefined, 'good', T0))).toBe(false);
  });
});

describe('exam date cap', () => {
  it('derives the cap from the days left', () => {
    expect(maxIntervalFor(null)).toBe(365);
    expect(maxIntervalFor(undefined)).toBe(365);
    expect(maxIntervalFor(-3)).toBe(365);
    expect(maxIntervalFor(4)).toBe(2);
    expect(maxIntervalFor(28)).toBe(7);
    expect(maxIntervalFor(100)).toBe(25);
    expect(maxIntervalFor(400)).toBe(60);
  });

  it('holds intervals at the cap and counts a card at the cap as mastered', () => {
    const base: CardState = { due: T0, interval: 5, ease: 2.5, reps: 3, lapses: 0, stage: 'review', lastAt: T0 - 5 * DAY };
    const capped = schedule(base, 'good', T0, { maxIntervalDays: 7 });
    expect(capped.interval).toBe(7);
    expect(capped.stage).toBe('mastered');
    expect(schedule(base, 'good', T0).stage).toBe('review');
    expect(schedule(undefined, 'good', T0, { maxIntervalDays: 2 }).stage).toBe('review');
  });

  it('never masters a word on first sight, however close the exam', () => {
    // 4 days to go caps intervals at 2 days; "easy" on a new card reaches the cap but has not been tested yet.
    const cap = { maxIntervalDays: maxIntervalFor(4) };
    const seen = schedule(undefined, 'easy', T0, cap);
    expect(seen).toMatchObject({ interval: 2, stage: 'review' });
    // A relearned card graduating back to the cap has not proved itself either.
    const lapsed = schedule({ due: T0, interval: 6, ease: 2.3, reps: 6, lapses: 0, stage: 'review', lastAt: T0 - 6 * DAY }, 'again', T0, cap);
    expect(schedule(lapsed, 'easy', T0 + 10 * 60_000, cap).stage).toBe('review');
    // Passing the next review at the cap is as far as the schedule can go before the test: that is mastery.
    expect(schedule(seen, 'good', seen.due, cap)).toMatchObject({ interval: 2, stage: 'mastered' });
  });
});

describe('determinism and fuzz', () => {
  const card: CardState = { due: T0, interval: 20, ease: 2.5, reps: 5, lapses: 0, stage: 'review', lastAt: T0 - 20 * DAY };

  it('gives the same answer for the same input', () => {
    for (const rating of RATINGS) expect(schedule(card, rating, T0)).toEqual(schedule(card, rating, T0));
    expect(schedule(undefined, 'good', T0)).toEqual(schedule(undefined, 'good', T0));
  });

  it('does not change the card it is given', () => {
    const frozen = Object.freeze({ ...card });
    expect(() => schedule(frozen, 'good', T0)).not.toThrow();
    expect(frozen.interval).toBe(20);
  });

  it('spreads due dates by at most 5% and only from 3 days up', () => {
    const next = schedule(card, 'good', T0);
    expect(Math.abs(next.due - (T0 + next.interval * DAY))).toBeLessThanOrEqual(0.05 * next.interval * DAY);
    const short = schedule({ ...card, interval: 1, stage: 'review' }, 'hard', T0);
    expect(short.interval).toBe(2);
    expect(short.due).toBe(T0 + 2 * DAY);
    const offsets = new Set(Array.from({ length: 20 }, (_, i) => schedule(card, 'good', T0 + i * 1000).due - (T0 + i * 1000)));
    expect(offsets.size).toBeGreaterThan(5);
  });
});

describe('previewIntervals', () => {
  it('labels the buttons for a new card', () => {
    expect(previewIntervals(undefined, T0)).toEqual({ again: '1 min', hard: '10 min', good: '1 d', easy: '4 d' });
  });

  it('labels the buttons for a review card', () => {
    const card: CardState = { due: T0, interval: 10, ease: 2.5, reps: 4, lapses: 0, stage: 'review', lastAt: T0 - 10 * DAY };
    expect(previewIntervals(card, T0)).toEqual({ again: '10 min', hard: '12 d', good: '25 d', easy: '1 mo' });
    expect(previewIntervals(card, T0, { maxIntervalDays: 14 })).toEqual({ again: '10 min', hard: '12 d', good: '14 d', easy: '14 d' });
  });

  it('formats intervals of every size', () => {
    expect(formatInterval(30_000)).toBe('1 min');
    expect(formatInterval(10 * MIN)).toBe('10 min');
    expect(formatInterval(3 * 60 * MIN)).toBe('3 h');
    expect(formatInterval(DAY)).toBe('1 d');
    expect(formatInterval(29 * DAY)).toBe('29 d');
    expect(formatInterval(90 * DAY)).toBe('3 mo');
    expect(formatInterval(365 * DAY)).toBe('1 y');
  });
});

describe('isDue and cardStrength', () => {
  it('waits for the exact time during learning steps', () => {
    const learning = schedule(undefined, 'hard', T0);
    expect(isDue(learning, T0 + 9 * MIN)).toBe(false);
    expect(isDue(learning, T0 + 10 * MIN)).toBe(true);
  });

  it('treats day-long intervals as due any time on the due day', () => {
    const evening = new Date(2026, 5, 1, 21, 0).getTime();
    const card = schedule(undefined, 'good', evening); // due tomorrow 21:00
    expect(isDue(card, new Date(2026, 5, 1, 23, 0).getTime())).toBe(false);
    expect(isDue(card, new Date(2026, 5, 2, 7, 0).getTime())).toBe(true);
    expect(isDue(card, new Date(2026, 5, 9, 7, 0).getTime())).toBe(true);
  });

  it('rates memory strength from 0 to 4', () => {
    expect(cardStrength(undefined)).toBe(0);
    expect(cardStrength(schedule(undefined, 'again', T0))).toBe(1);
    expect(cardStrength(schedule(undefined, 'good', T0))).toBe(2);
    expect(cardStrength({ due: T0, interval: 8, ease: 2.5, reps: 3, lapses: 0, stage: 'review', lastAt: T0 })).toBe(3);
    expect(cardStrength({ due: T0, interval: 30, ease: 2.5, reps: 6, lapses: 0, stage: 'mastered', lastAt: T0 })).toBe(4);
  });
});
