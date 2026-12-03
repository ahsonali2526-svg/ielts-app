import { describe, expect, it } from 'vitest';
import { TIMING } from '../constants';
import { canFinish, createState, currentSection, hasStarted, reduce, requiredMarks, speakingStep, type MockAction, type MockState } from '../machine';
import { sectionsFor, type MockPlan } from '../plan';

const plan = (over: Partial<MockPlan> = {}): MockPlan => ({
  testId: 'academic-1',
  scope: 'full',
  sections: sectionsFor('full'),
  listeningParts: 4,
  readingPassages: 3,
  part1Count: 3,
  part3Count: 2,
  followUps: 1,
  ...over,
});

const run = (p: MockPlan, actions: MockAction[], from = createState(p)): MockState => actions.reduce((s, a) => reduce(s, a, p), from);

describe('sequencing', () => {
  it('starts on the Listening intro with empty answers for every part', () => {
    const p = plan();
    const s = createState(p);
    expect(s.stage).toEqual({ kind: 'intro' });
    expect(currentSection(s, p)).toBe('listening');
    expect(s.listening).toHaveLength(4);
    expect(s.reading).toHaveLength(3);
    expect(hasStarted(s)).toBe(false);
  });

  it('plays the four listening parts in order, each after a timed preview, then a 2-minute check', () => {
    const p = plan();
    let s = run(p, [{ type: 'begin' }]);
    expect(s.stage).toEqual({ kind: 'listening', part: 0, step: 'preview' });
    expect(s.remaining).toBe(TIMING.listeningPreview);
    expect(hasStarted(s)).toBe(true);
    for (let part = 0; part < 4; part += 1) {
      expect(s.stage).toEqual({ kind: 'listening', part, step: 'preview' });
      s = reduce(s, { type: 'ready' }, p);
      expect(s.stage).toEqual({ kind: 'listening', part, step: 'play' });
      expect(s.remaining).toBeNull();
      s = reduce(s, { type: 'recordingEnded' }, p);
    }
    expect(s.stage).toEqual({ kind: 'check' });
    expect(s.remaining).toBe(TIMING.listeningCheck);
  });

  it('starts the recording by itself when the preview time runs out', () => {
    const p = plan();
    const s = run(p, [{ type: 'begin' }, { type: 'tick', seconds: TIMING.listeningPreview }]);
    expect(s.stage).toEqual({ kind: 'listening', part: 0, step: 'play' });
    expect(s.notice).toBeNull();
  });

  it('ignores a "recording ended" outside listening and a "ready" outside the preview', () => {
    const p = plan();
    const intro = createState(p);
    expect(reduce(intro, { type: 'recordingEnded' }, p)).toBe(intro);
    const playing = run(p, [{ type: 'begin' }, { type: 'ready' }]);
    expect(reduce(playing, { type: 'ready' }, p)).toBe(playing);
  });

  it('walks a full test through every section intro to marking', () => {
    const p = plan();
    let s = run(p, [{ type: 'begin' }, ...Array.from({ length: 4 }, () => [{ type: 'ready' } as const, { type: 'recordingEnded' } as const]).flat(), { type: 'submit' }]);
    expect(s.stage).toEqual({ kind: 'intro' });
    expect(currentSection(s, p)).toBe('reading');
    s = run(p, [{ type: 'begin' }], s);
    expect(s.stage).toEqual({ kind: 'reading' });
    expect(s.remaining).toBe(TIMING.reading);
    s = run(p, [{ type: 'submit' }, { type: 'begin' }], s);
    expect(s.stage).toEqual({ kind: 'writing' });
    s = run(p, [{ type: 'write', task: 1, text: 'Some people say that cities are better.' }, { type: 'submit' }], s);
    expect(currentSection(s, p)).toBe('speaking');
    s = run(p, [{ type: 'begin' }], s);
    expect(s.stage).toEqual({ kind: 'speaking' });
    expect(s.speaking).toEqual({ part: 1, q: 0 });
    // Part 1 (3 questions) -> Part 2 prep, talk, follow-up -> Part 3 (2 questions) -> done.
    const steps = [{ part: 1, q: 1 }, { part: 1, q: 2 }, { part: 2, step: 'prep' }, { part: 2, step: 'talk' }, { part: 2, step: 'follow' }, { part: 3, q: 0 }, { part: 3, q: 1 }];
    for (const pos of steps) {
      s = reduce(s, { type: 'speakingNext' }, p);
      expect(s.speaking).toEqual(pos);
    }
    s = reduce(s, { type: 'speakingNext' }, p);
    expect(s.stage).toEqual({ kind: 'marking' });
    expect(currentSection(s, p)).toBeNull();
    expect(requiredMarks(s, p)).toEqual(['task2', 'speaking']);
  });

  it('skips the follow-up step when the card has none, and Part 3 when there are no questions', () => {
    const p = plan({ scope: 'speaking', sections: ['speaking'], part1Count: 0, followUps: 0, part3Count: 0 });
    let s = run(p, [{ type: 'begin' }]);
    expect(s.speaking).toEqual({ part: 2, step: 'prep' });
    s = run(p, [{ type: 'speakingNext' }, { type: 'speakingNext' }], s);
    expect(s.stage).toEqual({ kind: 'marking' });
  });

  it('lets the learner skip Speaking from its intro or mid-way, and then needs no speaking mark', () => {
    const p = plan({ scope: 'full' });
    const atSpeaking: MockState = { ...createState(p), index: 3 };
    const skipped = reduce(atSpeaking, { type: 'speakingSkip' }, p);
    expect(skipped.skipped).toEqual(['speaking']);
    expect(skipped.stage).toEqual({ kind: 'finished' });
    const midway = run(p, [{ type: 'begin' }, { type: 'speakingNext' }, { type: 'speakingSkip' }], atSpeaking);
    expect(midway.skipped).toEqual(['speaking']);
    expect(requiredMarks(midway, p)).toEqual([]);
  });

  it('refuses to skip anything but Speaking', () => {
    const p = plan();
    const s = run(p, [{ type: 'begin' }]);
    expect(reduce(s, { type: 'speakingSkip' }, p)).toBe(s);
  });

  it('goes straight to finished for a Listening-only or Reading-only sitting', () => {
    const p = plan({ scope: 'reading', sections: ['reading'] });
    const s = run(p, [{ type: 'begin' }, { type: 'submit' }]);
    expect(s.stage).toEqual({ kind: 'finished' });
  });
});

