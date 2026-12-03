/**
 * Doorways to the three word games under the decks: confused words, the spelling bee and paraphrasing. Counts come
 * from the manifest; a pack that has not arrived yet still shows, marked "Coming soon".
 */
import { ArrowLeftRight, ArrowRight, Replace, SpellCheck2, type LucideIcon } from 'lucide-react';
import { manifest } from '@/content';
import type { SkillScopeKey } from '@/ui';
import { Badge, Card, SkillScope } from '@/ui';
import { plural } from '../parts';

interface Extra {
  to: string;
  title: string;
  blurb: string;
  count: string;
  icon: LucideIcon;
  scope: SkillScopeKey;
  ready: boolean;
}

const sum = (list: readonly { count: number }[]) => list.reduce((n, e) => n + e.count, 0);

export function ExtraCards() {
  const confused = sum(manifest.confused);
  const spelling = sum(manifest.spelling);
  const paraphrase = sum(manifest.paraphrase);
  const extras: Extra[] = [
    { to: '/vocabulary/confused', title: 'Confused words', blurb: 'Affect or effect? Sort out the pairs that trip everyone up.', count: plural(confused, 'pair'), icon: ArrowLeftRight, scope: 'games', ready: confused > 0 },
    { to: '/vocabulary/spelling', title: 'Spelling bee', blurb: 'Hear a word, type it, see exactly where it went wrong.', count: plural(spelling, 'word'), icon: SpellCheck2, scope: 'speaking', ready: spelling > 0 },
    { to: '/vocabulary/paraphrase', title: 'Paraphrasing', blurb: 'Say the same thing in new words, the core Reading and Writing skill.', count: plural(paraphrase, 'sentence'), icon: Replace, scope: 'reading', ready: paraphrase > 0 },
  ];
  return (
    <ul className="grid gap-3 sm:grid-cols-3 sm:gap-4">
      {extras.map((e) => (
        <SkillScope key={e.to} skill={e.scope} as="li" className="list-none">
          <Card to={e.to} padding="none" className="group flex h-full flex-col gap-3 p-5">
            <div className="flex items-center justify-between gap-3">
              <span aria-hidden="true" className="grid size-12 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.35),inset_0_-3px_0_rgb(0_0_0/0.14)]">
                <e.icon className="size-6" strokeWidth={2.2} />
              </span>
              {e.ready ? <Badge tone="skill" size="sm" className="tabular">{e.count}</Badge> : <Badge tone="neutral" size="sm">Coming soon</Badge>}
            </div>
            <div>
              <h3 className="flex items-center gap-1.5 font-display text-lg font-extrabold tracking-tight text-ink">
                {e.title}
                <ArrowRight aria-hidden="true" className="size-4 text-skill-ink transition-transform group-hover:translate-x-0.5" />
              </h3>
              <p className="mt-1 text-[0.9375rem] leading-relaxed text-muted">{e.blurb}</p>
            </div>
          </Card>
        </SkillScope>
      ))}
    </ul>
  );
}
