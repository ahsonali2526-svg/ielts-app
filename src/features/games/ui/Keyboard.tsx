/** On-screen QWERTY letters plus physical keys. Used letters show whether they were in the word (icon-free: colour + strike). */
import { useEffect } from 'react';
import { cx } from '@/ui';

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'] as const;

export type KeyState = 'unused' | 'hit' | 'miss';

export interface LetterKeyboardProps {
  stateOf: (letter: string) => KeyState;
  onLetter: (letter: string) => void;
  disabled?: boolean;
  /** Listen to the physical keyboard as well (default true). */
  physical?: boolean;
}

export function LetterKeyboard({ stateOf, onLetter, disabled = false, physical = true }: LetterKeyboardProps) {
  useEffect(() => {
    if (!physical || disabled) return;
    const handler = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (/^[a-z]$/i.test(e.key)) {
        e.preventDefault();
        onLetter(e.key.toLowerCase());
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [physical, disabled, onLetter]);

  return (
    <div className="flex flex-col items-center gap-1.5 sm:gap-2" role="group" aria-label="Letters">
      {ROWS.map((row) => (
        <div key={row} className="flex w-full justify-center gap-1 sm:gap-1.5">
          {[...row].map((l) => {
            const s = stateOf(l);
            return (
              <button
                key={l}
                type="button"
                disabled={disabled || s !== 'unused'}
                onClick={() => onLetter(l)}
                aria-label={`${l.toUpperCase()}${s === 'hit' ? ', in the word' : s === 'miss' ? ', not in the word' : ''}`}
                className={cx(
                  'h-12 max-w-11 min-w-0 flex-1 rounded-xl border font-display text-lg font-bold uppercase shadow-card transition-all sm:h-13',
                  s === 'unused' && 'border-line bg-surface text-ink hover:border-skill hover:bg-skill-soft active:scale-95 disabled:opacity-60',
                  s === 'hit' && 'border-good bg-good-soft text-good-ink',
                  s === 'miss' && 'border-transparent bg-surface-3 text-faint line-through shadow-none',
                )}
              >
                {l}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