describe('time', () => {
  it('counts time per section and never during intros or marking', () => {
    const p = plan({ scope: 'reading', sections: ['reading'] });
    let s = createState(p);
    s = reduce(s, { type: 'tick', seconds: 30 }, p);
    expect(s.elapsed).toBe(0);
    s = run(p, [{ type: 'begin' }, { type: 'tick', seconds: 90 }, { type: 'tick', seconds: 1.7 }], s);
    expect(s.elapsed).toBe(91);
    expect(s.spent.reading).toBe(91);
    expect(s.remaining).toBe(TIMING.reading - 91);
  });

  it('moves on and leaves a notice when Reading time runs out, even after one big throttled tick', () => {
    const p = plan();
    const reading: MockState = { ...createState(p), index: 1 };
    let s = run(p, [{ type: 'begin' }, { type: 'tick', seconds: 5000 }], reading);
    expect(s.stage).toEqual({ kind: 'intro' });
    expect(currentSection(s, p)).toBe('writing');
    expect(s.notice).toMatchObject({ kind: 'time-up', section: 'reading' });
    expect(s.spent.reading).toBe(5000);
    const seq = s.notice?.seq ?? 0;
    s = run(p, [{ type: 'begin' }, { type: 'tick', seconds: TIMING.writing }], s);
    expect(s.notice).toMatchObject({ kind: 'time-up', section: 'writing', seq: seq + 1 });
  });

  it('ends the listening check when its two minutes are up', () => {
    const p = plan({ scope: 'listening', sections: ['listening'], listeningParts: 1 });
    const s = run(p, [{ type: 'begin' }, { type: 'ready' }, { type: 'recordingEnded' }, { type: 'tick', seconds: 120 }]);
    expect(s.stage).toEqual({ kind: 'finished' });
    expect(s.notice?.section).toBe('listening');
  });

  it('does not run a clock while the recording plays', () => {
    const p = plan();
    const s = run(p, [{ type: 'begin' }, { type: 'ready' }, { type: 'tick', seconds: 400 }]);
    expect(s.stage).toEqual({ kind: 'listening', part: 0, step: 'play' });
    expect(s.spent.listening).toBe(400);
  });

  it('ignores zero, negative and NaN ticks', () => {
    const p = plan();
    const s = run(p, [{ type: 'begin' }]);
    expect(reduce(s, { type: 'tick', seconds: 0 }, p)).toBe(s);
    expect(reduce(s, { type: 'tick', seconds: -5 }, p)).toBe(s);
    expect(reduce(s, { type: 'tick', seconds: Number.NaN }, p)).toBe(s);
  });
});

