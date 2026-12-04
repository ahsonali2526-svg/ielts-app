/**
 * The type drill end to end in jsdom: the intro counts the learner's own mistakes, the runner re-asks them, right
 * answers clear them from the log, and mistakes that cannot be re-asked are counted instead of shown.
 */
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resetAll, useProgress, type MistakeEntry } from '@/store';
import { Toaster } from '@/ui';
import { DrillScreen } from './DrillScreen';

const NOW = Date.now();

function seed(list: Omit<MistakeEntry, 'at' | 'resolved'>[]) {
  useProgress.setState({ mistakes: list.map((m, i) => ({ ...m, at: NOW - i * 1000, resolved: false })) });
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Toaster />
      <Routes>
        <Route path="/progress/drill/:skill/:tag" element={<DrillScreen />} />
        <Route path="/progress" element={<p>Progress screen</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  resetAll();
  document.documentElement.dataset.motion = 'reduce';
});

afterEach(() => {
  cleanup();
  delete document.documentElement.dataset.motion;
});

const spelling = (id: string, word: string, definition: string) => ({
  key: `vocabulary/spelling#${id}`,
  kind: 'vocabulary' as const,
  refId: 'spelling',
  title: 'Spelling bee',
  tag: 'spelling',
  prompt: definition,
  given: 'wrong',
  expected: word,
  explanation: `The right spelling is “${word}”.`,
});

describe('DrillScreen', () => {
  it('re-asks open mistakes of one type and clears the ones answered right', async () => {
    const user = userEvent.setup();
    seed([spelling('a', 'necessary', 'Needed; essential to have'), spelling('b', 'separate', 'Apart from each other'), { ...spelling('c', 'rhythm', 'A regular repeated pattern'), tag: 'meaning' }]);
    renderAt('/progress/drill/vocabulary/spelling');

    const start = await screen.findByRole('button', { name: /Start the drill \(2 questions\)/ });
    expect(screen.getByRole('heading', { level: 1, name: 'Spelling' })).toBeTruthy();
    await user.click(start);

    for (const [word, definition] of [['necessary', 'Needed; essential to have'], ['separate', 'Apart from each other']] as const) {
      await screen.findByText(definition, { exact: false });
      const field = screen.getByRole('textbox', { name: 'Your answer for the gap' });
      await user.type(field, word);
      await user.click(screen.getByRole('button', { name: 'Check' }));
      await user.click(await screen.findByRole('button', { name: /Continue|See results/ }));
    }

    expect(await screen.findByRole('heading', { name: 'Every mistake cleared!' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Cleared from your log' })).toBeTruthy();
    const open = useProgress.getState().mistakes.filter((m) => !m.resolved).map((m) => m.key);
    expect(open).toEqual(['vocabulary/spelling#c']);
    expect(screen.getByRole('link', { name: /Back to the mistake log/ }).getAttribute('href')).toBe('/progress?tab=mistakes');
  });

  it('says how many mistakes could not be re-asked', async () => {
    seed([
      { key: 'reading/missing-set/3', kind: 'reading', refId: 'missing-set', title: 'Tea', tag: 'multiple-choice', prompt: 'Why did prices rise?', given: 'A. Tax', expected: 'B. Demand', explanation: 'Paragraph C.' },
    ]);
    renderAt('/progress/drill/reading/multiple-choice');
    expect(await screen.findByRole('heading', { name: 'These mistakes need the full set' })).toBeTruthy();
    expect(screen.getByText(/Skipped 1 whose answer options were not saved/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /More multiple choice in Reading/ }).getAttribute('href')).toBe('/reading?type=multiple-choice');
  });

  it('handles an unknown drill', () => {
    renderAt('/progress/drill/nonsense/gap');
    expect(screen.getByRole('heading', { name: 'We could not find that drill' })).toBeTruthy();
  });
});
