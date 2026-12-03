import type { ElementType, HTMLAttributes, KeyboardEvent, ReactNode, Ref } from 'react';
import type { To } from 'react-router';
import { cx } from '@/lib/cx';
import { SmartLink } from './internal';

export type CardTone = 'surface' | 'soft' | 'skill' | 'gradient';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

export interface CardProps extends HTMLAttributes<HTMLElement> {
  /** `surface` raised white card; `soft` quiet inset panel; `skill` tinted with the skill colour; `gradient` bold skill fill. */
  tone?: CardTone;
  /** Hover lift, press feedback and a focus ring. On by default when the card is a link or has `onClick`. */
  interactive?: boolean;
  padding?: CardPadding;
  /** Highlights the card as the chosen one (skill-coloured border). */
  selected?: boolean;
  /** Render as another element, e.g. `as="li"` or `as="section"`. */
  as?: ElementType;
  /** Make the whole card a router link. */
  to?: To;
  replace?: boolean;
  state?: unknown;
  children?: ReactNode;
  ref?: Ref<HTMLElement>;
}

const TONES: Record<CardTone, string> = {
  surface: 'border border-line/70 bg-surface text-ink shadow-card',
  soft: 'border border-line bg-surface-2 text-ink',
  skill: 'border border-skill/25 bg-skill-soft text-ink',
  // The soft text shadow keeps white copy legible on the light top-left end of the brighter skill gradients.
  gradient:
    'bg-linear-to-br from-skill-from to-skill-to text-white text-shadow-[0_1px_2px_rgb(0_0_0/0.18)] ' +
    'shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_18px_36px_-18px_var(--skill)]',
};

const PADDING: Record<CardPadding, string> = { none: '', sm: 'p-4', md: 'p-5 sm:p-6', lg: 'p-6 sm:p-8' };

const INTERACTIVE =
  'block cursor-pointer text-left transition-[transform,box-shadow,border-color] duration-200 ease-out ' +
  'hover:-translate-y-0.5 hover:shadow-raised active:translate-y-0 active:scale-[0.99] ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

/** The basic surface of the app: rounded, softly shadowed, optionally a link or a button. */
export function Card({ tone = 'surface', interactive, padding = 'md', selected = false, as, to, replace, state, className, children, onClick, onKeyDown, ref, ...rest }: CardProps) {
  const clickable = to !== undefined || onClick !== undefined;
  const lift = interactive ?? clickable;
  const classes = cx(
    'relative rounded-3xl',
    TONES[tone],
    PADDING[padding],
    lift && INTERACTIVE,
    lift && tone === 'gradient' && 'hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_24px_44px_-18px_var(--skill)] hover:brightness-[1.04]',
    lift && tone !== 'gradient' && 'hover:border-skill/45',
    selected && 'border-skill ring-2 ring-skill/25',
    className,
  );

  if (to !== undefined) {
    return (
      <SmartLink {...rest} ref={ref as Ref<HTMLAnchorElement>} to={to} replace={replace} state={state} onClick={onClick} onKeyDown={onKeyDown} className={classes}>
        {children}
      </SmartLink>
    );
  }

  const Tag: ElementType = as ?? 'div';
  // A clickable card that is not already a native control behaves as a button for keyboard and screen-reader users.
  const actsAsButton = onClick !== undefined && as === undefined;
  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    onKeyDown?.(event);
    if (!actsAsButton || event.defaultPrevented || event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      event.currentTarget.click();
    }
  };
  return (
    <Tag {...rest} ref={ref} onClick={onClick} onKeyDown={handleKeyDown} role={actsAsButton ? (rest.role ?? 'button') : rest.role} tabIndex={actsAsButton ? (rest.tabIndex ?? 0) : rest.tabIndex} className={classes}>
      {children}
    </Tag>
  );
}
