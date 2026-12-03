import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { ArrowLeft, CircleCheck, CircleX, CloudOff, Lightbulb, RotateCw } from 'lucide-react';
import type { To } from 'react-router';
import { cx } from '@/lib/cx';
import { Button } from './Button';
import { renderIcon, type IconProp } from './internal';

/* ------------------------------------------------------------------ Skeleton */

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  /** `block` (default, size it with classes), `text` (lines of copy), `circle` (avatar), `card` (a whole placeholder card). */
  variant?: 'block' | 'text' | 'circle' | 'card';
  /** Number of lines for `text` (the last is shorter). */
  lines?: number;
  width?: CSSProperties['width'];
  height?: CSSProperties['height'];
}

/** Shimmering placeholder shown while content loads. Decorative: put `aria-busy` on the region being loaded. */
export function Skeleton({ variant = 'block', lines = 3, width, height, className, style, ...rest }: SkeletonProps) {
  if (variant === 'text') {
    return (
      <div {...rest} aria-hidden="true" className={cx('space-y-2.5', className)} style={{ width, ...style }}>
        {Array.from({ length: Math.max(1, lines) }, (_, index) => (
          <div key={index} className={cx('skeleton h-3.5', index === lines - 1 && lines > 1 ? 'w-3/5' : 'w-full')} />
        ))}
      </div>
    );
  }
  if (variant === 'card') {
    return (
      <div {...rest} aria-hidden="true" className={cx('rounded-3xl border border-line/70 bg-surface p-5 shadow-card', className)} style={{ width, height, ...style }}>
        <div className="flex items-center gap-3">
          <div className="skeleton size-11 rounded-2xl" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-4 w-2/5" />
            <div className="skeleton h-3 w-1/4" />
          </div>
        </div>
        <div className="mt-5 space-y-2.5">
          <div className="skeleton h-3.5 w-full" />
          <div className="skeleton h-3.5 w-11/12" />
          <div className="skeleton h-3.5 w-3/5" />
        </div>
      </div>
    );
  }
  return <div {...rest} aria-hidden="true" className={cx('skeleton', variant === 'circle' ? 'size-12 rounded-full' : 'h-4 w-full', className)} style={{ width, height, ...style }} />;
}

/* ------------------------------------------------------------------ EmptyState */

export interface EmptyStateProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  /** Illustration (from `@/graphics/art`). Falls back to `icon`. */
  art?: ReactNode;
  icon?: IconProp;
  title: ReactNode;
  /** One or two friendly sentences. */
  body?: ReactNode;
  /** Usually a `<Button>`: the one obvious next step. */
  action?: ReactNode;
  /** Tighter spacing, for use inside cards and lists. */
  compact?: boolean;
  /** Dashed outline around the block. Default true. */
  outlined?: boolean;
}

