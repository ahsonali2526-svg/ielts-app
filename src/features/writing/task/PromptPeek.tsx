/** The question folded into one bar (used beside wide steps): the first line of the task, and a toggle for the rest. */
import { ChevronDown } from 'lucide-react';
import { Card, cx } from '@/ui';
import { promptTextOf, type LoadedTask } from '../taskModel';

export function PromptPeek({ task, open, onToggle }: { task: LoadedTask; open: boolean; onToggle: () => void }) {
  const first = promptTextOf(task).split(/\n/).find((l) => l.trim()) ?? '';
  return (
    <Card padding="none" className="p-0">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 rounded-[inherit] px-4 py-3 text-left transition-colors hover:bg-surface-2 sm:px-5"
      >
        <span className="shrink-0 rounded-full bg-skill-soft px-2.5 py-1 text-xs font-bold text-skill-ink">The task</span>
        <span className={cx('min-w-0 flex-1 text-sm text-ink', open ? 'line-clamp-2' : 'truncate')}>{first}</span>
        <span className="flex shrink-0 items-center gap-1 text-sm font-bold text-skill-ink">
          <span className="max-sm:hidden">{open ? 'Hide' : 'Show'}</span>
          <ChevronDown aria-hidden="true" className={cx('size-4 transition-transform', open && 'rotate-180')} />
        </span>
      </button>
    </Card>
  );
}
