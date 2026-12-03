/**
 * Exam-style data table for Writing Task 1: right-aligned tabular numbers, zebra rows, a sticky header and first
 * column, and horizontal scrolling on small screens. It is a real <table>, so assistive technology reads it natively.
 */
import { cx } from '@/lib/cx';
import { decimalsForStep, formatNumber } from './scale';
import { ExamFigure } from './shared';
import type { ExamChartProps, TableSpec } from './types';

type Cell = string | number;

const NUMERIC_TEXT = /^[-+−]?\s?[£$€¥₹]?\s?\d[\d,]*(\.\d+)?\s?(%|[a-z°]{1,4})?$/i;

export interface ColumnInfo {
  numeric: boolean;
  /** Integers that look like calendar years: printed without a thousands separator. */
  years: boolean;
  /** Decimals shared by every number in the column, so the decimal points line up. */
  decimals: number;
}

export function analyseColumns(rows: readonly (readonly Cell[])[], columnCount: number): ColumnInfo[] {
  const out: ColumnInfo[] = [];
  for (let c = 0; c < columnCount; c += 1) {
    const cells = rows.map((r) => r[c]).filter((v): v is Cell => v !== undefined && v !== '');
    const numbers = cells.filter((v): v is number => typeof v === 'number');
    const numeric = cells.length > 0 && cells.every((v) => typeof v === 'number' || NUMERIC_TEXT.test(v.trim()) || /^(n\/a|-|–|—)$/i.test(v.trim()));
    const years = numbers.length > 0 && numbers.length === cells.length && numbers.every((v) => Number.isInteger(v) && v >= 1900 && v <= 2100);
    const decimals = Math.min(2, Math.max(0, ...numbers.map((v) => decimalsForStep(Math.abs(v) || 1))));
    out.push({ numeric, years, decimals });
  }
  return out;
}

export function formatCell(value: Cell | undefined, info: ColumnInfo | undefined): string {
  if (value === undefined) return '';
  // A figure typed with a hyphen ("-2%") gets a true minus sign, the same width as "+", so the column stays aligned.
  if (typeof value === 'string') return info?.numeric ? value.replace(/^(\s*)-(?=\s?[£$€¥₹]?\s?\d)/, '$1−') : value;
  if (info?.years) return String(value);
  return formatNumber(value, { decimals: info?.decimals ?? 0 });
}

export function TableChart({ spec, className, hideTitle }: ExamChartProps<TableSpec>) {
  const info = analyseColumns(spec.rows, spec.columns.length);
  // The first column names the row unless it is itself a measure.
  const rowHeader = !(info[0]?.numeric ?? false) || (info[0]?.years ?? false);
  return (
    <ExamFigure title={spec.title} hideTitle={hideTitle} className={className}>
      <div
        role="region"
        aria-label={`Table: ${spec.title}`}
        tabIndex={0}
        className="max-h-[30rem] overflow-auto rounded-2xl border border-line bg-surface"
      >
        <table className="c9-table">
          <caption className="sr-only">{spec.title}</caption>
          <thead>
            <tr>
              {spec.columns.map((col, c) => (
                <th key={c} scope="col" className={cx(c > 0 && info[c]?.numeric ? 'c9-td-num' : 'c9-td-text')}>
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {spec.rows.map((row, r) => (
              <tr key={r}>
                {spec.columns.map((_, c) => {
                  const text = formatCell(row[c], info[c]);
                  if (c === 0 && rowHeader) return <th key={c} scope="row">{text}</th>;
                  return (
                    <td key={c} className={cx(info[c]?.numeric ? 'c9-td-num' : 'c9-td-text', 'text-ink')}>
                      {text}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ExamFigure>
  );
}
