import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type InputHTMLAttributes, type KeyboardEvent, type ReactNode, type Ref, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { ChevronDown, CircleAlert, Search, X } from 'lucide-react';
import { cx } from '@/lib/cx';
import { joinIds, normaliseOptions, renderIcon, useLatest, type IconProp, type OptionInput } from './internal';

/* ------------------------------------------------------------------ shared field chrome */

/** Look shared by every text-like control. 16px text stops iOS zooming on focus. */
export const CONTROL_CLASS =
  'w-full rounded-2xl border border-line-strong bg-surface text-base text-ink shadow-[inset_0_1px_2px_rgb(23_26_46/0.05)] outline-none ' +
  'transition-[border-color,box-shadow,background-color] duration-150 placeholder:text-faint hover:border-faint ' +
  'focus:border-skill-ink focus:ring-4 focus:ring-skill/20 ' +
  'disabled:cursor-not-allowed disabled:bg-surface-2 disabled:opacity-60 ' +
  'aria-invalid:border-bad aria-invalid:focus:border-bad aria-invalid:focus:ring-bad/20';

interface FieldMeta {
  label?: ReactNode;
  /** Helper text under the control. */
  hint?: ReactNode;
  /** Error message: replaces the hint and marks the control invalid. */
  error?: ReactNode;
}

function useFieldIds(id: string | undefined, meta: FieldMeta) {
  const auto = useId();
  const controlId = id ?? auto;
  const hasError = meta.error !== undefined && meta.error !== null && meta.error !== false && meta.error !== '';
  const hasHint = !hasError && meta.hint !== undefined && meta.hint !== null && meta.hint !== '';
  const messageId = hasError || hasHint ? `${controlId}-message` : undefined;
  return { controlId, messageId, hasError, hasHint };
}

interface FieldFrameProps extends FieldMeta {
  controlId: string;
  messageId: string | undefined;
  hasError: boolean;
  hasHint: boolean;
  /** Small text on the right of the label row (e.g. a character count). */
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}

