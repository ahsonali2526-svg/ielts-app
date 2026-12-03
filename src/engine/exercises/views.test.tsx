import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Exercise, GrammarLesson } from '@/content';
import presentLesson from '@/content/data/grammar/present-simple-and-continuous.json';
import { Toaster } from '@/ui';
import { ExerciseView } from './ExerciseView';
import { ExerciseRunner } from './ExerciseRunner';
import { hintChoices } from './views/GapView';
import { isWordPrompt } from './views/McqView';
import type { RunnerResult } from './types';

const lesson = presentLesson as unknown as GrammarLesson;
const byId = <K extends Exercise['kind']>(id: string, kind: K) => {
  const ex = lesson.exercises.find((e) => e.id === id);
  if (!ex || ex.kind !== kind) throw new Error(`fixture ${id}`);
  return ex as Extract<Exercise, { kind: K }>;
};
const lastCall = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls[fn.mock.calls.length - 1]?.[0];

afterEach(cleanup);

describe('ExerciseView', () => {
  it('mcq: picks by click and by number key, fills the gap, and reveals after checking', async () => {
    const user = userEvent.setup();
    const ex = byId('ex-01', 'mcq');
    const onAnswer = vi.fn();
    const { rerender } = render(<ExerciseView exercise={ex} onAnswer={onAnswer} />);
    expect(lastCall(onAnswer)).toBeNull();
    await user.click(screen.getByRole('radio', { name: /works/ }));
    expect(lastCall(onAnswer)).toBe(1);
    await user.keyboard('3');
    expect(lastCall(onAnswer)).toBe(2);
    expect(screen.getByRole('radio', { name: /is work/ }).getAttribute('aria-checked')).toBe('true');
    rerender(<ExerciseView exercise={ex} onAnswer={onAnswer} state="wrong" />);
    expect(screen.getByText('(right answer)')).toBeTruthy();
    expect(screen.getByText('(your answer)')).toBeTruthy();
  });

  it('gap: reports typed text and submits on Enter', async () => {
    const user = userEvent.setup();
    const onAnswer = vi.fn();
    const onSubmit = vi.fn();
    render(<ExerciseView exercise={byId('ex-09', 'gap')} onAnswer={onAnswer} onSubmit={onSubmit} />);
    const input = screen.getByRole('textbox', { name: /your answer/i });
    expect(document.activeElement).toBe(input);
    await user.type(input, "I'm doing{Enter}");
    expect(lastCall(onAnswer)).toBe("I'm doing");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('order: tiles move to the line and back; complete only when every tile is placed', async () => {
    const user = userEvent.setup();
    const ex = byId('ex-06', 'order');
    const onAnswer = vi.fn();
    render(<ExerciseView exercise={ex} onAnswer={onAnswer} />);
    const bank = screen.getByRole('group', { name: 'Word bank' });
    for (const token of ex.tokens.slice(0, 2)) await user.click(within(bank).getByRole('button', { name: token }));
    expect(lastCall(onAnswer)).toBeNull();
    const line = screen.getByRole('group', { name: /your sentence/i });
    await user.click(within(line).getByRole('button', { name: /How often, remove/ }));
    expect(within(line).queryByRole('button', { name: /How often/ })).toBeNull();
    await user.click(within(bank).getByRole('button', { name: 'How often' }));
    for (const token of ex.tokens.slice(2)) await user.click(within(bank).getByRole('button', { name: token }));
    // "do" was placed first this time, so the built sentence is out of order but complete.
    expect(lastCall(onAnswer)).toEqual(['do', 'How often', 'you', 'use', 'public transport?']);
  });

  it('order: Backspace removes the last placed tile', async () => {
    const user = userEvent.setup();
    const ex = byId('ex-06', 'order');
    render(<ExerciseView exercise={ex} defaultResponse={ex.tokens.slice(0, 3)} />);
    const line = screen.getByRole('group', { name: /your sentence/i });
    expect(within(line).getAllByRole('button')).toHaveLength(3);
    within(line).getAllByRole('button')[0]?.focus();
    await user.keyboard('{Backspace}');
    expect(within(line).getAllByRole('button')).toHaveLength(2);
  });

  it('spot: segments and No error behave as one radio group', async () => {
    const user = userEvent.setup();
    const onAnswer = vi.fn();
    render(<ExerciseView exercise={byId('ex-07', 'spot')} onAnswer={onAnswer} />);
    await user.click(screen.getByRole('radio', { name: 'No error' }));
    expect(lastCall(onAnswer)).toBe(-1);
    await user.click(screen.getByRole('radio', { name: 'arrives always' }));
    expect(lastCall(onAnswer)).toBe(1);
    await user.keyboard('0');
    expect(lastCall(onAnswer)).toBe(-1);
  });

  it('match: tap left then right (or right then left) to join; tap again to undo', async () => {
    const user = userEvent.setup();
    const ex = byId('ex-04', 'match');
    const onAnswer = vi.fn();
    render(<ExerciseView exercise={ex} onAnswer={onAnswer} />);
    const left = screen.getByRole('group', { name: 'Left column' });
    const right = screen.getByRole('group', { name: 'Right column' });
    const pick = (col: HTMLElement, text: string) => within(col).getByRole('button', { name: new RegExp(`^${text.replace(/[.?]/g, '\\$&')}`) });
    for (const [l, r] of ex.pairs.slice(0, -1)) {
      await user.click(pick(left, l));
      await user.click(pick(right, r));
    }
    expect(lastCall(onAnswer)).toBeNull();
    const [lastL, lastR] = ex.pairs[ex.pairs.length - 1] ?? ['', ''];
    await user.click(pick(right, lastR));
    await user.click(pick(left, lastL));
    expect(lastCall(onAnswer)).toEqual(ex.pairs.map((_, i) => i));
    await user.click(pick(left, ex.pairs[0]?.[0] ?? ''));
    expect(lastCall(onAnswer)).toBeNull();
  });

  it('match: a skipped (unjoined) set still reveals every right partner once checked', () => {
    const ex = byId('ex-04', 'match');
    render(<ExerciseView exercise={ex} state="wrong" />);
    const left = screen.getByRole('group', { name: 'Left column' });
    expect(within(left).getAllByText('Right partner:')).toHaveLength(ex.pairs.length);
    for (const [, r] of ex.pairs) expect(within(left).getByText(new RegExp(`→ ${r.replace(/[.?]/g, '\\$&')}`))).toBeTruthy();
  });

  it('number keys leave the answer alone while a dialog has focus', async () => {
    const user = userEvent.setup();
    const onAnswer = vi.fn();
    render(
      <>
        <ExerciseView exercise={byId('ex-01', 'mcq')} onAnswer={onAnswer} />
        <div role="dialog" aria-modal="true">
          <button type="button">Keep going</button>
        </div>
      </>,
    );
    screen.getByRole('button', { name: 'Keep going' }).focus();
    await user.keyboard('2');
    expect(lastCall(onAnswer)).toBeNull();
  });

  it('order: once checked with every tile placed, the empty bank is dropped', () => {
    const ex = byId('ex-06', 'order');
    const { rerender } = render(<ExerciseView exercise={ex} defaultResponse={ex.tokens} />);
    expect(screen.getByRole('group', { name: 'Word bank' })).toBeTruthy();
    rerender(<ExerciseView exercise={ex} defaultResponse={ex.tokens} state="correct" />);
    expect(screen.queryByRole('group', { name: 'Word bank' })).toBeNull();
  });
});

describe('view helpers', () => {
  it('turns listed choices into tappable chips but not base-word hints', () => {
    expect(hintChoices('a / an / the')).toEqual(['a', 'an', 'the']);
    expect(hintChoices('(not / eat)')).toBeNull();
    expect(hintChoices('(boil)')).toBeNull();
    expect(hintChoices('add a subject')).toBeNull();
    expect(hintChoices(undefined)).toBeNull();
  });

  it('gives short prompts the word-card treatment', () => {
    expect(isWordPrompt('biodegradable')).toBe(true);
    expect(isWordPrompt('at an alarming rate')).toBe(true);
    expect(isWordPrompt('My father ____ in a bank.')).toBe(false);
    expect(isWordPrompt('Which sentence is correct?')).toBe(false);
  });
});

describe('ExerciseRunner', () => {
  const one: Exercise = { kind: 'mcq', id: 'one', prompt: 'Question one?', options: ['a', 'b'], answer: 0, explanation: 'Because one.' };
  const two: Exercise = { kind: 'mcq', id: 'two', prompt: 'Question two?', options: ['a', 'b'], answer: 1, explanation: 'Because two.' };

  it('runs check, feedback, continue, a review round and the summary, all from the keyboard', async () => {
    const user = userEvent.setup();
    const onFinish = vi.fn<(r: RunnerResult) => void>();
    const onExit = vi.fn();
    render(<ExerciseRunner exercises={[one, two]} title="Test lesson" onFinish={onFinish} onExit={onExit} focus={false} />);

    const check = screen.getByRole('button', { name: 'Check' });
    expect((check as HTMLButtonElement).disabled).toBe(true);
    await user.keyboard('2');
    expect((check as HTMLButtonElement).disabled).toBe(false);
    await user.keyboard('{Enter}');
    expect(screen.getByRole('status').textContent).toContain('Because one.');
    expect(screen.getByRole('status').textContent).toContain('Answer: a');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /Continue/ }));
    await user.keyboard('{Enter}');

    await screen.findByText('Question two?');
    await user.keyboard('2');
    await user.keyboard('{Enter}');
    expect(screen.getByRole('status').textContent).toContain('Because two.');
    await user.keyboard('{Enter}');

    expect(await screen.findByRole('heading', { name: 'One more go' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Let.s go/ }));
    await screen.findByText('Review round');
    await user.keyboard('1');
    await user.keyboard('{Enter}');
    await user.keyboard('{Enter}');

    expect(await screen.findByRole('heading', { name: 'Good effort!' })).toBeTruthy();
    expect(onFinish).toHaveBeenCalledTimes(1);
    const result = onFinish.mock.calls[0]?.[0];
    expect(result).toMatchObject({ correct: 1, total: 2, wrong: [one], bestStreak: 2, endedEarly: false });
    expect(result?.answers.map((a) => [a.exercise.id, a.round, a.correct])).toEqual([
      ['one', 'main', false],
      ['two', 'main', true],
      ['one', 'review', true],
    ]);
    expect(screen.getByText('Fixed in review')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('skips count as wrong and "Practise again" starts a fresh session', async () => {
    const user = userEvent.setup();
    const onFinish = vi.fn<(r: RunnerResult) => void>();
    render(<ExerciseRunner exercises={[one]} review={false} onFinish={onFinish} focus={false} />);
    await user.click(screen.getByRole('button', { name: 'Skip' }));
    expect(screen.getByRole('status').textContent).toContain('Answer: a');
    await user.click(screen.getByRole('button', { name: /See results/ }));
    expect(await screen.findByRole('heading', { name: 'Keep going!' })).toBeTruthy();
    expect(onFinish.mock.calls[0]?.[0]).toMatchObject({ correct: 0, total: 1 });
    expect(screen.getByText('Skipped')).toBeTruthy();
    await user.click(screen.getAllByRole('button', { name: 'Practise again' })[0] as HTMLElement);
    expect((await screen.findByRole('button', { name: 'Check' }) as HTMLButtonElement).disabled).toBe(true);
    await user.keyboard('1');
    await user.keyboard('{Enter}');
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('heading', { name: 'Perfect score!' })).toBeTruthy();
    expect(onFinish).toHaveBeenCalledTimes(2);
  });

  it('hearts run out into a refill offer, never a dead end', async () => {
    const user = userEvent.setup();
    render(<ExerciseRunner exercises={[one, two]} lives={1} onFinish={() => undefined} focus={false} />);
    expect(screen.getByLabelText('1 of 1 hearts left')).toBeTruthy();
    await user.keyboard('2');
    await user.keyboard('{Enter}');
    expect(screen.getByLabelText('0 of 1 hearts left')).toBeTruthy();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('heading', { name: 'Out of hearts' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Refill/ }));
    expect(await screen.findByLabelText('1 of 1 hearts left')).toBeTruthy();
    expect(await screen.findByText('Question two?')).toBeTruthy();
  });

  it('moves focus to each new exercise so it is announced', async () => {
    const user = userEvent.setup();
    render(<ExerciseRunner exercises={[one, two]} onFinish={() => undefined} focus={false} />);
    await user.keyboard('1');
    await user.keyboard('{Enter}');
    await user.keyboard('{Enter}');
    await screen.findByText('Question two?');
    await waitFor(() => expect(document.activeElement?.getAttribute('aria-label')).toBe('Question 2 of 2: Choose the right answer'));
  });

  it('Escape closes, asking first once answers would be lost', async () => {
    const user = userEvent.setup();
    const onExit = vi.fn();
    const { unmount } = render(<ExerciseRunner exercises={[one, two]} onFinish={() => undefined} onExit={onExit} focus={false} />);
    await user.keyboard('{Escape}');
    expect(onExit).toHaveBeenCalledTimes(1);
    unmount();

    render(
      <>
        <Toaster />
        <ExerciseRunner exercises={[one, two]} onFinish={() => undefined} onExit={onExit} focus={false} />
      </>,
    );
    await user.keyboard('1');
    await user.keyboard('{Enter}');
    await user.keyboard('{Escape}');
    expect(await screen.findByText('Leave this practice?')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Leave' }));
    await waitFor(() => expect(onExit).toHaveBeenCalledTimes(2));
  });

  it('shows an empty state with no exercises', () => {
    render(<ExerciseRunner exercises={[]} onFinish={() => undefined} focus={false} />);
    expect(screen.getByText('No exercises here yet')).toBeTruthy();
  });

  it('does not restart when the parent re-renders with an equal list', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<ExerciseRunner exercises={[one, two]} onFinish={() => undefined} focus={false} />);
    await user.keyboard('1');
    await user.keyboard('{Enter}');
    await user.keyboard('{Enter}');
    await screen.findByText('Question two?');
    act(() => {
      rerender(<ExerciseRunner exercises={[{ ...one }, { ...two }]} onFinish={() => undefined} focus={false} />);
    });
    expect(screen.getByText('Question two?')).toBeTruthy();
  });
});