/** "Nothing here yet" block with one clear next step. */
export function EmptyState({ art, icon, title, body, action, compact = false, outlined = true, className, children, ...rest }: EmptyStateProps) {
  return (
    <div
      {...rest}
      className={cx(
        'flex flex-col items-center text-center',
        compact ? 'gap-2 px-4 py-6' : 'gap-3 px-6 py-10 sm:py-12',
        outlined && 'rounded-3xl border-2 border-dashed border-line-strong/80 bg-surface/50',
        className,
      )}
    >
      {art ? (
        <div aria-hidden="true" className={cx('mb-1 w-full', compact ? 'max-w-24' : 'max-w-40')}>
          {art}
        </div>
      ) : icon ? (
        <span aria-hidden="true" className={cx('relative mb-1 grid place-items-center rounded-full bg-skill-soft text-skill-ink', compact ? 'size-12 [&>svg]:size-6' : 'size-16 [&>svg]:size-8')}>
          <span className="absolute -inset-2 rounded-full border border-skill/20" />
          {renderIcon(icon)}
        </span>
      ) : null}
      <h3 className={cx('font-display [word-spacing:0.06em] font-extrabold text-ink', compact ? 'text-base' : 'text-xl tracking-tight')}>{title}</h3>
      {body !== undefined ? <p className={cx('max-w-sm text-muted', compact ? 'text-sm' : 'text-[0.9375rem] leading-relaxed')}>{body}</p> : null}
      {children}
      {action ? <div className={cx('flex flex-wrap justify-center gap-2', compact ? 'mt-1' : 'mt-2')}>{action}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ ErrorState */

export interface ErrorStateProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title?: ReactNode;
  /** Friendly explanation. */
  message?: ReactNode;
  /** The caught error: its message is shown in small print to help debugging. */
  error?: unknown;
  /** Shows a "Try again" button. */
  onRetry?: () => void;
  retryLabel?: string;
  /** A way out: a route to link to, or `true` for browser back. */
  back?: To | boolean;
  backLabel?: string;
  /** Extra actions after the built-in ones. */
  action?: ReactNode;
  compact?: boolean;
}

function errorDetail(error: unknown): string | null {
  if (error instanceof Error) return error.message || null;
  if (typeof error === 'string') return error || null;
  return null;
}

/** Something failed (missing id, content did not load). Always offers a way forward. */
export function ErrorState({ title = 'Something went wrong', message = 'That did not load. Your progress is safe, so please try again.', error, onRetry, retryLabel = 'Try again', back, backLabel = 'Go back', action, compact = false, className, ...rest }: ErrorStateProps) {
  const detail = errorDetail(error);
  const goBack = () => {
    try {
      window.history.back();
    } catch {
      /* history can be blocked inside a sandboxed frame */
    }
  };
  return (
    <div {...rest} role="alert" className={cx('flex flex-col items-center rounded-3xl border border-bad/25 bg-bad-soft/60 text-center', compact ? 'gap-2 px-4 py-6' : 'gap-3 px-6 py-10', className)}>
      <span aria-hidden="true" className={cx('grid place-items-center rounded-full bg-surface text-bad-ink shadow-card', compact ? 'size-12 [&>svg]:size-6' : 'size-16 [&>svg]:size-8')}>
        <CloudOff />
      </span>
      <h3 className={cx('font-display [word-spacing:0.06em] font-extrabold text-ink', compact ? 'text-base' : 'text-xl tracking-tight')}>{title}</h3>
      <p className={cx('max-w-sm text-muted', compact ? 'text-sm' : 'text-[0.9375rem] leading-relaxed')}>{message}</p>
      {detail ? <p className="max-w-sm break-words rounded-lg bg-surface/70 px-2.5 py-1 font-mono text-xs text-muted">{detail}</p> : null}
      {onRetry || back || action ? (
        <div className={cx('flex flex-wrap justify-center gap-2', compact ? 'mt-1' : 'mt-2')}>
          {onRetry ? (
            <Button variant="primary" size={compact ? 'sm' : 'md'} icon={RotateCw} onClick={onRetry}>
              {retryLabel}
            </Button>
          ) : null}
          {back === true ? (
            <Button variant="outline" size={compact ? 'sm' : 'md'} icon={ArrowLeft} onClick={goBack}>
              {backLabel}
            </Button>
          ) : back ? (
            <Button variant="outline" size={compact ? 'sm' : 'md'} icon={ArrowLeft} to={back}>
              {backLabel}
            </Button>
          ) : null}
          {action}
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ Feedback */

export type FeedbackState = 'correct' | 'wrong' | 'info';

export interface FeedbackProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  state: FeedbackState;
  /** Defaults: "Correct!" / "Not quite". */
  title?: ReactNode;
  /** The explanation, the right answer, a tip. */
  children?: ReactNode;
  /** Usually the "Continue" button. */
  action?: ReactNode;
  icon?: IconProp;
}

const FEEDBACK: Record<FeedbackState, { box: string; bubble: string; title: string; icon: IconProp; label: string | undefined }> = {
  correct: { box: 'border-good/35 bg-good-soft', bubble: 'bg-good-ink text-surface', title: 'text-good-ink', icon: CircleCheck, label: 'Correct!' },
  wrong: { box: 'border-bad/35 bg-bad-soft', bubble: 'bg-bad-ink text-surface', title: 'text-bad-ink', icon: CircleX, label: 'Not quite' },
  info: { box: 'border-info/35 bg-info-soft', bubble: 'bg-info-ink text-surface', title: 'text-info-ink', icon: Lightbulb, label: undefined },
};

/** The banner shown after an answer. Pops in, and is announced politely to screen readers. */
export function Feedback({ state, title, children, action, icon, className, ...rest }: FeedbackProps) {
  const look = FEEDBACK[state];
  const heading = title ?? look.label;
  return (
    <div {...rest} role="status" aria-live="polite" data-state={state} className={cx('animate-pop flex flex-wrap items-start gap-x-3.5 gap-y-3 rounded-2xl border p-4 text-ink', look.box, className)}>
      <span aria-hidden="true" className={cx('grid size-9 shrink-0 place-items-center rounded-full [&>svg]:size-5', look.bubble)}>
        {renderIcon(icon ?? look.icon)}
      </span>
      <div className="min-w-0 flex-1 basis-48">
        {heading !== undefined ? <p className={cx('font-display [word-spacing:0.06em] text-base font-extrabold leading-snug', look.title, children === undefined && 'pt-1.5')}>{heading}</p> : null}
        {children !== undefined ? <div className={cx('text-[0.9375rem] leading-relaxed', heading !== undefined && 'mt-0.5')}>{children}</div> : null}
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2 max-sm:w-full max-sm:[&>*]:flex-1">{action}</div> : null}
    </div>
  );
}
