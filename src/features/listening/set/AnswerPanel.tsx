/**
 * Answer progress, the question palette, the clock and Submit. Desktop shows it as a card in the sticky rail;
 * phones pin a compact version to the bottom of the screen (above the tab bar while the navigation shows).
 */
import { Send } from 'lucide-react';
import type { QuestionGroup } from '@/content';
import { countAnswered, countQuestions, QuestionNav } from '@/engine/questions';
import { Button, Card, ProgressBar, TimerPill, cx } from '@/ui';
import { CHECK_SECONDS } from '../logic/catalogue';
import type { SetSession } from './useSetSession';

interface PanelProps {
  session: SetSession;
  groups: readonly QuestionGroup[];
  active: number | undefined;
  onSelect: (n: number) => void;
  onSubmit: () => void;
  className?: string;
}

/** The clock that matters right now: the two-minute check in exam mode, else time spent. */
function Clock({ session, size = 'md' }: { session: SetSession; size?: 'sm' | 'md' }) {
  if (session.checking || (session.mode === 'exam' && session.audioEnded)) {
    return <TimerPill seconds={session.checkLeft} total={CHECK_SECONDS} label="Time to check" size={size} />;
  }
  return <TimerPill seconds={session.elapsed} label="Time spent" size={size} />;
}

export function AnswerPanel({ session, groups, active, onSelect, onSubmit, className }: PanelProps) {
  const total = countQuestions(groups);
  const answered = countAnswered(groups, session.answers);
  return (
    <Card padding="none" className={cx('flex-col gap-4 p-5', className)}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.06em] text-muted">Your answers</p>
          <p className="font-display text-xl font-extrabold tabular text-ink">
            {answered}
            <span className="text-base text-muted"> of {total}</span>
          </p>
        </div>
        <Clock session={session} />
      </div>
      <ProgressBar value={total ? (answered / total) * 100 : 0} size="sm" aria-label="Questions answered" />
      <QuestionNav groups={groups} answers={session.answers} active={active} onSelect={onSelect} hideSummary />
      {session.checking ? <p className="text-sm text-muted">The recording has finished. Check your answers: the test closes when the timer ends.</p> : null}
      <Button variant="primary" full iconRight={Send} onClick={onSubmit}>
        Submit answers
      </Button>
    </Card>
  );
}

export function MobileAnswerBar({ session, groups, active, onSelect, onSubmit, chromeHidden }: Omit<PanelProps, 'className'> & { chromeHidden: boolean }) {
  return (
    <div
      className={cx('sticky z-30 -mx-4 bg-bg/90 px-4 pt-2 backdrop-blur-md sm:-mx-6 sm:px-6 lg:hidden', chromeHidden ? 'bottom-0 pb-safe' : 'pb-2')}
      style={chromeHidden ? undefined : { bottom: 'calc(4rem + max(0.5rem, env(safe-area-inset-bottom)))' }}
    >
      <Card padding="none" className="flex items-center gap-2 py-2 pl-2 pr-2">
        <QuestionNav groups={groups} answers={session.answers} active={active} onSelect={onSelect} hideSummary className="min-w-0 flex-1" />
        {session.checking ? <Clock session={session} size="sm" /> : null}
        <Button variant="primary" size="sm" iconRight={Send} onClick={onSubmit} className="shrink-0">
          Submit
        </Button>
      </Card>
    </div>
  );
}
