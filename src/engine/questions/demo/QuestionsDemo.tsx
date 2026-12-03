/**
 * Dev gallery for the question engine (route /dev/questions): real reading and listening sets from the content bank
 * (plus an inline diagram-labelling sample) in the exam layout, with answer and review modes.
 * Query: ?set=<id> picks a set, ?mode=review opens it marked with sample answers, ?fill=1 pre-fills answers.
 */
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { BookOpenText, Headphones, Moon, Sun } from 'lucide-react';
import { manifest, QUESTION_TYPES, useContent } from '@/content';
import { Mascot } from '@/graphics/art';
import { Button, Card, EmptyState, ErrorState, FilterChips, Page, Skeleton } from '@/ui';
import { QUESTION_TYPE_META } from '../meta';
import { ExamDemo } from './ExamDemo';
import { DIAGRAM_SET } from './fixtures';
import { DEMO_SETS, loadDemoSet } from './sets';

type Theme = 'light' | 'dark';

function currentTheme(): Theme {
  if (typeof document === 'undefined') return 'light';
  const set = document.documentElement.dataset.theme;
  if (set === 'dark' || set === 'light') return set;
  try {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

/** How many sets in the bank use each question type (the fixture counts for diagram labelling). */
function typeCounts(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const entry of [...manifest.reading, ...manifest.listening]) for (const t of entry.types) out[t] = (out[t] ?? 0) + 1;
  for (const g of DIAGRAM_SET.groups) out[g.type] = Math.max(out[g.type] ?? 0, 1);
  return out;
}

export function QuestionsDemo() {
  const [params, setParams] = useSearchParams();
  const [theme, setTheme] = useState<Theme>(currentTheme);
  const chosen = DEMO_SETS.find((s) => s.id === params.get('set')) ?? DEMO_SETS[0];
  const mode = params.get('mode') === 'review' ? 'review' : 'answer';
  const prefill = params.get('fill') === '1';
  const state = useContent(() => (chosen ? loadDemoSet(chosen) : Promise.reject(new Error('No sets'))), [chosen?.id]);
  const counts = useMemo(typeCounts, []);
  const covered = QUESTION_TYPES.filter((t) => (counts[t] ?? 0) > 0).length;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const pick = (id: string) => {
    const next = new URLSearchParams(params);
    next.set('set', id);
    next.delete('mode');
    next.delete('fill');
    setParams(next, { replace: true });
  };

  return (
    <Page skill={state.data?.skill ?? (chosen?.kind === 'listening' ? 'listening' : 'reading')} width="wide" title="Question engine">
      <header className="mb-5 flex flex-wrap items-center gap-4">
        <span className="shrink-0 max-sm:hidden">
          <Mascot mood={mode === 'review' ? 'proud' : 'read'} size={64} />
        </span>
        <div className="min-w-0 flex-1 basis-72">
          <p className="text-sm font-semibold text-skill-ink">Engine gallery</p>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Question engine</h1>
          <p className="mt-1 max-w-2xl text-[0.9375rem] text-muted">
            Every IELTS question type, drawn from real Cloud Nine sets: {covered} of {QUESTION_TYPES.length} types,{' '}
            {(manifest.counts.questions ?? 0).toLocaleString('en-GB')} questions in the bank.
          </p>
        </div>
        <Button variant="outline" size="sm" icon={theme === 'dark' ? Sun : Moon} aria-pressed={theme === 'dark'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
          {theme === 'dark' ? 'Light' : 'Dark'}
        </Button>
      </header>

      {DEMO_SETS.length ? (
        <FilterChips<string>
          label="Question set"
          className="mb-5"
          bleed
          value={chosen?.id ?? null}
          onChange={(id) => id && pick(id)}
          options={DEMO_SETS.map((s) => ({ value: s.id, label: s.label, icon: s.kind === 'listening' ? Headphones : BookOpenText }))}
        />
      ) : null}

      {!chosen ? (
        <EmptyState title="No question sets yet" body="Content is still arriving. Run npm run content:index, then reload." />
      ) : state.loading ? (
        <div className="space-y-4">
          <Skeleton variant="card" height={88} />
          <Skeleton variant="card" height={520} />
        </div>
      ) : state.error || !state.data ? (
        <ErrorState error={state.error} onRetry={() => pick(chosen.id)} />
      ) : (
        <ExamDemo key={`${state.data.id}-${mode}-${prefill}`} set={state.data} initialMode={mode} prefill={prefill} />
      )}

      <section aria-labelledby="types-title" className="mt-10">
        <h2 id="types-title" className="font-display text-xl font-extrabold tracking-tight text-ink">
          Question types
        </h2>
        <p className="mt-1 text-[0.9375rem] text-muted">Names, short labels and tips from QUESTION_TYPE_META, with how many sets use each type.</p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {QUESTION_TYPES.map((type) => {
            const meta = QUESTION_TYPE_META[type];
            const n = counts[type] ?? 0;
            return (
              <Card as="li" key={type} padding="sm" className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display font-extrabold text-ink">{meta.label}</p>
                  <span className="shrink-0 rounded-full bg-skill-soft px-2 py-0.5 text-xs font-bold tabular text-skill-ink">{n === 1 ? '1 set' : `${n} sets`}</span>
                </div>
                <p className="text-sm leading-relaxed text-muted">{meta.tip}</p>
              </Card>
            );
          })}
        </ul>
      </section>
    </Page>
  );
}
