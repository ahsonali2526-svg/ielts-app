/**
 * Who answers the phone's Back button first. Open overlays (dialogs, sheets, pickers) come before screens, and
 * within each tier the most recently opened handler goes first. A handler returns `false` when it has nothing to do
 * (a step flow on its first step), so the next one gets the press; anything else counts as handled.
 *
 * Only `@/lib/native/backButton` runs the stack, and only inside the Android app; in a browser nothing presses it,
 * so registering is harmless there and in tests.
 *
 *   useBackHandler(() => { void requestExit(); });            // a screen with unsaved work
 *   useBackHandler(() => close(), open, 'overlay');           // a popover while it is open
 */
import { useEffect, useRef } from 'react';

export type BackHandler = () => boolean | void;
export type BackTier = 'overlay' | 'screen';

interface Entry {
  handler: BackHandler;
  tier: BackTier;
}

const entries: Entry[] = [];

/** Register a handler; the returned function removes it again. */
export function pushBackHandler(handler: BackHandler, tier: BackTier = 'screen'): () => void {
  const entry: Entry = { handler, tier };
  entries.push(entry);
  return () => {
    const index = entries.indexOf(entry);
    if (index >= 0) entries.splice(index, 1);
  };
}

/** Offer a Back press to the registered handlers, overlays first, newest first. True when one of them took it. */
export function runBackHandlers(): boolean {
  for (const tier of ['overlay', 'screen'] as const) {
    const list = entries.filter((entry) => entry.tier === tier);
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const entry = list[i];
      if (!entry) continue;
      try {
        if (entry.handler() !== false) return true;
      } catch {
        // A broken handler must not trap the learner: treat the press as taken so nothing unexpected happens.
        return true;
      }
    }
  }
  return false;
}

/** Is any overlay (dialog, sheet, picker) registered right now? */
export function hasBackOverlay(): boolean {
  return entries.some((entry) => entry.tier === 'overlay');
}

/** Forget every handler (tests only). */
export function clearBackHandlers(): void {
  entries.length = 0;
}

/**
 * Answer Back while mounted (and `enabled`). The latest `handler` is always the one called, so passing a fresh
 * function each render does not move it in the stack.
 */
export function useBackHandler(handler: BackHandler, enabled = true, tier: BackTier = 'screen'): void {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!enabled) return undefined;
    return pushBackHandler(() => ref.current(), tier);
  }, [enabled, tier]);
}
