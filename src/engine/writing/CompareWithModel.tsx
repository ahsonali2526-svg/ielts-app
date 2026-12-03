/**
 * Your answer beside a model answer (stacked on phones): word counts, paragraph structure drawn to the same scale,
 * a few headline numbers and plain-English differences, then both texts.
 */
import { useId, useMemo, useState } from 'react';
import { ChevronDown, GitCompareArrows, PenLine, Sparkles } from 'lucide-react';
import { BandBadge, Badge, Card, EmptyState, cx, useMediaQuery } from '@/ui';
import { analyzeWriting } from './analyze';
import { NumberTile } from './feedbackParts';
import { paragraphSpans, preview, wordCount } from './text';
import type { WritingAnalysis, WritingTaskKind } from './types';

export interface CompareWithModelProps {
  yours: string;
  model: string;
  task?: WritingTaskKind;
  modelBand?: number;
  yoursLabel?: string;
  modelLabel?: string;
  className?: string;
}

interface Side {
  key: 'yours' | 'model';
  label: string;
  text: string;
  a: WritingAnalysis;
  paras: { text: string; words: number }[];
}

/** Plain-English differences between the two answers (at most four). */
export function compareInsights(yours: WritingAnalysis, model: WritingAnalysis): string[] {
  const out: string[] = [];
  if (yours.words === 0) return out;
  const diff = model.words - yours.words;
  if (Math.abs(diff) >= 15) out.push(diff > 0 ? `The model is ${diff} words longer than yours.` : `Yours is ${-diff} words longer than the model.`);
  if (yours.paragraphs !== model.paragraphs) out.push(`The model uses ${model.paragraphs} paragraphs; you used ${yours.paragraphs}.`);
  const sentenceGap = model.avgSentenceLength - yours.avgSentenceLength;
  if (Math.abs(sentenceGap) >= 4) {
    out.push(
      sentenceGap > 0
        ? `The model's sentences are longer on average (${model.avgSentenceLength} words against your ${yours.avgSentenceLength}), so it combines more ideas per sentence.`
        : `Your sentences are longer on average (${yours.avgSentenceLength} words against ${model.avgSentenceLength}). Check that each one stays clear.`,
    );
  }
  const openGap = yours.linkers.initialShare - model.linkers.initialShare;
  if (openGap >= 0.2) out.push(`You open ${Math.round(yours.linkers.initialShare * 100)}% of sentences with a linking word; the model opens ${Math.round(model.linkers.initialShare * 100)}%.`);
  if (model.overview?.found && !yours.overview?.found) out.push('The model has a clear "Overall" overview; yours does not seem to.');
  if (model.position?.intro.length && !yours.position?.intro.length) out.push('The model states its position in the introduction; yours does not seem to.');
  return out.slice(0, 4);
}

function sideOf(key: Side['key'], label: string, text: string, task: WritingTaskKind): Side {
  const a = analyzeWriting(text, task);
  const paras = paragraphSpans(text)
    .map((p) => ({ text: p.text, words: wordCount(p.text) }))
    .filter((p) => p.words >= 6 || task !== 'letter');
  return { key, label, text, a, paras };
}

