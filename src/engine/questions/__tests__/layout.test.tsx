import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExamSplit, type SplitPane } from '../ExamSplit';
import { markSet } from '../mark';
import { PassageView } from '../PassageView';
import { QuestionNav } from '../QuestionNav';
import { useAnswers } from '../useAnswers';
import { keyAnswers, listeningSet, readingSet } from './content';

afterEach(cleanup);

describe('QuestionNav', () => {
  const set = readingSet('ac-t01-p1', ['true-false-not-given', 'table-completion']);

  it('shows answered, unanswered, flagged and current, and selects', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<QuestionNav groups={set.groups} answers={{ 1: 'TRUE', 3: 'FALSE' }} flagged={new Set([3])} active={2} onSelect={onSelect} />);
    expect(screen.getAllByRole('button')).toHaveLength(13);
    expect(screen.getByRole('button', { name: 'Question 1, answered' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Question 2, not answered' }).getAttribute('aria-current')).toBe('step');
    expect(screen.getByRole('button', { name: 'Question 3, answered, flagged' })).toBeTruthy();
    // The summary counts answered questions.
    expect(screen.getByText(/^answered/).closest('p')?.textContent).toMatch(/^2 \/ 13answered · 1 flagged$/);
    await user.click(screen.getByRole('button', { name: 'Question 5, not answered' }));
    expect(onSelect).toHaveBeenCalledWith(5);
  });

  it('leaves out groups with no questions', () => {
    const first = set.groups[0];
    if (!first) throw new Error('fixture');
    const { container } = render(<QuestionNav groups={[{ ...first, id: 'empty', items: [] }, ...set.groups]} answers={{}} onSelect={() => undefined} />);
    expect(screen.getAllByRole('button')).toHaveLength(13);
    // One hairline between the two real groups, none for the empty one.
    expect(container.querySelectorAll('li[aria-hidden="true"]')).toHaveLength(set.groups.length - 1);
  });

  it('accepts flags as an array or a record and applies the offset', () => {
    const { unmount } = render(<QuestionNav groups={set.groups} answers={{}} flagged={[4]} onSelect={() => undefined} offset={26} />);
    expect(screen.getByRole('button', { name: 'Question 30, not answered, flagged' })).toBeTruthy();
    unmount();
    render(<QuestionNav groups={set.groups} answers={{}} flagged={{ 4: true, 5: false }} onSelect={() => undefined} />);
    expect(screen.getByRole('button', { name: 'Question 4, not answered, flagged' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Question 5, not answered' })).toBeTruthy();
  });

  it('review: correct and wrong', () => {
    const answers = { ...keyAnswers(set.groups), 2: 'zzz' };
    const result = markSet(set.groups, answers);
    render(<QuestionNav groups={set.groups} answers={answers} result={result} onSelect={() => undefined} />);
    expect(screen.getByRole('button', { name: 'Question 1, correct' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Question 2, wrong' })).toBeTruthy();
    expect(screen.getByText('correct')).toBeTruthy();
  });

  it('is one tab stop, with arrow keys between numbers', async () => {
    const user = userEvent.setup();
    render(<QuestionNav groups={set.groups} answers={{}} active={4} onSelect={() => undefined} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons.filter((b) => b.tabIndex === 0)).toHaveLength(1);
    screen.getByRole('button', { name: /^Question 4,/ }).focus();
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement?.getAttribute('aria-label')).toMatch(/^Question 5,/);
    await user.keyboard('{Home}');
    expect(document.activeElement?.getAttribute('aria-label')).toMatch(/^Question 1,/);
  });
});

describe('PassageView', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('renders an academic passage with paragraph letters in serif type', () => {
    const set = readingSet('ac-t01-p2', ['matching-headings']);
    const { container } = render(<PassageView texts={set.texts} fontScale={1.2} />);
    expect(screen.getByRole('heading', { name: set.texts[0]?.title ?? '' })).toBeTruthy();
    const labels = set.texts[0]?.paragraphs.flatMap((p) => (p.label ? [p.label] : [])) ?? [];
    for (const label of labels) expect(screen.getByLabelText(`Paragraph ${label}`)).toBeTruthy();
    const passage = container.querySelector('.passage') as HTMLElement;
    expect(passage.style.fontSize).toBe(`${1.0625 * 1.2}rem`);
  });

  it('frames General Training documents by format', () => {
    const set = readingSet('gt-t01-s1');
    render(<PassageView texts={set.texts} />);
    for (const text of set.texts) {
      const region = screen.getByRole('region', { name: text.title ?? '' });
      if (text.format === 'advert') expect(within(region).getByText('Advert')).toBeTruthy();
      if (text.format === 'notice') expect(within(region).getByText('Notice')).toBeTruthy();
    }
    // Headings and bullets inside everyday documents keep their shape.
    const hasBullets = set.texts.some((t) => t.paragraphs.some((p) => p.style === 'bullet'));
    if (hasBullets) expect(screen.getAllByRole('listitem').length).toBeGreaterThan(0);
  });

  it('highlights a selection, and removes it when the same words are chosen again', async () => {
    const set = readingSet('ac-t01-p1', ['true-false-not-given', 'table-completion']);
    const { container } = render(<PassageView texts={set.texts} />);
    const para = container.querySelector<HTMLElement>('[data-para="0:0"]');
    const node = para?.firstChild;
    if (!para || !node) throw new Error('no paragraph text');
    const select = (from: number, to: number) => {
      const textNode = para.querySelector('mark')?.firstChild ?? para.firstChild;
      const range = document.createRange();
      range.setStart(textNode ?? node, from);
      range.setEnd(textNode ?? node, to);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    };
    select(0, 12);
    fireEvent.pointerUp(para);
    await act(() => new Promise((r) => setTimeout(r, 5)));
    fireEvent.click(screen.getByRole('button', { name: 'Highlight' }));
    const mark = container.querySelector('mark.q-mark');
    expect(mark?.textContent).toBe(para.textContent?.slice(0, 12).trim());
    expect(screen.getByRole('button', { name: 'Clear highlight' })).toBeTruthy();

    select(0, (mark?.textContent ?? '').length);
    fireEvent.pointerUp(para);
    await act(() => new Promise((r) => setTimeout(r, 5)));
    fireEvent.click(screen.getByRole('button', { name: 'Remove highlight' }));
    expect(container.querySelector('mark.q-mark')).toBeNull();
  });

  it('a touch selection (no pointerup on the passage) still offers Highlight once it settles', async () => {
    vi.useFakeTimers();
    try {
      const set = readingSet('ac-t01-p1', ['true-false-not-given', 'table-completion']);
      const { container } = render(<PassageView texts={set.texts} />);
      const para = container.querySelector<HTMLElement>('[data-para="0:2"]');
      const node = para?.firstChild;
      if (!para || !node) throw new Error('no paragraph text');
      const range = document.createRange();
      range.setStart(node, 0);
      range.setEnd(node, 15);
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(range);
      act(() => {
        document.dispatchEvent(new Event('selectionchange'));
      });
      expect(screen.queryByRole('button', { name: 'Highlight' })).toBeNull();
      act(() => {
        vi.advanceTimersByTime(300);
      });
      expect(screen.getByRole('button', { name: 'Highlight' })).toBeTruthy();
    } finally {
      window.getSelection()?.removeAllRanges();
      vi.useRealTimers();
    }
  });

  it('tapping a highlight offers to remove it, and Clear removes all', async () => {
    const set = readingSet('ac-t01-p1', ['true-false-not-given', 'table-completion']);
    const { container } = render(<PassageView texts={set.texts} />);
    const para = container.querySelector<HTMLElement>('[data-para="0:1"]');
    const node = para?.firstChild;
    if (!para || !node) throw new Error('no paragraph text');
    const range = document.createRange();
    range.setStart(node, 4);
    range.setEnd(node, 20);
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(range);
    fireEvent.pointerUp(para);
    await act(() => new Promise((r) => setTimeout(r, 5)));
    fireEvent.click(screen.getByRole('button', { name: 'Highlight' }));
    window.getSelection()?.removeAllRanges();
    const mark = container.querySelector('mark.q-mark');
    if (!mark) throw new Error('no mark');
    fireEvent.click(mark);
    expect(screen.getByRole('button', { name: 'Remove highlight' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear highlight' }));
    expect(container.querySelector('mark.q-mark')).toBeNull();
  });

  it('finds, scrolls to and flashes an evidence quote, and again on a new flash key', () => {
    const set = readingSet('ac-t01-p1', ['true-false-not-given', 'table-completion']);
    const evidence = set.groups.flatMap((g) => g.items).find((it) => it.evidence)?.evidence ?? '';
    const { container, rerender } = render(<PassageView texts={set.texts} highlightQuote={evidence.toUpperCase()} flashKey={1} />);
    const flash = container.querySelectorAll('[data-flash]');
    expect(flash.length).toBeGreaterThan(0);
    expect([...flash].map((el) => el.textContent).join('').toLowerCase()).toBe(evidence.toLowerCase());
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
    rerender(<PassageView texts={set.texts} highlightQuote={evidence.toUpperCase()} flashKey={2} />);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(2);
    rerender(<PassageView texts={set.texts} highlightQuote={null} flashKey={2} />);
    expect(container.querySelector('[data-flash]')).toBeNull();
  });

  it('works as a listening transcript without highlighting', () => {
    const set = listeningSet('ls-t01-p1');
    const texts = [{ title: 'Transcript', paragraphs: set.script.map((t) => ({ text: t.text })) }];
    render(<PassageView texts={texts} highlighting={false} highlightQuote={set.groups[0]?.items[0]?.evidence} />);
    expect(screen.queryByText('Select words to highlight them.')).toBeNull();
    expect(document.querySelector('[data-flash]')).not.toBeNull();
  });
});

describe('ExamSplit', () => {
  it('desktop: each pane is the containing block of its sr-only labels (they must not stretch the page)', () => {
    // Review mode is full of `.sr-only` (position: absolute) labels. Without a positioned pane they escape the scroll
    // pane, land at their static position far below the fold and add a long blank scroll to the whole document.
    render(<ExamSplit left={<p>Passage text</p>} right={<p>Question list</p>} leftLabel="Passage" rightLabel="Questions" />);
    for (const name of ['Passage', 'Questions']) {
      const pane = screen.getByRole('region', { name });
      expect(pane.className).toMatch(/\boverflow-y-auto\b/);
      expect(pane.className).toMatch(/\brelative\b/);
    }
  });

  it('desktop: two scrolling panes and a keyboard-resizable divider', async () => {
    const user = userEvent.setup();
    render(<ExamSplit left={<p>Passage text</p>} right={<p>Question list</p>} leftLabel="Passage" rightLabel="Questions" initialRatio={0.5} />);
    expect(screen.getByRole('region', { name: 'Passage' }).textContent).toBe('Passage text');
    expect(screen.getByRole('region', { name: 'Questions' }).textContent).toBe('Question list');
    const divider = screen.getByRole('separator');
    expect(divider.getAttribute('aria-valuenow')).toBe('50');
    divider.focus();
    await user.keyboard('{ArrowRight}');
    expect(divider.getAttribute('aria-valuenow')).toBe('54');
    await user.keyboard('{End}');
    expect(divider.getAttribute('aria-valuenow')).toBe('72');
    await user.keyboard('{Enter}');
    expect(divider.getAttribute('aria-valuenow')).toBe('50');
  });

  describe('phone', () => {
    const original = window.matchMedia;
    beforeEach(() => {
      window.matchMedia = ((query: string) => ({
        matches: query.includes('max-width: 1023.98px'),
        media: query,
        onchange: null,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
        dispatchEvent: () => false,
      })) as typeof window.matchMedia;
    });
    afterEach(() => {
      window.matchMedia = original;
    });

    it('switches between panes with a segmented control and keeps both mounted', async () => {
      const user = userEvent.setup();
      render(<ExamSplit left={<input aria-label="kept" defaultValue="draft" />} right={<p>Question list</p>} leftLabel="Passage" rightLabel="Questions" />);
      const passage = screen.getByRole('region', { name: 'Passage' });
      expect(passage.hidden).toBe(false);
      await user.click(screen.getByRole('radio', { name: 'Questions' }));
      expect(passage.hidden).toBe(true);
      await user.click(screen.getByRole('radio', { name: 'Passage' }));
      expect(passage.hidden).toBe(false);
      expect((screen.getByLabelText('kept') as HTMLInputElement).value).toBe('draft');
    });

    it('can be controlled, e.g. jumping to the passage from "Show in text"', async () => {
      const user = userEvent.setup();
      function Controlled() {
        const [pane, setPane] = useState<SplitPane>('right');
        return (
          <>
            <button type="button" onClick={() => setPane('left')}>
              show in text
            </button>
            <ExamSplit left={<p>Passage text</p>} right={<p>Question list</p>} leftLabel="Passage" rightLabel="Questions" pane={pane} onPaneChange={setPane} />
          </>
        );
      }
      render(<Controlled />);
      expect(screen.getByRole('radio', { name: 'Questions' }).getAttribute('aria-checked')).toBe('true');
      await user.click(screen.getByRole('button', { name: 'show in text' }));
      expect(screen.getByRole('radio', { name: 'Passage' }).getAttribute('aria-checked')).toBe('true');
    });
  });
});

describe('useAnswers', () => {
  it('drops cleared answers and copes with bursts of changes', async () => {
    const user = userEvent.setup();
    function Probe() {
      const { answers, setAnswer } = useAnswers({ 1: 'A' });
      return (
        <>
          <button
            type="button"
            onClick={() => {
              setAnswer(2, 'B');
              setAnswer(3, 'C');
              setAnswer(1, '');
            }}
          >
            burst
          </button>
          <output>{JSON.stringify(answers)}</output>
        </>
      );
    }
    render(<Probe />);
    await user.click(screen.getByRole('button', { name: 'burst' }));
    expect(screen.getByRole('status').textContent).toBe('{"2":"B","3":"C"}');
  });
});
