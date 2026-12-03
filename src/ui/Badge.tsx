import type { HTMLAttributes, ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import { cx } from '@/lib/cx';
import { normaliseOptions, renderIcon, type IconProp, type OptionInput } from './internal';

/* ------------------------------------------------------------------ Badge */

export type BadgeTone = 'neutral' | 'brand' | 'skill' | 'good' | 'bad' | 'warn' | 'info' | 'gold';
export type BadgeVariant = 'soft' | 'solid' | 'outline';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
  icon?: IconProp;
  /** Small leading dot (status style). */
  dot?: boolean;
  children?: ReactNode;
}

const SOFT: Record<BadgeTone, string> = {
  neutral: 'bg-surface-3 text-muted',
  brand: 'bg-brand-soft text-brand-ink',
  skill: 'bg-skill-soft text-skill-ink',
  good: 'bg-good-soft text-good-ink',
  bad: 'bg-bad-soft text-bad-ink',
  warn: 'bg-warn-soft text-warn-ink',
  info: 'bg-info-soft text-info-ink',
  gold: 'bg-[color-mix(in_oklab,var(--gold)_24%,var(--surface))] text-warn-ink',
};

/* Solid fills use the "-ink" shade with the surface colour as text: AA contrast in both themes. */
const SOLID: Record<BadgeTone, string> = {
  neutral: 'bg-ink text-surface',
  brand: 'bg-brand-ink text-surface',
  skill: 'bg-skill-ink text-surface',
  good: 'bg-good-ink text-surface',
  bad: 'bg-bad-ink text-surface',
  warn: 'bg-warn-ink text-surface',
  info: 'bg-info-ink text-surface',
  gold: 'bg-linear-to-br from-gold to-flame text-[color-mix(in_oklab,var(--gold)_22%,black)]',
};

const OUTLINE: Record<BadgeTone, string> = {
  neutral: 'border border-line-strong text-muted',
  brand: 'border border-brand/45 text-brand-ink',
  skill: 'border border-skill/45 text-skill-ink',
  good: 'border border-good/45 text-good-ink',
  bad: 'border border-bad/45 text-bad-ink',
  warn: 'border border-warn/55 text-warn-ink',
  info: 'border border-info/45 text-info-ink',
  gold: 'border border-gold/60 text-warn-ink',
};

const BADGE_VARIANTS: Record<BadgeVariant, Record<BadgeTone, string>> = { soft: SOFT, solid: SOLID, outline: OUTLINE };

