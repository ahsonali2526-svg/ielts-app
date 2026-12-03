/**
 * Pure rules for the microphone check: how loud the learner was, in plain words, and the meter's bars.
 */

/** How long the check listens before it stops by itself. */
export const MIC_CHECK_SECONDS = 8;

export type MicVerdict = 'silent' | 'quiet' | 'good';

/** Peak input level (0..1) to a verdict. Thresholds sit well above a quiet room's hiss. */
export function micVerdict(peak: number): MicVerdict {
  const p = Number.isFinite(peak) ? peak : 0;
  if (p < 0.04) return 'silent';
  if (p < 0.15) return 'quiet';
  return 'good';
}

export const MIC_VERDICT_TEXT: Record<MicVerdict, { title: string; body: string }> = {
  silent: { title: 'We could not hear you', body: 'Check the microphone is not muted, then try again a little closer.' },
  quiet: { title: 'A little quiet', body: 'We heard you faintly. Move closer or speak up a bit for recordings.' },
  good: { title: 'Loud and clear', body: 'Your microphone works. You are ready for speaking practice.' },
};

/**
 * How many of `bars` meter bars to light for a level. A square-root curve, so normal speech fills most of the
 * meter instead of a sliver.
 */
export function litBars(level: number, bars: number): number {
  const l = Number.isFinite(level) ? Math.min(1, Math.max(0, level)) : 0;
  const n = Math.max(0, Math.floor(bars));
  return Math.min(n, Math.round(Math.sqrt(l) * n));
}
