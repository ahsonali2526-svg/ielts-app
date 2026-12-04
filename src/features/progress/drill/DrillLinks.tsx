/** Ways into a type drill: tappable "trickiest type" bars for the mistakes and skills tabs. */
import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { cx, SkillScope } from '@/ui';
import { formatCount, kindLabel, kindSkill } from '../logic/format';
import type { DrillTarget } from './logic';

const openText = (n: number) => (n === 1 ? '1 open mistake' : `${formatCount(n)} open mistakes`);

/** Ranked bars, one per skill and type, each opening that type's drill. */
export function DrillTargetList({ targets, label = 'Drill a question type', className }: { targets: readonly DrillTarget[]; label?: string; className?: string }) {
  const top = Math.max(1, ...targets.map((t) => t.open));
  return (
    <ol aria-label={label} className={cx('m-0 flex w-full list-none flex-col gap-1 p-0', className)}>
      {targets.map((t) => (
        <li key={`${t.kind}-${t.tag}`} className="min-w-0">
          <SkillScope skill={kindSkill(t.kind)}>
            <Link
              to={t.path}
              aria-label={`Drill ${t.label} (${kindLabel(t.kind)}), ${openText(t.open)}`}
              className="group -mx-2 flex items-center gap-2 rounded-2xl px-2 py-2 transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-skill"
            >
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{t.label}</span>
                  <span className="shrink-0 text-xs text-muted">{kindLabel(t.kind)}</span>
                  <span className="tabular shrink-0 font-display text-sm font-bold text-ink">{formatCount(t.open)}</span>
                </span>
                <span aria-hidden="true" className="mt-1.5 block h-2.5 overflow-hidden rounded-full bg-surface-3">
                  <span className="block h-full rounded-full bg-skill" style={{ width: `${Math.max(6, (t.open / top) * 100)}%` }} />
                </span>
              </span>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
            </Link>
          </SkillScope>
        </li>
      ))}
    </ol>
  );
}
