import { cx } from '@/lib/cx';

const SIZES = { xs: 'size-4', sm: 'size-5', md: 'size-7', lg: 'size-10' } as const;

export interface SpinnerProps {
  size?: keyof typeof SIZES;
  /** Announced to screen readers. Pass `null` when a nearby label already says what is loading. */
  label?: string | null;
  className?: string;
}

/** Loading spinner in the current text colour. */
export function Spinner({ size = 'md', label = 'Loading', className }: SpinnerProps) {
  return (
    <span role={label ? 'status' : undefined} aria-hidden={label ? undefined : true} className={cx('inline-flex shrink-0 text-skill', className)}>
      <svg viewBox="0 0 24 24" fill="none" className={cx('animate-spin', SIZES[size])} aria-hidden="true">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.2" />
        <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
      {label ? <span className="sr-only">{label}</span> : null}
    </span>
  );
}
