/**
 * Calendar maths for the activity heatmap (pure, tested in calendar.test.ts).
 * Day keys are local dates written YYYY-MM-DD, the same format the stores use. Weeks start on Monday.
 */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

/** Parse YYYY-MM-DD as a LOCAL date at noon (noon keeps daylight-saving shifts from moving the day). */
export function parseDayKey(key: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key.trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const date = new Date(y, mo - 1, d, 12);
  return date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d ? date : null;
}

export function toDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12);
}

/** 0 = Monday ... 6 = Sunday. */
export function weekdayIndex(date: Date): number {
  return (date.getDay() + 6) % 7;
}

/** "Tue 3 Nov 2026" */
export function formatDay(date: Date): string {
  return `${WEEKDAYS[weekdayIndex(date)] ?? ''} ${date.getDate()} ${MONTHS[date.getMonth()] ?? ''} ${date.getFullYear()}`;
}

/** "3 Nov" */
export function formatShortDay(date: Date): string {
  return `${date.getDate()} ${MONTHS[date.getMonth()] ?? ''}`;
}

export interface HeatCell {
  key: string;
  date: Date;
  value: number;
  /** 0 = nothing, 1..4 = quartile of the busiest day. */
  level: 0 | 1 | 2 | 3 | 4;
  /** Row, 0 = Monday. */
  row: number;
}

export interface HeatColumn {
  /** Seven slots, Monday first; null for days after the end day. */
  cells: (HeatCell | null)[];
  /** Short month name when a new month starts in this column. */
  month?: string;
}

export interface HeatGrid {
  columns: HeatColumn[];
  max: number;
  total: number;
  activeDays: number;
  /** Busiest day in the window, if any. */
  best: HeatCell | null;
  startKey: string;
  endKey: string;
}

export function heatLevel(value: number, max: number): HeatCell['level'] {
  if (!(value > 0) || !(max > 0)) return 0;
  const level = Math.ceil((value / max) * 4);
  return (level < 1 ? 1 : level > 4 ? 4 : level) as HeatCell['level'];
}

/** Build `weeks` Monday-first columns ending with the week that contains `endDay` (default today). */
export function buildHeatGrid(days: Readonly<Record<string, number>>, weeks: number, endDay?: string, today: Date = new Date()): HeatGrid {
  const end = (endDay ? parseDayKey(endDay) : null) ?? new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  const count = Math.max(1, Math.round(weeks));
  const lastMonday = addDays(end, -weekdayIndex(end));
  const start = addDays(lastMonday, -7 * (count - 1));
  const endKey = toDayKey(end);

  const raw: { key: string; date: Date; value: number; row: number; col: number }[] = [];
  let max = 0;
  let total = 0;
  let activeDays = 0;
  for (let col = 0; col < count; col += 1) {
    for (let row = 0; row < 7; row += 1) {
      const date = addDays(start, col * 7 + row);
      const key = toDayKey(date);
      if (key > endKey) continue;
      const v = days[key];
      const value = typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0;
      if (value > 0) {
        activeDays += 1;
        total += value;
        max = Math.max(max, value);
      }
      raw.push({ key, date, value, row, col });
    }
  }

  const columns: HeatColumn[] = Array.from({ length: count }, () => ({ cells: Array.from({ length: 7 }, () => null) }));
  let best: HeatCell | null = null;
  const monthStarts: { col: number; month: string }[] = [];
  for (const r of raw) {
    const cell: HeatCell = { key: r.key, date: r.date, value: r.value, level: heatLevel(r.value, max), row: r.row };
    const column = columns[r.col];
    if (!column) continue;
    column.cells[r.row] = cell;
    if (cell.value > 0 && (!best || cell.value > best.value)) best = cell;
    if (r.date.getDate() === 1) monthStarts.push({ col: r.col, month: MONTHS[r.date.getMonth()] ?? '' });
  }
  // Label each column in which a month begins. The first column is labelled too, unless a new month starts
  // within the next couple of columns (the two labels would collide).
  for (const m of monthStarts) {
    const column = columns[m.col];
    if (column) column.month = m.month;
  }
  const firstStart = monthStarts[0]?.col ?? Infinity;
  const firstColumn = columns[0];
  if (firstColumn && firstColumn.month === undefined && firstStart >= 3) firstColumn.month = MONTHS[start.getMonth()];
  return { columns, max, total, activeDays, best, startKey: toDayKey(start), endKey };
}
