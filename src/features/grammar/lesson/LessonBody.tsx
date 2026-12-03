/**
 * The readable part of a lesson: why it matters, the numbered sections (markdown bodies plus example cards you can
 * listen to), the typical mistakes and the "use it in the test" tips.
 */
import { memo } from 'react';
import { Check, Lightbulb, Quote, X } from 'lucide-react';
import type { GrammarLesson } from '@/content';
import { SpeakButton } from '@/engine/audio';
import { Card, Prose, cx } from '@/ui';
import { sectionId, sortTips, TIP_META } from '../logic';
import { TIP_ICONS } from '../meta';

export function WhyItMatters({ text }: { text: string }) {
  return (
    <Card tone="skill" className="relative overflow-hidden">
      <div className="sm:flex sm:gap-4">
        <span aria-hidden="true" className="hidden size-11 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-card sm:grid">
          <Lightbulb className="size-5.5" />
        </span>
        <div className="min-w-0">
          <h2 className="flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight text-ink">
            {/* Phones: the icon sits beside the heading so the text gets the full width. */}
            <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-card sm:hidden">
              <Lightbulb className="size-4.5" />
            </span>
            Why it matters
          </h2>
          <p className="mt-2 text-base leading-relaxed text-ink/85 sm:mt-1">{text}</p>
        </div>
      </div>
    </Card>
  );
}

type Section = GrammarLesson['sections'][number];

export const LessonSection = memo(function LessonSection({ section, index }: { section: Section; index: number }) {
  return (
    <section id={sectionId(index)} aria-labelledby={`${sectionId(index)}-h`} className="scroll-mt-24">
      <h2 id={`${sectionId(index)}-h`} className="flex items-start gap-3 font-display text-xl leading-snug font-extrabold tracking-tight text-ink sm:text-[1.375rem]">
        <span aria-hidden="true" className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-skill-soft font-display text-[0.9375rem] font-extrabold text-skill-ink tabular ring-1 ring-skill/15">
          {index + 1}
        </span>
        <span className="min-w-0">{section.heading}</span>
      </h2>
      <Prose md={section.body} className="mt-3" />
      {section.examples && section.examples.length > 0 ? (
        <ul className="mt-5 grid gap-3" aria-label="Examples">
          {section.examples.map((ex, i) => (
            <li key={i} className="group relative flex gap-3 rounded-2xl border border-line bg-surface py-3.5 pr-3 pl-4 shadow-card">
              <span aria-hidden="true" className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-linear-to-b from-skill-from to-skill-to" />
              <Quote aria-hidden="true" className="mt-1 size-4 shrink-0 text-skill" />
              <div className="min-w-0 flex-1">
                <p className="font-serif text-[1.0625rem] leading-relaxed text-ink">{ex.en}</p>
                {ex.note ? <p className="mt-1 text-sm leading-relaxed text-muted">{ex.note}</p> : null}
              </div>
              <SpeakButton text={ex.en} size="sm" variant="ghost" label="Listen to the example" className="shrink-0 self-start" />
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
});

export function TypicalMistakes({ mistakes, id }: { mistakes: GrammarLesson['mistakes']; id?: string }) {
  return (
    <section id={id} aria-labelledby="lesson-mistakes-h" className="scroll-mt-24">
      <h2 id="lesson-mistakes-h" className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-[1.375rem]">
        Typical mistakes
      </h2>
      <p className="mt-1 text-[0.9375rem] text-muted">Examiners see these every day. Spot them in your own writing.</p>
      <ul className="mt-4 grid gap-3 md:grid-cols-2">
        {mistakes.map((m, i) => (
          <li key={i}>
            <MistakeCard wrong={m.wrong} right={m.right} why={m.why} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Wrong (struck through, bad colour) above right (good colour) and the reason. Shared with the mistakes bank. */
export const MistakeCard = memo(function MistakeCard({ wrong, right, why, label, className }: { wrong: string; right: string; why: string; label?: string; className?: string }) {
  return (
    <Card padding="none" className={cx('flex h-full flex-col overflow-hidden', className)}>
      {label ? <p className="px-4 pt-3.5 text-xs font-bold tracking-wide text-skill-ink uppercase">{label}</p> : null}
      <div className={cx('flex gap-2.5 px-4 pb-2', label ? 'pt-2' : 'pt-4')}>
        <span aria-hidden="true" className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-bad-soft text-bad-ink">
          <X className="size-3.5" strokeWidth={3} />
        </span>
        <p className="min-w-0 text-[0.9375rem] leading-relaxed text-bad-ink">
          <span className="sr-only">Wrong: </span>
          <del className="decoration-bad/70 decoration-2">{wrong}</del>
        </p>
      </div>
      <div className="flex gap-2.5 px-4 pb-3">
        <span aria-hidden="true" className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-good-soft text-good-ink">
          <Check className="size-3.5" strokeWidth={3} />
        </span>
        <p className="min-w-0 text-[0.9375rem] leading-relaxed font-semibold text-good-ink">
          <span className="sr-only">Right: </span>
          {right}
        </p>
      </div>
      <p className="mt-auto border-t border-line bg-surface-2 px-4 py-3 text-sm leading-relaxed text-muted">{why}</p>
    </Card>
  );
});

export function TestTips({ tips, module }: { tips: GrammarLesson['ieltsUse']; module: 'academic' | 'general' }) {
  const ordered = sortTips(tips, module);
  return (
    <section aria-labelledby="lesson-tips-h">
      <h2 id="lesson-tips-h" className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-[1.375rem]">
        Use it in the test
      </h2>
      <p className="mt-1 text-[0.9375rem] text-muted">Where this grammar earns you marks, task by task.</p>
      <ul className="mt-4 grid gap-3 md:grid-cols-2">
        {ordered.map((t, i) => {
          const Icon = TIP_ICONS[t.where];
          const meta = TIP_META[t.where];
          return (
            <li key={i}>
              <Card className="flex h-full flex-col gap-3">
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-skill-soft text-skill-ink">
                    <Icon className="size-5" />
                  </span>
                  <div className="min-w-0 leading-tight">
                    <p className="font-display font-extrabold text-ink">{meta.label}</p>
                    <p className="text-[0.8125rem] text-muted">{meta.detail}</p>
                  </div>
                </div>
                <p className="text-[0.9375rem] leading-relaxed text-ink">{t.tip}</p>
                <div className="mt-auto flex items-start gap-2 rounded-2xl bg-surface-2 p-3">
                  <p className="min-w-0 flex-1 font-serif text-[0.9375rem] leading-relaxed text-ink italic">{t.example}</p>
                  <SpeakButton text={t.example} size="sm" variant="ghost" label="Listen to the example" className="shrink-0" />
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
