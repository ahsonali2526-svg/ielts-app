/**
 * Open state of the global search palette: a tiny framework-free store, so any screen can open search without a
 * provider (`openSearch()` from `@/shell`), and the keyboard shortcut works from anywhere.
 */
import { useSyncExternalStore } from 'react';

let open = false;
let initialQuery = '';
/** Bumped by every `openSearch` call, so a call while the palette is already open still applies its query. */
let request = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

/** Open the palette, optionally pre-filled with a query (also when it is already open). */
export function openSearch(query = ''): void {
  initialQuery = query;
  request += 1;
  open = true;
  emit();
}

export function closeSearch(): void {
  if (!open) return;
  open = false;
  emit();
}

export function toggleSearch(): void {
  if (open) closeSearch();
  else openSearch();
}

/** The query `openSearch` was called with (read once when the palette opens). */
export function takeInitialQuery(): string {
  const query = initialQuery;
  initialQuery = '';
  return query;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSearchOpen(): boolean {
  return useSyncExternalStore(subscribe, () => open, () => false);
}

/** Changes on every `openSearch` call: the palette re-reads the initial query when it does. */
export function useSearchRequest(): number {
  return useSyncExternalStore(subscribe, () => request, () => 0);
}
export interface ShortcutKeyEvent {
  key?: unknown;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  defaultPrevented: boolean;
  isComposing?: boolean;
}

/**
 * Does this keydown open (or close) search? Cmd/Ctrl+K anywhere; "/" only outside text fields and dialogs.
 * Events a screen already handled (`preventDefault`) and IME composition are left alone. Autofill fires keydown
 * events without a `key`, so the key is checked before it is used.
 */
export function searchShortcut(event: ShortcutKeyEvent, typing: boolean, dialogOpen: boolean): 'k' | 'slash' | null {
  if (event.defaultPrevented || event.altKey || event.isComposing === true) return null;
  const key = typeof event.key === 'string' ? event.key : '';
  if (key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey) && !event.shiftKey) return 'k';
  if (key === '/' && !event.metaKey && !event.ctrlKey && !typing && !dialogOpen) return 'slash';
  return null;
}

/** "⌘K" on Apple devices, "Ctrl K" elsewhere. */
export function shortcutLabel(): string {
  try {
    const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
    const platform = nav.userAgentData?.platform ?? nav.platform ?? '';
    return /mac|iphone|ipad|ipod/i.test(platform) ? '⌘K' : 'Ctrl K';
  } catch {
    return 'Ctrl K';
  }
}
