import { beforeEach, describe, expect, it } from 'vitest';
import type { Exercise } from '@/content';
import { resetAll, useProgress } from '@/store';
import { fixedKeys, mistakesFrom, recordSession } from './record';
import { createSession, sessionReducer, sessionResult } from './session';
import type { PracticeExercise } from './types';

const one: PracticeExercise = { kind: 'mcq', id: 'one', prompt: 'One?', options: ['a', 'b'], answer: 0, explanation: 'Because.', extras: { tag: 'meaning' } };
const two: Exercise = { kind: 'gap', id: 'two', prompt: 'I ____ it.', answers: ['did'], explanation: 'Past.' };

function finished() {
  let s = createSession([one, two]);
  s = sessionReducer(s, { type: 'check', correct: false, given: 'b', expected: 'a' });
  s = sessionReducer(s, { type: 'continue' });
  s = sessionReducer(s, { type: 'check', correct: false, skipped: true, given: '', expected: 'did' });
  s = sessionReducer(s, { type: 'continue' });
  return sessionResult(s, 42);
}

describe('recording a session', () => {
  beforeEach(() => resetAll());

  it('turns first-pass mistakes into mistakes-log entries', () => {
    const entries = mistakesFrom(finished(), { kind: 'vocabulary', refId: 'topic-environment', title: 'Environment quiz' });
    expect(entries).toEqual([
      { key: 'vocabulary/topic-environment#one', kind: 'vocabulary', refId: 'topic-environment', title: 'Environment quiz', tag: 'meaning', prompt: 'One?', given: 'b', expected: 'a', explanation: 'Because.' },
      { key: 'vocabulary/topic-environment#two', kind: 'vocabulary', refId: 'topic-environment', title: 'Environment quiz', tag: 'gap', prompt: 'I ____ it.', given: '(skipped)', expected: 'did', explanation: 'Past.' },
    ]);
  });

  it('records one attempt and the mistakes in the progress store', () => {
    recordSession(finished(), { kind: 'grammar', refId: 'past-simple', title: 'Past simple', mode: 'lesson' });
    const { attempts, mistakes } = useProgress.getState();
    expect(attempts).toHaveLength(1);
    expect(attempts[0]).toMatchObject({ kind: 'grammar', refId: 'past-simple', correct: 0, total: 2, seconds: 42 });
    expect(mistakes.map((m) => m.key)).toEqual(expect.arrayContaining(['grammar/past-simple#one', 'grammar/past-simple#two']));
  });

  it('resolves a logged mistake once it is answered right first time in a later session', () => {
    const ctx = { kind: 'grammar' as const, refId: 'past-simple', title: 'Past simple' };
    recordSession(finished(), ctx);
    let s = createSession([one, two]);
    s = sessionReducer(s, { type: 'check', correct: true, given: 'a', expected: 'a' });
    s = sessionReducer(s, { type: 'continue' });
    s = sessionReducer(s, { type: 'check', correct: false, given: 'do', expected: 'did' });
    s = sessionReducer(s, { type: 'continue' });
    s = sessionReducer(s, { type: 'continue' });
    // The review round fix of "two" does not count: only a right first answer resolves the entry.
    s = sessionReducer(s, { type: 'start-review' });
    s = sessionReducer(s, { type: 'check', correct: true, given: 'did', expected: 'did' });
    s = sessionReducer(s, { type: 'continue' });
    const later = sessionResult(s, 30);
    expect(fixedKeys(later, ctx)).toEqual(['grammar/past-simple#one']);
    recordSession(later, ctx);
    const byKey = Object.fromEntries(useProgress.getState().mistakes.map((m) => [m.key, m.resolved]));
    expect(byKey).toMatchObject({ 'grammar/past-simple#one': true, 'grammar/past-simple#two': false });
  });
});
