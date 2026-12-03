import { memo, type ReactElement } from 'react';
import { C, cloudPath, cls, ref, Sparkle, useUid } from './shared';
import { ListeningEmblem, ReadingEmblem, SpeakingEmblem, VocabularyEmblem, WritingEmblem } from './skill/emblemsA';
import { GamesEmblem, GrammarEmblem, GuideEmblem, MockEmblem } from './skill/emblemsB';

export const SKILL_ART_KEYS = [
  'listening', 'reading', 'writing', 'speaking', 'vocabulary', 'grammar', 'mock', 'games', 'guide',
] as const;
export type SkillArtKey = (typeof SKILL_ART_KEYS)[number];

/** `accent` says which top corner is free for the big sparkle. */
const EMBLEMS: Record<SkillArtKey, { draw: () => ReactElement; accent: 'left' | 'right' }> = {
  listening: { draw: ListeningEmblem, accent: 'left' },
  reading: { draw: ReadingEmblem, accent: 'left' },
  writing: { draw: WritingEmblem, accent: 'left' },
  speaking: { draw: SpeakingEmblem, accent: 'left' },
  vocabulary: { draw: VocabularyEmblem, accent: 'right' },
  grammar: { draw: GrammarEmblem, accent: 'right' },
  mock: { draw: MockEmblem, accent: 'right' },
  games: { draw: GamesEmblem, accent: 'right' },
  guide: { draw: GuideEmblem, accent: 'right' },
};

export interface SkillArtProps {
  skill: SkillArtKey;
  /** Rendered width and height in px (default 96). */
  size?: number;
  className?: string;
}

const CLOUD_A = cloudPath(4, 90, 36, 20);
const CLOUD_IN = cloudPath(46, 84, 64, 34);

/**
 * Emblem illustration for a skill: a little sky disc in the skill's gradient with a chunky object on top.
 * Sets its own `skill-<name>` scope, so it is coloured correctly wherever it is placed.
 */
export const SkillArt = memo(function SkillArt({ skill: requested, size = 96, className }: SkillArtProps) {
  const uid = useUid('s');
  // Skill names can come from content or routes at runtime: anything unknown (even 'constructor') draws the guide.
  const skill: SkillArtKey = Object.hasOwn(EMBLEMS, requested) ? requested : 'guide';
  const { draw: Emblem, accent } = EMBLEMS[skill];
  const big = accent === 'right' ? 103 : 17;
  const small = accent === 'right' ? 17 : 103;
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      aria-hidden
      data-skill={skill}
      className={cls('c9a-svg c9a-skill', `skill-${skill}`, className)}
    >
      <defs>
        <linearGradient id={`${uid}bg`} x1="0.15" y1="0.05" x2="0.85" y2="0.95">
          <stop offset="0" stopColor="var(--a-from)" />
          <stop offset="1" stopColor="var(--a-to)" />
        </linearGradient>
        <clipPath id={`${uid}disc`}>
          <circle cx={60} cy={62} r={45} />
        </clipPath>
      </defs>
      <circle cx={60} cy={62} r={45} fill={ref(`${uid}bg`)} />
      <g clipPath={ref(`${uid}disc`)}>
        <path d={CLOUD_IN} fill="#fff" opacity={0.16} />
        <circle cx={30} cy={30} r={30} fill="#fff" opacity={0.1} />
      </g>
      <path d="M21.6 47A41 41 0 0 1 45 23.6" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity={0.45} />
      <Emblem />
      <path d={CLOUD_A} fill={C.cloudShade} transform="translate(1 1.4)" />
      <path d={CLOUD_A} fill={C.cloud} stroke={C.cloudLine} strokeWidth={1.2} strokeLinejoin="round" />
      <Sparkle x={big} y={20} r={6} fill={C.sun} />
      {skill !== 'speaking' && <Sparkle x={small} y={25} r={3.4} fill={C.sun} opacity={0.9} />}
    </svg>
  );
});
