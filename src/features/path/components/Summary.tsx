/**
 * The compact header card: overall progress (steps done of total), the altitude metaphor and the one primary action,
 * "Continue", which opens the next recommended step. On desktop it sits in a sticky side column above the stage list.
 */
import { memo, type Ref } from 'react';
import { ArrowRight, LocateFixed, Mountain, Trophy } from 'lucide-react';
import { Button, Card, cx, IconButton, ProgressRing, SkillScope } from '@/ui';
import { altitudeLabel, type NodeStatus, type PathStatus } from '../logic/progress';
import { KIND_META } from './kinds';

export interface SummaryProps {
  status: PathStatus;
  onContinue: (node: NodeStatus) => void;
  onLocate: () => void;
  /** Desktop side column: buttons stack. */
  wide?: boolean;
  ref?: Ref<HTMLElement>;
}

export const Summary = memo(function Summary({ status, onContinue, onLocate, wide, ref }: SummaryProps) {
  const { next, done, total, altitude, currentStage } = status;
  const summit = next === null && total > 0;
  const NextIcon = next ? KIND_META[next.node.kind].icon : null;
  return (
    <Card ref={ref} padding="none" className={cx('flex flex-col gap-4', wide ? 'p-4' : 'p-5')}>
      <div className="flex items-center gap-4">
        <ProgressRing value={done} max={Math.max(1, total)} size={76} tone="brand" label="Path progress">
          <span className="font-display text-base font-extrabold tabular text-ink">{Math.round(status.pct * 100)}%</span>
        </ProgressRing>
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-brand-ink">
            <Mountain aria-hidden="true" className="size-3.5" />
            Altitude
          </p>
          <p className="font-display text-2xl font-extrabold tracking-tight text-ink tabular">{altitudeLabel(altitude)}</p>
          <p className="text-sm text-muted tabular">
            {done} of {total} steps
            {currentStage && !summit ? <> · Stage {currentStage.stage.number}</> : null}
          </p>
        </div>
      </div>

      {summit && (
        <div className="flex items-start gap-3 rounded-2xl bg-good-soft p-3 text-good-ink">
          <Trophy aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          <p className="text-sm font-semibold">You reached Cloud Nine. Every step is done: keep sharp with a fresh mock test.</p>
        </div>
      )}
      {next && NextIcon && (
        <SkillScope skill={next.node.skill} className="flex items-center gap-3 rounded-2xl bg-skill-soft p-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-linear-to-br from-skill-from to-skill-to text-white" aria-hidden="true">
            <NextIcon className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-skill-ink">Up next · {KIND_META[next.node.kind].label}</p>
            <p className="line-clamp-2 font-display font-bold leading-snug text-ink">{next.node.title}</p>
          </div>
        </SkillScope>
      )}

      <div className={cx('flex', wide ? 'flex-col gap-1' : 'flex-row gap-2')}>
        {next && (
          <Button size="lg" full={wide} className={wide ? undefined : 'min-w-0 flex-1'} iconRight={ArrowRight} to={next.node.to} onClick={() => onContinue(next)}>
            {done === 0 ? 'Start the climb' : 'Continue'}
          </Button>
        )}
        {summit && <Button size="lg" full={wide} className={wide ? undefined : 'min-w-0 flex-1'} iconRight={ArrowRight} to="/mock">Mock tests</Button>}
        {wide ? (
          <Button variant="ghost" icon={LocateFixed} onClick={onLocate} full>Show me on the trail</Button>
        ) : (
          <IconButton label="Show me on the trail" icon={LocateFixed} variant="soft" size="lg" onClick={onLocate} className="shrink-0" />
        )}
      </div>
    </Card>
  );
});
