import { isValidElement, type ElementType, type HTMLAttributes, type ReactNode } from 'react';
import { ArrowLeft, ChevronRight, Minus, TrendingDown, TrendingUp } from 'lucide-react';
import type { To } from 'react-router';
import { cx } from '@/lib/cx';
import { useDocumentTitle } from './hooks';
import { renderIcon, SmartLink, type IconProp } from './internal';
import { skillScopeClass, SkillScopeProvider, useSkillScope, type SkillScopeKey } from './skills';

/* ------------------------------------------------------------------ Page */

const PAGE_WIDTHS = { narrow: 'max-w-3xl', default: 'max-w-[70rem]', wide: 'max-w-[90rem]' } as const;

export interface PageProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** Colours the whole screen (and its modals, sheets) with one skill. */
  skill?: SkillScopeKey;
  /** `narrow` 768px for reading and forms, `default` 1120px, `wide` 1440px for split-pane work screens. */
  width?: keyof typeof PAGE_WIDTHS;
  /** Sets the browser tab title to "<title> · Cloud Nine IELTS". */
  title?: string;
  as?: ElementType;
  children?: ReactNode;
}

/** Screen container: skill scope, max width, responsive padding, and room at the bottom for the mobile tab bar. */
export function Page({ skill, width = 'default', title, as: Tag = 'div', className, children, ...rest }: PageProps) {
  useDocumentTitle(title);
  const inherited = useSkillScope();
  return (
    <SkillScopeProvider value={skill ?? inherited}>
      <Tag {...rest} data-skill={skill} className={cx('mx-auto w-full px-4 pb-28 pt-5 sm:px-6 sm:pt-8 lg:px-10 lg:pb-12', PAGE_WIDTHS[width], skillScopeClass(skill), className)}>
        {children}
      </Tag>
    </SkillScopeProvider>
  );
}

/* ------------------------------------------------------------------ PageHeader */

export interface PageHeaderProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Small chip above the title, e.g. the skill name or "Part 2". */
  eyebrow?: ReactNode;
  eyebrowIcon?: IconProp;
  /** Back affordance: a route to link to, `true` for browser back, or your own handler. */
  back?: To | boolean | (() => void);
  backLabel?: string;
  /** Buttons on the right (they wrap under the title on narrow screens). */
  actions?: ReactNode;
  /** Illustration on the right. */
  art?: ReactNode;
}

const BACK_CLASS =
  "relative -ml-2 mb-2 inline-flex h-9 items-center gap-1.5 rounded-full pl-2.5 pr-3.5 font-display [word-spacing:0.06em] text-sm font-bold text-muted transition-colors hover:bg-surface-3 hover:text-ink before:absolute before:inset-x-0 before:-inset-y-1 before:content-['']";

function BackControl({ back, label }: { back: To | true | (() => void); label: string }) {
  const content = (
    <>
      <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={2.5} />
      {label}
    </>
  );
  if (back === true || typeof back === 'function') {
    const onClick =
      typeof back === 'function'
        ? back
        : () => {
            try {
              window.history.back();
            } catch {
              /* history can be blocked inside a sandboxed frame */
            }
          };
    return (
      <button type="button" onClick={onClick} className={BACK_CLASS}>
        {content}
      </button>
    );
  }
  return (
    <SmartLink to={back} className={BACK_CLASS}>
      {content}
    </SmartLink>
  );
}

