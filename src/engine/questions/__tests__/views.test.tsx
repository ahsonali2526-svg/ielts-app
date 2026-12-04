import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { QuestionGroup } from '@/content';
import { DIAGRAM_SET } from '../demo/fixtures';
import type { Answers } from '../types';
import { listeningSet, readingSet } from './content';
import { ControlledHarness, Harness } from './harness';

afterEach(cleanup);

function groupIn(set: { groups: QuestionGroup[] }, type: QuestionGroup['type'], where: (g: QuestionGroup) => boolean = () => true): QuestionGroup {
  const group = set.groups.find((g) => g.type === type && where(g));
  if (!group) throw new Error(`fixture: no ${type}`);
  return group;
}
const first = (group: QuestionGroup) => {
  const item = [...group.items].sort((a, b) => a.n - b.n)[0];
  if (!item) throw new Error('fixture: empty group');
  return item;
};

describe('every group', () => {
  it('has a header with the question range, the rubric and the word limit', () => {
    const plainSummary = (g: QuestionGroup) => g.type === 'summary-completion' && !g.options?.length && Boolean(g.wordLimit);
    const set = readingSet('ac-t01-p2', [plainSummary]);
    render(<Harness groups={set.groups} />);
    const opening = set.groups[0];
    const numbers = [...(opening?.items ?? [])].map((it) => it.n).sort((a, b) => a - b);
    expect(screen.getByRole('heading', { name: `Questions ${numbers[0]}-${numbers.at(-1)}` })).toBeTruthy();
    const summary = groupIn(set, 'summary-completion', plainSummary);
    expect(screen.getByText(summary.instructions)).toBeTruthy();
    expect(screen.getByText(summary.wordLimit ?? '')).toBeTruthy();
  });

  it('shifts displayed numbers by the offset while callbacks keep item numbers', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const group = groupIn(readingSet('ac-t02-p2', ['sentence-completion']), 'sentence-completion');
    const item = first(group);
    render(<Harness groups={[group]} offset={13} onChange={onChange} />);
    expect(screen.getByRole('heading', { name: new RegExp(`^Questions? ${item.n + 13}`) })).toBeTruthy();
    await user.type(screen.getByRole('textbox', { name: `Question ${item.n + 13}` }), 'x');
    expect(onChange).toHaveBeenLastCalledWith(item.n, 'x');
  });
});

describe('multiple choice', () => {
  const group = groupIn(readingSet('ac-t01-p3', ['multiple-choice']), 'multiple-choice');
  const item = first(group);

  it('answers and changes with radio cards', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness groups={[group]} onChange={onChange} />);
    const b = screen.getByRole('radio', { name: new RegExp(`^Question ${item.n}, option B`) });
    await user.click(b);
    expect(onChange).toHaveBeenLastCalledWith(item.n, 'B');
    expect((b as HTMLInputElement).checked).toBe(true);
    await user.click(screen.getByRole('radio', { name: new RegExp(`^Question ${item.n}, option D`) }));
    expect(onChange).toHaveBeenLastCalledWith(item.n, 'D');
    expect((b as HTMLInputElement).checked).toBe(false);
  });

  it('review: marks the pick, opens the explanation for a wrong answer and shows the evidence', async () => {
    const user = userEvent.setup();
    const onShowEvidence = vi.fn();
    const key = item.answer[0] ?? 'A';
    const wrong = key === 'A' ? 'B' : 'A';
    render(<Harness groups={[group]} mode="review" initial={{ [item.n]: wrong }} onShowEvidence={onShowEvidence} />);
    const explanation = screen.getByText(item.explanation);
    expect(explanation.closest('[hidden]')).toBeNull();
    expect(screen.getAllByText('Incorrect').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Answer').length).toBeGreaterThan(0); // the missed right option is tagged
    // Locked in review.
    expect((screen.getByRole('radio', { name: new RegExp(`^Question ${item.n}, option ${key}`) }) as HTMLInputElement).disabled).toBe(true);
    const show = screen.getAllByRole('button', { name: 'Show in text' })[0];
    if (!show) throw new Error('no evidence button');
    await user.click(show);
    expect(onShowEvidence).toHaveBeenCalledWith(item.evidence, item.n);
  });

  it('review: a right answer keeps its explanation folded until asked', async () => {
    const user = userEvent.setup();
    render(<Harness groups={[group]} mode="review" initial={{ [item.n]: item.answer[0] ?? '' }} />);
    expect(screen.getByText(item.explanation).closest('[hidden]')).not.toBeNull();
    await user.click(screen.getAllByRole('button', { name: new RegExp(`Explanation for question ${item.n}$`) })[0] as HTMLElement);
    expect(screen.getByText(item.explanation).closest('[hidden]')).toBeNull();
  });
});

