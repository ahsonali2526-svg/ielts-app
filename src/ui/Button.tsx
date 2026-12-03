import type { HTMLAttributes, ReactNode, Ref } from 'react';
import type { To } from 'react-router';
import { cx } from '@/lib/cx';
import { renderIcon, SmartLink, type IconProp } from './internal';
import { Spinner } from './Spinner';
import { Tooltip, type TooltipSide } from './Tooltip';

export type ButtonVariant = 'primary' | 'skill' | 'soft' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  /** `primary` is always the brand gradient; `skill` takes the surrounding skill colour. */
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Leading icon: a lucide component (`Play`) or an element (`<Play />`). */
  icon?: IconProp;
  iconRight?: IconProp;
  /** Shows a spinner and blocks clicks. */
  loading?: boolean;
  /** Stretch to the container width. */
  full?: boolean;
  disabled?: boolean;
  /** Render a router link with the same look. */
  to?: To;
  replace?: boolean;
  state?: unknown;
  /** Render a plain anchor (external link or download). */
  href?: string;
  target?: string;
  rel?: string;
  download?: boolean | string;
  type?: 'button' | 'submit' | 'reset';
  name?: string;
  value?: string;
  form?: string;
  children?: ReactNode;
  ref?: Ref<HTMLElement>;
}

const BASE =
  'relative inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap font-display [word-spacing:0.06em] font-bold ' +
  'transition-[transform,box-shadow,background-color,border-color,color,filter] duration-150 ease-out ' +
  'active:scale-[0.98] aria-disabled:pointer-events-none aria-disabled:opacity-55 disabled:pointer-events-none disabled:opacity-55';

/* sm is 36px tall; its ::before stretches the hit area to the 44px touch-target minimum. */
const SIZES: Record<ButtonSize, string> = {
  sm: "h-9 gap-1.5 rounded-xl px-3.5 text-sm before:absolute before:inset-x-0 before:-inset-y-1 before:content-['']",
  md: 'h-11 gap-2 rounded-2xl px-5 text-[0.9375rem]',
  lg: 'h-14 gap-2.5 rounded-2xl px-7 text-[1.0625rem]',
};

const ICON_SIZES: Record<ButtonSize, string> = {
  sm: '[&>svg]:size-4',
  md: '[&>svg]:size-[1.125rem]',
  lg: '[&>svg]:size-5',
};

/* Tactile fill: top highlight, darker bottom edge, soft coloured drop shadow. Pressing flattens the edge. */
const FILLED =
  'text-white text-shadow-[0_1px_1px_rgb(0_0_0/0.25)] ' +
  'shadow-[inset_0_1px_0_rgb(255_255_255/0.32),inset_0_-3px_0_rgb(0_0_0/0.16),0_10px_20px_-10px_var(--skill)] ' +
  'hover:-translate-y-px hover:brightness-[1.06] ' +
  'active:translate-y-px active:shadow-[inset_0_1px_0_rgb(255_255_255/0.2),inset_0_-1px_0_rgb(0_0_0/0.16),0_4px_10px_-8px_var(--skill)]';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: `skill-brand bg-linear-to-br from-skill-from to-skill-to ${FILLED}`,
  skill: `bg-linear-to-br from-skill-from to-skill-to ${FILLED}`,
  soft:
    'bg-skill-soft text-skill-ink shadow-[inset_0_-2px_0_color-mix(in_oklab,var(--skill)_16%,transparent)] ' +
    'hover:bg-[color-mix(in_oklab,var(--skill)_22%,var(--surface))] active:shadow-none',
  outline:
    'border border-line-strong bg-surface text-ink shadow-[inset_0_-2px_0_var(--line)] ' +
    'hover:border-skill hover:bg-skill-soft hover:text-skill-ink active:shadow-none',
  ghost: 'text-skill-ink hover:bg-skill-soft',
  danger:
    // Deepened from the raw --bad so the white label keeps AA contrast (>= 4.5:1) even at the light end of the
    // gradient. Dark theme's --bad is a lighter coral, so it needs a deeper mix to reach the same contrast.
    'bg-linear-to-br from-[color-mix(in_oklab,var(--bad)_90%,black)] to-[color-mix(in_oklab,var(--bad)_70%,black)] ' +
    'dark:from-[color-mix(in_oklab,var(--bad)_80%,black)] dark:to-[color-mix(in_oklab,var(--bad)_64%,black)] text-white text-shadow-[0_1px_1px_rgb(0_0_0/0.3)] ' +
    'shadow-[inset_0_1px_0_rgb(255_255_255/0.28),inset_0_-3px_0_rgb(0_0_0/0.18),0_10px_20px_-10px_var(--bad)] ' +
    'hover:-translate-y-px hover:brightness-[1.06] ' +
    'active:translate-y-px active:shadow-[inset_0_1px_0_rgb(255_255_255/0.2),inset_0_-1px_0_rgb(0_0_0/0.18)]',
};

