/** Shared bits for the dashboard graphics: tones (colour by meaning or by skill) and the draw-in progress value. */
import { useEffect } from 'react';
import { animate, useMotionValue, type MotionValue } from 'motion/react';
import { seriesColor, useReducedMotionPref } from './shared';

const SKILL_TONES = ['listening', 'reading', 'writing', 'speaking', 'vocabulary', 'grammar', 'mock', 'games', 'guide'] as const;
type SkillTone = (typeof SKILL_TONES)[number];

/**
 * How a mark is coloured. A skill name takes that skill's colour (it applies the `.skill-<name>` scope to the mark);
 * `skill` follows whatever skill scope the chart sits in; the rest are the semantic state colours.
 * Leave it out to use the categorical series palette in order.
 */
export type ChartTone = 'skill' | 'brand' | 'good' | 'bad' | 'warn' | 'info' | 'gold' | 'flame' | 'muted' | SkillTone;

const FIXED: Record<Exclude<ChartTone, SkillTone>, string> = {
  skill: 'var(--skill)',
  brand: 'var(--brand)',
  good: 'var(--good)',
  bad: 'var(--bad)',
  warn: 'var(--warn)',
  info: 'var(--info)',
  gold: 'var(--gold)',
  flame: 'var(--flame)',
  muted: 'var(--faint)',
};

function isSkill(tone: ChartTone): tone is SkillTone {
  return (SKILL_TONES as readonly string[]).includes(tone);
}

export interface ToneColors {
  color: string;
  /** Start and end of the playful gradient strokes (gauge arc, trend line, radar fill). */
  from: string;
  to: string;
  /** Skill scope class to put on the mark (skill-name tones only). */
  className?: string;
}

/**
 * Colour (and scope class, for skill tones) of a mark. `index` picks the series slot when no tone is given.
 * Skill tones use the skill's own gradient; the other tones run from a lighter mix of their colour to the colour.
 */
export function toneOf(tone: ChartTone | undefined, index = 0): ToneColors {
  const solid = (color: string): ToneColors => ({ color, from: `color-mix(in oklab, ${color} 74%, var(--surface))`, to: color });
  if (!tone) return solid(seriesColor(index));
  if (tone === 'skill') return { color: 'var(--skill)', from: 'var(--skill-from)', to: 'var(--skill-to)' };
  if (isSkill(tone)) return { color: 'var(--skill)', from: 'var(--skill-from)', to: 'var(--skill-to)', className: `skill-${tone}` };
  return solid(FIXED[tone]);
}

/**
 * A value that runs 0 -> 1 once when the chart appears (and again when `key` changes): drives draw-in animation.
 * Under reduced motion it is 1 from the first frame, so charts appear finished.
 */
export function useDrawProgress(key: string | number = 0, duration = 0.9): MotionValue<number> {
  const reduced = useReducedMotionPref();
  const progress = useMotionValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) {
      progress.set(1);
      return undefined;
    }
    progress.set(0);
    const controls = animate(progress, 1, { duration, ease: [0.2, 0.8, 0.2, 1] });
    return () => controls.stop();
  }, [reduced, key, duration, progress]);
  return progress;
}
