/**
 * A celebratory confetti burst on a canvas the caller owns. Loaded on demand, no web worker (sandboxed frames refuse
 * blob workers), skipped under reduced motion or when canvas is blocked, and it never throws.
 */
import { useEffect, type RefObject } from 'react';
import { useReducedMotion } from '@/ui';

const COLORS = ['#6d5ef5', '#a197ff', '#ffc531', '#ff8a3d', '#34d399', '#38bdf8', '#f472b6'];

export function useConfettiBurst(canvas: RefObject<HTMLCanvasElement | null>, fire: boolean): void {
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = canvas.current;
    if (!fire || reduce || !el) return undefined;
    try {
      if (!el.getContext('2d')) return undefined;
    } catch {
      return undefined;
    }
    let cancelled = false;
    let reset: (() => void) | null = null;
    void import('canvas-confetti')
      .then(({ default: confetti }) => {
        if (cancelled) return;
        const shoot = confetti.create(el, { resize: true, useWorker: false });
        reset = () => shoot.reset();
        const base = { colors: COLORS, ticks: 220, gravity: 1, scalar: 1, disableForReducedMotion: true };
        void shoot({ ...base, particleCount: 80, angle: 60, spread: 70, startVelocity: 48, origin: { x: 0, y: 0.75 } });
        void shoot({ ...base, particleCount: 80, angle: 120, spread: 70, startVelocity: 48, origin: { x: 1, y: 0.75 } });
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
