import { Fragment, useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { Eraser, Highlighter } from 'lucide-react';
import type { ReadingText } from '@/content';
import { cx, useReducedMotion } from '@/ui';
import { mergeSpans, pieces, subtractSpan, isCovered, type Span } from './highlight';
import { DocumentFrame } from './passage/formats';
import { anchorRect, clearSelection, currentRange, isCoarsePointer, spansFromRange } from './passage/selection';
import { locateQuote } from './quote';
import './questions.css';

export interface PassageViewProps {
  texts: readonly ReadingText[];
  /** Evidence to find, scroll to and flash (whitespace, case and quote-mark insensitive). */
  highlightQuote?: string | null;
  /** Change this to flash the same quote again (e.g. a counter bumped on every "Show in text"). */
  flashKey?: number;
  /** Text size multiplier (settings.fontScale), 1 = 17px. */
  fontScale?: number;
  /** Let the learner highlight by selecting text (default true). */
  highlighting?: boolean;
  className?: string;
}

type Marks = Record<string, Span[]>;
interface Pending {
  spans: Record<string, Span>;
  remove: boolean;
  top: number;
  bottom: number;
  left: number;
  /** Came from a text selection (hide it when the selection goes) rather than a tap on a highlight. */
  fromSelection: boolean;
}
interface Flash {
  key: string;
  span: Span;
  token: number;
}

function ParaText({ id, text, spans, flash }: { id: string; text: string; spans: readonly Span[]; flash: Flash | null }) {
  const hit = flash?.key === id ? flash : null;
  return (
    <span data-para={id}>
      {pieces(text, spans, hit?.span).map((piece) =>
        piece.marked || piece.flash ? (
          <mark
            key={`${piece.start}-${hit?.token ?? 0}`}
            data-para-key={id}
            data-start={piece.start}
            data-flash={piece.flash || undefined}
            className={cx(piece.marked && 'q-mark', piece.flash && 'q-flash')}
          >
            {piece.text}
          </mark>
        ) : (
          <Fragment key={piece.start}>{piece.text}</Fragment>
        ),
      )}
    </span>
  );
}

/**
 * A reading passage (or a listening transcript) set like the exam: titles, everyday-document frames for General
 * Training texts, paragraph letters, serif type. Learners highlight by selecting text, as on the computer test.
 */
export function PassageView({ texts, highlightQuote, flashKey, fontScale = 1, highlighting = true, className }: PassageViewProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const [marks, setMarks] = useState<Marks>({});
  const [pending, setPending] = useState<Pending | null>(null);
  const [flash, setFlash] = useState<Flash | null>(null);
  const reduce = useReducedMotion();
  const count = Object.values(marks).reduce((sum, list) => sum + list.length, 0);

  // Find the quote whenever it (or the flash key) changes.
  useEffect(() => {
    if (!highlightQuote) {
      setFlash(null);
      return;
    }
    const flat = texts.flatMap((t, ti) => t.paragraphs.map((p, pi) => ({ key: `${ti}:${pi}`, text: p.text })));
    const hit = locateQuote(flat.map((f) => f.text), highlightQuote);
    const where = hit ? flat[hit.index] : undefined;
    setFlash(hit && where ? { key: where.key, span: [hit.start, hit.end], token: Date.now() } : null);
  }, [highlightQuote, flashKey, texts]);

  useEffect(() => {
    if (!flash) return;
    const el = rootRef.current?.querySelector<HTMLElement>('[data-flash]');
    try {
      el?.scrollIntoView?.({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    } catch {
      /* scrolling is a nicety */
    }
  }, [flash, reduce]);

  const readSelection = useCallback(() => {
    const root = rootRef.current;
    if (!root || !highlighting) return;
    const range = currentRange(root);
    if (!range) return;
    const spans = spansFromRange(root, range);
    const keys = Object.keys(spans);
    if (!keys.length) return;
    const remove = keys.every((k) => {
      const span = spans[k];
      return span ? isCovered(marks[k] ?? [], span) : false;
    });
    const rect = anchorRect(range, root);
    setPending({ spans, remove, top: rect.top, bottom: rect.bottom, left: rect.left + rect.width / 2, fromSelection: true });
  }, [marks, highlighting]);

  // The latest reader for listeners that live across renders.
  const readRef = useRef(readSelection);
  useEffect(() => {
    readRef.current = readSelection;
  }, [readSelection]);
  const pointerDown = useRef(false);
  // Two timers: a pointer release reads at once, a selection change reads once it settles. Neither delays the other.
  const timers = useRef<{ up?: number; settle?: number }>({});
  const readSoon = useCallback((which: 'up' | 'settle') => {
    window.clearTimeout(timers.current[which]);
    timers.current[which] = window.setTimeout(() => readRef.current(), which === 'up' ? 0 : 250);
  }, []);
  useEffect(() => {
    const pending = timers.current;
    return () => {
      window.clearTimeout(pending.up);
      window.clearTimeout(pending.settle);
    };
  }, []);

  // Phones select with a long press and drag handles, which never send a pointerup to the passage: follow the
  // selection itself (settled for a moment) so the Highlight button appears there too, and tracks handle drags.
  useEffect(() => {
    if (!highlighting) return;
    const onSelection = () => {
      const root = rootRef.current;
      if (pointerDown.current || !root || !currentRange(root)) return;
      readSoon('settle');
    };
    const onUp = () => {
      pointerDown.current = false;
    };
    document.addEventListener('selectionchange', onSelection);
    document.addEventListener('pointerup', onUp, true);
    document.addEventListener('pointercancel', onUp, true);
    return () => {
      document.removeEventListener('selectionchange', onSelection);
      document.removeEventListener('pointerup', onUp, true);
      document.removeEventListener('pointercancel', onUp, true);
    };
  }, [highlighting, readSoon]);

  // Hide the toolbar when the selection goes away, the learner presses elsewhere or Esc is pressed. Scrolling
  // carries it along with the selection (and hides it once the selection leaves the screen).
  const open = pending !== null;
  const fromSelection = pending?.fromSelection ?? false;
  useEffect(() => {
    if (!open) return;
    const root = rootRef.current;
    const hide = () => setPending(null);
    const onSelection = () => {
      if (fromSelection && root && !currentRange(root)) hide();
    };
    const onPointer = (event: PointerEvent) => {
      if (!toolbarRef.current?.contains(event.target as Node | null)) hide();
    };
    const onScroll = () => {
      const range = fromSelection && root ? currentRange(root) : null;
      if (!range || !root) return hide();
      const rect = anchorRect(range, root);
      if (rect.bottom < 0 || rect.top > window.innerHeight) return hide();
      // Move the button straight in the DOM: a state update would re-render the whole passage on every scroll frame.
      const el = toolbarRef.current;
      if (!el) return;
      const at = placeToolbar({ top: rect.top, bottom: rect.bottom, left: rect.left + rect.width / 2 });
      el.style.top = `${at.top}px`;
      el.style.left = `${at.left}px`;
    };
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && hide();
    document.addEventListener('selectionchange', onSelection);
    document.addEventListener('pointerdown', onPointer, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('selectionchange', onSelection);
      document.removeEventListener('pointerdown', onPointer, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, fromSelection]);

  const apply = () => {
    if (!pending) return;
    setMarks((prev) => {
      const next: Marks = { ...prev };
      for (const [key, span] of Object.entries(pending.spans)) {
        next[key] = pending.remove ? subtractSpan(prev[key] ?? [], span) : mergeSpans([...(prev[key] ?? []), span]);
      }
      return next;
    });
    clearSelection();
    setPending(null);
  };

  // Tapping a highlight (without selecting) offers to remove it.
  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    const root = rootRef.current;
    if (!root || !highlighting || currentRange(root)) return;
    const mark = (event.target as HTMLElement).closest<HTMLElement>('mark.q-mark');
    const key = mark?.dataset.paraKey;
    const start = Number(mark?.dataset.start);
    if (!mark || !key || Number.isNaN(start)) return;
    const span = mergeSpans(marks[key] ?? []).find(([a, b]) => a <= start && b > start);
    if (!span) return;
    const rect = mark.getBoundingClientRect();
    setPending({ spans: { [key]: span }, remove: true, top: rect.top, bottom: rect.bottom, left: rect.left + rect.width / 2, fromSelection: false });
  };

  const toolbarStyle: CSSProperties | undefined = pending ? { position: 'fixed', transform: 'translateX(-50%)', ...placeToolbar(pending) } : undefined;

  return (
    <div className={cx('min-w-0', className)}>
      {highlighting ? (
        <div className="mb-4 flex min-h-9 flex-wrap items-center justify-between gap-2 text-[0.8125rem] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Highlighter aria-hidden="true" className="size-4 text-skill-ink" />
            Select words to highlight them.
          </span>
          {count ? (
            <button type="button" onClick={() => setMarks({})} className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 font-semibold text-ink transition-colors hover:bg-surface-2">
              <Eraser aria-hidden="true" className="size-4" />
              Clear {count === 1 ? 'highlight' : `${count} highlights`}
            </button>
          ) : null}
        </div>
      ) : null}
      <div
        ref={rootRef}
        className="passage space-y-8"
        style={{ fontSize: `${1.0625 * fontScale}rem` }}
        onPointerDown={() => {
          pointerDown.current = true;
        }}
        onPointerUp={() => {
          pointerDown.current = false;
          readSoon('up');
        }}
        onKeyUp={(event) => event.shiftKey && readSelection()}
        onClick={onClick}
      >
        {texts.map((text, ti) => (
          <DocumentFrame key={ti} text={text} index={ti}>
            <TextBody text={text} ti={ti} marks={marks} flash={flash} />
          </DocumentFrame>
        ))}
      </div>
      {pending && typeof document !== 'undefined'
        ? createPortal(
            <div ref={toolbarRef} style={toolbarStyle} className="q-pop z-[70]">
              <button
                type="button"
                // Keep the selection alive while the button is pressed.
                onPointerDown={(event) => event.preventDefault()}
                onMouseDown={(event) => event.preventDefault()}
                onClick={apply}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 font-sans text-sm font-semibold text-surface shadow-pop transition-transform active:scale-95"
              >
                {pending.remove ? <Eraser aria-hidden="true" className="size-4" /> : <Highlighter aria-hidden="true" className="size-4" />}
                {pending.remove ? 'Remove highlight' : 'Highlight'}
              </button>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

/** Above the words with a mouse; below them on touch screens, where the system menu takes the space above. */
function placeToolbar(anchor: { top: number; bottom: number; left: number }): { top: number; left: number } {
  const vw = typeof window === 'undefined' ? 1024 : window.innerWidth;
  const vh = typeof window === 'undefined' ? 768 : window.innerHeight;
  const below = anchor.bottom + 36;
  const above = anchor.top - 52;
  const top = isCoarsePointer() ? (below <= vh - 56 ? below : Math.max(8, above)) : above > 12 ? above : anchor.bottom + 10;
  return { top, left: Math.min(Math.max(anchor.left, 96), vw - 96) };
}

type Para = ReadingText['paragraphs'][number];

/** Paragraphs in runs, so consecutive bullet lines share one list. */
function TextBody({ text, ti, marks, flash }: { text: ReadingText; ti: number; marks: Marks; flash: Flash | null }) {
  const labelled = text.paragraphs.some((p) => p.label);
  const runs: { bullets: boolean; items: { p: Para; i: number }[] }[] = [];
  text.paragraphs.forEach((p, i) => {
    const bullets = p.style === 'bullet';
    const last = runs[runs.length - 1];
    if (bullets && last?.bullets) last.items.push({ p, i });
    else runs.push({ bullets, items: [{ p, i }] });
  });
  const para = (p: Para, i: number) => <ParaText id={`${ti}:${i}`} text={p.text} spans={marks[`${ti}:${i}`] ?? []} flash={flash} />;

  return (
    <div className="space-y-[0.95em]">
      {runs.map((run, r) => {
        if (run.bullets)
          return (
            <ul key={r} className={cx('space-y-1.5', labelled && 'pl-11')}>
              {run.items.map(({ p, i }) => (
                <li key={i} className="flex gap-3">
                  <span aria-hidden="true" className="mt-[0.7em] size-1.5 shrink-0 rounded-full bg-skill" />
                  <span className="min-w-0">{para(p, i)}</span>
                </li>
              ))}
            </ul>
          );
        const first = run.items[0];
        if (!first) return null;
        const { p, i } = first;
        if (p.style === 'heading')
          return (
            <h3 key={r} className={cx('pt-1 font-display text-[1.02em] font-extrabold leading-snug tracking-tight text-ink', labelled && 'pl-11')}>
              {para(p, i)}
            </h3>
          );
        if (p.style === 'note')
          return (
            <p key={r} className={cx('font-sans text-[0.84em] leading-relaxed text-muted', labelled && 'pl-11')}>
              {para(p, i)}
            </p>
          );
        if (!labelled) return <p key={r}>{para(p, i)}</p>;
        return (
          <div key={r} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3" data-paragraph={p.label}>
            {p.label ? (
              <span className="mt-[0.2em] grid size-7 place-items-center rounded-lg bg-skill-soft font-display text-sm font-extrabold text-skill-ink" aria-label={`Paragraph ${p.label}`}>
                {p.label}
              </span>
            ) : (
              <span />
            )}
            <p>{para(p, i)}</p>
          </div>
        );
      })}
    </div>
  );
}
