import { useId, type KeyboardEvent, type ReactNode } from 'react';
import { Minus, Plus } from 'lucide-react';
import { IconButton, Slider, cx } from '@/ui';
import { formatBand } from '@/lib/scoring';

interface StepperShellProps {
  label: string;
  /** Text for screen readers, e.g. "Band 6.5" or "30 of 40". */
  valueText: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  /** The big number in the middle. */
  display: ReactNode;
  size?: 'md' | 'lg';
  /** Hide the visible label (keep it for screen readers). */
  hideLabel?: boolean;
  className?: string;
}

const clampTo = (value: number, min: number, max: number, step: number) => {
  const snapped = Math.round(value / step) * step;
  return Math.min(max, Math.max(min, Math.round(snapped * 100) / 100));
};

/** − value + with a real spinbutton in the middle (arrow keys, Page keys, Home and End all work). */
function StepperShell({ label, valueText, value, min, max, step, onChange, display, size = 'md', hideLabel = false, className }: StepperShellProps) {
  const id = useId();
  const set = (next: number) => {
    const clean = clampTo(next, min, max, step);
    if (clean !== value) onChange(clean);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: step * 4, PageDown: -step * 4 };
    if (event.key in moves) set(value + (moves[event.key] ?? 0));
    else if (event.key === 'Home') set(min);
    else if (event.key === 'End') set(max);
    else return;
    event.preventDefault();
  };
  return (
    <div className={cx('@container min-w-0', className)}>
      <span id={`${id}-label`} className={cx('mb-1.5 block text-sm font-semibold text-muted', hideLabel && 'sr-only')}>
        {label}
      </span>
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-surface-2 p-1.5">
        <IconButton label={`Lower ${label}`} icon={Minus} variant="soft" size="sm" round disabled={value <= min} onClick={() => set(value - step)} tooltip={false} />
        <div
          role="spinbutton"
          tabIndex={0}
          aria-labelledby={`${id}-label`}
          aria-valuenow={value}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuetext={valueText}
          onKeyDown={onKeyDown}
          className={cx('min-w-0 flex-1 select-none rounded-xl text-center font-display font-extrabold tabular tracking-tight text-ink', size === 'lg' ? 'text-4xl' : 'text-xl leading-9 @[10.5rem]:text-[1.75rem]')}
        >
          {display}
        </div>
        <IconButton label={`Raise ${label}`} icon={Plus} variant="soft" size="sm" round disabled={value >= max} onClick={() => set(value + step)} tooltip={false} />
      </div>
    </div>
  );
}

export interface HalfBandStepperProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  size?: 'md' | 'lg';
  hideLabel?: boolean;
  className?: string;
}

/** Pick a band in half steps (Writing, Speaking, a target). */
export function HalfBandStepper({ label, value, onChange, min = 1, max = 9, size, hideLabel, className }: HalfBandStepperProps) {
  return (
    <StepperShell
      label={label}
      value={value}
      min={min}
      max={max}
      step={0.5}
      onChange={onChange}
      size={size}
      hideLabel={hideLabel}
      className={className}
      valueText={`Band ${formatBand(value)}`}
      display={formatBand(value)}
    />
  );
}

export interface RawScoreFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  total?: number;
  className?: string;
}

/** Correct answers out of 40: a stepper for exact taps plus a slider for big jumps. */
export function RawScoreField({ label, value, onChange, total = 40, className }: RawScoreFieldProps) {
  return (
    <div className={cx('min-w-0', className)}>
      <StepperShell
        label={label}
        value={value}
        min={0}
        max={total}
        step={1}
        onChange={onChange}
        valueText={`${value} of ${total} correct`}
        display={
          <>
            {value}
            <span className="ml-1 text-base font-bold text-faint">/ {total}</span>
          </>
        }
      />
      <Slider
        className="mt-2"
        value={value}
        onChange={(v) => onChange(Math.round(v))}
        min={0}
        max={total}
        step={1}
        aria-label={`${label}, slider`}
        bubble="never"
      />
    </div>
  );
}
