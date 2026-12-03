import { useRef, type KeyboardEvent } from 'react';
import { Check } from 'lucide-react';
import type { QOption } from '@/content';
import { cx } from '@/ui';
import { normalizeChoice } from '../kinds';

export interface OptionListProps {
  options: readonly QOption[];
  value: string;
  onPick: (key: string) => void;
  /** Option key -> display number of the other question already using it (greyed when reuse is not allowed). */
  usedBy?: Readonly<Record<string, number>>;
  labelledBy?: string;
  /** Letters only (map positions): a grid of square tiles instead of rows. */
  grid?: boolean;
  /** Bigger rows for the phone sheet. */
  roomy?: boolean;
  /** Mark the option the kit's dialog should focus first. */
  autofocus?: boolean;
}

/** Keyboard-friendly list of options: arrows move, Home / End jump, typing a key jumps to it, Enter or Space picks. */
export function OptionList({ options, value, onPick, usedBy, labelledBy, grid = false, roomy = false, autofocus = false }: OptionListProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const selectedIndex = value ? options.findIndex((o) => normalizeChoice(o.key) === normalizeChoice(value)) : -1;
  const start = selectedIndex >= 0 ? selectedIndex : 0;

  const move = (index: number) => {
    const count = options.length;
    refs.current[((index % count) + count) % count]?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const from = refs.current.findIndex((el) => el === document.activeElement);
    const columns = grid ? 4 : 1;
    if (event.key === 'ArrowDown') move(from + columns);
    else if (event.key === 'ArrowUp') move(from - columns);
    else if (event.key === 'ArrowRight' && grid) move(from + 1);
    else if (event.key === 'ArrowLeft' && grid) move(from - 1);
    else if (event.key === 'Home') move(0);
    else if (event.key === 'End') move(options.length - 1);
    else if (event.key.length === 1 && /\S/.test(event.key)) {
      const typed = event.key.toLowerCase();
      const hit = options.findIndex((o, i) => i > from && o.key.toLowerCase().startsWith(typed));
      const wrap = hit >= 0 ? hit : options.findIndex((o) => o.key.toLowerCase().startsWith(typed));
      if (wrap < 0) return;
      move(wrap);
    } else return;
    event.preventDefault();
  };

  return (
    <div role="listbox" aria-labelledby={labelledBy} onKeyDown={onKeyDown} className={cx(grid ? 'grid grid-cols-4 gap-2' : 'flex flex-col gap-1')}>
      {options.map((option, index) => {
        const selected = index === selectedIndex;
        const used = usedBy?.[option.key];
        return (
          <button
            key={option.key}
            ref={(el) => {
              refs.current[index] = el;
            }}
            type="button"
            role="option"
            aria-selected={selected}
            tabIndex={index === start ? 0 : -1}
            data-autofocus={autofocus && index === start ? '' : undefined}
            onClick={() => onPick(option.key)}
            className={cx(
              'group/opt relative flex w-full items-start gap-3 text-left transition-colors duration-150',
              'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand',
              grid
                ? 'aspect-square items-center justify-center rounded-2xl border-2 font-display text-lg font-extrabold'
                : cx('rounded-xl px-3', roomy ? 'min-h-12 py-3' : 'min-h-11 py-2.5'),
              grid && (selected ? 'border-skill-ink bg-skill-ink text-surface' : 'border-line bg-surface text-ink hover:border-skill/60'),
              !grid && (selected ? 'bg-skill-soft text-ink' : 'text-ink hover:bg-surface-2'),
              used !== undefined && !selected && 'opacity-55',
            )}
          >
            {grid ? (
              <>
                {option.key}
                {used !== undefined ? <span className="absolute bottom-1 text-[0.6875rem] font-bold tabular text-muted">Q{used}</span> : null}
              </>
            ) : (
              <>
                <span
                  className={cx(
                    'mt-px inline-grid h-6 min-w-6 shrink-0 place-items-center rounded-md px-1 font-display text-[0.8125rem] font-extrabold',
                    selected ? 'bg-skill-ink text-surface' : 'bg-surface-3 text-ink',
                  )}
                >
                  {option.key}
                </span>
                <span className="min-w-0 flex-1 text-[0.9375rem] leading-snug">
                  {option.text || `Option ${option.key}`}
                  {used !== undefined ? <span className="mt-0.5 block text-xs font-semibold text-muted">Used in question {used}</span> : null}
                </span>
                {selected ? <Check aria-hidden="true" className="mt-0.5 size-4.5 shrink-0 text-skill-ink" strokeWidth={3} /> : null}
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}
