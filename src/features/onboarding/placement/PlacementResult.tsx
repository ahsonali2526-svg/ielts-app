/**
 * The placement result: an estimated band per skill (or "Skipped"), the grammar and vocabulary band, and an
 * overall estimate only when all four skills were measured. `SkillBands` is reused on the level step.
 */
import { RotateCcw, Sparkles } from 'lucide-react';
import { Mascot } from '@/graphics/art';
import { formatBand } from '@/lib/scoring';
import { Badge, BandBadge, Button, Card, Page, PageHeader, SKILL_META, cx } from '@/ui';
import { PLACEMENT_SKILLS } from '@/store/profile';
import { overallEstimate, type PlacementOutcome, type PlacementSkill } from '../placement';

const SELF_RATED: ReadonlySet<PlacementSkill> = new Set(['writing', 'speaking']);

function scoreNote(outcome: PlacementOutcome, skill: PlacementSkill): string {
  if (SELF_RATED.has(skill)) return 'Self-estimate';
  const score = skill === 'reading' || skill === 'listening' ? outcome.scores[skill] : undefined;
  return score ? `${score.correct} of ${score.total} right` : 'Estimate';
}

export interface SkillBandsProps {
  outcome: PlacementOutcome;
  compact?: boolean;
  className?: string;
}

/** One row per skill plus grammar and vocabulary: the band, or a "Skipped" badge. */
export function SkillBands({ outcome, compact = false, className }: SkillBandsProps) {
  const rows = [
    ...PLACEMENT_SKILLS.map((skill) => ({ key: skill, label: SKILL_META[skill].label, Icon: SKILL_META[skill].icon, band: outcome.bands[skill], note: scoreNote(outcome, skill) })),
    {
      key: 'language',
      label: 'Grammar and vocabulary',
      Icon: SKILL_META.grammar.icon,
      band: outcome.language?.band ?? null,
      note: outcome.language && outcome.language.total > 0 ? `${outcome.language.correct} of ${outcome.language.total} right` : 'Estimate',
    },
  ];
  return (
    <ul className={cx(compact ? 'grid grid-cols-1 gap-1.5 sm:grid-cols-2' : 'divide-y divide-line/70', className)}>
      {rows.map(({ key, label, Icon, band, note }) => (
        <li key={key} className={cx('flex items-center gap-3', compact ? 'py-0.5' : 'py-3')}>
          <span className={cx('grid shrink-0 place-items-center rounded-xl bg-surface-3 text-muted', compact ? 'size-8' : 'size-10')}>
            <Icon aria-hidden className={compact ? 'size-4' : 'size-5'} />
          </span>
          <span className="min-w-0 flex-1">
            <span className={cx('block font-semibold text-ink', compact ? 'text-sm' : 'text-[0.9375rem]')}>{label}</span>
            {compact ? null : <span className="block text-sm text-muted">{band === null ? 'Not measured' : note}</span>}
          </span>
          {band === null ? (
            <Badge size={compact ? 'sm' : 'md'}>Skipped</Badge>
          ) : (
            <BandBadge band={band} size="sm" aria-label={`About band ${formatBand(band)}`} />
          )}
        </li>
      ))}
    </ul>
  );
}

export interface PlacementResultProps {
  outcome: PlacementOutcome;
  onDone: () => void;
  onRetake: () => void;
}

export function PlacementResult({ outcome, onDone, onRetake }: PlacementResultProps) {
  const overall = overallEstimate(outcome.bands);
  const skipped = PLACEMENT_SKILLS.filter((skill) => outcome.bands[skill] === null);
  return (
    <Page skill="brand" width="narrow" title="Placement test">
      <PageHeader eyebrow="Placement test" title="Your starting estimates" subtitle="Rough guides from a short test. Your practice scores will sharpen them quickly." />
      <div className="animate-rise space-y-5">
        <Card padding="lg" className="flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
          <Mascot mood="proud" size={84} />
          {overall !== null ? (
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold uppercase tracking-wide text-skill-ink">Estimated overall</p>
              <p className="mt-1 flex flex-wrap items-center justify-center gap-2 font-display text-xl font-extrabold text-ink sm:justify-start">
                About <BandBadge band={overall} size="lg" />
              </p>
              <p className="mt-1 text-sm text-muted">An estimate from all four skills, rounded like the real test.</p>
            </div>
          ) : (
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg font-extrabold text-ink">No overall estimate yet</p>
              <p className="mt-1 text-sm text-muted">
                An overall band needs all four skills. You skipped {skipped.map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join(', ').replace(/, ([^,]*)$/, ' and $1')}; practise
                {skipped.length === 1 ? ' it' : ' them'} and the estimate will appear.
              </p>
            </div>
          )}
        </Card>
        <Card padding="md">
          <SkillBands outcome={outcome} />
        </Card>
        <p className="flex items-start gap-2 text-sm text-muted">
          <Sparkles aria-hidden className="mt-0.5 size-4 shrink-0 text-skill-ink" />
          Writing and Speaking are your own estimates. Reading and Listening come from a few questions, so they can be half a band or more out.
        </p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" icon={RotateCcw} onClick={onRetake}>
            Take it again
          </Button>
          <Button onClick={onDone}>Done</Button>
        </div>
      </div>
    </Page>
  );
}