describe('multiple select', () => {
  const group = groupIn(listeningSet('ls-t02-p3', ['multiple-select']), 'multiple-select');
  const [a, b] = [...group.items].sort((x, y) => x.n - y.n);

  it('stores the chosen letters in ascending order across the item slots', async () => {
    const user = userEvent.setup();
    let latest: Answers = {};
    render(<Harness groups={[group]} onAnswers={(ans) => (latest = ans)} />);
    const box = (letter: string) => screen.getByRole('checkbox', { name: new RegExp(`option ${letter}:`) });
    await user.click(box('D'));
    expect(latest).toEqual({ [a?.n ?? 0]: 'D' });
    await user.click(box('B'));
    expect(latest).toEqual({ [a?.n ?? 0]: 'B', [b?.n ?? 0]: 'D' });
    expect(screen.getByText('2 of 2 chosen')).toBeTruthy();
  });

  it('is limited to the number of items and says why', async () => {
    const user = userEvent.setup();
    let latest: Answers = {};
    render(<Harness groups={[group]} initial={{ [a?.n ?? 0]: 'A', [b?.n ?? 0]: 'C' }} onAnswers={(ans) => (latest = ans)} />);
    await user.click(screen.getByRole('checkbox', { name: /option E:/ }));
    expect(latest).toEqual({ [a?.n ?? 0]: 'A', [b?.n ?? 0]: 'C' });
    expect(screen.getByRole('status').textContent).toMatch(/Untick one/);
    await user.click(screen.getByRole('checkbox', { name: /option A:/ }));
    expect(latest).toEqual({ [a?.n ?? 0]: 'C' });
  });

  it('review: one right and one wrong letter', () => {
    render(<Harness groups={[group]} mode="review" initial={{ [a?.n ?? 0]: 'A', [b?.n ?? 0]: 'B' }} />);
    // One mark earned (B), one missed (D), and A was a wrong pick.
    expect(screen.getAllByText('Correct').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Incorrect').length).toBeGreaterThan(0);
    expect(screen.getByText('Answer')).toBeTruthy();
  });
});

describe('true / false / not given and yes / no / not given', () => {
  it('a three-way switch per statement, with arrow keys', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const group = groupIn(readingSet('ac-t01-p1', ['true-false-not-given']), 'true-false-not-given');
    const item = first(group);
    render(<Harness groups={[group]} onChange={onChange} />);
    const control = screen.getByRole('radiogroup', { name: `Question ${item.n}` });
    await user.click(within(control).getByRole('radio', { name: 'Not given' }));
    expect(onChange).toHaveBeenLastCalledWith(item.n, 'NOT GIVEN');
    expect(within(control).getByRole('radio', { name: 'Not given' }).getAttribute('aria-checked')).toBe('true');
    await user.keyboard('{ArrowLeft}');
    expect(onChange).toHaveBeenLastCalledWith(item.n, 'FALSE');
  });

  it('yes / no labels, and review shows the right one', () => {
    const group = groupIn(readingSet('ac-t01-p2', ['yes-no-not-given']), 'yes-no-not-given');
    const item = first(group);
    const key = item.answer[0] ?? 'YES';
    const wrong = key === 'YES' ? 'NO' : 'YES';
    render(<Harness groups={[group]} mode="review" initial={{ [item.n]: wrong }} />);
    const control = screen.getByRole('radiogroup', { name: `Question ${item.n}` });
    expect(within(control).getAllByRole('radio').map((r) => r.textContent?.replace(' (correct answer)', ''))).toEqual(['Yes', 'No', 'Not given']);
    expect(within(control).getByRole('radio', { name: /correct answer/ }).textContent).toContain(key === 'NOT GIVEN' ? 'Not given' : key === 'YES' ? 'Yes' : 'No');
  });
});

