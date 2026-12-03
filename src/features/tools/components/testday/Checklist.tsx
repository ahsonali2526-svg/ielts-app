import { Check, Moon, Package, RotateCcw, Sun, type LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { celebrate } from '@/store';
import { Button, Card, ProgressBar, ProgressRing, cx, toast, useConfirm, useReducedMotion } from '@/ui';
import { clearDone, setDone } from '../../logic/done';
import { CHECKLIST, CHECKLIST_SIZE, checklistKey, type ChecklistGroup } from '../../logic/testDay';

const GROUP_ICON: Record<ChecklistGroup['id'], LucideIcon> = { bring: Package, night: Moon, day: Sun };

/** The three test-day lists; ticks persist as `testday/<itemId>` in the progress store. */
export function Checklist({ done }: { done: Readonly<Record<string, number>> }) {
  const reduce = useReducedMotion();
  const confirm = useConfirm();
  const ticked = CHECKLIST.flatMap((g) => g.items).filter((i) => done[checklistKey(i.id)] !== undefined).length;

  const toggle = (id: string, group: ChecklistGroup) => {
    const key = checklistKey(id);
    const on = done[key] === undefined;
    setDone(key, on);
    if (!on) return;
    if (ticked + 1 === CHECKLIST_SIZE) {
      celebrate({ type: 'perfect', title: 'All set for test day', message: 'Every item is ticked. You are ready.' });
      return;
    }
    const groupDone = group.items.every((i) => i.id === id || done[checklistKey(i.id)] !== undefined);
    if (groupDone) toast.success(`${group.title}: all done`);
  };

  const reset = async () => {
    if (await confirm({ title: 'Untick everything?', message: 'Handy when you book another test.', confirmLabel: 'Untick all', tone: 'danger' })) clearDone('testday/');
  };

  return (
    <div className="flex flex-col gap-4">
      <Card padding="md" className="flex items-center gap-4">
        <ProgressRing value={(ticked / CHECKLIST_SIZE) * 100} size={72} tone={ticked === CHECKLIST_SIZE ? 'good' : 'skill'} label="Checklist">
          <span className="font-display text-base font-extrabold tabular text-ink">
            {ticked}/{CHECKLIST_SIZE}
          </span>
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <p className="font-display text-base font-extrabold text-ink">{ticked === CHECKLIST_SIZE ? 'You are ready' : 'Tick things off as you go'}</p>
          <p className="text-sm text-muted">Your ticks are saved on this device.</p>
        </div>
        {ticked > 0 ? (
          <Button variant="ghost" size="sm" icon={RotateCcw} onClick={() => void reset()}>
            Reset
          </Button>
        ) : null}
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        {CHECKLIST.map((group) => {
          const Icon = GROUP_ICON[group.id];
          const n = group.items.filter((i) => done[checklistKey(i.id)] !== undefined).length;
          return (
            <Card key={group.id} as="section" padding="md" className="flex flex-col gap-3" aria-labelledby={`cl-${group.id}`}>
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="grid size-10 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-card">
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0">
                  <h3 id={`cl-${group.id}`} className="font-display text-base font-extrabold text-ink">{group.title}</h3>
                  <p className="text-sm text-muted">{group.blurb}</p>
                </div>
              </div>
              <ProgressBar value={n} max={group.items.length} size="sm" tone={n === group.items.length ? 'good' : 'skill'} aria-label={`${group.title}: ${n} of ${group.items.length}`} />
              <ul className="flex flex-col gap-1.5">
                {group.items.map((item) => {
                  const on = done[checklistKey(item.id)] !== undefined;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        onClick={() => toggle(item.id, group)}
                        className={cx('flex w-full items-start gap-3 rounded-2xl p-2.5 text-left transition-colors', on ? 'bg-good-soft/70' : 'hover:bg-surface-2')}
                      >
                        <span aria-hidden="true" className={cx('mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg border-2 transition-colors', on ? 'border-good bg-good text-white' : 'border-line-strong')}>
                          {on ? (
                            <motion.span initial={reduce ? false : { scale: 0.3 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }}>
                              <Check className="size-4" strokeWidth={3} />
                            </motion.span>
                          ) : null}
                        </span>
                        <span className="min-w-0">
                          <span className={cx('block text-[0.9375rem] font-semibold leading-snug', on ? 'text-muted line-through decoration-good/50' : 'text-ink')}>{item.title}</span>
                          <span className="mt-0.5 block text-sm leading-relaxed text-muted">{item.detail}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
