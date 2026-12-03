/** Desktop side list of every stage with its progress; a click scrolls the trail to that stage's banner. */
import { memo } from 'react';
import { Check } from 'lucide-react';
import { Card, cx, SkillScope } from '@/ui';
import type { PathStatus } from '../logic/progress';

export const StageList = memo(function StageList({ status, onJump }: { status: PathStatus; onJump: (stageId: string) => void }) {
  const currentId = status.currentStage?.stage.id;
  return (
    <Card padding="sm" className="p-2">
      <h2 className="px-3 pb-1 pt-2 text-xs font-bold uppercase tracking-wide text-muted">Stages</h2>
      <ol className="flex flex-col-reverse gap-0.5">
        {status.stages.map((s) => {
          const current = s.stage.id === currentId && status.next !== null;
          return (
            <li key={s.stage.id}>
              <SkillScope skill={s.stage.skill}>
                <button
                  type="button"
                  onClick={() => onJump(s.stage.id)}
                  className={cx(
                    'flex min-h-9 w-full items-center gap-3 rounded-xl px-3 py-1 text-left transition-colors hover:bg-surface-2',
                    current && 'bg-skill-soft hover:bg-skill-soft',
                  )}
                  aria-current={current ? 'step' : undefined}
                >
                  <span
                    className={cx(
                      'grid size-6 shrink-0 place-items-center rounded-lg font-display text-xs font-extrabold tabular',
                      s.complete ? 'bg-gold text-white' : 'bg-linear-to-br from-skill-from to-skill-to text-white',
                    )}
                    aria-hidden="true"
                  >
                    {s.complete ? <Check className="size-3.5" strokeWidth={3} /> : s.stage.number}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{s.stage.title}</span>
                  <span className="shrink-0 text-xs font-semibold tabular text-muted">
                    <span className="sr-only">{s.done} of {s.total} done</span>
                    <span aria-hidden="true">{s.done}/{s.total}</span>
                  </span>
                </button>
              </SkillScope>
            </li>
          );
        })}
      </ol>
    </Card>
  );
});
