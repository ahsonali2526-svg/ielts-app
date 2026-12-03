/**
 * A typeset model answer (or band sample) with numbered paragraphs. Highlighted phrases are tappable and open a
 * note under their paragraph explaining why they work (or, for weaknesses, how to fix them).
 */
import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BookA, X } from 'lucide-react';
import { BandBadge, Badge, Card, IconButton, Switch, cx, useReducedMotion } from '@/ui';
import { findPhraseRanges, paragraphSpans, segmentText, wordCount } from './text';

export type HighlightTone = 'model' | 'strength' | 'weakness';

export interface AnswerHighlight {
  /** Verbatim phrase from the text (matched case-, quote- and whitespace-insensitively). */
  phrase: string;
  /** Why it works, or what is wrong with it. */
  why: string;
  /** `model` (default) for model answers; `strength` / `weakness` for band-sample annotations. */
  tone?: HighlightTone;
  /** A better version, shown for weaknesses. */
  fix?: string;
}

export interface ModelAnswerProps {
  text: string;
  highlights?: readonly AnswerHighlight[];
  vocabulary?: readonly { term: string; meaning: string }[];
  band?: number;
  /** Heading. Default "Model answer". */
  title?: string;
  /** Small print under the answer. Pass null to hide it. */
  note?: string | null;
  /** Start with highlights on (default) or off. */
  defaultHighlights?: boolean;
  className?: string;
}

export const TONE_MARK: Record<HighlightTone, string> = {
  model: 'bg-skill-soft decoration-skill/70',
  strength: 'bg-good-soft decoration-good/80',
  weakness: 'bg-bad-soft decoration-bad/80 decoration-wavy',
};
const TONE_DOT: Record<HighlightTone, string> = { model: 'bg-skill-ink text-surface', strength: 'bg-good-ink text-surface', weakness: 'bg-bad-ink text-surface' };
const TONE_EDGE: Record<HighlightTone, string> = { model: 'border-l-skill', strength: 'border-l-good', weakness: 'border-l-bad' };
const TONE_LABEL: Record<HighlightTone, string> = { model: 'Why it works', strength: 'Strength', weakness: 'Needs work' };

