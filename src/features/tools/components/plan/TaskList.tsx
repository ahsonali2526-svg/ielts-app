import { ArrowRight, Check, ClipboardCheck, type LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';
import type { StudyPlan } from '@/content';
import { Badge, Button, SKILL_META, SkillScope, cx, useReducedMotion, type SkillKey } from '@/ui';
import { setDone } from '../../logic/done';
import { taskKey } from '../../logic/plans';

type Unit = StudyPlan['schedule'][number];
type Task = Unit['tasks'][number];

const isSkillKey = (value: string): value is SkillKey => value in SKILL_META;

function taskLook(skill: Task['skill']): { scope: SkillKey | 'brand'; icon: LucideIcon; label: string } {
  if (isSkillKey(skill)) return { scope: skill, icon: SKILL_META[skill].icon, label: SKILL_META[skill].label };
  return { scope: 'brand', icon: ClipboardCheck, label: 'Review' };
}

export interface TaskListProps {
  planId: string;
  unit: Unit;
  done: Readonly<Record<string, number>>;
  /** Called after a tick, with whether every task of the unit is now done. */
  onTicked?: (allDone: boolean) => void;
}

/** One day's tasks as a checklist; each task can open its practice screen. */
export function TaskList({ planId, unit, done, onTicked }: TaskListProps) {
  const reduce = useReducedMotion();
  const keys = unit.tasks.map((_, i) => taskKey(planId, unit.label, i));
  return (
    <ul className="flex flex-col gap-2.5">
      {unit.tasks.map((task, i) => {
        const key = keys[i] ?? '';
        const ticked = done[key] !== undefined;
        const look = taskLook(task.skill);
        const Icon = look.icon;
        const toggle = () => {
          setDone(key, !ticked);
          if (!ticked) onTicked?.(keys.every((k, j) => j === i || done[k] !== undefined));
        };
        return (
          <SkillScope key={key} skill={look.scope} as="li">
            <div className={cx('flex items-start gap-3 rounded-2xl border p-3 transition-colors sm:p-3.5', ticked ? 'border-good/30 bg-good-soft/60' : 'border-line bg-surface')}>
              <button
                type="button"
                role="checkbox"
                aria-checked={ticked}
                aria-label={`${ticked ? 'Done' : 'Not done'}: ${task.title}`}
                onClick={toggle}
                className={cx(
                  'relative mt-0.5 grid size-11 shrink-0 place-items-center rounded-2xl border-2 transition-colors',
                  ticked ? 'border-good bg-good text-white' : 'border-line-strong bg-surface-2 text-transparent hover:border-skill',
                )}
              >
                <motion.span key={String(ticked)} initial={reduce || !ticked ? false : { scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 20 }}>
                  <Check aria-hidden="true" className="size-5" strokeWidth={3} />
                </motion.span>
              </button>
              <div className="min-w-0 flex-1">
                <p className={cx('text-pretty text-[0.9375rem] leading-snug font-semibold', ticked ? 'text-muted line-through decoration-good/50' : 'text-ink')}>{task.title}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <Badge tone="skill" size="sm" icon={Icon}>
                    {look.label}
                  </Badge>
                  <Badge tone="neutral" size="sm">
                    {task.minutes} min
                  </Badge>
                  {task.to ? (
                    <span className="ml-auto sm:hidden">
                      <Button to={task.to} variant="soft" size="sm" iconRight={ArrowRight} aria-label={`Open: ${task.title}`}>
                        Open
                      </Button>
                    </span>
                  ) : null}
                </div>
              </div>
              {task.to ? (
                <span className="hidden shrink-0 self-center sm:block">
                  <Button to={task.to} variant="soft" size="sm" iconRight={ArrowRight} aria-label={`Open: ${task.title}`}>
                    Open
                  </Button>
                </span>
              ) : null}
            </div>
          </SkillScope>
        );
      })}
    </ul>
  );
}
