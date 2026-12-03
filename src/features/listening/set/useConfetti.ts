/**
 * A small confetti burst on a canvas the caller owns (inside the result card), for a strong score. Skipped under
 * reduced motion; loaded on demand; no web worker (sandboxed frames refuse blob workers); never throws.
 */
import { useEffect, type RefObject } from 'react';
import { useReducedMotion } from '@/ui';

const COLORS = ['#8b5cf6', '#a78bfa', '#ffc531', '#ff8a3d', '#34d399', '#38bdf8'];

export function useConfetti(canvas: RefObject<HTMLCanvasElement | null>, fire: boolean): void {
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = canvas.current;
    if (!fire || reduce || !el) return undefined;
    let cancelled = false;
    let reset: (() => void) | null = null;
    try {
      if (!el.getContext('2d')) return undefined;
    } catch {
      return undefined;
    }
    void import('canvas-confetti')
      .then(({ default: confetti }) => {
        if (cancelled) return;
        const shoot = confetti.create(el, { resize: true, useWorker: false });
        reset = () => shoot.reset();
        const base = { colors: COLORS, ticks: 180, gravity: 1.1, scalar: 0.9, disableForReducedMotion: true };
        void shoot({ ...base, particleCount: 60, spread: 75, startVelocity: 34, origin: { x: 0.2, y: 0.55 } });
        void shoot({ ...base, particleCount: 40, angle: 120, spread: 60, startVelocity: 30, origin: { x: 0.85, y: 0.6 } });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      try {
        reset?.();
      } catch {
        /* nothing to clean */
      }
    };
  }, [canvas, fire, reduce]);
}
