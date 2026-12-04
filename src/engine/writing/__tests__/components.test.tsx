import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ChartSpec } from '@/content';
import { resetAll, useProgress } from '@/store';
import { Toaster } from '@/ui';
import { analyzeWriting } from '../analyze';
import { CompareWithModel, compareInsights } from '../CompareWithModel';
import { ModelAnswer } from '../ModelAnswer';
import { PromptCard } from '../PromptCard';
import { SelfAssess } from '../SelfAssess';
import { WritingEditor, type WritingEditorProps } from '../WritingEditor';
import { WritingFeedback } from '../WritingFeedback';

beforeEach(() => resetAll());
afterEach(cleanup);

const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');

function Harness({ initial = '', spy, ...rest }: Partial<WritingEditorProps> & { initial?: string; spy?: (t: string) => void }) {
  const [text, setText] = useState(initial);
  return (
    <WritingEditor
      minWords={150}
      {...rest}
      value={text}
      onChange={(t) => {
        setText(t);
        spy?.(t);
      }}
    />
  );
}

const box = () => screen.getByRole('textbox', { name: 'Your answer' }) as HTMLTextAreaElement;

describe('WritingEditor', () => {
  it('counts words and paragraphs and fills the ring towards the minimum', () => {
    render(<Harness />);
    fireEvent.change(box(), { target: { value: 'One two three.\n\nFour five.' } });
    expect(screen.getByRole('progressbar', { name: '5 of 150 words' })).toBeTruthy();
    expect(screen.getByText(/2 paragraphs/)).toBeTruthy();
    expect(screen.getByText(/145 to go/)).toBeTruthy();
  });

  it('turns good once the minimum is reached', () => {
    render(<Harness initial={words(151)} />);
    expect(screen.getByText(/Minimum reached/)).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: '151 of 150 words' })).toBeTruthy();
  });

  it('switches spellcheck, autocorrect and autocapitalise off in exam mode', () => {
    render(<Harness examMode />);
    expect(box().getAttribute('spellcheck')).toBe('false');
    expect(box().getAttribute('autocorrect')).toBe('off');
    expect(box().getAttribute('autocapitalize')).toBe('off');
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.getByText(/No spellcheck/)).toBeTruthy();
  });

  it('lets practice mode turn spellcheck on', () => {
    render(<Harness />);
    expect(box().getAttribute('spellcheck')).toBe('false');
    fireEvent.click(screen.getByRole('switch', { name: /Spellcheck/ }));
    expect(box().getAttribute('spellcheck')).toBe('true');
  });

  it('restores a saved draft on mount and autosaves later changes', async () => {
    useProgress.getState().saveDraft('writing/test-1', 'An earlier draft of my essay.');
    const spy = vi.fn();
    render(<Harness storageKey="writing/test-1" spy={spy} />);
    expect(spy).toHaveBeenCalledWith('An earlier draft of my essay.');
    expect(box().value).toBe('An earlier draft of my essay.');
    expect(screen.getByText('Draft restored')).toBeTruthy();
    fireEvent.change(box(), { target: { value: 'A better draft.' } });
    await waitFor(() => expect(useProgress.getState().drafts['writing/test-1']?.text).toBe('A better draft.'), { timeout: 2000 });
    expect(screen.getByText('Saved')).toBeTruthy();
  });

  it('does not wipe a saved draft when it mounts empty without one', async () => {
    render(<Harness storageKey="writing/test-2" />);
    await new Promise((r) => setTimeout(r, 900));
    expect(useProgress.getState().drafts['writing/test-2']).toBeUndefined();
  });

  it('asks before clearing, then empties the box and the draft', async () => {
    useProgress.getState().saveDraft('writing/test-3', 'Text to remove.');
    render(
      <>
        <Toaster />
        <Harness storageKey="writing/test-3" />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Clear text' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Clear' }));
    await waitFor(() => expect(box().value).toBe(''));
    await waitFor(() => expect(useProgress.getState().drafts['writing/test-3']).toBeUndefined(), { timeout: 2000 });
  });

  it('shows a countdown that starts when the learner begins typing', () => {
    render(<Harness targetMinutes={20} />);
    expect(screen.getByRole('timer').getAttribute('aria-label')).toMatch(/20 minutes/);
    expect(screen.getByRole('button', { name: /Start timer/ })).toBeTruthy();
    fireEvent.change(box(), { target: { value: 'First words' } });
    expect(screen.getByRole('button', { name: /Pause/ })).toBeTruthy();
  });

  it('resets the countdown when the task length changes', () => {
    const { rerender } = render(<WritingEditor value="" onChange={() => {}} minWords={150} targetMinutes={20} />);
    expect(screen.getByRole('timer').getAttribute('aria-label')).toMatch(/20 minutes/);
    rerender(<WritingEditor value="" onChange={() => {}} minWords={250} targetMinutes={40} />);
    expect(screen.getByRole('timer').getAttribute('aria-label')).toMatch(/40 minutes/);
  });

  it('announces milestones, not every keystroke', () => {
    const { container } = render(<Harness minWords={5} />);
    const live = () => [...container.querySelectorAll('[aria-live]')];
    // Only one quiet live region: the word counter itself is not live.
    expect(live()).toHaveLength(1);
    fireEvent.change(box(), { target: { value: 'One two three' } });
    expect(live()[0]?.textContent).toBe('');
    fireEvent.change(box(), { target: { value: 'One two three four five six' } });
    expect(live()[0]?.textContent).toBe('Minimum reached: 6 words.');
  });

  it('copes with a missing or zero minimum', () => {
    render(<Harness minWords={0} initial="Some words here" />);
    expect(screen.getByRole('progressbar', { name: '3 of 1 words' })).toBeTruthy();
    expect(screen.queryByText(/NaN|Infinity/)).toBeNull();
  });
});