export function ModelAnswer({ text, highlights = [], vocabulary = [], band, title = 'Model answer', note = 'Written by us. The band is indicative, not an official score.', defaultHighlights = true, className }: ModelAnswerProps) {
  const uid = useId();
  const reduced = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(defaultHighlights);
  const [active, setActive] = useState<number | null>(null);

  const spans = useMemo(() => paragraphSpans(text), [text]);
  const ranges = useMemo(() => findPhraseRanges(text, highlights.map((h) => h.phrase)), [text, highlights]);
  /** Note number (1, 2, ...) per highlight index, in reading order. */
  const numberOf = useMemo(() => new Map(ranges.map((r, i) => [r.phraseIndex, i + 1])), [ranges]);
  const missing = useMemo(() => highlights.map((h, i) => ({ h, i })).filter(({ i }) => !numberOf.has(i)), [highlights, numberOf]);
  const tones = useMemo(() => [...new Set(ranges.map((r) => highlights[r.phraseIndex]?.tone ?? 'model'))], [ranges, highlights]);
  const words = useMemo(() => wordCount(text), [text]);
  const marks = show && ranges.length > 0;

  const toggle = (i: number) => setActive((cur) => (cur === i ? null : i));
  const onKey = (e: KeyboardEvent, i: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggle(i);
    } else if (e.key === 'Escape' && active === i) {
      e.preventDefault();
      setActive(null);
    }
  };
  /** Closing a note from its own button would drop focus on the page: hand it back to the highlight. */
  const close = (i: number) => {
    setActive(null);
    rootRef.current?.querySelector<HTMLElement>(`[data-highlight="${i}"]`)?.focus();
  };

  let numbered = 0;
  return (
    <Card padding="none" className={cx('min-w-0 p-4 sm:p-8', className)}>
      <div ref={rootRef}>
      <header className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="font-display text-lg font-extrabold tracking-tight text-ink">{title}</h2>
        {band !== undefined ? <BandBadge band={band} size="sm" showLabel /> : null}
        <Badge size="sm" tone="neutral">{words} words</Badge>
        {highlights.length ? (
          <Switch className="ml-auto" size="sm" checked={show} onChange={(v) => { setShow(v); setActive(null); }} label={<span className="text-sm font-semibold text-muted">Highlights</span>} />
        ) : null}
      </header>

      {marks ? (
        <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl bg-surface-2 px-4 py-2.5">
          {tones.map((t) => (
            <span key={t} className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
              {/* A tiny specimen of the highlight itself, so the key reads at a glance. */}
              <span aria-hidden="true" className={cx('rounded-md px-1.5 font-serif text-[0.9375rem] leading-6 text-ink underline decoration-2 underline-offset-4', TONE_MARK[t])}>
                Aa
              </span>
              {TONE_LABEL[t]}
            </span>
          ))}
          <span className="text-sm text-muted">Tap a highlight to see the note.</span>
        </div>
      ) : null}

      <ol className="space-y-4">
        {spans.map((span, p) => {
          const isNumbered = wordCount(span.text) >= 6;
          if (isNumbered) numbered += 1;
          const segments = segmentText(text, marks ? ranges : [], span.start, span.end);
          const open = active !== null ? ranges.find((r) => r.phraseIndex === active && r.start >= span.start && r.start < span.end) : undefined;
          const openHighlight = open ? highlights[open.phraseIndex] : undefined;
          return (
            <li key={span.start} className="grid grid-cols-[1.125rem_minmax(0,1fr)] gap-x-2 sm:grid-cols-[2.25rem_minmax(0,1fr)] sm:gap-x-3">
              <span aria-hidden="true" className="tabular pt-1 text-right font-display text-xs font-extrabold text-faint">
                {isNumbered ? numbered : ''}
              </span>
              <div className="min-w-0">
                <p className="passage whitespace-pre-line">
                  {isNumbered ? <span className="sr-only">Paragraph {numbered}. </span> : null}
                  {segments.map((seg) => {
                    if (!seg.range) return <span key={seg.start}>{seg.text}</span>;
                    const i = seg.range.phraseIndex;
                    const h = highlights[i];
                    const tone = h?.tone ?? 'model';
                    const n = numberOf.get(i) ?? 0;
                    return (
                      <mark
                        key={seg.start}
                        data-highlight={i}
                        role="button"
                        tabIndex={0}
                        aria-expanded={active === i}
                        aria-controls={active === i ? `${uid}-note-${i}` : undefined}
                        aria-label={`${seg.text}. Note ${n}: ${TONE_LABEL[tone]}`}
                        onClick={() => toggle(i)}
                        onKeyDown={(e) => onKey(e, i)}
                        className={cx(
                          'cursor-pointer rounded-md px-0.5 text-ink underline decoration-2 underline-offset-[5px] transition-[box-shadow,filter] [box-decoration-break:clone] [-webkit-box-decoration-break:clone] hover:brightness-[0.97]',
                          TONE_MARK[tone],
                          active === i && 'shadow-[0_0_0_2px_var(--skill)]',
                        )}
                      >
                        {seg.text}
                        <sup aria-hidden="true" className={cx('tabular ml-1 inline-grid size-[1.125rem] -translate-y-px place-items-center rounded-full font-sans text-xs font-bold not-italic leading-none', TONE_DOT[tone])}>
                          {n}
                        </sup>
                      </mark>
                    );
                  })}
                </p>
                <AnimatePresence initial={false}>
                  {open && openHighlight ? (
                    <motion.div
                      key={open.phraseIndex}
                      initial={reduced ? false : { opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                      transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
                      className="overflow-hidden"
                    >
                      <NoteCard id={`${uid}-note-${open.phraseIndex}`} n={numberOf.get(open.phraseIndex) ?? 0} h={openHighlight} onClose={() => close(open.phraseIndex)} />
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            </li>
          );
        })}
      </ol>

      {/* Notes whose phrase is not in the text (edited content) still teach something: list them under the answer. */}
      {show && missing.length ? (
        <div className="mt-5 space-y-2">
          {missing.map(({ h, i }) => (
            <NoteCard key={i} id={`${uid}-note-${i}`} n={0} h={h} />
          ))}
        </div>
      ) : null}

      {vocabulary.length ? (
        <section className="mt-6 border-t border-line pt-5" aria-labelledby={`${uid}-vocab`}>
          <h3 id={`${uid}-vocab`} className="mb-3 inline-flex items-center gap-2 font-display text-base font-extrabold text-ink">
            <BookA aria-hidden="true" className="size-4.5 text-skill" />
            Useful vocabulary
          </h3>
          <dl className="grid gap-2.5 sm:grid-cols-2">
            {vocabulary.map((v) => (
              <div key={v.term} className="rounded-2xl border border-line bg-surface-2 px-4 py-3">
                <dt className="font-semibold text-ink">{v.term}</dt>
                <dd className="mt-0.5 text-sm leading-relaxed text-muted">{v.meaning}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {note ? <p className="mt-5 text-xs leading-relaxed text-faint">{note}</p> : null}
      </div>
    </Card>
  );
}

function NoteCard({ id, n, h, onClose }: { id: string; n: number; h: AnswerHighlight; onClose?: () => void }) {
  const tone = h.tone ?? 'model';
  return (
    <div id={id} role="note" className={cx('mt-3 flex gap-3 rounded-2xl border border-l-4 border-line bg-surface-2 p-4', TONE_EDGE[tone])}>
      {n > 0 ? (
        <span aria-hidden="true" className={cx('tabular grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold', TONE_DOT[tone])}>{n}</span>
      ) : null}
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold uppercase tracking-wide text-faint">{TONE_LABEL[tone]}</p>
        <p className="mt-1 font-serif text-[1rem] italic leading-snug text-ink">"{h.phrase}"</p>
        <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted">{h.why}</p>
        {h.fix ? (
          <p className="mt-2 rounded-xl bg-good-soft px-3 py-2 text-[0.9375rem] leading-relaxed text-good-ink">
            <span className="font-bold">Try: </span>
            {h.fix}
          </p>
        ) : null}
      </div>
      {onClose ? <IconButton label="Close note" icon={X} size="sm" className="-mr-2 -mt-2" onClick={onClose} /> : null}
    </div>
  );
}
