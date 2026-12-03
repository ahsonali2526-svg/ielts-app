/**
 * History: every finished activity, newest first, grouped by day, with the kind icon, title, score or band, XP,
 * duration and time. Filter by skill (kept in `?skill=`); tap a row to reopen the item.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ChevronRight, Clock, ListChecks } from 'lucide-react';
import { EmptyArt, XpGem } from '@/graphics/art';
import { formatDuration } from '@/lib/dates';
import { useProgress, useToday, type Attempt } from '@/store';
import { Button, Card, EmptyState, FilterChips, cx } from '@/ui';
import { clockTime, formatCount, kindLabel, modeLabel, reopenRoute } from '../logic/format';
import { filterAttempts, groupByDay, kindCounts, parseKind, totals, type KindFilter } from '../logic/history';
import { KindIcon, ScoreChip, rise } from '../parts';

const PAGE = 40;

export function HistoryTab() {
  const attempts = useProgress((s) => s.attempts);
  const today = useToday();
  const [params, setParams] = useSearchParams();
  const kind = parseKind(params.get('skill'));
  const [limit, setLimit] = useState(PAGE);
  // Back and forward can change the filter without a click: start from the first page again when it does.
  const [limitFor, setLimitFor] = useState(kind);
  if (limitFor !== kind) {
    setLimitFor(kind);
    setLimit(PAGE);
  }

  const counts = useMemo(() => kindCounts(attempts), [attempts]);
  const list = useMemo(() => filterAttempts(attempts, kind), [attempts, kind]);
  const sum = useMemo(() => totals(list), [list]);
  const groups = useMemo(() => groupByDay(list.slice(0, limit), today), [list, limit, today]);

  const setKind = (next: KindFilter) => {
    const p = new URLSearchParams(params);
    if (next === 'all') p.delete('skill');
    else p.set('skill', next);
    setParams(p, { preventScrollReset: true, replace: true });
    setLimit(PAGE);
  };

  if (attempts.length === 0) {
    return (
      <EmptyState
        art={<EmptyArt kind="first-time" size={200} animated />}
        title="Your story starts with one activity"
        body="Every set, quiz, essay and game you finish appears here, with its score and the XP it earned."
        action={<Button to="/path" size="lg">Find my first activity</Button>}
      />
    );
  }

  const options = [
    { value: 'all' as KindFilter, label: 'All', count: attempts.length },
    ...counts.map((c) => ({ value: c.kind as KindFilter, label: kindLabel(c.kind), count: c.count })),
  ];
  // A `?skill=` link to a skill with no attempts still gets a chip, so the filter is visible and can be switched off.
  if (kind !== 'all' && !counts.some((c) => c.kind === kind)) options.push({ value: kind, label: kindLabel(kind), count: 0 });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterChips label="Filter by skill" options={options} value={kind} onChange={(v) => v !== null && setKind(v)} bleed />
      </div>

      <Card tone="soft" padding="md" className="flex flex-wrap items-center gap-x-6 gap-y-2" aria-label="Totals">
        <SummaryItem icon={<ListChecks aria-hidden="true" className="size-4 text-brand" />} label={sum.count === 1 ? 'activity' : 'activities'} value={formatCount(sum.count)} />
        <SummaryItem icon={<Clock aria-hidden="true" className="size-4 text-brand" />} label="studied" value={formatDuration(sum.seconds)} />
        <SummaryItem icon={<XpGem size={16} />} label="XP earned" value={formatCount(sum.xp)} />
      </Card>

      {list.length === 0 ? (
        <EmptyState art={<EmptyArt kind="no-results" size={160} />} title="Nothing here yet" body={kind === 'all' ? 'No activities so far.' : `No ${kindLabel(kind).toLowerCase()} activities so far.`} action={<Button variant="soft" onClick={() => setKind('all')}>Show everything</Button>} compact />
      ) : (
        <div className="flex flex-col gap-5">
          {groups.map((g, gi) => (
            <section key={g.day} aria-labelledby={`day-${g.day}`} {...rise(gi)}>
              <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
                <h2 id={`day-${g.day}`} className="font-display text-base font-extrabold text-ink">{g.label}</h2>
                <p className="tabular text-sm text-muted">
                  {g.count === 1 ? '1 activity' : `${g.count} activities`} · {formatDuration(g.seconds)} · {formatCount(g.xp)} XP
                </p>
              </div>
              <Card padding="none" as="ul" className="divide-y divide-line overflow-hidden">
                {g.attempts.map((a) => (
                  <li key={a.id}>
                    <Row attempt={a} />
                  </li>
                ))}
              </Card>
            </section>
          ))}
          {list.length > limit ? (
            <Button variant="outline" className="self-center" onClick={() => setLimit((l) => l + PAGE)}>
              Show {Math.min(PAGE, list.length - limit)} more
            </Button>
          ) : null}
        </div>
      )}
    </div>
  );
}

function SummaryItem({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <p className="inline-flex items-center gap-2 text-sm text-muted">
      {icon}
      <span className="tabular font-display text-base font-extrabold text-ink">{value}</span>
      {label}
    </p>
  );
}

function Row({ attempt: a }: { attempt: Attempt }) {
  const mode = modeLabel(a.mode);
  const meta = [kindLabel(a.kind), mode, a.seconds > 0 ? formatDuration(a.seconds) : null, clockTime(a.at)].filter(Boolean).join(' · ');
  return (
    <Link
      to={reopenRoute(a)}
      className={cx('group flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-offset-[-3px] sm:gap-4 sm:px-5')}
    >
      <KindIcon kind={a.kind} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold text-ink">{a.title || kindLabel(a.kind)}</p>
        <p className="truncate text-sm text-muted">{meta}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-3">
        <ScoreChip attempt={a} />
        <span className="tabular inline-flex items-center gap-1 text-sm font-bold text-muted">
          <XpGem size={14} />+{formatCount(a.xp)}
        </span>
      </div>
      <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-faint transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
