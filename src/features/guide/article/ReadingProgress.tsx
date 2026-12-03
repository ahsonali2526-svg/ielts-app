import { useEffect, useState, type RefObject } from 'react';
import { motion, useMotionValueEvent, useScroll, useSpring } from 'motion/react';
import { useReducedMotion } from '@/ui';

/**
 * How far through `target` the learner has scrolled (0..1), as a motion value plus a whole-percent number for text.
 * 0 when the top of the article reaches the top of the screen, 1 when its end reaches the bottom.
 */
export function useReadingProgress(target: RefObject<HTMLElement | null>) {
  const { scrollYProgress } = useScroll({ target, offset: ['start 0.15', 'end end'] });
  const [pct, setPct] = useState(0);
  useMotionValueEvent(scrollYProgress, 'change', (v) => setPct(Math.round(Math.min(1, Math.max(0, v)) * 100)));
  // A short article that fits on screen is fully read at once.
  useEffect(() => {
    const id = window.setTimeout(() => setPct(Math.round(Math.min(1, Math.max(0, scrollYProgress.get())) * 100)), 300);
    return () => window.clearTimeout(id);
  }, [scrollYProgress]);
  return { progress: scrollYProgress, pct };
}

/** Thin bar pinned under the phone top bar (top of the window on desktop) that fills as the article is read. */
export function ReadingProgressBar({ progress }: { progress: ReturnType<typeof useScroll>['scrollYProgress'] }) {
  const reduce = useReducedMotion();
  const smooth = useSpring(progress, { stiffness: 260, damping: 40, restDelta: 0.001 });
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-[calc(3.5rem+env(safe-area-inset-top))] z-30 h-1 bg-skill/12 lg:top-0 lg:z-50">
      <motion.div className="h-full origin-left rounded-r-full bg-linear-to-r from-skill-from to-skill-to shadow-[0_0_12px_var(--skill)]" style={{ scaleX: reduce ? progress : smooth }} />
    </div>
  );
}
