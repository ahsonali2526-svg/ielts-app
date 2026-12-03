/** Browser-facing helpers for the editor: autosaved drafts, the on-screen keyboard and the clipboard. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useProgress } from '@/store';

export type SaveState = 'idle' | 'saving' | 'saved' | 'restored';

/**
 * Autosave `value` to `useProgress.saveDraft(storageKey)` after a short pause, restore a saved draft on mount when
 * the editor starts empty, and flush pending text when the page is hidden or the editor unmounts.
 */
export function useDraft(storageKey: string | undefined, value: string, onChange: (text: string) => void, delay = 700) {
  const [state, setState] = useState<SaveState>('idle');
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const latest = useRef(value);
  latest.current = value;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  /** Text known to be in storage (null until the key has been read). */
  const stored = useRef<string | null>(null);
  /** True once the learner has changed the text since it was last stored. */
  const dirty = useRef(false);
  /** The commit that restores a draft still sees the old (empty) value: skip saving it once. */
  const skipOnce = useRef(false);
  /** A draft was restored and nothing has been saved since. */
  const restored = useRef(false);

  const restoredFor = useRef<string | null>(null);
  useEffect(() => {
    if (!storageKey || restoredFor.current === storageKey) return;
    restoredFor.current = storageKey;
    dirty.current = false;
    let draft: { text: string; at: number } | undefined;
    try {
      draft = useProgress.getState().drafts[storageKey];
    } catch {
      draft = undefined;
    }
    if (draft && draft.text && !latest.current.trim()) {
      stored.current = draft.text;
      skipOnce.current = true;
      restored.current = true;
      setSavedAt(draft.at);
      setState('restored');
      onChangeRef.current(draft.text);
    } else {
      stored.current = draft?.text ?? latest.current;
    }
  }, [storageKey]);

  const flush = useCallback(() => {
    if (!storageKey || !dirty.current) return;
    try {
      useProgress.getState().saveDraft(storageKey, latest.current);
      stored.current = latest.current;
      dirty.current = false;
      restored.current = false;
      setSavedAt(Date.now());
      setState('saved');
    } catch {
      /* storage unavailable: the store keeps working in memory */
    }
  }, [storageKey]);

  useEffect(() => {
    if (!storageKey || stored.current === null) return undefined;
    if (skipOnce.current) {
      skipOnce.current = false;
      return undefined;
    }
    if (value === stored.current) {
      // Back to what is stored (a restore landing, or an edit undone): nothing to save.
      dirty.current = false;
      setState((s) => (s === 'saving' ? (restored.current ? 'restored' : 'saved') : s));
      return undefined;
    }
    dirty.current = true;
    setState('saving');
    const handle = window.setTimeout(flush, delay);
    return () => window.clearTimeout(handle);
  }, [value, storageKey, delay, flush]);

  useEffect(() => {
    if (!storageKey) return undefined;
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onHide);
      flush();
    };
  }, [storageKey, flush]);

  return { state, savedAt };
}

/**
 * Height of the on-screen keyboard (0 when closed or unknown), from the VisualViewport API. Used to keep the
 * editor's footer above the keyboard on phones.
 */
export function useKeyboardInset(): number {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    let viewport: VisualViewport | null = null;
    try {
      viewport = typeof window !== 'undefined' ? (window.visualViewport ?? null) : null;
    } catch {
      viewport = null;
    }
    if (!viewport) return undefined;
    const vv = viewport;
    const update = () => {
      try {
        const next = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
        // Small differences are browser toolbars sliding, not a keyboard.
        setInset(next > 120 ? next : 0);
      } catch {
        setInset(0);
      }
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, []);
  return inset;
}

/**
 * Height of a fixed bar along the bottom of the viewport (an app tab bar), ignoring anything inside `exclude`.
 * Measured rather than assumed, so the editor works under any shell layout. 0 when there is none.
 */
export function bottomBarHeight(exclude: Element | null): number {
  try {
    if (typeof document === 'undefined' || typeof document.elementsFromPoint !== 'function') return 0;
    const height = window.innerHeight;
    for (const el of document.elementsFromPoint(window.innerWidth / 2, height - 2)) {
      if (exclude?.contains(el)) continue;
      for (let node: Element | null = el; node && node !== document.body; node = node.parentElement) {
        if (window.getComputedStyle(node).position !== 'fixed') continue;
        const rect = node.getBoundingClientRect();
        if (rect.bottom >= height - 2 && rect.height > 0 && rect.height < height / 3) return Math.round(height - rect.top);
        break;
      }
    }
  } catch {
    /* layout APIs unavailable: assume no bar */
  }
  return 0;
}

/** Copy text to the clipboard; falls back to a hidden textarea where the Clipboard API is missing or blocked. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* blocked (sandboxed frame, no permission): try the fallback */
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = typeof document.execCommand === 'function' && document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}
