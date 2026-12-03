import { useState } from 'react';
import { motion } from 'motion/react';
import { Target } from 'lucide-react';
import { formatBand, sumNeededForOverall } from '@/lib/scoring';
import { useProfile } from '@/store';
import { BandBadge, Card, EmptyState, FilterChips, Segmented, cx, useReducedMotion } from '@/ui';
import { EmptyArt } from '@/graphics/art';
import { HalfBandStepper } from '../Steppers';
import { SKILL_LABEL, minCorrectFor, readingKind, targetCombos, type Bands, type ReadingModule } from '../../logic/bands';
import { FOUR_SKILLS, type FourSkill } from '../../logic/facts';

type Weakest = FourSkill | 'none';

/** Part (b): pick a target overall band and see section scores (and correct answers) that reach it. */
export function NeedPanel() {
  const profile = useProfile((s) => s.profile);
  const [target, setTarget] = useState(() => Math.min(9, Math.max(4, profile.targetBand || 7)));
  const [weakest, setWeakest] = useState<Weakest>('none');
  const [module, setModule] = useState<ReadingModule>(profile.module === 'general' ? 'general' : 'academic');
  const combos = targetCombos(target, { weakest: weakest === 'none' ? null : weakest });
  const sum = sumNeededForOverall(target);

  return (
    <div className="flex flex-col gap-5">
      <Card padding="lg" className="grid gap-5 md:grid-cols-[16rem_minmax(0,1fr)] md:items-start">
        <HalfBandStepper label="Target overall band" value={target} onChange={setTarget} min={4} max={9} size="lg" />
        <div className="flex min-w-0 flex-col gap-4">
          <div>
            <p className="mb-1.5 text-sm font-semibold text-muted">Your weakest skill (optional)</p>
            <FilterChips<Weakest>
              wrap
              label="Your weakest skill"
              value={weakest}
              onChange={setWeakest}
              options={[{ value: 'none', label: 'Not sure' }, ...FOUR_SKILLS.map((s) => ({ value: s, label: SKILL_LABEL[s] }))]}
            />
          </div>
          <div>
            <p className="mb-1.5 text-sm font-semibold text-muted">Reading table</p>
            <Segmented<ReadingModule>
              label="Reading table"
              size="sm"
              value={module}
              onChange={setModule}
              options={[{ value: 'academic', label: 'Academic' }, { value: 'general', label: 'General Training' }]}
            />
          </div>
        </div>
      </Card>

      {Number.isFinite(sum) ? (
        <p className="flex items-start gap-2 rounded-2xl bg-skill-soft px-4 py-3 text-[0.9375rem] text-ink">
          <Target aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-skill-ink" />
          <span>
            For <strong>{formatBand(target)}</strong> overall, your four bands need to add up to at least <strong className="tabular">{formatBand(sum)}</strong>. Any mix works, like the examples below.
          </span>
        </p>
      ) : null}

      {combos.length === 0 ? (
        <EmptyState compact art={<EmptyArt kind="no-results" size={140} />} title="No examples for that band" body="Try a target between 4.0 and 9.0." />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {combos.map((combo, i) => (
            <ComboCard key={combo.id} index={i} title={combo.title} blurb={combo.blurb} bands={combo.bands} module={module} target={target} />
          ))}
        </ul>
      )}
    </div>
  );
}

function ComboCard({ title, blurb, bands, module, target, index }: { title: string; blurb: string; bands: Bands; module: ReadingModule; target: number; index: number }) {
  const reduce = useReducedMotion();
  const correct = (skill: FourSkill): string | null => {
    if (skill === 'writing' || skill === 'speaking') return null;
    const n = minCorrectFor(skill === 'listening' ? 'listening' : readingKind(module), bands[skill]);
    return n === null ? null : `${n}+ of 40`;
  };
  return (
    <motion.li initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.05 }}>
      <Card padding="md" className="flex h-full flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-base font-extrabold tracking-tight text-ink">{title}</h3>
            <p className="text-sm text-muted">{blurb}</p>
          </div>
          <BandBadge band={target} size="sm" />
        </div>
        <dl className="grid grid-cols-4 gap-2">
          {FOUR_SKILLS.map((skill) => {
            const diff = bands[skill] - target;
            return (
              <div key={skill} className={cx('rounded-2xl border px-1.5 py-2.5 text-center', diff < 0 ? 'border-warn/30 bg-warn-soft' : diff > 0 ? 'border-good/30 bg-good-soft' : 'border-line bg-surface-2')}>
                <dt className="truncate text-xs font-semibold text-muted">{SKILL_LABEL[skill]}</dt>
                <dd className="font-display text-xl font-extrabold tabular text-ink">{formatBand(bands[skill])}</dd>
                <dd className="min-h-4 text-xs text-muted tabular">{correct(skill) ?? (diff === 0 ? 'on target' : diff > 0 ? `+${formatBand(diff)}` : `−${formatBand(-diff)}`)}</dd>
              </div>
            );
          })}
        </dl>
      </Card>
    </motion.li>
  );
}