export function CompareWithModel({ yours, model, task = 'task2', modelBand, yoursLabel = 'Your answer', modelLabel = 'Model answer', className }: CompareWithModelProps) {
  const sides = useMemo(() => [sideOf('yours', yoursLabel, yours, task), sideOf('model', modelLabel, model, task)] as const, [yours, model, task, yoursLabel, modelLabel]);
  const insights = useMemo(() => compareInsights(sides[0].a, sides[1].a), [sides]);
  const scale = Math.max(1, ...sides.flatMap((s) => s.paras.map((p) => p.words)));

  return (
    <div className={cx('space-y-4', className)}>
      {insights.length ? (
        <Card tone="skill" padding="md">
          <h2 className="mb-2.5 inline-flex items-center gap-2 font-display text-base font-extrabold text-ink">
            <GitCompareArrows aria-hidden="true" className="size-5 text-skill" />
            What is different
          </h2>
          <ul className="space-y-1.5">
            {insights.map((s) => (
              <li key={s} className="flex gap-2.5 text-[0.9375rem] leading-relaxed text-ink">
                <Sparkles aria-hidden="true" className="mt-1 size-4 shrink-0 text-skill" />
                {s}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      <div className="grid items-start gap-4 md:grid-cols-2">
        {sides.map((side) => (
          <SideCard key={side.key} side={side} scale={scale} band={side.key === 'model' ? modelBand : undefined} />
        ))}
      </div>
    </div>
  );
}

function SideCard({ side, scale, band }: { side: Side; scale: number; band?: number }) {
  const uid = useId();
  const wide = useMediaQuery('(min-width: 768px)');
  const [open, setOpen] = useState<boolean | null>(null);
  const expanded = open ?? wide;
  const { a } = side;
  const isModel = side.key === 'model';

  return (
    <Card as="section" padding="none" className="min-w-0 overflow-hidden" aria-label={side.label}>
      <header className={cx('flex flex-wrap items-center gap-2 border-b border-line/80 px-5 py-4', isModel ? 'bg-skill-soft' : 'bg-surface-2')}>
        <PenLine aria-hidden="true" className={cx('size-4.5', isModel ? 'text-skill-ink' : 'text-muted')} />
        <h3 className="font-display text-base font-extrabold text-ink">{side.label}</h3>
        <div className="ml-auto flex items-center gap-2">
          {band !== undefined ? <BandBadge band={band} size="sm" showLabel /> : null}
          <Badge size="sm" tone="neutral">{a.words} words</Badge>
        </div>
      </header>
      {a.words === 0 ? (
        <div className="p-5">
          <EmptyState compact title="Nothing here yet" body="Write your answer first, then compare it with the model." />
        </div>
      ) : (
        <div className="space-y-5 p-5">
          <div className="grid grid-cols-2 gap-2.5">
            <NumberTile label="Paragraphs" value={a.paragraphs} />
            <NumberTile label="Sentences" value={a.sentences} hint={`About ${Math.round(a.avgSentenceLength)} words each`} />
            <NumberTile label="Linking words" value={a.linkers.total} hint={`${Math.round(a.linkers.initialShare * 100)}% open a sentence`} />
            <NumberTile label="Word variety" value={a.words >= 80 ? Math.round(a.lexical.mattr * 100) : '–'} unit={a.words >= 80 ? '%' : undefined} />
          </div>
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-faint">Structure</p>
            <ol className="space-y-2">
              {side.paras.map((p, i) => (
                <li key={i} className="grid grid-cols-[1.5rem_minmax(0,1fr)_2.25rem] items-center gap-2">
                  <span className="tabular text-right font-display text-xs font-extrabold text-faint" aria-hidden="true">{i + 1}</span>
                  <div className="min-w-0">
                    <div className="h-2.5 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
                      <div className={cx('h-full rounded-full', isModel ? 'bg-linear-to-r from-skill-from to-skill-to' : 'bg-line-strong')} style={{ width: `${Math.max(4, (p.words / scale) * 100)}%` }} />
                    </div>
                    <p className="mt-1 truncate text-xs text-muted">
                      <span className="sr-only">Paragraph {i + 1}, {p.words} words: </span>
                      {preview(p.text, 7)}
                    </p>
                  </div>
                  <span className="tabular text-right text-xs font-bold text-muted" aria-hidden="true">{p.words}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="border-t border-line pt-4">
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={`${uid}-text`}
              onClick={() => setOpen(!expanded)}
              className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl text-left font-display text-sm font-extrabold text-ink"
            >
              {expanded ? 'Hide the text' : 'Read the text'}
              <ChevronDown aria-hidden="true" className={cx('size-4.5 text-muted transition-transform duration-200', expanded && 'rotate-180')} />
            </button>
            <div id={`${uid}-text`} hidden={!expanded} className="mt-2 space-y-3">
              {paragraphSpans(side.text).map((p) => (
                <p key={p.start} className="passage whitespace-pre-line text-[0.98rem]">{p.text}</p>
              ))}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
