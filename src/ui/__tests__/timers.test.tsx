import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TimerPill, formatClock, timerLevel, useCountdown, useStopwatch } from '@/ui';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-01-05T09:00:00Z'));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const tick = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

describe('formatClock', () => {
  it('formats minutes and seconds', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(5)).toBe('0:05');
    expect(formatClock(75)).toBe('1:15');
    expect(formatClock(3599)).toBe('59:59');
  });

  it('adds hours past sixty minutes', () => {
    expect(formatClock(3600)).toBe('1:00:00');
    expect(formatClock(3725)).toBe('1:02:05');
  });

  it('never shows negative or invalid time', () => {
    expect(formatClock(-12)).toBe('0:00');
    expect(formatClock(Number.NaN)).toBe('0:00');
    expect(formatClock(59.9)).toBe('0:59');
  });
});

describe('timerLevel', () => {
  it('is ok above the warning threshold', () => {
    expect(timerLevel(301, 300)).toBe('ok');
    expect(timerLevel(999, 0)).toBe('ok');
  });

  it('warns at the threshold and turns bad for the final fifth', () => {
    expect(timerLevel(300, 300)).toBe('warn');
    expect(timerLevel(61, 300)).toBe('warn');
    expect(timerLevel(60, 300)).toBe('bad');
    expect(timerLevel(0, 300)).toBe('bad');
  });

  it('keeps at least ten seconds of red, capped at the threshold', () => {
    expect(timerLevel(10, 30)).toBe('bad');
    expect(timerLevel(11, 30)).toBe('warn');
    expect(timerLevel(5, 5)).toBe('bad');
  });
});