describe('answers, flags and writing', () => {
  it('stores answers per part, removes empty ones and keeps the same object for no-ops', () => {
    const p = plan();
    let s = run(p, [{ type: 'begin' }, { type: 'answer', section: 'listening', part: 0, n: 3, value: 'Tuesday' }]);
    expect(s.listening[0]).toEqual({ 3: 'Tuesday' });
    expect(reduce(s, { type: 'answer', section: 'listening', part: 0, n: 3, value: 'Tuesday' }, p)).toBe(s);
    s = reduce(s, { type: 'answer', section: 'listening', part: 0, n: 3, value: '' }, p);
    expect(s.listening[0]).toEqual({});
    expect(reduce(s, { type: 'answer', section: 'listening', part: 9, n: 1, value: 'x' }, p)).toBe(s);
  });

  it('only accepts answers for the section being sat', () => {
    const p = plan();
    const s = run(p, [{ type: 'begin' }]);
    expect(reduce(s, { type: 'answer', section: 'reading', part: 0, n: 1, value: 'TRUE' }, p)).toBe(s);
    expect(reduce(s, { type: 'write', task: 0, text: 'Hello' }, p)).toBe(s);
  });

  it('still takes listening answers during the 2-minute check', () => {
    const p = plan({ listeningParts: 1 });
    const s = run(p, [{ type: 'begin' }, { type: 'ready' }, { type: 'recordingEnded' }, { type: 'answer', section: 'listening', part: 0, n: 10, value: 'library' }]);
    expect(s.stage).toEqual({ kind: 'check' });
    expect(s.listening[0]).toEqual({ 10: 'library' });
  });

  it('toggles flags by test number, kept sorted', () => {
    const p = plan();
    let s = run(p, [{ type: 'begin' }, { type: 'flag', section: 'listening', n: 12 }, { type: 'flag', section: 'listening', n: 4 }]);
    expect(s.flags.listening).toEqual([4, 12]);
    s = reduce(s, { type: 'flag', section: 'listening', n: 12 }, p);
    expect(s.flags.listening).toEqual([4]);
  });
});

describe('marking', () => {
  const writingOnly = plan({ scope: 'writing', sections: ['writing'] });
  const toMarking = (texts: [string, string]) => run(writingOnly, [{ type: 'begin' }, { type: 'write', task: 0, text: texts[0] }, { type: 'write', task: 1, text: texts[1] }, { type: 'submit' }]);

  it('asks for a mark only for tasks with words', () => {
    const s = toMarking(['The chart shows sales.', '']);
    expect(s.stage).toEqual({ kind: 'marking' });
    expect(requiredMarks(s, writingOnly)).toEqual(['task1']);
    expect(canFinish(s, writingOnly)).toBe(false);
    expect(reduce(s, { type: 'finish' }, writingOnly)).toBe(s);
    const marked = reduce(s, { type: 'mark', key: 'task1', mark: { band: 6 } }, writingOnly);
    expect(canFinish(marked, writingOnly)).toBe(true);
    expect(reduce(marked, { type: 'finish' }, writingOnly).stage).toEqual({ kind: 'finished' });
  });

  it('skips marking entirely when nothing was written', () => {
    expect(toMarking(['', '   ']).stage).toEqual({ kind: 'finished' });
  });

  it('ignores marks outside the marking stage and NaN bands', () => {
    const p = plan();
    const s = createState(p);
    expect(reduce(s, { type: 'mark', key: 'task1', mark: { band: 6 } }, p)).toBe(s);
    const m = toMarking(['Words here.', '']);
    expect(reduce(m, { type: 'mark', key: 'task1', mark: { band: Number.NaN } }, writingOnly)).toBe(m);
  });
});

describe('speakingStep', () => {
  it('counts every speaking screen in one line', () => {
    const p = plan();
    expect(speakingStep({ part: 1, q: 0 }, p)).toEqual({ index: 0, count: 8 });
    expect(speakingStep({ part: 2, step: 'follow' }, p)).toEqual({ index: 5, count: 8 });
    expect(speakingStep({ part: 3, q: 1 }, p)).toEqual({ index: 7, count: 8 });
  });
});
