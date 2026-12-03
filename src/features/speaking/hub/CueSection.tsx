/**
 * The hub's Part 2 shelf: cue cards grouped by category (people, places, objects ...), filterable with chips.
 * Each card shows its category icon, the "Describe ..." line and a tick once practised.
 */
import { useMemo, useState } from 'react';
import { ArrowRight, ChevronDown, CircleCheck, Presentation } from 'lucide-react';
import { manifest, type CueCardEntry } from '@/content';
import { EmptyArt } from '@/graphics/art';
import { useProgress } from '@/store';
import { Badge, Button, Card, EmptyState, FilterChips, SectionTitle } from '@/ui';
import { categoryMeta, groupCueCards } from '../logic/topics';
import { plural } from '../logic/session';

const FIRST_SHOWN = 9;

export function CueSection() {
  const groups = useMemo(() => groupCueCards(manifest.cueCards), []);
  const best = useProgress((s) => s.best);
  const [category, setCategory] = useState<string>('all');
  const [all, setAll] = useState(false);
  const total = manifest.cueCards.length;
  const list = category === 'all' ? groups.flatMap((g) => g.items) : (groups.find((g) => g.category === category)?.items ?? []);
  const shown = all ? list : list.slice(0, FIRST_SHOWN);
  const practised = manifest.cueCards.filter((c) => best[`speaking/${c.id}`]).length;

  return (
    <section aria-labelledby="sp-part2" className="mt-10 sm:mt-12">
      <SectionTitle
        icon={Presentation}
        title={<span id="sp-part2">Part 2: cue cards</span>}
        subtitle={total > 0 ? `${plural(total, 'card')} · ${practised} practised · one minute to prepare, two minutes to talk, then Part 3` : undefined}
      />
      {total === 0 ? (
        <EmptyState
          art={<EmptyArt kind="no-content" size={140} />}
          title="Cue cards are on their way"
          body="New task cards arrive soon. Part 1 topics are ready now."
          action={<Button onClick={() => document.getElementById('sp-part1')?.scrollIntoView({ behavior: 'smooth' })}>See Part 1 topics</Button>}
        />
      ) : (
        <>
          <FilterChips<string>
            bleed
            label="Choose a category"
            options={[{ value: 'all', label: 'All', count: total }, ...groups.map((g) => ({ value: g.category, label: g.label, icon: categoryMeta(g.category).icon, count: g.items.length }))]}
            value={category}
            onChange={(v) => {
              setCategory(v);
              setAll(false);
            }}
          />
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((c, i) => (
              <li key={c.id} className="animate-rise" style={{ animationDelay: `${Math.min(i, 9) * 30}ms` }}>
                <CueTile entry={c} done={Boolean(best[`speaking/${c.id}`])} />
              </li>
            ))}
          </ul>
          {list.length > FIRST_SHOWN ? (
            <div className="mt-4 flex justify-center">
              <Button variant="soft" iconRight={ChevronDown} onClick={() => setAll((v) => !v)} aria-expanded={all}>
                {all ? 'Show fewer' : `Show all ${list.length} cards`}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

function CueTile({ entry, done }: { entry: CueCardEntry; done: boolean }) {
  const meta = categoryMeta(entry.category);
  const Icon = meta.icon;
  return (
    <Card to={`/speaking/cue/${entry.id}`} padding="none" className="group relative flex h-full flex-col gap-3 overflow-hidden p-4 sm:p-5">
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-linear-to-b from-skill-from to-skill-to opacity-70" />
      <div className="flex items-center gap-2">
        <span aria-hidden="true" className="grid size-9 place-items-center rounded-xl bg-skill-soft text-skill-ink">
          <Icon className="size-4.5" />
        </span>
        <span className="text-[0.8125rem] font-bold text-muted">{meta.label}</span>
        {done ? (
          <Badge size="sm" tone="good" icon={CircleCheck} className="ml-auto">
            Done
          </Badge>
        ) : null}
      </div>
      <p className="text-pretty font-display text-[1.0625rem] font-bold leading-snug text-ink">{entry.title}</p>
      <span className="mt-auto inline-flex items-center gap-1 text-sm font-bold text-skill-ink">
        Practise this card <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Card>
  );
}
