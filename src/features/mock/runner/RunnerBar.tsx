import { X } from 'lucide-react';
import { IconButton, SKILL_META, SkillScope, Stepper, TimerPill, cx } from '@/ui';
import { SECTION_LABEL, type SectionId } from '../logic/constants';

interface RunnerBarProps {
  title: string;
  sections: readonly SectionId[];
  /** Index of the current section (sections.length = marking). */
  index: number;
  /** Countdown shown on the right, when the stage has one. */
  timer: { seconds: number; total: number; label: string } | null;
  onLeave: () => void;
}

/** The slim exam bar while the chrome is hidden: leave, where you are, and the clock. */
export function RunnerBar({ title, sections, index, timer, onLeave }: RunnerBarProps) {
  const current = sections[index];
  const Icon = current ? SKILL_META[current].icon : SKILL_META.mock.icon;
  return (
    <header className="border-b border-line bg-bg/90 px-3 pt-[env(safe-area-inset-top)] backdrop-blur-md sm:px-6 lg:px-10">
      <div className="mx-auto flex min-h-16 max-w-[1440px] items-center gap-3 py-2">
        <IconButton label="Leave the test" icon={X} variant="ghost" onClick={onLeave} />
        <SkillScope skill={current ?? 'mock'} className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-linear-to-br from-skill-from to-skill-to text-white">
            <Icon aria-hidden="true" className="size-[18px]" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold text-faint">{title}</span>
            <span className="block truncate font-display text-[0.9375rem] font-extrabold text-ink">
              {current ? SECTION_LABEL[current] : 'Marking'}
              {sections.length > 1 && current ? <span className="font-semibold text-muted tabular"> · {index + 1} of {sections.length}</span> : null}
            </span>
          </span>
        </SkillScope>
        <div className={cx('mx-auto hidden min-w-0 max-w-xl flex-1 px-4 lg:block', sections.length < 2 && 'invisible')}>
          {sections.length > 1 ? <Stepper steps={[...sections.map((s) => SECTION_LABEL[s]), 'Result']} current={index} aria-label="Test sections" /> : null}
        </div>
        <div className="ml-auto flex shrink-0 items-center">
          {timer ? <TimerPill seconds={timer.seconds} total={timer.total} label={timer.label} warnAt={timer.total >= 600 ? 600 : undefined} /> : null}
        </div>
      </div>
    </header>
  );
}
