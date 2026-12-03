/**
 * PrepTimer and SpeakingTurnTimer: countdown, ticks, early finish, notes advice, the turn ring's zones.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { play } from '@/lib/sound';
import { PrepTimer } from '../PrepTimer';
import { SpeakingTurnTimer } from '../SpeakingTurnTimer';

vi.mock('@/lib/sound', () => ({ play: vi.fn(), haptic: vi.fn() }));

const flush = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(play).mockClear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('PrepTimer', () => {
  it('counts down the minute, ticks the last five seconds and hands over the notes', async () => {
    const onDone = vi.fn();
    render(<PrepTimer seconds={60} onDone={onDone} />);
    expect(screen.getByText('1:00')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Your notes'), { target: { value: 'Ms Patel\npuzzles' } });
    await flush(30_000);
    expect(screen.getByText('0:30')).toBeTruthy();
    await flush(24_000);
    // Step through the last seconds so each one renders, as it would on screen.
    for (let i = 0; i < 26; i += 1) await flush(250);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledWith('Ms Patel\npuzzles');
    expect(screen.getByText('Time to speak')).toBeTruthy();
    const ticks = vi.mocked(play).mock.calls.filter(([name]) => name === 'tick').length;
    expect(ticks).toBe(5);
  });

  it('finishes early on "I am ready", once only', async () => {
    const onDone = vi.fn();
    render(<PrepTimer seconds={60} onDone={onDone} />);
    await flush(10_000);
    fireEvent.click(screen.getByRole('button', { name: 'I am ready' }));
    for (let i = 0; i < 240; i += 1) await flush(250);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'I am ready' })).toBeNull();
    // The clock stops with the learner: no countdown ticks while they are already talking.
    expect(vi.mocked(play).mock.calls.filter(([name]) => name === 'tick')).toHaveLength(0);
    expect(screen.getByText('0:00')).toBeTruthy();
  });

  it('waits for "Start the minute" when not auto-started, and nudges towards keywords', async () => {
    const onDone = vi.fn();
    render(<PrepTimer seconds={60} autoStart={false} onDone={onDone} />);
    await flush(5000);
    expect(screen.getByText('1:00')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Start the minute' }));
    await flush(2000);
    expect(screen.getByText('0:58')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Your notes'), { target: { value: 'My teacher was a very kind woman who always helped us after school.' } });
    expect(screen.getByRole('status').textContent).toMatch(/keywords, not full sentences/);
  });
});

describe('SpeakingTurnTimer', () => {
  it('shows each zone in words when driven from outside', () => {
    const { rerender } = render(<SpeakingTurnTimer minSeconds={60} maxSeconds={120} seconds={30} />);
    expect(screen.getByText('Warming up')).toBeTruthy();
    expect(screen.getByText('0:30 more to reach one minute.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull();
    rerender(<SpeakingTurnTimer minSeconds={60} maxSeconds={120} seconds={75} />);
    expect(screen.getByText('In the zone')).toBeTruthy();
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('1:15 of 2:00. In the zone. Target 1:00 to 2:00.');
    rerender(<SpeakingTurnTimer minSeconds={60} maxSeconds={120} seconds={130} />);
    expect(screen.getByText('Time is up')).toBeTruthy();
  });

  it('keeps its own time, stops at the maximum and says so once', async () => {
    const onMax = vi.fn();
    render(<SpeakingTurnTimer minSeconds={2} maxSeconds={4} onMax={onMax} />);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await flush(3000);
    expect(screen.getByText('0:03')).toBeTruthy();
    expect(screen.getByText('In the zone')).toBeTruthy();
    await flush(3000);
    expect(onMax).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Time is up')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Resume' })).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByText('0:00')).toBeTruthy();
  });
});
