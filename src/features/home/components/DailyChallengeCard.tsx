/** Today's daily challenge: ten mixed questions, whether today's scored go is done, and the run of days with one. */
import { Check, ChevronRight, Zap } from 'lucide-react';
import { SkillArt } from '@/graphics/art';
import { Badge, Card, SkillScope } from '@/ui';
import { DAILY_CHALLENGE_ID, type DailyChallengeStatus } from '../logic/dashboard';

export const DAILY_CHALLENGE_ROUTE = `/games/${DAILY_CHALLENGE_ID}`;

export function DailyChallengeCard({ status }: { status: DailyChallengeStatus }) {
  const { result, streak } = status;
  return (
    <SkillScope skill="games">
      <Card to={DAILY_CHALLENGE_ROUTE} tone="skill" padding="none" className="group flex items-center gap-4 p-4 sm:p-5">
        <SkillArt skill="games" size={52} className="shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-display text-base font-extrabold text-ink sm:text-lg">Daily challenge</span>
            {result ? (
              <Badge tone="good" icon={Check}>
                Done
              </Badge>
            ) : null}
          </span>
          <span className="block text-sm text-muted">
            {result ? `You scored ${result.correct} of ${result.total} today. A new set arrives tomorrow.` : 'Ten mixed questions, the same for everyone today. About 4 min.'}
          </span>
          {streak > 1 ? (
            <span className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-skill-ink">
              <Zap aria-hidden="true" className="size-3.5" /> {streak} days in a row
            </span>
          ) : null}
        </span>
        <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-skill transition-transform group-hover:translate-x-0.5" />
      </Card>
    </SkillScope>
  );
}
