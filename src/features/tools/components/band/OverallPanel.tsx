import { useState, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowUpRight, Equal, Sigma, Divide, Sparkles as SparkIcon } from 'lucide-react';
import { Mascot } from '@/graphics/art';
import { formatBand } from '@/lib/scoring';
import { useProfile } from '@/store';
import { BandBadge, Card, Segmented, cx, useReducedMotion } from '@/ui';
import { HalfBandStepper, RawScoreField } from '../Steppers';
import { bandForCorrect, explainOverall, formatMean, nextOverallStep, readingKind, type Bands, type ReadingModule } from '../../logic/bands';
import { cefrFor, cefrRows, FOUR_SKILLS } from '../../logic/facts';

type InputMode = 'raw' | 'bands';

/** Part (a): scores in, overall band out, with the rounding shown as three numbered steps. */
export function OverallPanel() {
  const profile = useProfile((s) => s.profile);
  const [mode, setMode] = useState<InputMode>('raw');
  const [module, setModule] = useState<ReadingModule>(profile.module === 'general' ? 'general' : 'academic');
  const [raw, setRaw] = useState({ listening: 30, reading: 28 });
  const [bands, setBands] = useState<Bands>({ listening: 7, reading: 6.5, writing: 6, speaking: 6.5 });

  const effective: Bands =
    mode === 'raw'
      ? { ...bands, listening: bandForCorrect('listening', raw.listening), reading: bandForCorrect(readingKind(module), raw.reading) }
      : bands;
  const ex = explainOverall(effective);
  const next = nextOverallStep(effective);
  const cefr = cefrFor(ex.overall, cefrRows());
  const reached = ex.overall >= profile.targetBand;

  const setBand = (skill: keyof Bands) => (v: number) => setBands((b) => ({ ...b, [skill]: v }));
  const setRawFor = (skill: 'listening' | 'reading') => (v: number) => setRaw((r) => ({ ...r, [skill]: v }));

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start">
      <Card padding="lg" className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-extrabold tracking-tight text-ink">Your scores</h2>
          <Segmented<InputMode>
            label="How to enter Listening and Reading"
            size="sm"
            value={mode}
            onChange={setMode}
            options={[{ value: 'raw', label: 'Correct answers' }, { value: 'bands', label: 'Bands' }]}
          />
        </div>

        {mode === 'raw' ? (
          <div className="flex flex-col gap-4">
            <div className="grid gap-5 sm:grid-cols-2">
              <RawRow label="Listening" value={raw.listening} onChange={setRawFor('listening')} band={effective.listening} />
              <RawRow label="Reading" value={raw.reading} onChange={setRawFor('reading')} band={effective.reading} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface-2 px-3.5 py-2.5">
              <span className="text-sm font-semibold text-muted">Reading table</span>
              <Segmented<ReadingModule>
                label="Reading table"
                size="sm"
                value={module}
                onChange={setModule}
                options={[{ value: 'academic', label: 'Academic' }, { value: 'general', label: 'General Training' }]}
              />
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <HalfBandStepper label="Listening" value={bands.listening} onChange={setBand('listening')} />
            <HalfBandStepper label="Reading" value={bands.reading} onChange={setBand('reading')} />
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <HalfBandStepper label="Writing" value={bands.writing} onChange={setBand('writing')} />
          <HalfBandStepper label="Speaking" value={bands.speaking} onChange={setBand('speaking')} />
        </div>
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-skill-soft px-4 py-3 lg:hidden" aria-hidden="true">
          <span className="text-sm font-semibold text-muted">Overall band</span>
          <span className="font-display text-2xl font-extrabold tabular text-skill-ink">{formatBand(ex.overall)}</span>
        </div>
        <p className="text-sm text-muted">Writing and Speaking come from examiners, so enter them as bands. Use a teacher's mark or your own self-check.</p>
      </Card>

      <Card tone="skill" padding="lg" className="flex flex-col gap-4 lg:sticky lg:top-6">
        {/* One short announcement per change, rather than the whole card being read out on every tap. */}
        <p className="sr-only" aria-live="polite">{`Overall band ${formatBand(ex.overall)}.`}</p>
        <div className="flex items-center gap-4">
          <BigBand value={ex.overall} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-muted">Overall band</p>
            <BandBadge band={ex.overall} showLabel className="mt-1" />
            {cefr ? <p className="mt-1.5 text-sm text-muted">About CEFR {cefr.cefr}</p> : null}
          </div>
          <Mascot mood={reached ? 'cheer' : 'happy'} size={72} animated={reached} className="shrink-0" />
        </div>

        <ol className="flex flex-col gap-2.5">
          <Step n={1} icon={Sigma} title="Add the four bands">
            {FOUR_SKILLS.map((s) => formatBand(ex.bands[s])).join(' + ')} = <strong className="tabular">{formatMean(ex.sum)}</strong>
          </Step>
          <Step n={2} icon={Divide} title="Divide by 4">
            {formatMean(ex.sum)} ÷ 4 = <strong className="tabular">{formatMean(ex.mean)}</strong>
          </Step>
          <Step n={3} icon={Equal} title="Round to a half band">
            {ex.rule} <strong className="tabular">Overall {formatBand(ex.overall)}</strong>
          </Step>
        </ol>

        {reached ? (
          <p className="flex items-center gap-2 rounded-2xl bg-good-soft px-3.5 py-2.5 text-sm font-semibold text-good-ink">
            <SparkIcon aria-hidden="true" className="size-4" /> That meets your target of {formatBand(profile.targetBand)}. Lovely.
          </p>
        ) : null}
        {next ? (
          <p className="flex items-start gap-2 text-sm text-ink">
            <ArrowUpRight aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-skill-ink" />
            <span>
              {formatMean(next.more)} more band{next.more === 1 ? '' : 's'} in total, in any skills, lifts you to <strong>{formatBand(next.target)}</strong>.
            </span>
          </p>
        ) : null}
      </Card>
    </div>
  );
}

function RawRow({ label, value, onChange, band }: { label: string; value: number; onChange: (v: number) => void; band: number }) {
  return (
    <div className="relative">
      <RawScoreField label={label} value={value} onChange={onChange} />
      <span className="absolute top-0 right-0">
        <BandBadge band={band} size="sm" />
      </span>
    </div>
  );
}

function BigBand({ value }: { value: number }) {
  const reduce = useReducedMotion();
  return (
    <span className="relative grid size-24 shrink-0 place-items-center overflow-hidden rounded-3xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-raised">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={reduce ? false : { y: 24, opacity: 0, scale: 0.8 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={reduce ? undefined : { y: -24, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 28 }}
          className="font-display text-[2.6rem] font-extrabold tabular tracking-tight"
        >
          {formatBand(value)}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function Step({ n, icon: Icon, title, children }: { n: number; icon: typeof Sigma; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3 rounded-2xl bg-surface p-3 shadow-card">
      <span aria-hidden="true" className={cx('grid size-8 shrink-0 place-items-center rounded-xl bg-skill text-white font-display text-sm font-extrabold')}>
        {n}
      </span>
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 font-display text-sm font-bold text-ink">
          <Icon aria-hidden="true" className="size-3.5 text-skill-ink" />
          {title}
        </p>
        <p className="mt-0.5 text-[0.9375rem] leading-relaxed text-muted">{children}</p>
      </div>
    </li>
  );
}
