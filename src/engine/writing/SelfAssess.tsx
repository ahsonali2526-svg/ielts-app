/**
 * Guided self-marking for Writing and Speaking. One criterion at a time: plain-English descriptors for bands 5 to 9
 * as selectable rows, a few yes/no questions that nudge honesty, then the average rounded to the nearest half band.
 */
import { useMemo, useState, type KeyboardEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, ClipboardCheck, Scale, TrendingUp } from 'lucide-react';
import { RadarChart } from '@/graphics/charts';
import { play } from '@/lib/sound';
import { Accordion, BandBadge, Button, Card, Feedback, cx, formatBand, useReducedMotion } from '@/ui';
import { criteriaFor, honestyCap, nextBandPlan, selfAssessBand, type CriterionId, type CriterionMeta, type NextBandStep, type SelfAssessKind } from './criteria';

export interface SelfAssessResult {
  kind: SelfAssessKind;
  /** Mean of the four criteria, rounded to the nearest half band. */
  band: number;
  /** Whole band per criterion, keyed by criterion id (task, coherence, lexical, grammar | fluency, pronunciation). */
  criteria: Partial<Record<CriterionId, number>>;
  details: { id: CriterionId; code: string; label: string; band: number }[];
}

export interface SelfAssessProps {
  kind: SelfAssessKind;
  onResult: (result: SelfAssessResult) => void;
  /** Bands to start from (for example a previous self-assessment). */
  initial?: Partial<Record<CriterionId, number>> | Pick<SelfAssessResult, 'criteria'>;
  submitLabel?: string;
  className?: string;
}

/** Selectable bands: the descriptor bands plus "below 5" (4) for honest low marks. */
const ROWS = [4, 5, 6, 7, 8, 9] as const;
const LOW_TEXT = 'Below band 5: the answer is hard to follow, very short, or does not really answer the task.';

function initialBands(initial: SelfAssessProps['initial']): Partial<Record<CriterionId, number>> {
  if (!initial) return {};
  const source = 'criteria' in initial && typeof initial.criteria === 'object' ? initial.criteria : (initial as Partial<Record<CriterionId, number>>);
  const out: Partial<Record<CriterionId, number>> = {};
  for (const [k, v] of Object.entries(source ?? {})) if (typeof v === 'number' && Number.isFinite(v)) out[k as CriterionId] = Math.min(9, Math.max(4, Math.round(v)));
  return out;
}