describe('matching', () => {
  it('headings: the list once, a picker per paragraph, used headings greyed and moved', async () => {
    const user = userEvent.setup();
    let latest: Answers = {};
    const group = groupIn(readingSet('ac-t01-p2', ['matching-headings']), 'matching-headings');
    const [q1, q2] = [...group.items].sort((a, b) => a.n - b.n);
    if (!q1 || !q2) throw new Error('fixture');
    render(<Harness groups={[group]} onAnswers={(ans) => (latest = ans)} />);
    expect(screen.getByRole('region', { name: group.optionsTitle ?? '' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: new RegExp(`^Question ${q1.n}: no answer yet`) }));
    await user.click(within(screen.getByRole('listbox')).getByRole('option', { name: /^iv/ }));
    expect(latest[q1.n]).toBe('iv');
    expect(screen.queryByRole('listbox')).toBeNull();

    await user.click(screen.getByRole('button', { name: new RegExp(`^Question ${q2.n}: no answer yet`) }));
    const used = within(screen.getByRole('listbox')).getByRole('option', { name: /^iv/ });
    expect(used.textContent).toMatch(`Used in question ${q1.n}`);
    await user.click(used);
    expect(latest[q2.n]).toBe('iv');
    expect(latest[q1.n]).toBeUndefined();
  });

  it('the picker works from the keyboard and Escape closes it', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const group = groupIn(readingSet('ac-t02-p2', ['matching-features']), 'matching-features');
    const item = first(group);
    render(<Harness groups={[group]} onChange={onChange} />);
    const trigger = screen.getByRole('button', { name: new RegExp(`^Question ${item.n}:`) });
    trigger.focus();
    await user.keyboard('{ArrowDown}');
    const list = await screen.findByRole('listbox');
    expect(document.activeElement?.getAttribute('role')).toBe('option');
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(item.n, group.options?.[1]?.key);
    expect(list.isConnected).toBe(false);
    trigger.focus();
    await user.keyboard('{ArrowDown}');
    await screen.findByRole('listbox');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('options that may be reused are never greyed', async () => {
    const user = userEvent.setup();
    const group = groupIn(readingSet('gt-t01-s1', [(g) => g.type === 'matching-features' && g.allowReuse === true]), 'matching-features', (g) => g.allowReuse === true);
    const [q1, q2] = [...group.items].sort((a, b) => a.n - b.n);
    if (!q1 || !q2) throw new Error('fixture');
    render(<Harness groups={[group]} initial={{ [q1.n]: 'A' }} />);
    expect(screen.getByText('You may use any option more than once.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: new RegExp(`^Question ${q2.n}:`) }));
    expect(within(screen.getByRole('listbox')).getByRole('option', { name: /^A/ }).textContent).not.toMatch(/Used in/);
  });

  it.each([
    ['matching-sentence-endings', () => readingSet('ac-t01-p3', ['matching-sentence-endings'])],
    ['matching-information', () => readingSet('ac-t02-p2', ['matching-information'])],
    ['matching', () => listeningSet('ls-t01-p3', ['matching'])],
  ] as const)('%s renders a picker per item and review markers', (type, load) => {
    const group = groupIn(load(), type);
    const item = first(group);
    const { unmount } = render(<Harness groups={[group]} />);
    expect(screen.getAllByRole('button', { name: /^Question \d+: no answer yet/ })).toHaveLength(group.items.length);
    unmount();
    render(<Harness groups={[group]} mode="review" initial={{ [item.n]: item.answer[0] ?? '' }} />);
    expect(screen.getAllByText('Correct').length).toBeGreaterThan(0);
    expect(screen.getAllByText('No answer').length).toBe(group.items.length - 1);
  });
});

describe('completion types', () => {
  it('sentence completion: an inline input in place of ____, Enter moves on', async () => {
    const user = userEvent.setup();
    const group = groupIn(readingSet('ac-t02-p2', ['sentence-completion']), 'sentence-completion');
    const [q1, q2] = [...group.items].sort((a, b) => a.n - b.n);
    if (!q1 || !q2) throw new Error('fixture');
    render(<Harness groups={[group]} />);
    const input = screen.getByRole('textbox', { name: `Question ${q1.n}` }) as HTMLInputElement;
    expect(input.getAttribute('autocapitalize')).toBe('off');
    expect(input.getAttribute('spellcheck')).toBe('false');
    expect(input.style.width).toMatch(/ch$/);
    const before = (q1.prompt ?? '').split(/_{2,}/)[0]?.trim() ?? '';
    expect(input.closest('p')?.textContent).toContain(before);
    await user.type(input, 'answer{Enter}');
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: `Question ${q2.n}` }));
    await user.keyboard('{Shift>}{Tab}{/Shift}');
    expect(document.activeElement).toBe(input);
  });

  it('summary completion: inputs at the [[n]] gaps; review shows the key inline', () => {
    const group = groupIn(readingSet('ac-t01-p2', [(g) => g.type === 'summary-completion' && !g.options?.length]), 'summary-completion', (g) => !g.options?.length);
    const item = first(group);
    const { unmount } = render(<Harness groups={[group]} />);
    expect(screen.getAllByRole('textbox')).toHaveLength(group.items.length);
    unmount();
    render(<Harness groups={[group]} mode="review" initial={{ [item.n]: 'wrong word' }} />);
    expect((screen.getByRole('textbox', { name: `Question ${item.n}` }) as HTMLInputElement).readOnly).toBe(true);
    expect(screen.getAllByText(item.answer[0] ?? '').length).toBeGreaterThan(0);
    expect(screen.getByText(item.explanation).closest('[hidden]')).toBeNull();
  });

  it('summary with a word bank: inline pickers storing the option key', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const group = groupIn(readingSet('ac-t02-p3', [(g) => g.type === 'summary-completion' && (g.options?.length ?? 0) > 0]), 'summary-completion', (g) => (g.options?.length ?? 0) > 0);
    const item = first(group);
    render(<Harness groups={[group]} onChange={onChange} />);
    expect(screen.queryAllByRole('textbox')).toHaveLength(0);
    expect(screen.getByRole('region', { name: group.optionsTitle ?? 'Word bank' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: new RegExp(`^Question ${item.n}:`) }));
    const option = group.options?.[2];
    await user.click(within(screen.getByRole('listbox')).getByRole('option', { name: new RegExp(`^${option?.key}`) }));
    expect(onChange).toHaveBeenLastCalledWith(item.n, option?.key);
    expect(screen.getByRole('button', { name: new RegExp(`^Question ${item.n}: ${option?.key}, ${option?.text}`) })).toBeTruthy();
  });

  it('table completion: inputs inside the table cells', async () => {
    const user = userEvent.setup();
    const group = groupIn(readingSet('ac-t01-p1', ['table-completion']), 'table-completion');
    const item = first(group);
    render(<Harness groups={[group]} />);
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('columnheader').length).toBeGreaterThanOrEqual(2);
    const input = within(table).getByRole('textbox', { name: `Question ${item.n}` });
    await user.type(input, 'graphite');
    expect((input as HTMLInputElement).value).toBe('graphite');
  });

  it('flow chart: lettered steps with gaps, so step labels never look like question numbers', () => {
    const group = groupIn(readingSet('ac-t02-p1', ['flow-chart-completion']), 'flow-chart-completion');
    render(<Harness groups={[group]} />);
    const steps = screen.getAllByRole('listitem');
    expect(steps.length).toBe(group.body?.kind === 'flow' ? group.body.steps.length : 0);
    expect(screen.getAllByText(/^Step [A-Z]:/).length).toBe(steps.length);
    expect(screen.getAllByRole('textbox')).toHaveLength(group.items.length);
  });

  it('form completion: field labels beside their gaps', async () => {
    const user = userEvent.setup();
    const group = groupIn(listeningSet('ls-t01-p1', ['form-completion']), 'form-completion');
    render(<Harness groups={[group]} />);
    expect(screen.getByText('Day of class')).toBeTruthy();
    expect(screen.getByText('Surname')).toBeTruthy();
    await user.type(screen.getByRole('textbox', { name: 'Question 5' }), 'Deverell');
    expect((screen.getByRole('textbox', { name: 'Question 5' }) as HTMLInputElement).value).toBe('Deverell');
  });

  it('warns gently when an answer is over the word limit', async () => {
    const user = userEvent.setup();
    const group = groupIn(listeningSet('ls-t01-p1', ['form-completion']), 'form-completion');
    render(<Harness groups={[group]} />);
    await user.type(screen.getByRole('textbox', { name: 'Question 9' }), 'a big blue apron');
    expect(screen.getByText('This answer is over the word limit.')).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Question 9' }).getAttribute('aria-invalid')).toBe('true');
  });

  it('diagram labelling (inline fixture) sits in a drafting frame', () => {
    const group = groupIn(DIAGRAM_SET, 'diagram-labelling');
    const { container } = render(<Harness groups={[group]} />);
    expect(container.querySelector('figure.q-blueprint')).not.toBeNull();
    expect(screen.getAllByRole('textbox')).toHaveLength(group.items.length);
  });

  it('short answer: a question and an input; Tab moves to the next question', async () => {
    const user = userEvent.setup();
    const group = groupIn(readingSet('ac-t02-p1', ['short-answer']), 'short-answer');
    const [q1, q2] = [...group.items].sort((a, b) => a.n - b.n);
    if (!q1 || !q2) throw new Error('fixture');
    render(<Harness groups={[group]} />);
    expect(screen.getByText(q1.prompt ?? '')).toBeTruthy();
    screen.getByRole('textbox', { name: `Question ${q1.n}` }).focus();
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: `Question ${q2.n}` }));
  });

  it('review: Tab is not taken over, so it reaches the explanation between two gaps', async () => {
    const user = userEvent.setup();
    const group = groupIn(readingSet('ac-t02-p1', ['short-answer']), 'short-answer');
    const [q1, q2] = [...group.items].sort((a, b) => a.n - b.n);
    if (!q1 || !q2) throw new Error('fixture');
    render(<Harness groups={[group]} mode="review" initial={{ [q1.n]: 'wrong answer' }} />);
    screen.getByRole('textbox', { name: `Question ${q1.n}` }).focus();
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: `Explanation for question ${q1.n}` }));
    expect(document.activeElement).not.toBe(screen.getByRole('textbox', { name: `Question ${q2.n}` }));
  });

  it('review lists "also accepted" variants for typed answers', () => {
    const group = groupIn(listeningSet('ls-t01-p1', ['form-completion']), 'form-completion');
    render(<Harness groups={[group]} mode="review" initial={{ 7: 'ninety' }} />);
    expect(screen.getAllByText(/Also accepted:/).length).toBeGreaterThan(0);
  });
});

