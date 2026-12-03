import { cloneElement, isValidElement, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cx } from '@/lib/cx';
import { clamp } from './internal';

export type TooltipSide = 'top' | 'bottom' | 'left' | 'right';

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const GAP = 8;
const EDGE = 8;

/** Where to put a tooltip of `tip` size next to `anchor` (viewport coordinates). Flips when the preferred side has no room. */
export function placeTooltip(anchor: Box, tip: { width: number; height: number }, side: TooltipSide, viewport: { width: number; height: number }): { left: number; top: number; side: TooltipSide } {
  const room: Record<TooltipSide, number> = {
    top: anchor.top,
    bottom: viewport.height - (anchor.top + anchor.height),
    left: anchor.left,
    right: viewport.width - (anchor.left + anchor.width),
  };
  const opposite: Record<TooltipSide, TooltipSide> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
  const vertical = side === 'top' || side === 'bottom';
  const needed = (vertical ? tip.height : tip.width) + GAP + EDGE;
  const resolved = room[side] < needed && room[opposite[side]] > room[side] ? opposite[side] : side;

  let left: number;
  let top: number;
  if (resolved === 'top' || resolved === 'bottom') {
    left = anchor.left + anchor.width / 2 - tip.width / 2;
    top = resolved === 'top' ? anchor.top - tip.height - GAP : anchor.top + anchor.height + GAP;
  } else {
    top = anchor.top + anchor.height / 2 - tip.height / 2;
    left = resolved === 'left' ? anchor.left - tip.width - GAP : anchor.left + anchor.width + GAP;
  }
  return {
    left: Math.round(clamp(left, EDGE, Math.max(EDGE, viewport.width - tip.width - EDGE))),
    top: Math.round(clamp(top, EDGE, Math.max(EDGE, viewport.height - tip.height - EDGE))),
    side: resolved,
  };
}

export interface TooltipProps {
  /** Tooltip text. Nothing is shown when empty. */
  content: ReactNode;
  children: ReactNode;
  side?: TooltipSide;
  /** Hover delay in ms (keyboard focus shows it at once). */
  delay?: number;
  disabled?: boolean;
  /** Link the tooltip to the child with `aria-describedby` (off when the child already carries the same label). */
  describe?: boolean;
  className?: string;
}

/**
 * Hover and keyboard-focus hint. The bubble is portalled and fixed-positioned, so showing it never shifts layout.
 * The wrapper is `display: contents`: it adds no box, so the child lays out exactly as it would on its own.
 */
export function Tooltip({ content, children, side = 'top', delay = 350, disabled = false, describe = true, className }: TooltipProps) {
  const id = useId();
  const anchorRef = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  const active = !disabled && content !== null && content !== undefined && content !== '' && content !== false;

  const clear = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  const hide = useCallback(() => {
    clear();
    setOpen(false);
    setPlace(null);
  }, [clear]);
  const show = useCallback(
    (wait: number) => {
      clear();
      if (!active) return;
      if (wait <= 0) setOpen(true);
      else timer.current = setTimeout(() => setOpen(true), wait);
    },
    [active, clear],
  );

  useEffect(() => clear, [clear]);

  useLayoutEffect(() => {
    if (!open) return undefined;
    const anchor = anchorRef.current;
    const tip = tipRef.current;
    if (!anchor || !tip) return undefined;
    const rect = (anchor.firstElementChild ?? anchor).getBoundingClientRect();
    // offsetWidth/Height ignore the pop-in transform, so the measurement is stable.
    const next = placeTooltip(rect, { width: tip.offsetWidth, height: tip.offsetHeight }, side, { width: window.innerWidth, height: window.innerHeight });
    setPlace({ left: next.left, top: next.top });
    // Capture phase, so this runs before a surrounding Modal's listener: the first Esc only closes the tooltip
    // (marked handled with preventDefault, which dialogs respect), the next one closes the dialog.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      hide();
    };
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    document.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open, side, hide, content]);

  const child =
    describe && open && isValidElement(children) ? cloneElement(children as ReactElement<{ 'aria-describedby'?: string }>, { 'aria-describedby': id }) : children;

  return (
    <>
      <span
        ref={anchorRef}
        className="contents"
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse') show(delay);
        }}
        onPointerLeave={hide}
        onPointerDown={hide}
        onFocus={(event) => {
          let keyboard = true;
          try {
            keyboard = event.target.matches(':focus-visible');
          } catch {
            /* older engines: treat every focus as keyboard focus */
          }
          if (keyboard) show(0);
        }}
        onBlur={hide}
      >
        {child}
      </span>
      {open && active && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={tipRef}
              id={id}
              role="tooltip"
              style={{ left: place?.left ?? 0, top: place?.top ?? 0, visibility: place ? 'visible' : 'hidden' }}
              className={cx(
                'pointer-events-none fixed z-[90] max-w-64 rounded-xl bg-ink px-2.5 py-1.5 text-center text-xs font-semibold leading-snug text-surface shadow-raised',
                place && 'animate-pop',
                className,
              )}
            >
              {content}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
