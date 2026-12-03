import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { GripVertical } from 'lucide-react';
import { Segmented, cx, useIsMobile } from '@/ui';

export type SplitPane = 'left' | 'right';

export interface ExamSplitProps {
  left: ReactNode;
  right: ReactNode;
  leftLabel: string;
  rightLabel: string;
  /** Phone: the pane on show (controlled). Use it to jump to the passage from "Show in text". */
  pane?: SplitPane;
  onPaneChange?: (pane: SplitPane) => void;
  /** Desktop height of the split (any CSS length). Default: the viewport below a header. */
  height?: string;
  /** Starting share of the left pane, 0.3 to 0.7 (default 0.5). */
  initialRatio?: number;
  /** Phone: where the sticky pane switch stops (below an app top bar), any CSS length. Default 0px. */
  stickyTop?: string;
  className?: string;
}

const MIN = 0.28;
const MAX = 0.72;
const clamp = (x: number) => Math.min(MAX, Math.max(MIN, x));

function scrollParent(el: HTMLElement | null): HTMLElement | null {
  for (let node = el?.parentElement ?? null; node; node = node.parentElement) {
    const style = window.getComputedStyle(node);
    if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight) return node;
  }
  return (document.scrollingElement as HTMLElement | null) ?? document.documentElement;
}

/**
 * The computer-delivered exam layout. Desktop: two independently scrolling panes with a draggable divider.
 * Phone: a switch between the two panes that remembers where each one was scrolled to. The left pane is drawn on a
 * surface card in both layouts; the right pane is a quiet tray for cards (QuestionSetView brings its own).
 */
