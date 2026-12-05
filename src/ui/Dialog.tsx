import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useDragControls, type PanInfo, type Transition } from 'motion/react';
import { CircleHelp, TriangleAlert, X } from 'lucide-react';
import { useBackHandler } from '@/lib/backStack';
import { cx } from '@/lib/cx';
import { Button, IconButton } from './Button';
import { useIsMobile, useReducedMotion } from './hooks';
import { focusableIn, renderIcon, useLatest, type IconProp } from './internal';
import { skillScopeClass, useSkillScope, type SkillScopeKey } from './skills';

/* ------------------------------------------------------------------ shared dialog behaviour */

/** Open dialogs, top-most last: only the top one reacts to Esc and traps Tab. */
const stack: symbol[] = [];

let scrollLocks = 0;
let savedOverflow = '';
let savedPaddingRight = '';

function lockScroll() {
  if (scrollLocks === 0) {
    const { body, documentElement } = document;
    savedOverflow = body.style.overflow;
    savedPaddingRight = body.style.paddingRight;
    // Compensate for the vanishing scrollbar so the page does not jump sideways.
    const gap = window.innerWidth - documentElement.clientWidth;
    body.style.overflow = 'hidden';
    if (gap > 0) body.style.paddingRight = `${gap}px`;
  }
  scrollLocks += 1;
}

function unlockScroll() {
  scrollLocks = Math.max(0, scrollLocks - 1);
  if (scrollLocks === 0) {
    document.body.style.overflow = savedOverflow;
    document.body.style.paddingRight = savedPaddingRight;
  }
}

interface DialogOptions {
  dismissable: boolean;
  initialFocus?: RefObject<HTMLElement | null>;
}

/**
 * Modal behaviour while `open`: page scroll lock, focus moved in (and restored on close), Tab kept inside the
 * panel, Esc to close. Returns the ref to put on the panel element.
 */
function useDialog(open: boolean, onClose: () => void, options: DialogOptions) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useLatest(onClose);
  const optionsRef = useLatest(options);

  // The phone's Back button acts like Esc: it closes the top dialog when it may be dismissed, and is swallowed
  // otherwise, so a busy dialog never lets Back reach the screen behind it.
  useBackHandler(
    () => {
      if (optionsRef.current.dismissable) closeRef.current();
    },
    open,
    'overlay',
  );

  useEffect(() => {
    if (!open) return undefined;
    const token = Symbol('dialog');
    stack.push(token);
    lockScroll();
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const panel = panelRef.current;
    if (panel) {
      const target = optionsRef.current.initialFocus?.current ?? panel.querySelector<HTMLElement>('[data-autofocus]') ?? panel;
      target.focus({ preventScroll: true });
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (stack[stack.length - 1] !== token) return;
      if (event.key === 'Escape') {
        // A control inside (search box, tooltip) may already have used this Esc.
        if (!event.defaultPrevented && optionsRef.current.dismissable) closeRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const root = panelRef.current;
      if (!root) return;
      const items = focusableIn(root);
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) {
        event.preventDefault();
        root.focus();
        return;
      }
      const current = document.activeElement;
      const outside = !(current instanceof Node) || !root.contains(current);
      if (event.shiftKey && (current === first || current === root || outside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (current === last || outside)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      const index = stack.indexOf(token);
      if (index >= 0) stack.splice(index, 1);
      unlockScroll();
      if (previous && document.contains(previous)) previous.focus({ preventScroll: true });
    };
  }, [open, closeRef, optionsRef]);

  return panelRef;
}

const SCRIM = 'absolute inset-0 bg-[rgb(12_16_36/0.55)] backdrop-blur-[3px]';
const SPRING: Transition = { type: 'spring', stiffness: 420, damping: 34, mass: 0.9 };
const INSTANT: Transition = { duration: 0 };

type IconTone = 'skill' | 'good' | 'warn' | 'bad';
const ICON_TONES: Record<IconTone, string> = {
  skill: 'bg-skill-soft text-skill-ink',
  good: 'bg-good-soft text-good-ink',
  warn: 'bg-warn-soft text-warn-ink',
  bad: 'bg-bad-soft text-bad-ink',
};

interface HeaderProps {
  title?: ReactNode;
  description?: ReactNode;
  icon?: IconProp;
  iconTone: IconTone;
  titleId: string;
  descriptionId: string;
  onClose?: () => void;
}

function DialogHeader({ title, description, icon, iconTone, titleId, descriptionId, onClose }: HeaderProps) {
  if (title === undefined && description === undefined && !icon && !onClose) return null;
  return (
    <div className="flex items-start gap-3.5 px-5 pt-5 sm:px-6 sm:pt-6">
      {icon ? <span className={cx('grid size-11 shrink-0 place-items-center rounded-2xl [&>svg]:size-5.5', ICON_TONES[iconTone])}>{renderIcon(icon)}</span> : null}
      <div className="min-w-0 flex-1 pt-0.5">
        {title !== undefined ? (
          <h2 id={titleId} className="font-display [word-spacing:0.06em] text-xl font-extrabold leading-snug tracking-tight text-ink">
            {title}
          </h2>
        ) : null}
        {description !== undefined ? (
          <p id={descriptionId} className="mt-1 text-[0.9375rem] leading-relaxed text-muted">
            {description}
          </p>
        ) : null}
      </div>
      {onClose ? <IconButton label="Close" icon={X} size="sm" tooltip={false} onClick={onClose} className="-mr-1.5 -mt-1 text-muted hover:text-ink" /> : null}
    </div>
  );
}

const FOOTER = 'flex shrink-0 flex-col-reverse gap-2 border-t border-line bg-surface-2/70 px-5 py-4 sm:flex-row sm:justify-end sm:px-6 [&>*]:w-full sm:[&>*]:w-auto';
/* In a sheet the actions share the full width (one obvious button to reach with a thumb). */
const SHEET_FOOTER = 'flex shrink-0 gap-2 border-t border-line bg-surface-2/70 px-5 py-4 sm:px-6 [&>*]:min-w-0 [&>*]:flex-1';

/* ------------------------------------------------------------------ Modal */

const MODAL_SIZES = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' } as const;

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  /** Icon bubble next to the title. */
  icon?: IconProp;
  iconTone?: IconTone;
  children?: ReactNode;
  /** Action row: buttons stack full-width on phones and sit right-aligned on larger screens. */
  footer?: ReactNode;
  size?: keyof typeof MODAL_SIZES;
  /** Esc and backdrop click close the modal. Default true. */
  dismissable?: boolean;
  hideClose?: boolean;
  /** Element to focus on open. Otherwise the first `[data-autofocus]` inside, else the dialog itself. */
  initialFocus?: RefObject<HTMLElement | null>;
  /** Skill colour inside the modal. Defaults to the page's skill. */
  skill?: SkillScopeKey;
  role?: 'dialog' | 'alertdialog';
  'aria-label'?: string;
  className?: string;
}