export function SelfAssess({ kind, onResult, initial, submitLabel = 'Save my band', className }: SelfAssessProps) {
  const criteria = useMemo(() => criteriaFor(kind), [kind]);
  const [bands, setBands] = useState<Partial<Record<CriterionId, number>>>(() => initialBands(initial));
  const [answers, setAnswers] = useState<Record<string, boolean | undefined>>({});
  const [step, setStep] = useState(0);
  const [saved, setSaved] = useState(false);
  // A new kind on the same instance (writing -> speaking) has other criteria: start afresh rather than carry marks over.
  const [forKind, setForKind] = useState(kind);
  if (forKind !== kind) {
    setForKind(kind);
    setBands(initialBands(initial));
    setAnswers({});
    setStep(0);
    setSaved(false);
  }
  const reduced = useReducedMotion();
  const band = selfAssessBand(bands, criteria);
  const atResult = step >= criteria.length;
  const current = criteria[Math.min(step, criteria.length - 1)] as CriterionMeta;

  const choose = (id: CriterionId, value: number) => {
    setBands((b) => ({ ...b, [id]: value }));
    setSaved(false);
  };
  const go = (next: number) => setStep(Math.max(0, Math.min(criteria.length, next)));

  const save = () => {
    if (band === null) return;
    const details = criteria.map((c) => ({ id: c.id, code: c.code, label: c.label, band: bands[c.id] as number }));
    onResult({ kind, band, criteria: Object.fromEntries(details.map((d) => [d.id, d.band])), details });
    setSaved(true);
    play('complete');
  };

  return (
    <Card padding="none" className={cx('min-w-0 p-4 sm:p-8', className)}>
      <header className="mb-5 flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-[0_8px_18px_-10px_var(--skill)]">
          <ClipboardCheck aria-hidden="true" className="size-5.5" />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-xl font-extrabold tracking-tight text-ink">Mark your own {kind === 'speaking' ? 'speaking' : 'writing'}</h2>
          <p className="mt-0.5 text-[0.9375rem] leading-relaxed text-muted">Pick the description that fits best. Be honest: an accurate band is more useful than a flattering one.</p>
        </div>
      </header>

      <nav aria-label="Criteria" className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {criteria.map((c, i) => {
          const value = bands[c.id];
          const active = !atResult && i === step;
          return (
            <button
              key={c.id}
              type="button"
              aria-current={active ? 'step' : undefined}
              onClick={() => go(i)}
              className={cx(
                'flex min-h-14 items-center gap-2.5 rounded-2xl border px-3 py-2 text-left transition-colors',
                active ? 'border-skill bg-skill-soft shadow-[0_0_0_3px_color-mix(in_oklab,var(--skill)_16%,transparent)]' : 'border-line bg-surface hover:bg-surface-2',
              )}
            >
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold text-faint">{c.code}</span>
                <span className="block truncate text-sm font-bold text-ink">{c.short}</span>
              </span>
              {value !== undefined ? <BandBadge band={value} size="sm" /> : <span className="text-sm font-bold text-faint" aria-label="Not marked yet">–</span>}
            </button>
          );
        })}
        <button
          type="button"
          aria-current={atResult ? 'step' : undefined}
          disabled={band === null}
          onClick={() => go(criteria.length)}
          className={cx(
            'col-span-2 flex min-h-14 items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-sm font-bold transition-colors sm:col-span-1',
            atResult ? 'border-skill bg-skill-soft text-skill-ink' : 'border-dashed border-line-strong text-muted enabled:hover:bg-surface-2',
            'disabled:cursor-not-allowed disabled:opacity-60',
          )}
        >
          <Scale aria-hidden="true" className="size-4" />
          {band === null ? 'Result' : `Result ${formatBand(band)}`}
        </button>
      </nav>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={atResult ? 'result' : current.id}
          initial={reduced ? false : { opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, x: -12 }}
          transition={{ duration: 0.2 }}
        >
          {atResult && band !== null ? (
            <ResultPanel criteria={criteria} bands={bands} band={band} saved={saved} submitLabel={submitLabel} onSave={save} onEdit={() => go(0)} />
          ) : (
            <CriterionPanel
              c={current}
              value={bands[current.id]}
              answers={answers}
              onChoose={(v) => choose(current.id, v)}
              onAnswer={(id, yes) => setAnswers((a) => ({ ...a, [`${current.id}.${id}`]: yes }))}
              onBack={step > 0 ? () => go(step - 1) : undefined}
              onNext={() => go(step + 1)}
              nextLabel={step === criteria.length - 1 ? 'See my band' : `Next: ${criteria[step + 1]?.short ?? ''}`}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </Card>
  );
}

interface CriterionPanelProps {
  c: CriterionMeta;
  value: number | undefined;
  answers: Record<string, boolean | undefined>;
  onChoose: (band: number) => void;
  onAnswer: (checkId: string, yes: boolean) => void;
  onBack?: () => void;
  onNext: () => void;
  nextLabel: string;
}

function CriterionPanel({ c, value, answers, onChoose, onAnswer, onBack, onNext, nextLabel }: CriterionPanelProps) {
  const cap = honestyCap(c, answers);
  const tooHigh = cap && value !== undefined && value > cap.cap;
  const focusIndex = value !== undefined ? ROWS.indexOf(value as (typeof ROWS)[number]) : 0;

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const from = value !== undefined ? ROWS.indexOf(value as (typeof ROWS)[number]) : -1;
    const to =
      e.key === 'ArrowDown' || e.key === 'ArrowRight' ? from + 1
      : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? (from < 0 ? 0 : from - 1)
      : e.key === 'Home' ? 0
      : e.key === 'End' ? ROWS.length - 1
      : null;
    if (to === null) return;
    e.preventDefault();
    const next = ROWS[Math.max(0, Math.min(ROWS.length - 1, to))] ?? 5;
    onChoose(next);
    e.currentTarget.querySelector<HTMLElement>(`[data-band="${next}"]`)?.focus();
  };

  return (
    <div>
      <h3 className="font-display text-lg font-extrabold text-ink">{c.label}</h3>
      <p className="mt-0.5 text-[0.9375rem] text-muted">{c.question} Which description sounds most like your answer?</p>

      <div role="radiogroup" aria-label={`${c.label}: choose a band`} onKeyDown={onKey} className="mt-4 space-y-2">
        {ROWS.map((b, i) => {
          const selected = value === b;
          const text = b === 4 ? LOW_TEXT : c.bands[b];
          return (
            <button
              key={b}
              type="button"
              role="radio"
              aria-checked={selected}
              data-band={b}
              tabIndex={i === focusIndex ? 0 : -1}
              onClick={() => onChoose(b)}
              className={cx(
                'flex w-full items-start gap-2.5 rounded-2xl border p-3 text-left sm:gap-3 sm:p-3.5 transition-[background-color,border-color,box-shadow] duration-150',
                selected ? 'border-skill bg-skill-soft shadow-[0_0_0_3px_color-mix(in_oklab,var(--skill)_14%,transparent)]' : 'border-line bg-surface hover:border-line-strong hover:bg-surface-2',
                b === 4 && !selected && 'border-dashed',
              )}
            >
              <span className="w-11 shrink-0 pt-0.5 sm:w-12">{b === 4 ? <span className="inline-flex h-6 items-center rounded-full bg-surface-3 px-2 text-xs font-bold text-muted">&lt; 5</span> : <BandBadge band={b} size="sm" />}</span>
              <span className={cx('min-w-0 flex-1 text-[0.9375rem] leading-relaxed', selected ? 'text-ink' : 'text-muted', b === 4 && 'text-sm')}>{text}</span>
              <span aria-hidden="true" className={cx('mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2', selected ? 'border-skill bg-skill text-white' : 'border-line-strong')}>
                {selected ? <Check className="size-3" strokeWidth={3.5} /> : null}
              </span>
            </button>
          );
        })}
      </div>

      <fieldset className="mt-6">
        <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-faint">Quick honesty check</legend>
        <ul className="divide-y divide-line/70 rounded-2xl border border-line">
          {c.checks.map((q) => {
            const answer = answers[`${c.id}.${q.id}`];
            return (
              <li key={q.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <span className="min-w-0 flex-1 basis-56 text-[0.9375rem] text-ink">{q.text}</span>
                <span className="flex gap-1.5" role="group" aria-label={q.text}>
                  {([true, false] as const).map((yes) => (
                    <button
                      key={String(yes)}
                      type="button"
                      aria-pressed={answer === yes}
                      onClick={() => onAnswer(q.id, yes)}
                      className={cx(
                        'h-9 min-w-14 rounded-full border px-3.5 text-sm font-bold transition-colors',
                        answer === yes ? (yes ? 'border-good bg-good-soft text-good-ink' : 'border-warn bg-warn-soft text-warn-ink') : 'border-line-strong bg-surface text-muted hover:bg-surface-2',
                      )}
                    >
                      {yes ? 'Yes' : 'No'}
                    </button>
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
      </fieldset>

      {tooHigh && cap ? (
        <Feedback
          state="info"
          title={`Band ${cap.cap} may be closer`}
          className="mt-4"
          action={<Button size="sm" variant="soft" onClick={() => onChoose(cap.cap)}>Use band {cap.cap}</Button>}
        >
          You answered No to "{cap.check.text}" Answers like that usually stop this criterion at band {cap.cap} or below.
        </Feedback>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        {onBack ? <Button variant="ghost" icon={ArrowLeft} onClick={onBack}>Back</Button> : <span />}
        <Button variant="skill" iconRight={ArrowRight} disabled={value === undefined} onClick={onNext}>{nextLabel}</Button>
      </div>
    </div>
  );
}

function ResultPanel({ criteria, bands, band, saved, submitLabel, onSave, onEdit }: { criteria: readonly CriterionMeta[]; bands: Partial<Record<CriterionId, number>>; band: number; saved: boolean; submitLabel: string; onSave: () => void; onEdit: () => void }) {
  const values = criteria.map((c) => bands[c.id] ?? 0);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return (
    <div className="grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div>
        <p className="text-sm font-bold text-muted">Your estimated band</p>
        <div className="mt-2 flex items-center gap-3">
          <BandBadge band={band} size="lg" showLabel />
          <span className="tabular text-sm text-muted">Average {mean.toFixed(2)}, rounded to the nearest half band</span>
        </div>
        <ul className="mt-5 space-y-2">
          {criteria.map((c) => (
            <li key={c.id} className="flex items-center gap-3 rounded-2xl bg-surface-2 px-4 py-2.5">
              <span className="w-10 text-xs font-bold text-faint">{c.code}</span>
              <span className="min-w-0 flex-1 truncate text-[0.9375rem] font-semibold text-ink">{c.label}</span>
              <BandBadge band={bands[c.id] ?? null} size="sm" />
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs leading-relaxed text-faint">This is your own estimate. Only trained examiners award IELTS bands.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button variant="skill" icon={saved ? Check : undefined} onClick={onSave} disabled={saved}>{saved ? 'Saved' : submitLabel}</Button>
          <Button variant="ghost" onClick={onEdit}>Change answers</Button>
        </div>
      </div>
      <div className="mx-auto w-full max-w-sm">
        <RadarChart axes={criteria.map((c) => ({ label: c.short, value: bands[c.id] ?? 0, max: 9 }))} valueLabel="Your marks" formatValue={(v) => formatBand(v)} />
      </div>
      <MoveUp steps={nextBandPlan(criteria, bands)} />
    </div>
  );
}

/** "How to move up": the weakest criterion open first, with the next band's descriptor and two practice tips. */
function MoveUp({ steps }: { steps: readonly NextBandStep[] }) {
  if (steps.length === 0) return null;
  const focus = steps[0] as NextBandStep;
  return (
    <section aria-labelledby="move-up-title" className="md:col-span-2">
      <h3 id="move-up-title" className="flex items-center gap-2 font-display text-lg font-extrabold text-ink">
        <TrendingUp aria-hidden="true" className="size-5 text-skill" />
        How to move up
      </h3>
      <p className="mt-0.5 text-[0.9375rem] leading-relaxed text-muted">
        Start with {focus.short.toLowerCase()}, {steps[1]?.current === focus.current ? 'one of your lowest marks' : 'your lowest mark'}.
        {focus.liftsTo !== null ? ` Reaching band ${focus.target} there would lift your estimate to ${formatBand(focus.liftsTo)}.` : ''}
      </p>
      <Accordion
        className="mt-3"
        type="multiple"
        variant="joined"
        headingLevel="h4"
        defaultOpen={focus.id}
        items={steps.map((s) => ({
          id: s.id,
          title: <span><span className="mr-2 text-xs font-bold text-faint">{s.code}</span>{s.label}</span>,
          trailing: <span className="text-sm font-bold text-muted">{s.current < 5 ? 'Below 5' : `Band ${s.current}`} to {s.target}</span>,
          content: (
            <div className="space-y-3">
              <p className="text-[0.9375rem] leading-relaxed text-ink"><span className="font-bold">Band {s.target} looks like this:</span> {s.descriptor}</p>
              <ul className="space-y-1.5">
                {s.tips.map((t) => (
                  <li key={t} className="flex gap-2 text-[0.9375rem] leading-relaxed text-muted">
                    <ArrowRight aria-hidden="true" className="mt-1 size-4 shrink-0 text-skill" />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </div>
          ),
        }))}
      />
    </section>
  );
}