export function ExamSplit({ left, right, leftLabel, rightLabel, pane, onPaneChange, height = 'calc(100dvh - 9rem)', initialRatio = 0.5, stickyTop = '0px', className }: ExamSplitProps) {
  const mobile = useIsMobile();
  const [inner, setInner] = useState<SplitPane>(pane ?? 'left');
  const current = pane ?? inner;
  const [ratio, setRatio] = useState(clamp(initialRatio));
  const boxRef = useRef<HTMLDivElement | null>(null);
  const switchRef = useRef<HTMLDivElement | null>(null);
  const dragging = useRef(false);
  const saved = useRef<Partial<Record<SplitPane, number>>>({});
  const shown = useRef<SplitPane>(current);

  const choose = (next: SplitPane) => {
    if (pane === undefined) setInner(next);
    onPaneChange?.(next);
  };

  // Phone: remember each pane's scroll position as the learner scrolls, and put it back when they switch.
  useEffect(() => {
    if (!mobile) return;
    const scroller = scrollParent(boxRef.current);
    if (!scroller) return;
    const target: HTMLElement | Window = scroller === document.scrollingElement || scroller === document.documentElement ? window : scroller;
    const onScroll = () => {
      saved.current[shown.current] = scroller.scrollTop;
    };
    target.addEventListener('scroll', onScroll, { passive: true });
    return () => target.removeEventListener('scroll', onScroll);
  }, [mobile]);

  useLayoutEffect(() => {
    if (!mobile || shown.current === current) return;
    shown.current = current;
    const scroller = scrollParent(boxRef.current);
    const box = boxRef.current;
    if (!scroller || !box) return;
    const top = box.getBoundingClientRect().top - (scroller === document.scrollingElement ? 0 : scroller.getBoundingClientRect().top) + scroller.scrollTop;
    // First visit: start at the top of the pane, just under the stuck switch (and any app bar above it), rather
    // than mid-way down. Only ever scroll up for this: a learner still above the split stays where they are.
    let stuck = 0;
    try {
      stuck = switchRef.current ? Number.parseFloat(window.getComputedStyle(switchRef.current).top) || 0 : 0;
    } catch {
      stuck = 0;
    }
    const to = saved.current[current] ?? Math.min(scroller.scrollTop, Math.max(0, top - stuck));
    try {
      // Instant: the page's CSS asks for smooth scrolling, which would visibly race through the other pane.
      scroller.scrollTo({ top: to, behavior: 'instant' });
    } catch {
      scroller.scrollTop = to;
    }
  }, [current, mobile]);

  const fromPointer = useCallback((clientX: number) => {
    const rect = boxRef.current?.getBoundingClientRect();
    if (rect && rect.width > 0) setRatio(clamp((clientX - rect.left) / rect.width));
  }, []);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* capture is optional */
    }
    event.preventDefault();
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    // The button was released somewhere we never heard about (capture refused): stop instead of dragging on hover.
    if (event.pointerType === 'mouse' && event.buttons === 0) {
      dragging.current = false;
      return;
    }
    fromPointer(event.clientX);
  };
  const onPointerUp = () => {
    dragging.current = false;
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 0.1 : 0.04;
    let next: number | null = null;
    if (event.key === 'ArrowLeft') next = ratio - step;
    else if (event.key === 'ArrowRight') next = ratio + step;
    else if (event.key === 'Home') next = MIN;
    else if (event.key === 'End') next = MAX;
    else if (event.key === 'Enter') next = 0.5;
    if (next === null) return;
    event.preventDefault();
    setRatio(clamp(next));
  };

  if (mobile) {
    return (
      // --q-sticky-top tells sticky parts inside (the matching option list) to stop just under the switch.
      <div ref={boxRef} className={cx('min-w-0', className)} style={{ '--q-sticky-top': `calc(${stickyTop} + 4.25rem)` } as CSSProperties}>
        <div ref={switchRef} style={{ top: stickyTop }} className="sticky z-20 -mx-4 bg-bg/85 px-4 pb-3 pt-2 backdrop-blur-md sm:-mx-6 sm:px-6">
          <Segmented<SplitPane>
            full
            label="Show"
            value={current}
            onChange={choose}
            options={[
              { value: 'left', label: leftLabel },
              { value: 'right', label: rightLabel },
            ]}
          />
        </div>
        {/* The reading pane gets the same paper card as on desktop; the questions bring their own cards. */}
        <section aria-label={leftLabel} hidden={current !== 'left'} className="min-w-0 rounded-3xl border border-line/70 bg-surface px-5 py-5 shadow-card">
          {left}
        </section>
        <section aria-label={rightLabel} hidden={current !== 'right'} className="min-w-0">
          {right}
        </section>
      </div>
    );
  }

  return (
    <div ref={boxRef} style={{ height }} className={cx('flex min-h-[26rem] min-w-0 overflow-hidden rounded-3xl border border-line/80 bg-surface shadow-card', className)}>
      <section aria-label={leftLabel} tabIndex={0} style={{ width: `${ratio * 100}%` }} className="relative min-w-0 shrink-0 overflow-y-auto overscroll-contain px-6 py-6 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-skill/60 xl:px-10 xl:py-8">
        {left}
      </section>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize the passage and questions"
        aria-valuemin={Math.round(MIN * 100)}
        aria-valuemax={Math.round(MAX * 100)}
        aria-valuenow={Math.round(ratio * 100)}
        aria-valuetext={`${leftLabel} ${Math.round(ratio * 100)}%, ${rightLabel} ${100 - Math.round(ratio * 100)}%`}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={() => setRatio(0.5)}
        onKeyDown={onKeyDown}
        className="group relative z-10 w-0 shrink-0 cursor-col-resize touch-none outline-none"
      >
        <span aria-hidden="true" className="absolute inset-y-0 -left-px w-px bg-line transition-colors group-hover:bg-skill/60 group-focus-visible:bg-skill" />
        <span aria-hidden="true" className="absolute inset-y-0 -left-2 w-4" />
        <span
          aria-hidden="true"
          className="absolute left-0 top-1/2 grid h-12 w-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-line bg-surface text-muted shadow-raised transition-colors group-hover:border-skill/60 group-hover:text-skill-ink group-focus-visible:border-skill group-focus-visible:text-skill-ink"
        >
          <GripVertical className="size-3.5" />
        </span>
      </div>
      <section aria-label={rightLabel} tabIndex={0} className="relative min-w-0 flex-1 overflow-y-auto overscroll-contain bg-surface-2/70 px-4 py-5 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-skill/60 xl:px-6 xl:py-6">
        {right}
      </section>
    </div>
  );
}
