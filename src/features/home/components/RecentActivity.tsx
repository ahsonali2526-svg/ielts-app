/** The last three finished activities with their scores, each one link away from trying it again. */
import { Link } from 'react-router';
import { XpGem } from '@/graphics/art';
import { formatRelative } from '@/lib/dates';
import { routeFor, type Attempt } from '@/store';
import { BandBadge, Card, SKILL_META, SectionTitle, SkillScope, cx } from '@/ui';
import { KIND_LABEL, attemptScore, skillOf } from '../logic/dashboard';

export function RecentActivity({ attempts, now }: { attempts: Attempt[]; now: number }) {
  if (attempts.length === 0) return null;
  return (
    <Card as="section" aria-label="Recent activity">
      <SectionTitle title="Recent activity" action={{ label: 'See all', to: '/progress' }} />
      <ul className="-mx-2 flex flex-col gap-1">
        {attempts.map((a) => (
          <Row key={a.id} attempt={a} now={now} />
        ))}
      </ul>
    </Card>
  );
}

function Row({ attempt, now }: { attempt: Attempt; now: number }) {
  const skill = skillOf(attempt.kind);
  const Icon = skill === 'brand' ? SKILL_META.guide.icon : SKILL_META[skill].icon;
  const score = attemptScore(attempt);
  const to = attempt.kind === 'mock' ? `/mock/result/${attempt.id}` : routeFor(attempt.kind, attempt.refId);
  const tone = score.pct === null ? '' : score.pct >= 80 ? 'text-good-ink' : score.pct >= 50 ? 'text-ink' : 'text-bad-ink';
  return (
    <li>
      <SkillScope skill={skill}>
        <Link to={to} className="flex items-center gap-3 rounded-2xl px-2 py-2.5 transition-colors hover:bg-surface-2 focus-visible:bg-surface-2">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-skill-soft text-skill">
            <Icon aria-hidden="true" className="size-5" strokeWidth={2.3} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[0.9375rem] font-semibold text-ink">{attempt.title || KIND_LABEL[attempt.kind]}</span>
            <span className="block truncate text-[0.8125rem] text-muted">
              {KIND_LABEL[attempt.kind]} · {formatRelative(attempt.at, now)}
            </span>
          </span>
          <span className="flex shrink-0 flex-col items-end gap-1">
            {score.band !== null && score.pct === null ? (
              <BandBadge band={score.band} size="sm" />
            ) : score.text ? (
              <span className={cx('tabular font-display text-[0.9375rem] font-extrabold', tone)}>
                {score.text}
                {score.pct !== null ? <span className="ml-1 text-xs font-bold text-muted">{score.pct}%</span> : null}
              </span>
            ) : (
              <span className="text-[0.8125rem] font-semibold text-muted">Done</span>
            )}
            {attempt.xp > 0 ? (
              <span className="tabular inline-flex items-center gap-0.5 text-xs font-bold text-muted">
                <XpGem size={12} />+{attempt.xp} XP
              </span>
            ) : null}
          </span>
        </Link>
      </SkillScope>
    </li>
  );
}