describe('map labelling', () => {
  const group = groupIn(listeningSet('ls-t01-p2', ['map-labelling']), 'map-labelling');
  const items = [...group.items].sort((a, b) => a.n - b.n);

  it('tapping a letter on the map answers the current place and moves on', async () => {
    const user = userEvent.setup();
    let latest: Answers = {};
    render(<Harness groups={[group]} onAnswers={(ans) => (latest = ans)} />);
    const [q1, q2] = items;
    if (!q1 || !q2) throw new Error('fixture');
    await user.click(screen.getByRole('button', { name: 'Position C' }));
    expect(latest[q1.n]).toBe('C');
    await user.click(screen.getByRole('button', { name: 'Position A' }));
    expect(latest[q2.n]).toBe('A');
    // Choosing a place first, then a letter.
    const q4 = items[3];
    if (!q4) throw new Error('fixture');
    await user.click(screen.getByRole('button', { name: new RegExp(`^Question ${q4.n}:`) }));
    await user.click(within(screen.getByRole('listbox')).getByRole('option', { name: /^F/ }));
    expect(latest[q4.n]).toBe('F');
  });

  it('a letter names one place: giving it to another place moves it', async () => {
    const user = userEvent.setup();
    let latest: Answers = {};
    const [q1, q2] = items;
    if (!q1 || !q2) throw new Error('fixture');
    render(<Harness groups={[group]} onAnswers={(ans) => (latest = ans)} />);
    await user.click(screen.getByRole('button', { name: 'Position C' }));
    expect(latest[q1.n]).toBe('C');
    await user.click(screen.getByRole('button', { name: new RegExp(`^Question ${q2.n}:`) }));
    const taken = within(screen.getByRole('listbox')).getByRole('option', { name: /^C/ });
    expect(taken.textContent).toContain(`Q${q1.n}`);
    await user.click(taken);
    expect(latest[q2.n]).toBe('C');
    expect(latest[q1.n]).toBeUndefined();
  });

  it('review reveals the places on the map and marks each item', () => {
    const answers = Object.fromEntries(items.map((it, i) => [it.n, i === 0 ? 'H' : (it.answer[0] ?? '')]));
    render(<Harness groups={[group]} mode="review" initial={answers} />);
    expect(screen.queryByRole('button', { name: /^Position/ })).toBeNull();
    // Each item is marked twice: on its letter tile and in its review panel.
    expect(screen.getAllByText('Incorrect')).toHaveLength(2);
    expect(screen.getAllByText('Correct')).toHaveLength((items.length - 1) * 2);
    const second = items[1];
    if (second?.prompt) expect(screen.getAllByText(second.prompt).length).toBeGreaterThanOrEqual(2);
  });
});