function FieldFrame({ label, hint, error, controlId, messageId, hasError, hasHint, aside, className, children }: FieldFrameProps) {
  return (
    <div className={cx('w-full', className)}>
      {label !== undefined || aside !== undefined ? (
        <div className="mb-1.5 flex items-baseline justify-between gap-3">
          {label !== undefined ? (
            <label htmlFor={controlId} className="text-sm font-semibold text-ink">
              {label}
            </label>
          ) : (
            <span />
          )}
          {aside !== undefined ? <span className="tabular text-xs font-medium text-muted">{aside}</span> : null}
        </div>
      ) : null}
      {children}
      {hasError ? (
        <p id={messageId} className="mt-1.5 flex items-start gap-1.5 text-sm font-medium text-bad-ink">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </p>
      ) : hasHint ? (
        <p id={messageId} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function useMergedRef<T>(external: Ref<T> | undefined) {
  const local = useRef<T | null>(null);
  const externalRef = useLatest(external);
  const merged = useCallback(
    (node: T | null) => {
      local.current = node;
      const target = externalRef.current;
      if (typeof target === 'function') target(node);
      else if (target) target.current = node;
    },
    [externalRef],
  );
  return [local, merged] as const;
}

/* ------------------------------------------------------------------ Input */

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'>, FieldMeta {
  /** Leading icon inside the box. */
  icon?: IconProp;
  /** Content pinned inside the right edge (a unit, a small button). */
  trailing?: ReactNode;
  size?: 'md' | 'lg';
  /** Convenience: called with the new text on every change. */
  onValueChange?: (value: string) => void;
  /** Class for the `<input>` itself (`className` styles the outer wrapper). */
  inputClassName?: string;
  ref?: Ref<HTMLInputElement>;
}

export function Input({ label, hint, error, icon, trailing, size = 'md', onValueChange, onChange, id, className, inputClassName, ref, ...rest }: InputProps) {
  const field = useFieldIds(id, { label, hint, error });
  return (
    <FieldFrame {...field} label={label} hint={hint} error={error} className={className}>
      <div className="relative">
        {icon ? <span className="pointer-events-none absolute left-3.5 top-1/2 inline-flex -translate-y-1/2 text-faint [&>svg]:size-5">{renderIcon(icon)}</span> : null}
        <input
          {...rest}
          ref={ref}
          id={field.controlId}
          aria-invalid={field.hasError || undefined}
          aria-describedby={joinIds(rest['aria-describedby'], field.messageId)}
          onChange={(event) => {
            onChange?.(event);
            onValueChange?.(event.target.value);
          }}
          className={cx(CONTROL_CLASS, size === 'lg' ? 'h-14 px-5 text-lg' : 'h-12 px-4', icon && 'pl-11', trailing && 'pr-12', inputClassName)}
        />
        {trailing ? <span className="absolute right-2 top-1/2 inline-flex -translate-y-1/2 items-center text-muted">{trailing}</span> : null}
      </div>
    </FieldFrame>
  );
}

/* ------------------------------------------------------------------ Textarea */

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement>, FieldMeta {
  /** Grow with the content instead of scrolling. */
  autoGrow?: boolean;
  /** Stop growing after this many rows (then scroll). */
  maxRows?: number;
  /** Show a character counter (with the limit when `maxLength` is set). */
  showCount?: boolean;
  onValueChange?: (value: string) => void;
  /** Class for the `<textarea>` itself (`className` styles the outer wrapper). */
  inputClassName?: string;
  ref?: Ref<HTMLTextAreaElement>;
}

export function Textarea({ label, hint, error, autoGrow = false, maxRows, showCount = false, onValueChange, onChange, id, rows = 3, className, inputClassName, ref, value, defaultValue, maxLength, ...rest }: TextareaProps) {
  const field = useFieldIds(id, { label, hint, error });
  const [local, merged] = useMergedRef<HTMLTextAreaElement>(ref);
  const [length, setLength] = useState(() => String(value ?? defaultValue ?? '').length);

  const resize = useCallback(() => {
    const element = local.current;
    if (!element || !autoGrow) return;
    element.style.height = 'auto';
    const borders = element.offsetHeight - element.clientHeight;
    let next = element.scrollHeight + borders;
    if (maxRows) {
      const style = window.getComputedStyle(element);
      const line = Number.parseFloat(style.lineHeight) || 24;
      const padding = (Number.parseFloat(style.paddingTop) || 0) + (Number.parseFloat(style.paddingBottom) || 0);
      next = Math.min(next, line * maxRows + padding + borders);
    }
    element.style.height = `${next}px`;
  }, [autoGrow, maxRows, local]);

  useLayoutEffect(() => {
    resize();
  }, [resize, value]);

  useEffect(() => {
    if (value !== undefined) setLength(String(value).length);
  }, [value]);

  return (
    <FieldFrame {...field} label={label} hint={hint} error={error} className={className} aside={showCount ? (maxLength ? `${length} / ${maxLength}` : `${length}`) : undefined}>
      <textarea
        {...rest}
        ref={merged}
        id={field.controlId}
        rows={rows}
        value={value}
        defaultValue={defaultValue}
        maxLength={maxLength}
        aria-invalid={field.hasError || undefined}
        aria-describedby={joinIds(rest['aria-describedby'], field.messageId)}
        onChange={(event) => {
          onChange?.(event);
          onValueChange?.(event.target.value);
          setLength(event.target.value.length);
          resize();
        }}
        className={cx(CONTROL_CLASS, 'block min-h-12 px-4 py-3 leading-relaxed', autoGrow ? 'resize-none overflow-y-auto' : 'resize-y', inputClassName)}
      />
    </FieldFrame>
  );
}

/* ------------------------------------------------------------------ Select */

export interface SelectProps<T extends string = string> extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size' | 'value' | 'defaultValue'>, FieldMeta {
  /** Strings, or `{ value, label, disabled? }` objects. Alternatively pass `<option>` children. */
  options?: readonly OptionInput<T>[];
  value?: T | '';
  defaultValue?: T | '';
  /** Shown (unselectable) while the value is empty. */
  placeholder?: string;
  onValueChange?: (value: T) => void;
  size?: 'md' | 'lg';
  /** Class for the `<select>` itself (`className` styles the outer wrapper). */
  inputClassName?: string;
  ref?: Ref<HTMLSelectElement>;
}

/** Native select (best for touch and accessibility) with the kit's look. */
export function Select<T extends string = string>({ label, hint, error, options, placeholder, onValueChange, onChange, size = 'md', id, className, inputClassName, children, ref, ...rest }: SelectProps<T>) {
  const field = useFieldIds(id, { label, hint, error });
  const items = options ? normaliseOptions(options) : [];
  return (
    <FieldFrame {...field} label={label} hint={hint} error={error} className={className}>
      <div className="relative">
        <select
          {...rest}
          ref={ref}
          id={field.controlId}
          aria-invalid={field.hasError || undefined}
          aria-describedby={joinIds(rest['aria-describedby'], field.messageId)}
          onChange={(event) => {
            onChange?.(event);
            // Safe: every option value comes from `options`, which is typed as T.
            onValueChange?.(event.target.value as T);
          }}
          className={cx(CONTROL_CLASS, 'cursor-pointer appearance-none pr-11 font-medium', size === 'lg' ? 'h-14 pl-5 text-lg' : 'h-12 pl-4', inputClassName)}
        >
          {placeholder !== undefined ? (
            <option value="" disabled hidden>
              {placeholder}
            </option>
          ) : null}
          {items.map((item) => (
            <option key={item.value} value={item.value} disabled={item.disabled}>
              {typeof item.label === 'string' || typeof item.label === 'number' ? item.label : item.value}
            </option>
          ))}
          {children}
        </select>
        <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" />
      </div>
    </FieldFrame>
  );
}

/* ------------------------------------------------------------------ SearchInput */

export interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'defaultValue' | 'onChange' | 'size' | 'type'> {
  /** Controlled text. Leave out (optionally with `defaultValue`) to let the input manage itself. */
  value?: string;
  defaultValue?: string;
  /** Every keystroke. */
  onChange?: (value: string) => void;
  /** The settled query: fires after `debounce` ms of quiet, at once on Enter, and on clear. */
  onSearch?: (value: string) => void;
  /** Quiet time before `onSearch`, in ms. Default 250. */
  debounce?: number;
  /** Accessible name. Default "Search". */
  label?: string;
  size?: 'md' | 'lg';
  /** Class for the `<input>` itself (`className` styles the outer wrapper). */
  inputClassName?: string;
  ref?: Ref<HTMLInputElement>;
}

export function SearchInput({ value, defaultValue = '', onChange, onSearch, debounce = 250, label = 'Search', size = 'md', placeholder = 'Search', className, inputClassName, onKeyDown, ref, ...rest }: SearchInputProps) {
  const [local, merged] = useMergedRef<HTMLInputElement>(ref);
  const [inner, setInner] = useState(defaultValue);
  const text = value ?? inner;
  const searchRef = useLatest(onSearch);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancel = useCallback(() => {
    if (pending.current !== null) clearTimeout(pending.current);
    pending.current = null;
  }, []);
  useEffect(() => cancel, [cancel]);

  const update = (next: string, immediate: boolean) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
    cancel();
    if (!searchRef.current) return;
    if (immediate || debounce <= 0) searchRef.current(next);
    else {
      pending.current = setTimeout(() => {
        pending.current = null;
        searchRef.current?.(next);
      }, debounce);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    if (event.key === 'Enter') {
      cancel();
      searchRef.current?.(text);
    } else if (event.key === 'Escape' && text !== '') {
      // Use this Esc to clear the box; a surrounding modal sees defaultPrevented and stays open.
      event.preventDefault();
      update('', true);
    }
  };

  return (
    <div role="search" className={cx('relative w-full', className)}>
      <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-faint" />
      <input
        {...rest}
        ref={merged}
        type="text"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        aria-label={label}
        placeholder={placeholder}
        value={text}
        onChange={(event) => update(event.target.value, false)}
        onKeyDown={handleKeyDown}
        className={cx(CONTROL_CLASS, 'rounded-full pl-12 pr-12', size === 'lg' ? 'h-14 text-lg' : 'h-12', inputClassName)}
      />
      {text !== '' ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            update('', true);
            local.current?.focus();
          }}
          // 36px circle; the ::before stretches the hit area to the 44px touch-target minimum.
          className="absolute right-1.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-muted transition-colors before:absolute before:-inset-1 before:content-[''] hover:bg-surface-3 hover:text-ink"
        >
          <X aria-hidden="true" className="size-4.5" strokeWidth={2.5} />
        </button>
      ) : null}
    </div>
  );
}
