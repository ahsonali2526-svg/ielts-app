import { ChevronRight, TrendingUp } from 'lucide-react';
import { Link } from 'react-router';
import { TrendChart } from '@/graphics/charts';
import { BandBadge, Card, SKILL_META } from '@/ui';
import { attemptOverall, attemptScope, type ModuleSummary } from '../logic/history';
import { resultPath } from '../paths';

const dateFmt = (() => {
  try {
    return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
  } catch {
    return null;
  }
})();
const when = (at: number) => (dateFmt ? dateFmt.format(new Date(at)) : new Date(at).toDateString());

/** Past sittings of this module: a band trend (two or more full tests) and the latest results. */
export function HistoryCard({ summary, target }: { summary: ModuleSummary; target: number }) {
  const recent = summary.attempts.slice(0, 6);
  if (recent.length === 0) return null;

  return (
    <Card padding="lg" className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <TrendingUp aria-hidden="true" className="size-5 text-skill" />
        <h2 className="font-display text-xl font-extrabold tracking-tight text-ink">Your results</h2>
      </div>
      {summary.trend.length >= 2 ? <TrendChart points={summary.trend} target={target} label="Overall band" height={150} /> : null}
      <ul className="-mx-2 flex flex-col">
        {recent.map((a) => {
          const scope = attemptScope(a);
          const Icon = scope === 'full' ? SKILL_META.mock.icon : SKILL_META[scope].icon;
          const band = scope === 'full' ? attemptOverall(a) : (a.band ?? null);
          return (
            <li key={a.id}>
              <Link to={resultPath(a.id)} className="flex min-h-14 items-center gap-3 rounded-2xl px-2 py-2 transition-colors hover:bg-surface-2">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2 text-muted">
                  <Icon aria-hidden="true" className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.9375rem] font-semibold text-ink">{a.title}</span>
                  <span className="block text-xs text-faint">{when(a.at)}{a.total ? ` · ${a.correct ?? 0} of ${a.total} right` : ''}</span>
                </span>
                {band !== null ? <BandBadge band={band} size="sm" /> : <span className="text-xs font-semibold text-faint">No band</span>}
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-faint" />
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
