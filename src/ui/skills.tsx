import { createContext, useContext, type ElementType, type HTMLAttributes, type ReactNode } from 'react';
import { BookOpen, Compass, Gamepad2, Headphones, Languages, Mic, PenLine, Puzzle, Timer, type LucideIcon } from 'lucide-react';
import { cx } from '@/lib/cx';

export type SkillKey = 'listening' | 'reading' | 'writing' | 'speaking' | 'vocabulary' | 'grammar' | 'mock' | 'games' | 'guide';

/** A skill colour scope: one of the nine skills, or the brand (default) colour. */
export type SkillScopeKey = SkillKey | 'brand';

export interface SkillMeta {
  label: string;
  icon: LucideIcon;
  /** Hash-router path of the skill's hub screen. */
  route: string;
  /** CSS scope class: wrap a subtree in it and the `*-skill` utilities take this skill's colour. */
  scope: string;
  blurb: string;
}

export const SKILL_META: Record<SkillKey, SkillMeta> = {
  listening: { label: 'Listening', icon: Headphones, route: '/listening', scope: 'skill-listening', blurb: 'Tune your ear with full four-part tests.' },
  reading: { label: 'Reading', icon: BookOpen, route: '/reading', scope: 'skill-reading', blurb: 'Real passages and every question type.' },
  writing: { label: 'Writing', icon: PenLine, route: '/writing', scope: 'skill-writing', blurb: 'Plan, write and compare with model answers.' },
  speaking: { label: 'Speaking', icon: Mic, route: '/speaking', scope: 'skill-speaking', blurb: 'Practise all three parts out loud.' },
  vocabulary: { label: 'Vocabulary', icon: Languages, route: '/vocabulary', scope: 'skill-vocabulary', blurb: 'Grow your word bank with smart review.' },
  grammar: { label: 'Grammar', icon: Puzzle, route: '/grammar', scope: 'skill-grammar', blurb: 'Clear lessons and quick drills.' },
  mock: { label: 'Mock tests', icon: Timer, route: '/mock', scope: 'skill-mock', blurb: 'Full timed tests under exam conditions.' },
  games: { label: 'Games', icon: Gamepad2, route: '/games', scope: 'skill-games', blurb: 'Quick games that sharpen your English.' },
  guide: { label: 'Guide', icon: Compass, route: '/guide', scope: 'skill-guide', blurb: 'How IELTS works, with strategies and tips.' },
};

/** The nine skills in display order. */
export const SKILLS: readonly SkillKey[] = ['listening', 'reading', 'writing', 'speaking', 'vocabulary', 'grammar', 'mock', 'games', 'guide'];

/** `'reading'` -> `'skill-reading'`; `undefined` -> `undefined` (inherit the surrounding scope). */
export function skillScopeClass(skill: SkillScopeKey | null | undefined): string | undefined {
  return skill ? `skill-${skill}` : undefined;
}

/*
 * Portals (modals, sheets, toasts) render outside the page subtree, so they lose the CSS scope class.
 * This context carries the current skill through portals so overlays keep the page's colour.
 */
const SkillContext = createContext<SkillScopeKey | null>(null);

/** The skill scope set by the nearest `<Page skill>` or `<SkillScope>`, or `null`. */
export function useSkillScope(): SkillScopeKey | null {
  return useContext(SkillContext);
}

export interface SkillScopeProps extends HTMLAttributes<HTMLElement> {
  skill: SkillScopeKey;
  as?: ElementType;
  children?: ReactNode;
}

/** Colours a subtree with one skill: `<SkillScope skill="reading">...</SkillScope>`. */
export function SkillScope({ skill, as: Tag = 'div', className, children, ...rest }: SkillScopeProps) {
  return (
    <SkillContext.Provider value={skill}>
      <Tag className={cx(skillScopeClass(skill), className)} {...rest}>
        {children}
      </Tag>
    </SkillContext.Provider>
  );
}

/** Context-only provider (no wrapper element), used by `Page`. */
export const SkillScopeProvider = SkillContext.Provider;
