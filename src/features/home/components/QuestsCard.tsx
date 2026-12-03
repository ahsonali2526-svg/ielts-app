/**
 * Today's three quests: progress bars, the XP each one pays, and a tick that pops in when a quest is done.
 * Each row opens the best place to work on that quest.
 */
import { Check, ChevronRight, Sparkles as SparklesIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router';
import { Mascot, Sparkles, XpGem } from '@/graphics/art';
import type { QuestToday } from '@/store';
import { Badge, Card, ProgressBar, SKILL_META, SectionTitle, SkillScope, cx, useReducedMotion } from '@/ui';
import { skillOf } from '../logic/dashboard';

export interface QuestRow {
  quest: QuestToday;
  /** Where to work on it. */
  route: string;
}

export function QuestsCard({ rows }: { rows: QuestRow[] }) {
  const done = rows.filter((r) => r.quest.done).length;
  const all = rows.length > 0 && done === rows.length;
  return (
    <Card as="section" aria-label="Today's quests">
      <SectionTitle
        title="Today's quests"
        subtitle="Three fresh goals every day"
        action={<Badge tone={all ? 'good' : 'neutral'} icon={all ? Check : undefined}>{`${done} of ${rows.length} done`}</Badge>}
      />
      {all ? <AllDone /> : null}
      <ul className="-mx-2 flex flex-col gap-1">
        {rows.map((row) => (
          <QuestItem key={row.quest.quest.id} row={row} />
        ))}
      </ul>
    </Card>
  );
}

function QuestItem({ row }: { row: QuestRow }) {
  const { quest, value, target, done } = row.quest;
  const skill = skillOf(quest.kind);
  const Icon = skill === 'brand' ? SparklesIcon : SKILL_META[skill].icon;
  return (
    <li>
      <SkillScope skill={skill}>
        <Link
          to={row.route}
          className="group flex items-center gap-3 rounded-2xl px-2 py-2.5 transition-colors hover:bg-surface-2 focus-visible:bg-surface-2 sm:gap-4"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-[0_6px_14px_-8px_var(--skill)]">
            <Icon aria-hidden="true" className="size-5" strokeWidth={2.3} />
          </span>
          <span className="min-w-0 flex-1">
            <span className={cx('block text-pretty text-[0.9375rem] font-semibold leading-snug', done ? 'text-muted' : 'text-ink')}>{quest.title}</span>
            <span className="mt-1.5 flex items-center gap-2.5">
              <ProgressBar value={value} max={target} size="sm" tone={done ? 'good' : 'skill'} aria-label={`${quest.title}: ${value} of ${target}`} className="max-w-48" />
              <span className="tabular shrink-0 text-xs font-bold text-muted">
                {value}/{target}
              </span>
            </span>
          </span>
          <span className={cx('tabular inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-xs font-bold', done ? 'bg-good-soft text-good-ink' : 'bg-[color-mix(in_oklab,var(--gold)_20%,var(--surface))] text-warn-ink')}>
            <XpGem size={14} />+{quest.xp}
            <span className="sr-only"> XP{done ? ', earned' : ''}</span>
          </span>
          <Tick done={done} />
          <ChevronRight aria-hidden="true" className="-ml-1 size-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 max-sm:hidden" />
        </Link>
      </SkillScope>
    </li>
  );
}

function Tick({ done }: { done: boolean }) {
  const reduce = useReducedMotion();
  if (!done) return <span aria-hidden="true" className="size-7 shrink-0 rounded-full border-2 border-dashed border-line-strong" />;
  return (
    <motion.span
      aria-hidden="true"
      className="grid size-7 shrink-0 place-items-center rounded-full bg-good text-white shadow-[0_4px_12px_-4px_var(--good)]"
      initial={reduce ? false : { scale: 0.3, rotate: -40, opacity: 0 }}
      animate={{ scale: 1, rotate: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 16, delay: 0.15 }}
    >
      <Check className="size-4" strokeWidth={3.2} />
    </motion.span>
  );
}

function AllDone() {
  return (
    <div className="relative mb-4 flex items-center gap-4 overflow-hidden rounded-2xl bg-good-soft p-4 animate-pop">
      <Mascot mood="cheer" size={64} animated className="shrink-0" />
      <div className="min-w-0">
        <p className="font-display text-lg font-extrabold text-good-ink">All three quests done!</p>
        <p className="text-sm text-ink">Brilliant work. New quests arrive tomorrow.</p>
      </div>
      <Sparkles size={36} className="absolute right-3 top-2 max-sm:hidden" color="var(--gold)" />
    </div>
  );
}
