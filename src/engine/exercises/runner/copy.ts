/** Friendly words for the runner: feedback titles, Nimbus's mood and the summary headline. Pure. */
import type { MascotMood } from '@/graphics/art';

const PRAISE = ['Brilliant!', 'Spot on!', 'Lovely work!', 'Nailed it!', 'Great job!', 'Excellent!', 'You got it!', 'Superb!'] as const;
const NUDGE = ['Not quite', 'So close', 'Good try', 'Nearly there'] as const;
const CHEER_MOODS: readonly MascotMood[] = ['cheer', 'happy', 'wow', 'wink', 'proud'];

/** Streak lengths that get their own headline. */
export const STREAK_MILESTONES = [3, 5, 10, 15, 20, 30] as const;

export function isMilestone(streak: number): boolean {
  return (STREAK_MILESTONES as readonly number[]).includes(streak);
}

/** The feedback headline. `n` varies the wording from one answer to the next. */
export function feedbackTitle(correct: boolean, streak: number, n: number): string {
  if (!correct) return NUDGE[n % NUDGE.length] ?? 'Not quite';
  if (isMilestone(streak)) return streak >= 10 ? `${streak} in a row! Unstoppable` : streak >= 5 ? `${streak} in a row! On fire` : `${streak} in a row!`;
  return PRAISE[n % PRAISE.length] ?? 'Correct!';
}

/** How Nimbus reacts to an answer. Never sad: a wrong answer gets a thoughtful look. */
export function reactionMood(correct: boolean, streak: number, n: number): MascotMood {
  if (!correct) return n % 2 === 0 ? 'think' : 'wink';
  if (isMilestone(streak)) return 'cheer';
  return CHEER_MOODS[n % CHEER_MOODS.length] ?? 'happy';
}

export interface SummaryCopy {
  title: string;
  message: string;
  mood: MascotMood;
}

/** Headline, message and mood for the end of a session. */
export function summaryCopy(correct: number, total: number, endedEarly = false): SummaryCopy {
  const pct = total > 0 ? correct / total : 0;
  if (endedEarly) return { title: 'Good session', message: 'You stopped early, and that is fine. Every answer counts towards your progress.', mood: 'wave' };
  if (total > 0 && correct >= total) return { title: 'Perfect score!', message: 'Every answer right first time. Nimbus is over the moon.', mood: 'cheer' };
  if (pct >= 0.8) return { title: 'Great work!', message: 'You really know this. A quick look at the slips below and it is yours.', mood: 'proud' };
  if (pct >= 0.5) return { title: 'Good effort!', message: 'You are getting there. Read the explanations below, then go again.', mood: 'happy' };
  return { title: 'Keep going!', message: 'Mistakes are how we learn. The explanations below will help it stick.', mood: 'wink' };
}
