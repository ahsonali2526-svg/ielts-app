import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useDocumentTitle, useIsMobile, useMediaQuery, useReducedMotion } from '@/ui';

/** A controllable stand-in for window.matchMedia (jsdom has none). */
function mockMatchMedia(initial: Record<string, boolean>) {
  const state = { ...initial };
  const listeners = new Map<string, Set<() => void>>();
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      get matches() {
        return state[query] ?? false;
      },
      media: query,
      addEventListener: (_type: string, listener: () => void) => {
        if (!listeners.has(query)) listeners.set(query, new Set());
        listeners.get(query)?.add(listener);
      },
      removeEventListener: (_type: string, listener: () => void) => {
        listeners.get(query)?.delete(listener);
      },
    })),
  );
  return {
    set(query: string, matches: boolean) {
      state[query] = matches;
      for (const listener of listeners.get(query) ?? []) listener();
    },
    listenerCount: (query: string) => listeners.get(query)?.size ?? 0,
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.motion;
  document.title = '';
});

describe('useMediaQuery', () => {
  it('is false when matchMedia is unavailable', () => {
    const { result } = renderHook(() => useMediaQuery('(min-width: 600px)'));
    expect(result.current).toBe(false);
  });

  it('reflects the query and follows changes', () => {
    const media = mockMatchMedia({ '(min-width: 600px)': true });
    const { result, unmount } = renderHook(() => useMediaQuery('(min-width: 600px)'));
    expect(result.current).toBe(true);

    act(() => media.set('(min-width: 600px)', false));
    expect(result.current).toBe(false);

    unmount();
    expect(media.listenerCount('(min-width: 600px)')).toBe(0);
  });

  it('survives a matchMedia that throws', () => {
    vi.stubGlobal('matchMedia', () => {
      throw new Error('blocked');
    });
    const { result } = renderHook(() => useMediaQuery('(min-width: 600px)'));
    expect(result.current).toBe(false);
  });
});

describe('useIsMobile', () => {
  it('is true below 1024px', () => {
    mockMatchMedia({ '(max-width: 1023.98px)': true });
    expect(renderHook(() => useIsMobile()).result.current).toBe(true);
  });

  it('is false on desktop widths', () => {
    mockMatchMedia({ '(max-width: 1023.98px)': false });
    expect(renderHook(() => useIsMobile()).result.current).toBe(false);
  });
});

describe('useReducedMotion', () => {
  const QUERY = '(prefers-reduced-motion: reduce)';

  it('follows the system setting by default', () => {
    const media = mockMatchMedia({ [QUERY]: true });
    const { result } = renderHook(() => useReducedMotion());
    expect(result.current).toBe(true);
    act(() => media.set(QUERY, false));
    expect(result.current).toBe(false);
  });

  it('lets html[data-motion="reduce"] force reduced motion', () => {
    mockMatchMedia({ [QUERY]: false });
    document.documentElement.dataset.motion = 'reduce';
    expect(renderHook(() => useReducedMotion()).result.current).toBe(true);
  });

  it('lets html[data-motion="full"] override a system preference for reduced motion', () => {
    mockMatchMedia({ [QUERY]: true });
    document.documentElement.dataset.motion = 'full';
    expect(renderHook(() => useReducedMotion()).result.current).toBe(false);
  });

  it('reacts when the in-app switch changes', async () => {
    mockMatchMedia({ [QUERY]: false });
    const { result } = renderHook(() => useReducedMotion());
    expect(result.current).toBe(false);
    await act(async () => {
      document.documentElement.dataset.motion = 'reduce';
      // MutationObserver callbacks are delivered as microtasks.
      await Promise.resolve();
    });
    expect(result.current).toBe(true);
  });

  it('shares one observer on <html> between every subscriber, and drops it with the last', () => {
    mockMatchMedia({ [QUERY]: false });
    const RealObserver = globalThis.MutationObserver;
    let created = 0;
    let disconnected = 0;
    class CountingObserver extends RealObserver {
      constructor(callback: MutationCallback) {
        super(callback);
        created += 1;
      }
      override disconnect() {
        disconnected += 1;
        super.disconnect();
      }
    }
    vi.stubGlobal('MutationObserver', CountingObserver);
    const hooks = [1, 2, 3, 4, 5].map(() => renderHook(() => useReducedMotion()));
    expect(created).toBe(1);
    for (const hook of hooks) hook.unmount();
    expect(disconnected).toBe(1);
  });

  it('ignores unknown attribute values', () => {
    mockMatchMedia({ [QUERY]: true });
    document.documentElement.dataset.motion = 'system';
    expect(renderHook(() => useReducedMotion()).result.current).toBe(true);
  });
});

describe('useDocumentTitle', () => {
  it('appends the app name', () => {
    renderHook(() => useDocumentTitle('Reading'));
    expect(document.title).toBe('Reading · Cloud Nine IELTS');
  });

  it('updates when the title changes', () => {
    const { rerender } = renderHook(({ title }) => useDocumentTitle(title), { initialProps: { title: 'Reading' } });
    rerender({ title: 'The story of silk' });
    expect(document.title).toBe('The story of silk · Cloud Nine IELTS');
  });

  it('uses the app name alone for an empty title and leaves the title alone for null', () => {
    renderHook(() => useDocumentTitle(''));
    expect(document.title).toBe('Cloud Nine IELTS');
    document.title = 'Untouched';
    renderHook(() => useDocumentTitle(null));
    expect(document.title).toBe('Untouched');
  });
});
