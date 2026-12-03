/** The 3-2-1-Go overlay before a round. Calls `onDone` once; a tap or key skips it. */
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { play } from '@/lib/sound';
import { useReducedMotion } from '@/ui';

const STEPS = ['3', '2', '1', 'Go!'] as const;

export function Countdown({ onDone, title }: { onDone: () => void; title: string }) {
  const [step, setStep] = useState(0);
  const reduce = useReducedMotion();
  const done = useRef(false);
  const finish = useRef(onDone);
  useEffect(() => {
    finish.current = onDone;
  });

  useEffect(() => {
    if (step >= STEPS.length) {
      if (!done.current) {
        done.current = true;
        finish.current();
      }
      return;
    }
    play(step === STEPS.length - 1 ? 'tap' : 'tick');
    const t = window.setTimeout(() => setStep((s) => s + 1), step === STEPS.length - 1 ? 450 : 700);
    return () => window.clearTimeout(t);
  }, [step]);

  useEffect(() => {
    const skip = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') setStep(STEPS.length);
    };
    window.addEventListener('keydown', skip);
    return () => window.removeEventListener('keydown', skip);
  }, []);

  const label = STEPS[Math.min(step, STEPS.length - 1)];
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-bg/80 backdrop-blur-sm"
      role="status"
      aria-live="assertive"
      onClick={() => setStep(STEPS.length)}
    >
      <div className="flex flex-col items-center gap-4">
        <p className="font-display text-lg font-bold text-muted">{title}</p>
        <div className="relative grid size-44 place-items-center">
          <span className="absolute inset-0 animate-pulse-ring rounded-full bg-skill/30" aria-hidden="true" />
          <AnimatePresence mode="popLayout">
            <motion.span
              key={label}
              initial={reduce ? { opacity: 0 } : { scale: 0.4, opacity: 0, rotate: -8 }}
              animate={reduce ? { opacity: 1 } : { scale: 1, opacity: 1, rotate: 0 }}
              exit={reduce ? { opacity: 0 } : { scale: 1.6, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 22 }}
              className="relative grid size-36 place-items-center rounded-full bg-linear-to-br from-skill-from to-skill-to font-display text-5xl font-extrabold text-white shadow-glow"
            >
              {label}
            </motion.span>
          </AnimatePresence>
        </div>
        <p className="text-sm text-muted">Tap to skip</p>
      </div>
    </div>
  );
}
