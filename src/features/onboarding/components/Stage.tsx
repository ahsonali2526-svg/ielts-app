/**
 * Nimbus over the sky, reacting to every step: a compact banner on phones, a tall sticky panel on desktop.
 * The speech bubble is a live region, so screen readers hear his reaction too.
 */
import { AnimatePresence, motion } from 'motion/react';
import { Mascot, Sparkles, SkyScene } from '@/graphics/art';
import { cx, useReducedMotion } from '@/ui';
import type { NimbusLine } from '../nimbus';

export interface StageProps {
  line: NimbusLine;
  /** Changes on every step, so Nimbus does a small hop when the learner moves on. */
  stepKey: string;
  className?: string;
}

export function Stage({ line, stepKey, className }: StageProps) {
  const reduce = useReducedMotion();
  return (
    <div className={cx('relative isolate overflow-hidden rounded-3xl shadow-card ring-1 ring-line', 'h-40 sm:h-48 lg:h-[min(34rem,calc(100dvh-9rem))]', className)}>
      <SkyScene className="absolute inset-0 -z-10 size-full" />
      <div className="flex h-full items-end gap-3 p-4 sm:gap-5 sm:p-6 lg:flex-col lg:items-center lg:justify-center lg:gap-7 lg:p-8 lg:pb-16">
        <motion.div
          key={`${stepKey}-${line.mood}`}
          className="relative shrink-0"
          initial={reduce ? false : { y: 10, scale: 0.92 }}
          animate={{ y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 420, damping: 18 }}
        >
          <span className="hidden lg:block">
            <Mascot mood={line.mood} size={200} animated />
          </span>
          <span className="block lg:hidden">
            <Mascot mood={line.mood} size={104} animated />
          </span>
          {line.mood === 'cheer' || line.mood === 'wow' ? <Sparkles className="absolute -right-2 -top-2" size={30} /> : null}
        </motion.div>
        <div aria-live="polite" className="relative mb-auto min-w-0 flex-1 lg:order-first lg:mb-0 lg:flex-none lg:self-stretch">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={line.text}
              initial={reduce ? false : { opacity: 0, y: 6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              className={cx(
                'relative rounded-2xl bg-surface/95 px-4 py-3 font-display text-[0.9375rem] font-bold leading-snug text-ink shadow-raised backdrop-blur-sm sm:text-base lg:px-5 lg:py-4 lg:text-center lg:text-lg',
                // Tail: points left at Nimbus on phones, down at him on desktop.
                "after:absolute after:size-3.5 after:rotate-45 after:bg-surface/95 after:content-['']",
                'after:-left-1.5 after:bottom-5 lg:after:bottom-[-0.4375rem] lg:after:left-1/2 lg:after:-ml-[0.4375rem]',
              )}
            >
              {line.text}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
