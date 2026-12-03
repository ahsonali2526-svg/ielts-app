/** The banner at the foot of each stage: number, title, progress, altitude, and a gold "Cleared" when complete. */
import { memo } from 'react';
import { Check, Mountain } from 'lucide-react';
import { cx, ProgressBar, SkillScope } from '@/ui';
import { altitudeLabel, type StageStatus } from '../logic/progress';

export interface StageBannerProps {
  status: StageStatus;
  current: boolean;
  /** True right after the learner cleared it (plays a little pop). */
  fresh?: boolean;
}

export const StageBanner = memo(function StageBanner({ status, current, fresh }: StageBannerProps) {
  const { stage, done, total, complete, altitude } = status;
  return (
    <SkillScope skill={stage.skill}>
      <div
        className={cx(
          'relative mx-auto w-[min(21rem,calc(100%-1.5rem))] rounded-3xl border bg-surface/92 p-3.5 shadow-raised backdrop-blur-md sm:w-[24rem] sm:p-4',
          complete ? 'border-gold/60' : current ? 'border-skill/50' : 'border-line/70',
          fresh && 'animate-pop',
        )}
      >
        <div className="flex items-center gap-3">
          <div
            className={cx(
              'relative grid size-12 shrink-0 place-items-center rounded-2xl font-display text-xl font-extrabold tabular text-white shadow-card',
              'bg-linear-to-br from-skill-from to-skill-to',
            )}
            aria-hidden="true"
          >
            {stage.number}
            {complete && (
              <span className="absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full border-2 border-surface bg-gold text-white">
                <Check className="size-3.5" strokeWidth={3.4} />
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wide text-skill-ink">Stage {stage.number}</p>
              <p className="inline-flex items-center gap-1 text-xs font-semibold text-muted tabular">
                <Mountain aria-hidden="true" className="size-3.5" />
                {altitudeLabel(altitude)}
              </p>
            </div>
            <h2 className="truncate font-display text-lg font-extrabold leading-tight tracking-tight text-ink">{stage.title}</h2>
          </div>
        </div>
        <p className="mt-2 line-clamp-2 text-sm leading-snug text-muted">{stage.blurb}</p>
        <div className="mt-2.5 flex items-center gap-3">
          <ProgressBar value={done} max={total} size="sm" tone={complete ? 'gold' : 'skill'} aria-label={`${stage.title}: ${done} of ${total} steps done`} className="flex-1" />
          <span className={cx('shrink-0 text-xs font-bold tabular', complete ? 'text-warn-ink' : 'text-muted')}>
            {complete ? 'Cleared' : `${done} of ${total}`}
          </span>
        </div>
      </div>
    </SkillScope>
  );
});
