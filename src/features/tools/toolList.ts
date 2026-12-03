import { Calculator, CalendarCheck, ClipboardCheck, Keyboard, Landmark, type LucideIcon } from 'lucide-react';
import type { SkillScopeKey } from '@/ui';

export type ToolId = 'band-calculator' | 'study-plan' | 'requirements' | 'test-day' | 'typing-check';

export interface ToolMeta {
  id: ToolId;
  title: string;
  blurb: string;
  route: string;
  icon: LucideIcon;
  /** Colour of the tool's icon tile on the hub (the screens themselves stay in the brand colour). */
  scope: SkillScopeKey;
}

export const TOOLS: readonly ToolMeta[] = [
  { id: 'band-calculator', title: 'Band calculator', blurb: 'Turn correct answers into bands and see exactly how the overall band is rounded.', route: '/tools/band-calculator', icon: Calculator, scope: 'brand' },
  { id: 'study-plan', title: 'Study plan', blurb: 'A day-by-day plan that fits the time before your test. Tick off each task.', route: '/tools/study-plan', icon: CalendarCheck, scope: 'guide' },
  { id: 'requirements', title: 'Score requirements', blurb: 'What universities, professions and visas ask for, plus CLB and CEFR.', route: '/tools/requirements', icon: Landmark, scope: 'vocabulary' },
  { id: 'test-day', title: 'Test day', blurb: 'Countdown, a packing checklist and how the day runs, minute by minute.', route: '/tools/test-day', icon: ClipboardCheck, scope: 'speaking' },
  { id: 'typing-check', title: 'Typing check', blurb: 'A one-minute test: is your typing fast enough for 250 words in 40 minutes?', route: '/tools/typing-check', icon: Keyboard, scope: 'writing' },
];

export function toolMeta(id: ToolId): ToolMeta {
  return TOOLS.find((tool) => tool.id === id) ?? (TOOLS[0] as ToolMeta);
}
