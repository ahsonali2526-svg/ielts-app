import { createContext, useContext, useEffect, useId, useRef, type ButtonHTMLAttributes, type ChangeEvent, type HTMLAttributes, type InputHTMLAttributes, type ReactNode, type Ref } from 'react';
import { Check, Minus } from 'lucide-react';
import { cx } from '@/lib/cx';
import { fraction, joinIds, renderIcon, type IconProp } from './internal';

/* ------------------------------------------------------------------ Switch */

export interface SwitchProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange' | 'children' | 'role'> {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Text on the left; clicking it toggles the switch. Without it, pass `aria-label`. */
  label?: ReactNode;
  description?: ReactNode;
  size?: 'sm' | 'md';
}

/** On/off setting that applies at once. */
export function Switch({ checked, onChange, label, description, size = 'md', disabled = false, id, className, onClick, ...rest }: SwitchProps) {
  const auto = useId();
  const controlId = id ?? auto;
  const small = size === 'sm';
  const control = (
    <button
      {...rest}
      id={controlId}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-describedby={joinIds(rest['aria-describedby'], description !== undefined ? `${controlId}-description` : undefined)}
      disabled={disabled}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) onChange(!checked);
      }}
      className={cx(
        "relative inline-flex shrink-0 items-center rounded-full transition-colors duration-200 before:absolute before:-inset-x-1 before:-inset-y-2.5 before:content-[''] disabled:cursor-not-allowed disabled:opacity-50",
        small ? 'h-6 w-10' : 'h-7 w-12',
        checked ? 'bg-skill shadow-[inset_0_1px_2px_rgb(0_0_0/0.18)]' : 'bg-line-strong shadow-[inset_0_1px_2px_rgb(0_0_0/0.12)]',
        label === undefined && className,
      )}
    >
      <span
        aria-hidden="true"
        className={cx(
          'absolute left-0.5 grid place-items-center rounded-full bg-on-brand shadow-[0_1px_3px_rgb(0_0_0/0.3)] transition-transform duration-200 ease-[cubic-bezier(0.2,1.3,0.4,1)]',
          small ? 'size-5' : 'size-6',
          checked ? (small ? 'translate-x-4' : 'translate-x-5') : 'translate-x-0',
        )}
      >
        {/* The tick means "on" is never signalled by colour alone. */}
        <Check className={cx('text-skill-strong transition-opacity duration-150', small ? 'size-3' : 'size-3.5', checked ? 'opacity-100' : 'opacity-0')} strokeWidth={3.5} />
      </span>
    </button>
  );
  if (label === undefined) return control;
  return (
    <div className={cx('flex min-h-11 items-center justify-between gap-4', disabled && 'opacity-60', className)}>
      <div className="min-w-0">
        <label htmlFor={controlId} className={cx('block text-[0.9375rem] font-semibold text-ink', disabled ? 'cursor-not-allowed' : 'cursor-pointer')}>
          {label}
        </label>
        {description !== undefined ? (
          <p id={`${controlId}-description`} className="mt-0.5 text-sm text-muted">
            {description}
          </p>
        ) : null}
      </div>
      {control}
    </div>
  );
}

/* ------------------------------------------------------------------ Checkbox */

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'type' | 'size' | 'children'> {
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean, event: ChangeEvent<HTMLInputElement>) => void;
  label?: ReactNode;
  description?: ReactNode;
  /** Mixed state (some of a group selected). */
  indeterminate?: boolean;
  /** Alternative to `label`. */
  children?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

/** A real `<input type="checkbox">` (so forms and keyboards work as usual) with the kit's look. */
export function Checkbox({ checked, defaultChecked, onChange, label, description, indeterminate = false, children, disabled, className, id, ref, ...rest }: CheckboxProps) {
  const auto = useId();
  const controlId = id ?? auto;
  const local = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (local.current) local.current.indeterminate = indeterminate;
  }, [indeterminate]);
  const text = label ?? children;
  return (
    <label className={cx('group relative flex min-h-11 items-start gap-3 py-2.5', disabled ? 'cursor-not-allowed opacity-55' : 'cursor-pointer', className)}>
      <input
        {...rest}
        ref={(node) => {
          local.current = node;
          if (typeof ref === 'function') ref(node);
          else if (ref) ref.current = node;
        }}
        id={controlId}
        type="checkbox"
        checked={checked}
        defaultChecked={defaultChecked}
        disabled={disabled}
        aria-labelledby={rest['aria-labelledby'] ?? (text !== undefined && rest['aria-label'] === undefined ? `${controlId}-label` : undefined)}
        aria-describedby={joinIds(rest['aria-describedby'], description !== undefined ? `${controlId}-description` : undefined)}
        onChange={(event) => onChange?.(event.target.checked, event)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={cx(
          'grid size-6 shrink-0 place-items-center rounded-lg border-2 border-line-strong bg-surface text-surface transition-[background-color,border-color,transform] duration-150',
          'group-hover:border-skill group-active:scale-90',
          'peer-checked:border-skill-ink peer-checked:bg-skill-ink peer-indeterminate:border-skill-ink peer-indeterminate:bg-skill-ink',
          'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand',
          '[&>svg]:scale-0 [&>svg]:transition-transform [&>svg]:duration-150 peer-checked:[&>svg]:scale-100 peer-indeterminate:[&>svg]:scale-100',
        )}
      >
        {indeterminate ? <Minus className="size-4" strokeWidth={3.5} /> : <Check className="size-4" strokeWidth={3.5} />}
      </span>
      {text !== undefined || description !== undefined ? (
        <span className="min-w-0 pt-px">
          {text !== undefined ? (
            <span id={`${controlId}-label`} className="block text-[0.9375rem] font-medium leading-snug text-ink">
              {text}
            </span>
          ) : null}
          {description !== undefined ? (
            <span id={`${controlId}-description`} className="mt-0.5 block text-sm text-muted">
              {description}
            </span>
          ) : null}
        </span>
      ) : null}
    </label>
  );
}

