import { describe, expect, it } from 'vitest';
import { STEP_IDS, emptyDraft, type Draft } from '../logic';
import { nimbusLine } from '../nimbus';
import { parseFlow } from '../draftStore';
import { stepCopy } from '../stepCopy';

const d = (patch: Partial<Draft> = {}): Draft => ({ ...emptyDraft(), ...patch });
const TODAY = '2026-11-28';

describe('nimbusLine', () => {
  it('has a line for every step, with no em dashes or banned words', () => {
    for (const step of STEP_IDS) {
      for (const editing of [false, true]) {
        const line = nimbusLine(step, d({ name: 'Sam' }), { editing, today: TODAY });
        const copy = stepCopy(step, editing);
        for (const text of [line.text, copy.title, copy.subtitle]) {
          expect(text.length).toBeGreaterThan(0);
          expect(text).not.toMatch(/—|\bsimply\b|\bjust\b/i);
        }
      }
    }
  });

  it('reacts to choices', () => {
    expect(nimbusLine('name', d({ name: 'Sam Lee' })).text).toContain('Sam!');
    expect(nimbusLine('target', d({ targetBand: 8.5 })).mood).toBe('wow');
    expect(nimbusLine('level', d({ currentBand: 7.5, targetBand: 7 })).mood).toBe('wink');
    expect(nimbusLine('level', d({ currentBand: 6, targetBand: 7 })).text).toContain('1.0');
    expect(nimbusLine('date', d({ testDate: '2026-12-08' }), { today: TODAY }).text).toContain('10 days');
    expect(nimbusLine('date', d({ testDate: '2026-11-01' }), { today: TODAY }).text).toMatch(/passed/);
    expect(nimbusLine('goal', d({ dailyGoalMin: 60 })).mood).toBe('wow');
  });
});

describe('parseFlow', () => {
  it('keeps valid fields and drops junk', () => {
    expect(parseFlow({ step: 4, draft: { name: 'Ana', module: 'general', targetBand: 6.5, currentBand: 'unknown', dailyGoalMin: 30 } })).toEqual({
      step: 4,
      draft: { name: 'Ana', module: 'general', targetBand: 6.5, currentBand: 'unknown', testDate: null, notBooked: false, dailyGoalMin: 30 },
    });
    expect(parseFlow({ step: 99, draft: { module: 'x', targetBand: 'high', currentBand: {} } })).toEqual({ step: 7, draft: emptyDraft() });
    // Out-of-range numbers are clamped or dropped, so every restored value is one the screens can show.
    expect(parseFlow({ step: 2, draft: { targetBand: 12, currentBand: 6.2, dailyGoalMin: 25, testDate: 'soon' } })?.draft).toMatchObject({
      targetBand: 9,
      currentBand: null,
      dailyGoalMin: null,
      testDate: null,
    });
    expect(parseFlow(null)).toBeNull();
    expect(parseFlow('nope')).toBeNull();
  });
});
