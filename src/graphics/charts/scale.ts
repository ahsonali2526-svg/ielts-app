/**
 * Scale utilities shared by every chart: nice axis ticks, linear / band / point scales and number formatting.
 * Pure functions, no DOM: unit tested in scale.test.ts.
 */

export function clamp(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, value));
}

/** Round away binary noise (0.30000000000000004 -> 0.3) without losing real precision. */
export function tidy(value: number): number {
  return Number(value.toPrecision(12));
}

/** The largest "nice" step (1, 2, 2.5 or 5 times a power of ten) that needs at most `maxTicks` intervals. */
export function niceStep(span: number, maxTicks = 6): number {
  if (!(span > 0) || !Number.isFinite(span)) return 1;
  const raw = span / Math.max(1, maxTicks);
  const pow = 10 ** Math.floor(Math.log10(raw));
  const frac = raw / pow;
  const nice = frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 2.5 ? 2.5 : frac <= 5 ? 5 : 10;
  return tidy(nice * pow);
}

/** How many decimals a tick step needs so every tick prints with the same precision. */
export function decimalsForStep(step: number): number {
  if (!(step > 0) || !Number.isFinite(step)) return 0;
  for (let d = 0; d <= 6; d += 1) {
    const scaled = step * 10 ** d;
    if (Math.abs(scaled - Math.round(scaled)) < 1e-9) return d;
  }
  return 6;
}

/**
 * Round tick values that cover [min, max]: the first tick is <= min and the last is >= max.
 * `maxTicks` is the most intervals wanted; the result never has more than maxTicks + 1 values.
 */
export function niceTicks(min: number, max: number, maxTicks = 6): number[] {
  let lo = Number.isFinite(min) ? min : 0;
  let hi = Number.isFinite(max) ? max : 1;
  if (lo > hi) [lo, hi] = [hi, lo];
  if (lo === hi) {
    // A flat series still deserves an axis: open the domain around the value.
    const pad = lo === 0 ? 1 : Math.abs(lo) * 0.5;
    lo -= pad;
    hi += pad;
  }
  let step = niceStep(hi - lo, maxTicks);
  for (let guard = 0; guard < 8; guard += 1) {
    const start = Math.floor(tidy(lo / step)) * step;
    const end = Math.ceil(tidy(hi / step)) * step;
    const count = Math.round((end - start) / step);
    if (count <= maxTicks) {
      const ticks: number[] = [];
      for (let i = 0; i <= count; i += 1) ticks.push(tidy(start + i * step));
      return ticks;
    }
    step = niceStep(step * 1.01 * (count / maxTicks), 1);
  }
  return [lo, hi];
}

export interface NiceDomain {
  min: number;
  max: number;
  step: number;
  ticks: number[];
  /** Decimals every tick label should use. */
  decimals: number;
}

export interface NiceDomainOptions {
  maxTicks?: number;
  /**
   * true: the axis always starts (or ends) at zero. false: fit the data.
   * 'auto' (default): keep zero unless the data sits in a tight band far from it, where a zero baseline would
   * flatten every difference (bars should pass true: bar length must be honest).
   */
  includeZero?: boolean | 'auto';
}

/** A tidy axis domain for the given data extent. */
export function niceDomain(dataMin: number, dataMax: number, options: NiceDomainOptions = {}): NiceDomain {
  const { maxTicks = 6, includeZero = 'auto' } = options;
  let lo = Number.isFinite(dataMin) ? dataMin : 0;
  let hi = Number.isFinite(dataMax) ? dataMax : 1;
  if (lo > hi) [lo, hi] = [hi, lo];
  const span = hi - lo;
  const tight = span > 0 && (lo > 0 ? span / hi < 0.25 : hi < 0 ? span / -lo < 0.25 : false);
  const zero = includeZero === true || (includeZero === 'auto' && !tight);
  if (zero) {
    if (lo > 0) lo = 0;
    if (hi < 0) hi = 0;
  }
  const ticks = niceTicks(lo, hi, maxTicks);
  const first = ticks[0] ?? lo;
  const last = ticks[ticks.length - 1] ?? hi;
  const step = ticks.length > 1 ? tidy((last - first) / (ticks.length - 1)) : 1;
  return { min: first, max: last, step, ticks, decimals: decimalsForStep(step) };
}

export interface LinearScale {
  (value: number): number;
  invert(position: number): number;
  domain: readonly [number, number];
  range: readonly [number, number];
}

/** Map a numeric domain onto a pixel range (either may run backwards). */
export function linearScale(domain: readonly [number, number], range: readonly [number, number], options: { clamp?: boolean } = {}): LinearScale {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const dSpan = d1 - d0;
  const rSpan = r1 - r0;
  const scale = ((value: number) => {
    if (dSpan === 0) return r0 + rSpan / 2;
    let t = (value - d0) / dSpan;
    if (options.clamp) t = clamp(t, 0, 1);
    return r0 + t * rSpan;
  }) as LinearScale;
  scale.invert = (position: number) => (rSpan === 0 ? d0 : d0 + ((position - r0) / rSpan) * dSpan);
  scale.domain = [d0, d1];
  scale.range = [r0, r1];
  return scale;
}

export interface BandScale {
  /** Distance between the starts of neighbouring bands. */
  step: number;
  /** Width of one band (step minus the inner padding). */
  bandwidth: number;
  start(index: number): number;
  centre(index: number): number;
  /** Index of the band whose step contains this position (clamped to the valid range). */
  indexAt(position: number): number;
}

