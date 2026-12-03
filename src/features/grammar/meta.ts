/** Icons for grammar categories, levels and test tasks (labels live in logic.ts). */
import {
  BookOpen, ChartColumn, Clock3, GitBranch, Layers, Link2, Mail, MapPin, Mic, Mountain, PenLine, Puzzle, Quote, Repeat2,
  Shapes, Sparkles, Split, Sprout, Target, TrendingUp, type LucideIcon,
} from 'lucide-react';
import type { Level, TipWhere } from './logic';

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  tenses: Clock3,
  'sentence-structure': Layers,
  clauses: GitBranch,
  'modals-conditionals': Split,
  'passive-reporting': Repeat2,
  'nouns-articles': Shapes,
  'adjectives-adverbs': Sparkles,
  prepositions: MapPin,
  cohesion: Link2,
  punctuation: Quote,
  'word-formation': Puzzle,
  accuracy: Target,
};

export function categoryIcon(category: string): LucideIcon {
  return CATEGORY_ICONS[category] ?? BookOpen;
}

export const LEVEL_ICONS: Record<Level, LucideIcon> = {
  foundation: Sprout,
  intermediate: TrendingUp,
  advanced: Mountain,
};

export const TIP_ICONS: Record<TipWhere, LucideIcon> = {
  'writing-task-1': ChartColumn,
  letter: Mail,
  'writing-task-2': PenLine,
  speaking: Mic,
};
