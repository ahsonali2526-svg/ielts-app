import { useId, useRef, type HTMLAttributes, type KeyboardEvent, type ReactNode } from 'react';
import { motion, type Transition } from 'motion/react';
import { cx } from '@/lib/cx';
import { useReducedMotion } from './hooks';
import { nextEnabledIndex, normaliseOptions, renderIcon, type NormalOption, type OptionInput } from './internal';

const SPRING: Transition = { type: 'spring', stiffness: 520, damping: 40, mass: 0.9 };
const INSTANT: Transition = { duration: 0 };

function scrollIntoRow(element: HTMLElement | undefined) {
  try {
    element?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  } catch {
    /* keeping the active item in view is a nicety only */
  }
}

/**
 * Roving tabindex for a row of options: one tab stop, arrow keys (plus Home and End) move focus and select,
 * skipping disabled items.
 */
function useRovingRow<T extends string>(items: NormalOption<T>[], value: T, onChange: (value: T) => void) {
  const refs = useRef(new Map<T, HTMLButtonElement>());
  const activeIndex = items.findIndex((item) => item.value === value);
  const firstEnabled = items.findIndex((item) => !item.disabled);
  const tabStop = activeIndex >= 0 && !items[activeIndex]?.disabled ? activeIndex : firstEnabled;

  const select = (index: number, focus: boolean) => {
    const item = items[index];
    if (!item || item.disabled) return;
    const element = refs.current.get(item.value);
    if (focus) element?.focus();
    scrollIntoRow(element);
    if (item.value !== value) onChange(item.value);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const disabled = items.map((item) => Boolean(item.disabled));
    const from = Math.max(0, items.findIndex((item) => refs.current.get(item.value) === document.activeElement));
    let target: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') target = nextEnabledIndex(disabled, from, 1);
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') target = nextEnabledIndex(disabled, from, -1);
    else if (event.key === 'Home') target = disabled.indexOf(false);
    else if (event.key === 'End') target = disabled.lastIndexOf(false);
    if (target === null || target < 0) return;
    event.preventDefault();
    select(target, true);
  };

  const register = (key: T) => (element: HTMLButtonElement | null) => {
    if (element) refs.current.set(key, element);
    else refs.current.delete(key);
  };

  return { tabStop, select, onKeyDown, register };
}

/* ------------------------------------------------------------------ Tabs */

export interface TabsProps<T extends string> {
  /** Strings, or `{ value, label, icon?, count?, disabled? }` objects. */
  tabs: readonly OptionInput<T>[];
  value: T;
  onChange: (value: T) => void;
  variant?: 'pill' | 'underline';
  size?: 'sm' | 'md';
  /** Tabs share the full width equally. */
  full?: boolean;
  /** Accessible name of the tab list. */
  label?: string;
  /** Base id. Give the same id to `<TabPanel tabsId>` to link tabs and panels for assistive tech. */
  id?: string;
  className?: string;
}

