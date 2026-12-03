/**
 * Confetti on our own full-screen canvas (no web worker: blob workers are refused in some sandboxed frames).
 * The library is loaded on first use, so it never weighs on start-up. Callers skip this under reduced motion.
 */
import type { CreateTypes } from 'canvas-confetti';

export type ConfettiSize = 'big' | 'medium' | 'small';

/* Brand violet, gold, flame, mint, sky and pink: the sky-at-dawn palette. */
const COLORS = ['#6d5ef5', '#a197ff', '#ffc531', '#ff8a3d', '#34d399', '#38bdf8', '#f472b6'];

let fire: CreateTypes | null = null;
/** One shared set-up: two bursts in quick succession must not each add a canvas while the import is in flight. */
let loading: Promise<CreateTypes | null> | null = null;

async function setUp(): Promise<CreateTypes | null> {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  // Canvas can be blocked (privacy settings, some sandboxes): the library would then crash inside a frame callback.
  let ok = false;
  try {
    ok = canvas.getContext('2d') !== null;
  } catch {
    ok = false;
  }
  if (!ok) return null;
  const { default: confetti } = await import('canvas-confetti');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.dataset.c9Confetti = '';
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '90' });
  document.body.appendChild(canvas);
  fire = confetti.create(canvas, { resize: true, useWorker: false });
  return fire;
}

function cannon(): Promise<CreateTypes | null> {
  if (fire) return Promise.resolve(fire);
  // A failed import (offline after an update) is retried next time; a blocked canvas resolves to null for good.
  loading ??= setUp().catch(() => {
    loading = null;
    return null;
  });
  return loading;
}

/** One celebratory burst. Never throws (a missing canvas or a blocked import means no confetti). */
export async function burst(size: ConfettiSize): Promise<void> {
  try {
    const shoot = await cannon();
    if (!shoot) return;
    // No disableForReducedMotion: the caller already decided with useReducedMotion(), which honours the in-app switch.
    const base = { colors: COLORS, ticks: 220, gravity: 1.05, scalar: 1 };
    if (size === 'big') {
      void shoot({ ...base, particleCount: 90, spread: 70, startVelocity: 48, origin: { x: 0.5, y: 0.42 } });
      void shoot({ ...base, particleCount: 50, angle: 60, spread: 60, startVelocity: 55, origin: { x: 0, y: 0.75 } });
      void shoot({ ...base, particleCount: 50, angle: 120, spread: 60, startVelocity: 55, origin: { x: 1, y: 0.75 } });
    } else if (size === 'medium') {
      void shoot({ ...base, particleCount: 70, spread: 80, startVelocity: 40, origin: { x: 0.5, y: 0.45 } });
    } else {
      void shoot({ ...base, particleCount: 36, spread: 60, startVelocity: 32, scalar: 0.9, origin: { x: 0.5, y: 0.5 } });
    }
  } catch {
    /* no confetti today */
  }
}

/** Stop any confetti in flight (the learner closed the celebration). */
export function clearConfetti(): void {
  try {
    fire?.reset();
  } catch {
    /* nothing to clear */
  }
}
