/**
 * Semicircular 0-9 band gauge. The arc sweeps to the current band with a gradient and a glowing knob;
 * an optional target sits on the arc as a gold marker. Animated on entry (not under reduced motion).
 */
import { useId } from 'react';
import { motion, useTransform } from 'motion/react';
import { cx } from '@/lib/cx';
import { toneOf, useDrawProgress, type ChartTone } from './dash';
import { arcPath, n, polar } from './geometry';
import { clamp, formatNumber } from './scale';
import { useWidth } from './shared';
import { textWidth } from './text';

export interface BandGaugeProps {
  /** Current band (0-9), or null when there is no score yet. */
  band: number | null;
  /** Target band: drawn as a gold marker on the arc. */
  target?: number;
  /** Caption under the number (default "Overall band"). */
  label?: string;
  tone?: ChartTone;
  className?: string;
}

const MAX_BAND = 9;
const bandText = (v: number) => formatNumber(v, { decimals: 1 });
/** -90 degrees is the left end of the arc (band 0), +90 the right end (band 9). */
const angleOf = (band: number) => -90 + (clamp(band, 0, MAX_BAND) / MAX_BAND) * 180;

export function BandGauge({ band, target, label = 'Overall band', tone = 'skill', className }: BandGaugeProps) {
  const [ref, width] = useWidth<HTMLDivElement>(300);
  const uid = `c9g${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const { color, from, to, className: toneClass } = toneOf(tone);
  const W = clamp(Math.round(width), 220, 320);
  const R = W / 2 - 30;
  const stroke = clamp(R * 0.15, 12, 18);
  const cx0 = W / 2;
  const cy0 = R + 30;
  const H = cy0 + 40;
  const has = band !== null && Number.isFinite(band);
  const value = has ? clamp(band, 0, MAX_BAND) : 0;
  const end = angleOf(value);
  const progress = useDrawProgress(value, 1.1);
  const arc = useTransform(progress, (t) => arcPath(cx0, cy0, R, -90, -90 + (end + 90) * t + 0.01));
  const knobX = useTransform(progress, (t) => polar(cx0, cy0, R, -90 + (end + 90) * t)[0]);
  const knobY = useTransform(progress, (t) => polar(cx0, cy0, R, -90 + (end + 90) * t)[1]);
  const gap = has && target !== undefined ? target - value : null;
  const caption = target === undefined ? null : gap === null ? `Target ${bandText(target)}` : gap <= 0 ? `Target ${bandText(target)} reached` : `${bandText(gap)} to target ${bandText(target)}`;
  const aria = `${label}: ${has ? `${bandText(value)} out of 9` : 'no score yet'}${target !== undefined ? `. Target ${bandText(target)}` : ''}.`;

  return (
    <div ref={ref} className={cx('c9-chart w-full', toneClass, className)}>
      <svg role="img" aria-label={aria} viewBox={`0 0 ${W} ${n(H)}`} className="mx-auto h-auto w-full" style={{ maxWidth: W }}>
        <defs>
          <linearGradient id={`${uid}-g`} x1={cx0 - R} y1="0" x2={cx0 + R} y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" style={{ stopColor: from }} />
            <stop offset="1" style={{ stopColor: to }} />
          </linearGradient>
        </defs>
        <path d={arcPath(cx0, cy0, R, -90, 90)} fill="none" className="stroke-surface-3" strokeWidth={n(stroke)} strokeLinecap="round" />
        {Array.from({ length: MAX_BAND + 1 }, (_, b) => {
          const a = angleOf(b);
          const [tx, ty] = polar(cx0, cy0, R + stroke / 2 + 13, a);
          const major = b % 3 === 0;
          return (
            // Every number keeps text contrast; the thirds stand out by weight, not by fading the rest.
            <text key={b} x={n(tx)} y={n(ty)} dy="0.35em" textAnchor="middle" fontSize="12" fontWeight={major ? 700 : 500} className={cx('c9-num', major ? 'fill-ink' : 'fill-muted')}>
              {b}
            </text>
          );
        })}
        {has ? (
          <motion.path d={arc} fill="none" stroke={`url(#${uid}-g)`} strokeWidth={n(stroke)} strokeLinecap="round" style={{ filter: `drop-shadow(0 2px 8px color-mix(in oklab, ${color} 50%, transparent))` }} />
        ) : null}
        {Array.from({ length: MAX_BAND - 1 }, (_, i) => {
          const [x, y] = polar(cx0, cy0, R, angleOf(i + 1));
          return <circle key={i} cx={n(x)} cy={n(y)} r="1.3" className="fill-surface" opacity="0.75" />;
        })}
        {target !== undefined ? (
          (() => {
            const [x, y] = polar(cx0, cy0, R, angleOf(target));
            return (
              // A gold notch across the track, outlined in the surface colour so it reads on the arc and off it.
              <g transform={`translate(${n(x)} ${n(y)}) rotate(${n(angleOf(target))})`} strokeLinecap="round">
                <path d={`M0 ${n(-stroke / 2 - 4)}V${n(stroke / 2 + 4)}`} stroke="var(--surface)" strokeWidth="7" />
                <path d={`M0 ${n(-stroke / 2 - 4)}V${n(stroke / 2 + 4)}`} stroke="var(--gold)" strokeWidth="3.5" />
              </g>
            );
          })()
        ) : null}
        {has ? <motion.circle cx={knobX} cy={knobY} r={n(stroke / 2 - 2.5)} fill="var(--surface)" stroke={color} strokeWidth="3" /> : null}

        <text x={n(cx0)} y={n(cy0 - 14)} textAnchor="middle" fontSize={n(clamp(R * 0.44, 36, 50))} fontWeight={800} className="fill-ink" style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.02em' }}>
          {has ? bandText(value) : '?'}
        </text>
        <text x={n(cx0)} y={n(cy0 + 8)} textAnchor="middle" fontSize="13" fontWeight={600} className="fill-muted">
          {has ? label : 'No score yet'}
        </text>
        {caption ? (
          <g>
            <rect x={n(cx0 - textWidth(caption, { size: 12.5, weight: 600 }) / 2 - 9)} y={n(cy0 + 18.5)} width="3.5" height="12" rx="1.75" fill="var(--gold)" />
            <text x={n(cx0 + 6)} y={n(cy0 + 28.5)} textAnchor="middle" fontSize="12.5" fontWeight={600} className="fill-ink">{caption}</text>
          </g>
        ) : null}
      </svg>
    </div>
  );
}
