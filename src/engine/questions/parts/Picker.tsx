import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Eraser } from 'lucide-react';
import type { QOption, QuestionItem } from '@/content';
import { useBackHandler } from '@/lib/backStack';
import { Button, Sheet, cx, skillScopeClass, useIsMobile, useSkillScope } from '@/ui';
import { useQuestions } from '../context';
import { normalizeChoice } from '../kinds';
import { OptionList } from './OptionList';
import { ReviewMark } from './QNumber';

export interface PickerProps {
  item: QuestionItem;
  options: readonly QOption[];
  /** Heading of the list ("List of Headings", "Word bank", "Map positions"). */
  title: string;
  /** Shown under the title in the phone sheet: the statement being matched. */
  prompt?: string;
  usedBy?: Readonly<Record<string, number>>;
  /** block: a full-width row control; inline: a gap inside running text; letter: a square letter tile (maps). */
  variant: 'block' | 'inline' | 'letter';
  placeholder?: string;
  describedBy?: string;
  /** Replaces the default `setAnswer(item.n, key)`, e.g. to move an option that may only be used once. */
  onPick?: (key: string) => void;
}

function place(trigger: DOMRect, wide: boolean): CSSProperties {
  const margin = 12;
  const gap = 6;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(Math.max(trigger.width, wide ? 340 : 248), 460, vw - margin * 2);
  const left = Math.min(Math.max(trigger.left, margin), vw - margin - width);
  const below = vh - trigger.bottom - margin;
  const above = trigger.top - margin;
  const down = below >= 260 || below >= above;
  const maxHeight = Math.max(160, (down ? below : above) - gap);
  return down ? { left, width, top: trigger.bottom + gap, maxHeight } : { left, width, bottom: vh - trigger.top + gap, maxHeight };
}

