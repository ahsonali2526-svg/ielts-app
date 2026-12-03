/**
 * Ranked horizontal bars: a name, a figure and a bar per row, bars on one shared baseline so they compare exactly.
 * It is a real list with real text, so it needs no separate table for assistive technology.
 */
import { cx } from '@/lib/cx';
import { toneOf, type ChartTone } from './dash';
import { formatNumber } from './scale';
import './charts.css';

export interface BarListItem {
  label: string;
  value: number;
  /** Full-scale value for this row (default: the largest value in the list). */
  max?: number;
  tone?: ChartTone;
  /** Small note under the label, e.g. "12 attempts". */
  hint?: string;
}

export interface BarListProps {
  items: readonly BarListItem[];
  /** 'desc' (default) ranks rows largest first; 'none' keeps the given order. */
  sort?: 'desc' | 'none';
  /** One tone for every bar unless an item sets its own (default: the current skill colour). */
  tone?: ChartTone;
  formatValue?: (value: number, item: BarListItem) => string;
  /** Accessible name of the list. */
  label?: string;
  className?: string;
}

export function BarList({ items, sort = 'desc', tone = 'skill', formatValue = (v) => formatNumber(v), label = 'Ranking', className }: BarListProps) {
  const rows = sort === 'desc' ? [...items].sort((a, b) => b.value - a.value) : [...items];
  const top = Math.max(0, ...items.map((i) => i.value));
  return (
    <ol aria-label={label} className={cx('c9-chart m-0 w-full list-none space-y-3 p-0', className)}>
      {rows.map((item, i) => {
        const { color, className: toneClass } = toneOf(item.tone ?? tone, i);
        const full = item.max ?? top;
        const pct = full > 0 ? Math.min(100, Math.max(0, (item.value / full) * 100)) : 0;
        return (
          <li key={`${item.label}-${i}`} className={cx('min-w-0', toneClass)}>
            <div className="flex items-baseline gap-3">
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{item.label}</span>
              {item.hint ? <span className="shrink-0 text-xs text-muted">{item.hint}</span> : null}
              <span className="tabular shrink-0 font-display text-sm font-bold text-ink">{formatValue(item.value, item)}</span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
              <div
                className="c9-grow-x h-full rounded-full"
                style={{
                  width: `${pct}%`,
                  minWidth: item.value > 0 ? 6 : 0,
                  background: `linear-gradient(90deg, color-mix(in oklab, ${color} 62%, var(--surface)), ${color})`,
                  animationDelay: `${i * 60}ms`,
                }}
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