describe('focus and the current question', () => {
  it('reports the question that gains focus', async () => {
    const user = userEvent.setup();
    const onActive = vi.fn();
    const group = groupIn(readingSet('ac-t02-p2', ['sentence-completion']), 'sentence-completion');
    const item = first(group);
    render(<Harness groups={[group]} onActiveQuestion={onActive} />);
    await user.click(screen.getByRole('textbox', { name: `Question ${item.n}` }));
    expect(onActive).toHaveBeenLastCalledWith(item.n);
  });

  it('a controlled activeQuestion moves focus to that question', async () => {
    const user = userEvent.setup();
    const set = readingSet('ac-t01-p1', ['true-false-not-given', 'table-completion']);
    render(<ControlledHarness groups={set.groups} start={7} />);
    await user.click(screen.getByRole('button', { name: 'next question' }));
    expect(screen.getByTestId('active').textContent).toBe('8');
    const focused = document.activeElement as HTMLElement | null;
    expect(focused?.closest('[data-q="8"]') ?? (focused?.getAttribute('aria-label') === 'Question 8' ? focused : null)).not.toBeNull();
    // Same question again (the learner wandered off): a new jump key brings focus back.
    screen.getByRole('button', { name: 'jump again' }).focus();
    await user.click(screen.getByRole('button', { name: 'jump again' }));
    expect((document.activeElement as HTMLElement | null)?.closest('[data-q="8"]')).not.toBeNull();
  });

  it('disabled locks every input', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const set = readingSet('ac-t01-p1', ['true-false-not-given', 'table-completion']);
    render(<Harness groups={set.groups} disabled onChange={onChange} />);
    const radio = screen.getAllByRole('radio')[0];
    if (radio) await user.click(radio);
    const box = screen.getAllByRole('textbox')[0];
    if (box) {
      fireEvent.change(box, { target: { value: 'typed' } });
      expect((box as HTMLInputElement).readOnly).toBe(true);
    }
    expect(onChange).not.toHaveBeenCalled();
  });

  it('skips a group with no questions instead of drawing "Questions Infinity"', () => {
    const set = readingSet('ac-t01-p1', ['true-false-not-given', 'table-completion']);
    const real = set.groups[0];
    if (!real) throw new Error('fixture');
    const { container } = render(<Harness groups={[{ ...real, id: 'empty', items: [] }, real]} />);
    expect(container.querySelectorAll('section[data-group]')).toHaveLength(1);
    expect(container.textContent).not.toMatch(/Infinity|NaN/);
  });

  it('review computes the result itself when none is passed', () => {
    const set = readingSet('ac-t01-p1', ['true-false-not-given', 'table-completion']);
    act(() => {
      render(<Harness groups={set.groups} mode="review" initial={{}} />);
    });
    expect(screen.getAllByText('No answer')).toHaveLength(13);
  });
});
