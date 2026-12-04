import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { DailyChallengeCard } from '../components/DailyChallengeCard';
import { TodayPlan } from '../components/TodayPlan';
import { buildDailyPlan } from '../logic/dailyPlan';
import { computeNextStep } from '../logic/nextStep';
import { attempt, makeCtx } from './fixtures';

afterEach(cleanup);

describe('TodayPlan', () => {
  it('lists the blocks with minutes and why, and one Start button to the first block', () => {
    const ctx = makeCtx({ attempts: [attempt({ kind: 'reading', refId: 'ac-t01-p2', correct: 3, total: 13, at: 1 })], srs: { total: 9, learned: 2, due: 4, decks: new Set() } });
    const plan = buildDailyPlan({ ...ctx, today: '2026-12-04', testDate: null, dailyGoalMin: 30, mistakes: [] });
    const step = computeNextStep(ctx, plan);
    render(
      <MemoryRouter>
        <TodayPlan plan={plan} step={step} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: "Today's plan" })).toBeTruthy();
    expect(screen.getByText('Review your words')).toBeTruthy();
    expect(screen.getByText('You have not tried Listening yet')).toBeTruthy();
    const start = screen.getByRole('link', { name: 'Start: Review your words' });
    expect(start.getAttribute('href')).toBe('/vocabulary/review');
    expect(screen.getAllByRole('listitem').length).toBe(plan.blocks.length);
    expect(screen.getByText(`About ${plan.minutes} min`)).toBeTruthy();
  });
});

describe('DailyChallengeCard', () => {
  it('links to the daily challenge and shows when today is done', () => {
    const { rerender } = render(
      <MemoryRouter>
        <DailyChallengeCard status={{ result: null, streak: 0 }} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link').getAttribute('href')).toBe('/games/daily-challenge');
    expect(screen.queryByText('Done')).toBeNull();
    rerender(
      <MemoryRouter>
        <DailyChallengeCard status={{ result: { correct: 8, total: 10 }, streak: 3 }} />
      </MemoryRouter>,
    );
    expect(screen.getByText('Done')).toBeTruthy();
    expect(screen.getByText(/You scored 8 of 10 today/)).toBeTruthy();
    expect(screen.getByText(/3 days in a row/)).toBeTruthy();
  });
});
