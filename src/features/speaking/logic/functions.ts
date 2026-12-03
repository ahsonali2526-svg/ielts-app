/**
 * Part 3 question functions (what the examiner is asking you to do) with a plain label, an icon and two or three
 * natural spoken frames to start an answer (docs/research/speaking.md 6.3).
 */
import { Gauge, Lightbulb, MessageCircle, Scale, Telescope, TrendingUp, Wand2, type LucideIcon } from 'lucide-react';
import { P3_FUNCTIONS } from '@/content';

export type P3Function = (typeof P3_FUNCTIONS)[number];

export interface FunctionMeta {
  label: string;
  /** What the question wants, in a few words. */
  hint: string;
  icon: LucideIcon;
  frames: readonly string[];
}

export const FUNCTION_META: Record<P3Function, FunctionMeta> = {
  opinion: { label: 'Give an opinion', hint: 'Say what you think and why', icon: MessageCircle, frames: ["I'd say that...", 'As far as I can see...', 'The main reason is...'] },
  compare: { label: 'Compare', hint: 'Show how two things differ', icon: Scale, frames: ['Compared with...', '..., whereas...', "It's far more... than it used to be"] },
  explain: { label: 'Explain', hint: 'Give causes and effects', icon: Lightbulb, frames: ["It's largely down to...", '..., which leads to...', 'As a result,...'] },
  speculate: { label: 'Speculate', hint: 'Imagine what might be true', icon: Telescope, frames: ["I'd imagine that...", "It's quite likely that...", 'Supposing...'] },
  evaluate: { label: 'Evaluate', hint: 'Weigh up both sides', icon: Gauge, frames: ['On balance,...', 'The benefits outweigh...', 'It depends largely on...'] },
  suggest: { label: 'Suggest', hint: 'Offer a practical solution', icon: Wand2, frames: ['One practical step would be...', 'Governments could...', 'It might help if...'] },
  predict: { label: 'Predict', hint: 'Talk about the future', icon: TrendingUp, frames: ["There's a good chance that...", "I can't see... happening", 'In the next twenty years,...'] },
};

export function functionMeta(fn: string): FunctionMeta {
  return Object.hasOwn(FUNCTION_META, fn) ? FUNCTION_META[fn as P3Function] : FUNCTION_META.opinion;
}