describe('WritingFeedback', () => {
  const letter =
    "Dear Sir or Madam,\n\nMy name is Karim and I am your customer. I am writing because I am very angry about your service. I bought a sofa and a table from your shop last month and I paid all the money.\n\nThe delivery didn't come for two weeks! When the furnitures arrived, the table had a big scratch and one leg of the sofa was broken. The men left it and went away.\n\nI want a new sofa or my money back as soon as possible.\n\nBest wishes,\nKarim";

  it('shows numbers, suggestions, strengths and one checklist per criterion', () => {
    render(<WritingFeedback analysis={analyzeWriting(letter, 'letter')} />);
    expect(screen.getByRole('heading', { name: 'Your writing checks' })).toBeTruthy();
    expect(screen.getByText('Match your sign-off to the greeting')).toBeTruthy();
    for (const name of ['Task Achievement', 'Coherence and Cohesion', 'Lexical Resource', 'Grammatical Range and Accuracy']) {
      expect(screen.getByRole('region', { name })).toBeTruthy();
    }
    expect(screen.getByText('furnitures → furniture')).toBeTruthy();
    expect(screen.getByText(/not a band/)).toBeTruthy();
  });

  it('asks for more text before showing checks', () => {
    render(<WritingFeedback analysis={analyzeWriting('A short start.', 'task2')} />);
    expect(screen.getByRole('heading', { name: 'Keep writing' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Your writing checks' })).toBeNull();
  });
});

describe('ModelAnswer', () => {
  const text = 'Para one has a nice phrase here.\n\nPara two has a ‘good’ bit in it, and more words follow.';
  const highlights = [
    { phrase: 'nice phrase', why: 'Because it is precise.' },
    { phrase: "a 'good' bit", why: 'Too vague.', tone: 'weakness' as const, fix: 'a precise detail' },
    { phrase: 'not in the text', why: 'Kept as a note.' },
  ];

  it('numbers paragraphs and opens a note when a highlight is tapped', async () => {
    render(<ModelAnswer text={text} highlights={highlights} band={8} vocabulary={[{ term: 'precise', meaning: 'Exact.' }]} />);
    expect(screen.getByText('Paragraph 1.', { exact: false })).toBeTruthy();
    const first = screen.getByRole('button', { name: /Note 1: Why it works/ });
    expect(first.getAttribute('aria-expanded')).toBe('false');
    // aria-controls only points at a note that is in the document.
    expect(first.getAttribute('aria-controls')).toBeNull();
    fireEvent.click(first);
    expect(first.getAttribute('aria-expanded')).toBe('true');
    expect(await screen.findByText('Because it is precise.')).toBeTruthy();
    const controls = first.getAttribute('aria-controls');
    expect(controls && document.getElementById(controls)).toBeTruthy();
    const second = screen.getByRole('button', { name: /Note 2: Needs work/ });
    fireEvent.keyDown(second, { key: 'Enter' });
    expect(await screen.findByText('a precise detail')).toBeTruthy();
    // A phrase that is not in the text still shows its note under the answer.
    expect(screen.getByText('Kept as a note.')).toBeTruthy();
    expect(screen.getByText('precise', { selector: 'dt' })).toBeTruthy();
    expect(screen.getByText(/108|\d+ words/)).toBeTruthy();
  });

  it('hides the highlights on request', () => {
    render(<ModelAnswer text={text} highlights={highlights} />);
    expect(screen.getAllByRole('button', { name: /Note \d/ })).toHaveLength(2);
    fireEvent.click(screen.getByRole('switch', { name: /Highlights/ }));
    expect(screen.queryAllByRole('button', { name: /Note \d/ })).toHaveLength(0);
    expect(screen.getByText(/nice phrase here/)).toBeTruthy();
  });

  it('still shows the notes when none of the phrases is found', () => {
    render(<ModelAnswer text={text} highlights={[{ phrase: 'absent words', why: 'A note without a home.' }]} />);
    expect(screen.queryAllByRole('button', { name: /Note \d/ })).toHaveLength(0);
    expect(screen.getByText('A note without a home.')).toBeTruthy();
  });

  it('closes a note with Escape or its button and hands focus back to the highlight', async () => {
    render(<ModelAnswer text={text} highlights={highlights} />);
    const mark = screen.getByRole('button', { name: /Note 1/ });
    fireEvent.click(mark);
    expect(await screen.findByText('Because it is precise.')).toBeTruthy();
    fireEvent.keyDown(mark, { key: 'Escape' });
    expect(mark.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(mark);
    fireEvent.click(await screen.findByRole('button', { name: 'Close note' }));
    expect(mark.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(mark);
  });
});

describe('PromptCard', () => {
  it('lays out a letter task with its three bullet points and opening line', () => {
    render(
      <PromptCard
        task="letter"
        item={{ title: 'A late delivery', situation: 'Your sofa arrived late.', task: 'Write a letter to the shop. In your letter:', bullets: ['say what you ordered', 'describe the problem', 'say what you want'], salutation: 'Dear Sir or Madam,', tone: 'formal' }}
      />,
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByText('Dear Sir or Madam,')).toBeTruthy();
    expect(screen.getByText('Formal letter')).toBeTruthy();
    expect(screen.getByText('20 minutes')).toBeTruthy();
  });

  it('keeps line breaks and bullets in a plain prompt without repeating the rubric', () => {
    const prompt = 'Write a letter to the manager. In your letter\n\n- give details\n- describe the problem\n- say what you want\n\nWrite at least 150 words.';
    render(<PromptCard task="letter" prompt={prompt} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getAllByText('Write at least 150 words.')).toHaveLength(1);
  });

  it('adds the standard Task 2 rubric lines only when they are missing', () => {
    render(<PromptCard task="task2" item={{ title: 'Exams', prompt: 'Some say exams should go.\n\nTo what extent do you agree or disagree?', essayType: 'opinion' }} />);
    expect(screen.getByText(/Give reasons for your answer/)).toBeTruthy();
    expect(screen.getByText('Write at least 250 words.')).toBeTruthy();
    expect(screen.getByText('Opinion')).toBeTruthy();
    expect(screen.getByText('To what extent do you agree or disagree?')).toBeTruthy();
  });

  it('draws the Task 1 visual', () => {
    const spec: ChartSpec = { kind: 'bar', title: 'Car ownership', unit: '%', categories: ['Ashby', 'Brill'], series: [{ name: '2000', values: [41, 22] }, { name: '2020', values: [63, 40] }] };
    const { container } = render(<PromptCard task="task1" item={{ title: 'Cars', prompt: 'The chart below shows car ownership.\n\nSummarise the information.', visuals: [spec] }} />);
    expect(container.querySelector('[role="img"][aria-label]')).not.toBeNull();
    expect(screen.getAllByText('Car ownership').length).toBeGreaterThan(0);
  });
});

describe('SelfAssess', () => {
  const pick = async (band: number) => {
    const radio = await waitFor(() => {
      const el = document.querySelector<HTMLElement>(`[role="radio"][data-band="${band}"]`);
      if (!el) throw new Error('not yet');
      return el;
    });
    fireEvent.click(radio);
    expect(radio.getAttribute('aria-checked')).toBe('true');
  };

  it('walks through four criteria and reports the half-band average', async () => {
    const onResult = vi.fn();
    render(<SelfAssess kind="writing-task2" onResult={onResult} />);
    expect(screen.getByRole('heading', { name: 'Task Response' })).toBeTruthy();
    await pick(7);
    fireEvent.click(screen.getByRole('button', { name: /Next: Coherence/ }));
    await screen.findByRole('heading', { name: 'Coherence and Cohesion' });
    await pick(6);
    fireEvent.click(screen.getByRole('button', { name: /Next: Vocabulary/ }));
    await screen.findByRole('heading', { name: 'Lexical Resource' });
    await pick(6);
    fireEvent.click(screen.getByRole('button', { name: /Next: Grammar/ }));
    await screen.findByRole('heading', { name: 'Grammatical Range and Accuracy' });
    await pick(6);
    fireEvent.click(screen.getByRole('button', { name: 'See my band' }));
    await screen.findByText('Your estimated band');
    fireEvent.click(screen.getByRole('button', { name: 'Save my band' }));
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(onResult.mock.calls[0]?.[0]).toMatchObject({ kind: 'writing-task2', band: 6.5, criteria: { task: 7, coherence: 6, lexical: 6, grammar: 6 } });
    expect(screen.getByRole('button', { name: 'Saved' })).toBeTruthy();
  });

  it('nudges towards a lower band after an honest No', async () => {
    render(<SelfAssess kind="writing-task2" onResult={() => {}} />);
    await pick(8);
    const row = screen.getByRole('group', { name: /every part of the question/ });
    fireEvent.click(within(row).getByRole('button', { name: 'No' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Use band 5' }));
    expect(document.querySelector('[data-band="5"]')?.getAttribute('aria-checked')).toBe('true');
  });

  it('moves through the bands with arrow, Home and End keys', async () => {
    render(<SelfAssess kind="writing-task1" onResult={() => {}} />);
    const group = screen.getByRole('radiogroup');
    fireEvent.keyDown(group, { key: 'End' });
    expect(document.querySelector('[data-band="9"]')?.getAttribute('aria-checked')).toBe('true');
    fireEvent.keyDown(group, { key: 'ArrowUp' });
    expect(document.querySelector('[data-band="8"]')?.getAttribute('aria-checked')).toBe('true');
    fireEvent.keyDown(group, { key: 'Home' });
    expect(document.querySelector('[data-band="4"]')?.getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement?.getAttribute('data-band')).toBe('4');
  });

  it('starts afresh when the kind changes', async () => {
    const { rerender } = render(<SelfAssess kind="writing-task2" onResult={() => {}} />);
    await pick(7);
    rerender(<SelfAssess kind="speaking" onResult={() => {}} />);
    expect(await screen.findByRole('heading', { name: 'Fluency and Coherence' })).toBeTruthy();
    expect(document.querySelector('[role="radio"][aria-checked="true"]')).toBeNull();
  });

  it('starts from earlier bands and offers speaking criteria', async () => {
    render(<SelfAssess kind="speaking" initial={{ criteria: { fluency: 6, lexical: 7, grammar: 6, pronunciation: 7 } }} onResult={() => {}} />);
    expect(screen.getByRole('heading', { name: 'Fluency and Coherence' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Result 6\.5/ }));
    expect(await screen.findByText('Your estimated band')).toBeTruthy();
    // How to move up: fluency first (lowest, first in order), with band 7's descriptor and a tip; level 9 marks are left out.
    expect(screen.getByRole('heading', { name: 'How to move up' })).toBeTruthy();
    expect(screen.getByText(/Start with fluency, one of your lowest marks\. Reaching band 7 there would lift your estimate to 7\./)).toBeTruthy();
    expect(screen.getByText('Band 7 looks like this:')).toBeTruthy();
    expect(screen.getByText(/Practise the long turn until you can talk for the full two minutes/)).toBeTruthy();
  });
});

describe('CompareWithModel', () => {
  const para = (n: number) => words(n).replace(/word0/, 'Start') + '.';
  const yours = [para(40), para(90), para(80), para(30)].join('\n\n');
  const model = [para(50), para(80), para(80), para(70), para(40)].join('\n\n');

  it('shows both answers with their structure and the main differences', () => {
    render(<CompareWithModel yours={yours} model={model} modelBand={8} />);
    expect(screen.getByRole('heading', { name: 'What is different' })).toBeTruthy();
    expect(screen.getByText('The model uses 5 paragraphs; you used 4.')).toBeTruthy();
    expect(screen.getByText('240 words')).toBeTruthy();
    expect(screen.getByText('320 words')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Your answer' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Model answer' })).toBeTruthy();
  });

  it('asks for an answer first when yours is empty', () => {
    render(<CompareWithModel yours="" model={model} />);
    expect(screen.getByText('Nothing here yet')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'What is different' })).toBeNull();
  });

  it('describes differences in plain words', () => {
    const insights = compareInsights(analyzeWriting(yours, 'task2'), analyzeWriting(model, 'task2'));
    expect(insights[0]).toBe('The model is 80 words longer than yours.');
    expect(insights.length).toBeLessThanOrEqual(4);
    act(() => undefined);
  });
});
