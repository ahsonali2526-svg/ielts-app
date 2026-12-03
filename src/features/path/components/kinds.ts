/** Icon and plain-English label for each kind of step on the path. */
import {
  AudioLines, Award, BookOpen, BookOpenText, Calculator, ChartColumn, ClipboardCheck, Headphones, Layers, Mail,
  MessagesSquare, Mic, PenLine, Puzzle, Timer, type LucideIcon,
} from 'lucide-react';
import type { PathNodeKind } from '../logic/buildPath';

export const KIND_META: Record<PathNodeKind, { label: string; icon: LucideIcon; verb: string }> = {
  article: { label: 'Guide', icon: BookOpenText, verb: 'Read' },
  tool: { label: 'Tool', icon: Calculator, verb: 'Try' },
  deck: { label: 'Word deck', icon: Layers, verb: 'Learn' },
  grammar: { label: 'Grammar', icon: Puzzle, verb: 'Learn' },
  part1: { label: 'Speaking', icon: MessagesSquare, verb: 'Practise' },
  cue: { label: 'Speaking', icon: Mic, verb: 'Practise' },
  pronunciation: { label: 'Pronunciation', icon: AudioLines, verb: 'Practise' },
  simulator: { label: 'Speaking test', icon: Timer, verb: 'Try' },
  listening: { label: 'Listening', icon: Headphones, verb: 'Listen' },
  reading: { label: 'Reading', icon: BookOpen, verb: 'Read' },
  task1: { label: 'Writing', icon: ChartColumn, verb: 'Write' },
  letter: { label: 'Writing', icon: Mail, verb: 'Write' },
  task2: { label: 'Writing', icon: PenLine, verb: 'Write' },
  sample: { label: 'Model answers', icon: Award, verb: 'Study' },
  mock: { label: 'Mock test', icon: ClipboardCheck, verb: 'Sit' },
};