/** Small status label. */
export function Badge({ tone = 'neutral', variant = 'soft', size = 'md', icon, dot = false, className, children, ...rest }: BadgeProps) {
  return (
    <span
      {...rest}
      className={cx(
        'inline-flex shrink-0 items-center whitespace-nowrap rounded-full font-semibold leading-none',
        size === 'sm' ? 'h-5.5 gap-1 px-2 text-xs' : 'h-7 gap-1.5 px-2.5 text-[0.8125rem]',
        BADGE_VARIANTS[variant][tone],
        className,
      )}
    >
      {dot ? <span aria-hidden="true" className="size-1.5 rounded-full bg-current" /> : null}
      {icon ? <span className={cx('inline-flex', size === 'sm' ? '[&>svg]:size-3' : '[&>svg]:size-3.5')}>{renderIcon(icon)}</span> : null}
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ Chip */

export interface ChipProps extends Omit<HTMLAttributes<HTMLElement>, 'onChange'> {
  /** Filled, with a tick. With `onClick` the chip is a toggle button (`aria-pressed`). */
  selected?: boolean;
  icon?: IconProp;
  /** Number shown after the label. */
  count?: number;
  /** Adds a remove (x) button. */
  onRemove?: () => void;
  /** Accessible name of the remove button. */
  removeLabel?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  children?: ReactNode;
}

const CHIP_BASE =
  'relative inline-flex shrink-0 select-none items-center whitespace-nowrap rounded-full border font-semibold ' +
  'transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-out';
const CHIP_IDLE = 'border-line-strong bg-surface text-muted';
const CHIP_IDLE_HOVER = 'hover:border-skill hover:bg-skill-soft hover:text-skill-ink active:scale-[0.97]';
/* The glow reaches 10px below the chip: FilterChips' scrolling row leaves exactly that much room so it is never cut off. */
const CHIP_SELECTED = 'border-skill-ink bg-skill-ink text-surface shadow-[0_6px_12px_-8px_var(--skill)]';
/* 36px (or 32px) tall; the ::before stretches the hit area to 44px. */
const CHIP_HIT = "before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-['']";

/** Rounded pill: a tag, a toggle (with `onClick`) or a removable token (with `onRemove`). */
export function Chip({ selected = false, icon, count, onRemove, removeLabel = 'Remove', disabled = false, size = 'md', className, children, onClick, ...rest }: ChipProps) {
  const sizing = size === 'sm' ? 'h-8 gap-1 px-3 text-[0.8125rem]' : 'h-9 gap-1.5 px-3.5 text-sm';
  const inner = (
    <>
      {selected && onClick && !icon ? <Check aria-hidden="true" className="-ml-0.5 size-3.5" strokeWidth={3} /> : null}
      {icon ? <span className="-ml-0.5 inline-flex [&>svg]:size-4">{renderIcon(icon)}</span> : null}
      {children}
      {count !== undefined ? (
        <span className={cx('tabular -mr-1 rounded-full px-1.5 py-0.5 text-xs leading-none', selected ? 'bg-surface/20' : 'bg-surface-3 text-muted')}>{count}</span>
      ) : null}
    </>
  );

  if (onClick && !onRemove) {
    return (
      <button
        {...rest}
        type="button"
        aria-pressed={selected}
        disabled={disabled}
        onClick={onClick}
        className={cx(CHIP_BASE, CHIP_HIT, sizing, selected ? CHIP_SELECTED : cx(CHIP_IDLE, CHIP_IDLE_HOVER), 'disabled:pointer-events-none disabled:opacity-50', className)}
      >
        {inner}
      </button>
    );
  }
  return (
    <span {...rest} onClick={onClick} className={cx(CHIP_BASE, sizing, selected ? CHIP_SELECTED : CHIP_IDLE, disabled && 'opacity-50', className)}>
      {inner}
      {onRemove ? (
        <button
          type="button"
          aria-label={removeLabel}
          disabled={disabled}
          onClick={(event) => {
            event.stopPropagation();
            onRemove();
          }}
          className={cx('relative -mr-2 inline-flex size-6 items-center justify-center rounded-full transition-colors hover:bg-ink/10', CHIP_HIT, 'before:-inset-x-2')}
        >
          <X aria-hidden="true" className="size-3.5" strokeWidth={2.5} />
        </button>
      ) : null}
    </span>
  );
}

/* ------------------------------------------------------------------ FilterChips */

interface FilterChipsBase<T extends string> {
  /** Strings, or `{ value, label, icon?, count?, disabled? }` objects. */
  options: readonly OptionInput<T>[];
  /** Accessible name for the group, e.g. "Filter by question type". */
  label?: string;
  size?: 'sm' | 'md';
  /** Always wrap onto several lines (default: one scrolling row on phones, wrapping from `sm` up). */
  wrap?: boolean;
  /** Let the scrolling row run to the screen edges on phones (use when the parent has the page's 16px padding). */
  bleed?: boolean;
  className?: string;
}

export type FilterChipsProps<T extends string> = FilterChipsBase<T> &
  (
    | { multiple?: false; value: T | null; onChange: (value: T) => void }
    | { multiple: true; value: readonly T[]; onChange: (value: T[]) => void }
  );

/** A row of toggle chips: single choice by default, or several with `multiple`. */
export function FilterChips<T extends string>(props: FilterChipsProps<T>) {
  const { options, label, size = 'md', wrap = false, bleed = false, className } = props;
  const items = normaliseOptions(options);
  const isSelected = (value: T) => (props.multiple ? props.value.includes(value) : props.value === value);
  const toggle = (value: T) => {
    if (props.multiple) {
      props.onChange(props.value.includes(value) ? props.value.filter((v) => v !== value) : [...props.value, value]);
    } else if (props.value !== value) {
      props.onChange(value);
    }
  };
  return (
    <div
      role="group"
      aria-label={label}
      className={cx(
        'flex gap-2',
        // A scroll box clips shadows, so the scrolling row gets extra vertical room (cancelled by a negative margin).
        wrap ? 'flex-wrap py-1.5' : 'no-scrollbar -my-1 overflow-x-auto py-2.5 sm:my-0 sm:flex-wrap sm:overflow-visible sm:py-1.5',
        !wrap && bleed && '-mx-4 px-4 sm:mx-0 sm:px-0',
        className,
      )}
    >
      {items.map((item) => (
        <Chip
          key={item.value}
          size={size}
          icon={item.icon}
          count={item.count}
          disabled={item.disabled}
          selected={isSelected(item.value)}
          onClick={(event) => {
            toggle(item.value);
            try {
              event.currentTarget.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
            } catch {
              /* scrolling the chip into view is a nicety only */
            }
          }}
        >
          {item.label}
        </Chip>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ BandBadge */

export type BandTone = 'none' | 'low' | 'modest' | 'competent' | 'good' | 'expert';

/** Colour family for an IELTS band: below 5, 5 to 5.5, 6 to 6.5, 7 to 7.5, 8 and above. */
export function bandTone(band: number | null | undefined): BandTone {
  if (band === null || band === undefined || !Number.isFinite(band)) return 'none';
  if (band >= 8) return 'expert';
  if (band >= 7) return 'good';
  if (band >= 6) return 'competent';
  if (band >= 5) return 'modest';
  return 'low';
}

/** `6.5` -> "6.5", `7` -> "7.0", missing -> a dash. */
export function formatBand(band: number | null | undefined): string {
  if (band === null || band === undefined || !Number.isFinite(band)) return '–';
  return band.toFixed(1);
}

const BAND_TONES: Record<BandTone, string> = {
  none: 'border-line-strong bg-surface-3 text-muted',
  low: 'border-bad/35 bg-bad-soft text-bad-ink',
  modest: 'border-warn/45 bg-warn-soft text-warn-ink',
  competent: 'border-info/40 bg-info-soft text-info-ink',
  good: 'border-good/40 bg-good-soft text-good-ink',
  expert: 'border-gold/60 bg-linear-to-br from-gold to-flame text-[color-mix(in_oklab,var(--gold)_22%,black)]',
};

const BAND_SIZES = {
  sm: 'h-6 gap-1 px-2 text-xs',
  md: 'h-8 gap-1 px-3 text-sm',
  lg: 'h-11 gap-1.5 px-4 text-xl',
} as const;

export interface BandBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  band: number | null | undefined;
  size?: keyof typeof BAND_SIZES;
  /** Show the word "Band" before the number. */
  showLabel?: boolean;
}

/** Band score pill, coloured by band range. The number is always shown, so colour is never the only signal. */
export function BandBadge({ band, size = 'md', showLabel = false, className, ...rest }: BandBadgeProps) {
  const tone = bandTone(band);
  const text = formatBand(band);
  return (
    <span
      {...rest}
      data-band-tone={tone}
      className={cx('tabular inline-flex shrink-0 items-center whitespace-nowrap rounded-full border font-display [word-spacing:0.06em] font-extrabold leading-none', BAND_SIZES[size], BAND_TONES[tone], className)}
    >
      {tone === 'none' ? (
        <>
          <span className="sr-only">No band yet</span>
          <span aria-hidden="true">{text}</span>
        </>
      ) : (
        <>
          <span className={showLabel ? 'text-[0.8em] font-bold opacity-80' : 'sr-only'}>Band </span>
          {text}
        </>
      )}
    </span>
  );
}
