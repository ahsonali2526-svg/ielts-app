import type { ReactNode } from 'react';
import { Flag } from 'lucide-react';
import type { QuestionGroup } from '@/content';
import { QuestionNav, type Answers } from '@/engine/questions';
import { Button, Card, IconButton, cx, useIsMobile } from '@/ui';

interface QuestionDockProps {
  /** Groups renumbered to the test's numbers (1..40). */
  groups: readonly QuestionGroup[];
  answers: Answers;
  flagged: readonly number[];
  active: number | undefined;
  onSelect: (n: number) => void;
  onFlag: (n: number) => void;
  action?: ReactNode;
  /** Stay in the flow on desktop (when the screen already fits the viewport, as the reading split does). */
  staticOnDesktop?: boolean;
}

/** Sticky bottom bar: the 1-40 palette, a flag for the current question and the section's main action. */
export function QuestionDock({ groups, answers, flagged, active, onSelect, onFlag, action, staticOnDesktop = false }: QuestionDockProps) {
  const mobile = useIsMobile();
  const isFlagged = active !== undefined && flagged.includes(active);
  const flagLabel = isFlagged ? `Remove flag from ${active}` : `Flag question ${active ?? ''}`;
  return (
    <div className={cx('sticky bottom-0 z-30 -mx-4 mt-4 bg-bg/90 px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-md sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0', staticOnDesktop && 'lg:static lg:mt-3 lg:bg-transparent lg:p-0 lg:backdrop-blur-none')}>
      <Card padding="none" className="flex items-center gap-3 px-3 py-2 sm:gap-4 sm:px-5 sm:py-3">
        <QuestionNav groups={groups} answers={answers} flagged={flagged} active={active} onSelect={onSelect} hideSummary className="min-w-0 flex-1" />
        <div className="flex shrink-0 items-center gap-2">
          {mobile ? (
            <IconButton label={flagLabel} icon={Flag} variant={isFlagged ? 'soft' : 'outline'} aria-pressed={isFlagged} disabled={active === undefined} onClick={() => active !== undefined && onFlag(active)} />
          ) : (
            <Button variant={isFlagged ? 'soft' : 'outline'} size="sm" icon={Flag} aria-pressed={isFlagged} disabled={active === undefined} onClick={() => active !== undefined && onFlag(active)} className="tabular">
              {isFlagged ? `Flagged ${active}` : `Flag ${active ?? ''}`}
            </Button>
          )}
          {action}
        </div>
      </Card>
    </div>
  );
}
