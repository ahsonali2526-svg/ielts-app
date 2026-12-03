/**
 * Half-band stepper: minus, the band pill with its word ("Good"), plus. The centre is a real spinbutton, so arrow
 * keys, Page Up / Down, Home and End work, and screen readers hear "Band 7.0, Good".
 */
import type { KeyboardEvent } from 'react';
import { Minus, Plus } from 'lucide-react';
import { bandLabel } from '@/lib/scoring';
import { BandBadge, cx, IconButton } from '@/ui';
import { BAND_MAX, BAND_MIN, stepBand } from '../logic/format';

export interface BandStepperProps {
  value: number | null;
  onChange: (value: number) => void;
  /** Accessible name, e.g. "Target band". */
  label: string;
  /** Where the first press starts when there is no value yet. */
  startAt?: number;
  min?: number;
  max?: number;
  /** Shown in place of a band while `value` is null. */
  emptyText?: string;
  className?: string;
}

export function BandStepper({ value, onChange, label, startAt = 6, min = BAND_MIN, max = BAND_MAX, emptyText = 'Not set', className }: BandStepperProps) {
  const step = (direction: 1 | -1) => onChange(value === null ? startAt : stepBand(value, direction, min, max));
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const keys: Record<string, () => number> = {
      ArrowUp: () => (value === null ? startAt : stepBand(value, 1, min, max)),
      ArrowRight: () => (value === null ? startAt : stepBand(value, 1, min, max)),
      ArrowDown: () => (value === null ? startAt : stepBand(value, -1, min, max)),
      ArrowLeft: () => (value === null ? startAt : stepBand(value, -1, min, max)),
      PageUp: () => Math.min(max, (value ?? startAt) + 1),
      PageDown: () => Math.max(min, (value ?? startAt) - 1),
      Home: () => min,
      End: () => max,
    };
    const next = keys[event.key];
    if (!next) return;
    event.preventDefault();
    onChange(next());
  };
  const word = value === null ? emptyText : bandLabel(value);
  return (
    <div className={cx('inline-flex items-center gap-1 rounded-2xl border border-line bg-surface p-1 shadow-card', className)}>
      <IconButton label={`Lower ${label.toLowerCase()}`} icon={Minus} variant="soft" tooltip={false} tabIndex={-1} disabled={value !== null && value <= min} onClick={() => step(-1)} />
      <div
        role="spinbutton"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value ?? undefined}
        aria-valuetext={value === null ? emptyText : `Band ${value.toFixed(1)}, ${word}`}
        onKeyDown={onKeyDown}
        className="flex min-w-[6.5rem] flex-col items-center justify-center rounded-xl px-2 py-1 text-center"
      >
        {value === null ? (
          <span className="font-display text-lg font-extrabold leading-tight text-faint">–</span>
        ) : (
          <BandBadge key={value} band={value} size="md" className="animate-pop" />
        )}
        <span className="mt-1 text-xs font-semibold text-muted">{word}</span>
      </div>
      <IconButton label={`Raise ${label.toLowerCase()}`} icon={Plus} variant="soft" tooltip={false} tabIndex={-1} disabled={value !== null && value >= max} onClick={() => step(1)} />
    </div>
  );
}
