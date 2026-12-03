/**
 * One test on the hub: heading with progress, an optional "full test" row (parts 1-4 in order, exam mode, band at
 * the end) and a grid of set cards.
 */
import { ListOrdered, Play } from 'lucide-react';
import type { ListeningEntry } from '@/content';
import { durationLabel } from '@/engine/audio';
import { Button, Card, ProgressBar, SectionTitle } from '@/ui';
import { answeredCount, listeningKey, type TestGroup } from '../logic/catalogue';
import { setHref } from '../logic/run';
import { SetCard } from './SetCard';

export interface TestSectionProps {
  test: number;
  /** The entries to show (already filtered). */
  entries: readonly ListeningEntry[];
  /** The whole test, unfiltered (for progress and the full-test row). */
  whole: TestGroup | undefined;
  showFullTest: boolean;
  best: Readonly<Record<string, { pct: number }>>;
  inProgress: Readonly<Record<string, { answers: Record<number, string> }>>;
}

export function TestSection({ test, entries, whole, showFullTest, best, inProgress }: TestSectionProps) {
  const all = whole?.entries ?? entries;
  const done = all.filter((e) => best[listeningKey(e.id)] !== undefined).length;
  return (
    <section aria-label={`Test ${test}`} className="mb-10">
      <SectionTitle
        title={`Test ${test}`}
        subtitle={`${done} of ${all.length} ${all.length === 1 ? 'part' : 'parts'} done`}
        action={<ProgressBar value={all.length ? (done / all.length) * 100 : 0} size="sm" tone={done === all.length && done > 0 ? 'good' : 'skill'} aria-label={`Test ${test} progress`} className="w-24 sm:w-32" />}
      />
      {showFullTest && whole?.complete ? <FullTestRow group={whole} /> : null}
      <ul className="grid gap-4 sm:grid-cols-2">
        {entries.map((e) => {
          const saved = inProgress[listeningKey(e.id)];
          return (
            <li key={e.id} className="min-w-0">
              <SetCard entry={e} bestPct={best[listeningKey(e.id)]?.pct} inProgress={saved ? answeredCount(saved.answers) : undefined} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function FullTestRow({ group }: { group: TestGroup }) {
  const first = group.partIds[0];
  if (!first) return null;
  return (
    <Card tone="skill" padding="none" className="mb-4 flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:gap-4">
      <div className="flex min-w-0 flex-1 items-center gap-3.5">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-card">
          <ListOrdered aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="font-display text-base font-extrabold tracking-tight text-ink">Full test: all four parts in a row</p>
          <p className="text-sm text-muted">
            {group.questions} questions · {durationLabel(group.seconds).toLowerCase()} · exam mode, with a band at the end
          </p>
        </div>
      </div>
      <Button variant="outline" size="sm" icon={Play} to={setHref(first, { mode: 'exam', run: [] })} className="self-start sm:self-auto">
        Start full test
      </Button>
    </Card>
  );
}
