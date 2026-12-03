import { describe, expect, it } from 'vitest';
import type { CelebrationEvent, CelebrationInput } from '@/store';
import {
  celebrationReducer, dedupeKey, initialQueue, MAX_MODALS, presentationOf, releasableToasts, visibleModal, type CelebrationAction, type CelebrationQueueState,
} from '../celebrations/queue';

let n = 0;
const ev = (input: CelebrationInput): CelebrationEvent => {
  n += 1;
  return { ...input, id: `e${n}`, at: new Date(2026, 10, 27, 12).getTime() };
};
const run = (actions: CelebrationAction[], state: CelebrationQueueState = initialQueue) => actions.reduce(celebrationReducer, state);
const push = (...events: CelebrationEvent[]): CelebrationAction[] => events.map((event) => ({ type: 'push', event }));

describe('presentationOf', () => {
  it('sorts each event type into chip, toast or modal', () => {
    expect(presentationOf(ev({ type: 'xp', amount: 30, source: 'activity' }))).toBe('chip');
    expect(presentationOf(ev({ type: 'xp', amount: 20, source: 'quest', questId: 'q1' }))).toBe('toast');
    expect(presentationOf(ev({ type: 'xp', amount: 0 }))).toBeNull();
    expect(presentationOf(ev({ type: 'level', level: 3 }))).toBe('modal');
    expect(presentationOf(ev({ type: 'badge', badgeId: 'first-steps' }))).toBe('modal');
    expect(presentationOf(ev({ type: 'goal', minutes: 10 }))).toBe('modal');
    expect(presentationOf(ev({ type: 'streak', days: 7 }))).toBe('toast');
    expect(presentationOf(ev({ type: 'perfect' }))).toBe('toast');
  });

  it('shows unknown future events as a toast only when they carry a title', () => {
    expect(presentationOf(ev({ type: 'mystery' as never, title: 'Hello' }))).toBe('toast');
    expect(presentationOf(ev({ type: 'mystery' as never }))).toBeNull();
  });
});