/* ------------------------------------------------------------------ RadioCard */

interface RadioGroupValue {
  name: string;
  value: string | null;
  onChange: (value: string) => void;
  disabled: boolean;
}

const RadioGroupContext = createContext<RadioGroupValue | null>(null);

export interface RadioCardGroupProps<T extends string> extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange'> {
  value: T | null;
  onChange: (value: T) => void;
  /** Accessible name of the group (or use `aria-labelledby`). */
  label?: string;
  /** Form field name. Generated when omitted. */
  name?: string;
  /** Cards per row from the `sm` breakpoint up (always one per row on phones). */
  columns?: 1 | 2 | 3;
  disabled?: boolean;
  children?: ReactNode;
}

const GROUP_COLUMNS = { 1: '', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3' } as const;

/** Groups `<RadioCard value>`s into one choice. Arrow keys move between cards (native radio behaviour). */
export function RadioCardGroup<T extends string>({ value, onChange, label, name, columns = 1, disabled = false, className, children, ...rest }: RadioCardGroupProps<T>) {
  const auto = useId();
  // Safe: the only values that reach onChange are the `value` props of the cards inside this group.
  const context: RadioGroupValue = { name: name ?? auto, value, onChange: onChange as (value: string) => void, disabled };
  return (
    <RadioGroupContext.Provider value={context}>
      <div {...rest} role="radiogroup" aria-label={label} className={cx('grid gap-3', GROUP_COLUMNS[columns], className)}>
        {children}
      </div>
    </RadioGroupContext.Provider>
  );
}

export interface RadioCardProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange' | 'title' | 'size' | 'value'> {
  value: string;
  title: ReactNode;
  description?: ReactNode;
  icon?: IconProp;
  /** Extra content on the right, before the radio mark (a badge, a price, a number). */
  trailing?: ReactNode;
  /** Standalone use (outside a `RadioCardGroup`). */
  checked?: boolean;
  onChange?: (value: string) => void;
  ref?: Ref<HTMLInputElement>;
}

