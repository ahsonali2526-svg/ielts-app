/** Steps 4 and 5: target band (slider with meaning and real requirements) and current level (pick, or check). */
import { Building2, CircleHelp, RotateCcw, Timer } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { Mascot } from '@/graphics/art';
import { formatBand } from '@/lib/scoring';
import { play } from '@/lib/sound';
import { BandBadge, Button, Card, Slider, cx, useReducedMotion } from '@/ui';
import { CURRENT_BANDS, TARGET_MAX, TARGET_MIN, bandMeaning, requirementExamples } from '../logic';
import { TOTAL_MINUTES, overallEstimate, type PlacementOutcome } from '../placement';
import { SkillBands } from '../placement/PlacementResult';
import type { StepProps } from './types';

const tick = () => {
  try {
    play('tick');
  } catch {
    /* sound is optional */
  }
};

export function TargetStep({ draft, update }: StepProps) {
  const reduce = useReducedMotion();
  const meaning = bandMeaning(draft.targetBand);
  const examples = requirementExamples(draft.targetBand, draft.module);
  return (
    <div className="space-y-5">
      <Card padding="lg" className="text-center">
        <motion.p
          key={draft.targetBand}
          initial={reduce ? false : { scale: 0.85, opacity: 0.4 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 500, damping: 22 }}
          className="bg-linear-to-br from-skill-from to-skill-to bg-clip-text font-display text-7xl font-extrabold tabular leading-none tracking-tight text-transparent sm:text-8xl"
          aria-hidden
        >
          {formatBand(draft.targetBand)}
        </motion.p>
        <p className="mt-3 font-display text-lg font-extrabold text-ink">{meaning.title}</p>
        {meaning.description ? <p className="mx-auto mt-1 max-w-md text-pretty text-[0.9375rem] leading-relaxed text-muted">{meaning.description}</p> : null}
        <Slider
          className="mt-6 text-left"
          label="Target band"
          min={TARGET_MIN}
          max={TARGET_MAX}
          step={0.5}
          value={draft.targetBand}
          format={formatBand}
          minLabel="5.0"
          maxLabel="9.0"
          onChange={(targetBand) => {
            if (targetBand !== draft.targetBand) tick();
            update({ targetBand });
          }}
        />
      </Card>
      {examples.length > 0 ? (
        <section aria-labelledby="onb-examples">
          <h2 id="onb-examples" className="mb-2.5 font-display text-base font-extrabold text-ink">
            Who asks for about {formatBand(draft.targetBand)}?
          </h2>
          <ul className="space-y-2">
            {examples.map((r) => (
              <li key={r.purpose} className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-3.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-skill-soft text-skill-ink">
                  <Building2 aria-hidden className="size-4.5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[0.9375rem] font-semibold leading-snug text-ink">{r.purpose}</span>
                  <span className="mt-0.5 block text-sm leading-snug text-muted">
                    {r.country !== 'Various' ? `${r.country}: ` : ''}
                    {r.typical}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-faint">Typical figures. Always check with the organisation itself.</p>
        </section>
      ) : null}
    </div>
  );
}

export interface LevelStepProps extends StepProps {
  /** Result of the latest placement test, if any. */
  placement: PlacementOutcome | null;
  onStartCheck: () => void;
}

/** The level choices in reading order: the ten bands, then "I don't know yet". */
const LEVEL_CHOICES: readonly (number | 'unknown')[] = [...CURRENT_BANDS, 'unknown'];

export function LevelStep({ draft, update, placement: check, onStartCheck, editing }: LevelStepProps) {
  const unknown = draft.currentBand === 'unknown';
  const group = useRef<HTMLDivElement>(null);
  const offer = useRef<HTMLDivElement>(null);
  // Back from the placement test: bring its result into view (on phones it sits below the fold, under the sticky bar).
  const hasCheck = check !== null;
  useEffect(() => {
    if (!hasCheck) return;
    try {
      offer.current?.scrollIntoView({ block: 'end', behavior: 'instant' });
    } catch {
      /* staying at the top is fine */
    }
  }, [hasCheck]);
  const pick = (band: number | 'unknown') => {
    try {
      play('tap');
    } catch {
      /* sound is optional */
    }
    update({ currentBand: band });
  };
  // A radio group is one tab stop: the chosen option (or the first) takes focus, arrows move and choose.
  const selected = LEVEL_CHOICES.indexOf(draft.currentBand ?? -1);
  const tabStop = selected >= 0 ? selected : 0;
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowDown' ? 5 : e.key === 'ArrowUp' ? -5 : 0;
    const jump = e.key === 'Home' ? 0 : e.key === 'End' ? LEVEL_CHOICES.length - 1 : null;
    if (!delta && jump === null) return;
    e.preventDefault();
    const at = jump ?? Math.min(LEVEL_CHOICES.length - 1, Math.max(0, (selected >= 0 ? selected : -1) + delta));
    const choice = LEVEL_CHOICES[at];
    if (choice === undefined) return;
    pick(choice);
    group.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[at]?.focus();
  };
  return (
    <div className="space-y-4">
      <div ref={group} role="radiogroup" aria-label="Your current band" className="space-y-3" onKeyDown={onKeyDown}>
        <div className="grid grid-cols-5 gap-2 sm:gap-2.5">
          {CURRENT_BANDS.map((band, i) => {
            const on = draft.currentBand === band;
            return (
              <button
                key={band}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={i === tabStop ? 0 : -1}
                aria-label={`Band ${formatBand(band)}`}
                onClick={() => pick(band)}
                className={cx(
                  'relative flex h-14 items-center justify-center rounded-2xl border-2 font-display text-lg font-extrabold tabular transition-[border-color,background-color,transform,box-shadow] duration-150 active:scale-95 sm:h-16 sm:text-xl',
                  on
                    ? 'border-skill bg-skill-soft text-skill-ink shadow-[0_12px_24px_-18px_var(--skill)]'
                    : 'border-line bg-surface text-ink hover:border-skill/55',
                )}
              >
                {formatBand(band)}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          role="radio"
          aria-checked={unknown}
          tabIndex={tabStop === LEVEL_CHOICES.length - 1 ? 0 : -1}
          onClick={() => pick('unknown')}
          className={cx(
            'flex w-full items-center gap-3.5 rounded-2xl border-2 p-4 text-left transition-[border-color,background-color] duration-150 active:scale-[0.99]',
            unknown ? 'border-skill bg-skill-soft' : 'border-line bg-surface hover:border-skill/55',
          )}
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-skill-soft text-skill-ink">
            <CircleHelp aria-hidden className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display font-bold text-ink">I don't know yet</span>
            <span className="block text-sm text-muted">That's fine. A quick check can give a rough idea.</span>
          </span>
        </button>
      </div>
      {typeof draft.currentBand === 'number' ? (
        <p className="animate-rise text-[0.9375rem] text-muted">
          <strong className="font-semibold text-ink">{bandMeaning(draft.currentBand).title}.</strong> {bandMeaning(draft.currentBand).description}
        </p>
      ) : null}

      {unknown || check || editing ? (
        <div ref={offer} className="scroll-mb-40">
          <Card tone="soft" padding="md" className="animate-rise flex flex-col gap-4 sm:flex-row sm:items-center">
            <span className="hidden shrink-0 sm:block">
              <Mascot mood={check ? 'proud' : 'think'} size={72} />
            </span>
            {check ? (
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-display font-extrabold text-ink">
                  {overallEstimate(check.bands) !== null ? (
                    <>
                      Your placement test: about <BandBadge band={overallEstimate(check.bands)} size="sm" /> overall
                    </>
                  ) : (
                    'Your placement test'
                  )}
                </p>
                <SkillBands outcome={check} compact className="mt-2" />
                <p className="mt-2 text-sm text-muted">Rough estimates. Your practice scores will sharpen them and replace them skill by skill.</p>
              </div>
            ) : (
              <div className="min-w-0 flex-1">
                <p className="font-display font-extrabold text-ink">Take a {TOTAL_MINUTES}-minute placement test</p>
                <p className="mt-1 text-sm text-muted">Short parts for grammar and vocabulary, reading, listening, writing and speaking. Optional, and you can skip any part.</p>
              </div>
            )}
            <Button variant={check ? 'ghost' : 'outline'} icon={check ? RotateCcw : Timer} onClick={onStartCheck} className="shrink-0">
              {check ? 'Take it again' : 'Start the test'}
            </Button>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
