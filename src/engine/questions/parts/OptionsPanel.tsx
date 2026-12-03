import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, ListChecks } from 'lucide-react';
import type { QOption } from '@/content';
import { cx, useIsMobile } from '@/ui';

export interface OptionsPanelProps {
  title: string;
  options: readonly QOption[];
  /** Option key -> display numbers of the questions that use it. */
  usedBy: Readonly<Record<string, number[]>>;
  /** Grey out used options (each option can be used once). */
  greyUsed: boolean;
  /** Word bank: compact chips instead of rows. */
  bank?: boolean;
  /** Whether the learner may reuse options; spelled out under the title. */
  reuseNote?: string;
  /** Review mode: on phones the list starts folded and has no sticky peek (each answer already names its option). */
  quiet?: boolean;
}

/** Fallback for the height of the phone top bar plus the pane switch, when the sticky rail cannot be measured. */
const COVERED_TOP = 136;

/** Where the sticky rail sits (it resolves --q-sticky-top to pixels): the list is "away" once it passes under it. */
function coveredTop(rail: HTMLElement | null): number {
  try {
    const top = rail ? Number.parseFloat(window.getComputedStyle(rail).top) : Number.NaN;
    return Number.isFinite(top) && top >= 0 ? Math.round(top) : COVERED_TOP;
  } catch {
    return COVERED_TOP;
  }
}

function OptionItems({ options, usedBy, greyUsed, bank }: Pick<OptionsPanelProps, 'options' | 'usedBy' | 'greyUsed' | 'bank'>) {
  return (
    <ul className={cx(bank ? 'flex flex-wrap gap-2' : 'grid gap-1.5')}>
      {options.map((option) => {
        const used = usedBy[option.key] ?? [];
        const grey = greyUsed && used.length > 0;
        return (
          <li
            key={option.key}
            className={cx(
              'flex items-start gap-2.5 transition-opacity duration-150',
              bank ? 'rounded-full border border-line bg-surface py-1 pl-1 pr-3' : 'rounded-xl px-1 py-1',
              grey && 'opacity-50',
            )}
          >
            <span className={cx('inline-grid h-6 min-w-6 shrink-0 place-items-center rounded-md px-1 font-display text-[0.8125rem] font-extrabold', bank && 'rounded-full', grey ? 'bg-surface-3 text-muted' : 'bg-skill-soft text-skill-ink')}>
              {option.key}
            </span>
            <span className={cx('min-w-0 text-[0.9375rem] leading-snug text-ink', grey && 'line-through decoration-line-strong', bank && 'pt-px')}>
              {option.text}
              {used.length ? <span className="sr-only">{`, used in question ${used.join(', ')}`}</span> : null}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The shared option list, shown once per group. On phones it can be folded, and once it has scrolled away a slim
 * sticky bar keeps it one tap away while the learner works down the questions.
 */
export function OptionsPanel({ title, options, usedBy, greyUsed, bank = false, reuseNote, quiet = false }: OptionsPanelProps) {
  const mobile = useIsMobile();
  const [open, setOpen] = useState(!(mobile && quiet));
  const [away, setAway] = useState(false);
  const [peekOpen, setPeekOpen] = useState(false);
  const panelRef = useRef<HTMLElement | null>(null);
  const peekRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);
  const bodyId = useId();
  const peekId = useId();
  const sticky = mobile && !quiet;

  useEffect(() => {
    const el = panelRef.current;
    if (!sticky || !el || typeof IntersectionObserver === 'undefined') return;
    const covered = coveredTop(railRef.current);
    try {
      const observer = new IntersectionObserver(
        ([entry]) => setAway(Boolean(entry && !entry.isIntersecting && entry.boundingClientRect.top < covered)),
        { rootMargin: `-${covered}px 0px 0px 0px` },
      );
      observer.observe(el);
      return () => observer.disconnect();
    } catch {
      return undefined;
    }
  }, [sticky]);

  useEffect(() => {
    if (!away) setPeekOpen(false);
  }, [away]);

  useEffect(() => {
    if (!peekOpen) return;
    const onPointer = (event: PointerEvent) => {
      if (!peekRef.current?.contains(event.target as Node | null)) setPeekOpen(false);
    };
    document.addEventListener('pointerdown', onPointer, true);
    return () => document.removeEventListener('pointerdown', onPointer, true);
  }, [peekOpen]);

  const heading = (
    <span className="flex min-w-0 items-center gap-2">
      <ListChecks aria-hidden="true" className="size-4.5 shrink-0 text-skill-ink" />
      <span className="truncate font-display text-[0.9375rem] font-extrabold text-ink">{title}</span>
      <span className="shrink-0 rounded-full bg-surface-3 px-2 py-0.5 text-xs font-bold tabular text-muted">{options.length}</span>
    </span>
  );
  const items = <OptionItems options={options} usedBy={usedBy} greyUsed={greyUsed} bank={bank} />;

  return (
    <>
      <section ref={panelRef} aria-label={title} className="rounded-2xl border border-line bg-surface-2">
        {mobile ? (
          <button type="button" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen((v) => !v)} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl px-4 text-left">
            {heading}
            <ChevronDown aria-hidden="true" className={cx('size-5 shrink-0 text-muted transition-transform duration-200', open && 'rotate-180')} />
          </button>
        ) : (
          <div className="flex items-center justify-between gap-3 px-4 pt-3.5">{heading}</div>
        )}
        <div id={bodyId} hidden={mobile && !open} className={cx('px-4 pb-3.5', !mobile && 'pt-2.5')}>
          {reuseNote ? <p className="mb-2 text-[0.8125rem] text-muted">{reuseNote}</p> : null}
          {items}
        </div>
      </section>
      {sticky ? (
        // Zero-height sticky rail: it takes no space, and sticks for as long as the group is on screen.
        <div ref={railRef} className="sticky z-10 h-0" style={{ top: 'var(--q-sticky-top, 0.5rem)', marginBlock: 0 }}>
          {away ? (
            <div ref={peekRef} className="q-pop relative">
              <button
                type="button"
                aria-expanded={peekOpen}
                aria-controls={peekId}
                onClick={() => setPeekOpen((v) => !v)}
                className="flex min-h-11 w-full items-center justify-between gap-3 rounded-2xl border border-line bg-surface/95 px-4 text-left shadow-raised backdrop-blur-md"
              >
                {heading}
                <ChevronDown aria-hidden="true" className={cx('size-5 shrink-0 text-muted transition-transform duration-200', peekOpen && 'rotate-180')} />
              </button>
              {peekOpen ? (
                <div id={peekId} className="q-pop absolute inset-x-0 top-full mt-1.5 max-h-[45dvh] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-surface p-3 shadow-pop">
                  {items}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
