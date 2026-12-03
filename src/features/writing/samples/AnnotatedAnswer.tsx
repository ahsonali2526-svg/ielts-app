/**
 * A band sample with its examiner annotations marked in the text: strengths in the good colour, weaknesses in the
 * warn colour. Tapping a mark opens its note (with the better version for a weakness) under the paragraph.
 */
import { Fragment, useId, useMemo, useState, type KeyboardEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, CircleCheck, TriangleAlert, X } from 'lucide-react';
import { play } from '@/lib/sound';
import { Badge, BandBadge, Card, IconButton, Switch, cx, useReducedMotion } from '@/ui';
import { annotate, countTypes, type Annotation } from '../samples';

const MARK: Record<Annotation['type'], string> = {
  strength: 'bg-good-soft decoration-good/80 hover:bg-good/20',
  weakness: 'bg-warn-soft decoration-warn decoration-wavy hover:bg-warn/25',
};
const DOT: Record<Annotation['type'], string> = { strength: 'bg-good-ink text-surface', weakness: 'bg-warn-ink text-surface' };

function Note({ a, n, onClose }: { a: Annotation; n: number; onClose?: () => void }) {
  const strength = a.type === 'strength';
  return (
    <div className={cx('rounded-2xl border border-l-4 p-4 shadow-sm', strength ? 'border-good/30 border-l-good bg-surface' : 'border-warn/35 border-l-warn bg-surface')}>
      <div className="flex items-start gap-2">
        <span className={cx('tabular grid size-6 shrink-0 place-items-center rounded-full text-xs font-extrabold', DOT[a.type])}>{n}</span>
        <p className={cx('flex-1 pt-0.5 font-display text-sm font-extrabold uppercase tracking-wide', strength ? 'text-good-ink' : 'text-warn-ink')}>
          {strength ? 'Strength' : 'Needs work'}
        </p>
        {onClose ? <IconButton size="sm" variant="ghost" icon={X} label="Close note" onClick={onClose} className="-mr-1 -mt-1" /> : null}
      </div>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink">{a.note}</p>
      {a.fix ? (
        <div className="mt-3 rounded-xl bg-good-soft px-3.5 py-2.5">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-good-ink">
            <ArrowRight aria-hidden="true" className="size-3.5" strokeWidth={2.75} /> Better
          </p>
          <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink">{a.fix}</p>
        </div>
      ) : null}
    </div>
  );
}

export interface AnnotatedAnswerProps {
  text: string;
  band: number;
  annotations: readonly Annotation[];
  /** Name of the level, e.g. "Lower". */
  level: string;
  className?: string;
}

export function AnnotatedAnswer({ text, band, annotations, level, className }: AnnotatedAnswerProps) {
  const uid = useId();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState<number | null>(null);
  const [marks, setMarks] = useState(true);
  const { paragraphs, missing } = useMemo(() => annotate(text, annotations), [text, annotations]);
  const counts = countTypes(annotations);
  const words = useMemo(() => (text.trim() ? text.trim().split(/\s+/).length : 0), [text]);
  // Number notes in reading order, so the dots read 1, 2, 3 down the page.
  const order = useMemo(() => {
    const out = new Map<number, number>();
    for (const p of paragraphs) for (const i of p.notes) if (!out.has(i)) out.set(i, out.size + 1);
    for (const i of missing) out.set(i, out.size + 1);
    return out;
  }, [paragraphs, missing]);

  const toggle = (i: number) => {
    setOpen((cur) => (cur === i ? null : i));
    play('tap');
  };
  const onKey = (e: KeyboardEvent, i: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggle(i);
    } else if (e.key === 'Escape') setOpen(null);
  };
  const close = (i: number) => {
    setOpen(null);
    try {
      document.getElementById(`${uid}-m${i}`)?.focus();
    } catch {
      /* focus is a nicety */
    }
  };

  return (
    <Card padding="none" className={cx('overflow-hidden', className)}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line/70 px-5 py-4 sm:px-6">
        <BandBadge band={band} showLabel />
        <p className="font-display text-[0.9375rem] font-extrabold text-ink">{level} answer</p>
        <span className="tabular text-sm text-muted">{words} words</span>
        <div className="ml-auto">
          <Switch checked={marks} onChange={setMarks} label="Notes" />
        </div>
      </div>
      {marks ? (
        <div className="flex flex-wrap gap-2 border-b border-line/70 bg-surface-2 px-5 py-2.5 sm:px-6">
          <Badge size="sm" tone="good" icon={CircleCheck}>{counts.strength} strengths</Badge>
          <Badge size="sm" tone="warn" icon={TriangleAlert}>{counts.weakness} to fix</Badge>
          <span className="text-xs font-medium text-muted max-sm:basis-full sm:ml-auto sm:self-center">Tap a highlight to read the note</span>
        </div>
      ) : null}

      <div className="space-y-4 px-5 py-5 font-serif text-[1.0625rem] leading-[1.8] text-ink sm:px-7 sm:py-6">
        {paragraphs.map((p) => {
          const active = open !== null && p.notes.includes(open) ? open : null;
          const a = active !== null ? annotations[active] : undefined;
          return (
            <Fragment key={p.start}>
              <p className="text-pretty">
                {p.pieces.map((piece, k) => {
                  const ann = piece.note !== null ? annotations[piece.note] : undefined;
                  if (!marks || piece.note === null || !ann) return <Fragment key={k}>{piece.text}</Fragment>;
                  const i = piece.note;
                  return (
                    <mark
                      key={k}
                      id={`${uid}-m${i}`}
                      role="button"
                      tabIndex={0}
                      aria-expanded={open === i}
                      aria-label={`${ann.type === 'strength' ? 'Strength' : 'Needs work'}: ${piece.text}`}
                      onClick={() => toggle(i)}
                      onKeyDown={(e) => onKey(e, i)}
                      className={cx(
                        'cursor-pointer rounded-md px-0.5 text-ink underline decoration-2 underline-offset-4 transition-colors [box-decoration-break:clone] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-skill',
                        MARK[ann.type],
                        open === i && 'ring-2 ring-offset-1 ring-offset-surface',
                        open === i && (ann.type === 'strength' ? 'ring-good' : 'ring-warn'),
                      )}
                    >
                      {piece.text}
                      <sup className={cx('tabular ml-0.5 inline-grid size-4 place-items-center rounded-full font-sans text-[0.625rem] font-extrabold no-underline', DOT[ann.type])}>
                        {order.get(i)}
                      </sup>
                    </mark>
                  );
                })}
              </p>
              <AnimatePresence initial={false}>
                {a && active !== null ? (
                  <motion.div
                    key={active}
                    initial={reduced ? false : { opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                    transition={{ duration: 0.22 }}
                    className="overflow-hidden font-sans"
                  >
                    <Note a={a} n={order.get(active) ?? 0} onClose={() => close(active)} />
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </Fragment>
          );
        })}
      </div>

      {marks && missing.length ? (
        <div className="space-y-3 border-t border-line/70 bg-surface-2 px-5 py-4 sm:px-6">
          <p className="text-xs font-bold uppercase tracking-wide text-faint">More notes</p>
          {missing.map((i) => {
            const a = annotations[i];
            return a ? <Note key={i} a={a} n={order.get(i) ?? 0} /> : null;
          })}
        </div>
      ) : null}
    </Card>
  );
}