/** Evenly divide a range into `count` bands (bar charts). Paddings are fractions of the step. */
export function bandScale(count: number, range: readonly [number, number], options: { paddingInner?: number; paddingOuter?: number } = {}): BandScale {
  const { paddingInner = 0.2, paddingOuter = paddingInner / 2 } = options;
  const n = Math.max(1, count);
  const [r0, r1] = range;
  const step = (r1 - r0) / (n - paddingInner + paddingOuter * 2);
  const bandwidth = step * (1 - paddingInner);
  const origin = r0 + step * paddingOuter;
  return {
    step,
    bandwidth,
    start: (index) => origin + step * index,
    centre: (index) => origin + step * index + bandwidth / 2,
    indexAt: (position) => clamp(Math.floor((position - (origin - (step - bandwidth) / 2)) / step), 0, n - 1),
  };
}

export interface PointScale {
  step: number;
  at(index: number): number;
  /** Index of the nearest point to this position. */
  nearest(position: number): number;
}

/** Spread `count` points evenly along a range (line charts), with `inset` pixels of air at both ends. */
export function pointScale(count: number, range: readonly [number, number], inset = 0): PointScale {
  const n = Math.max(1, count);
  const r0 = range[0] + inset;
  const r1 = range[1] - inset;
  const step = n > 1 ? (r1 - r0) / (n - 1) : 0;
  return {
    step,
    at: (index) => (n > 1 ? r0 + step * index : (r0 + r1) / 2),
    nearest: (position) => (n > 1 && step !== 0 ? clamp(Math.round((position - r0) / step), 0, n - 1) : 0),
  };
}

/* ------------------------------------------------------------------ number formatting */

const MINUS = '−';
const CURRENCY = /^[A-Za-z]{0,3}[£$€¥₹]$/;
const TIGHT_SUFFIX = /^(%|°|°C|°F|pp)$/;

export interface UnitParts {
  prefix: string;
  suffix: string;
  /** True when the unit is short enough to ride on every axis tick (%, £, °C); long units go in the axis title. */
  compact: boolean;
}

/** Decide where a unit goes: currency before the number, % and degrees tight after it, words after a space. */
export function unitParts(unit: string | undefined): UnitParts {
  const u = (unit ?? '').trim();
  if (!u) return { prefix: '', suffix: '', compact: true };
  if (CURRENCY.test(u)) return { prefix: u, suffix: '', compact: true };
  if (TIGHT_SUFFIX.test(u)) return { prefix: '', suffix: u, compact: true };
  return { prefix: '', suffix: ` ${u}`, compact: false };
}

function group(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export interface FormatNumberOptions {
  /** Unit to attach: "%", "£", "km", "million tonnes" ... */
  unit?: string;
  /** Exact number of decimals. Omit to print up to three significant decimals with trailing zeros trimmed. */
  decimals?: number;
  /** Shorten large values: 12,500 -> 12.5K, 3,400,000 -> 3.4M. */
  compact?: boolean;
  /** Set false to print the bare number even when a unit is given. */
  withUnit?: boolean;
}

/** British-style number: thousands separators, a real minus sign, and the unit in its natural place. */
export function formatNumber(value: number, options: FormatNumberOptions = {}): string {
  if (!Number.isFinite(value)) return '';
  const { unit, decimals, compact = false, withUnit = true } = options;
  let abs = Math.abs(value);
  let scaleSuffix = '';
  if (compact) {
    if (abs >= 1e9) { abs /= 1e9; scaleSuffix = 'B'; }
    else if (abs >= 1e6) { abs /= 1e6; scaleSuffix = 'M'; }
    else if (abs >= 1e4) { abs /= 1e3; scaleSuffix = 'K'; }
  }
  let digits: string;
  if (decimals !== undefined && !scaleSuffix) {
    digits = abs.toFixed(clamp(Math.round(decimals), 0, 8));
  } else {
    const max = scaleSuffix ? 1 : abs >= 100 ? 1 : abs >= 1 ? 2 : 3;
    digits = abs.toFixed(max);
    if (digits.includes('.')) digits = digits.replace(/0+$/, '').replace(/\.$/, '');
  }
  const [intPart = '0', fracPart] = digits.split('.');
  const body = group(intPart) + (fracPart ? `.${fracPart}` : '') + scaleSuffix;
  const isZero = Number(digits) === 0;
  const sign = value < 0 && !isZero ? MINUS : '';
  const parts = withUnit ? unitParts(unit) : { prefix: '', suffix: '' };
  return `${sign}${parts.prefix}${body}${parts.suffix}`;
}

/** Tick label: the unit rides along only when it is compact (%, £); otherwise the axis title carries it. */
export function formatTick(value: number, unit: string | undefined, decimals: number): string {
  return formatNumber(value, { unit, decimals, withUnit: unitParts(unit).compact });
}

/** Axis title: the label plus the unit in brackets when the ticks do not already show it. */
export function axisTitle(label: string | undefined, unit: string | undefined): string {
  const text = (label ?? '').trim();
  const u = (unit ?? '').trim();
  if (!u) return text;
  if (!text) return unitParts(u).compact ? '' : u.charAt(0).toUpperCase() + u.slice(1);
  if (text.toLowerCase().includes(u.toLowerCase())) return text;
  return unitParts(u).compact ? text : `${text} (${u})`;
}
