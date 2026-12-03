/**
 * Small study pieces shared by the Part 1, cue card and simulator screens: a sample answer with "listen" and the
 * topic's words marked, the vocabulary list with pronunciation buttons, a tip call-out and the Part 3 function tag.
 */
import { useMemo, type ReactNode } from 'react';
import { BookA, Lightbulb, Quote } from 'lucide-react';
import { SpeakButton } from '@/engine/audio';
import { findPhraseRanges, segmentText } from '@/engine/writing';
import { Badge, Card, cx } from '@/ui';
import { paragraphs } from '@/content/text';
import { functionMeta } from '../logic/functions';

export interface Term {
  term: string;
  meaning: string;
}

export function SampleAnswer({ text, terms = [], title = 'Sample answer', fn, className }: { text: string; terms?: readonly Term[]; title?: string; fn?: string; className?: string }) {
  const paras = useMemo(() => paragraphs(text), [text]);
  const phrases = useMemo(() => terms.map((t) => t.term), [terms]);
  return (
    <Card tone="soft" padding="none" className={cx('p-5 sm:p-6', className)}>
      <header className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="grid size-9 place-items-center rounded-xl bg-surface text-skill-ink shadow-card">
          <Quote aria-hidden="true" className="size-4.5" />
        </span>
        <h3 className="font-display text-lg font-extrabold tracking-tight text-ink">{title}</h3>
        {fn ? <FunctionTag fn={fn} /> : null}
        <SpeakButton text={text} size="sm" variant="solid" label="Listen to the sample answer" className="ml-auto" />
      </header>
      <div className="flex flex-col gap-3 text-[1.0625rem] leading-relaxed text-ink">
        {paras.map((p, i) => (
          <p key={i}>
            <Marked text={p} phrases={phrases} />
          </p>
        ))}
      </div>
      <p className="mt-4 text-sm text-muted">Borrow the ideas and phrases, not the whole answer. Examiners notice memorised speech.</p>
    </Card>
  );
}

function Marked({ text, phrases }: { text: string; phrases: readonly string[] }) {
  const parts = useMemo(() => segmentText(text, findPhraseRanges(text, phrases)), [text, phrases]);
  return (
    <>
      {parts.map((s, i) =>
        s.range ? (
          <mark key={i} className="rounded-md bg-surface px-1 font-semibold text-skill-ink underline decoration-skill/50 decoration-2 underline-offset-4">
            {s.text}
          </mark>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </>
  );
}

export function VocabList({ terms, title = 'Useful words', className }: { terms: readonly Term[]; title?: string; className?: string }) {
  if (terms.length === 0) return null;
  return (
    <Card className={cx('flex flex-col gap-3', className)}>
      <h3 className="flex items-center gap-2 font-display text-base font-extrabold text-ink">
        <BookA aria-hidden="true" className="size-4.5 text-skill" />
        {title}
        <Badge size="sm" tone="skill" className="ml-auto">
          {terms.length}
        </Badge>
      </h3>
      <ul className="flex flex-col divide-y divide-line">
        {terms.map((t) => (
          <li key={t.term} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
            <SpeakButton text={t.term} size="sm" variant="ghost" className="-ml-1 shrink-0" />
            <span className="min-w-0 pt-1">
              <span className="block font-semibold text-ink">{t.term}</span>
              <span className="block text-sm leading-snug text-muted">{t.meaning}</span>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function Tip({ children, title = 'Tip', className }: { children: ReactNode; title?: string; className?: string }) {
  return (
    <div className={cx('flex gap-3 rounded-2xl border border-warn/30 bg-warn-soft p-4', className)}>
      <Lightbulb aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-warn-ink" />
      <div className="min-w-0 text-[0.9375rem] leading-relaxed text-ink">
        <p className="font-display text-sm font-extrabold text-warn-ink">{title}</p>
        {children}
      </div>
    </div>
  );
}

export function FunctionTag({ fn, size = 'sm' }: { fn: string; size?: 'sm' | 'md' }) {
  const meta = functionMeta(fn);
  return (
    <Badge size={size} tone="skill" icon={meta.icon}>
      {meta.label}
    </Badge>
  );
}

/** Starter frames for a Part 3 function, as chips. */
export function FrameChips({ fn, className }: { fn: string; className?: string }) {
  const meta = functionMeta(fn);
  return (
    <div className={cx('flex flex-wrap items-center gap-2', className)}>
      <span className="text-sm font-semibold text-muted">Try starting with:</span>
      {meta.frames.map((f) => (
        <span key={f} className="rounded-full border border-line bg-surface px-3 py-1 text-sm font-medium text-ink">
          {f}
        </span>
      ))}
    </div>
  );
}