/** Large selectable card: icon, title, description. Use inside `RadioCardGroup`, or standalone with `checked`. */
export function RadioCard({ value, title, description, icon, trailing, checked, onChange, name, disabled, className, id, ref, ...rest }: RadioCardProps) {
  const group = useContext(RadioGroupContext);
  const auto = useId();
  const controlId = id ?? auto;
  const isChecked = checked ?? (group ? group.value === value : false);
  const isDisabled = disabled ?? group?.disabled ?? false;
  return (
    <label
      className={cx(
        'group relative flex cursor-pointer items-center gap-3.5 rounded-2xl border-2 border-line bg-surface p-4 text-left',
        'transition-[border-color,background-color,box-shadow,transform] duration-150 ease-out',
        'hover:border-skill/55 active:scale-[0.99]',
        'has-checked:border-skill has-checked:bg-skill-soft has-checked:shadow-[0_12px_24px_-18px_var(--skill)]',
        'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand',
        'has-disabled:pointer-events-none has-disabled:opacity-55',
        className,
      )}
    >
      <input
        {...rest}
        ref={ref}
        id={controlId}
        type="radio"
        name={name ?? group?.name}
        value={value}
        checked={isChecked}
        disabled={isDisabled}
        aria-labelledby={rest['aria-labelledby'] ?? (rest['aria-label'] === undefined ? `${controlId}-title` : undefined)}
        aria-describedby={joinIds(rest['aria-describedby'], description !== undefined ? `${controlId}-description` : undefined)}
        onChange={() => {
          onChange?.(value);
          group?.onChange(value);
        }}
        className="peer sr-only"
      />
      {icon ? (
        <span
          aria-hidden="true"
          className="grid size-11 shrink-0 place-items-center rounded-xl bg-surface-3 text-muted transition-colors duration-150 group-has-checked:bg-skill-ink group-has-checked:text-surface [&>svg]:size-5.5"
        >
          {renderIcon(icon)}
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span id={`${controlId}-title`} className="block font-display [word-spacing:0.06em] text-base font-bold leading-snug text-ink">
          {title}
        </span>
        {description !== undefined ? (
          <span id={`${controlId}-description`} className="mt-0.5 block text-sm leading-snug text-muted">
            {description}
          </span>
        ) : null}
      </span>
      {trailing}
      <span
        aria-hidden="true"
        className="grid size-6 shrink-0 place-items-center rounded-full border-2 border-line-strong text-surface transition-[background-color,border-color] duration-150 group-has-checked:border-skill-ink group-has-checked:bg-skill-ink"
      >
        <Check className="size-3.5 scale-0 transition-transform duration-150 group-has-checked:scale-100" strokeWidth={3.5} />
      </span>
    </label>
  );
}

/* ------------------------------------------------------------------ Slider */

export interface SliderProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange' | 'min' | 'max' | 'step' | 'size'> {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Caption above the track. */
  label?: ReactNode;
  /** Turn the number into display text, e.g. `(v) => v.toFixed(1)` or `(v) => `${v} min``. */
  format?: (value: number) => string;
  /** Show the current value at the right of the label row. Default true when there is a label. */
  showValue?: boolean;
  /** Value bubble above the thumb: `auto` shows it on hover, drag and keyboard focus. */
  bubble?: 'auto' | 'always' | 'never';
  /** Captions under the two ends of the track. */
  minLabel?: ReactNode;
  maxLabel?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

/** Styled range input. The native control sits invisibly on top, so touch, keyboard and screen readers work as usual. */
export function Slider({ value, onChange, min = 0, max = 100, step = 1, label, format, showValue, bubble = 'auto', minLabel, maxLabel, disabled = false, className, id, ref, ...rest }: SliderProps) {
  const auto = useId();
  const controlId = id ?? auto;
  const text = format ? format(value) : String(value);
  const share = fraction(value - min, max - min);
  // The thumb is 24px wide, so its centre travels from 12px to (100% - 12px).
  const position = `calc(${share} * (100% - 1.5rem) + 0.75rem)`;
  const header = label !== undefined || showValue === true;
  return (
    <div className={cx('w-full', disabled && 'opacity-55', className)}>
      {header ? (
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor={controlId} className="text-sm font-semibold text-ink">
            {label}
          </label>
          {showValue !== false ? <span className="tabular font-display [word-spacing:0.06em] text-base font-extrabold text-skill-ink">{text}</span> : null}
        </div>
      ) : null}
      <div className={cx('group relative flex h-11 items-center', bubble === 'always' && 'mt-7')}>
        <div className="relative h-2.5 w-full rounded-full bg-surface-3 shadow-[inset_0_1px_2px_rgb(23_26_46/0.1)]">
          <div className="absolute inset-y-0 left-0 rounded-full bg-linear-to-r from-skill-from to-skill-to" style={{ width: position }} />
        </div>
        <input
          {...rest}
          ref={ref}
          id={controlId}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          aria-valuetext={text}
          onChange={(event) => onChange(Number(event.target.value))}
          className={cx(
            'peer absolute inset-0 m-0 h-full w-full cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed',
            '[&::-webkit-slider-thumb]:size-6 [&::-webkit-slider-thumb]:appearance-none [&::-moz-range-thumb]:size-6 [&::-moz-range-thumb]:border-0',
          )}
        />
        <div
          aria-hidden="true"
          style={{ left: position }}
          className={cx(
            'pointer-events-none absolute top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-skill-strong bg-on-brand',
            'shadow-[0_2px_6px_rgb(23_26_46/0.25)] transition-transform duration-150 ease-out',
            'group-hover:scale-110 peer-active:scale-125 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand',
            bubble === 'auto' && '[&>span]:opacity-0 group-hover:[&>span]:opacity-100 peer-active:[&>span]:opacity-100 peer-focus-visible:[&>span]:opacity-100',
          )}
        >
          {bubble !== 'never' ? (
            <span className="tabular absolute bottom-full left-1/2 mb-2.5 -translate-x-1/2 whitespace-nowrap rounded-lg bg-ink px-2 py-1 font-display [word-spacing:0.06em] text-xs font-bold text-surface shadow-raised transition-opacity duration-150">
              {text}
            </span>
          ) : null}
        </div>
      </div>
      {minLabel !== undefined || maxLabel !== undefined ? (
        <div className="-mt-1 flex justify-between text-xs font-medium text-muted">
          <span>{minLabel}</span>
          <span>{maxLabel}</span>
        </div>
      ) : null}
    </div>
  );
}