/** Tab list with roving focus, arrow-key navigation and a sliding active indicator. */
export function Tabs<T extends string>({ tabs, value, onChange, variant = 'pill', size = 'md', full = false, label, id, className }: TabsProps<T>) {
  const items = normaliseOptions(tabs);
  const autoId = useId();
  const reduce = useReducedMotion();
  const { tabStop, select, onKeyDown, register } = useRovingRow(items, value, onChange);
  const pill = variant === 'pill';

  return (
    <div
      role="tablist"
      aria-label={label}
      aria-orientation="horizontal"
      onKeyDown={onKeyDown}
      className={cx(
        'no-scrollbar max-w-full overflow-x-auto',
        pill ? 'gap-1 rounded-full border border-line bg-surface p-1 shadow-card' : 'gap-6 border-b border-line',
        full ? 'flex w-full' : pill ? 'inline-flex' : 'flex',
        className,
      )}
    >
      {items.map((item, index) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            ref={register(item.value)}
            type="button"
            role="tab"
            id={id ? `${id}-tab-${item.value}` : undefined}
            aria-controls={id ? `${id}-panel-${item.value}` : undefined}
            aria-selected={active}
            tabIndex={index === tabStop ? 0 : -1}
            disabled={item.disabled}
            onClick={() => select(index, false)}
            className={cx(
              'relative inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap font-display [word-spacing:0.06em] font-bold transition-colors duration-150 disabled:pointer-events-none disabled:opacity-45',
              // Full-width tabs share the row but never shrink below their label: on a narrow phone the row scrolls instead.
              full && 'flex-1',
              pill
                ? cx('rounded-full', size === 'sm' ? 'h-9 px-3.5 text-[0.8125rem]' : 'h-10 px-4 text-sm', active ? 'text-surface' : 'text-muted hover:text-ink')
                : cx('focus-visible:outline-offset-[-2px]', size === 'sm' ? 'h-10 text-sm' : 'h-12 text-[0.9375rem]', active ? 'text-skill-ink' : 'text-muted hover:text-ink'),
            )}
          >
            {active ? (
              <motion.span
                layoutId={`${autoId}-indicator`}
                transition={reduce ? INSTANT : SPRING}
                aria-hidden="true"
                className={pill ? 'absolute inset-0 rounded-full bg-skill-ink shadow-[0_6px_14px_-8px_var(--skill)]' : 'absolute inset-x-0 bottom-0 h-[3px] rounded-t-full bg-skill'}
              />
            ) : null}
            <span className="relative z-10 inline-flex min-w-0 items-center gap-1.5">
              {item.icon ? <span className="inline-flex [&>svg]:size-4">{renderIcon(item.icon)}</span> : null}
              <span className="truncate">{item.label}</span>
              {item.count !== undefined ? (
                <span
                  className={cx(
                    'tabular rounded-full px-1.5 py-0.5 text-xs leading-none',
                    active ? (pill ? 'bg-surface/20 text-surface' : 'bg-skill-soft text-skill-ink') : 'bg-surface-3 text-muted',
                  )}
                >
                  {item.count}
                </span>
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export interface TabPanelProps extends HTMLAttributes<HTMLDivElement> {
  /** The `id` given to `<Tabs>`. */
  tabsId: string;
  /** The tab this panel belongs to. */
  value: string;
  active: boolean;
  /** Keep the content mounted (hidden) while inactive. Default: unmount. */
  keepMounted?: boolean;
  children?: ReactNode;
}

/** Optional companion to `<Tabs id>`: wires `role="tabpanel"` and the ids for you. */
export function TabPanel({ tabsId, value, active, keepMounted = false, children, ...rest }: TabPanelProps) {
  if (!active && !keepMounted) return null;
  return (
    <div {...rest} role="tabpanel" id={`${tabsId}-panel-${value}`} aria-labelledby={`${tabsId}-tab-${value}`} hidden={!active} tabIndex={0}>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ Segmented */

export interface SegmentedProps<T extends string> {
  /** Strings, or `{ value, label, icon?, disabled? }` objects. Best with two to four short options. */
  options: readonly OptionInput<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  full?: boolean;
  /** Accessible name of the group. */
  label?: string;
  disabled?: boolean;
  className?: string;
}

/** Compact either/or switch (a radio group that looks like one control). */
export function Segmented<T extends string>({ options, value, onChange, size = 'md', full = false, label, disabled = false, className }: SegmentedProps<T>) {
  const items = normaliseOptions(options).map((item) => ({ ...item, disabled: disabled || item.disabled }));
  const autoId = useId();
  const reduce = useReducedMotion();
  const { tabStop, select, onKeyDown, register } = useRovingRow(items, value, onChange);

  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled || undefined}
      onKeyDown={onKeyDown}
      className={cx('rounded-2xl bg-surface-3 p-1 shadow-[inset_0_1px_2px_rgb(23_26_46/0.08)] dark:bg-bg', full ? 'flex w-full' : 'inline-flex', disabled && 'opacity-60', className)}
    >
      {items.map((item, index) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            ref={register(item.value)}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={index === tabStop ? 0 : -1}
            disabled={item.disabled}
            onClick={() => select(index, false)}
            className={cx(
              'relative inline-flex select-none items-center justify-center whitespace-nowrap rounded-xl font-display [word-spacing:0.06em] font-bold transition-colors duration-150 disabled:pointer-events-none',
              full && 'min-w-0 flex-1',
              size === 'sm' ? 'h-8 px-3 text-[0.8125rem]' : 'h-10 px-4 text-sm',
              active ? 'text-ink' : 'text-muted hover:text-ink',
            )}
          >
            {active ? (
              <motion.span
                layoutId={`${autoId}-thumb`}
                transition={reduce ? INSTANT : SPRING}
                aria-hidden="true"
                className="absolute inset-0 rounded-xl bg-surface shadow-[0_1px_2px_rgb(23_26_46/0.12),0_4px_10px_-4px_rgb(23_26_46/0.18)] dark:bg-surface-3"
              />
            ) : null}
            <span className="relative z-10 inline-flex min-w-0 items-center gap-1.5">
              {item.icon ? <span className={cx('inline-flex [&>svg]:size-4', active && 'text-skill')}>{renderIcon(item.icon)}</span> : null}
              <span className="truncate">{item.label}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
