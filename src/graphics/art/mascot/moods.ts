/** Every expression Nimbus can make. */
export const MASCOT_MOODS = [
  'happy', 'cheer', 'think', 'sleep', 'wow', 'sad', 'wave', 'wink', 'proud', 'listen', 'read', 'write', 'speak',
] as const;
export type MascotMood = (typeof MASCOT_MOODS)[number];

export type EyeKind = 'open' | 'wide' | 'arc' | 'shut';
export type BrowKind = 'none' | 'sad' | 'quirk' | 'focus' | 'raised';
export type MouthKind = 'smile' | 'grin' | 'o' | 'frown' | 'smirk' | 'hmm' | 'talk' | 'tongue' | 'tiny';
/** Arms drawn behind the body; props draw their own front hands. */
export type ArmPose = 'none' | 'down' | 'up' | 'hip' | 'out' | 'wave';

export interface MoodSpec {
  /** [left, right] as seen by the viewer. */
  eyes: readonly [EyeKind, EyeKind];
  /** Pupil shift in art units. */
  gaze: readonly [number, number];
  brows: BrowKind;
  mouth: MouthKind;
  arms: readonly [ArmPose, ArmPose];
}

export const MOODS: Record<MascotMood, MoodSpec> = {
  happy: { eyes: ['open', 'open'], gaze: [0, 0], brows: 'none', mouth: 'smile', arms: ['down', 'down'] },
  cheer: { eyes: ['arc', 'arc'], gaze: [0, 0], brows: 'none', mouth: 'grin', arms: ['up', 'up'] },
  think: { eyes: ['open', 'open'], gaze: [1.6, -1.8], brows: 'quirk', mouth: 'hmm', arms: ['down', 'none'] },
  sleep: { eyes: ['shut', 'shut'], gaze: [0, 0], brows: 'none', mouth: 'tiny', arms: ['down', 'down'] },
  wow: { eyes: ['wide', 'wide'], gaze: [0, 0], brows: 'raised', mouth: 'o', arms: ['out', 'out'] },
  sad: { eyes: ['open', 'open'], gaze: [0, 1.4], brows: 'sad', mouth: 'frown', arms: ['down', 'down'] },
  wave: { eyes: ['open', 'open'], gaze: [0, 0], brows: 'none', mouth: 'grin', arms: ['down', 'wave'] },
  wink: { eyes: ['open', 'arc'], gaze: [0, 0], brows: 'none', mouth: 'smirk', arms: ['down', 'hip'] },
  proud: { eyes: ['arc', 'arc'], gaze: [0, 0], brows: 'none', mouth: 'smile', arms: ['hip', 'hip'] },
  listen: { eyes: ['open', 'open'], gaze: [0, 0], brows: 'none', mouth: 'smile', arms: ['none', 'none'] },
  read: { eyes: ['open', 'open'], gaze: [0, 2.2], brows: 'none', mouth: 'smile', arms: ['none', 'none'] },
  write: { eyes: ['open', 'open'], gaze: [-1.4, 2], brows: 'none', mouth: 'tongue', arms: ['none', 'none'] },
  speak: { eyes: ['open', 'open'], gaze: [0, 0], brows: 'none', mouth: 'talk', arms: ['out', 'down'] },
};

/** Unknown mood names fall back to the default face instead of throwing. */
export function moodSpec(mood: string | undefined): MoodSpec {
  if (mood && Object.hasOwn(MOODS, mood)) return MOODS[mood as MascotMood];
  return MOODS.happy;
}