describe('celebrationReducer', () => {
  it('merges XP arriving while the chip is up and restarts it', () => {
    const s1 = run(push(ev({ type: 'xp', amount: 25, source: 'activity' })));
    const s2 = run(push(ev({ type: 'xp', amount: 10, source: 'activity' })), s1);
    expect(s2.chip?.amount).toBe(35);
    expect(s2.chip?.key).not.toBe(s1.chip?.key);
    // A stale timer from the first chip must not close the merged one.
    expect(celebrationReducer(s2, { type: 'chipDone', key: s1.chip?.key ?? -1 }).chip?.amount).toBe(35);
    expect(celebrationReducer(s2, { type: 'chipDone', key: s2.chip?.key ?? -1 }).chip).toBeNull();
  });

  it('plays a real recordAttempt burst in a calm order', () => {
    // The order the game store fires them in: xp, perfect, goal, quest xp, streak, level, badge.
    const burst = [
      ev({ type: 'xp', amount: 46, source: 'activity' }),
      ev({ type: 'perfect', title: 'Perfect score' }),
      ev({ type: 'goal', minutes: 10, title: 'Daily goal reached' }),
      ev({ type: 'xp', amount: 20, source: 'quest', questId: 'q-read', title: 'Quest complete' }),
      ev({ type: 'streak', days: 7, milestone: true, title: '7 day streak' }),
      ev({ type: 'level', level: 4, levelTitle: 'Foothills', title: 'Level 4' }),
      ev({ type: 'badge', badgeId: 'perfectionist', tier: 'gold', glyph: 'star', title: 'Perfectionist' }),
    ];
    let state = run(push(...burst));

    // 1. The XP chip first: no modal and no toast on top of it... toasts wait for the modals.
    expect(state.chip?.amount).toBe(46);
    expect(visibleModal(state)).toBeNull();
    expect(releasableToasts(state)).toEqual([]);
    state = celebrationReducer(state, { type: 'chipDone', key: state.chip?.key ?? -1 });

    // 2. Modals one at a time, in arrival order.
    const shown: string[] = [];
    for (let guard = 0; guard < 10; guard += 1) {
      const modal = visibleModal(state);
      if (!modal) break;
      expect(releasableToasts(state)).toEqual([]);
      shown.push(modal.type);
      state = celebrationReducer(state, { type: 'dismissModal', id: modal.id });
    }
    expect(shown).toEqual(['goal', 'level', 'badge']);

    // 3. Then the toasts, together.
    const toasts = releasableToasts(state);
    expect(toasts.map((t) => t.type)).toEqual(['perfect', 'xp', 'streak']);
    state = celebrationReducer(state, { type: 'toastsShown', ids: toasts.map((t) => t.id) });
    expect(state.toasts).toEqual([]);
  });

  it('releases toasts at once when no modal is queued', () => {
    const state = run(push(ev({ type: 'streak', days: 3, milestone: true, title: '3 day streak' })));
    expect(releasableToasts(state)).toHaveLength(1);
  });

  it('only dismisses the modal on screen', () => {
    const a = ev({ type: 'level', level: 2 });
    const b = ev({ type: 'level', level: 3 });
    const state = run(push(a, b));
    expect(celebrationReducer(state, { type: 'dismissModal', id: b.id })).toBe(state);
    expect(visibleModal(celebrationReducer(state, { type: 'dismissModal', id: a.id }))?.id).toBe(b.id);
  });

  it('drops duplicates of the same badge, level, quest and goal day', () => {
    const state = run(
      push(
        ev({ type: 'badge', badgeId: 'b1' }), ev({ type: 'badge', badgeId: 'b1' }),
        ev({ type: 'level', level: 5 }), ev({ type: 'level', level: 5 }),
        ev({ type: 'goal', minutes: 10 }), ev({ type: 'goal', minutes: 10 }),
        ev({ type: 'xp', amount: 10, source: 'quest', questId: 'q' }), ev({ type: 'xp', amount: 10, source: 'quest', questId: 'q' }),
      ),
    );
    expect(state.modals.map((m) => m.type)).toEqual(['badge', 'level', 'goal']);
    expect(state.toasts).toHaveLength(1);
  });

  it('caps a flood of modals and counts the rest', () => {
    const many = Array.from({ length: MAX_MODALS + 3 }, (_, i) => ev({ type: 'badge', badgeId: `b${i}` }));
    let state = run(push(...many));
    expect(state.modals).toHaveLength(MAX_MODALS);
    expect(state.overflow).toBe(3);
    for (let i = 0; i < MAX_MODALS; i += 1) {
      const modal = visibleModal(state);
      if (modal) state = celebrationReducer(state, { type: 'dismissModal', id: modal.id });
    }
    expect(state.modals).toEqual([]);
    expect(state.overflow).toBe(0);
  });

  it('ignores events with nothing to show', () => {
    expect(run(push(ev({ type: 'xp', amount: 0 })))).toBe(initialQueue);
  });

  it('reset clears the queue but keeps the memory of what was shown', () => {
    const state = run([...push(ev({ type: 'badge', badgeId: 'once' })), { type: 'reset' }]);
    expect(state.modals).toEqual([]);
    expect(run(push(ev({ type: 'badge', badgeId: 'once' })), state).modals).toEqual([]);
  });
});

describe('dedupeKey', () => {
  it('keys a goal by its calendar day', () => {
    const a = ev({ type: 'goal' });
    const b = { ...ev({ type: 'goal' }), at: a.at + 24 * 3600 * 1000 };
    expect(dedupeKey(a)).not.toBe(dedupeKey(b));
    expect(dedupeKey(ev({ type: 'xp', amount: 5, source: 'activity' }))).toBeNull();
  });
});
