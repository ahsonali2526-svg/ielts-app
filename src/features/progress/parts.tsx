/** Small pieces shared by the progress tabs: entrance motion, the kind icon tile, score chips and the tab fallbacks. */
import { Component, type ErrorInfo, type ReactNode } from 'react';
import type { ActivityKind } from '@/lib/gamification';
import type { Attempt } from '@/store';
import { Badge, BandBadge, Card, ErrorState, SKILL_META, Skeleton, SkillScope, cx } from '@/ui';
import { attemptScore, kindSkill, pctTone } from './logic/format';

/** Each block rises in turn on arrival (the global reduced-motion switch turns this off). */
export function rise(index: number, className?: string): { className: string; style: { animationDelay: string } } {
  return { className: cx("animate-rise", className), style: { animationDelay: `${Math.min(index, 8) * 45}ms` } };
}

/** A rounded tile with the skill's icon on its soft colour. */
export function KindIcon({ kind, size = 'md', className }: { kind: ActivityKind; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const skill = kindSkill(kind);
  const Icon = SKILL_META[skill].icon;
  return (
    <SkillScope as="span" skill={skill} className={cx("inline-flex shrink-0", className)}>
      <span
        aria-hidden="true"
        className={cx(
          'grid place-items-center bg-linear-to-br from-skill-from to-skill-to text-white shadow-card',
          size === 'sm' ? 'size-9 rounded-xl' : size === 'md' ? 'size-11 rounded-2xl' : 'size-14 rounded-2xl',
        )}
      >
        <Icon className={size === 'lg' ? 'size-7' : size === 'md' ? 'size-5' : 'size-4'} strokeWidth={2.25} />
      </span>
    </SkillScope>
  );
}

/** How an attempt scored, as a band badge or a coloured percentage chip. */
export function ScoreChip({ attempt }: { attempt: Attempt }) {
  const score = attemptScore(attempt);
  switch (score.type) {
    case 'band':
      return <BandBadge band={score.band} size="sm" />;
    case 'pct':
      return (
        <Badge tone={pctTone(score.pct)} className="tabular">
          {score.total > 0 ? `${score.correct}/${score.total}` : `${Math.round(score.pct * 100)}%`}
        </Badge>
      );
    case 'cards':
      return <Badge tone="info" className="tabular">{`${score.known}/${score.total} known`}</Badge>;
    default:
      return <Badge tone="neutral">Done</Badge>;
  }
}

/** What a tab shows while its code loads. */
export function TabSkeleton() {
  return (
    <div className="grid gap-5 lg:grid-cols-2" aria-busy="true" aria-label="Loading">
      <Skeleton variant="card" height={260} />
      <Skeleton variant="card" height={260} />
      <Skeleton variant="card" height={160} className="lg:col-span-2" />
    </div>
  );
}

/** A card-shaped section with the standard heading row. */
export function Panel({ title, icon, aside, children, className, padding = 'lg' }: { title?: ReactNode; icon?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string; padding?: 'md' | 'lg' }) {
  return (
    <Card as="section" padding={padding} className={cx('flex min-w-0 flex-col gap-4', className)}>
      {title ? (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h2 className="flex items-center gap-2 font-display text-lg font-extrabold tracking-tight text-ink">
            {icon}
            {title}
          </h2>
          {aside}
        </div>
      ) : null}
      {children}
    </Card>
  );
}

interface BoundaryState {
  error: unknown;
}

/** Keeps one broken tab from taking the whole progress screen down; "Try again" remounts it. */
export class TabBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  override state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return { error };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo) {
    if (import.meta.env.DEV) console.warn('Progress tab failed', error, info.componentStack);
  }

  override render() {
    if (this.state.error) {
      return (
        <ErrorState
          title="This tab hit a snag"
          message="Your progress is safe. Try again, or open another tab."
          error={this.state.error}
          onRetry={() => this.setState({ error: null })}
          back="/"
          backLabel="Back to home"
        />
      );
    }
    return this.props.children;
  }
}
