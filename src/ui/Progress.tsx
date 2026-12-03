import { useEffect, useId, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { cx } from '@/lib/cx';
import { useReducedMotion } from './hooks';
import { ariaNow, fraction } from './internal';
import { skillScopeClass, type SkillScopeKey } from './skills';

export type ProgressTone = 'skill' | 'brand' | 'good' | 'warn' | 'bad' | 'gold';

/** A usable `aria-valuemax` even when the caller passes 0 or NaN (e.g. "0 of 0 questions"). */
function ariaMax(max: number): number {
  return Number.isFinite(max) && max > 0 ? max : 0;
}

/** False on the first paint, true after: lets fills grow from zero with a CSS transition. */
function useEntered(): boolean {
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    setEntered(true);
  }, []);
  return entered;
}

/* ------------------------------------------------------------------ ProgressBar */

const BAR_FILL: Record<ProgressTone, string> = {
  skill: 'bg-linear-to-r from-skill-from to-skill-to',
  brand: 'skill-brand bg-linear-to-r from-skill-from to-skill-to',
  good: 'bg-good',
  warn: 'bg-warn',
  bad: 'bg-bad',
  gold: 'bg-linear-to-r from-gold to-flame',
};

const BAR_GLOW: Record<ProgressTone, string> = {
  skill: 'shadow-[0_0_16px_-1px_var(--skill)]',
  brand: 'shadow-[0_0_16px_-1px_var(--brand)]',
  good: 'shadow-[0_0_16px_-1px_var(--good)]',
  warn: 'shadow-[0_0_16px_-1px_var(--warn)]',
  bad: 'shadow-[0_0_16px_-1px_var(--bad)]',
  gold: 'shadow-[0_0_16px_-1px_var(--gold)]',
};

const BAR_SIZES = { sm: 'h-1.5', md: 'h-2.5', lg: 'h-4' } as const;

const STRIPES =
  'bg-[linear-gradient(45deg,rgb(255_255_255/0.28)_25%,transparent_25%,transparent_50%,rgb(255_255_255/0.28)_50%,rgb(255_255_255/0.28)_75%,transparent_75%,transparent)] bg-[length:1.25rem_1.25rem]';

export interface ProgressBarProps {
  value: number;
  /** Default 100. */
  max?: number;
  /** Caption shown above the bar (also its accessible name when it is a string). */
  label?: ReactNode;
  /** Show the percentage on the right, or pass your own text such as "12 of 40". */
  showValue?: boolean | ReactNode;
  size?: keyof typeof BAR_SIZES;
  tone?: ProgressTone;
  /** Moving candy stripes: good for "in progress" bars. */
  striped?: boolean;
  /** Soft coloured glow around the fill: good for XP and goals. */
  glow?: boolean;
  'aria-label'?: string;
  className?: string;
}

export function ProgressBar({ value, max = 100, label, showValue = false, size = 'md', tone = 'skill', striped = false, glow = false, 'aria-label': ariaLabel, className }: ProgressBarProps) {
  const entered = useEntered();
  const reduce = useReducedMotion();
  const labelId = useId();
  const share = fraction(value, max);
  const percent = Math.round(share * 100);
  const hasHeader = label !== undefined || showValue !== false;
  return (
    <div className={cx('w-full', className)}>
      {hasHeader ? (
        <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
          <span id={labelId} className="min-w-0 truncate font-semibold text-ink">
            {label}
          </span>
          {showValue !== false ? <span className="tabular shrink-0 font-display [word-spacing:0.06em] font-bold text-muted">{showValue === true ? `${percent}%` : showValue}</span> : null}
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={ariaMax(max)}
        aria-valuenow={ariaNow(value, max)}
        aria-label={ariaLabel ?? (label === undefined ? 'Progress' : undefined)}
        aria-labelledby={ariaLabel === undefined && label !== undefined ? labelId : undefined}
        className={cx('relative w-full rounded-full bg-surface-3 shadow-[inset_0_1px_2px_rgb(23_26_46/0.08)]', BAR_SIZES[size])}
      >
        <div
          className={cx(
            'relative h-full overflow-hidden rounded-full transition-[width] duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)]',
            BAR_FILL[tone],
            glow && share > 0 && BAR_GLOW[tone],
          )}
          style={{ width: `${entered ? percent : 0}%`, minWidth: share > 0 && entered ? '0.5rem' : undefined }}
        >
          {size === 'lg' ? <span aria-hidden="true" className="absolute inset-x-1.5 top-[3px] h-[3px] rounded-full bg-on-brand/35" /> : null}
          {striped ? (
            <motion.span
              aria-hidden="true"
              className={cx('absolute inset-0', STRIPES)}
              animate={reduce ? undefined : { backgroundPositionX: ['0rem', '1.25rem'] }}
              transition={{ duration: 0.9, ease: 'linear', repeat: Infinity }}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ ProgressRing */

const RING_TEXT: Record<ProgressTone, string> = {
  skill: 'text-skill',
  brand: 'text-brand',
  good: 'text-good',
  warn: 'text-warn',
  bad: 'text-bad',
  gold: 'text-gold',
};

export interface ProgressRingProps {
  value: number;
  /** Default 100. */
  max?: number;
  /** Diameter in px. Default 96. */
  size?: number;
  /** Stroke width in px. Default is about a tenth of the size. */
  thickness?: number;
  tone?: ProgressTone;
  /** Colour the ring with one skill, whatever the surrounding scope is. */
  skill?: SkillScopeKey;
  /** Accessible name, e.g. "Daily goal". */
  label?: string;
  /** Centre content: a number, an icon, a tiny caption. */
  children?: ReactNode;
  className?: string;
}

export function ProgressRing({ value, max = 100, size = 96, thickness, tone = 'skill', skill, label = 'Progress', children, className }: ProgressRingProps) {
  const entered = useEntered();
  const gradientId = `ring-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const stroke = thickness ?? Math.max(3, Math.round(size / 10));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const share = fraction(value, max);
  const gradient = tone === 'skill' || tone === 'brand' || tone === 'gold';
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={ariaMax(max)}
      aria-valuenow={ariaNow(value, max)}
      className={cx('relative inline-grid shrink-0 place-items-center', skillScopeClass(skill), tone === 'brand' && 'skill-brand', RING_TEXT[tone], className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        {gradient ? (
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" style={{ stopColor: tone === 'gold' ? 'var(--gold)' : 'var(--skill-from)' }} />
              <stop offset="100%" style={{ stopColor: tone === 'gold' ? 'var(--flame)' : 'var(--skill-to)' }} />
            </linearGradient>
          </defs>
        ) : null}
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className="stroke-surface-3" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          stroke={gradient ? `url(#${gradientId})` : 'currentColor'}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - (entered ? share : 0))}
          opacity={share > 0 ? 1 : 0}
          className="transition-[stroke-dashoffset] duration-[900ms] ease-[cubic-bezier(0.2,0.8,0.2,1)]"
        />
      </svg>
      {children !== undefined ? <div className="absolute inset-0 grid place-items-center text-center text-ink">{children}</div> : null}
    </div>
  );
}
