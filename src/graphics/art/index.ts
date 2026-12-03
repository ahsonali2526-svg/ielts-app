/**
 * Cloud Nine artwork: hand-authored SVG components in one "sky at dawn" style.
 * Everything here is decorative by default (aria-hidden) unless a `label` prop is offered and given.
 */
export { Mascot, NimbusFigure, MASCOT_MOODS, type MascotMood, type MascotProps } from './Mascot';
export { Logo, LogoMark, type LogoProps } from './Logo';
export { SkillArt, SKILL_ART_KEYS, type SkillArtKey, type SkillArtProps } from './SkillArt';
export { BadgeArt, BADGE_GLYPHS, BADGE_TIERS, type BadgeGlyph, type BadgeTier, type BadgeArtProps } from './BadgeArt';
export { TopicArt, TOPIC_STYLES, topicStyle, type TopicKey, type TopicArtProps } from './TopicArt';
export { EmptyArt, EMPTY_ART_KINDS, type EmptyArtKind, type EmptyArtProps } from './EmptyArt';
export { SkyScene, type SkySceneProps } from './scenes/SkyScene';
export { ClimbScene, type ClimbSceneProps } from './scenes/ClimbScene';
export { bandToProgress, climbPoint, CLIMB_WAYPOINTS } from './scenes/climb';
export { StudyDeskScene, type StudyDeskSceneProps } from './scenes/StudyDeskScene';
export { TrophyScene, type TrophySceneProps } from './scenes/TrophyScene';
export {
  Sparkles, CloudDivider, StarField, XpGem,
  type SparklesProps, type CloudDividerProps, type StarFieldProps, type XpGemProps,
} from './Decor';
export { Flame, StreakFlame, type FlameProps, type StreakFlameProps } from './Flames';
export { LevelEmblem, LEVEL_TIERS, levelTier, type LevelTier, type LevelEmblemProps } from './LevelEmblem';
