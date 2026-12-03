import { Fragment, useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Check, Flag, X } from 'lucide-react';
import type { QuestionGroup } from '@/content';
import { cx, useReducedMotion } from '@/ui';
import { isAnswered, sortedItems, withItems } from './kinds';
import type { Answers, FlagSet, MarkResult } from './types';

export interface QuestionNavProps {
  groups: readonly QuestionGroup[];
  answers: Answers;
  /** Review mode: colour by verdict. */
  result?: MarkResult;
  flagged?: FlagSet;
  /** The current question (item number). */
  active?: number;
  onSelect: (n: number) => void;
  offset?: number;
  /** Hide the "8 of 13 answered" summary. */
  hideSummary?: boolean;
  className?: string;
}

function isFlagged(flagged: FlagSet | undefined, n: number): boolean {
  if (!flagged) return false;
  if (flagged instanceof Set) return flagged.has(n);
  if (Array.isArray(flagged)) return flagged.includes(n);
  return Boolean((flagged as Readonly<Record<number, boolean>>)[n]);
}

/** Numbered question palette: answered, unanswered, flagged and current, or correct and wrong in review. */
export function QuestionNav({ groups, answers, result, flagged, active, onSelect, offset = 0, hideSummary = false, className }: QuestionNavProps) {
  const rowRef = useRef<HTMLDivElement | null>(null);
  const buttons = useRef(new Map<number, HTMLButtonElement>());
  const reduce = useReducedMotion();
  // Which ends of the scrolling phone row hide more numbers: those edges fade out, so the row reads as scrollable.
  const [edges, setEdges] = useState({ start: false, end: false });
  const readEdges = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    const max = row.scrollWidth - row.clientWidth;
    const next = { start: max > 1 && row.scrollLeft > 1, end: max > 1 && row.scrollLeft < max - 1 };
    setEdges((prev) => (prev.start === next.start && prev.end === next.end ? prev : next));
  }, []);
  const sections = withItems(groups).map((g) => sortedItems(g).map((it) => it.n));
  const all = sections.flat();
  const tabStop = active !== undefined && all.includes(active) ? active : all[0];
  const answered = all.filter((n) => isAnswered(answers[n])).length;
  const flags = all.filter((n) => isFlagged(flagged, n)).length;

  // Keep the current question visible in the scrolling phone row (horizontal only: never jumps the page).
  useEffect(() => {
    const row = rowRef.current;
    const button = active !== undefined ? buttons.current.get(active) : undefined;
    if (!row || !button || row.scrollWidth <= row.clientWidth) return;
    const left = button.offsetLeft - row.clientWidth / 2 + button.offsetWidth / 2;
    try {
      row.scrollTo({ left, behavior: reduce ? 'auto' : 'smooth' });
    } catch {
      row.scrollLeft = left;
    }
  }, [active, reduce]);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    readEdges();
    if (typeof ResizeObserver === 'undefined') return;
    try {
      const observer = new ResizeObserver(readEdges);
      observer.observe(row);
      return () => observer.disconnect();
    } catch {
      return undefined;
    }
  }, [readEdges, all.length]);

  const fade = edges.start || edges.end
    ? `linear-gradient(to right, ${edges.start ? 'transparent, #000 1.75rem' : '#000'}, ${edges.end ? '#000 calc(100% - 1.75rem), transparent' : '#000'})`
    : undefined;
  const fadeStyle: CSSProperties | undefined = fade ? { maskImage: fade, WebkitMaskImage: fade } : undefined;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const focused = all.findIndex((n) => buttons.current.get(n) === document.activeElement);
    if (focused < 0) return;
    let to: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') to = Math.min(all.length - 1, focused + 1);
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') to = Math.max(0, focused - 1);
    else if (event.key === 'Home') to = 0;
    else if (event.key === 'End') to = all.length - 1;
    if (to === null) return;
    event.preventDefault();
    const n = all[to];
    if (n !== undefined) buttons.current.get(n)?.focus();
  };

  return (
    <nav aria-label="Question palette" className={cx('flex min-w-0 items-center gap-3', className)}>
      <div ref={rowRef} onKeyDown={onKeyDown} onScroll={readEdges} style={fadeStyle} className="no-scrollbar -my-2 min-w-0 flex-1 overflow-x-auto py-2 sm:overflow-visible">
        <ol className="flex w-max items-center gap-1.5 px-0.5 sm:w-auto sm:flex-wrap lg:gap-1">
          {sections.map((ns, s) => (
            <Fragment key={s}>
              {s > 0 ? <li aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-line-strong lg:mx-1.5" /> : null}
              {ns.map((n) => {
                const entry = result?.items[n];
                const flag = isFlagged(flagged, n);
                const current = n === active;
                const done = isAnswered(answers[n]);
                const status = entry ? (entry.ok ? 'correct' : 'wrong') : done ? 'answered' : 'not answered';
                return (
                  <li key={n} className="shrink-0">
                    <button
                      ref={(el) => {
                        if (el) buttons.current.set(n, el);
                        else buttons.current.delete(n);
                      }}
                      type="button"
                      tabIndex={n === tabStop ? 0 : -1}
                      aria-current={current ? 'step' : undefined}
                      aria-label={`Question ${n + offset}, ${status}${flag ? ', flagged' : ''}`}
                      onClick={() => onSelect(n)}
                      className={cx(
                        'relative grid size-11 place-items-center rounded-xl border font-display text-sm font-bold tabular transition-[background-color,border-color,box-shadow,transform] duration-150 active:scale-95 lg:size-9',
                        !entry && !done && 'border-line-strong bg-surface text-muted hover:border-skill/60 hover:text-ink',
                        !entry && done && 'border-skill/35 bg-skill-soft text-skill-ink',
                        entry?.ok === true && 'border-good/45 bg-good-soft text-good-ink',
                        entry?.ok === false && 'border-bad/45 bg-bad-soft text-bad-ink',
                        current && 'z-10 font-extrabold ring-2 ring-skill ring-offset-2 ring-offset-surface',
                      )}
                    >
                      {n + offset}
                      {entry ? (
                        <span aria-hidden="true" className={cx('absolute -bottom-1 -right-1 grid size-4 place-items-center rounded-full text-surface ring-2 ring-surface', entry.ok ? 'bg-good-ink' : 'bg-bad-ink')}>
                          {entry.ok ? <Check className="size-2.5" strokeWidth={4} /> : <X className="size-2.5" strokeWidth={4} />}
                        </span>
                      ) : null}
                      {flag ? (
                        <span aria-hidden="true" className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-warn text-[color-mix(in_oklab,var(--warn)_20%,black)] ring-2 ring-surface">
                          <Flag className="size-2.5" strokeWidth={3} />
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </Fragment>
          ))}
        </ol>
      </div>
      {!hideSummary ? (
        <p className="hidden shrink-0 text-right text-sm leading-tight text-muted sm:block">
          <span className="font-display text-base font-extrabold tabular text-ink">{result ? result.correct : answered}</span>
          <span className="tabular"> / {all.length}</span>
          <span className="block text-xs font-semibold">{result ? 'correct' : 'answered'}{flags ? ` · ${flags} flagged` : ''}</span>
        </p>
      ) : null}
    </nav>
  );
}