/** Centred dialog: portalled, focus-trapped, scroll-locked, animated in and out. */
export function Modal({ open, onClose, title, description, icon, iconTone = 'skill', children, footer, size = 'md', dismissable = true, hideClose = false, initialFocus, skill, role = 'dialog', 'aria-label': ariaLabel, className }: ModalProps) {
  const panelRef = useDialog(open, onClose, { dismissable, initialFocus });
  const reduce = useReducedMotion();
  const inherited = useSkillScope();
  const titleId = useId();
  const descriptionId = useId();
  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div key="modal" className={cx('fixed inset-0 z-[60] grid place-items-center p-4 sm:p-6', skillScopeClass(skill ?? inherited))}>
          <motion.div
            aria-hidden="true"
            data-dialog-scrim=""
            className={SCRIM}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.2 }}
            onClick={dismissable ? onClose : undefined}
          />
          <motion.div
            ref={panelRef}
            role={role}
            aria-modal="true"
            aria-label={ariaLabel}
            aria-labelledby={ariaLabel === undefined && title !== undefined ? titleId : undefined}
            aria-describedby={description !== undefined ? descriptionId : undefined}
            tabIndex={-1}
            className={cx('relative flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-3xl border border-line/70 bg-surface text-ink shadow-pop outline-none', MODAL_SIZES[size], className)}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 28, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.97 }}
            transition={reduce ? INSTANT : SPRING}
          >
            <DialogHeader title={title} description={description} icon={icon} iconTone={iconTone} titleId={titleId} descriptionId={descriptionId} onClose={hideClose ? undefined : onClose} />
            {children !== undefined && children !== null ? <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">{children}</div> : <div className="h-5 shrink-0" />}
            {footer ? <div className={FOOTER}>{footer}</div> : null}
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

/* ------------------------------------------------------------------ Sheet */

const SHEET_WIDTHS = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-xl' } as const;

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  /** `auto`: bottom sheet on phones and tablets, right-hand panel on desktop. */
  side?: 'auto' | 'bottom' | 'right';
  /** Width of the right-hand panel. */
  size?: keyof typeof SHEET_WIDTHS;
  dismissable?: boolean;
  initialFocus?: RefObject<HTMLElement | null>;
  skill?: SkillScopeKey;
  'aria-label'?: string;
  className?: string;
}