/** Compact control that opens the option list: an anchored popover on desktop, a bottom sheet on phones. */
export function Picker({ item, options, title, prompt, usedBy, variant, placeholder = 'Choose', describedBy, onPick }: PickerProps) {
  const { answers, setAnswer, locked, mode, result, offset, active, activate, register } = useQuestions();
  const [open, setOpen] = useState(false);
  const mobile = useIsMobile();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const titleId = useId();
  const value = answers[item.n] ?? '';
  const chosen = options.find((o) => normalizeChoice(o.key) === normalizeChoice(value));
  const entry = mode === 'review' ? result?.items[item.n] : undefined;
  const display = item.n + offset;

  const setTrigger = useCallback(
    (el: HTMLButtonElement | null) => {
      triggerRef.current = el;
      return el && variant === 'inline' ? register(item.n, el) : undefined;
    },
    [register, item.n, variant],
  );

  const close = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);
  const pick = (key: string) => {
    if (onPick) onPick(key);
    else setAnswer(item.n, key);
    close();
  };

  const list = (roomy: boolean) => (
    <>
      <OptionList options={options} value={value} onPick={pick} usedBy={usedBy} labelledBy={titleId} grid={variant === 'letter'} roomy={roomy} autofocus={roomy} />
      {value ? (
        <div className="mt-2 border-t border-line pt-2">
          <Button size="sm" variant="ghost" icon={Eraser} onClick={() => pick('')}>
            Clear answer
          </Button>
        </div>
      ) : null}
    </>
  );

  const tone = entry ? (entry.ok ? 'border-good/70 bg-good-soft' : 'border-bad/70 bg-bad-soft') : chosen ? 'border-skill/55 bg-surface' : 'border-dashed border-line-strong bg-surface-2';
  const ring = active === item.n && !entry ? 'border-skill/80 shadow-[0_0_0_4px_color-mix(in_oklab,var(--skill)_16%,transparent)]' : '';

  let face: ReactNode;
  if (variant === 'letter') {
    face = <span className={cx('font-display text-lg font-extrabold', chosen ? 'text-ink' : 'text-muted')}>{chosen ? chosen.key : '?'}</span>;
  } else if (variant === 'inline') {
    face = (
      <>
        <span aria-hidden="true" className={cx('inline-grid h-6 min-w-6 place-items-center rounded-md px-1 font-display text-xs font-extrabold tabular', entry ? (entry.ok ? 'bg-good-ink text-surface' : 'bg-bad-ink text-surface') : 'bg-surface-3 text-muted')}>
          {display}
        </span>
        <span className={cx('min-w-[5ch] truncate text-base font-medium', chosen ? 'text-ink' : 'text-faint')}>{chosen ? chosen.text || chosen.key : ' '}</span>
      </>
    );
  } else {
    face = chosen ? (
      <span className="flex min-w-0 flex-1 items-start gap-2.5 text-left">
        <span className="mt-px inline-grid h-6 min-w-6 shrink-0 place-items-center rounded-md bg-skill-ink px-1 font-display text-[0.8125rem] font-extrabold text-surface">{chosen.key}</span>
        <span className="line-clamp-2 min-w-0 text-[0.9375rem] leading-snug text-ink">{chosen.text}</span>
      </span>
    ) : (
      <span className="flex-1 text-left text-[0.9375rem] font-medium text-muted">{placeholder}</span>
    );
  }

  return (
    <>
      <button
        ref={setTrigger}
        type="button"
        data-focus-target=""
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Question ${display}: ${chosen ? `${chosen.key}${chosen.text ? `, ${chosen.text}` : ''}` : 'no answer yet'}${locked ? '' : '. Choose an option'}`}
        aria-describedby={describedBy}
        onFocus={() => activate(item.n)}
        onClick={() => {
          activate(item.n);
          if (!locked) setOpen((v) => !v);
        }}
        onKeyDown={(event) => {
          if (!locked && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className={cx(
          'relative inline-flex items-center border-2 transition-[border-color,background-color,box-shadow] duration-150',
          !locked && 'hover:border-skill/70',
          locked && 'cursor-default',
          variant === 'block' && 'min-h-11 w-full gap-2 rounded-xl px-3 py-2',
          variant === 'inline' && 'mx-0.5 h-[2.125rem] max-w-full gap-1 rounded-xl pl-1.5 pr-1 align-middle',
          variant === 'letter' && 'size-11 justify-center rounded-xl',
          tone,
          ring,
        )}
      >
        {face}
        {entry ? (
          <ReviewMark ok={entry.ok} size="sm" className={variant === 'letter' ? 'absolute -right-2 -top-2' : 'ml-1'} />
        ) : variant !== 'letter' ? (
          <ChevronDown aria-hidden="true" className={cx('size-4 shrink-0 text-muted transition-transform duration-150', open && 'rotate-180')} />
        ) : null}
      </button>
      {open && mobile ? (
        <Sheet open onClose={() => close()} title={<span id={titleId}>{`Question ${display}`}</span>} description={prompt ?? title}>
          {list(true)}
        </Sheet>
      ) : null}
      {open && !mobile ? (
        <Popover anchor={triggerRef} onClose={close} wide={variant === 'block'}>
          <p id={titleId} className="px-3 pb-1.5 pt-1 text-xs font-bold uppercase tracking-wide text-muted">
            {title}
          </p>
          {list(false)}
        </Popover>
      ) : null}
    </>
  );
}

function Popover({ anchor, onClose, wide, children }: { anchor: RefObject<HTMLButtonElement | null>; onClose: (refocus?: boolean) => void; wide: boolean; children: ReactNode }) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [style, setStyle] = useState<CSSProperties>({ visibility: 'hidden' });
  const scope = skillScopeClass(useSkillScope());
  // The phone's Back button closes the list first, like Esc.
  useBackHandler(() => onClose(), true, 'overlay');

  useLayoutEffect(() => {
    const update = () => {
      const rect = anchor.current?.getBoundingClientRect();
      if (rect) setStyle(place(rect, wide));
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [anchor, wide]);

  useEffect(() => {
    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>('[role="option"][aria-selected="true"]') ?? panel?.querySelector<HTMLElement>('[role="option"]');
    first?.focus();
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && (panel?.contains(target) || anchor.current?.contains(target))) return;
      onClose(false);
    };
    // Escape closes from anywhere (focus may still be on the trigger); preventDefault tells kit dialogs it is claimed.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      onClose();
    };
    document.addEventListener('pointerdown', onPointer, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer, true);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [anchor, onClose]);

  if (typeof document === 'undefined') return null;
  return createPortal(
    <div
      ref={panelRef}
      style={{ position: 'fixed', ...style }}
      onKeyDown={(event) => {
        if (event.key === 'Tab') {
          event.preventDefault();
          onClose();
        }
      }}
      className={cx('q-pop z-[70] flex flex-col overflow-y-auto overscroll-contain rounded-2xl border border-line bg-surface p-2 text-ink shadow-pop', scope)}
    >
      {children}
    </div>,
    document.body,
  );
}