/** The class string behind `<Button>`, for the rare element that must look like one. */
export function buttonClass(options: { variant?: ButtonVariant; size?: ButtonSize; full?: boolean; className?: string } = {}): string {
  const { variant = 'primary', size = 'md', full = false, className } = options;
  return cx(BASE, SIZES[size], VARIANTS[variant], full && 'flex w-full', className);
}

export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  loading = false,
  full = false,
  disabled = false,
  to,
  replace,
  state,
  href,
  target,
  rel,
  download,
  type = 'button',
  name,
  value,
  form,
  className,
  children,
  ref,
  ...rest
}: ButtonProps) {
  const inactive = disabled || loading;
  const classes = buttonClass({ variant, size, full, className });
  const iconClass = cx('inline-flex shrink-0', ICON_SIZES[size]);
  const content = (
    <>
      {loading ? (
        <Spinner size={size === 'lg' ? 'sm' : 'xs'} label={null} className="text-current" />
      ) : icon ? (
        <span className={iconClass}>{renderIcon(icon)}</span>
      ) : null}
      {children !== undefined && children !== null ? <span className="min-w-0 truncate">{children}</span> : null}
      {iconRight ? <span className={iconClass}>{renderIcon(iconRight)}</span> : null}
    </>
  );

  if ((to !== undefined || href !== undefined) && inactive) {
    // A link cannot be disabled, so an inactive one becomes inert text with the same look.
    return (
      <span {...rest} ref={ref as Ref<HTMLSpanElement>} role="link" aria-disabled="true" aria-busy={loading || undefined} className={classes}>
        {content}
      </span>
    );
  }
  const safeRel = rel ?? (target === '_blank' ? 'noopener noreferrer' : undefined);
  if (to !== undefined) {
    return (
      <SmartLink {...rest} ref={ref as Ref<HTMLAnchorElement>} to={to} replace={replace} state={state} target={target} rel={safeRel} className={classes}>
        {content}
      </SmartLink>
    );
  }
  if (href !== undefined) {
    return (
      <a {...rest} ref={ref as Ref<HTMLAnchorElement>} href={href} target={target} rel={safeRel} download={download} className={classes}>
        {content}
      </a>
    );
  }
  return (
    <button {...rest} ref={ref as Ref<HTMLButtonElement>} type={type} name={name} value={value} form={form} disabled={inactive} aria-busy={loading || undefined} className={classes}>
      {content}
    </button>
  );
}

export interface IconButtonProps extends Omit<ButtonProps, 'icon' | 'iconRight' | 'full' | 'children'> {
  /** Required: becomes the accessible name and the tooltip text. */
  label: string;
  icon?: IconProp;
  /** Alternative to `icon`. */
  children?: ReactNode;
  /** Tooltip placement, or `false` to hide the tooltip (the aria-label stays). */
  tooltip?: TooltipSide | false;
  /** Circle instead of a rounded square. */
  round?: boolean;
}

const ICON_BUTTON_SIZES: Record<ButtonSize, string> = { sm: 'w-9 px-0', md: 'w-11 px-0', lg: 'w-14 px-0' };

/** Icon-only button. `label` is required so it always has an accessible name. */
export function IconButton({ label, icon, children, tooltip = 'top', round = false, variant = 'ghost', size = 'md', className, ...rest }: IconButtonProps) {
  const button = (
    <Button {...rest} variant={variant} size={size} aria-label={label} icon={icon ?? children} className={cx(ICON_BUTTON_SIZES[size], round && 'rounded-full', className)} />
  );
  if (tooltip === false) return button;
  return (
    <Tooltip content={label} side={tooltip} describe={false}>
      {button}
    </Tooltip>
  );
}
