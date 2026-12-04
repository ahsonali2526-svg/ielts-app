import { act, cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { manifest } from '@/content';
import { resetAll, useSrs, type CardState } from '@/store';
import { DAILY_ID } from '@/features/games/logic/daily';
import { GAMES } from '@/features/games/meta';
import { LearnHub } from './LearnHub';

const card = (due: number, stage: CardState['stage'] = 'review'): CardState => ({ due, interval: 3, ease: 2.5, reps: 2, lapses: 0, stage, lastAt: 0 });

function renderHub() {
  return render(
    <MemoryRouter>
      <LearnHub />
    </MemoryRouter>,
  );
}

beforeEach(() => resetAll());
afterEach(cleanup);

describe('LearnHub', () => {
  it('shows every section with links to the existing screens', () => {
    renderHub();
    expect(screen.getByRole('heading', { level: 1, name: 'Learn the language behind your band' })).toBeTruthy();
    for (const name of ['Words', 'Grammar', 'Mistakes and confused words', 'Strategy lessons', 'Word games']) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeTruthy();
    }
    const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
    for (const href of ['/vocabulary', '/grammar', '/grammar/mistakes', '/vocabulary/confused', '/vocabulary/spelling', '/vocabulary/paraphrase', '/progress?tab=mistakes', '/guide', '/games']) {
      expect(hrefs).toContain(href);
    }
    // Grammar lessons show a done count.
    expect(screen.getByText(`0 of ${manifest.grammar.length} done`)).toBeTruthy();
  });

  it('offers a review button with the number of flashcards due today', () => {
    const now = Date.now();
    act(() => useSrs.setState({ cards: { 'deck/a': card(now - 1000), 'deck/b': card(now - 5000), 'deck/c': card(now + 7 * 86_400_000, 'mastered') } }));
    renderHub();
    const review = screen.getByRole('link', { name: /Review 2 due/ });
    expect(review.getAttribute('href')).toBe('/vocabulary/review');
  });

  it('lists the strategy lessons by skill, each linking to its article', () => {
    renderHub();
    const strategy = screen.getByRole('heading', { level: 2, name: 'Strategy lessons' }).closest('section');
    expect(strategy).toBeTruthy();
    const typed = manifest.articles.filter((a) => a.questionType);
    for (const a of typed) expect(within(strategy as HTMLElement).getByRole('link', { name: new RegExp(a.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).getAttribute('href')).toBe(`/guide/article/${a.id}`);
    const sections = new Set(typed.map((a) => a.section));
    if (sections.has('listening')) expect(within(strategy as HTMLElement).getByRole('heading', { level: 3, name: 'Listening' })).toBeTruthy();
    if (sections.has('reading')) expect(within(strategy as HTMLElement).getByRole('heading', { level: 3, name: 'Reading' })).toBeTruthy();
  });

  it('lists the word games with the daily challenge first', () => {
    renderHub();
    const games = screen.getByRole('heading', { level: 2, name: 'Word games' }).closest('section') as HTMLElement;
    const links = within(games).getAllByRole('link').map((a) => a.getAttribute('href')).filter((h) => h?.startsWith('/games/'));
    expect(links[0]).toBe(`/games/${DAILY_ID}`);
    expect(links.length).toBe(GAMES.length);
  });
});
