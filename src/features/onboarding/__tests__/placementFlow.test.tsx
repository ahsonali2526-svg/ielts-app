/** The placement test screens in jsdom: skip parts, self-rate Writing, and see the result with the skipped skills. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetAll, useProgress } from '@/store';
import { LevelCheck } from '../LevelCheck';
import type { PlacementOutcome } from '../placement';

function renderTest() {
  const onResult = vi.fn<(outcome: PlacementOutcome) => void>();
  const onClose = vi.fn();
  render(
    <MemoryRouter>
      <LevelCheck module="academic" onResult={onResult} onClose={onClose} />
    </MemoryRouter>,
  );
  return { onResult, onClose };
}

const skipPart = () => fireEvent.click(screen.getByRole('button', { name: 'Skip this part' }));

beforeEach(() => {
  resetAll();
  document.documentElement.dataset.motion = 'reduce';
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  delete document.documentElement.dataset.motion;
});

describe('LevelCheck (placement test)', () => {
  it('closes without a result when every part is skipped', () => {
    const { onResult, onClose } = renderTest();
    fireEvent.click(screen.getByRole('button', { name: /Start the test/ }));
    for (let i = 0; i < 5; i += 1) skipPart();
    expect(onResult).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('turns a Writing self-rating into a result, keeps the rest unmeasured and records no attempt', async () => {
    const { onResult } = renderTest();
    fireEvent.click(screen.getByRole('button', { name: /Start the test/ }));
    skipPart(); // grammar and vocabulary
    skipPart(); // reading
    skipPart(); // listening
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await waitFor(() => expect(screen.getByText(/Write at least 250 words/)).toBeTruthy());
    fireEvent.click(screen.getByText(/could answer every part with a clear position/));
    fireEvent.click(screen.getByText(/group ideas into paragraphs/));
    fireEvent.click(screen.getByText(/mix simple and complex sentences/));
    fireEvent.click(screen.getByRole('button', { name: /Save and continue/ }));
    skipPart(); // speaking
    expect(onResult).toHaveBeenCalledTimes(1);
    const outcome = onResult.mock.calls[0]?.[0];
    expect(outcome?.bands).toEqual({ listening: null, reading: null, writing: 6.5, speaking: null });
    expect(outcome?.language).toBeNull();
    expect(screen.getByText('Your starting estimates')).toBeTruthy();
    expect(screen.getByText('No overall estimate yet')).toBeTruthy();
    expect(screen.getAllByText('Skipped')).toHaveLength(4);
    expect(useProgress.getState().attempts).toEqual([]);
  });
});
