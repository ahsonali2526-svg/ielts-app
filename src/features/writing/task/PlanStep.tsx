/**
 * Plan: questions to think about first, a paragraph structure with word targets, the right register for letters,
 * then "Need ideas?" hints revealed one at a time (easiest nudge first, full plan last).
 */
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, BookOpen, Eye, HelpCircle, Lightbulb, ListChecks, Sparkle } from 'lucide-react';
import { play } from '@/lib/sound';
import { Badge, Button, Card, ProgressBar, SectionTitle, useReducedMotion } from '@/ui';
import { guideArticleFor, structureFor, thinkFirst, TONE_GUIDE } from '../guides';
import { toneLabel } from '../labels';
import { hintProgress, revealOne } from '../steps';
import { hintsFor, subtypeOf, tipsFor, type Hint, type LoadedTask } from '../taskModel';

function ThinkFirst({ questions }: { questions: readonly string[] }) {
  return (
    <Card padding="none" className="p-5 sm:p-6">
      <SectionTitle as="h3" icon={HelpCircle} title="Think first" subtitle="Two minutes on these makes the writing faster." />
      <ol className="space-y-2.5">
        {questions.map((q, i) => (
          <li key={q} className="flex gap-3 text-[0.9375rem] leading-relaxed text-ink">
            <span className="tabular grid size-7 shrink-0 place-items-center rounded-full bg-skill-soft font-display text-sm font-extrabold text-skill-ink">{i + 1}</span>
            <span className="pt-0.5">{q}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function Structure({ task }: { task: LoadedTask }) {
  const steps = structureFor(task.kind, subtypeOf(task));
  return (
    <Card padding="none" className="p-5 sm:p-6">
      <SectionTitle as="h3" icon={ListChecks} title="A shape that works" subtitle="One idea per paragraph. The word targets are a guide, not a rule." />
      <ol className="relative space-y-2">
        {steps.map((s, i) => (
          <li key={s.label} className="relative flex gap-3 rounded-2xl border border-line/70 bg-surface-2 p-3 sm:p-3.5">
            <span
              aria-hidden="true"
              className="w-1.5 shrink-0 rounded-full bg-linear-to-b from-skill-from to-skill-to"
              style={{ opacity: 1 - i * (0.5 / Math.max(1, steps.length - 1)) }}
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p className="font-display text-[0.9375rem] font-extrabold text-ink">{s.label}</p>
                {s.words ? <span className="tabular text-xs font-bold text-muted">{s.words} words</span> : null}
              </div>
              <p className="mt-0.5 text-sm leading-relaxed text-muted">{s.what}</p>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function ToneCard({ tone }: { tone: string }) {
  const guide = TONE_GUIDE[tone];
  if (!guide) return null;
  const rows: [string, string][] = [['Greeting', guide.greeting], ['Sign-off', guide.signOff], ['Your name', guide.name], ['Contractions', guide.contractions]];
  return (
    <Card tone="skill" padding="none" className="p-5 sm:p-6">
      <div className="mb-3 flex items-center gap-2">
        <Badge tone="skill" variant="solid">{toneLabel(tone)}</Badge>
        <p className="font-display text-[0.9375rem] font-extrabold text-ink">The right register</p>
      </div>
      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k} className="rounded-xl bg-surface/80 px-3 py-2">
            <dt className="text-xs font-bold uppercase tracking-wide text-faint">{k}</dt>
            <dd className="mt-0.5 text-sm font-semibold text-ink">{v}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function HintBody({ hint }: { hint: Hint }) {
  return (
    <>
      {hint.body ? <p className="text-[0.9375rem] leading-relaxed text-ink">{hint.body}</p> : null}
      {hint.points?.length ? (
        <ul className="space-y-1.5">
          {hint.points.map((p, i) => (
            <li key={`${p.label ?? ''}-${i}`} className="flex gap-2 text-[0.9375rem] leading-relaxed text-ink">
              <span aria-hidden="true" className="mt-2.5 size-1.5 shrink-0 rounded-full bg-skill" />
              <span>
                {p.label ? <strong className="font-bold">{p.label}: </strong> : null}
                {p.text}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

function Hints({ hints }: { hints: readonly Hint[] }) {
  const [shown, setShown] = useState(0);
  const reduced = useReducedMotion();
  const progress = hintProgress(shown, hints.length);
  if (!hints.length) return null;
  const more = () => {
    setShown((n) => revealOne(n, hints.length));
    play('flip');
  };
  return (
    <Card padding="none" className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-line/70 p-5 sm:p-6">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-[0_8px_18px_-10px_var(--skill)]">
          <Lightbulb aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-lg font-extrabold tracking-tight text-ink">Need ideas?</h3>
          <p className="text-sm text-muted">Open one hint at a time. Try on your own first: the plan sticks better.</p>
        </div>
        <span className="tabular text-sm font-bold text-muted" aria-live="polite">
          {progress.shown} of {progress.total}
        </span>
        <ProgressBar value={progress.pct} size="sm" className="basis-full" aria-label="Hints shown" />
      </div>
      <ol className="divide-y divide-line/70">
        <AnimatePresence initial={false}>
          {hints.slice(0, shown).map((h, i) => (
            <motion.li
              key={h.id}
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="space-y-2 p-5 sm:px-6"
            >
              <p className="flex items-center gap-2 font-display text-sm font-extrabold uppercase tracking-wide text-skill-ink">
                <Sparkle aria-hidden="true" className="size-4" />
                <span className="tabular">{i + 1}.</span> {h.title}
              </p>
              <HintBody hint={h} />
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
      <div className="flex flex-wrap items-center gap-2 bg-surface-2 p-4 sm:px-6">
        {progress.done ? (
          <p className="text-sm font-semibold text-good-ink">That is the full plan. Over to you!</p>
        ) : (
          <>
            <Button variant="soft" icon={Lightbulb} onClick={more}>{shown === 0 ? 'Show a hint' : 'Show another'}</Button>
            {shown > 0 && hints.length - shown > 1 ? (
              <Button variant="ghost" icon={Eye} onClick={() => setShown(hints.length)}>Show the whole plan</Button>
            ) : null}
          </>
        )}
      </div>
    </Card>
  );
}

export interface PlanStepProps {
  task: LoadedTask;
  onStart: () => void;
  hasText: boolean;
}

export function PlanStep({ task, onStart, hasText }: PlanStepProps) {
  const type = subtypeOf(task);
  const tips = tipsFor(task);
  const article = guideArticleFor(task.kind, type);
  return (
    <div className="space-y-4 sm:space-y-5">
      <ThinkFirst questions={thinkFirst(task.kind, type)} />
      {task.kind === 'letter' ? <ToneCard tone={task.item.tone} /> : null}
      <Structure task={task} />
      <Hints hints={hintsFor(task)} />
      {tips.items.length ? (
        <Card tone="soft" padding="none" className="p-5 sm:p-6">
          <h3 className="mb-2.5 font-display text-[0.9375rem] font-extrabold text-ink">{tips.title}</h3>
          <ul className="space-y-2">
            {tips.items.map((t) => (
              <li key={t} className="flex gap-2.5 text-sm leading-relaxed text-ink">
                <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-skill" />
                {t}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      <div className="flex flex-col-reverse items-stretch gap-3 pt-1 sm:flex-row sm:flex-wrap-reverse sm:items-center sm:justify-between">
        {article ? (
          <Button variant="ghost" icon={BookOpen} to={`/guide/article/${encodeURIComponent(article.id)}`} className="min-w-0 justify-start">
            <span className="truncate">Guide: {article.title}</span>
          </Button>
        ) : null}
        <Button variant="primary" size="lg" iconRight={ArrowRight} onClick={onStart} className="sm:ml-auto">
          {hasText ? 'Back to my answer' : 'Start writing'}
        </Button>
      </div>
    </div>
  );
}