/** Secondary surface: slides up from the bottom on phones (drag the handle down to close), in from the right on desktop. */
export function Sheet({ open, onClose, title, description, children, footer, side = 'auto', size = 'md', dismissable = true, initialFocus, skill, 'aria-label': ariaLabel, className }: SheetProps) {
  const panelRef = useDialog(open, onClose, { dismissable, initialFocus });
  const reduce = useReducedMotion();
  const mobile = useIsMobile();
  const inherited = useSkillScope();
  const drag = useDragControls();
  const titleId = useId();
  const descriptionId = useId();
  if (typeof document === 'undefined') return null;

  const bottom = side === 'bottom' || (side === 'auto' && mobile);
  const hidden = bottom ? { y: '100%' } : { x: '100%' };
  const shown = bottom ? { y: 0 } : { x: 0 };
  const onDragEnd = (_event: unknown, info: PanInfo) => {
    if (dismissable && (info.offset.y > 110 || info.velocity.y > 700)) onClose();
  };

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div key="sheet" className={cx('fixed inset-0 z-[60]', skillScopeClass(skill ?? inherited))}>
          <motion.div
            aria-hidden="true"
            data-dialog-scrim=""
            className={SCRIM}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.2 }}
            onClick={dismissable ? onClose : undefined}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            aria-labelledby={ariaLabel === undefined && title !== undefined ? titleId : undefined}
            aria-describedby={description !== undefined ? descriptionId : undefined}
            tabIndex={-1}
            data-side={bottom ? 'bottom' : 'right'}
            className={cx(
              'absolute flex flex-col overflow-hidden border-line/70 bg-surface text-ink shadow-pop outline-none',
              bottom ? 'inset-x-0 bottom-0 max-h-[90dvh] rounded-t-[2rem] border-t' : cx('inset-y-0 right-0 w-full rounded-l-3xl border-l', SHEET_WIDTHS[size]),
              className,
            )}
            initial={reduce ? { opacity: 0 } : hidden}
            animate={reduce ? { opacity: 1 } : shown}
            exit={reduce ? { opacity: 0 } : hidden}
            transition={reduce ? INSTANT : SPRING}
            drag={bottom ? 'y' : false}
            dragControls={drag}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={onDragEnd}
          >
            {bottom ? (
              <div className="flex shrink-0 cursor-grab touch-none justify-center pb-1 pt-3 active:cursor-grabbing" onPointerDown={(event) => drag.start(event)}>
                <span aria-hidden="true" className="h-1.5 w-11 rounded-full bg-line-strong" />
              </div>
            ) : null}
            <DialogHeader title={title} description={description} iconTone="skill" titleId={titleId} descriptionId={descriptionId} onClose={onClose} />
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">{children}</div>
            {footer ? <div className={cx(SHEET_FOOTER, bottom && 'pb-[max(1rem,var(--sa-bottom))]')}>{footer}</div> : bottom ? <div className="pb-safe shrink-0" /> : null}
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

/* ------------------------------------------------------------------ ConfirmDialog */

export interface ConfirmOptions {
  title: ReactNode;
  /** Supporting sentence under the title. */
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** `danger` for destructive actions (red confirm button, Cancel focused first). */
  tone?: 'brand' | 'skill' | 'danger';
  icon?: IconProp;
  skill?: SkillScopeKey;
}

export interface ConfirmDialogProps extends ConfirmOptions {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  /** Spinner on the confirm button while the action runs. */
  busy?: boolean;
}

/** Yes or no question in a small modal. For one-liners use `useConfirm()` instead. */
export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', tone = 'brand', icon, skill, onConfirm, onCancel, busy = false }: ConfirmDialogProps) {
  const danger = tone === 'danger';
  return (
    <Modal
      open={open}
      onClose={onCancel}
      role="alertdialog"
      size="sm"
      hideClose
      skill={skill}
      title={title}
      description={message}
      icon={icon ?? (danger ? TriangleAlert : CircleHelp)}
      iconTone={danger ? 'bad' : 'skill'}
      footer={
        <>
          <Button variant="outline" onClick={onCancel} data-autofocus={danger ? '' : undefined}>
            {cancelLabel}
          </Button>
          <Button variant={danger ? 'danger' : tone === 'skill' ? 'skill' : 'primary'} onClick={onConfirm} loading={busy} data-autofocus={danger ? undefined : ''}>
            {confirmLabel}
          </Button>
        </>
      }
    />
  );
}