describe('useCountdown', () => {
  it('waits until started, then counts down once a second', () => {
    const { result } = renderHook(() => useCountdown(10));
    expect(result.current.seconds).toBe(10);
    expect(result.current.running).toBe(false);

    tick(3000);
    expect(result.current.seconds).toBe(10);

    act(() => result.current.start());
    expect(result.current.running).toBe(true);
    tick(3000);
    expect(result.current.seconds).toBe(7);
  });

  it('treats an invalid length (NaN from a bad lookup) as zero instead of showing NaN', () => {
    const onDone = vi.fn();
    const { result } = renderHook(() => useCountdown(Number.NaN, { autoStart: true, onDone }));
    expect(result.current.seconds).toBe(0);
    expect(result.current.running).toBe(false);
    expect(result.current.done).toBe(true);
    act(() => result.current.add(Number.NaN));
    act(() => result.current.reset(Number.NaN));
    expect(result.current.seconds).toBe(0);
  });

  it('starts by itself with autoStart', () => {
    const { result } = renderHook(() => useCountdown(5, { autoStart: true }));
    expect(result.current.running).toBe(true);
    tick(2000);
    expect(result.current.seconds).toBe(3);
  });

  it('pauses and resumes without losing time', () => {
    const { result } = renderHook(() => useCountdown(60, { autoStart: true }));
    tick(10_000);
    act(() => result.current.pause());
    expect(result.current.running).toBe(false);
    expect(result.current.seconds).toBe(50);

    tick(30_000);
    expect(result.current.seconds).toBe(50);

    act(() => result.current.start());
    tick(5000);
    expect(result.current.seconds).toBe(45);
  });

  it('fires onDone exactly once and stops at zero', () => {
    const onDone = vi.fn();
    const { result } = renderHook(() => useCountdown(3, { autoStart: true, onDone }));
    tick(2500);
    expect(onDone).not.toHaveBeenCalled();
    tick(1000);
    expect(result.current.seconds).toBe(0);
    expect(result.current.done).toBe(true);
    expect(result.current.running).toBe(false);
    expect(onDone).toHaveBeenCalledTimes(1);
    tick(5000);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('stays accurate when the tab is throttled (reads the clock, does not count ticks)', () => {
    const { result } = renderHook(() => useCountdown(120, { autoStart: true }));
    // Simulate a background tab: 45 seconds pass on the clock but only one timer tick runs.
    act(() => {
      vi.setSystemTime(Date.now() + 45_000);
      vi.advanceTimersByTime(250);
    });
    expect(result.current.seconds).toBe(75);
  });

  it('catches up when the tab becomes visible again', () => {
    const { result } = renderHook(() => useCountdown(120, { autoStart: true }));
    act(() => {
      vi.setSystemTime(Date.now() + 100_000);
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(result.current.seconds).toBe(20);
  });

  it('adds and removes time while running and while paused', () => {
    const { result } = renderHook(() => useCountdown(30));
    act(() => result.current.add(15));
    expect(result.current.seconds).toBe(45);

    act(() => result.current.start());
    tick(5000);
    act(() => result.current.add(-10));
    expect(result.current.seconds).toBe(30);
    act(() => result.current.add(60));
    expect(result.current.seconds).toBe(90);
  });

  it('resets to the full time, or to a new length, and can run again', () => {
    const onDone = vi.fn();
    const { result } = renderHook(() => useCountdown(4, { autoStart: true, onDone }));
    tick(4500);
    expect(onDone).toHaveBeenCalledTimes(1);

    act(() => result.current.reset());
    expect(result.current.seconds).toBe(4);
    expect(result.current.running).toBe(false);
    expect(result.current.done).toBe(false);

    act(() => result.current.reset(8));
    expect(result.current.seconds).toBe(8);
    act(() => result.current.start());
    tick(8500);
    expect(onDone).toHaveBeenCalledTimes(2);
  });

  it('restarts from a new total when the prop changes', () => {
    const { result, rerender } = renderHook(({ total }) => useCountdown(total, { autoStart: true }), { initialProps: { total: 20 } });
    tick(5000);
    expect(result.current.seconds).toBe(15);
    rerender({ total: 60 });
    expect(result.current.seconds).toBe(60);
    tick(1000);
    expect(result.current.seconds).toBe(59);
  });

  it('does nothing when started at zero', () => {
    const { result } = renderHook(() => useCountdown(0));
    act(() => result.current.start());
    expect(result.current.running).toBe(false);
    expect(result.current.done).toBe(true);
  });
});

describe('useStopwatch', () => {
  it('counts up from zero once started', () => {
    const { result } = renderHook(() => useStopwatch());
    expect(result.current.seconds).toBe(0);
    tick(2000);
    expect(result.current.seconds).toBe(0);

    act(() => result.current.start());
    tick(3200);
    expect(result.current.seconds).toBe(3);
    expect(result.current.running).toBe(true);
  });

  it('banks time across pauses', () => {
    const { result } = renderHook(() => useStopwatch({ autoStart: true }));
    tick(4000);
    act(() => result.current.pause());
    tick(10_000);
    expect(result.current.seconds).toBe(4);
    act(() => result.current.start());
    tick(2000);
    expect(result.current.seconds).toBe(6);
  });

  it('resumes from a saved value and resets', () => {
    const { result } = renderHook(() => useStopwatch({ initialSeconds: 90, autoStart: true }));
    tick(10_000);
    expect(result.current.seconds).toBe(100);
    act(() => result.current.reset());
    expect(result.current.seconds).toBe(0);
    expect(result.current.running).toBe(false);
  });

  it('stays accurate when timers are throttled', () => {
    const { result } = renderHook(() => useStopwatch({ autoStart: true }));
    act(() => {
      vi.setSystemTime(Date.now() + 600_000);
      vi.advanceTimersByTime(250);
    });
    expect(result.current.seconds).toBe(600);
  });
});

describe('TimerPill', () => {
  it('shows mm:ss and a spoken label', () => {
    render(<TimerPill seconds={754} />);
    const timer = screen.getByRole('timer');
    expect(timer.textContent).toBe('12:34');
    expect(timer.getAttribute('aria-label')).toBe('Time: 12 minutes 34 seconds');
    expect(timer.dataset.level).toBe('ok');
  });

  it('turns amber then red as a countdown runs low', () => {
    const { rerender } = render(<TimerPill seconds={3000} total={3600} />);
    expect(screen.getByRole('timer').dataset.level).toBe('ok');
    rerender(<TimerPill seconds={240} total={3600} />);
    expect(screen.getByRole('timer').dataset.level).toBe('warn');
    rerender(<TimerPill seconds={25} total={3600} />);
    expect(screen.getByRole('timer').dataset.level).toBe('bad');
    expect(screen.getByRole('timer').getAttribute('aria-label')).toBe('Time left: 25 seconds');
  });

  it('honours an explicit warnAt', () => {
    render(<TimerPill seconds={80} warnAt={90} />);
    expect(screen.getByRole('timer').dataset.level).toBe('warn');
  });
});
