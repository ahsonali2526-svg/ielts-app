import { useEffect, useReducer, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { Sparkles, StreakFlame, XpGem } from '@/graphics/art';
import { haptic, play, type SoundName } from '@/lib/sound';
import { useCelebration, useProfile, type CelebrationEvent } from '@/store';
import { cx, IconButton, toast, useReducedMotion } from '@/ui';
import { burst, clearConfetti } from './confetti';
import { CelebrationModal } from './CelebrationModal';
import { celebrationReducer, initialQueue, releasableToasts, visibleModal } from './queue';

/** How long the XP chip floats (restarted when more XP merges in). */
const CHIP_MS = 1700;
/** Breathing room between two modals, so the second clearly arrives as a new moment. */
const MODAL_GAP_MS = 320;

const text = (value: unknown, fallback = ''): string => (typeof value === 'string' && value ? value : fallback);
const num = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : 0);

function ToastCard({ art, title, message, trailing, onDismiss }: { art: ReactNode; title: string; message?: string; trailing?: ReactNode; onDismiss: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line/70 bg-surface p-2.5 pr-2 text-ink shadow-raised">
      <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-xl bg-surface-2">
        {art}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-display text-[0.9375rem] font-extrabold leading-snug">{title}</p>
        {message ? <p className="mt-0.5 text-sm leading-snug text-muted">{message}</p> : null}
      </div>
      {trailing}
      <IconButton label="Dismiss" icon={X} size="sm" tooltip={false} onClick={onDismiss} className="text-faint hover:text-ink" />
    </div>
  );
}

function showToast(event: CelebrationEvent) {
  const title = text(event.title, 'Nice work');
  const message = text(event.message) || undefined;
  if (event.type === 'streak') {
    toast.custom(({ dismiss }) => <ToastCard art={<StreakFlame days={num(event.days)} active size={42} />} title={title} message={message} onDismiss={dismiss} />, { duration: 5500 });
  } else if (event.type === 'xp') {
    toast.custom(
      ({ dismiss }) => (
        <ToastCard
          art={<XpGem size={30} />}
          title={title}
          message={message}
          trailing={<span className="shrink-0 rounded-full bg-brand-soft px-2.5 py-1 font-display text-sm font-extrabold tabular text-brand-ink">+{num(event.amount)} XP</span>}
          onDismiss={dismiss}
        />
      ),
      { duration: 5000 },
    );
  } else {
    toast.custom(({ dismiss }) => <ToastCard art={<Sparkles size={34} />} title={title} message={message} onDismiss={dismiss} />, { duration: 4500 });
  }
}

const MODAL_SOUND: Partial<Record<string, SoundName>> = { level: 'levelup', badge: 'complete', goal: 'complete' };

/** The floating "+XP" chip: above the phone tab bar, top centre on desktop. */
function XpChipView({ amount, pulseKey, reduce, inset }: { amount: number | null; pulseKey: number; reduce: boolean; inset?: string }) {
  return (
    <div className={cx('pointer-events-none fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-[75] flex justify-center lg:bottom-auto lg:top-6', inset)}>
      <AnimatePresence>
        {amount !== null ? (
          <motion.div
            key="xp-chip"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -22, transition: { duration: 0.35 } }}
            transition={reduce ? { duration: 0.15 } : { type: 'spring', stiffness: 420, damping: 26 }}
          >
            <motion.div
              key={pulseKey}
              initial={reduce ? false : { scale: 1.14 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 500, damping: 18 }}
              className="flex items-center gap-2 rounded-full border border-brand/25 bg-surface py-1.5 pl-1.5 pr-4 shadow-glow"
            >
              <XpGem size={30} />
              <span className="font-display text-lg font-extrabold tabular text-brand-ink">+{amount} XP</span>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/**
 * Listens to the celebrate bus and shows each moment in turn: the +XP chip, then level up / badge / daily goal
 * cards one at a time, then streak, quest and perfect-score toasts. Sounds play as each one appears; confetti
 * only when motion is allowed. Mounted once by the shell.
 */
export function CelebrationLayer({ inset }: { /** Classes that centre the XP chip over the content column (the sidebar's width). */ inset?: string }) {
  const [state, dispatch] = useReducer(celebrationReducer, initialQueue);
  const reduce = useReducedMotion();
  const [gap, setGap] = useState(false);
  const [lastShown, setLastShown] = useState<CelebrationEvent | null>(null);

  useCelebration((event) => dispatch({ type: 'push', event }));

  // The chip fades after a moment; more XP restarts the clock.
  const chipKey = state.chip?.key;
  useEffect(() => {
    if (chipKey === undefined) return undefined;
    play('tick');
    const timer = window.setTimeout(() => dispatch({ type: 'chipDone', key: chipKey }), CHIP_MS);
    return () => window.clearTimeout(timer);
  }, [chipKey]);

  // Toasts go out once no modal is waiting (they would otherwise sit on top of the card).
  const toasts = releasableToasts(state);
  useEffect(() => {
    if (toasts.length === 0) return;
    for (const event of toasts) showToast(event);
    play(toasts.some((t) => t.type === 'streak') ? 'complete' : 'correct');
    dispatch({ type: 'toastsShown', ids: toasts.map((t) => t.id) });
  }, [toasts]);

  // Cards wait until onboarding is finished, so a first-run level check is not covered by a badge; they then show on Home.
  const onboarded = useProfile((s) => s.profile.onboarded);
  const modal = gap || !onboarded ? null : visibleModal(state);
  // Keep the last card's content while it animates out.
  if (modal && modal !== lastShown) setLastShown(modal);
  const modalId = modal?.id;
  const modalType = modal?.type;
  useEffect(() => {
    if (!modalId || !modalType) return;
    const sound = MODAL_SOUND[modalType];
    if (sound) play(sound);
    if (modalType !== 'goal') haptic('success');
    if (!reduce) void burst(modalType === 'level' ? 'big' : modalType === 'badge' ? 'medium' : 'small');
  }, [modalId, modalType, reduce]);

  useEffect(() => {
    if (!gap) return undefined;
    const timer = window.setTimeout(() => setGap(false), MODAL_GAP_MS);
    return () => window.clearTimeout(timer);
  }, [gap]);

  const close = () => {
    if (!modal) return;
    clearConfetti();
    dispatch({ type: 'dismissModal', id: modal.id });
    if (state.modals.length > 1) setGap(true);
  };

  return (
    <>
      <XpChipView amount={state.chip ? state.chip.amount : null} pulseKey={state.chip?.key ?? 0} reduce={reduce} inset={inset} />
      <div role="status" aria-live="polite" className="sr-only">
        {state.chip ? `Plus ${state.chip.amount} XP` : ''}
      </div>
      <CelebrationModal event={modal} shown={lastShown} overflow={state.modals.length === 1 ? state.overflow : 0} onClose={close} />
    </>
  );
}
