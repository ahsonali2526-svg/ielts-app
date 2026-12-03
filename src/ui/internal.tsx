/* Shared helpers for the kit's own components. Not part of the public API. */
import { createElement, isValidElement, useEffect, useRef, type AnchorHTMLAttributes, type ComponentType, type ReactNode, type Ref } from 'react';
import { Link, useInRouterContext, type To } from 'react-router';

/** Anything that can be drawn as an icon: a lucide component (`Play`) or a ready element (`<Play />`). */
export type IconComponent = ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
export type IconProp = IconComponent | ReactNode;

function isComponent(value: unknown): value is IconComponent {
  if (typeof value === 'function') return true;
  // forwardRef / memo components are objects carrying $$typeof, but are not elements.
  return typeof value === 'object' && value !== null && '$$typeof' in value && !isValidElement(value);
}

/** Renders an `IconProp`. Components get `className` and are hidden from assistive tech. */
export function renderIcon(icon: IconProp, className?: string): ReactNode {
  if (icon === null || icon === undefined || icon === false) return null;
  if (isComponent(icon)) return createElement(icon, { className, 'aria-hidden': true });
  return icon;
}

/** An option for Tabs / Segmented / FilterChips / Select: a plain string, or an object keyed by `value` (or `id`). */
export type OptionInput<T extends string> =
  | T
  | ({ label?: ReactNode; icon?: IconProp; count?: number; disabled?: boolean } & ({ value: T; id?: never } | { id: T; value?: never }));

export interface NormalOption<T extends string> {
  value: T;
  label: ReactNode;
  icon?: IconProp;
  count?: number;
  disabled?: boolean;
}

export function normaliseOptions<T extends string>(options: readonly OptionInput<T>[]): NormalOption<T>[] {
  return options.map((option) => {
    if (typeof option === 'string') return { value: option, label: option };
    const value = (option.value ?? option.id) as T;
    return { value, label: option.label ?? value, icon: option.icon, count: option.count, disabled: option.disabled };
  });
}

export interface SmartLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  to: To;
  replace?: boolean;
  state?: unknown;
  ref?: Ref<HTMLAnchorElement>;
}

/** Router `<Link>` inside the app; a plain hash link elsewhere (unit tests, isolated previews) so nothing throws. */
export function SmartLink({ to, replace, state, ...rest }: SmartLinkProps) {
  const inRouter = useInRouterContext();
  if (inRouter) return <Link to={to} replace={replace} state={state} {...rest} />;
  const href = typeof to === 'string' ? to : `${to.pathname ?? ''}${to.search ?? ''}${to.hash ?? ''}`;
  return <a href={`#${href}`} {...rest} />;
}

export const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

export function focusableIn(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => !el.hasAttribute('inert') && el.getAttribute('aria-hidden') !== 'true');
}

/** Always-current ref to a value, for callbacks used inside long-lived effects. */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}

/** Next enabled index when moving through a list with the arrow keys (wraps around). */
export function nextEnabledIndex(disabled: readonly boolean[], from: number, step: 1 | -1): number {
  const n = disabled.length;
  for (let i = 1; i <= n; i += 1) {
    const index = (from + step * i + n * i) % n;
    if (!disabled[index]) return index;
  }
  return from;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** `aria-valuenow` for a meter: the value clamped into 0..max, and never NaN (which would break the attribute). */
export function ariaNow(value: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return 0;
  return clamp(value, 0, max);
}

/** 0..1 share of `value` in `max`, safe for zero or invalid maxima. */
export function fraction(value: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return 0;
  return clamp(value / max, 0, 1);
}

/** Space-separated id list for `aria-describedby` / `aria-labelledby`, or `undefined` when empty. */
export function joinIds(...ids: (string | false | null | undefined)[]): string | undefined {
  const list = ids.filter((id): id is string => typeof id === 'string' && id !== '');
  return list.length > 0 ? list.join(' ') : undefined;
}
