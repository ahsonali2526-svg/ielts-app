import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toaster, askConfirm, toast, toastStore } from '@/ui';

const titles = () => toastStore.getSnapshot().map((item) => item.title);

afterEach(() => {
  act(() => toast.dismiss());
  cleanup();
  vi.useRealTimers();
  delete document.documentElement.dataset.motion;
});

describe('toast store lifecycle', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('adds a toast and returns its id', () => {
    const id = toast.success('Saved');
    const [record] = toastStore.getSnapshot();
    expect(record?.id).toBe(id);
    expect(record?.kind).toBe('success');
    expect(record?.title).toBe('Saved');
  });

  it('sets the kind for each helper', () => {
    toast('Plain');
    toast.info('Info');
    toast.error('Error');
    toast.custom('Custom');
    expect(toastStore.getSnapshot().map((item) => item.kind)).toEqual(['info', 'info', 'error', 'custom']);
  });

  it('dismisses itself after its duration', () => {
    toast.success('Saved', { duration: 3000 });
    vi.advanceTimersByTime(2999);
    expect(titles()).toEqual(['Saved']);
    vi.advanceTimersByTime(1);
    expect(titles()).toEqual([]);
  });

  it('keeps errors on screen longer than successes by default', () => {
    toast.success('Quick');
    toast.error('Slow');
    vi.advanceTimersByTime(4000);
    expect(titles()).toEqual(['Slow']);
    vi.advanceTimersByTime(3000);
    expect(titles()).toEqual([]);
  });

  it('stays until dismissed when duration is 0 or Infinity', () => {
    const a = toast.info('Sticky A', { duration: 0 });
    toast.info('Sticky B', { duration: Number.POSITIVE_INFINITY });
    vi.advanceTimersByTime(60_000);
    expect(titles()).toEqual(['Sticky A', 'Sticky B']);
    toast.dismiss(a);
    expect(titles()).toEqual(['Sticky B']);
    toast.dismiss();
    expect(titles()).toEqual([]);
  });

  it('notifies subscribers on add and on dismiss', () => {
    const listener = vi.fn();
    const unsubscribe = toastStore.subscribe(listener);
    const id = toast.info('Hello');
    expect(listener).toHaveBeenCalledTimes(1);
    toast.dismiss(id);
    expect(listener).toHaveBeenCalledTimes(2);
    toast.dismiss('does-not-exist');
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
    toast.info('Unheard');
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('updates in place when an id is reused, and restarts the clock', () => {
    toast.info('Saving', { id: 'save', duration: 2000 });
    vi.advanceTimersByTime(1500);
    toast.success('Saved', { id: 'save', duration: 2000 });
    expect(toastStore.getSnapshot()).toHaveLength(1);
    expect(toastStore.getSnapshot()[0]?.kind).toBe('success');
    vi.advanceTimersByTime(1500);
    expect(titles()).toEqual(['Saved']);
    vi.advanceTimersByTime(500);
    expect(titles()).toEqual([]);
  });

  it('shows at most four toasts, dropping the oldest', () => {
    for (const n of [1, 2, 3, 4, 5, 6]) toast.info(`Toast ${n}`);
    expect(titles()).toEqual(['Toast 3', 'Toast 4', 'Toast 5', 'Toast 6']);
  });

  it('pauses the countdown while hovered and resumes after', () => {
    const id = toast.info('Read me', { duration: 4000 });
    vi.advanceTimersByTime(3000);
    toastStore.pause(id);
    vi.advanceTimersByTime(20_000);
    expect(titles()).toEqual(['Read me']);
    toastStore.resume(id);
    // One second was left; resuming never gives less than 1.2 seconds.
    vi.advanceTimersByTime(1100);
    expect(titles()).toEqual(['Read me']);
    vi.advanceTimersByTime(200);
    expect(titles()).toEqual([]);
  });
});

describe('<Toaster />', () => {
  beforeEach(() => {
    document.documentElement.dataset.motion = 'reduce';
  });

  it('exposes a polite live region', () => {
    render(<Toaster />);
    const region = screen.getByRole('region', { name: 'Notifications' });
    expect(region.getAttribute('aria-live')).toBe('polite');
  });

  it('shows a toast with its description and removes it when dismissed', async () => {
    const user = userEvent.setup();
    render(<Toaster />);
    act(() => {
      toast.success('Word added', { description: 'It comes up for review tomorrow.', duration: 0 });
    });
    expect(screen.getByText('Word added')).toBeTruthy();
    expect(screen.getByText('It comes up for review tomorrow.')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(toastStore.getSnapshot()).toHaveLength(0);
    await waitFor(() => expect(screen.queryByText('Word added')).toBeNull());
  });

  it('announces errors assertively', () => {
    render(<Toaster />);
    act(() => {
      toast.error('Microphone blocked', { duration: 0 });
    });
    expect(screen.getByRole('alert').textContent).toContain('Microphone blocked');
  });

  it('runs the action and closes the toast', async () => {
    const user = userEvent.setup();
    const undo = vi.fn();
    render(<Toaster />);
    act(() => {
      toast('Answer cleared', { duration: 0, action: { label: 'Undo', onClick: undo } });
    });
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(undo).toHaveBeenCalledTimes(1);
    expect(toastStore.getSnapshot()).toHaveLength(0);
  });

  it('renders custom content and hands it a dismiss function', async () => {
    const user = userEvent.setup();
    render(<Toaster />);
    act(() => {
      toast.custom(({ dismiss }) => (
        <button type="button" onClick={dismiss}>
          +50 XP
        </button>
      ), { duration: 0 });
    });
    await user.click(screen.getByRole('button', { name: '+50 XP' }));
    expect(toastStore.getSnapshot()).toHaveLength(0);
  });

  it('auto-dismisses on screen', async () => {
    render(<Toaster />);
    act(() => {
      toast.info('Blink', { duration: 40 });
    });
    expect(screen.getByText('Blink')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('Blink')).toBeNull());
  });

  it('draws each toast once even when two Toasters are mounted', () => {
    render(
      <>
        <Toaster />
        <Toaster />
      </>,
    );
    act(() => {
      toast.info('Only once', { duration: 0 });
    });
    expect(screen.getAllByText('Only once')).toHaveLength(1);
    expect(screen.getAllByRole('region', { name: 'Notifications' })).toHaveLength(1);
  });
});

describe('askConfirm', () => {
  beforeEach(() => {
    document.documentElement.dataset.motion = 'reduce';
  });

  it('resolves true when confirmed', async () => {
    const user = userEvent.setup();
    render(<Toaster />);
    let answer: Promise<boolean> | undefined;
    act(() => {
      answer = askConfirm({ title: 'Leave the test?', confirmLabel: 'Leave' });
    });
    expect(screen.getByRole('alertdialog', { name: 'Leave the test?' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Leave' }));
    await expect(answer).resolves.toBe(true);
  });

  it('resolves false on cancel and on Escape', async () => {
    const user = userEvent.setup();
    render(<Toaster />);
    let first: Promise<boolean> | undefined;
    act(() => {
      first = askConfirm({ title: 'Reset progress?', tone: 'danger' });
    });
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await expect(first).resolves.toBe(false);

    let second: Promise<boolean> | undefined;
    act(() => {
      second = askConfirm({ title: 'Skip this question?' });
    });
    await waitFor(() => expect(screen.getByRole('alertdialog', { name: 'Skip this question?' })).toBeTruthy());
    await user.keyboard('{Escape}');
    await expect(second).resolves.toBe(false);
  });
});
