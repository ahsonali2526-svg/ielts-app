/** Steps 1 and 2: what the app offers (live numbers from the manifest) and the learner's name. */
import { CloudOff, Gift, Sparkles as SparklesIcon, User } from 'lucide-react';
import { manifest } from '@/content';
import { SkillArt, type SkillArtKey } from '@/graphics/art';
import { Card, EmptyState, Input } from '@/ui';
import { formatCount, headlineNumbers } from '../logic';
import type { StepProps } from './types';

const ART: Record<string, SkillArtKey> = { words: 'vocabulary', questions: 'reading', answers: 'writing', tests: 'mock' };

const PROMISES = [
  { icon: Gift, text: 'Free, with no sign-up and nothing locked' },
  { icon: CloudOff, text: 'Works offline, your progress stays on this device' },
  { icon: SparklesIcon, text: 'Instant feedback, streaks and a plan that fits your day' },
] as const;

export function WelcomeStep() {
  const numbers = headlineNumbers(manifest.counts as Partial<Record<string, number>> | undefined);
  return (
    <div className="space-y-5">
      {numbers.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3" aria-label="What's inside">
          {numbers.map((n, i) => (
            <li key={n.key} className="animate-rise" style={{ animationDelay: `${i * 70}ms` }}>
              <Card padding="sm" className="flex h-full items-center gap-3 sm:p-5">
                <SkillArt skill={ART[n.key] ?? 'guide'} size={52} className="shrink-0" />
                <div className="min-w-0">
                  <p className="font-display text-2xl font-extrabold tabular leading-none tracking-tight text-ink sm:text-3xl">{formatCount(n.value)}</p>
                  <p className="mt-1 text-sm leading-tight text-muted">{n.label}</p>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState compact title="Fresh content is on its way" body="Practice sets are being added. You can set up your plan now." />
      )}
      <ul className="space-y-2.5">
        {PROMISES.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-3 text-[0.9375rem] text-ink">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand-ink">
              <Icon aria-hidden className="size-4.5" />
            </span>
            {text}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function NameStep({ draft, update, next }: StepProps) {
  return (
    <div className="space-y-3">
      <Input
        label="Your first name"
        hint="Only used to greet you. It never leaves this device."
        placeholder="For example, Sam"
        icon={User}
        size="lg"
        autoComplete="given-name"
        autoFocus
        maxLength={40}
        value={draft.name}
        onValueChange={(name) => update({ name })}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            next();
          }
        }}
      />
    </div>
  );
}
