import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { BookOpen, Zap } from 'lucide-react';
import { loadMistakes, manifest, useContent } from '@/content';
import { EmptyArt, Mascot } from '@/graphics/art';
import { useProgress } from '@/store';
import { Button, EmptyState, ErrorState, FilterChips, Page, PageHeader, Segmented, Skeleton } from '@/ui';
import { categoryOptions, flattenMistakes, lessonKey, MISTAKES_REF, openMistakeIds } from './logic';
import { Browse } from './mistakes/Browse';
import { QuickFireIntro, QuickFireResult, QuickFireRun } from './mistakes/QuickFire';
import type { QuickFireOutcome } from './record';

type Mode = 'browse' | 'quiz';
type QuizPhase = 'intro' | 'run' | 'result';

/** `/grammar/mistakes`: browse the common-mistakes bank by topic, or race through a quick-fire round. */
export function MistakesScreen() {
  const [attempt, setAttempt] = useState(0);
  const { data, loading, error } = useContent(() => (manifest.mistakes.length > 0 ? loadMistakes() : Promise.resolve([])), [attempt]);
  const items = useMemo(() => flattenMistakes(data ?? []), [data]);
  const categories = useMemo(() => categoryOptions(items), [items]);
  const log = useProgress((s) => s.mistakes);
  const bestQuiz = useProgress((s) => s.best[lessonKey(MISTAKES_REF)]);
  const openIds = useMemo(() => openMistakeIds(log), [log]);
  const [params, setParams] = useSearchParams();
  const mode: Mode = params.get('mode') === 'quiz' ? 'quiz' : 'browse';
  const catParam = params.get('cat');
  const category = catParam && categories.some((c) => c.value === catParam) ? catParam : null;
  const [phase, setPhase] = useState<QuizPhase>('intro');
  const [round, setRound] = useState(0);
  const [seed, setSeed] = useState('quick-fire');
  const [outcome, setOutcome] = useState<QuickFireOutcome | null>(null);
  // Fixed when a round starts, so recording this round's slips does not reshuffle it mid-run.
  const [retry, setRetry] = useState<ReadonlySet<string>>(new Set());

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };

  const start = () => {
    setRetry(new Set(openIds));
    setRound((r) => r + 1);
    setSeed(`quick-fire|${Date.now()}`);
    setOutcome(null);
    setPhase('run');
  };
  const top = () => {
    try {
      window.scrollTo({ top: 0 });
    } catch {
      /* ignore */
    }
  };

  if (mode === 'quiz' && phase === 'run' && items.length > 0)
    return (
      <QuickFireRun
        key={round}
        items={items}
        category={category}
        retry={retry}
        seed={seed}
        onFinished={setOutcome}
        onExit={() => setPhase('intro')}
        onDone={() => {
          setPhase('result');
          top();
        }}
      />
    );

  const showingResult = mode === 'quiz' && phase === 'result' && outcome !== null;
  const pool = category ? items.filter((i) => i.category === category).length : items.length;

  return (
    <Page skill="grammar" title="Common mistakes">
      <PageHeader
        back="/grammar"
        backLabel="Grammar"
        eyebrow="Practice bank"
        eyebrowIcon={Zap}
        title="Common mistakes"
        subtitle={items.length > 0 ? `${items.length} slips that cost IELTS marks, each with the fix and the reason. Read them, then test yourself against the clock.` : 'The slips that cost IELTS marks, with the fix and the reason.'}
        art={<Mascot mood="think" size={150} className="h-auto w-full" />}
      />

      {loading ? (
        <div aria-busy="true" aria-label="Loading the mistakes" className="space-y-4">
          <Skeleton height={48} className="max-w-sm" />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} variant="card" height={168} />
            ))}
          </div>
        </div>
      ) : error ? (
        <ErrorState error={error} message="The mistakes did not load." onRetry={() => setAttempt((n) => n + 1)} back="/grammar" backLabel="Grammar lessons" />
      ) : items.length === 0 ? (
        <EmptyState
          art={<EmptyArt kind="no-content" size={160} />}
          title="The mistake bank is on its way"
          body="Nimbus is still collecting the most common slips. The grammar lessons are ready now."
          action={<Button to="/grammar">Grammar lessons</Button>}
        />
      ) : (
        <>
          {showingResult ? null : (
            <>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <Segmented<Mode>
                  label="Mode"
                  options={[
                    { value: 'browse', label: 'Browse', icon: BookOpen },
                    { value: 'quiz', label: 'Quick-fire quiz', icon: Zap },
                  ]}
                  value={mode}
                  onChange={(m) => {
                    setPhase('intro');
                    update({ mode: m === 'quiz' ? 'quiz' : null });
                  }}
                />
              </div>
              <FilterChips<string>
                className="mt-4"
                bleed
                label="Filter by topic"
                options={[{ value: 'all', label: 'All topics', count: items.length }, ...categories]}
                value={category ?? 'all'}
                onChange={(v) => update({ cat: v === 'all' ? null : v })}
              />
            </>
          )}
          <div className="mt-6">
            {mode === 'browse' ? (
              <Browse items={items} category={category} openIds={openIds} />
            ) : showingResult && outcome ? (
              <QuickFireResult
                outcome={outcome}
                onAgain={start}
                onBrowse={() => {
                  setPhase('intro');
                  update({ mode: null });
                }}
              />
            ) : (
              <QuickFireIntro available={pool} category={category} retry={[...openIds].filter((id) => !category || items.some((i) => i.id === id && i.category === category)).length} bestPct={bestQuiz?.pct ?? null} onStart={start} />
            )}
          </div>
        </>
      )}
    </Page>
  );
}
