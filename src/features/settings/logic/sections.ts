/**
 * The Settings screen's sections, in page order. Other screens can deep-link to one with
 * `/settings?section=data` (for example a "back up your progress" nudge).
 */
import { BellRing, Info, Palette, Sprout, UserRound, Volume2, Database, type LucideIcon } from 'lucide-react';
import type { SkillScopeKey } from '@/ui';

export type SectionId = 'profile' | 'appearance' | 'sound' | 'learning' | 'reminders' | 'data' | 'about';

export interface SectionMeta {
  id: SectionId;
  label: string;
  /** One line under the card title. */
  blurb: string;
  icon: LucideIcon;
  /** Colour of the section's icon tile (a skill scope), so each card is easy to find again. */
  tone: SkillScopeKey;
}

export const SECTIONS: readonly SectionMeta[] = [
  { id: 'profile', label: 'Profile', blurb: 'Your test, your goals. Your plan follows these.', icon: UserRound, tone: 'brand' },
  { id: 'appearance', label: 'Appearance', blurb: 'Theme, text size and motion.', icon: Palette, tone: 'games' },
  { id: 'sound', label: 'Sound and voice', blurb: 'Sound effects, accents, speed and your microphone.', icon: Volume2, tone: 'listening' },
  { id: 'learning', label: 'Learning', blurb: 'How many new words a day, and hints.', icon: Sprout, tone: 'reading' },
  { id: 'reminders', label: 'Reminders', blurb: 'A gentle nudge on your phone to keep practising.', icon: BellRing, tone: 'speaking' },
  { id: 'data', label: 'Your data', blurb: 'Back up, restore or start again.', icon: Database, tone: 'vocabulary' },
  { id: 'about', label: 'About', blurb: 'What is inside Cloud Nine, and the small print.', icon: Info, tone: 'guide' },
];

const IDS = new Set<string>(SECTIONS.map((s) => s.id));

/** The section named by a `?section=` value, or null for anything else. */
export function parseSection(value: string | null | undefined): SectionId | null {
  if (!value) return null;
  const key = value.trim().toLowerCase();
  return IDS.has(key) ? (key as SectionId) : null;
}

/** DOM id of a section's anchor. */
export const sectionDomId = (id: SectionId) => `settings-${id}`;

/**
 * Which section the reader is in: the last one whose top has passed the reading line (a little below the sticky
 * bars). `tops` are the sections' distances from the top of the viewport, in page order.
 */
export function activeSectionFrom(tops: readonly { id: SectionId; top: number }[], line: number): SectionId | null {
  let active: SectionId | null = tops[0]?.id ?? null;
  for (const entry of tops) if (entry.top <= line) active = entry.id;
  return active;
}

/**
 * Where a section counts as "being read": a third of the way down the screen (at least below the phone's sticky
 * bars, at most 280px), so a card that a deep link or a late layout shift leaves a little low still lights up.
 */
export function readingLine(viewportHeight: number): number {
  const h = Number.isFinite(viewportHeight) ? viewportHeight : 0;
  return Math.max(160, Math.min(280, Math.round(h * 0.35)));
}