/** Title block for a screen: back link, eyebrow chip, h1, subtitle, actions and optional art. */
export function PageHeader({ title, subtitle, eyebrow, eyebrowIcon, back, backLabel = 'Back', actions, art, className, ...rest }: PageHeaderProps) {
  return (
    <header {...rest} className={cx('mb-6 sm:mb-8', className)}>
      {back ? <BackControl back={back} label={backLabel} /> : null}
      <div className="flow-root sm:flex sm:items-start sm:gap-6">
        {art ? (
          // Phones: the art floats top-right, so the title wraps beside it and the subtitle gets the full width below
          // instead of being squeezed into a narrow column. From `sm` up it is a normal column on the right.
          <div aria-hidden="true" className="float-right mb-2 ml-3 w-20 sm:order-last sm:float-none sm:m-0 sm:w-36 sm:shrink-0 lg:w-44">
            {art}
          </div>
        ) : null}
        <div className="min-w-0 sm:flex sm:flex-1 sm:flex-wrap sm:items-start sm:gap-x-6 sm:gap-y-4">
          <div className="min-w-0 sm:flex-1 sm:basis-64">
            {eyebrow !== undefined ? (
              <p className="mb-2.5 inline-flex h-7 items-center gap-1.5 rounded-full bg-skill-soft px-3 text-[0.8125rem] font-bold text-skill-ink">
                {eyebrowIcon ? <span className="inline-flex [&>svg]:size-3.5">{renderIcon(eyebrowIcon)}</span> : null}
                {eyebrow}
              </p>
            ) : null}
            <h1 className="text-pretty font-display [word-spacing:0.06em] text-[1.75rem] font-extrabold leading-[1.15] tracking-tight text-ink sm:text-balance sm:text-4xl">{title}</h1>
            {subtitle !== undefined ? <p className="mt-2 max-w-2xl text-pretty text-base leading-relaxed text-muted sm:text-lg">{subtitle}</p> : null}
          </div>
          {actions ? <div className="mt-4 flex flex-wrap items-center gap-2 max-sm:clear-right sm:mt-0 sm:pt-1">{actions}</div> : null}
        </div>
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ SectionTitle */

export interface SectionAction {
  label: string;
  to?: To;
  onClick?: () => void;
}

export interface SectionTitleProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: IconProp;
  /** Small count after the title. */
  count?: number;
  /** "See all" style link: `{ label, to }` (or `onClick`), or any node. */
  action?: ReactNode | SectionAction;
  /** Heading level. Default `h2`. */
  as?: 'h2' | 'h3';
}

function isSectionAction(value: unknown): value is SectionAction {
  return typeof value === 'object' && value !== null && !isValidElement(value) && 'label' in value && typeof value.label === 'string';
}

const ACTION_CLASS =
  "group/action relative inline-flex shrink-0 items-center gap-0.5 rounded-full font-display [word-spacing:0.06em] text-sm font-bold text-skill-ink hover:underline hover:underline-offset-4 before:absolute before:-inset-x-2 before:-inset-y-3 before:content-['']";

/** Heading for a block of content inside a page, with an optional "see all" link. */
export function SectionTitle({ title, subtitle, icon, count, action, as: Heading = 'h2', className, ...rest }: SectionTitleProps) {
  let actionNode: ReactNode = null;
  if (isSectionAction(action)) {
    const inner = (
      <>
        {action.label}
        <ChevronRight aria-hidden="true" className="size-4 transition-transform duration-150 group-hover/action:translate-x-0.5" strokeWidth={2.5} />
      </>
    );
    actionNode =
      action.to !== undefined ? (
        <SmartLink to={action.to} onClick={action.onClick} className={ACTION_CLASS}>
          {inner}
        </SmartLink>
      ) : (
        <button type="button" onClick={action.onClick} className={ACTION_CLASS}>
          {inner}
        </button>
      );
  } else if (action !== undefined) {
    actionNode = action;
  }
  return (
    <div {...rest} className={cx('mb-3 flex items-baseline justify-between gap-4 sm:mb-4', className)}>
      <div className="min-w-0">
        <Heading className={cx('flex items-center gap-2 font-display [word-spacing:0.06em] font-extrabold tracking-tight text-ink', Heading === 'h2' ? 'text-xl sm:text-[1.375rem]' : 'text-lg')}>
          {icon ? <span className="inline-flex text-skill [&>svg]:size-5">{renderIcon(icon)}</span> : null}
          <span className="min-w-0">{title}</span>
          {count !== undefined ? <span className="tabular rounded-full bg-surface-3 px-2 py-0.5 font-sans text-xs font-bold text-muted">{count}</span> : null}
        </Heading>
        {subtitle !== undefined ? <p className="mt-0.5 text-[0.9375rem] text-muted">{subtitle}</p> : null}
      </div>
      {actionNode}
    </div>
  );
}

/* ------------------------------------------------------------------ Stat */

export type StatTone = 'skill' | 'brand' | 'good' | 'warn' | 'bad' | 'info' | 'gold' | 'flame' | 'neutral';

const STAT_TONES: Record<StatTone, string> = {
  skill: 'bg-skill-soft text-skill-ink',
  brand: 'bg-brand-soft text-brand-ink',
  good: 'bg-good-soft text-good-ink',
  warn: 'bg-warn-soft text-warn-ink',
  bad: 'bg-bad-soft text-bad-ink',
  info: 'bg-info-soft text-info-ink',
  gold: 'bg-[color-mix(in_oklab,var(--gold)_24%,var(--surface))] text-warn-ink',
  flame: 'bg-[color-mix(in_oklab,var(--flame)_20%,var(--surface))] text-[color-mix(in_oklab,var(--flame)_68%,var(--ink))]',
  neutral: 'bg-surface-3 text-muted',
};

export interface StatProps extends HTMLAttributes<HTMLDivElement> {
  icon?: IconProp;
  label: ReactNode;
  value: ReactNode;
  /** Small unit after the value ("min", "%", "/ 40"). */
  unit?: ReactNode;
  /** Change since last time. A number gets a sign and an arrow; a string is shown as written. */
  delta?: number | string;
  /** Force the delta colour (by default up is good, down is bad). */
  deltaTone?: 'good' | 'bad' | 'neutral';
  /** Small print under the label. */
  hint?: ReactNode;
  /** Colour of the icon bubble. */
  tone?: StatTone;
  /** `stack`: icon above the number. `row`: icon beside it (compact). */
  layout?: 'stack' | 'row';
  /** Drop the card chrome (when it sits inside another card). */
  bare?: boolean;
}

function deltaDirection(delta: number | string): 'up' | 'down' | 'flat' {
  if (typeof delta === 'number') return delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat';
  const text = delta.trim();
  if (text.startsWith('-') || text.startsWith('−')) return 'down';
  if (text.startsWith('+')) return 'up';
  return 'flat';
}

/** One headline number with its label, icon and optional change. */
export function Stat({ icon, label, value, unit, delta, deltaTone, hint, tone = 'skill', layout = 'stack', bare = false, className, ...rest }: StatProps) {
  const direction = delta === undefined ? 'flat' : deltaDirection(delta);
  const resolvedTone = deltaTone ?? (direction === 'up' ? 'good' : direction === 'down' ? 'bad' : 'neutral');
  const DeltaIcon = direction === 'up' ? TrendingUp : direction === 'down' ? TrendingDown : Minus;
  const deltaText = typeof delta === 'number' ? `${delta > 0 ? '+' : delta < 0 ? '−' : ''}${Math.abs(delta)}` : delta;
  const row = layout === 'row';
  return (
    <div {...rest} className={cx(!bare && 'rounded-3xl border border-line/70 bg-surface p-4 shadow-card sm:p-5', row ? 'flex items-center gap-3.5' : 'flex flex-col', className)}>
      <div className={cx('flex items-start justify-between gap-2', row && 'contents')}>
        {icon ? <span className={cx('grid size-11 shrink-0 place-items-center rounded-2xl [&>svg]:size-5.5', STAT_TONES[tone])}>{renderIcon(icon)}</span> : null}
        {delta !== undefined && !row ? (
          <span
            className={cx(
              'tabular inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs font-bold',
              resolvedTone === 'good' ? 'bg-good-soft text-good-ink' : resolvedTone === 'bad' ? 'bg-bad-soft text-bad-ink' : 'bg-surface-3 text-muted',
            )}
          >
            <DeltaIcon aria-hidden="true" className="size-3.5" strokeWidth={2.5} />
            {deltaText}
          </span>
        ) : null}
      </div>
      <div className={cx('min-w-0', row ? 'flex-1' : icon ? 'mt-3' : '')}>
        <p className="tabular flex items-baseline gap-1 font-display [word-spacing:0.06em] text-[1.625rem] font-extrabold leading-none tracking-tight text-ink">
          <span className="truncate">{value}</span>
          {/* A percent sign hugs its number ("74%"); word units keep a small gap ("20 min"). */}
          {unit !== undefined ? <span className={cx('text-sm font-bold text-muted', typeof unit === 'string' && unit.startsWith('%') && '-ml-1')}>{unit}</span> : null}
        </p>
        <p className="mt-1.5 text-sm font-medium leading-snug text-muted">{label}</p>
        {hint !== undefined ? <p className="mt-0.5 text-xs text-faint">{hint}</p> : null}
      </div>
      {delta !== undefined && row ? (
        <span
          className={cx(
            'tabular inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2 text-xs font-bold',
            resolvedTone === 'good' ? 'bg-good-soft text-good-ink' : resolvedTone === 'bad' ? 'bg-bad-soft text-bad-ink' : 'bg-surface-3 text-muted',
          )}
        >
          <DeltaIcon aria-hidden="true" className="size-3.5" strokeWidth={2.5} />
          {deltaText}
        </span>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ Divider, Kbd */

export interface DividerProps extends HTMLAttributes<HTMLElement> {
  /** Text in the middle of the line ("or", a date). */
  label?: ReactNode;
  vertical?: boolean;
}

export function Divider({ label, vertical = false, className, ...rest }: DividerProps) {
  if (vertical) return <span {...rest} role="separator" aria-orientation="vertical" className={cx('inline-block w-px self-stretch bg-line', className)} />;
  if (label === undefined) return <hr {...rest} className={cx('border-0 border-t border-line', className)} />;
  return (
    <div {...rest} role="separator" className={cx('flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-faint', className)}>
      <span aria-hidden="true" className="h-px flex-1 bg-line" />
      {label}
      <span aria-hidden="true" className="h-px flex-1 bg-line" />
    </div>
  );
}

/** A keyboard key, for shortcut hints. */
export function Kbd({ className, children, ...rest }: HTMLAttributes<HTMLElement>) {
  return (
    <kbd
      {...rest}
      className={cx(
        'inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-b-2 border-line-strong bg-surface-2 px-1.5 font-sans text-xs font-semibold text-muted',
        className,
      )}
    >
      {children}
    </kbd>
  );
}
