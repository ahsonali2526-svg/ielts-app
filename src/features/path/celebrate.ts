/**
 * The small celebration for clearing a stage: a confetti puff on our own canvas (no worker: blob workers are refused
 * in some sandboxed frames), a toast, a counter bump and a little XP. Every browser call is guarded.
 */
import { useGame } from '@/store';
import { toast } from '@/ui';
import type { StageStatus } from './logic/progress';
import { stageCounterKey } from './logic/progress';

/** XP paid once per stage cleared. */
export const STAGE_XP = 20;
/** All-time counter of stages cleared (other modules may read it for badges or stats). */
export const STAGES_COUNTER = 'path.stages';

async function confettiPuff(): Promise<void> {
  try {
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    if (!canvas.getContext('2d')) return;
    const { default: confetti } = await import('canvas-confetti');
    canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '90' });
    document.body.appendChild(canvas);
    const fire = confetti.create(canvas, { resize: true, useWorker: false });
    await fire({ particleCount: 70, spread: 75, startVelocity: 38, ticks: 200, origin: { x: 0.5, y: 0.55 }, colors: ['#6d5ef5', '#a197ff', '#ffc531', '#34d399', '#38bdf8', '#f472b6'] });
    fire.reset();
    canvas.remove();
  } catch {
    /* no canvas, blocked import: no confetti */
  }
}

/** Pay out and announce newly cleared stages. Safe to call twice: the counters make it once only. */
export function celebrateStages(stages: readonly StageStatus[], opts: { motion: boolean }): void {
  const counters = useGame.getState().counters;
  const fresh = stages.filter((s) => !counters[stageCounterKey(s.stage.id)]);
  if (fresh.length === 0) return;
  const bumps: Record<string, number> = { [STAGES_COUNTER]: fresh.length };
  for (const s of fresh) bumps[stageCounterKey(s.stage.id)] = 1;
  useGame.getState().track(bumps, { xp: STAGE_XP * fresh.length });
  const first = fresh[0];
  const title = fresh.length === 1 && first ? `Stage ${first.stage.number} cleared: ${first.stage.title}` : `${fresh.length} stages cleared`;
  toast.success(title, { description: `Nimbus climbs higher. +${STAGE_XP * fresh.length} XP`, id: 'path-stage' });
  if (opts.motion) void confettiPuff();
}
